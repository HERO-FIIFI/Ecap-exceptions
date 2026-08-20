import type { WorkbookData } from "./engine";

/* A realistic Ecap exceptions baseline + a current-period file that
   has quietly dropped / closed / revalued a few of those items.      */

export const sampleBaseline: WorkbookData = {
  name: "Ecap_Exceptions_Baseline_2025.xlsx",
  sheet: "Exceptions",
  isSample: true,
  headers: ["Item Ref", "Description", "Open Date", "Status", "Owner", "Amount (EUR)"],
  rows: [
    { "Item Ref": "ECAP-1041", Description: "Unreconciled nostro break — GBP ledger", "Open Date": new Date(2025, 8, 12), Status: "Open", Owner: "M. Duarte", "Amount (EUR)": 18420.55 },
    { "Item Ref": "ECAP-1042", Description: "Missing invoice backup — vendor 88113", "Open Date": new Date(2025, 8, 29), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 3150.0 },
    { "Item Ref": "ECAP-1047", Description: "Duplicate payment suspect — batch 77C", "Open Date": new Date(2025, 9, 3), Status: "Pending", Owner: "J. Okafor", "Amount (EUR)": 96750.1 },
    { "Item Ref": "ECAP-1052", Description: "FX revaluation mismatch — desk 4", "Open Date": new Date(2025, 9, 17), Status: "Open", Owner: "M. Duarte", "Amount (EUR)": 12890.44 },
    { "Item Ref": "ECAP-1058", Description: "Suspense balance aged > 90 days", "Open Date": new Date(2025, 10, 5), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 45210.0 },
    { "Item Ref": "ECAP-1061", Description: "Card scheme settlement gap — Oct cycle", "Open Date": new Date(2025, 10, 14), Status: "In Progress", Owner: "S. Kaur", "Amount (EUR)": 7320.25 },
    { "Item Ref": "ECAP-1064", Description: "Manual journal without approval trail", "Open Date": new Date(2025, 10, 21), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 22100.0 },
    { "Item Ref": "ECAP-1069", Description: "Intercompany mismatch — entity 210 vs 214", "Open Date": new Date(2025, 11, 2), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 60540.75 },
    { "Item Ref": "ECAP-1073", Description: "Aged receivable — counterparty 5519 disputed", "Open Date": new Date(2025, 11, 9), Status: "Pending", Owner: "M. Duarte", "Amount (EUR)": 15480.0 },
    { "Item Ref": "ECAP-1077", Description: "Payroll accrual true-up outstanding", "Open Date": new Date(2025, 11, 18), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 8920.6 },
    { "Item Ref": "ECAP-1080", Description: "Collateral call difference — repo book", "Open Date": new Date(2025, 11, 30), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 132000.0 },
    { "Item Ref": "ECAP-1083", Description: "VAT reclaim pending — FY25 Q3", "Open Date": new Date(2026, 0, 8), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 27310.9 },
    { "Item Ref": "ECAP-1086", Description: "ATM cash difference — branch 118", "Open Date": new Date(2026, 0, 15), Status: "Pending", Owner: "M. Duarte", "Amount (EUR)": 1240.0 },
    { "Item Ref": "ECAP-1090", Description: "Fee income break — custody statements", "Open Date": new Date(2026, 1, 4), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 9875.35 },
    { "Item Ref": "ECAP-1094", Description: "Late settlement fail — ISDA 2209", "Open Date": new Date(2026, 1, 19), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 54000.0 },
    { "Item Ref": "ECAP-1097", Description: "Prepaid software amortisation gap", "Open Date": new Date(2026, 2, 2), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 6400.0 },
    { "Item Ref": "ECAP-1101", Description: "Trade break — listed derivatives Mar", "Open Date": new Date(2026, 2, 11), Status: "In Progress", Owner: "M. Duarte", "Amount (EUR)": 41230.8 },
    { "Item Ref": "ECAP-0995", Description: "Closed — 2024 ledger tidy-up", "Open Date": new Date(2025, 5, 20), Status: "Closed", Owner: "S. Kaur", "Amount (EUR)": 2100.0 },
    { "Item Ref": "ECAP-1010", Description: "Closed — duplicate vendor credit note", "Open Date": new Date(2025, 6, 30), Status: "Closed", Owner: "J. Okafor", "Amount (EUR)": 540.5 },
  ],
};

export const sampleCurrent: WorkbookData = {
  name: "Open_Items_Current_2026-03.xlsx",
  sheet: "Items",
  isSample: true,
  headers: ["Item Ref", "Description", "Open Date", "Status", "Owner", "Amount (EUR)"],
  rows: [
    { "Item Ref": "ECAP-1041", Description: "Unreconciled nostro break — GBP ledger", "Open Date": new Date(2025, 8, 12), Status: "Open", Owner: "M. Duarte", "Amount (EUR)": 18420.55 },
    { "Item Ref": "ECAP-1042", Description: "Missing invoice backup — vendor 88113", "Open Date": new Date(2025, 8, 29), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 3150.0 },
    { "Item Ref": "ECAP-1047", Description: "Duplicate payment suspect — batch 77C", "Open Date": new Date(2025, 9, 3), Status: "Closed", Owner: "J. Okafor", "Amount (EUR)": 96750.1 },
    { "Item Ref": "ECAP-1052", Description: "FX revaluation mismatch — desk 4", "Open Date": new Date(2025, 9, 17), Status: "Open", Owner: "M. Duarte", "Amount (EUR)": 14210.0 },
    { "Item Ref": "ECAP-1058", Description: "Suspense balance aged > 90 days", "Open Date": new Date(2025, 10, 5), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 45210.0 },
    { "Item Ref": "ECAP-1061", Description: "Card scheme settlement gap — Oct cycle", "Open Date": new Date(2025, 10, 14), Status: "In Progress", Owner: "S. Kaur", "Amount (EUR)": 7320.25 },
    { "Item Ref": "ECAP-1069", Description: "Intercompany mismatch — entity 210 vs 214", "Open Date": new Date(2025, 11, 2), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 60540.75 },
    { "Item Ref": "ECAP-1073", Description: "Aged receivable — counterparty 5519 disputed", "Open Date": new Date(2025, 11, 9), Status: "Open", Owner: "M. Duarte", "Amount (EUR)": 15480.0 },
    { "Item Ref": "ECAP-1077", Description: "Payroll accrual true-up outstanding", "Open Date": new Date(2025, 11, 18), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 8920.6 },
    { "Item Ref": "ECAP-1080", Description: "Collateral call difference — repo book", "Open Date": new Date(2025, 11, 30), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 132000.0 },
    { "Item Ref": "ECAP-1083", Description: "VAT reclaim pending — FY25 Q3", "Open Date": new Date(2026, 0, 8), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 27310.9 },
    { "Item Ref": "ECAP-1086", Description: "ATM cash difference — branch 118", "Open Date": new Date(2026, 0, 15), Status: "Pending", Owner: "M. Duarte", "Amount (EUR)": 1240.0 },
    { "Item Ref": "ECAP-1090", Description: "Fee income break — custody statements", "Open Date": new Date(2026, 1, 4), Status: "Open", Owner: "S. Kaur", "Amount (EUR)": 9875.35 },
    { "Item Ref": "ECAP-1094", Description: "Late settlement fail — ISDA 2209", "Open Date": new Date(2026, 1, 19), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 54000.0 },
    { "Item Ref": "ECAP-1097", Description: "Prepaid software amortisation gap", "Open Date": new Date(2026, 2, 2), Status: "Open", Owner: "L. Fontaine", "Amount (EUR)": 6400.0 },
    { "Item Ref": "ECAP-1101", Description: "Trade break — listed derivatives Mar", "Open Date": new Date(2026, 2, 11), Status: "In Progress", Owner: "M. Duarte", "Amount (EUR)": 41230.8 },
    { "Item Ref": "ECAP-0995", Description: "Closed — 2024 ledger tidy-up", "Open Date": new Date(2025, 5, 20), Status: "Closed", Owner: "S. Kaur", "Amount (EUR)": 2100.0 },
    { "Item Ref": "ECAP-1115", Description: "New break — wire recall in flight", "Open Date": new Date(2026, 2, 24), Status: "Open", Owner: "J. Okafor", "Amount (EUR)": 11200.0 },
  ],
};

/* baseline has 17 open-before-cutoff items:
   missing in current  -> ECAP-1064                      (1 exception)
   closed in current   -> ECAP-1047                      (1 status changed)
   revalued in current -> ECAP-1052 (+1319.56)           (1 value diff)
   matched             -> the remaining 14
   out of scope        -> ECAP-0995, ECAP-1010 (closed)  (2)
   new in current      -> ECAP-1115                      (1)                */
