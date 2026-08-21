export const PYTHON_SCRIPT = String.raw`#!/usr/bin/env python3
"""
ecap_recon.py - ECAP baseline x control-testing coverage checker
================================================================
Finds open ECAP baseline exceptions whose risk is NOT covered by the
control-testing framework. The two files rarely share column names or
keys, so every in-scope exception is FUZZY-MATCHED against the control
risk text, and every match is given an auditable confidence level.

Scoring (identical to the web tool)
-----------------------------------
  combined = max( lexical , 0.6 * familyDice + 0.4 * min(genericSim, 0.6) )

  - lexical    : token Dice / containment / sequence ratio over normalised
                 words (synonyms folded: "incorrect" == "wrong", fx == forex)
  - families   : risk-theme groups, so "failed transactions reversed" meets
                 "wrong net settlement" even with almost no shared words
  - generic    : impact vocabulary ("financial loss") lifts a match slightly
                 but is capped - it can never carry a match alone

Confidence is governed by business-line alignment:
  HIGH    business lines align AND score >= --th-high   (default 0.55)
  MEDIUM  business lines align AND score >= --th-med    (default 0.40)
  LOW     score >= --th-low (0.30) across DIFFERENT business lines -> audit
  GAP     below the floor: no control-testing coverage at all

Usage
-----
  pip install pandas openpyxl

  python ecap_recon.py ecap_baseline.xlsx control_testing.xlsx \
      --base-ref IssueNo --base-text IssueDesc --base-text2 IssueImpact \
      --base-status IssueStatus --base-date InputDate --base-bus ImpBus \
      --curr-ref ControlReference --curr-text RiskDescription \
      --curr-text2 RiskDescriptionLong --curr-entity EntityDescription \
      --curr-attested IsAttested --curr-perf "Performance Detail" \
      --cutoff 2026-04-01 --open-statuses "O,Open,In Progress"

Writes an .xlsx with Summary / Coverage / Gaps sheets and exits with
code 2 when uncovered risks exist (handy for cron / CI alerts).
Nothing leaves your machine.
"""

import argparse
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

import pandas as pd

# --------------------------------------------------------------------------
# Vocabulary
# --------------------------------------------------------------------------

STOP = set(
    "a an the and or of to in on for with by that this these those which are was were is be been being "
    "have has had will would can could should shall may might must their there they them it its as at "
    "from into before after over under due also such per via when where what who how if then than so "
    "do does did done during each both few more most other some through between against about above "
    "below again once here because until while your you my his her our him she he upon within without "
    "not no all any only own same very just now up down out off further having doing ten".split()
)

SYN = {}
for members, canon in [
    (["wrong", "incorrect", "incorrectly", "erroneous", "mismatch", "mismatches", "misstatement"], "wrong"),
    (["rate", "rates"], "rate"),
    (["loss", "losses", "leakage"], "loss"),
    (["account", "accounts"], "account"),
    (["balance", "balances"], "balance"),
    (["report", "reports", "reporting"], "report"),
    (["access", "restrict", "restricted", "restriction", "restrictions", "unrestricted"], "access"),
    (["confidential", "confidentiality"], "confidential"),
    (["revenue", "income"], "revenue"),
    (["settlement", "settlements", "settling"], "settlement"),
    (["upload", "uploads", "uploaded", "uploading"], "upload"),
    (["customer", "customers", "client", "clients"], "customer"),
    (["transaction", "transactions"], "transaction"),
    (["control", "controls"], "control"),
    (["fraud", "fraudulent"], "fraud"),
    (["fail", "failed", "failure", "failures"], "fail"),
    (["reverse", "reversed", "reversal", "reversals"], "reverse"),
    (["withdraw", "withdrawal", "withdrawals", "withdrawn"], "withdraw"),
    (["staff", "teller", "tellers", "user", "users", "personnel"], "staff"),
    (["entry", "entries"], "entry"),
    (["review", "reviews", "reviewed"], "review"),
    (["check", "checks", "checked", "checker"], "check"),
    (["detect", "detected", "detection"], "detect"),
    (["reconcile", "reconciled", "reconciliation", "unreconciled"], "reconcile"),
    (["approve", "approved", "approval", "unapproved"], "approve"),
    (["document", "documents", "documentation"], "document"),
    (["payment", "payments"], "payment"),
    (["difference", "differences", "discrepancy", "discrepancies"], "difference"),
    (["fx", "forex"], "fx"),
]:
    for m in members:
        SYN[m] = canon

# Risk-theme families: different words, same risk driver.
FAMILIES = [
    (re.compile(r"^(transaction|settlement|payment|money|monies|debit|credit|reverse|reconcile|break|breaks|ledger|suspense|nostro|vostro|wire|remittance)$"), "settlements & reconciliation"),
    (re.compile(r"^(access|restriction|unrestricted|privilege|unauthorized|confidential|confidentiality|segregation|sod|permission)$"), "access & confidentiality"),
    (re.compile(r"^(rate|fx|revaluation|pricing|exchange)$"), "fx & rates"),
    (re.compile(r"^(upload|extract|entry|posting|posted|capture|loading)$"), "data capture & upload"),
    (re.compile(r"^(account|balance|dormant)$"), "accounts & balances"),
    (re.compile(r"^(duplicate|duplication|twice|double)$"), "duplicates"),
    (re.compile(r"^(approve|approval|maker|checker|authorization|dual|bypass|officer|verification|override|authenticate)$"), "approvals & dual control"),
    (re.compile(r"^(fraud|kyc|aml|impersonation)$"), "fraud & kyc"),
    (re.compile(r"^(vendor|supplier|counterparty|customer|client)$"), "customers & vendors"),
    (re.compile(r"^(detect|monitor|screen|review|check|inspect)$"), "detection & review"),
]

# Generic impact vocabulary - supports a match, never drives one.
GENERIC = set("loss financial revenue leakage exposure impact negative potential causing result resulting suffer suffered recovery operational error".split())

ORG_NOISE = set("epi epte eprocess group bank operations operation department dept unit team branch affiliate division".split())


def family_of(tok: str):
    for rx, fam in FAMILIES:
        if rx.match(tok):
            return fam
    return None


def tokenize(value, synonyms_on: bool = True):
    s = re.sub(r"[^a-z0-9'\s-]", " ", str(value if pd.notna(value) else "").lower())
    s = re.sub(r"\b\d+\b", " ", s).replace("-", " ").replace("/", " ")
    out = []
    for w in s.split():
        if len(w) < 2 or w in STOP:
            continue
        out.append(SYN.get(w, w) if synonyms_on else w)
    return out


def dice(a: set, b: set) -> float:
    inter = len(a & b)
    return (2 * inter / (len(a) + len(b))) if (a and b and inter) else 0.0


def lev_ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a[:220], b[:220]).ratio()


def text_score(ta, tb, raw_a, raw_b):
    A, B = set(ta), set(tb)
    shared = sorted(A & B, key=len, reverse=True)[:8]
    if not shared:
        return 0.0, []
    d = dice(A, B)
    contain = len(A & B) / min(len(A), len(B))
    seq = lev_ratio(re.sub(r"[^a-z0-9 ]", " ", raw_a.lower()),
                    re.sub(r"[^a-z0-9 ]", " ", raw_b.lower()))
    return min(0.98, max(d, contain * 0.95, seq * 0.85)), shared


def risk_score(ta, tb, raw_a, raw_b):
    """combined = max(lexical, 0.6 * familyDice + 0.4 * min(genericSim, 0.6))"""
    lexical, shared = text_score(ta, tb, raw_a, raw_b)

    def fam_set(toks):
        return {family_of(t) or t for t in toks if t not in GENERIC}

    fa, fb = fam_set(ta), fam_set(tb)
    fam_shared = sorted(fa & fb)
    fam_dice = dice(fa, fb)

    ga = {t for t in ta if t in GENERIC}
    gb = {t for t in tb if t in GENERIC}
    generic = dice(ga, gb)

    themes = 0.6 * fam_dice + 0.4 * min(generic, 0.6)
    return min(0.98, max(lexical, themes)), shared, fam_shared


def bus_aligned(a: str, b: str) -> bool:
    """Fuzzy business-line alignment. Unmapped columns -> benefit of doubt."""
    if not str(a).strip() or not str(b).strip():
        return True
    ta = [t for t in tokenize(a, False) if t not in ORG_NOISE and not re.match(r"^[a-z]+\d+$", t)]
    tb = [t for t in tokenize(b, False) if t not in ORG_NOISE and not re.match(r"^[a-z]+\d+$", t)]
    if not ta or not tb:
        return True
    inter = len(set(ta) & set(tb))
    return inter > 0 and inter / min(len(set(ta)), len(set(tb))) >= 0.5


def load_sheet(path: str, sheet=None) -> pd.DataFrame:
    try:
        return pd.read_excel(path, sheet_name=sheet if sheet else 0)
    except Exception as exc:
        sys.exit(f"[x] Could not read '{path}': {exc}")


def require_cols(df: pd.DataFrame, cols, label: str):
    for col in cols:
        if col and col not in df.columns:
            sys.exit(f"[x] Column '{col}' not found in {label}. Available: {', '.join(map(str, df.columns))}")


def reconcile(base: pd.DataFrame, curr: pd.DataFrame, args) -> pd.DataFrame:
    base_texts = [c for c in (args.base_text, args.base_text2) if c]
    curr_texts = [c for c in (args.curr_text, args.curr_text2) if c]
    require_cols(base, [args.base_ref, *base_texts, args.base_status, args.base_date, args.base_bus], "baseline")
    require_cols(curr, [args.curr_ref, *curr_texts, args.curr_entity], "current file")

    open_vals = {v.strip().lower() for v in args.open_statuses.split(",") if v.strip()}
    cutoff = pd.to_datetime(args.cutoff)

    # pre-tokenise the control side once
    controls = []
    for _, r in curr.iterrows():
        fields = []
        for col in curr_texts:
            raw = str(r[col]) if pd.notna(r[col]) else ""
            if raw.strip():
                fields.append((col, raw, tokenize(raw, not args.no_synonyms)))
        controls.append({
            "ref": str(r[args.curr_ref]) if pd.notna(r[args.curr_ref]) else "",
            "desc": str(r[args.curr_text]) if args.curr_text and pd.notna(r[args.curr_text]) else "",
            "entity": str(r[args.curr_entity]) if args.curr_entity and pd.notna(r[args.curr_entity]) else "",
            "attested": str(r[args.curr_attested]) if args.curr_attested in curr.columns and pd.notna(r.get(args.curr_attested)) else "",
            "perf": str(r[args.curr_perf]) if args.curr_perf in curr.columns and pd.notna(r.get(args.curr_perf)) else "",
            "fields": fields,
        })

    rows = []
    matched_controls = set()

    for _, row in base.iterrows():
        status = str(row[args.base_status]).strip() if pd.notna(row[args.base_status]) else ""
        opened = pd.to_datetime(row[args.base_date], errors="coerce", dayfirst=True)
        rec = {
            "Issue Ref": row[args.base_ref],
            "Issue Description": row[args.base_text] if args.base_text else "",
            "Business Line": row[args.base_bus] if args.base_bus and pd.notna(row[args.base_bus]) else "",
            "Status": status,
            "Open Date": opened.date() if pd.notna(opened) else "",
        }
        is_open = status.lower() in open_vals
        before = (opened < cutoff) if args.date_filter else True
        if not is_open or not before:
            rec.update({"Verdict": "OUT OF SCOPE", "Reason": "status closed" if not is_open else "opened after cutoff",
                        "Confidence": "", "Match %": "", "Business Aligned": "", "Matched On": "",
                        "Shared Terms": "", "Shared Risk Themes": "", "Control Ref": "",
                        "Control Entity": "", "Control Risk": ""})
            rows.append(rec)
            continue

        issue_fields = [(c, str(row[c]), tokenize(row[c], not args.no_synonyms))
                        for c in base_texts if pd.notna(row.get(c)) and str(row[c]).strip()]
        business = str(row[args.base_bus]) if args.base_bus and pd.notna(row[args.base_bus]) else ""

        best = {"idx": -1, "field": "", "score": 0.0, "shared": [], "fam": [], "aligned": True}
        for idx, c in enumerate(controls):
            aligned = bus_aligned(business, c["entity"])
            for c_col, c_raw, c_toks in c["fields"]:
                for i_col, i_raw, i_toks in issue_fields:
                    score, shared, fam = risk_score(i_toks, c_toks, i_raw, c_raw)
                    if score > best["score"]:
                        best = {"idx": idx, "field": f"{i_col} <-> {c_col}", "score": score,
                                "shared": shared, "fam": [f for f in fam if " " in f], "aligned": aligned}

        if best["idx"] >= 0 and best["score"] >= args.th_low:
            c = controls[best["idx"]]
            matched_controls.add(best["idx"])
            if best["aligned"] and best["score"] >= args.th_high:
                conf = "HIGH"
            elif best["aligned"] and best["score"] >= args.th_med:
                conf = "MEDIUM"
            else:
                conf = "LOW"
            rec.update({"Verdict": "COVERED", "Reason": "risk matched in control-testing framework",
                        "Confidence": conf, "Match %": round(best["score"] * 100),
                        "Business Aligned": "yes" if best["aligned"] else "NO - different business lines",
                        "Matched On": best["field"], "Shared Terms": ", ".join(best["shared"]),
                        "Shared Risk Themes": ", ".join(best["fam"]), "Control Ref": c["ref"],
                        "Control Entity": c["entity"], "Control Risk": c["desc"]})
        else:
            rec.update({"Verdict": "GAP", "Reason": "no control-testing coverage found for this open risk",
                        "Confidence": "", "Match %": "", "Business Aligned": "", "Matched On": "",
                        "Shared Terms": "", "Shared Risk Themes": "", "Control Ref": "",
                        "Control Entity": "", "Control Risk": ""})
        rows.append(rec)

    out = pd.DataFrame(rows)
    order = {"GAP": 0, "COVERED": 1, "OUT OF SCOPE": 2}
    conf_order = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "": 3}
    out["_o"] = out["Verdict"].map(order)
    out["_c"] = out["Confidence"].map(conf_order)
    out["_s"] = pd.to_numeric(out["Match %"], errors="coerce").fillna(0)
    return out.sort_values(["_o", "_c", "_s"]).drop(columns=["_o", "_c", "_s"]).reset_index(drop=True), len(matched_controls)


def main() -> None:
    p = argparse.ArgumentParser(description="ECAP baseline x control-testing coverage checker")
    p.add_argument("baseline", help="baseline workbook (Ecap exceptions)")
    p.add_argument("current", help="control-testing framework workbook")
    p.add_argument("--base-ref", default="IssueNo")
    p.add_argument("--base-text", default="IssueDesc")
    p.add_argument("--base-text2", default="IssueImpact", help="secondary issue text (impact / root)")
    p.add_argument("--base-status", default="IssueStatus")
    p.add_argument("--base-date", default="InputDate")
    p.add_argument("--base-bus", default="ImpBus", help="business line for alignment scoring")
    p.add_argument("--curr-ref", default="ControlReference")
    p.add_argument("--curr-text", default="RiskDescription")
    p.add_argument("--curr-text2", default="RiskDescriptionLong")
    p.add_argument("--curr-entity", default="EntityDescription")
    p.add_argument("--curr-attested", default="IsAttested")
    p.add_argument("--curr-perf", default="Performance Detail")
    p.add_argument("--cutoff", default="2026-04-01", help="items opened BEFORE this date")
    p.add_argument("--open-statuses", default="O,Open,In Progress,Pending,Active,Outstanding")
    p.add_argument("--th-low", type=float, default=0.30, help="below this floor -> GAP")
    p.add_argument("--th-med", type=float, default=0.40, help="MEDIUM needs aligned business lines")
    p.add_argument("--th-high", type=float, default=0.55, help="HIGH needs aligned business lines")
    p.add_argument("--no-date-filter", dest="date_filter", action="store_false")
    p.add_argument("--no-synonyms", dest="no_synonyms", action="store_true")
    p.add_argument("--sheet", default=None)
    p.add_argument("--out", default="ecap_control_coverage.xlsx")
    args = p.parse_args()

    base = load_sheet(args.baseline, args.sheet)
    curr = load_sheet(args.current, args.sheet)
    print(f"[i] baseline          : {args.baseline} ({len(base)} rows)")
    print(f"[i] control testing   : {args.current} ({len(curr)} rows)")

    report, matched = reconcile(base, curr, args)
    counts = report["Verdict"].value_counts()
    conf = report[report["Verdict"] == "COVERED"]["Confidence"].value_counts()
    gaps = int(counts.get("GAP", 0))

    summary = pd.DataFrame(
        [
            ("Baseline rows", len(base)),
            ("Control-testing rows", len(curr)),
            ("Rule", f"open before {args.cutoff}" if args.date_filter else "all open"),
            ("Bands", f"HIGH >= {args.th_high} (aligned) | MEDIUM >= {args.th_med} (aligned) | LOW >= {args.th_low} | below = GAP"),
            ("Covered by a control", int(counts.get("COVERED", 0))),
            ("  - high confidence", int(conf.get("HIGH", 0))),
            ("  - medium confidence", int(conf.get("MEDIUM", 0))),
            ("  - low confidence (audit)", int(conf.get("LOW", 0))),
            ("GAPS - no coverage found", gaps),
            ("Out of scope", int(counts.get("OUT OF SCOPE", 0))),
            ("Controls matched", f"{matched} of {len(curr)}"),
        ],
        columns=["Metric", "Value"],
    )

    with pd.ExcelWriter(args.out, engine="openpyxl") as writer:
        summary.to_excel(writer, sheet_name="Summary", index=False)
        report.to_excel(writer, sheet_name="Coverage", index=False)
        report[report["Verdict"] == "GAP"].to_excel(writer, sheet_name="Gaps", index=False)

    print("\n=== ECAP coverage summary ===")
    for metric, value in summary.values:
        print(f"  {metric:<32} {value}")
    print(f"\n[ok] report written to {Path(args.out).resolve()}")

    if gaps > 0:
        sys.exit(2)  # non-zero exit so schedulers / CI can alert on uncovered risks


if __name__ == "__main__":
    main()
`;
