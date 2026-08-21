import * as XLSX from "xlsx";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Category =
  | "exception" // in baseline, missing from current file
  | "status_changed" // found, but status differs (e.g. closed over there)
  | "value_diff" // found, same status, amount moved beyond tolerance
  | "matched" // found, identical
  | "out_of_scope"; // filtered out by the date / status rule

export type MatchKind = "exact" | "fuzzy";

export interface FieldDiff {
  field: string; // dept / desc — same item, wording differs
  base: string;
  curr: string;
}

export interface RowResult {
  key: string;
  description: string;
  dateRaw: string;
  date: Date | null;
  baseStatus: string;
  currStatus: string;
  baseAmount: number | null;
  currAmount: number | null;
  variance: number | null;
  category: Category;
  currKey: string | null; // key as written in the current file
  matchKind: MatchKind | null;
  matchScore: number | null; // 0..1 similarity of the pairing
  fieldDiffs: FieldDiff[]; // e.g. dept: "EPI-Cards" -> "EPI2333 EPI-Cards"
}

export interface ReconSummary {
  baselineRows: number;
  currentRows: number;
  inScope: number;
  matched: number;
  fuzzyMatches: number;
  exceptions: number;
  statusChanged: number;
  valueDiff: number;
  outOfScope: number;
  newInCurrent: number;
}

export interface ReconResult {
  rows: RowResult[];
  summary: ReconSummary;
  ranAt: string;
}

export interface WorkbookData {
  name: string;
  sheet: string;
  headers: string[];
  rows: Record<string, unknown>[];
  isSample?: boolean;
}

export interface ReconConfig {
  baseKey: string;
  currKey: string;
  baseDate: string;
  currDate: string;
  baseStatus: string;
  currStatus: string;
  baseAmount: string;
  currAmount: string;
  baseDesc: string;
  currDesc: string;
  baseDept: string; // optional — department / cost centre / team
  currDept: string;
  cutoff: string; // yyyy-mm-dd
  openStatuses: string; // comma separated
  tolerance: string; // numeric string
  dateFilterOn: boolean;
  matchMode: MatchKind | "exact"; // "exact" | "fuzzy"
  threshold: string; // fuzzy acceptance, 0..1
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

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

  // First non-empty row is the header row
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

/* ------------------------------------------------------------------ */
/* Auto-detection of columns (each file mapped independently)          */
/* ------------------------------------------------------------------ */

type DetectField =
  | "baseKey"
  | "baseDate"
  | "baseStatus"
  | "baseAmount"
  | "baseDesc"
  | "baseDept";

const RULES: [DetectField, RegExp][] = [
  ["baseKey", /(item|ref|id|number|no\.?|key|ticket|case)/i],
  ["baseDate", /(date|opened|created|logged|raised)/i],
  ["baseStatus", /(status|state|stage)/i],
  ["baseAmount", /(amount|value|amt|balance|exposure)/i],
  ["baseDesc", /(desc|item|name|memo|title|narrative|detail)/i],
  ["baseDept", /(dept|department|cost.?cent|business.?unit|team|owner|desk|book)/i],
];

export function autoConfig(base: WorkbookData, curr: WorkbookData): ReconConfig {
  const cfg: ReconConfig = {
    baseKey: "",
    currKey: "",
    baseDate: "",
    currDate: "",
    baseStatus: "",
    currStatus: "",
    baseAmount: "",
    currAmount: "",
    baseDesc: "",
    currDesc: "",
    baseDept: "",
    currDept: "",
    cutoff: "2026-04-01",
    openStatuses: "Open, Pending, In Progress",
    tolerance: "0.01",
    dateFilterOn: true,
    matchMode: "fuzzy",
    threshold: "0.85",
  };
  const pick = (headers: string[], re: RegExp) =>
    headers.find((h) => re.test(h)) ?? "";

  for (const [field, re] of RULES) {
    const bh = pick(base.headers, re);
    const ch = pick(curr.headers, re);
    if (field === "baseKey") {
      cfg.baseKey = bh;
      cfg.currKey = ch || bh;
    } else if (field === "baseDate") {
      cfg.baseDate = bh;
      cfg.currDate = ch || bh;
    } else if (field === "baseStatus") {
      cfg.baseStatus = bh;
      cfg.currStatus = ch || bh;
    } else if (field === "baseAmount") {
      cfg.baseAmount = bh;
      cfg.currAmount = ch || bh;
    } else if (field === "baseDesc") {
      cfg.baseDesc = bh;
      cfg.currDesc = ch || bh;
    } else {
      cfg.baseDept = bh;
      cfg.currDept = ch || bh;
    }
  }
  return cfg;
}

/* ------------------------------------------------------------------ */
/* Value coercion                                                      */
/* ------------------------------------------------------------------ */

export function toDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) return v;
  if (typeof v === "number" && isFinite(v)) {
    // Excel serial date
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return isNaN(d.getTime()) ? null : d;
  }
  const s = String(v).trim();
  if (!s) return null;
  // dd/mm/yyyy or dd-mm-yyyy
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    const y = dmy[3].length === 2 ? 2000 + +dmy[3] : +dmy[3];
    const d = new Date(Date.UTC(y, +dmy[2] - 1, +dmy[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function toNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[^\d.-]/g, ""));
  return isNaN(n) ? null : n;
}

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

export function fmtDate(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function fmtNum(n: number | null): string {
  if (n == null) return "—";
  return n.toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/* ------------------------------------------------------------------ */
/* Fuzzy similarity                                                    */
/* ------------------------------------------------------------------ */

const normKey = (s: unknown) =>
  String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const keyTokens = (s: unknown): Set<string> =>
  new Set(
    String(s ?? "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  );

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[n];
}

/**
 * Similarity between two cell values, tolerant to punctuation, case and
 * extra tokens: "EPI-Cards" vs "EPI2333 EPI-Cards" -> 0.95.
 * 1 = identical once normalised, 0.95 = token containment, else Levenshtein.
 */
export function similarity(a: unknown, b: unknown): number {
  const na = normKey(a);
  const nb = normKey(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = keyTokens(a);
  const tb = keyTokens(b);
  if (ta.size && tb.size) {
    const aInB = [...ta].every((t) => tb.has(t));
    const bInA = [...tb].every((t) => ta.has(t));
    if (aInB || bInA) return 0.95;
  }
  const A = na.slice(0, 80);
  const B = nb.slice(0, 80);
  return Math.max(0, 1 - levenshtein(A, B) / Math.max(A.length, B.length));
}

/* ------------------------------------------------------------------ */
/* The reconciliation itself                                           */
/* ------------------------------------------------------------------ */

interface Cand {
  idx: number;
  row: Record<string, unknown>;
  nk: string;
  tokens: Set<string>;
  dept: string;
  desc: string;
}

export function reconcile(
  base: WorkbookData,
  curr: WorkbookData,
  cfg: ReconConfig
): ReconResult {
  const openVals = new Set(
    cfg.openStatuses
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const cutoff = cfg.cutoff ? new Date(cfg.cutoff + "T00:00:00") : null;
  const tol = parseFloat(cfg.tolerance) || 0;

  const fuzzyOn = cfg.matchMode === "fuzzy";
  const hasDept = Boolean(cfg.baseDept && cfg.currDept);
  const hasDesc = Boolean(cfg.baseDesc && cfg.currDesc);
  // signal weights for the combined fuzzy score
  const wKey = hasDept && hasDesc ? 0.6 : hasDept || hasDesc ? 0.7 : 1;
  const wDept = hasDept ? (hasDesc ? 0.25 : 0.3) : 0;
  const wDesc = hasDesc ? 0.15 : 0;
  // with only a key signal, demand a stricter bar so one-digit-off
  // reference numbers don't pair up by accident
  const rawThreshold = parseFloat(cfg.threshold) || 0.85;
  const threshold = hasDept || hasDesc ? rawThreshold : Math.max(rawThreshold, 0.9);

  // index current file (columns may be named differently over there)
  const cands: Cand[] = curr.rows.map((row, idx) => ({
    idx,
    row,
    nk: normKey(row[cfg.currKey]),
    tokens: keyTokens(row[cfg.currKey]),
    dept: String(row[cfg.currDept] ?? ""),
    desc: String(row[cfg.currDesc] ?? ""),
  }));
  const byNk = new Map<string, Cand>();
  for (const c of cands) if (c.nk && !byNk.has(c.nk)) byNk.set(c.nk, c);
  const used = new Set<number>();

  function findMatch(
    keyRaw: string,
    deptRaw: string,
    descRaw: string
  ): { cand: Cand; score: number; kind: MatchKind } | null {
    // fast path: normalised-key equality ("ECAP 1041" == "ECAP-1041")
    const nk = normKey(keyRaw);
    if (nk) {
      const fast = byNk.get(nk);
      if (fast && !used.has(fast.idx)) return { cand: fast, score: 1, kind: "exact" };
    }
    if (!fuzzyOn) return null;

    const bTokens = keyTokens(keyRaw);
    const bLen = nk.length;
    let best: Cand | null = null;
    let bestScore = 0;

    for (const c of cands) {
      if (used.has(c.idx)) continue;

      // cheap upper bound on the key similarity -> prune hopeless pairs
      let keyUpper = 0;
      let tokenIncl = false;
      if (bLen && c.nk.length) {
        if (bTokens.size && c.tokens.size) {
          tokenIncl =
            [...bTokens].every((t) => c.tokens.has(t)) ||
            [...c.tokens].every((t) => bTokens.has(t));
        }
        keyUpper = tokenIncl
          ? 0.95
          : Math.min(bLen, c.nk.length) / Math.max(bLen, c.nk.length);
      }
      const upper = wKey * keyUpper + wDept + wDesc;
      if (upper < threshold) continue;

      const keySim = tokenIncl
        ? 0.95
        : nk && c.nk
          ? similarity(keyRaw, c.row[cfg.currKey])
          : 0;
      const score =
        wKey * keySim +
        (wDept ? wDept * similarity(deptRaw, c.dept) : 0) +
        (wDesc ? wDesc * similarity(descRaw, c.desc) : 0);

      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best && bestScore >= threshold)
      return { cand: best, score: bestScore, kind: "fuzzy" };
    return null;
  }

  const rows: RowResult[] = [];
  let matched = 0,
    fuzzyMatches = 0,
    exceptions = 0,
    statusChanged = 0,
    valueDiff = 0,
    outOfScope = 0,
    inScope = 0;

  for (const r of base.rows) {
    const key = String(r[cfg.baseKey] ?? "").trim();
    const date = toDate(r[cfg.baseDate]);
    const baseStatus = String(r[cfg.baseStatus] ?? "").trim();
    const baseAmount = cfg.baseAmount ? toNumber(r[cfg.baseAmount]) : null;
    const description = cfg.baseDesc ? String(r[cfg.baseDesc] ?? "").trim() : "";

    // scope rule: open before the cutoff date
    const isOpen = openVals.size === 0 || openVals.has(norm(baseStatus));
    const beforeCutoff = !cfg.dateFilterOn || !cutoff || (date != null && date < cutoff);
    const scoped = isOpen && beforeCutoff;

    if (!scoped) {
      outOfScope++;
      rows.push({
        key,
        description,
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus: "—",
        baseAmount,
        currAmount: null,
        variance: null,
        category: "out_of_scope",
        currKey: null,
        matchKind: null,
        matchScore: null,
        fieldDiffs: [],
      });
      continue;
    }

    inScope++;
    const deptRaw = hasDept ? String(r[cfg.baseDept] ?? "") : "";
    const descRaw = hasDesc ? String(r[cfg.baseDesc] ?? "") : "";
    const hit = findMatch(key, deptRaw, descRaw);

    if (!hit) {
      exceptions++;
      rows.push({
        key,
        description,
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus: "not found",
        baseAmount,
        currAmount: null,
        variance: null,
        category: "exception",
        currKey: null,
        matchKind: null,
        matchScore: null,
        fieldDiffs: [],
      });
      continue;
    }

    used.add(hit.cand.idx);
    const cRow = hit.cand.row;
    const currKeyRaw = String(cRow[cfg.currKey] ?? "").trim();
    const currStatus = String(cRow[cfg.currStatus] ?? "").trim();
    const currAmount = cfg.currAmount ? toNumber(cRow[cfg.currAmount]) : null;
    const variance =
      baseAmount != null && currAmount != null ? currAmount - baseAmount : null;

    // same item, wording not entirely identical -> surface the deltas
    const fieldDiffs: FieldDiff[] = [];
    if (hasDept) {
      const b = String(r[cfg.baseDept] ?? "").trim();
      const c = String(cRow[cfg.currDept] ?? "").trim();
      if ((b || c) && norm(b) !== norm(c)) fieldDiffs.push({ field: "dept", base: b, curr: c });
    }
    if (hasDesc) {
      const b = String(r[cfg.baseDesc] ?? "").trim();
      const c = String(cRow[cfg.currDesc] ?? "").trim();
      if ((b || c) && norm(b) !== norm(c)) fieldDiffs.push({ field: "desc", base: b, curr: c });
    }

    if (hit.kind === "fuzzy") fuzzyMatches++;

    if (norm(currStatus) !== norm(baseStatus)) {
      statusChanged++;
      rows.push({
        key,
        description,
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "status_changed",
        currKey: currKeyRaw,
        matchKind: hit.kind,
        matchScore: hit.score,
        fieldDiffs,
      });
    } else if (variance != null && Math.abs(variance) > tol) {
      valueDiff++;
      rows.push({
        key,
        description,
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "value_diff",
        currKey: currKeyRaw,
        matchKind: hit.kind,
        matchScore: hit.score,
        fieldDiffs,
      });
    } else {
      matched++;
      rows.push({
        key,
        description,
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "matched",
        currKey: currKeyRaw,
        matchKind: hit.kind,
        matchScore: hit.score,
        fieldDiffs,
      });
    }
  }

  // items present only in the current file (never paired, unknown key)
  const baseNks = new Set(base.rows.map((r) => normKey(r[cfg.baseKey])));
  const newInCurrent = cands.filter(
    (c) => !used.has(c.idx) && !baseNks.has(c.nk)
  ).length;

  // sort: exceptions first, then changes, diffs, matched, out of scope
  const order: Record<Category, number> = {
    exception: 0,
    status_changed: 1,
    value_diff: 2,
    matched: 3,
    out_of_scope: 4,
  };
  rows.sort((a, b) => order[a.category] - order[b.category]);

  return {
    rows,
    summary: {
      baselineRows: base.rows.length,
      currentRows: curr.rows.length,
      inScope,
      matched,
      fuzzyMatches,
      exceptions,
      statusChanged,
      valueDiff,
      outOfScope,
      newInCurrent,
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

/* ------------------------------------------------------------------ */
/* Excel export                                                        */
/* ------------------------------------------------------------------ */

const CATEGORY_LABEL: Record<Category, string> = {
  exception: "EXCEPTION — missing in current file",
  status_changed: "Status changed in current file",
  value_diff: "Amount variance",
  matched: "Matched",
  out_of_scope: "Out of scope (rule filter)",
};

export function exportResults(result: ReconResult, cfg: ReconConfig) {
  const body = result.rows.map((r) => ({
    "Item Key": r.key,
    "Current File Key": r.currKey ?? "",
    Description: r.description,
    "Open Date": r.date ? r.date.toISOString().slice(0, 10) : r.dateRaw,
    "Baseline Status": r.baseStatus,
    "Current File Status": r.currStatus,
    "Baseline Amount": r.baseAmount ?? "",
    "Current Amount": r.currAmount ?? "",
    Variance: r.variance ?? "",
    Match: r.matchKind ? `${r.matchKind}${r.matchScore != null && r.matchScore < 1 ? ` ${Math.round(r.matchScore * 100)}%` : ""}` : "",
    "Field Differences": r.fieldDiffs
      .map((d) => `${d.field}: "${d.base}" -> "${d.curr}"`)
      .join("; "),
    Category: CATEGORY_LABEL[r.category],
  }));

  const summary = [
    ["Ecap Recon — reconciliation report", ""],
    ["Run at", result.ranAt],
    ["Rule", ruleSentence(cfg)],
    ["Pairing mode", cfg.matchMode === "fuzzy" ? `fuzzy (accept ≥ ${Math.round((parseFloat(cfg.threshold) || 0.85) * 100)}%)` : "strict key equality"],
    ["", ""],
    ["Baseline rows", result.summary.baselineRows],
    ["Current file rows", result.summary.currentRows],
    ["In scope", result.summary.inScope],
    ["Matched", result.summary.matched],
    ["…of which fuzzy-matched", result.summary.fuzzyMatches],
    ["Exceptions (missing)", result.summary.exceptions],
    ["Status changed", result.summary.statusChanged],
    ["Amount variance", result.summary.valueDiff],
    ["Out of scope", result.summary.outOfScope],
    ["New in current file", result.summary.newInCurrent],
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summary as (string | number)[][]);
  wsSummary["!cols"] = [{ wch: 30 }, { wch: 44 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");
  const wsAll = XLSX.utils.json_to_sheet(body);
  XLSX.utils.book_append_sheet(wb, wsAll, "All results");
  const wsExc = XLSX.utils.json_to_sheet(
    body.filter((r) => r.Category.startsWith("EXCEPTION"))
  );
  XLSX.utils.book_append_sheet(wb, wsExc, "Exceptions");
  XLSX.writeFile(wb, `ecap-recon-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function ruleSentence(cfg: ReconConfig): string {
  const cut = cfg.cutoff
    ? new Date(cfg.cutoff + "T00:00:00").toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      })
    : "any date";
  return cfg.dateFilterOn
    ? `Open items (status: ${cfg.openStatuses}) opened before ${cut}`
    : `All items with status: ${cfg.openStatuses}`;
}
