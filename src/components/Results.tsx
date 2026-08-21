import { useEffect, useMemo, useRef, useState } from "react";
import type { Category, ReconConfig, ReconResult } from "../lib/engine";
import { exportResults, fmtDate, fmtNum, ruleSentence } from "../lib/engine";

const CATEGORY_META: Record<Exclude<Category, "out_of_scope">, { label: string; short: string; dot: string; badge: string; bar: string }> = {
  exception: {
    label: "Missing in current file",
    short: "Exception",
    dot: "bg-coral-400",
    badge: "border-coral-400/50 bg-coral-400/10 text-coral-400",
    bar: "bg-coral-400",
  },
  status_changed: {
    label: "Status changed",
    short: "Status Δ",
    dot: "bg-amber-400",
    badge: "border-amber-400/50 bg-amber-400/10 text-amber-400",
    bar: "bg-amber-400",
  },
  value_diff: {
    label: "Amount variance",
    short: "Value Δ",
    dot: "bg-sky-400",
    badge: "border-sky-400/50 bg-sky-400/10 text-sky-400",
    bar: "bg-sky-400",
  },
  matched: {
    label: "Matched",
    short: "Matched",
    dot: "bg-mint-400",
    badge: "border-mint-400/50 bg-mint-400/10 text-mint-400",
    bar: "bg-mint-400",
  },
};

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function Stat({
  label,
  value,
  accent,
  big,
  foot,
}: {
  label: string;
  value: number;
  accent?: string;
  big?: boolean;
  foot?: string;
}) {
  const n = useCountUp(value);
  return (
    <div className={`rounded-sm border border-ink-700 bg-ink-850/80 px-4 py-3 transition-transform duration-200 hover:-translate-y-0.5 ${big ? "sm:col-span-2 sm:row-span-2 flex flex-col justify-center" : ""}`}>
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink-400">{label}</p>
      <p className={`font-display font-bold tabular-nums ${big ? "text-6xl" : "text-3xl"} ${accent ?? "text-ink-100"}`}>
        {n}
      </p>
      {foot && <p className="mt-0.5 font-mono text-[10px] text-amber-400/90">{foot}</p>}
    </div>
  );
}

type Filter = "all" | "fuzzy" | Category;

export default function Results({ result, cfg }: { result: ReconResult; cfg: ReconConfig }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const tableRef = useRef<HTMLDivElement>(null);

  const s = result.summary;
  const flagged = s.exceptions + s.statusChanged + s.valueDiff;

  const filters: { key: Filter; label: string; count: number; dot?: string; meta?: (typeof CATEGORY_META)[keyof typeof CATEGORY_META] }[] = [
    { key: "all", label: "All baseline rows", count: s.baselineRows },
    { key: "exception", label: "Exceptions", count: s.exceptions, meta: CATEGORY_META.exception },
    { key: "status_changed", label: "Status changed", count: s.statusChanged, meta: CATEGORY_META.status_changed },
    { key: "value_diff", label: "Value Δ", count: s.valueDiff, meta: CATEGORY_META.value_diff },
    { key: "matched", label: "Matched", count: s.matched, meta: CATEGORY_META.matched },
    { key: "fuzzy", label: "Fuzzy pairs", count: s.fuzzyMatches, dot: "bg-amber-400" },
    { key: "out_of_scope", label: "Out of scope", count: s.outOfScope },
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return result.rows.filter((r) => {
      if (filter === "fuzzy") {
        if (r.matchKind !== "fuzzy") return false;
      } else if (filter !== "all" && r.category !== filter) return false;
      if (q && !`${r.key} ${r.currKey ?? ""} ${r.description} ${r.baseStatus} ${r.currStatus} ${r.fieldDiffs.map((d) => `${d.base} ${d.curr}`).join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [result.rows, filter, query]);

  useEffect(() => {
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div ref={tableRef} className="scroll-mt-24 space-y-6">
      {/* verdict banner */}
      <div
        className={`flex flex-wrap items-center gap-x-6 gap-y-3 rounded-md border px-5 py-4 ${
          flagged > 0 ? "border-coral-400/40 bg-coral-400/5" : "border-mint-400/40 bg-mint-400/5"
        }`}
      >
        <svg viewBox="0 0 24 24" className={`h-8 w-8 ${flagged > 0 ? "text-coral-400" : "text-mint-400"}`} fill="none" stroke="currentColor" strokeWidth="1.6">
          {flagged > 0 ? (
            <>
              <path d="M12 3 2.5 20h19L12 3Z" strokeLinejoin="round" />
              <path d="M12 9.5v4.5" strokeLinecap="round" />
              <circle cx="12" cy="16.8" r="0.4" fill="currentColor" />
            </>
          ) : (
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="m8 12.5 2.7 2.7L16.5 9" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
        </svg>
        <div className="min-w-0 flex-1">
          <p className={`font-display text-xl font-bold ${flagged > 0 ? "text-coral-400" : "text-mint-400"}`}>
            {flagged > 0
              ? `${flagged} item${flagged === 1 ? "" : "s"} need attention`
              : "Clean reconciliation — every in-scope item is accounted for"}
          </p>
          <p className="font-mono text-[11px] text-ink-300">
            Rule: {ruleSentence(cfg)} · pairing: {cfg.matchMode === "fuzzy" ? `fuzzy ≥ ${Math.round((parseFloat(cfg.threshold) || 0.85) * 100)}%` : "strict"}
            {s.fuzzyMatches > 0 ? ` · ${s.fuzzyMatches} fuzzy-matched` : ""} · {s.newInCurrent} item{s.newInCurrent === 1 ? "" : "s"} only in the current file · run {result.ranAt}
          </p>
        </div>
        <button
          onClick={() => exportResults(result, cfg)}
          className="group flex items-center gap-2 rounded-sm border border-mint-400/50 bg-mint-400/10 px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-mint-400 transition-all hover:bg-mint-400/20 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-y-0.5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 4v11m0 0 4-4m-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
          </svg>
          Export report .xlsx
        </button>
      </div>

      {/* stat grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Exceptions — missing" value={s.exceptions} accent="text-coral-400" big />
        <Stat label="Status changed" value={s.statusChanged} accent="text-amber-400" />
        <Stat label="Amount variance" value={s.valueDiff} accent="text-sky-400" />
        <Stat
          label="Matched"
          value={s.matched}
          accent="text-mint-400"
          foot={s.fuzzyMatches > 0 ? `${s.fuzzyMatches} via fuzzy pairing` : undefined}
        />
        <Stat label="In scope" value={s.inScope} />
        <Stat label="Out of scope" value={s.outOfScope} accent="text-ink-300" />
        <Stat label="New in current file" value={s.newInCurrent} accent="text-ink-300" />
        <Stat label="Baseline rows" value={s.baselineRows} />
        <div className="rounded-sm border border-ink-700 bg-ink-850/80 px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink-400">Current file rows</p>
          <p className="font-display text-3xl font-bold tabular-nums text-ink-100">{s.currentRows}</p>
        </div>
      </div>

      {/* filters + search */}
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-all duration-200 active:scale-95 ${
                active
                  ? f.meta
                    ? f.meta.badge
                    : f.key === "fuzzy"
                      ? "border-amber-400/50 bg-amber-400/10 text-amber-400"
                      : "border-ink-200/60 bg-ink-100/10 text-ink-100"
                  : "border-ink-700 bg-ink-900/60 text-ink-300 hover:border-ink-500 hover:text-ink-100"
              }`}
            >
              {(f.meta || f.dot) && <span className={`h-1.5 w-1.5 rounded-full ${f.meta ? f.meta.dot : f.dot}`} />}
              {f.label}
              <span className={`tabular-nums ${active ? "" : "text-ink-500"}`}>{f.count}</span>
            </button>
          );
        })}
        <div className="relative ml-auto w-full sm:w-64">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search key, dept, description…"
            className="w-full rounded-sm border border-ink-700 bg-ink-900/70 py-2 pl-8 pr-3 font-mono text-xs text-ink-100 outline-none transition-colors placeholder:text-ink-500 focus:border-sky-400/60"
          />
        </div>
      </div>

      {/* table */}
      <div className="overflow-hidden rounded-md border border-ink-700 bg-ink-900/70">
        <div className="code-scroll overflow-x-auto">
          <table className="recon-table w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink-700 bg-ink-850/90 font-mono text-[10px] uppercase tracking-widest text-ink-400">
                <th className="px-4 py-3 font-medium">Key</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Open date</th>
                <th className="px-4 py-3 font-medium">Baseline status</th>
                <th className="px-4 py-3 font-medium">Current status</th>
                <th className="px-4 py-3 text-right font-medium">Variance</th>
                <th className="px-4 py-3 font-medium">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center font-mono text-xs text-ink-400">
                    Nothing in this slice — adjust the filter or the search.
                  </td>
                </tr>
              )}
              {visible.map((r, i) => {
                const meta = r.category === "out_of_scope" ? null : CATEGORY_META[r.category];
                const keyRewritten =
                  r.currKey != null &&
                  r.currKey.replace(/[^a-z0-9]/gi, "").toLowerCase() !==
                    r.key.replace(/[^a-z0-9]/gi, "").toLowerCase();
                return (
                  <tr
                    key={`${r.key}-${i}`}
                    className="animate-row-in border-b border-ink-800/80 last:border-0"
                    style={{ animationDelay: `${Math.min(i * 25, 400)}ms` }}
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-xs font-semibold text-ink-100">{r.key}</span>
                      {keyRewritten && (
                        <span className="mt-0.5 block font-mono text-[10px] text-amber-400/90" title="Key as written in the current file">
                          → {r.currKey}
                        </span>
                      )}
                    </td>
                    <td className={`max-w-[280px] truncate px-4 py-2.5 text-xs ${r.category === "out_of_scope" ? "text-ink-500" : "text-ink-200"}`} title={r.description}>
                      {r.description || "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-300">{fmtDate(r.date)}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-xs text-ink-200">{r.baseStatus || "—"}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      {r.currStatus === "not found" ? (
                        <span className="font-mono text-xs font-semibold text-coral-400">⌀ not found</span>
                      ) : (
                        <span className={`font-mono text-xs ${r.category === "status_changed" ? "font-semibold text-amber-400" : "text-ink-200"}`}>
                          {r.currStatus}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {r.variance == null ? (
                        <span className="text-ink-500">—</span>
                      ) : (
                        <span className={Math.abs(r.variance) > 0 ? (r.variance > 0 ? "text-sky-400" : "text-coral-400") : "text-ink-300"}>
                          {r.variance > 0 ? "+" : ""}
                          {fmtNum(r.variance)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col items-start gap-1">
                        {meta ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${meta.badge}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                            {meta.short}
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">skipped</span>
                        )}
                        {r.matchKind === "fuzzy" && (
                          <span
                            className="inline-flex items-center gap-1 rounded-sm border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-400"
                            title="Paired by fuzzy similarity, not exact key"
                          >
                            ≈ {Math.round((r.matchScore ?? 0) * 100)}% match
                          </span>
                        )}
                        {r.fieldDiffs.length > 0 && (
                          <span
                            className="inline-flex cursor-help items-center gap-1 rounded-sm border border-sky-400/40 bg-sky-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-sky-400"
                            title={r.fieldDiffs.map((d) => `${d.field}: “${d.base}” → “${d.curr}”`).join("\n")}
                          >
                            Δ {r.fieldDiffs.map((d) => d.field).join(" · ")}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-ink-700/70 px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-ink-500">
          <span>
            showing {visible.length} of {result.rows.length} baseline rows
          </span>
          <span>sorted by severity</span>
        </div>
      </div>
    </div>
  );
}
