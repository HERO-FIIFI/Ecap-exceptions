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

export default function ConfigPanel({ cfg, onChange, base, curr }: Props) {
  const set = (patch: Partial<ReconConfig>) => onChange({ ...cfg, ...patch });
  const baseCols = base?.headers ?? [];
  const currCols = curr?.headers ?? [];
  const ready = Boolean(base && curr);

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

      <div className="grid gap-5 p-5 lg:grid-cols-[1.2fr_1fr_1fr]">
        {/* key columns */}
        <fieldset className="space-y-3">
          <legend className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Pair by key</legend>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Baseline key" value={cfg.baseKey} options={baseCols} onChange={(v) => set({ baseKey: v })} />
            <Select label="Current file key" value={cfg.currKey} options={currCols} onChange={(v) => set({ currKey: v })} />
          </div>
          <Select label="Description column" value={cfg.baseDesc} options={baseCols} optional onChange={(v) => set({ baseDesc: v })} />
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
          <div className="grid grid-cols-2 gap-3">
            <Select label="Baseline status" value={cfg.baseStatus} options={baseCols} onChange={(v) => set({ baseStatus: v })} />
            <Select label="Current status" value={cfg.currStatus} options={currCols} onChange={(v) => set({ currStatus: v })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Baseline amount" value={cfg.baseAmount} options={baseCols} optional onChange={(v) => set({ baseAmount: v })} />
            <Select label="Current amount" value={cfg.currAmount} options={currCols} optional onChange={(v) => set({ currAmount: v })} />
          </div>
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
