import type { ReconConfig, WorkbookData } from "../lib/engine";
import { ruleSentence } from "../lib/engine";

interface Props {
  cfg: ReconConfig;
  onChange: (cfg: ReconConfig) => void;
  base: WorkbookData | null;
  curr: WorkbookData | null;
}

function Select({
  label,
  value,
  options,
  optional,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  optional?: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">
        {label}
        {optional && <span className="text-ink-600"> · optional</span>}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-2 font-mono text-xs text-ink-100 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400"
      >
        {optional && <option value="">— not used —</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function ColumnPair({
  label,
  baseValue,
  currValue,
  baseCols,
  currCols,
  optional,
  onChange,
}: {
  label: string;
  baseValue: string;
  currValue: string;
  baseCols: string[];
  currCols: string[];
  optional?: boolean;
  onChange: (patch: { base: string; curr: string }) => void;
}) {
  return (
    <div>
      <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-ink-400">
        {label}
        {optional && <span className="text-ink-600"> · optional</span>}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <select
          value={baseValue}
          onChange={(e) => onChange({ base: e.target.value, curr: currValue })}
          className="w-full cursor-pointer rounded-sm border border-ink-600 bg-ink-850 px-2 py-2 font-mono text-xs text-sky-300/90 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400"
        >
          {optional && <option value="">— not used —</option>}
          {baseCols.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-ink-500" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 12h15m0 0-4.5-4.5M19 12l-4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <select
          value={currValue}
          onChange={(e) => onChange({ base: baseValue, curr: e.target.value })}
          className="w-full cursor-pointer rounded-sm border border-ink-600 bg-ink-850 px-2 py-2 font-mono text-xs text-mint-300/90 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400"
        >
          {optional && <option value="">— not used —</option>}
          {currCols.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function ConfigPanel({ cfg, onChange, base, curr }: Props) {
  const set = (patch: Partial<ReconConfig>) => onChange({ ...cfg, ...patch });
  const baseCols = base?.headers ?? [];
  const currCols = curr?.headers ?? [];
  const ready = Boolean(base && curr);
  const fuzzy = cfg.matchMode === "fuzzy";
  const pct = Math.round((parseFloat(cfg.threshold) || 0.85) * 100);

  return (
    <div className={`rounded-md border border-ink-700 bg-ink-900/70 transition-opacity duration-500 ${ready ? "opacity-100" : "pointer-events-none opacity-40"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700/70 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <div>
            <h3 className="font-display text-sm font-semibold tracking-wide text-ink-100">Match rule</h3>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">how items get paired &amp; flagged</p>
          </div>
        </div>
        <span className="rounded-sm border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 font-mono text-[11px] text-amber-400">
          {ruleSentence(cfg)}
        </span>
      </div>

      <p className="border-b border-ink-800/80 px-5 py-2.5 font-mono text-[10px] uppercase tracking-widest text-ink-500">
        <span className="text-sky-400">■</span> baseline column <span className="mx-2 text-ink-600">→</span>
        <span className="text-mint-400">■</span> current column — the two files may name things differently
      </p>

      <div className="grid gap-5 p-5 lg:grid-cols-[1.25fr_1fr_1fr]">
        {/* pairing */}
        <fieldset className="space-y-3">
          <legend className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Pair by key</legend>
          <ColumnPair
            label="Key / reference"
            baseValue={cfg.baseKey}
            currValue={cfg.currKey}
            baseCols={baseCols}
            currCols={currCols}
            onChange={({ base: b, curr: c }) => set({ baseKey: b, currKey: c })}
          />
          <ColumnPair
            label="Description"
            baseValue={cfg.baseDesc}
            currValue={cfg.currDesc}
            baseCols={baseCols}
            currCols={currCols}
            optional
            onChange={({ base: b, curr: c }) => set({ baseDesc: b, currDesc: c })}
          />
          <ColumnPair
            label="Department / cost centre"
            baseValue={cfg.baseDept}
            currValue={cfg.currDept}
            baseCols={baseCols}
            currCols={currCols}
            optional
            onChange={({ base: b, curr: c }) => set({ baseDept: b, currDept: c })}
          />

          {/* match mode */}
          <div className="rounded-sm border border-ink-700/80 bg-ink-850/60 p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-400">Pairing mode</span>
              <div className="flex overflow-hidden rounded-sm border border-ink-600">
                <button
                  type="button"
                  onClick={() => set({ matchMode: "exact" })}
                  className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    !fuzzy ? "bg-sky-400/15 text-sky-400" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  Strict
                </button>
                <button
                  type="button"
                  onClick={() => set({ matchMode: "fuzzy" })}
                  className={`border-l border-ink-600 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    fuzzy ? "bg-amber-400/15 text-amber-400" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  Fuzzy ≈
                </button>
              </div>
            </div>
            {fuzzy ? (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-ink-400">
                  <span>Accept from</span>
                  <span className="tabular-nums text-amber-400">≥ {pct}% similar</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={0.95}
                  step={0.05}
                  value={parseFloat(cfg.threshold) || 0.85}
                  onChange={(e) => set({ threshold: e.target.value })}
                  className="w-full accent-amber-400"
                  aria-label="Fuzzy similarity threshold"
                />
                <p className="font-mono text-[10px] leading-relaxed text-ink-500">
                  Scores key + dept + description together, so “EPI-Cards” still pairs with
                  “EPI2333 EPI-Cards” — and the wording delta is reported, not swallowed.
                </p>
              </div>
            ) : (
              <p className="mt-2 font-mono text-[10px] leading-relaxed text-ink-500">
                Only normalised-key equality pairs items (“ECAP 1041” = “ECAP-1041”). Anything
                renamed is flagged as missing.
              </p>
            )}
          </div>
        </fieldset>

        {/* scope rule */}
        <fieldset className="space-y-3">
          <legend className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Scope rule</legend>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Baseline date" value={cfg.baseDate} options={baseCols} onChange={(v) => set({ baseDate: v })} />
            <div>
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">Opened before</span>
              <input
                type="date"
                value={cfg.cutoff}
                disabled={!cfg.dateFilterOn}
                onChange={(e) => set({ cutoff: e.target.value })}
                className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-[7px] font-mono text-xs text-ink-100 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400 disabled:opacity-40"
              />
            </div>
          </div>
          <div>
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">Count as “open” (comma separated)</span>
            <input
              type="text"
              value={cfg.openStatuses}
              onChange={(e) => set({ openStatuses: e.target.value })}
              className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-2 font-mono text-xs text-ink-100 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 pt-1">
            <button
              type="button"
              role="switch"
              aria-checked={cfg.dateFilterOn}
              onClick={() => set({ dateFilterOn: !cfg.dateFilterOn })}
              className={`relative h-5 w-9 rounded-full transition-colors ${cfg.dateFilterOn ? "bg-amber-400" : "bg-ink-600"}`}
            >
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink-950 transition-transform ${cfg.dateFilterOn ? "translate-x-[18px]" : "translate-x-0.5"}`} />
            </button>
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-300">
              Apply the date cutoff
            </span>
          </label>
        </fieldset>

        {/* status & amount */}
        <fieldset className="space-y-3">
          <legend className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Status &amp; amounts</legend>
          <ColumnPair
            label="Status"
            baseValue={cfg.baseStatus}
            currValue={cfg.currStatus}
            baseCols={baseCols}
            currCols={currCols}
            onChange={({ base: b, curr: c }) => set({ baseStatus: b, currStatus: c })}
          />
          <ColumnPair
            label="Amount"
            baseValue={cfg.baseAmount}
            currValue={cfg.currAmount}
            baseCols={baseCols}
            currCols={currCols}
            optional
            onChange={({ base: b, curr: c }) => set({ baseAmount: b, currAmount: c })}
          />
          <div>
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">Amount tolerance</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cfg.tolerance}
              onChange={(e) => set({ tolerance: e.target.value })}
              className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-2 font-mono text-xs text-ink-100 outline-none transition-colors focus:border-amber-400/70 hover:border-ink-400"
            />
          </div>
        </fieldset>
      </div>
    </div>
  );
}
