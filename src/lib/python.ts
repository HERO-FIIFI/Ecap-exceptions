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

Usage
-----
    pip install pandas openpyxl

    python ecap_recon.py baseline.xlsx current.xlsx

    python ecap_recon.py baseline.xlsx current.xlsx \
        --key "Item Ref" --date "Open Date" --status "Status" \
        --amount "Amount (EUR)" --cutoff 2026-04-01 \
        --open-statuses "Open,Pending,In Progress" \
        --tolerance 0.01 --out ecap_exceptions_report.xlsx

Everything is written to an .xlsx report with three sheets:
Summary / All results / Exceptions. Nothing leaves your machine.
"""

import argparse
import sys
from pathlib import Path

import pandas as pd

CATEGORY_ORDER = ["EXCEPTION", "STATUS CHANGED", "VALUE DIFF", "MATCHED", "OUT OF SCOPE"]


def norm(value) -> str:
    """Normalise keys / statuses so matching is forgiving."""
    return str(value).strip().lower() if pd.notna(value) else ""


def load_sheet(path: str, sheet=None) -> pd.DataFrame:
    try:
        return pd.read_excel(path, sheet_name=sheet if sheet else 0)
    except Exception as exc:  # unreadable workbook -> clear error, no stack noise
        sys.exit(f"[x] Could not read '{path}': {exc}")


def reconcile(base: pd.DataFrame, curr: pd.DataFrame, args) -> pd.DataFrame:
    for col, label in [(args.key, "key"), (args.date, "date"), (args.status, "status")]:
        if col not in base.columns:
            sys.exit(f"[x] Column '{col}' ({label}) not found in baseline. "
                     f"Available: {', '.join(base.columns)}")
        if col not in curr.columns:
            sys.exit(f"[x] Column '{col}' ({label}) not found in current file. "
                     f"Available: {', '.join(curr.columns)}")

    open_vals = {norm(v) for v in args.open_statuses.split(",") if v.strip()}
    cutoff = pd.to_datetime(args.cutoff)

    base = base.copy()
    base["_date"] = pd.to_datetime(base[args.date], errors="coerce")
    base["_status"] = base[args.status].map(norm)
    base["_key"] = base[args.key].map(norm)

    # --- the scope rule: open AND before the cutoff -----------------------
    in_scope = base["_status"].isin(open_vals) & (
        base["_date"] < cutoff if args.date_filter else True
    )

    curr_keys = set(curr[args.key].map(norm))
    curr_by_key = {norm(r[args.key]): r for _, r in curr.iterrows()}

    def classify(row, in_scope_flag):
        if not in_scope_flag:
            return "OUT OF SCOPE", "", None, None
        hit = curr_by_key.get(row["_key"])
        if hit is None:
            return "EXCEPTION", "not found", None, None
        curr_status = norm(hit[args.status])
        curr_amount = (
            pd.to_numeric(hit.get(args.amount), errors="coerce")
            if args.amount and args.amount in curr.index
            else None
        )
        base_amount = (
            pd.to_numeric(row.get(args.amount), errors="coerce")
            if args.amount and args.amount in base.columns
            else None
        )
        if curr_status != row["_status"]:
            return "STATUS CHANGED", str(hit[args.status]), curr_amount, None
        if (
            pd.notna(base_amount)
            and pd.notna(curr_amount)
            and abs(curr_amount - base_amount) > args.tolerance
        ):
            return "VALUE DIFF", str(hit[args.status]), curr_amount, curr_amount - base_amount
        return "MATCHED", str(hit[args.status]), curr_amount, None

    rows = []
    for _, row in base.iterrows():
        category, curr_status, curr_amount, variance = classify(row, bool(in_scope.loc[row.name]))
        rec = {
            "Item Key": row[args.key],
            "Description": row[args.desc] if args.desc in base.columns else "",
            "Open Date": row["_date"].date() if pd.notna(row["_date"]) else "",
            "Baseline Status": row[args.status],
            "Current Status": curr_status,
        }
        if args.amount and args.amount in base.columns:
            rec["Baseline Amount"] = row.get(args.amount)
            rec["Current Amount"] = curr_amount if curr_amount is not None else ""
            rec["Variance"] = variance if variance is not None else ""
        rec["Category"] = category
        rows.append(rec)

    out = pd.DataFrame(rows)
    out["_sort"] = out["Category"].map({c: i for i, c in enumerate(CATEGORY_ORDER)})
    return out.sort_values("_sort").drop(columns="_sort").reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ecap exceptions baseline checker")
    parser.add_argument("baseline", help="baseline workbook (Ecap exceptions)")
    parser.add_argument("current", help="current-period workbook to check against")
    parser.add_argument("--key", default="Item Ref", help="key column present in both files")
    parser.add_argument("--date", default="Open Date", help="open-date column (baseline)")
    parser.add_argument("--status", default="Status", help="status column in both files")
    parser.add_argument("--amount", default="Amount (EUR)", help="optional amount column")
    parser.add_argument("--desc", default="Description", help="optional description column")
    parser.add_argument("--cutoff", default="2026-04-01", help="items opened BEFORE this date")
    parser.add_argument("--open-statuses", default="Open,Pending,In Progress")
    parser.add_argument("--tolerance", type=float, default=0.01, help="amount tolerance")
    parser.add_argument("--no-date-filter", dest="date_filter", action="store_false",
                        help="ignore the cutoff date entirely")
    parser.add_argument("--out", default="ecap_exceptions_report.xlsx")
    parser.add_argument("--sheet", default=None, help="sheet name (default: first sheet)")
    args = parser.parse_args()

    base = load_sheet(args.baseline, args.sheet)
    curr = load_sheet(args.current, args.sheet)
    print(f"[i] baseline : {args.baseline} ({len(base)} rows)")
    print(f"[i] current  : {args.current} ({len(curr)} rows)")

    report = reconcile(base, curr, args)
    counts = report["Category"].value_counts()

    base_keys = set(base[args.key].map(norm))
    new_in_current = sum(1 for k in curr[args.key].map(norm) if k not in base_keys)

    summary = pd.DataFrame(
        [
            ("Baseline rows", len(base)),
            ("Current rows", len(curr)),
            ("Rule", f"open before {args.cutoff}" if args.date_filter else "all open"),
            ("Exceptions (missing in current)", int(counts.get("EXCEPTION", 0))),
            ("Status changed", int(counts.get("STATUS CHANGED", 0))),
            ("Value differences", int(counts.get("VALUE DIFF", 0))),
            ("Matched", int(counts.get("MATCHED", 0))),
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
