export const PYTHON_SCRIPT = String.raw`#!/usr/bin/env python3
"""
ecap_recon.py - Ecap exceptions baseline checker
=================================================
Reconciles a BASELINE workbook of Ecap exceptions against a CURRENT file
and flags every in-scope baseline item that is missing or has changed.

Rule (default): flag items whose status is OPEN and whose open date is
BEFORE the cutoff (e.g. open items before April 2026) that either
  - cannot be found at all in the current file        -> EXCEPTION
  - exist but with a different status (e.g. Closed)   -> STATUS CHANGED
  - exist, same status, but the amount moved          -> VALUE DIFF

The two files may use DIFFERENT column names (map each side with
--base-* / --curr-*) and values may differ slightly: with --mode fuzzy
(default) keys, departments and descriptions are scored together, so
"EPI-Cards" still pairs with "EPI2333 EPI-Cards" and the wording delta
is reported instead of swallowing the item.

Usage
-----
    pip install pandas openpyxl

    python ecap_recon.py baseline.xlsx current.xlsx

    python ecap_recon.py baseline.xlsx current.xlsx \
        --base-key "Ecap Ref"  --curr-key "Ref No" \
        --base-date "Raised"   --curr-date "Open Date" \
        --base-status "Status" --curr-status "State" \
        --base-amount "Exposure (EUR)" --curr-amount "Amount" \
        --base-dept "Cost Centre"      --curr-dept "Dept" \
        --base-desc "Narrative"        --curr-desc "Description" \
        --cutoff 2026-04-01 --mode fuzzy --threshold 0.85 \
        --open-statuses "Open,Pending,In Progress" \
        --tolerance 0.01 --out ecap_exceptions_report.xlsx

Everything is written to an .xlsx report with three sheets:
Summary / All results / Exceptions. Nothing leaves your machine.
"""

import argparse
import difflib
import re
import sys
from pathlib import Path

import pandas as pd

CATEGORY_ORDER = ["EXCEPTION", "STATUS CHANGED", "VALUE DIFF", "MATCHED", "OUT OF SCOPE"]


def norm(value) -> str:
    """Normalise statuses for comparison."""
    return str(value).strip().lower() if pd.notna(value) else ""


def norm_key(value) -> str:
    """'EPI-2333 Cards' -> 'epi2333cards' — punctuation/case blind."""
    return re.sub(r"[^a-z0-9]+", "", str(value).lower()) if pd.notna(value) else ""


def key_tokens(value) -> set:
    return set(re.findall(r"[a-z0-9]+", str(value).lower())) if pd.notna(value) else set()


def similarity(a, b) -> float:
    """1 = equal once normalised, 0.95 = token containment, else ratio."""
    na, nb = norm_key(a), norm_key(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    ta, tb = key_tokens(a), key_tokens(b)
    if ta and tb and (ta <= tb or tb <= ta):
        return 0.95
    return difflib.SequenceMatcher(None, na[:80], nb[:80]).ratio()


def load_sheet(path: str, sheet=None) -> pd.DataFrame:
    try:
        return pd.read_excel(path, sheet_name=sheet if sheet else 0)
    except Exception as exc:  # unreadable workbook -> clear error, no stack noise
        sys.exit(f"[x] Could not read '{path}': {exc}")


def require_cols(df: pd.DataFrame, cols, label: str) -> None:
    for col in cols:
        if col and col not in df.columns:
            sys.exit(f"[x] Column '{col}' not found in {label}. "
                     f"Available: {', '.join(map(str, df.columns))}")


def reconcile(base: pd.DataFrame, curr: pd.DataFrame, args) -> pd.DataFrame:
    require_cols(base, [args.base_key, args.base_date, args.base_status,
                        args.base_amount, args.base_desc, args.base_dept], "baseline")
    require_cols(curr, [args.curr_key, args.curr_date, args.curr_status,
                        args.curr_amount, args.curr_desc, args.curr_dept], "current file")

    open_vals = {norm(v) for v in args.open_statuses.split(",") if v.strip()}
    cutoff = pd.to_datetime(args.cutoff)

    base = base.copy()
    base["_date"] = pd.to_datetime(base[args.base_date], errors="coerce")
    base["_status"] = base[args.base_status].map(norm)

    # --- the scope rule: open AND before the cutoff -----------------------
    in_scope = base["_status"].isin(open_vals) & (
        base["_date"] < cutoff if args.date_filter else True
    )

    # --- index the current file (its columns may be named differently) ----
    cands = []
    for idx, row in curr.iterrows():
        cands.append({
            "idx": idx,
            "row": row,
            "nk": norm_key(row[args.curr_key]),
            "tokens": key_tokens(row[args.curr_key]),
            "dept": str(row[args.curr_dept]) if args.curr_dept and pd.notna(row[args.curr_dept]) else "",
            "desc": str(row[args.curr_desc]) if args.curr_desc and pd.notna(row[args.curr_desc]) else "",
        })
    by_nk = {}
    for c in cands:
        by_nk.setdefault(c["nk"], c)
    used = set()

    has_dept = bool(args.base_dept and args.curr_dept)
    has_desc = bool(args.base_desc and args.curr_desc)
    w_key = 0.6 if (has_dept and has_desc) else (0.7 if (has_dept or has_desc) else 1.0)
    w_dept = (0.25 if has_desc else 0.3) if has_dept else 0.0
    w_desc = 0.15 if has_desc else 0.0
    threshold = args.threshold if (has_dept or has_desc) else max(args.threshold, 0.9)

    def find_match(key_val, dept_val, desc_val):
        nk = norm_key(key_val)
        fast = by_nk.get(nk)
        if fast is not None and fast["idx"] not in used:
            return fast, 1.0, "exact"
        if args.mode != "fuzzy":
            return None, 0.0, None
        b_tokens, b_len = key_tokens(key_val), len(nk)
        best, best_score = None, 0.0
        for c in cands:
            if c["idx"] in used or not c["nk"]:
                continue
            token_incl = bool(b_tokens and c["tokens"] and
                              (b_tokens <= c["tokens"] or c["tokens"] <= b_tokens))
            upper = w_key * (0.95 if token_incl else min(b_len, len(c["nk"])) / max(b_len, len(c["nk"]))) \
                + w_dept + w_desc
            if upper < threshold:
                continue
            key_sim = 0.95 if token_incl else similarity(key_val, c["row"][args.curr_key])
            score = w_key * key_sim
            if w_dept:
                score += w_dept * similarity(dept_val, c["dept"])
            if w_desc:
                score += w_desc * similarity(desc_val, c["desc"])
            if score > best_score:
                best, best_score = c, score
        if best is not None and best_score >= threshold:
            return best, best_score, "fuzzy"
        return None, 0.0, None

    def cell(row, col):
        return row[col] if col and col in row.index and pd.notna(row[col]) else ""

    rows = []
    for _, row in base.iterrows():
        rec = {
            "Item Key": row[args.base_key],
            "Current File Key": "",
            "Description": cell(row, args.base_desc),
            "Open Date": row["_date"].date() if pd.notna(row["_date"]) else "",
            "Baseline Status": row[args.base_status],
            "Current Status": "",
            "Match": "",
            "Field Differences": "",
        }
        if args.base_amount:
            rec["Baseline Amount"] = cell(row, args.base_amount)
            rec["Current Amount"] = ""
            rec["Variance"] = ""

        if not bool(in_scope.loc[row.name]):
            rec["Category"] = "OUT OF SCOPE"
            rec["Current Status"] = "—"
            rows.append(rec)
            continue

        hit, score, kind = find_match(row[args.base_key],
                                      cell(row, args.base_dept),
                                      cell(row, args.base_desc))
        if hit is None:
            rec["Category"] = "EXCEPTION"
            rec["Current Status"] = "not found"
            rows.append(rec)
            continue

        used.add(hit["idx"])
        c = hit["row"]
        rec["Current File Key"] = c[args.curr_key]
        rec["Current Status"] = c[args.curr_status]
        rec["Match"] = kind if kind == "exact" else f"fuzzy {round(score * 100)}%"

        # same item, wording not entirely identical -> surface the deltas
        diffs = []
        for label, bcol, ccol in (("dept", args.base_dept, args.curr_dept),
                                  ("desc", args.base_desc, args.curr_desc)):
            b, cv = str(cell(row, bcol)).strip(), str(cell(c, ccol)).strip()
            if (b or cv) and norm(b) != norm(cv):
                diffs.append(f'{label}: "{b}" -> "{cv}"')
        rec["Field Differences"] = "; ".join(diffs)

        base_amount = pd.to_numeric(cell(row, args.base_amount), errors="coerce") if args.base_amount else None
        curr_amount = pd.to_numeric(cell(c, args.curr_amount), errors="coerce") if args.curr_amount else None
        if args.base_amount:
            rec["Current Amount"] = curr_amount if pd.notna(curr_amount) else ""

        if norm(c[args.curr_status]) != row["_status"]:
            rec["Category"] = "STATUS CHANGED"
        elif (pd.notna(base_amount) and pd.notna(curr_amount)
              and abs(curr_amount - base_amount) > args.tolerance):
            rec["Category"] = "VALUE DIFF"
            rec["Variance"] = curr_amount - base_amount
        else:
            rec["Category"] = "MATCHED"
        rows.append(rec)

    out = pd.DataFrame(rows)
    out["_sort"] = out["Category"].map({c: i for i, c in enumerate(CATEGORY_ORDER)})
    return out.sort_values("_sort").drop(columns="_sort").reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ecap exceptions baseline checker")
    parser.add_argument("baseline", help="baseline workbook (Ecap exceptions)")
    parser.add_argument("current", help="current-period workbook to check against")

    # column mapping — the two files may name things differently
    parser.add_argument("--base-key", default="Item Ref", help="key column in the baseline")
    parser.add_argument("--curr-key", default=None, help="key column in the current file (default: same as --base-key)")
    parser.add_argument("--base-date", default="Open Date")
    parser.add_argument("--curr-date", default=None)
    parser.add_argument("--base-status", default="Status")
    parser.add_argument("--curr-status", default=None)
    parser.add_argument("--base-amount", default="", help="optional amount column")
    parser.add_argument("--curr-amount", default=None)
    parser.add_argument("--base-desc", default="", help="optional description column")
    parser.add_argument("--curr-desc", default=None)
    parser.add_argument("--base-dept", default="", help="optional department / cost-centre column")
    parser.add_argument("--curr-dept", default=None)

    parser.add_argument("--cutoff", default="2026-04-01", help="items opened BEFORE this date")
    parser.add_argument("--open-statuses", default="Open,Pending,In Progress")
    parser.add_argument("--tolerance", type=float, default=0.01, help="amount tolerance")
    parser.add_argument("--mode", choices=["strict", "fuzzy"], default="fuzzy",
                        help="pairing mode (default: fuzzy)")
    parser.add_argument("--threshold", type=float, default=0.85,
                        help="fuzzy acceptance, 0..1 (default 0.85)")
    parser.add_argument("--no-date-filter", dest="date_filter", action="store_false",
                        help="ignore the cutoff date entirely")
    parser.add_argument("--out", default="ecap_exceptions_report.xlsx")
    parser.add_argument("--sheet", default=None, help="sheet name (default: first sheet)")
    args = parser.parse_args()

    # current-file columns fall back to the baseline names
    for b, c in (("base_key", "curr_key"), ("base_date", "curr_date"),
                 ("base_status", "curr_status"), ("base_amount", "curr_amount"),
                 ("base_desc", "curr_desc"), ("base_dept", "curr_dept")):
        if getattr(args, c) is None:
            setattr(args, c, getattr(args, b))

    base = load_sheet(args.baseline, args.sheet)
    curr = load_sheet(args.current, args.sheet)
    print(f"[i] baseline : {args.baseline} ({len(base)} rows)")
    print(f"[i] current  : {args.current} ({len(curr)} rows)")
    print(f"[i] pairing  : {args.mode}" + (f" (accept >= {args.threshold:.0%})" if args.mode == "fuzzy" else ""))

    report = reconcile(base, curr, args)
    counts = report["Category"].value_counts()
    fuzzy_count = int(report["Match"].str.startswith("fuzzy").sum())

    base_nks = set(base[args.base_key].map(norm_key))
    paired_nks = set(
        report.loc[report["Current File Key"].astype(str) != "", "Current File Key"].map(norm_key)
    )
    new_in_current = sum(
        1 for k in curr[args.curr_key].map(norm_key)
        if k not in base_nks and k not in paired_nks
    )

    summary = pd.DataFrame(
        [
            ("Baseline rows", len(base)),
            ("Current rows", len(curr)),
            ("Rule", f"open before {args.cutoff}" if args.date_filter else "all open"),
            ("Pairing mode", args.mode + (f" >= {args.threshold:.0%}" if args.mode == "fuzzy" else "")),
            ("Exceptions (missing in current)", int(counts.get("EXCEPTION", 0))),
            ("Status changed", int(counts.get("STATUS CHANGED", 0))),
            ("Value differences", int(counts.get("VALUE DIFF", 0))),
            ("Matched", int(counts.get("MATCHED", 0))),
            ("...of which fuzzy-matched", fuzzy_count),
            ("Out of scope", int(counts.get("OUT OF SCOPE", 0))),
            ("New in current file", new_in_current),
        ],
        columns=["Metric", "Value"],
    )

    with pd.ExcelWriter(args.out, engine="openpyxl") as writer:
        summary.to_excel(writer, sheet_name="Summary", index=False)
        report.to_excel(writer, sheet_name="All results", index=False)
        report[report["Category"] == "EXCEPTION"].to_excel(
            writer, sheet_name="Exceptions", index=False
        )

    print("\n=== Ecap Recon summary ===")
    for metric, value in summary.values:
        print(f"  {metric:<34} {value}")
    print(f"\n[ok] report written to {Path(args.out).resolve()}")

    if int(counts.get("EXCEPTION", 0)) > 0:
        sys.exit(2)  # non-zero exit so schedulers / CI can react to exceptions


if __name__ == "__main__":
    main()
`;
