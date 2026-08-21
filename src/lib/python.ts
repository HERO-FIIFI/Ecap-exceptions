export const PYTHON_SCRIPT = String.raw`#!/usr/bin/env python3
"""
ecap_recon.py - ECAP baseline vs control-testing coverage checker
=================================================================
Finds OPEN exceptions in the ECAP issue log (baseline) and checks whether the
corresponding risk is also present in the control-testing framework. The two
files normally share neither column names nor keys, so risk descriptions are
matched fuzzily and every match gets a confidence level for auditing:

    HIGH     score >= --th-high   (default 0.82)
    MEDIUM   score >= --th-med    (default 0.65)
    LOW      score >= --th-low    (default 0.50)  -> borderline, audit it
    (below floor -> GAP: open risk with no control-testing coverage)

Scoring blends token overlap (Dice / containment) with difflib sequence
similarity, normalises domain synonyms ("incorrect"=="wrong",
"tellers"=="staff") and adds a small bonus when business lines align
(ImpBus vs EntityDescription). Best score wins across --curr-text and
--curr-text2.

Usage
-----
    pip install pandas openpyxl

    python ecap_recon.py ECAP_Issue_Log.xlsx Control_Testing.xlsx

    python ecap_recon.py ECAP_Issue_Log.xlsx Control_Testing.xlsx \
        --base-ref IssueNo --base-text IssueDesc --base-status IssueStatus \
        --base-date InputDate --base-bus ImpBus --base-riskcat RiskCat \
        --curr-ref ControlReference --curr-text RiskDescription \
        --curr-text2 RiskDescriptionLong --curr-entity EntityDescription \
        --curr-attested "IsAttested" --curr-perf "Performance Detail" \
        --open-statuses "O,Open,In Progress" --cutoff 2026-04-01 \
        --th-low 0.50 --th-med 0.65 --th-high 0.82 \
        --out ecap_control_coverage.xlsx

Report sheets: Summary / Coverage / Gaps. Exit code 2 when gaps exist,
so cron / Task Scheduler / CI can alert on uncovered risks.
"""

import argparse
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

import pandas as pd

STOP = set(
    "a an the and or of to in on for with by that this these those which are was were is be been "
    "being have has had will would can could should shall may might must their there they them it "
    "its as at from into before after over under due also such per via when where what who how if "
    "then than so do does did done during each both few more most other some through between "
    "against about above below again once here because until while your you my his her our him she "
    "he upon within without not no all any only own same very just now up down out off further "
    "having doing".split()
)

SYNONYMS = {}
for members, canon in [
    (["wrong", "incorrect", "incorrectly", "erroneous", "error", "errors"], "wrong"),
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
    (["reverse", "reversed", "reversal", "reversals", "unreversed"], "reverse"),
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
    (["difference", "differences", "discrepancy", "discrepancies", "mismatch"], "difference"),
]:
    for m in members:
        SYNONYMS[m] = canon


def tokenize(value, synonyms: bool = True) -> list:
    text = re.sub(r"[^a-z0-9'\s-]", " ", str(value if pd.notna(value) else "").lower())
    text = re.sub(r"\b\d+\b", " ", text).replace("-", " ").replace("/", " ")
    words = [w for w in text.split() if len(w) > 1 and w not in STOP]
    return [SYNONYMS.get(w, w) if synonyms else w for w in words]


def text_score(tokens_a, tokens_b, raw_a, raw_b):
    """Best-signal fuzzy similarity between two free-text fields."""
    a, b = set(tokens_a), set(tokens_b)
    shared = sorted(a & b, key=len, reverse=True)
    if not a or not b or not shared:
        return 0.0, []
    inter = len(shared)
    dice = 2 * inter / (len(a) + len(b))
    contain = inter / min(len(a), len(b))
    clean = lambda s: re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", str(s).lower())).strip()
    seq = SequenceMatcher(None, clean(raw_a)[:220], clean(raw_b)[:220]).ratio()
    return min(0.98, max(dice, contain * 0.95, seq * 0.85)), shared[:8]


def norm(value) -> str:
    return str(value).strip().lower() if pd.notna(value) else ""


def load_sheet(path: str, sheet=None) -> pd.DataFrame:
    try:
        return pd.read_excel(path, sheet_name=sheet if sheet else 0)
    except Exception as exc:
        sys.exit(f"[x] Could not read '{path}': {exc}")


def check_columns(df, required, label):
    for col, role in required:
        if col and col not in df.columns:
            sys.exit(f"[x] Column '{col}' ({role}) not found in {label}. "
                     f"Available: {', '.join(map(str, df.columns))}")


def reconcile(base: pd.DataFrame, curr: pd.DataFrame, args) -> pd.DataFrame:
    check_columns(base, [(args.base_ref, "issue ref"), (args.base_text, "issue text"),
                         (args.base_status, "status"), (args.base_date, "open date")], "baseline")
    check_columns(curr, [(args.curr_ref, "control ref"), (args.curr_text, "risk text")],
                  "control-testing file")

    open_vals = {norm(v) for v in args.open_statuses.split(",") if v.strip()}
    cutoff = pd.to_datetime(args.cutoff, dayfirst=True)
    match_fields = [f for f in (args.curr_text, args.curr_text2) if f and f in curr.columns]

    # pre-tokenise the control-testing side once
    controls = []
    for _, c in curr.iterrows():
        controls.append({
            "ref": c[args.curr_ref],
            "desc": c[args.curr_text],
            "entity": tokenize(c.get(args.curr_entity, "") if args.curr_entity else "", args.synonyms),
            "attested": c.get(args.curr_attested, "") if args.curr_attested and args.curr_attested in curr.columns else "",
            "perf": c.get(args.curr_perf, "") if args.curr_perf and args.curr_perf in curr.columns else "",
            "fields": [(f, tokenize(c[f], args.synonyms), c[f]) for f in match_fields if pd.notna(c[f])],
        })

    rows, matched_controls = [], set()
    for _, row in base.iterrows():
        status = str(row[args.base_status]) if pd.notna(row[args.base_status]) else ""
        date = pd.to_datetime(row[args.base_date], errors="coerce", dayfirst=True)
        rec = {
            "Issue Ref": row[args.base_ref],
            "Issue Description": row[args.base_text],
            "Business Line": row.get(args.base_bus, "") if args.base_bus else "",
            "Risk Category": row.get(args.base_riskcat, "") if args.base_riskcat else "",
            "Status": status,
            "Open Date": date.date() if pd.notna(date) else "",
            "Verdict": "", "Confidence": "", "Match %": "", "Matched On": "",
            "Shared Terms": "", "Control Ref": "", "Control Risk Description": "",
            "Attested": "", "Performance Detail": "",
        }

        is_open = (not open_vals) or norm(status) in open_vals
        before = (not args.date_filter) or (pd.notna(date) and date < cutoff)
        if not (is_open and before):
            rec["Verdict"] = "OUT OF SCOPE" + ("" if is_open else f" — status '{status}'") + \
                             ("" if before else " — opened after cutoff")
            rows.append(rec)
            continue

        issue_toks = tokenize(row[args.base_text], args.synonyms)
        bus_toks = tokenize(rec["Business Line"], args.synonyms) if args.base_bus else []

        best = {"idx": -1, "field": "", "score": 0.0, "shared": []}
        for idx, c in enumerate(controls):
            for field, toks, raw in c["fields"]:
                score, shared = text_score(issue_toks, toks, row[args.base_text], raw)
                if bus_toks and c["entity"] and score >= 0.3:
                    inter = len(set(bus_toks) & set(c["entity"]))
                    if inter:
                        dice = inter / len(set(bus_toks) | set(c["entity"]))
                        score = min(0.98, score + 0.10 * dice)
                if score > best["score"]:
                    best = {"idx": idx, "field": field, "score": score, "shared": shared}

        if best["idx"] >= 0 and best["score"] >= args.th_low:
            c = controls[best["idx"]]
            matched_controls.add(best["idx"])
            conf = "HIGH" if best["score"] >= args.th_high else \
                   "MEDIUM" if best["score"] >= args.th_med else "LOW"
            rec.update({
                "Verdict": "COVERED", "Confidence": conf,
                "Match %": round(best["score"] * 100), "Matched On": best["field"],
                "Shared Terms": ", ".join(best["shared"]),
                "Control Ref": c["ref"], "Control Risk Description": c["desc"],
                "Attested": c["attested"], "Performance Detail": c["perf"],
            })
        else:
            rec["Verdict"] = "GAP — no control-testing coverage found"
        rows.append(rec)

    out = pd.DataFrame(rows)
    order = {"GAP — no control-testing coverage found": 0, "COVERED": 1, "OUT OF SCOPE": 2}
    out["_o"] = out["Verdict"].map(lambda v: order.get(v, 3))
    out["_s"] = pd.to_numeric(out["Match %"], errors="coerce").fillna(0)
    return out.sort_values(["_o", "_s"]).drop(columns=["_o", "_s"]).reset_index(drop=True)


def main() -> None:
    p = argparse.ArgumentParser(description="ECAP baseline vs control-testing coverage checker")
    p.add_argument("baseline", help="ECAP issue log workbook (baseline)")
    p.add_argument("current", help="control-testing framework workbook")
    p.add_argument("--base-ref", default="IssueNo")
    p.add_argument("--base-text", default="IssueDesc", help="issue description to fuzzy-match")
    p.add_argument("--base-status", default="IssueStatus")
    p.add_argument("--base-date", default="InputDate")
    p.add_argument("--base-bus", default="ImpBus", help="business line (match bonus)")
    p.add_argument("--base-riskcat", default="RiskCat")
    p.add_argument("--curr-ref", default="ControlReference")
    p.add_argument("--curr-text", default="RiskDescription", help="primary risk text")
    p.add_argument("--curr-text2", default="RiskDescriptionLong", help="secondary risk text")
    p.add_argument("--curr-entity", default="EntityDescription")
    p.add_argument("--curr-attested", default="IsAttested")
    p.add_argument("--curr-perf", default="Performance Detail")
    p.add_argument("--open-statuses", default="O,Open,In Progress,Pending,Active,Outstanding")
    p.add_argument("--cutoff", default="2026-04-01", help="issues opened BEFORE this date")
    p.add_argument("--no-date-filter", dest="date_filter", action="store_false")
    p.add_argument("--th-low", type=float, default=0.50, help="match floor; below = GAP")
    p.add_argument("--th-med", type=float, default=0.65, help="medium confidence threshold")
    p.add_argument("--th-high", type=float, default=0.82, help="high confidence threshold")
    p.add_argument("--no-synonyms", dest="synonyms", action="store_false",
                   help="disable synonym normalisation (verbatim matching)")
    p.add_argument("--out", default="ecap_control_coverage.xlsx")
    p.add_argument("--sheet", default=None, help="sheet name (default: first sheet)")
    args = p.parse_args()

    base = load_sheet(args.baseline, args.sheet)
    curr = load_sheet(args.current, args.sheet)
    print(f"[i] baseline : {args.baseline} ({len(base)} rows)")
    print(f"[i] controls : {args.current} ({len(curr)} rows)")

    report = reconcile(base, curr, args)
    covered = report[report["Verdict"] == "COVERED"]
    gaps = int((report["Verdict"].str.startswith("GAP")).sum())
    conf = covered["Confidence"].value_counts()

    summary = pd.DataFrame(
        [
            ("Baseline rows", len(base)),
            ("Control-testing rows", len(curr)),
            ("Rule", f"open before {args.cutoff}" if args.date_filter else "all open"),
            ("Confidence bands", f"HIGH >= {args.th_high} / MEDIUM >= {args.th_med} / floor {args.th_low}"),
            ("Open exceptions covered", len(covered)),
            ("  — high confidence", int(conf.get("HIGH", 0))),
            ("  — medium confidence", int(conf.get("MEDIUM", 0))),
            ("  — low confidence (audit)", int(conf.get("LOW", 0))),
            ("GAPS — no coverage found", gaps),
        ],
        columns=["Metric", "Value"],
    )

    with pd.ExcelWriter(args.out, engine="openpyxl") as writer:
        summary.to_excel(writer, sheet_name="Summary", index=False)
        report.to_excel(writer, sheet_name="Coverage", index=False)
        report[report["Verdict"].str.startswith("GAP")].to_excel(
            writer, sheet_name="Gaps", index=False
        )

    print("\n=== Ecap control-coverage summary ===")
    for metric, value in summary.values:
        print(f"  {metric:<36} {value}")
    print(f"\n[ok] report written to {Path(args.out).resolve()}")

    if gaps > 0:
        sys.exit(2)  # non-zero exit so schedulers / CI can alert on uncovered risks


if __name__ == "__main__":
    main()
`;
