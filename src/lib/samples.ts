import type { WorkbookData } from "./engine";

/* A realistic Ecap issue log + control-testing framework. The two files
   share NO column names and NO keys — they must meet on risk wording.

   Expected run (rule: open items before April 2026):
     HIGH    EPI/202601/0014  nostro breaks        <-> CTR061201 (same business line)
     HIGH    EPI/202601/0021  BO report access     <-> CTR061205 (same business line)
     HIGH    EPI/202602/0003  CMS rates            <-> CTR069608 (same business line)
     MEDIUM  EPI/202511/0092  vendor payment 77C   <-> CTR070201 (aligned, generic overlap)
     MEDIUM  EPI/202602/0011  FX revaluation       <-> CTR069608 (aligned, fx theme only)
     LOW     EPI/202602/0018  xpress debit balances <-> CTR061201 (settlement theme,
                                                             DIFFERENT business lines)
     GAP     EPI/202603/0007  dual control bypass   -> unrelated risk drivers
     GAP     EPI/202603/0025  dormant account KYC   -> nothing in the framework
     out of scope: EPI/202510/0047 (closed) · EPI/202604/0002 (opened after cutoff)
     controls never matched: CTR069607, CTR070112, CTR070415                          */

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

export const sampleBaseline: WorkbookData = {
  name: "Ecap_Exceptions_Baseline_FY26.xlsx",
  sheet: "Issues",
  isSample: true,
  headers: ["tblID", "IssueNo", "ImpAff", "ImpBus", "IssueDesc", "IssueImpact", "RiskCat", "IssueStatus", "InputDate"],
  rows: [
    { tblID: 501, IssueNo: "EPI/202601/0014", ImpAff: "EPI", ImpBus: "EPIE0008 EPI-CENTRALISED RECONCILIATION", IssueDesc: "Unreconciled nostro ledger breaks — GBP settlements pending over five days", IssueImpact: "Financial loss if inter-affiliate settlements remain unreconciled", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2026, 1, 12) },
    { tblID: 502, IssueNo: "EPI/202601/0021", ImpAff: "EPI", ImpBus: "EPIE0008 EPI-CENTRALISED RECONCILIATION", IssueDesc: "Tellers viewing confidential senior management reports on the business object platform", IssueImpact: "Leakage of confidential account data to outsiders", RiskCat: "People Risk", IssueStatus: "O", InputDate: d(2026, 1, 20) },
    { tblID: 503, IssueNo: "EPI/202602/0003", ImpAff: "EPI", ImpBus: "EPIE2210 EPI-CARD OPERATIONS", IssueDesc: "Wrong rates uploaded to CMS and Postilion", IssueImpact: "Forex related revenue loss from incorrect rate capture", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2026, 2, 3) },
    { tblID: 504, IssueNo: "EPI/202602/0018", ImpAff: "EPI", ImpBus: "EPIE1171 EPI-IT OPERATIONS", IssueDesc: "Xpress accounts in Ghana holding debit balances", IssueImpact: "Financial loss as customers withdraw before failed transactions are reversed", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2026, 2, 18) },
    { tblID: 505, IssueNo: "EPI/202603/0007", ImpAff: "EPI", ImpBus: "EPIE0301 EPI-E-PAYMENTS", IssueDesc: "Dual control bypass — payments initiated and released by a single officer", IssueImpact: "Unauthorized payment execution without independent verification", RiskCat: "People Risk", IssueStatus: "O", InputDate: d(2026, 3, 5) },
    { tblID: 506, IssueNo: "EPI/202603/0025", ImpAff: "EPI", ImpBus: "EPIE1171 EPI-IT OPERATIONS", IssueDesc: "Dormant account reactivated without KYC refresh", IssueImpact: "Fraud exposure on reactivated dormant accounts", RiskCat: "People Risk", IssueStatus: "O", InputDate: d(2026, 3, 25) },
    { tblID: 507, IssueNo: "EPI/202511/0092", ImpAff: "EPI", ImpBus: "EPIE0301 EPI-E-PAYMENTS", IssueDesc: "Vendor payment batch 77C posted in error", IssueImpact: "Financial loss under recovery — investigation ongoing", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2025, 11, 14) },
    { tblID: 508, IssueNo: "EPI/202602/0011", ImpAff: "EPI", ImpBus: "EPIE2210 EPI-CARD OPERATIONS", IssueDesc: "FX revaluation mismatch — desk 4", IssueImpact: "Revaluation differences vs treasury postings", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2026, 2, 11) },
    { tblID: 509, IssueNo: "EPI/202510/0047", ImpAff: "EPI", ImpBus: "EPIE1171 EPI-IT OPERATIONS", IssueDesc: "Stale interface queue — cleared and reconciled", IssueImpact: "None outstanding", RiskCat: "Operational Risk", IssueStatus: "C", InputDate: d(2025, 10, 5) },
    { tblID: 510, IssueNo: "EPI/202604/0002", ImpAff: "EPI", ImpBus: "EPIE2210 EPI-CARD OPERATIONS", IssueDesc: "Chargeback representment window missed — new this month", IssueImpact: "Revenue loss on disputed card transactions", RiskCat: "Operational Risk", IssueStatus: "O", InputDate: d(2026, 4, 2) },
  ],
};

export const sampleCurrent: WorkbookData = {
  name: "Control_Testing_Framework_Q1-26.xlsx",
  sheet: "Risks & Controls",
  isSample: true,
  headers: ["EntityReference", "EntityDescription", "EntityLocation", "ControlReference", "ControlShortDescription", "rcnNotes", "RiskReference", "RiskDescription", "RiskDescriptionLong", "LastAssessmentDate", "NextAssessmentDat", "IsAttested", "Performance Detail"],
  rows: [
    {
      EntityReference: "ENT001188", EntityDescription: "EPI-CENTRALISED RECONCILIATION", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR061201", ControlShortDescription: "Inter-affiliate settlement review",
      rcnNotes: "Confirm nostro movements tie to settlement files before sign-off",
      RiskReference: "67101", RiskDescription: "Unreconciled settlement breaks on the nostro ledger causing financial loss",
      RiskDescriptionLong: "Risk that inter-affiliate settlements remain unreconciled and ledger breaks age beyond five days",
      LastAssessmentDate: d(2026, 1, 30), NextAssessmentDat: d(2026, 4, 12), IsAttested: "Yes", "Performance Detail": "Satisfactory",
    },
    {
      EntityReference: "ENT001188", EntityDescription: "EPI-CENTRALISED RECONCILIATION", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR061205", ControlShortDescription: "User access review — business object reports",
      rcnNotes: "Quarterly review of report privileges against role matrix",
      RiskReference: "67102", RiskDescription: "Unauthorized staff access to confidential management reports",
      RiskDescriptionLong: "Risk that tellers can view confidential senior management reports on the business object platform without restriction",
      LastAssessmentDate: d(2026, 1, 30), NextAssessmentDat: d(2026, 4, 12), IsAttested: "Yes", "Performance Detail": "Satisfactory",
    },
    {
      EntityReference: "ENT001382", EntityDescription: "EPI-CARD OPERATIONS", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR069608", ControlShortDescription: "Rate review — CMS and Postilion",
      rcnNotes: "Rates rechecked against group treasury before upload",
      RiskReference: "67032", RiskDescription: "Revenue loss due to upload of wrong rate in CMS and Postilion",
      RiskDescriptionLong: "Risk of loading the wrong rate in CMS and Postilion causing potential revenue loss which are forex related",
      LastAssessmentDate: d(2026, 1, 30), NextAssessmentDat: d(2026, 4, 12), IsAttested: "Yes", "Performance Detail": "Satisfactory",
    },
    {
      EntityReference: "ENT001382", EntityDescription: "EPI-CARD OPERATIONS", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR069607", ControlShortDescription: "Entry review and document protection",
      rcnNotes: "Extracts reviewed and files encrypted before upload to affiliates",
      RiskReference: "67031", RiskDescription: "Revenue loss due to upload of wrong inter-affiliate net settlement",
      RiskDescriptionLong: "Risk of uploading wrong inter-affiliate net settlement resulting into revenue loss",
      LastAssessmentDate: d(2026, 1, 30), NextAssessmentDat: d(2026, 4, 12), IsAttested: "Yes", "Performance Detail": "Satisfactory",
    },
    {
      EntityReference: "ENT001455", EntityDescription: "EPI-E-PAYMENTS", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR070201", ControlShortDescription: "Duplicate payment screening",
      rcnNotes: "Batch payments screened for duplicates before release",
      RiskReference: "67114", RiskDescription: "Duplicate payments to vendors not detected before release causing financial loss",
      RiskDescriptionLong: "Risk that a payment batch is processed twice and vendor payments are not recovered",
      LastAssessmentDate: d(2026, 2, 14), NextAssessmentDat: d(2026, 5, 9), IsAttested: "Yes", "Performance Detail": "Needs improvement — 2 of 25 samples late",
    },
    {
      EntityReference: "ENT001502", EntityDescription: "EPI-FINANCE CONTROL", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR070112", ControlShortDescription: "Maker-checker review of manual journals",
      rcnNotes: "All manual journals require dual approval in the ledger",
      RiskReference: "67120", RiskDescription: "Manual journals posted without approval — unapproved entries hitting the ledger",
      RiskDescriptionLong: "Risk of manual journals escaping the maker-checker workflow",
      LastAssessmentDate: d(2026, 2, 14), NextAssessmentDat: d(2026, 5, 9), IsAttested: "No", "Performance Detail": "Not yet tested",
    },
    {
      EntityReference: "ENT001610", EntityDescription: "EPI-TREASURY", EntityLocation: "EPROCESS GHANA",
      ControlReference: "CTR070415", ControlShortDescription: "Collateral margin call review",
      rcnNotes: "Daily margin calls reconciled to the repo book",
      RiskReference: "67133", RiskDescription: "Margin call differences on the repo book not revalued timely",
      RiskDescriptionLong: "Risk that collateral calls are missed or revalued late",
      LastAssessmentDate: d(2026, 2, 14), NextAssessmentDat: d(2026, 5, 9), IsAttested: "Yes", "Performance Detail": "Satisfactory",
    },
  ],
};
