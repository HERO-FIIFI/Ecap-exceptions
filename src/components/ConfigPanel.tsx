import type { ReconConfig, RoleDef, WorkbookData } from "../lib/engine";
import { ROLE_DEFS, ruleSentence } from "../lib/engine";

interface Props {
  cfg: ReconConfig;
  onChange: (cfg: ReconConfig) => void;
  base: WorkbookData | null;
  curr: WorkbookData | null;
}

function Select({
  value,
  options,
  optional,
  tint,
  onChange,
}: {
  value: string;
  options: string[];
  optional?: boolean;
  tint: "sky" | "mint";
  onChange: (v: string) => void;
}) {
  const border = tint === "sky" ? "focus:border-sky-400/70" : "focus:border-mint-400/70";
  const text = tint === "sky" ? "text-sky-300" : "text-mint-300";
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full cursor-pointer rounded-sm border border-ink-600 bg-ink-850 px-2 py-1.5 font-mono text-[11px] ${text} outline-none transition-colors hover:border-ink-400 ${border}`}
    >
      {optional && <option value="">— not used —</option>}
      {!optional && !value && <option value="">— pick a column —</option>}
      {options.map((o) => (
        <option key={o} value={o} className="text-ink-100">
          {o}
        </option>
      ))}
    </select>
  );
}

function RoleRow({
  def,
  cfg,
  baseCols,
  currCols,
  set,
}: {
  def: RoleDef;
  cfg: ReconConfig;
  baseCols: string[];
  currCols: string[];
  set: (patch: Partial<ReconConfig>) => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-sm border border-ink-700/60 bg-ink-850/40 px-3 py-2 transition-colors hover:border-ink-500">
      <div className="min-w-[132px] flex-1">
        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-300">{def.label}</p>
        {def.matchField && (
          <p className="font-mono text-[9px] uppercase tracking-wider text-amber-400/80">fuzzy-matched</p>
        )}
      </div>
      <div className="w-[38%] max-w-[210px]">
        {def.side === "curr" ? (
          <span className="block px-2 font-mono text-[10px] text-ink-600">n/a</span>
        ) : (
          <Select value={cfg[def.key]} options={baseCols} optional={def.optional} tint="sky" onChange={(v) => set({ [def.key]: v } as Partial<ReconConfig>)} />
        )}
      </div>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-ink-500" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 12h15m0 0-4.5-4.5M19 12l-4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="w-[38%] max-w-[210px]">
        <Select value={cfg[def.key]} options={currCols} optional={def.optional || def.side === "both"} tint="mint" onChange={(v) => set({ [def.key]: v } as Partial<ReconConfig>)} />
      </div>
    </div>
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
            <h3 className="font-display text-sm font-semibold tracking-wide text-ink-100">Field mapping &amp; match settings</h3>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
              the datasets name columns differently — each side maps on its own
            </p>
          </div>
        </div>
        <span className="rounded-sm border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 font-mono text-[11px] text-amber-400">
          {ruleSentence(cfg)}
        </span>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.5fr_1fr]">
        {/* column mapping */}
        <fieldset>
          <legend className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-amber-400">
            Column mapping
            <span className="font-mono text-[9px] normal-case tracking-normal text-ink-500">
              baseline <span className="text-sky-400">■</span> → control testing <span className="text-mint-400">■</span> · auto-detected with fuzzy header matching
            </span>
          </legend>
          <div className="grid gap-2 xl:grid-cols-2">
            {ROLE_DEFS.map((def) => (
              <RoleRow key={def.key} def={def} cfg={cfg} baseCols={baseCols} currCols={currCols} set={set} />
            ))}
          </div>
        </fieldset>

        <div className="space-y-6">
          {/* confidence bands */}
          <fieldset className="space-y-3">
            <legend className="mb-1 font-mono text-[10px] uppercase tracking-widest text-amber-400">Confidence bands</legend>
            <div className="grid grid-cols-3 gap-3">
              {[
                { k: "thLow" as const, label: "Match floor", chip: "bg-coral-400", hint: "below → gap" },
                { k: "thMed" as const, label: "Medium ≥", chip: "bg-sky-400", hint: "aligned lines" },
                { k: "thHigh" as const, label: "High ≥", chip: "bg-mint-400", hint: "aligned + strong terms" },
              ].map((t) => (
                <label key={t.k} className="block">
                  <span className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-400">
                    <span className={`h-1.5 w-1.5 rounded-full ${t.chip}`} />
                    {t.label}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={cfg[t.k]}
                    onChange={(e) => set({ [t.k]: e.target.value } as Partial<ReconConfig>)}
                    className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-2 font-mono text-xs text-ink-100 outline-none transition-colors hover:border-ink-400 focus:border-amber-400/70"
                  />
                  <span className="mt-0.5 block font-mono text-[9px] text-ink-500">{t.hint}</span>
                </label>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={cfg.synonymsOn}
                onClick={() => set({ synonymsOn: !cfg.synonymsOn })}
                className={`relative h-5 w-9 rounded-full transition-colors ${cfg.synonymsOn ? "bg-amber-400" : "bg-ink-600"}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink-950 transition-transform ${cfg.synonymsOn ? "translate-x-[18px]" : "translate-x-0.5"}`} />
              </button>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-300">
                Normalise synonyms
              </span>
            </label>
            <p className="font-mono text-[10px] leading-relaxed text-ink-500">
              treats “incorrect” = “wrong”, “tellers” = “staff”, “unrestricted” = “access”… so minor
              wording drift still lines up. Switch off for verbatim matching.
            </p>
          </fieldset>

          {/* scope rule */}
          <fieldset className="space-y-3">
            <legend className="mb-1 font-mono text-[10px] uppercase tracking-widest text-amber-400">Scope rule — which baseline rows count</legend>
            <div>
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">Count as “open” (comma separated)</span>
              <input
                type="text"
                value={cfg.openStatuses}
                onChange={(e) => set({ openStatuses: e.target.value })}
                className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-2 font-mono text-xs text-ink-100 outline-none transition-colors hover:border-ink-400 focus:border-amber-400/70"
              />
            </div>
            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-400">Opened before</span>
                <input
                  type="date"
                  value={cfg.cutoff}
                  disabled={!cfg.dateFilterOn}
                  onChange={(e) => set({ cutoff: e.target.value })}
                  className="w-full rounded-sm border border-ink-600 bg-ink-850 px-2.5 py-[7px] font-mono text-xs text-ink-100 outline-none transition-colors hover:border-ink-400 focus:border-amber-400/70 disabled:opacity-40"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 pb-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={cfg.dateFilterOn}
                  onClick={() => set({ dateFilterOn: !cfg.dateFilterOn })}
                  className={`relative h-5 w-9 rounded-full transition-colors ${cfg.dateFilterOn ? "bg-amber-400" : "bg-ink-600"}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink-950 transition-transform ${cfg.dateFilterOn ? "translate-x-[18px]" : "translate-x-0.5"}`} />
                </button>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-300">cutoff on</span>
              </label>
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
