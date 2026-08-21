import { useEffect, useMemo, useRef, useState } from "react";
import type { Confidence, CoverageResult, ReconConfig } from "../lib/engine";
import { exportResults, fmtDate, fmtPct, ruleSentence } from "../lib/engine";

const CONF_META: Record<Confidence, { label: string; dot: string; badge: string; text: string }> = {
  high: { label: "High", dot: "bg-mint-400", badge: "border-mint-400/50 bg-mint-400/10 text-mint-400", text: "text-mint-400" },
  medium: { label: "Medium", dot: "bg-sky-400", badge: "border-sky-400/50 bg-sky-400/10 text-sky-400", text: "text-sky-400" },
  low: { label: "Low · audit", dot: "bg-amber-400", badge: "border-amber-400/50 bg-amber-400/10 text-amber-400", text: "text-amber-400" },
};

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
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
  sub,
}: {
  label: string;
  value: number;
  accent?: string;
  big?: boolean;
  sub?: string;
}) {
  const n = useCountUp(value);
  return (
    <div className={`rounded-sm border border-ink-700 bg-ink-850/80 px-4 py-3 transition-transform duration-200 hover:-translate-y-0.5 ${big ? "sm:col-span-2 flex flex-col justify-center" : ""}`}>
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink-400">{label}</p>
      <p className={`font-display font-bold tabular-nums ${big ? "text-5xl" : "text-3xl"} ${accent ?? "text-ink-100"}`}>{n}</p>
      {sub && <p className="mt-0.5 font-mono text-[10px] text-ink-500">{sub}</p>}
    </div>
  );
}

type Filter = "all" | "covered" | Confidence | "gap" | "out_of_scope";

export default function Results({ result, cfg }: { result: CoverageResult; cfg: ReconConfig }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const tableRef = useRef<HTMLDivElement>(null);

  const s = result.summary;

  const filters: { key: Filter; label: string; count: number; dot?: string }[] = [
    { key: "all", label: "All in scope", count: s.openInScope },
    { key: "covered", label: "Covered", count: s.covered, dot: "bg-mint-400" },
    { key: "high", label: "High", count: s.high, dot: "bg-mint-400" },
    { key: "medium", label: "Medium", count: s.medium, dot: "bg-sky-400" },
    { key: "low", label: "Low", count: s.low, dot: "bg-amber-400" },
    { key: "gap", label: "Gaps", count: s.gaps, dot: "bg-coral-400" },
    { key: "out_of_scope", label: "Out of scope", count: s.outOfScope },
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return result.rows.filter((r) => {
      if (filter === "high" || filter === "medium" || filter === "low") {
        if (r.category !== "covered" || r.confidence !== filter) return false;
      } else if (filter !== "all" && r.category !== filter) return false;
      if (
        q &&
        !`${r.issueRef} ${r.issueDesc} ${r.business} ${r.controlRef} ${r.controlDesc} ${r.shared.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
        return false;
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
          s.gaps > 0 ? "border-coral-400/40 bg-coral-400/5" : "border-mint-400/40 bg-mint-400/5"
        }`}
      >
        <svg viewBox="0 0 24 24" className={`h-8 w-8 ${s.gaps > 0 ? "text-coral-400" : "text-mint-400"}`} fill="none" stroke="currentColor" strokeWidth="1.6">
          {s.gaps > 0 ? (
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
          <p className={`font-display text-xl font-bold ${s.gaps > 0 ? "text-coral-400" : "text-mint-400"}`}>
            {s.gaps > 0
              ? `${s.gaps} open exception${s.gaps === 1 ? "" : "s"} with no control-testing coverage`
              : "Every open exception maps to a tested control"}
          </p>
          <p className="font-mono text-[11px] text-ink-300">
            {ruleSentence(cfg)} · {s.covered} of {s.openInScope} in-scope exceptions covered · confidence{" "}
            <span className="text-mint-400">{s.high} high</span> / <span className="text-sky-400">{s.medium} medium</span> /{" "}
            <span className="text-amber-400">{s.low} low</span> · run {result.ranAt}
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
        <Stat label="Gaps — uncovered risks" value={s.gaps} accent="text-coral-400" big sub="no matching control found" />
        <Stat label="Open exceptions in scope" value={s.openInScope} />
        <Stat label="Covered by a control" value={s.covered} accent="text-mint-400" sub={`${fmtPct(s.openInScope ? s.covered / s.openInScope : 0)} coverage`} />
        <Stat label="Low confidence — audit" value={s.low} accent="text-amber-400" sub="borderline matches to verify" />
        <Stat label="High confidence" value={s.high} accent="text-mint-400" />
        <Stat label="Medium confidence" value={s.medium} accent="text-sky-400" />
        <Stat label="Controls matched" value={s.controlsMatched} sub={`of ${s.controlRows} in framework`} />
        <Stat label="Controls never matched" value={s.controlsUnused} accent="text-ink-300" />
        <Stat label="Out of scope" value={s.outOfScope} accent="text-ink-300" sub="closed or after cutoff" />
        <Stat label="Baseline rows" value={s.baselineRows} />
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
                  ? f.key === "gap"
                    ? "border-coral-400/60 bg-coral-400/10 text-coral-400"
                    : f.key === "out_of_scope" || f.key === "all"
                      ? "border-ink-200/60 bg-ink-100/10 text-ink-100"
                      : CONF_META[f.key as Confidence]
                        ? CONF_META[f.key as Confidence].badge
                        : "border-mint-400/50 bg-mint-400/10 text-mint-400"
                  : "border-ink-700 bg-ink-900/60 text-ink-300 hover:border-ink-500 hover:text-ink-100"
              }`}
            >
              {f.dot && <span className={`h-1.5 w-1.5 rounded-full ${f.dot}`} />}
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
            placeholder="Search issue, control, shared terms…"
            className="w-full rounded-sm border border-ink-700 bg-ink-900/70 py-2 pl-8 pr-3 font-mono text-xs text-ink-100 outline-none transition-colors placeholder:text-ink-500 focus:border-sky-400/60"
          />
        </div>
      </div>

      {/* coverage table */}
      <div className="overflow-hidden rounded-md border border-ink-700 bg-ink-900/70">
        <div className="code-scroll overflow-x-auto">
          <table className="recon-table w-full min-w-[1020px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink-700 bg-ink-850/90 font-mono text-[10px] uppercase tracking-widest text-ink-400">
                <th className="px-4 py-3 font-medium">Ecap exception</th>
                <th className="px-4 py-3 font-medium">Opened</th>
                <th className="px-4 py-3 font-medium">Business line</th>
                <th className="px-4 py-3 font-medium">Control-testing match</th>
                <th className="px-4 py-3 font-medium">Matched on</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Confidence</th>
                <th className="px-4 py-3 font-medium">Attested / perf</th>
                <th className="px-4 py-3 font-medium">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center font-mono text-xs text-ink-400">
                    Nothing in this slice — adjust the filter or the search.
                  </td>
                </tr>
              )}
              {visible.map((r, i) => (
                <tr
                  key={`${r.issueRef}-${i}`}
                  className="animate-row-in border-b border-ink-800/80 align-top last:border-0"
                  style={{ animationDelay: `${Math.min(i * 25, 400)}ms` }}
                >
                  <td className="max-w-[300px] px-4 py-2.5">
                    <p className="font-mono text-xs font-semibold text-ink-100">{r.issueRef || "—"}</p>
                    <p className={`truncate text-[11px] ${r.category === "out_of_scope" ? "text-ink-500" : "text-ink-300"}`} title={r.issueDesc}>
                      {r.issueDesc || "—"}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink-300">{fmtDate(r.date)}</td>
                  <td className="max-w-[170px] truncate px-4 py-2.5 font-mono text-[11px] text-ink-300" title={r.business}>
                    {r.business || "—"}
                  </td>
                  <td className="max-w-[260px] px-4 py-2.5">
                    {r.category === "gap" ? (
                      <span className="font-mono text-xs font-semibold text-coral-400">⌀ no control match</span>
                    ) : r.category === "out_of_scope" ? (
                      <span className="font-mono text-xs text-ink-500">—</span>
                    ) : (
                      <>
                        <p className="font-mono text-xs font-semibold text-mint-300">{r.controlRef}</p>
                        <p className="truncate text-[11px] text-ink-300" title={r.controlDesc}>
                          {r.controlDesc}
                        </p>
                        {!r.busAligned && (
                          <p
                            className="mt-1 inline-flex items-center gap-1 rounded-sm border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-400"
                            title={`Business lines differ: “${r.business || "—"}” vs “${r.controlEntity || "—"}” — capped at Low confidence, verify by hand`}
                          >
                            ≠ business line
                          </p>
                        )}
                      </>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-ink-400">
                    {r.matchedField || "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    {r.category === "covered" ? (
                      <div
                        className="flex items-center gap-2"
                        title={
                          r.shared.length || r.famShared.length
                            ? `shared terms: ${r.shared.join(", ") || "—"}${r.famShared.length ? ` · risk themes: ${r.famShared.join(", ")}` : ""}`
                            : undefined
                        }
                      >
                        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-ink-700">
                          <span
                            className={`block h-full rounded-full transition-all duration-700 ${
                              r.confidence === "high" ? "bg-mint-400" : r.confidence === "medium" ? "bg-sky-400" : "bg-amber-400"
                            }`}
                            style={{ width: `${Math.round(r.score * 100)}%` }}
                          />
                        </span>
                        <span className={`font-mono text-xs tabular-nums ${r.confidence ? CONF_META[r.confidence].text : ""}`}>
                          {fmtPct(r.score)}
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-ink-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {r.confidence ? (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${CONF_META[r.confidence].badge}`}
                        title={r.shared.length ? `shared terms: ${r.shared.join(", ")}` : undefined}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${CONF_META[r.confidence].dot}`} />
                        {CONF_META[r.confidence].label}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">
                        {r.category === "gap" ? "n/a" : "skipped"}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-ink-300">
                    {r.category === "covered" ? (
                      <>
                        {r.attested || "—"}
                        {r.performance && <span className="text-ink-500"> · {r.performance}</span>}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {r.category === "gap" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-sm border border-coral-400/50 bg-coral-400/10 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-coral-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-coral-400" />
                        Gap
                      </span>
                    ) : r.category === "covered" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-sm border border-mint-400/40 bg-mint-400/5 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-mint-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-mint-400" />
                        Covered
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500" title={r.scopeReason}>
                        {r.scopeReason ?? "out of scope"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-ink-700/70 px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-ink-500">
          <span>
            showing {visible.length} of {result.rows.length} baseline rows
          </span>
          <span>sorted audit-first: gaps, then weakest matches</span>
        </div>
      </div>
    </div>
  );
}
