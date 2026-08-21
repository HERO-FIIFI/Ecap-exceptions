import type { WorkbookData } from "./engine";

/* A realistic ECAP issue log (baseline) plus a control-testing framework.
   The two datasets share NO column names and no common key — pairing can
   only happen on fuzzy risk text, which is exactly what this tool is for. */

export const sampleBaseline: WorkbookData = {
  name: "ECAP_Issue_Log_Baseline.xlsx",
  sheet: "Issues",
  isSample: true,
  headers: [
    "tblID", "IssueNo", "ImpAff", "ImpBus", "IssueDesc", "IssueSource",
    "IssueOwner", "RiskCat", "RiskRating", "IssueStatus", "InputDate",
    "IssueCloseDate", "BusImpact", "riskArea", "capRef", "capStatus",
  ],
  rows: [
    { tblID: 299, IssueNo: "EPI/201809/0001", ImpAff: "EPI", ImpBus: "EPIE1171 EPI-IT OPERATIONS", IssueDesc: "Data analytics revealed 12 xpress accounts with debit balances in Ghana. Failed transactions were not reversed before customers withdrew funds through other channels.", IssueSource: "External Auditor Reviews", IssueOwner: "a.faye@eprocess.example", RiskCat: "Processes — inadequate implementation of policies", RiskRating: "Medium", IssueStatus: "O", InputDate: "21/09/2018", IssueCloseDate: "", BusImpact: "Operational Efficiency", riskArea: "Core IT Infrastructure", capRef: "EPI/201809/0001-CAP-01", capStatus: "O" },
    { tblID: 300, IssueNo: "EPI/201809/0002", ImpAff: "EPI", ImpBus: "EPIE0008 EPI-CENTRALISED RECONCILIATION", IssueDesc: "Staff in thirty affiliates had unrestricted access to confidential reports on the Business Objects platform; tellers could view reports reserved for senior management.", IssueSource: "Internal Audit Reviews", IssueOwner: "a.faye@eprocess.example", RiskCat: "People — lack of segregation of duties", RiskRating: "Medium", IssueStatus: "O", InputDate: "21/09/2018", IssueCloseDate: "", BusImpact: "Operational Efficiency", riskArea: "Core IT Infrastructure", capRef: "EPI/201809/0002-CAP-01", capStatus: "C" },
    { tblID: 318, IssueNo: "EPI/201902/0014", ImpAff: "EPI", ImpBus: "EPI-CARD OPERATIONS", IssueDesc: "Wrong inter-affiliate net settlement extracts uploaded, causing revenue loss on settlement of inter-affiliate transactions.", IssueSource: "Internal Audit Reviews", IssueOwner: "s.mensah@eprocess.example", RiskCat: "Execution, delivery & process management", RiskRating: "High", IssueStatus: "O", InputDate: "12/02/2019", IssueCloseDate: "", BusImpact: "Financial Loss", riskArea: "Card Operations", capRef: "EPI/201902/0014-CAP-01", capStatus: "O" },
    { tblID: 325, IssueNo: "EPI/201904/0007", ImpAff: "EPI", ImpBus: "EPI-CARD OPERATIONS", IssueDesc: "Wrong CMS rate uploaded for card transactions before treasury confirmation.", IssueSource: "Regulatory Reviews", IssueOwner: "s.mensah@eprocess.example", RiskCat: "Execution, delivery & process management", RiskRating: "Medium", IssueStatus: "O", InputDate: "03/04/2019", IssueCloseDate: "", BusImpact: "Financial Loss", riskArea: "Card Operations", capRef: "EPI/201904/0007-CAP-01", capStatus: "O" },
    { tblID: 331, IssueNo: "EPI/201906/0021", ImpAff: "EPI", ImpBus: "EPI-CARD OPERATIONS", IssueDesc: "Maker-checker was bypassed on manual journal entries in card settlement.", IssueSource: "Internal Audit Reviews", IssueOwner: "k.owusu@eprocess.example", RiskCat: "Processes — poor execution of procedures", RiskRating: "Medium", IssueStatus: "O", InputDate: "18/06/2019", IssueCloseDate: "", BusImpact: "Operational Efficiency", riskArea: "Card Operations", capRef: "EPI/201906/0021-CAP-01", capStatus: "O" },
    { tblID: 342, IssueNo: "EPI/201911/0009", ImpAff: "EPI", ImpBus: "EPIE0008 EPI-CENTRALISED RECONCILIATION", IssueDesc: "Suspense account differences aged over 90 days remain unreconciled.", IssueSource: "External Auditor Reviews", IssueOwner: "k.owusu@eprocess.example", RiskCat: "Processes — inadequate implementation of policies", RiskRating: "High", IssueStatus: "O", InputDate: "05/11/2019", IssueCloseDate: "", BusImpact: "Financial Loss", riskArea: "Reconciliation", capRef: "EPI/201911/0009-CAP-01", capStatus: "O" },
    { tblID: 350, IssueNo: "EPI/202001/0003", ImpAff: "EPI", ImpBus: "EPIE1171 EPI-IT OPERATIONS", IssueDesc: "Duplicate customer payments were not detected during batch processing.", IssueSource: "Internal Audit Reviews", IssueOwner: "a.faye@eprocess.example", RiskCat: "Execution, delivery & process management", RiskRating: "High", IssueStatus: "O", InputDate: "14/01/2020", IssueCloseDate: "", BusImpact: "Financial Loss", riskArea: "Core IT Infrastructure", capRef: "EPI/202001/0003-CAP-01", capStatus: "O" },
    { tblID: 356, IssueNo: "EPI/201908/0018", ImpAff: "EPI", ImpBus: "EPIE0008 EPI-CENTRALISED RECONCILIATION", IssueDesc: "Tellers accessed confidential management information on the reporting platform without restriction.", IssueSource: "Internal Audit Reviews", IssueOwner: "s.mensah@eprocess.example", RiskCat: "People — lack of segregation of duties", RiskRating: "Medium", IssueStatus: "O", InputDate: "22/08/2019", IssueCloseDate: "", BusImpact: "Reputational", riskArea: "Core IT Infrastructure", capRef: "EPI/201908/0018-CAP-01", capStatus: "O" },
    { tblID: 287, IssueNo: "EPI/201807/0033", ImpAff: "EPI", ImpBus: "EPI-CARD OPERATIONS", IssueDesc: "Legacy FX revaluation mismatch on desk 4.", IssueSource: "Regulatory Reviews", IssueOwner: "k.owusu@eprocess.example", RiskCat: "Execution, delivery & process management", RiskRating: "Low", IssueStatus: "C", InputDate: "30/07/2018", IssueCloseDate: "28/05/2021", BusImpact: "Operational Efficiency", riskArea: "Card Operations", capRef: "EPI/201807/0033-CAP-01", capStatus: "C" },
    { tblID: 401, IssueNo: "EPI/202605/0002", ImpAff: "EPI", ImpBus: "EPI-CARD OPERATIONS", IssueDesc: "Card scheme settlement gap for the May cycle.", IssueSource: "Internal Audit Reviews", IssueOwner: "s.mensah@eprocess.example", RiskCat: "Execution, delivery & process management", RiskRating: "Medium", IssueStatus: "O", InputDate: "15/05/2026", IssueCloseDate: "", BusImpact: "Financial Loss", riskArea: "Card Operations", capRef: "EPI/202605/0002-CAP-01", capStatus: "O" },
  ],
};

export const sampleCurrent: WorkbookData = {
  name: "Control_Testing_Framework_2026Q1.xlsx",
  sheet: "Controls",
  isSample: true,
  headers: [
    "EntityReference", "EntityDescription", "EntityLocation", "ControlReference",
    "ControlShortDescription", "ControlOwner", "RiskReference", "RiskDescription",
    "RiskDescriptionLong", "LastAssessmentDate", "IsAttested", "Performance Detail",
  ],
  rows: [
    { EntityReference: "ENT001382", EntityDescription: "EPI-CARD OPERATIONS", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR069607", ControlShortDescription: "Entry review and document protection", ControlOwner: "DBA Database Administrator", RiskReference: 67031, RiskDescription: "Revenue loss due to upload of wrong inter-affiliate net settlement", RiskDescriptionLong: "Risk of uploading wrong inter-affiliate net settlement resulting into revenue loss", LastAssessmentDate: "30/01/2026", IsAttested: "Yes", "Performance Detail": "Satisfactory" },
    { EntityReference: "ENT001382", EntityDescription: "EPI-CARD OPERATIONS", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR069608", ControlShortDescription: "Rate review", ControlOwner: "DBA Database Administrator", RiskReference: 67032, RiskDescription: "Revenue loss due to upload of wrong rate in CMS and Postilion", RiskDescriptionLong: "Risk of loading the wrong rate in CMS and Postilion causing potential revenue loss which are forex related", LastAssessmentDate: "30/01/2026", IsAttested: "Yes", "Performance Detail": "Satisfactory" },
    { EntityReference: "ENT001208", EntityDescription: "EPI-CENTRALISED RECONCILIATION", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR071215", ControlShortDescription: "Logical access review", ControlOwner: "IT Security Officer", RiskReference: 67095, RiskDescription: "Unrestricted staff access to confidential reports on the Business Objects platform", RiskDescriptionLong: "Risk that staff access confidential management reports on Business Objects without restriction", LastAssessmentDate: "22/02/2026", IsAttested: "Yes", "Performance Detail": "Needs improvement" },
    { EntityReference: "ENT001171", EntityDescription: "EPI-IT OPERATIONS", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR071310", ControlShortDescription: "Failed transaction monitoring", ControlOwner: "Core Banking Manager", RiskReference: 67110, RiskDescription: "Xpress accounts holding debit balances from failed transactions not reversed", RiskDescriptionLong: "Risk that failed transactions are not reversed leaving xpress accounts with debit balances", LastAssessmentDate: "15/03/2026", IsAttested: "No", "Performance Detail": "In progress" },
    { EntityReference: "ENT000915", EntityDescription: "EPI-BRANCH OPERATIONS", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR070101", ControlShortDescription: "Vault limit monitoring", ControlOwner: "Branch Operations Manager", RiskReference: 67040, RiskDescription: "Cash vault limits exceeded at branch locations", RiskDescriptionLong: "Risk that branch vaults hold cash above approved limits overnight", LastAssessmentDate: "10/02/2026", IsAttested: "Yes", "Performance Detail": "Satisfactory" },
    { EntityReference: "ENT000915", EntityDescription: "EPI-BRANCH OPERATIONS", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR070342", ControlShortDescription: "Dormant account review", ControlOwner: "Branch Operations Manager", RiskReference: 67055, RiskDescription: "Dormant account reactivation without approval", RiskDescriptionLong: "Risk that dormant accounts are reactivated without appropriate approval", LastAssessmentDate: "10/02/2026", IsAttested: "Yes", "Performance Detail": "Satisfactory" },
    { EntityReference: "ENT000733", EntityDescription: "EPI-PROCUREMENT", EntityLocation: "EPROCESS GHANA", ControlReference: "CTR069950", ControlShortDescription: "Vendor master review", ControlOwner: "Procurement Lead", RiskReference: 67021, RiskDescription: "Unapproved changes to the vendor master file", RiskDescriptionLong: "Risk of unapproved changes to vendor master data leading to fraudulent payments", LastAssessmentDate: "05/03/2026", IsAttested: "Yes", "Performance Detail": "Satisfactory" },
  ],
};

/* Expected outcome with default settings (cutoff 01 Apr 2026):
   covered HIGH    EPI/201902/0014 ↔ 67031 (settlement wording nearly identical)
   covered HIGH    EPI/201809/0002 ↔ CTR071215 (Business Objects access)
   covered HIGH    EPI/201809/0001 ↔ CTR071310 (xpress debit balances)
   covered MEDIUM  EPI/201908/0018 ↔ CTR071215 (tellers / confidential reports)
   covered LOW     EPI/201904/0007 ↔ 67032 (CMS rate — borderline, audit it)
   GAPS            EPI/201906/0021, EPI/201911/0009, EPI/202001/0003
   out of scope    EPI/201807/0033 (closed) · EPI/202605/0002 (opened after cutoff)
   controls never matched: CTR070101, CTR070342, CTR069950                     */
