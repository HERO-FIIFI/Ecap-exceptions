import * as XLSX from "xlsx";

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */

export type Category = "covered" | "gap" | "out_of_scope";
export type Confidence = "high" | "medium" | "low";

export type RoleKey =
  | "baseRef"
  | "baseText"
  | "baseStatus"
  | "baseDate"
  | "baseBus"
  | "baseRiskCat"
  | "currRef"
  | "currText"
  | "currText2"
  | "currEntity"
  | "currAttested"
  | "currPerf";

export interface RoleDef {
  key: RoleKey;
  label: string;
  side: "both" | "curr";
  optional?: boolean;
  matchField?: boolean; // this column carries the text we fuzzy-match on
  syn: string[];
}

/* Role vocabulary — also drives fuzzy header auto-detection, so a header
   like “NextAssessmentDat” (typo included) still finds its slot.        */
export const ROLE_DEFS: RoleDef[] = [
  { key: "baseRef", label: "Issue reference", side: "both", syn: ["issue no", "issue ref", "issue id", "issue number", "reference", "ref", "id"] },
  { key: "baseText", label: "Issue description", side: "both", matchField: true, syn: ["issue desc", "issue description", "description", "desc", "issue detail"] },
  { key: "baseStatus", label: "Issue status", side: "both", syn: ["issue status", "status", "state"] },
  { key: "baseDate", label: "Opened / input date", side: "both", syn: ["input date", "open date", "opened", "date raised", "created", "logged"] },
  { key: "baseBus", label: "Business / entity line", side: "both", optional: true, syn: ["imp bus", "business", "business line", "entity", "department", "dept", "unit"] },
  { key: "baseRiskCat", label: "Risk category", side: "both", optional: true, syn: ["risk cat", "risk category", "risk type", "risk family"] },
  { key: "currRef", label: "Control reference", side: "both", syn: ["control reference", "control ref", "control id", "control no", "control"] },
  { key: "currText", label: "Risk description", side: "both", matchField: true, syn: ["risk description", "risk desc", "risk"] },
  { key: "currText2", label: "Risk text (secondary)", side: "both", optional: true, matchField: true, syn: ["risk description long", "risk detail", "control short description", "control description"] },
  { key: "currEntity", label: "Control entity / business", side: "both", optional: true, syn: ["entity description", "entity", "business unit", "department"] },
  { key: "currAttested", label: "Attested", side: "curr", optional: true, syn: ["is attested", "attested", "attestation"] },
  { key: "currPerf", label: "Performance / test result", side: "curr", optional: true, syn: ["performance detail", "performance", "assessment result", "test result", "rating"] },
];

export interface ReconConfig extends Record<RoleKey, string> {
  cutoff: string; // yyyy-mm-dd
  dateFilterOn: boolean;
  openStatuses: string; // comma separated
  thLow: string; // match floor  -> below = gap
  thMed: string; // >= medium
  thHigh: string; // >= high
  synonymsOn: boolean;
}

export interface CoverageRow {
  issueRef: string;
  issueDesc: string;
  business: string;
  riskCat: string;
  status: string;
  dateRaw: string;
  date: Date | null;
  controlRef: string;
  controlDesc: string;
  matchedField: string;
  score: number;
  confidence: Confidence | null;
  shared: string[];
  attested: string;
  performance: string;
  category: Category;
  scopeReason?: string;
}

export interface CoverageSummary {
  baselineRows: number;
  controlRows: number;
  openInScope: number;
  covered: number;
  high: number;
  medium: number;
  low: number;
  gaps: number;
  outOfScope: number;
  controlsMatched: number;
  controlsUnused: number;
}

export interface CoverageResult {
  rows: CoverageRow[];
  summary: CoverageSummary;
  ranAt: string;
}

export interface WorkbookData {
  name: string;
  sheet: string;
  headers: string[];
  rows: Record<string, unknown>[];
  isSample?: boolean;
}

/* ================================================================== */
/* Parsing                                                             */
/* ================================================================== */

export async function parseWorkbook(file: File): Promise<WorkbookData> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const raw: unknown[][] = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: "",
    raw: true,
  });

  let headerIdx = 0;
  while (
    headerIdx < raw.length &&
    raw[headerIdx].every((c) => c === "" || c == null)
  ) {
    headerIdx++;
  }
  const headers = (raw[headerIdx] ?? []).map((h, i) => {
    const s = String(h ?? "").trim();
    return s || `Column ${colLetter(i)}`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let i = headerIdx + 1; i < raw.length; i++) {
    const line = raw[i];
    if (line.every((c) => c === "" || c == null)) continue;
    const rec: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      rec[h] = line[idx];
    });
    rows.push(rec);
  }

  return { name: file.name, sheet: sheetName, headers, rows };
}

function colLetter(i: number): string {
  let s = "";
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/* ================================================================== */
/* Text normalisation & fuzzy similarity                               */
/* ================================================================== */

const STOP = new Set(
  (
    "a,an,the,and,or,of,to,in,on,for,with,by,that,this,these,those,which,are,was,were,is,be,been,being," +
    "have,has,had,will,would,can,could,should,shall,may,might,must,their,there,they,them,it,its,as,at," +
    "from,into,before,after,over,under,due,also,such,per,via,when,where,what,who,how,if,then,than,so," +
    "do,does,did,done,during,each,both,few,more,most,other,some,through,between,against,about,above," +
    "below,again,once,here,because,until,while,your,you,my,his,her,our,him,she,he,upon,within,without," +
    "not,no,all,any,only,own,same,very,just,now,up,down,out,off,further,having,doing,had,were,ten"
  ).split(",")
);

/* Domain synonyms so “incorrect” meets “wrong” and “tellers” meets “staff”. */
const SYN_GROUPS: [string[], string][] = [
  [["wrong", "incorrect", "incorrectly", "erroneous", "error", "errors"], "wrong"],
  [["rate", "rates"], "rate"],
  [["loss", "losses", "leakage"], "loss"],
  [["account", "accounts"], "account"],
  [["balance", "balances"], "balance"],
  [["report", "reports", "reporting"], "report"],
  [["access", "restrict", "restricted", "restriction", "restrictions", "unrestricted"], "access"],
  [["confidential", "confidentiality"], "confidential"],
  [["revenue", "income"], "revenue"],
  [["settlement", "settlements", "settling"], "settlement"],
  [["upload", "uploads", "uploaded", "uploading"], "upload"],
  [["customer", "customers", "client", "clients"], "customer"],
  [["transaction", "transactions"], "transaction"],
  [["control", "controls"], "control"],
  [["fraud", "fraudulent"], "fraud"],
  [["fail", "failed", "failure", "failures"], "fail"],
  [["reverse", "reversed", "reversal", "reversals", "unreversed"], "reverse"],
  [["withdraw", "withdrawal", "withdrawals", "withdrawn"], "withdraw"],
  [["staff", "teller", "tellers", "user", "users", "personnel"], "staff"],
  [["entry", "entries"], "entry"],
  [["review", "reviews", "reviewed"], "review"],
  [["check", "checks", "checked", "checker"], "check"],
  [["detect", "detected", "detection"], "detect"],
  [["reconcile", "reconciled", "reconciliation", "unreconciled"], "reconcile"],
  [["approve", "approved", "approval", "unapproved"], "approve"],
  [["document", "documents", "documentation"], "document"],
  [["payment", "payments"], "payment"],
  [["difference", "differences", "discrepancy", "discrepancies", "mismatch"], "difference"],
];
const SYN: Record<string, string> = {};
SYN_GROUPS.forEach(([members, canon]) => members.forEach((m) => (SYN[m] = canon)));

export function tokenize(v: unknown, synonymsOn: boolean): string[] {
  const s = String(v ?? "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\b\d+\b/g, " ")
    .replace(/[-/]/g, " ");
  const out: string[] = [];
  for (const w of s.split(/\s+/)) {
    if (w.length < 2 || STOP.has(w)) continue;
    out.push(synonymsOn ? SYN[w] ?? w : w);
  }
  return out;
}

function levRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  a = a.slice(0, 220);
  b = b.slice(0, 220);
  const m = a.length;
  const n = b.length;
  let prev = new Array(n + 1);
  let cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return 1 - prev[n] / Math.max(m, n);
}

function tokenSim(a: string[], b: string[]): { dice: number; contain: number; inter: number } {
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  A.forEach((t) => {
    if (B.has(t)) inter++;
  });
  if (!inter || !A.size || !B.size) return { dice: 0, contain: 0, inter: 0 };
  return {
    dice: (2 * inter) / (A.size + B.size),
    contain: inter / Math.min(A.size, B.size),
    inter,
  };
}

/** Best-signal fuzzy score between two free-text fields. */
export function textScore(
  ta: string[],
  tb: string[],
  rawA: string,
  rawB: string
): { score: number; shared: string[] } {
  const A = new Set(ta);
  const B = new Set(tb);
  if (!A.size || !B.size) return { score: 0, shared: [] };
  const shared = [...A].filter((t) => B.has(t));
  if (!shared.length) return { score: 0, shared: [] };
  const { dice, contain } = tokenSim(ta, tb);
  const seq = levRatio(
    rawA.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(),
    rawB.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()
  );
  const score = Math.min(0.98, Math.max(dice, contain * 0.95, seq * 0.85));
  return { score, shared: shared.sort((x, y) => y.length - x.length).slice(0, 8) };
}

/* ================================================================== */
/* Fuzzy column auto-detection                                         */
/* ================================================================== */

const normHeader = (h: string) =>
  h.toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();

function headerScore(header: string, syns: string[]): number {
  const hn = normHeader(header);
  const ht = tokenize(header, false);
  let best = 0;
  for (const syn of syns) {
    const sn = normHeader(syn);
    const st = tokenize(syn, false);
    const { dice, contain } = tokenSim(ht, st);
    const tok = Math.max(dice, contain);
    const s = 0.55 * tok + 0.45 * levRatio(hn.replace(/ /g, ""), sn.replace(/ /g, ""));
    if (s > best) best = s;
  }
  return best;
}

export function autoConfig(base: WorkbookData, curr: WorkbookData): ReconConfig {
  const cfg: ReconConfig = {
    baseRef: "",
    baseText: "",
    baseStatus: "",
    baseDate: "",
    baseBus: "",
    baseRiskCat: "",
    currRef: "",
    currText: "",
    currText2: "",
    currEntity: "",
    currAttested: "",
    currPerf: "",
    cutoff: "2026-04-01",
    dateFilterOn: true,
    openStatuses: "O, Open, In Progress, Pending, Active, Outstanding",
    thLow: "0.50",
    thMed: "0.65",
    thHigh: "0.82",
    synonymsOn: true,
  };
  const usedBase = new Set<string>();
  const usedCurr = new Set<string>();
  for (const def of ROLE_DEFS) {
    const headers = def.side === "curr" ? curr.headers : base.headers;
    const used = def.side === "curr" ? usedCurr : usedBase;
    let bestH = "";
    let bestS = 0;
    for (const h of headers) {
      if (used.has(h)) continue;
      const s = headerScore(h, def.syn);
      if (s > bestS) {
        bestS = s;
        bestH = h;
      }
    }
    if (bestH && bestS >= 0.5) {
      cfg[def.key] = bestH;
      used.add(bestH);
    }
  }
  return cfg;
}

/* ================================================================== */
/* Value coercion & formatting                                         */
/* ================================================================== */

export function toDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) return v;
  if (typeof v === "number" && isFinite(v)) {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return isNaN(d.getTime()) ? null : d;
  }
  const s = String(v).trim();
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    const y = dmy[3].length === 2 ? 2000 + +dmy[3] : +dmy[3];
    const d = new Date(Date.UTC(y, +dmy[2] - 1, +dmy[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function fmtDate(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtPct(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function confidenceOf(score: number, cfg: ReconConfig): Confidence {
  const hi = parseFloat(cfg.thHigh) || 0.82;
  const med = parseFloat(cfg.thMed) || 0.65;
  if (score >= hi) return "high";
  if (score >= med) return "medium";
  return "low";
}

/* ================================================================== */
/* The coverage check itself                                           */
/* ================================================================== */

export function reconcile(
  base: WorkbookData,
  curr: WorkbookData,
  cfg: ReconConfig
): CoverageResult {
  const openVals = new Set(
    cfg.openStatuses
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const cutoff = cfg.cutoff ? new Date(cfg.cutoff + "T00:00:00") : null;
  const thLow = parseFloat(cfg.thLow) || 0.5;

  const str = (r: Record<string, unknown>, col: string) =>
    col ? String(r[col] ?? "").trim() : "";

  // Pre-tokenise the control-testing side once.
  const matchFields: { col: string; label: string }[] = [];
  if (cfg.currText) matchFields.push({ col: cfg.currText, label: cfg.currText });
  if (cfg.currText2) matchFields.push({ col: cfg.currText2, label: cfg.currText2 });

  const controls = curr.rows.map((r) => ({
    row: r,
    ref: str(r, cfg.currRef),
    desc: str(r, cfg.currText),
    entityToks: tokenize(str(r, cfg.currEntity), cfg.synonymsOn),
    attested: str(r, cfg.currAttested),
    perf: str(r, cfg.currPerf),
    fields: matchFields
      .map((f) => {
        const raw = str(r, f.col);
        return { label: f.label, raw, toks: tokenize(raw, cfg.synonymsOn) };
      })
      .filter((f) => f.raw),
  }));

  const rows: CoverageRow[] = [];
  const matchedControls = new Set<number>();
  let openInScope = 0,
    covered = 0,
    high = 0,
    medium = 0,
    low = 0,
    gaps = 0,
    outOfScope = 0;

  for (const r of base.rows) {
    const issueRef = str(r, cfg.baseRef);
    const issueDesc = str(r, cfg.baseText);
    const business = str(r, cfg.baseBus);
    const riskCat = str(r, cfg.baseRiskCat);
    const status = str(r, cfg.baseStatus);
    const dateRaw = str(r, cfg.baseDate);
    const date = toDate(r[cfg.baseDate]);

    const isOpen = openVals.size === 0 || openVals.has(status.toLowerCase());
    const beforeCutoff =
      !cfg.dateFilterOn || !cutoff || (date != null && date < cutoff);

    const base: CoverageRow = {
      issueRef,
      issueDesc,
      business,
      riskCat,
      status,
      dateRaw,
      date,
      controlRef: "",
      controlDesc: "",
      matchedField: "",
      score: 0,
      confidence: null,
      shared: [],
      attested: "",
      performance: "",
      category: "out_of_scope",
    };

    if (!isOpen || !beforeCutoff) {
      outOfScope++;
      base.scopeReason = !isOpen ? `status “${status || "—"}”` : "opened after cutoff";
      rows.push(base);
      continue;
    }

    openInScope++;
    const issueToks = tokenize(issueDesc, cfg.synonymsOn);
    const busToks = tokenize(business, cfg.synonymsOn);

    let best = { idx: -1, field: "", score: 0, shared: [] as string[] };
    controls.forEach((c, idx) => {
      for (const f of c.fields) {
        const t = textScore(issueToks, f.toks, issueDesc, f.raw);
        let s = t.score;
        // business-line alignment nudges borderline pairs over the line
        if (busToks.length && c.entityToks.length && s >= 0.3) {
          const { dice } = tokenSim(busToks, c.entityToks);
          s = Math.min(0.98, s + 0.1 * dice);
        }
        if (s > best.score) {
          best = { idx, field: f.label, score: s, shared: t.shared };
        }
      }
    });

    if (best.idx >= 0 && best.score >= thLow) {
      const c = controls[best.idx];
      matchedControls.add(best.idx);
      covered++;
      const conf = confidenceOf(best.score, cfg);
      if (conf === "high") high++;
      else if (conf === "medium") medium++;
      else low++;
      rows.push({
        ...base,
        category: "covered",
        confidence: conf,
        controlRef: c.ref,
        controlDesc: c.desc,
        matchedField: best.field,
        score: best.score,
        shared: best.shared,
        attested: c.attested,
        performance: c.perf,
      });
    } else {
      gaps++;
      rows.push({ ...base, category: "gap" });
    }
  }

  const order: Record<Category, number> = { gap: 0, covered: 1, out_of_scope: 2 };
  rows.sort((a, b) => {
    if (order[a.category] !== order[b.category]) return order[a.category] - order[b.category];
    if (a.category === "covered" && b.category === "covered") return a.score - b.score; // audit-first: weakest matches on top
    return 0;
  });

  return {
    rows,
    summary: {
      baselineRows: base.rows.length,
      controlRows: curr.rows.length,
      openInScope,
      covered,
      high,
      medium,
      low,
      gaps,
      outOfScope,
      controlsMatched: matchedControls.size,
      controlsUnused: curr.rows.length - matchedControls.size,
    },
    ranAt: new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

/* ================================================================== */
/* Excel export                                                        */
/* ================================================================== */

const VERDICT_LABEL: Record<Category, string> = {
  gap: "GAP — no control-testing coverage found",
  covered: "Covered by control",
  out_of_scope: "Out of scope (rule filter)",
};

export function exportResults(result: CoverageResult, cfg: ReconConfig) {
  const body = result.rows.map((r) => ({
    "Issue Ref": r.issueRef,
    "Issue Description": r.issueDesc,
    "Business Line": r.business,
    "Risk Category": r.riskCat,
    Status: r.status,
    "Open Date": r.date ? r.date.toISOString().slice(0, 10) : r.dateRaw,
    Verdict: VERDICT_LABEL[r.category] + (r.scopeReason ? ` — ${r.scopeReason}` : ""),
    Confidence: r.confidence ? r.confidence.toUpperCase() : "",
    "Match %": r.category === "covered" ? Math.round(r.score * 100) : "",
    "Matched On": r.matchedField,
    "Shared Terms": r.shared.join(", "),
    "Control Ref": r.controlRef,
    "Control Risk Description": r.controlDesc,
    Attested: r.attested,
    "Performance Detail": r.performance,
  }));

  const s = result.summary;
  const summary = [
    ["Ecap Recon — control-testing coverage report", ""],
    ["Run at", result.ranAt],
    ["Rule", ruleSentence(cfg)],
    ["Confidence bands", `High ≥ ${cfg.thHigh} · Medium ≥ ${cfg.thMed} · floor ${cfg.thLow}`],
    ["Synonym normalisation", cfg.synonymsOn ? "on" : "off"],
    ["", ""],
    ["Baseline rows", s.baselineRows],
    ["Control-testing rows", s.controlRows],
    ["Open exceptions in scope", s.openInScope],
    ["Covered by a control", s.covered],
    ["  — high confidence", s.high],
    ["  — medium confidence", s.medium],
    ["  — low confidence (audit)", s.low],
    ["GAPS — no coverage found", s.gaps],
    ["Out of scope", s.outOfScope],
    ["Controls matched", `${s.controlsMatched} of ${s.controlRows}`],
    ["Controls never matched", s.controlsUnused],
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summary as (string | number)[][]);
  wsSummary["!cols"] = [{ wch: 34 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");
  const wsAll = XLSX.utils.json_to_sheet(body);
  XLSX.utils.book_append_sheet(wb, wsAll, "Coverage");
  const wsGaps = XLSX.utils.json_to_sheet(
    body.filter((r) => String(r.Verdict).startsWith("GAP"))
  );
  XLSX.utils.book_append_sheet(wb, wsGaps, "Gaps");
  XLSX.writeFile(wb, `ecap-control-coverage-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function ruleSentence(cfg: ReconConfig): string {
  const cut = cfg.cutoff
    ? new Date(cfg.cutoff + "T00:00:00").toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      })
    : "any date";
  return cfg.dateFilterOn
    ? `Open exceptions (status: ${cfg.openStatuses}) opened before ${cut}`
    : `Open exceptions (status: ${cfg.openStatuses})`;
}
