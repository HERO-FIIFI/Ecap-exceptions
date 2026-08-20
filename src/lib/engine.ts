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
}

export interface ReconSummary {
  baselineRows: number;
  currentRows: number;
  inScope: number;
  matched: number;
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
  cutoff: string; // yyyy-mm-dd
  openStatuses: string; // comma separated
  tolerance: string; // numeric string
  dateFilterOn: boolean;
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
/* Auto-detection of columns                                           */
/* ------------------------------------------------------------------ */

const RULES: [keyof Pick<ReconConfig, "baseKey" | "baseDate" | "baseStatus" | "baseAmount" | "baseDesc">, RegExp][] = [
  ["baseKey", /(item|ref|id|number|no\.?|key|ticket|case)/i],
  ["baseDate", /(date|opened|created|logged|raised)/i],
  ["baseStatus", /(status|state|stage)/i],
  ["baseAmount", /(amount|value|amt|balance|exposure)/i],
  ["baseDesc", /(desc|item|name|memo|title|narrative|detail)/i],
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
    cutoff: "2026-04-01",
    openStatuses: "Open, Pending, In Progress",
    tolerance: "0.01",
    dateFilterOn: true,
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
    } else {
      cfg.baseDesc = bh;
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
/* The reconciliation itself                                           */
/* ------------------------------------------------------------------ */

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

  // index current file by normalized key
  const currByKey = new Map<string, Record<string, unknown>>();
  for (const r of curr.rows) {
    const k = norm(r[cfg.currKey]);
    if (k && !currByKey.has(k)) currByKey.set(k, r);
  }

  const rows: RowResult[] = [];
  let matched = 0,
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

    // scope rule: open before the cutoff date
    const isOpen = openVals.size === 0 || openVals.has(norm(baseStatus));
    const beforeCutoff = !cfg.dateFilterOn || !cutoff || (date != null && date < cutoff);
    const scoped = isOpen && beforeCutoff;

    if (!scoped) {
      outOfScope++;
      rows.push({
        key,
        description: String(r[cfg.baseDesc] ?? "").trim(),
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus: "—",
        baseAmount,
        currAmount: null,
        variance: null,
        category: "out_of_scope",
      });
      continue;
    }

    inScope++;
    const hit = currByKey.get(norm(key));

    if (!hit) {
      exceptions++;
      rows.push({
        key,
        description: String(r[cfg.baseDesc] ?? "").trim(),
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus: "not found",
        baseAmount,
        currAmount: null,
        variance: null,
        category: "exception",
      });
      continue;
    }

    const currStatus = String(hit[cfg.currStatus] ?? "").trim();
    const currAmount = cfg.currAmount ? toNumber(hit[cfg.currAmount]) : null;
    const variance =
      baseAmount != null && currAmount != null ? currAmount - baseAmount : null;

    if (norm(currStatus) !== norm(baseStatus)) {
      statusChanged++;
      rows.push({
        key,
        description: String(r[cfg.baseDesc] ?? "").trim(),
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "status_changed",
      });
    } else if (variance != null && Math.abs(variance) > tol) {
      valueDiff++;
      rows.push({
        key,
        description: String(r[cfg.baseDesc] ?? "").trim(),
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "value_diff",
      });
    } else {
      matched++;
      rows.push({
        key,
        description: String(r[cfg.baseDesc] ?? "").trim(),
        dateRaw: String(r[cfg.baseDate] ?? ""),
        date,
        baseStatus,
        currStatus,
        baseAmount,
        currAmount,
        variance,
        category: "matched",
      });
    }
  }

  // items present only in the current file
  const baseKeys = new Set(base.rows.map((r) => norm(r[cfg.baseKey])));
  const newInCurrent = curr.rows.filter(
    (r) => !baseKeys.has(norm(r[cfg.currKey]))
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
    Description: r.description,
    "Open Date": r.date ? r.date.toISOString().slice(0, 10) : r.dateRaw,
    "Baseline Status": r.baseStatus,
    "Current File Status": r.currStatus,
    "Baseline Amount": r.baseAmount ?? "",
    "Current Amount": r.currAmount ?? "",
    Variance: r.variance ?? "",
    Category: CATEGORY_LABEL[r.category],
  }));

  const summary = [
    ["Ecap Recon — reconciliation report", ""],
    ["Run at", result.ranAt],
    ["Rule", ruleSentence(cfg)],
    ["", ""],
    ["Baseline rows", result.summary.baselineRows],
    ["Current file rows", result.summary.currentRows],
    ["In scope", result.summary.inScope],
    ["Matched", result.summary.matched],
    ["Exceptions (missing)", result.summary.exceptions],
    ["Status changed", result.summary.statusChanged],
    ["Amount variance", result.summary.valueDiff],
    ["Out of scope", result.summary.outOfScope],
    ["New in current file", result.summary.newInCurrent],
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summary as (string | number)[][]);
  wsSummary["!cols"] = [{ wch: 30 }, { wch: 40 }];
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
