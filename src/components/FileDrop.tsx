import { useCallback, useRef, useState } from "react";
import type { WorkbookData } from "../lib/engine";
import { parseWorkbook } from "../lib/engine";

interface Props {
  id: "base" | "curr";
  title: string;
  role: string;
  accent: "sky" | "mint";
  data: WorkbookData | null;
  onData: (d: WorkbookData) => void;
  onClear: () => void;
  onLoadSample: () => void;
}

export default function FileDrop({
  title,
  role,
  accent,
  data,
  onData,
  onClear,
  onLoadSample,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  const accentText = accent === "sky" ? "text-sky-400" : "text-mint-400";
  const accentBorder = accent === "sky" ? "border-sky-400/40" : "border-mint-400/40";
  const accentBg = accent === "sky" ? "bg-sky-400/10" : "bg-mint-400/10";
  const accentSolid = accent === "sky" ? "bg-sky-400" : "bg-mint-400";

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
        setError("Please drop an .xlsx, .xls or .csv file.");
        return;
      }
      setError("");
      setReading(true);
      try {
        const parsed = await parseWorkbook(file);
        if (parsed.rows.length === 0) {
          setError("That sheet looks empty — no data rows found under the header.");
        } else {
          onData(parsed);
        }
      } catch {
        setError("Could not read that workbook. Is it a valid Excel file?");
      } finally {
        setReading(false);
      }
    },
    [onData]
  );

  return (
    <section
      className={`group relative flex flex-col rounded-md border transition-all duration-300 ${
        data
          ? `border-ink-700 bg-ink-900/80`
          : dragging
            ? `${accentBorder} ${accentBg}`
            : "border-ink-700 bg-ink-900/60 hover:border-ink-600"
      }`}
    >
      {/* header strip */}
      <div className="flex items-center gap-3 border-b border-ink-700/70 px-5 py-3.5">
        <span className={`h-2.5 w-2.5 rounded-full ${data ? accentSolid : "bg-ink-600"} transition-colors`} />
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold tracking-wide text-ink-100">
            {title}
          </h3>
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">{role}</p>
        </div>
        {data && (
          <button
            onClick={onClear}
            className="ml-auto shrink-0 rounded border border-ink-600 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-300 transition-colors hover:border-coral-400/60 hover:text-coral-400"
          >
            Remove
          </button>
        )}
      </div>

      {/* body */}
      <div className="flex-1 p-5">
        {data ? (
          <div className="animate-row-in space-y-4">
            <div className="flex items-start gap-3">
              <svg viewBox="0 0 24 24" className={`mt-0.5 h-8 w-8 shrink-0 ${accentText}`} fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M3 15h18M9 3v18" />
              </svg>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-ink-100" title={data.name}>
                  {data.name}
                </p>
                <p className="font-mono text-[11px] text-ink-400">
                  sheet “{data.sheet}” {data.isSample && <span className={`ml-1 rounded-sm ${accentBg} px-1.5 py-0.5 ${accentText}`}>sample</span>}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-2">
              {[
                ["Rows", data.rows.length],
                ["Columns", data.headers.length],
                ["Header row", "found ✓"],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-sm border border-ink-700 bg-ink-850 px-2.5 py-2">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-400">{label}</dt>
                  <dd className={`font-display text-lg font-semibold ${accentText}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-400">Detected columns</p>
              <div className="flex flex-wrap gap-1.5">
                {data.headers.map((h) => (
                  <span key={h} className="rounded-sm border border-ink-600 bg-ink-800 px-2 py-0.5 font-mono text-[11px] text-ink-200">
                    {h}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex h-full min-h-[190px] w-full flex-col items-center justify-center gap-3 rounded-sm border border-dashed transition-all duration-300 ${
              dragging
                ? `${accentBorder} ${accentBg} scale-[1.01]`
                : "border-ink-600 hover:border-ink-400 hover:bg-ink-850/50"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-9 w-9 transition-transform duration-300 ${dragging ? `${accentText} -translate-y-1 scale-110` : "text-ink-400"}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M12 16V4m0 0 4 4m-4-4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
            </svg>
            {reading ? (
              <span className="font-mono text-xs text-ink-300">reading workbook…</span>
            ) : (
              <>
                <span className="font-display text-sm font-medium text-ink-200">
                  Drop the .xlsx here
                </span>
                <span className="font-mono text-[11px] text-ink-400">
                  or click to browse · .xlsx / .xls / .csv
                </span>
              </>
            )}
          </button>
        )}

        {error && (
          <p className="mt-3 rounded-sm border border-coral-400/40 bg-coral-400/10 px-3 py-2 font-mono text-[11px] text-coral-400">
            {error}
          </p>
        )}

        {!data && (
          <div className="mt-4 flex items-center gap-2">
            <span className="h-px flex-1 bg-ink-700" />
            <button
              onClick={onLoadSample}
              className={`rounded-sm border ${accentBorder} ${accentBg} px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider ${accentText} transition-all hover:brightness-125 active:scale-95`}
            >
              Load sample data
            </button>
            <span className="h-px flex-1 bg-ink-700" />
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </section>
  );
}
