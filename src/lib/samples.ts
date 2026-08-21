import type { WorkbookData } from "./engine";

/* A realistic Ecap exceptions baseline + a current-period export from a
   DIFFERENT system: column names don't line up, the department column is
   spelled differently, and one item even got renumbered over there.     */

export const sampleBaseline: WorkbookData = {
  name: "Ecap_Exceptions_Baseline_2025.xlsx",
  sheet: "Exceptions",
  isSample: true,
  headers: ["Ecap Ref", "Cost Centre", "Narrative", "Raised", "Status", "Owner", "Exposure (EUR)"],
  rows: [
    { "Ecap Ref": "ECAP-1041", "Cost Centre": "EPI-Cards", Narrative: "Unreconciled nostro break — GBP ledger", Raised: new Date(2025, 8, 12), Status: "Open", Owner: "M. Duarte", "Exposure (EUR)": 18420.55 },
    { "Ecap Ref": "ECAP-1042", "Cost Centre": "EPI-Cards", Narrative: "Missing invoice backup — vendor 88113", Raised: new Date(2025, 8, 29), Status: "Open", Owner: "S. Kaur", "Exposure (EUR)": 3150.0 },
    { "Ecap Ref": "ECAP-1047", "Cost Centre": "CORP-AP", Narrative: "Duplicate payment suspect — batch 77C", Raised: new Date(2025, 9, 3), Status: "Pending", Owner: "J. Okafor", "Exposure (EUR)": 96750.1 },
    { "Ecap Ref": "ECAP-1052", "Cost Centre": "MKT-RISK", Narrative: "FX revaluation mismatch — desk 4", Raised: new Date(2025, 9, 17), Status: "Open", Owner: "M. Duarte", "Exposure (EUR)": 12890.44 },
    { "Ecap Ref": "ECAP-1058", "Cost Centre": "EPI-Cards", Narrative: "Suspense balance aged > 90 days", Raised: new Date(2025, 10, 5), Status: "Open", Owner: "L. Fontaine", "Exposure (EUR)": 45210.0 },
    { "Ecap Ref": "ECAP-1061", "Cost Centre": "EPI-Cards", Narrative: "Card scheme settlement gap — Oct cycle", Raised: new Date(2025, 10, 14), Status: "In Progress", Owner: "S. Kaur", "Exposure (EUR)": 7320.25 },
    { "Ecap Ref": "ECAP-1064", "Cost Centre": "CORP-AP", Narrative: "Manual journal without approval trail", Raised: new Date(2025, 10, 21), Status: "Open", Owner: "J. Okafor", "Exposure (EUR)": 22100.0 },
    { "Ecap Ref": "ECAP-1069", "Cost Centre": "IC-210", Narrative: "Intercompany mismatch — entity 210 vs 214", Raised: new Date(2025, 11, 2), Status: "Open", Owner: "L. Fontaine", "Exposure (EUR)": 60540.75 },
    { "Ecap Ref": "ECAP-1073", "Cost Centre": "CORP-5519", Narrative: "Aged receivable — counterparty 5519 disputed", Raised: new Date(2025, 11, 9), Status: "Pending", Owner: "M. Duarte", "Exposure (EUR)": 15480.0 },
    { "Ecap Ref": "ECAP-1077", "Cost Centre": "HR-PAY", Narrative: "Payroll accrual true-up outstanding", Raised: new Date(2025, 11, 18), Status: "Open", Owner: "S. Kaur", "Exposure (EUR)": 8920.6 },
    { "Ecap Ref": "ECAP-1080", "Cost Centre": "MKT-RISK", Narrative: "Collateral call difference — repo book", Raised: new Date(2025, 11, 30), Status: "Open", Owner: "J. Okafor", "Exposure (EUR)": 132000.0 },
    { "Ecap Ref": "ECAP-1083", "Cost Centre": "TAX-VAT", Narrative: "VAT reclaim pending — FY25 Q3", Raised: new Date(2026, 0, 8), Status: "Open", Owner: "L. Fontaine", "Exposure (EUR)": 27310.9 },
    { "Ecap Ref": "ECAP-1086", "Cost Centre": "EPI-ATM", Narrative: "ATM cash difference — branch 118", Raised: new Date(2026, 0, 15), Status: "Pending", Owner: "M. Duarte", "Exposure (EUR)": 1240.0 },
    { "Ecap Ref": "ECAP-1090", "Cost Centre": "CUST-FEE", Narrative: "Fee income break — custody statements", Raised: new Date(2026, 1, 4), Status: "Open", Owner: "S. Kaur", "Exposure (EUR)": 9875.35 },
    { "Ecap Ref": "ECAP-1094", "Cost Centre": "MKT-RISK", Narrative: "Late settlement fail — ISDA 2209", Raised: new Date(2026, 1, 19), Status: "Open", Owner: "J. Okafor", "Exposure (EUR)": 54000.0 },
    { "Ecap Ref": "ECAP-1097", "Cost Centre": "IT-SOFT", Narrative: "Prepaid software amortisation gap", Raised: new Date(2026, 2, 2), Status: "Open", Owner: "L. Fontaine", "Exposure (EUR)": 6400.0 },
    { "Ecap Ref": "ECAP-1101", "Cost Centre": "MKT-RISK", Narrative: "Trade break — listed derivatives Mar", Raised: new Date(2026, 2, 11), Status: "In Progress", Owner: "M. Duarte", "Exposure (EUR)": 41230.8 },
    { "Ecap Ref": "ECAP-0995", "Cost Centre": "CORP-AP", Narrative: "Closed — 2024 ledger tidy-up", Raised: new Date(2025, 5, 20), Status: "Closed", Owner: "S. Kaur", "Exposure (EUR)": 2100.0 },
    { "Ecap Ref": "ECAP-1010", "Cost Centre": "CORP-AP", Narrative: "Closed — duplicate vendor credit note", Raised: new Date(2025, 6, 30), Status: "Closed", Owner: "J. Okafor", "Exposure (EUR)": 540.5 },
  ],
};

/* Different system, different headers:
   "Ref No" instead of "Ecap Ref", "Dept" instead of "Cost Centre",
   "State" instead of "Status", "Amount" instead of "Exposure (EUR)".   */

export const sampleCurrent: WorkbookData = {
  name: "Open_Items_Current_2026-03.xlsx",
  sheet: "Items",
  isSample: true,
  headers: ["Ref No", "Dept", "Description", "Open Date", "State", "Owner", "Amount"],
  rows: [
    { "Ref No": "ECAP-1041", Dept: "EPI-Cards", Description: "Unreconciled nostro break — GBP ledger", "Open Date": new Date(2025, 8, 12), State: "Open", Owner: "M. Duarte", Amount: 18420.55 },
    { "Ref No": "ECAP-1042", Dept: "EPI-Cards", Description: "Missing invoice backup — vendor 88113", "Open Date": new Date(2025, 8, 29), State: "Open", Owner: "S. Kaur", Amount: 3150.0 },
    { "Ref No": "ECAP-1047", Dept: "CORP-AP", Description: "Duplicate payment suspect — batch 77C", "Open Date": new Date(2025, 9, 3), State: "Closed", Owner: "J. Okafor", Amount: 96750.1 },
    { "Ref No": "ECAP-1052", Dept: "MKT-RISK", Description: "FX revaluation mismatch — desk 4", "Open Date": new Date(2025, 9, 17), State: "Open", Owner: "M. Duarte", Amount: 14210.0 },
    { "Ref No": "ECAP-1058", Dept: "EPI2333 EPI-Cards", Description: "Suspense balance aged > 90 days", "Open Date": new Date(2025, 10, 5), State: "Open", Owner: "L. Fontaine", Amount: 45210.0 },
    { "Ref No": "ECAP-1061", Dept: "EPI-Cards", Description: "Card scheme settlement gap — Oct cycle", "Open Date": new Date(2025, 10, 14), State: "In Progress", Owner: "S. Kaur", Amount: 7320.25 },
    { "Ref No": "ECAP-1069", Dept: "IC-210", Description: "Intercompany mismatch — entity 210 vs 214", "Open Date": new Date(2025, 11, 2), State: "Open", Owner: "L. Fontaine", Amount: 60540.75 },
    { "Ref No": "ECAP-1073-R", Dept: "CORP5519-AR", Description: "Aged receivable — counterparty 5519 disputed", "Open Date": new Date(2025, 11, 9), State: "Pending", Owner: "M. Duarte", Amount: 15480.0 },
    { "Ref No": "ECAP-1077", Dept: "HR-PAY", Description: "Payroll accrual true-up outstanding", "Open Date": new Date(2025, 11, 18), State: "Open", Owner: "S. Kaur", Amount: 8920.6 },
    { "Ref No": "ECAP-1080", Dept: "MKT-RISK", Description: "Collateral call difference — repo book", "Open Date": new Date(2025, 11, 30), State: "Open", Owner: "J. Okafor", Amount: 132000.0 },
    { "Ref No": "ECAP-1083", Dept: "TAX-VAT", Description: "VAT reclaim pending — FY25 Q3", "Open Date": new Date(2026, 0, 8), State: "Open", Owner: "L. Fontaine", Amount: 27310.9 },
    { "Ref No": "ECAP-1086", Dept: "EPI-ATM", Description: "ATM cash difference — branch 118", "Open Date": new Date(2026, 0, 15), State: "Pending", Owner: "M. Duarte", Amount: 1240.0 },
    { "Ref No": "ECAP-1090", Dept: "CUST-FEE", Description: "Fee income break — custody statements", "Open Date": new Date(2026, 1, 4), State: "Open", Owner: "S. Kaur", Amount: 9875.35 },
    { "Ref No": "ECAP-1094", Dept: "MKT-RISK", Description: "Late settlement fail — ISDA 2209", "Open Date": new Date(2026, 1, 19), State: "Open", Owner: "J. Okafor", Amount: 54000.0 },
    { "Ref No": "ECAP-1097", Dept: "IT-SOFT", Description: "Prepaid software amortisation gap", "Open Date": new Date(2026, 2, 2), State: "Open", Owner: "L. Fontaine", Amount: 6400.0 },
    { "Ref No": "ECAP-1101", Dept: "MKT-RISK", Description: "Trade break — listed derivatives Mar", "Open Date": new Date(2026, 2, 11), State: "In Progress", Owner: "M. Duarte", Amount: 41230.8 },
    { "Ref No": "ECAP-0995", Dept: "CORP-AP", Description: "Closed — 2024 ledger tidy-up", "Open Date": new Date(2025, 5, 20), State: "Closed", Owner: "S. Kaur", Amount: 2100.0 },
    { "Ref No": "ECAP-1115", Dept: "OPS-WIRE", Description: "New break — wire recall in flight", "Open Date": new Date(2026, 2, 24), State: "Open", Owner: "J. Okafor", Amount: 11200.0 },
  ],
};

/* baseline has 17 open-before-cutoff items. Expected verdict:
   missing in current  -> ECAP-1064                          (1 exception)
   closed in current   -> ECAP-1047                          (1 status changed)
   revalued in current -> ECAP-1052 (+1319.56)               (1 value diff)
   fuzzy-matched       -> ECAP-1073 ~ "ECAP-1073-R",
                          dept "CORP-5519" -> "CORP5519-AR"  (1 fuzzy)
   dept wording only   -> ECAP-1058 "EPI-Cards" ->
                          "EPI2333 EPI-Cards"                (field diff)
   matched             -> the remaining 13
   out of scope        -> ECAP-0995, ECAP-1010 (closed)      (2)
   new in current      -> ECAP-1115                          (1)              */
