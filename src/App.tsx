import { useCallback, useEffect, useRef, useState } from "react";
import FileDrop from "./components/FileDrop";
import ConfigPanel from "./components/ConfigPanel";
import Results from "./components/Results";
import PythonSection from "./components/PythonSection";
import type { CoverageResult, ReconConfig, WorkbookData } from "./lib/engine";
import { autoConfig, reconcile } from "./lib/engine";
import { sampleBaseline, sampleCurrent } from "./lib/samples";

/* ---------- scroll reveal ---------- */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

const RUN_STEPS = [
  "Reading the Ecap issue log…",
  "Indexing control-testing risk text…",
  "Fuzzy matching issues ↔ controls…",
  "Scoring confidence & writing the report…",
];

function StepHeading({ n, kicker, title, sub }: { n: string; kicker: string; title: string; sub: string }) {
  return (
    <div className="mb-6 flex items-end gap-5">
      <span className="font-display text-6xl font-bold leading-none text-ink-700 sm:text-7xl" aria-hidden>
        {n}
      </span>
      <div className="pb-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-400">{kicker}</p>
        <h2 className="font-display text-2xl font-bold text-ink-100 sm:text-3xl">{title}</h2>
        <p className="mt-1 max-w-xl text-sm text-ink-300">{sub}</p>
      </div>
    </div>
  );
}

export default function App() {
  useReveal();

  const [base, setBase] = useState<WorkbookData | null>(null);
  const [curr, setCurr] = useState<WorkbookData | null>(null);
  const [cfg, setCfg] = useState<ReconConfig | null>(null);
  const [result, setResult] = useState<CoverageResult | null>(null);
  const [runStep, setRunStep] = useState(-1); // -1 idle
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // auto-build config once both workbooks are present
  useEffect(() => {
    if (base && curr && !cfg) setCfg(autoConfig(base, curr));
  }, [base, curr, cfg]);

  const clearAll = (which: "base" | "curr" | "all") => {
    if (which === "base" || which === "all") setBase(null);
    if (which === "curr" || which === "all") setCurr(null);
    if (which === "all") {
      setCfg(null);
      setResult(null);
    }
  };

  const runWith = useCallback(
    (b: WorkbookData, c: WorkbookData, g: ReconConfig) => {
      if (runStep >= 0) return;
      setResult(null);
      RUN_STEPS.forEach((_, i) => {
        timers.current.push(window.setTimeout(() => setRunStep(i), i * 480));
      });
      timers.current.push(
        window.setTimeout(() => {
          setResult(reconcile(b, c, g));
          setRunStep(-1);
        }, RUN_STEPS.length * 480 + 250)
      );
    },
    [runStep]
  );

  const run = useCallback(() => {
    if (!base || !curr || !cfg) return;
    runWith(base, curr, cfg);
  }, [base, curr, cfg, runWith]);

  const startDemo = useCallback(() => {
    const b = sampleBaseline;
    const c = sampleCurrent;
    const g = autoConfig(b, c);
    setBase(b);
    setCurr(c);
    setCfg(g);
    runWith(b, c, g);
  }, [runWith]);

  // auto-demo on first load: load both samples, run the matcher, land on results
  const demoFired = useRef(false);
  useEffect(() => {
    if (demoFired.current) return;
    demoFired.current = true;
    const t1 = window.setTimeout(() => {
      const b = sampleBaseline;
      const c = sampleCurrent;
      const g = autoConfig(b, c);
      setBase(b);
      setCurr(c);
      setCfg(g);
    }, 650);
    const t2 = window.setTimeout(() => {
      runWith(sampleBaseline, sampleCurrent, autoConfig(sampleBaseline, sampleCurrent));
    }, 1050);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [runWith]);

  const running = runStep >= 0;
  const ready = Boolean(base && curr && cfg);

  return (
    <div className="min-h-screen">
      {/* ambient layers */}
      <div className="ledger-bg" />
      <div className="glow left-[-10%] top-[-15%] h-[480px] w-[480px] bg-sky-400/8" />
      <div className="glow right-[-8%] top-[30%] h-[420px] w-[420px] bg-mint-400/6" />
      <div className="glow bottom-[-20%] left-[25%] h-[460px] w-[460px] bg-amber-400/5" />

      {/* ---------- top bar ---------- */}
      <header className="sticky top-0 z-40 border-b border-ink-700/70 bg-ink-950/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3">
          <svg viewBox="0 0 32 32" className="h-8 w-8" fill="none" aria-hidden>
            <rect x="2" y="2" width="28" height="28" rx="4" stroke="#5bc8f5" strokeWidth="2" />
            <path d="M2 11h28M11 2v28" stroke="#5bc8f5" strokeWidth="1.2" opacity="0.6" />
            <path d="m15 20 3 3 6-7" stroke="#3ddc97" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p className="font-display text-lg font-bold leading-tight tracking-tight text-ink-100">
              Ecap <span className="text-sky-400">Recon</span>
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-400">
              control-testing coverage checker
            </p>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <span className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-ink-400 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-mint-400" style={{ animation: "pulse-dot 2.2s ease-in-out infinite" }} />
              runs 100% in your browser
            </span>
            <button
              onClick={startDemo}
              disabled={running}
              className="group flex items-center gap-2 rounded-sm border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-400 transition-all hover:bg-amber-400/20 active:scale-95 disabled:cursor-wait disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" className={`h-3 w-3 ${running ? "animate-spin" : "transition-transform group-hover:scale-125"}`} fill="currentColor">
                {running ? (
                  <path d="M12 3a9 9 0 1 0 9 9" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                ) : (
                  <path d="M7 4.5v15l13-7.5-13-7.5Z" />
                )}
              </svg>
              {running ? "running…" : "demo run"}
            </button>
            <a
              href="#automate"
              className="rounded-sm border border-ink-600 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-200 transition-colors hover:border-mint-400/60 hover:text-mint-400"
            >
              Python script ↓
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5">
        {/* ---------- opening: the pipeline ---------- */}
        <section className="relative pb-14 pt-12 sm:pt-16">
          {/* floating column letters */}
          <span className="pointer-events-none absolute right-[4%] top-6 hidden select-none font-display text-[120px] font-bold leading-none text-sky-400/5 lg:block" style={{ animation: "float-letter 7s ease-in-out infinite", ["--rot" as string]: "8deg" }}>
            A
          </span>
          <span className="pointer-events-none absolute right-[14%] top-24 hidden select-none font-display text-[90px] font-bold leading-none text-mint-400/5 lg:block" style={{ animation: "float-letter 9s ease-in-out infinite", animationDelay: "1.2s", ["--rot" as string]: "-6deg" }}>
            B
          </span>
          <span className="pointer-events-none absolute right-[24%] top-10 hidden select-none font-display text-[70px] font-bold leading-none text-amber-400/6 lg:block" style={{ animation: "float-letter 8s ease-in-out infinite", animationDelay: "0.6s", ["--rot" as string]: "4deg" }}>
            Δ
          </span>

          <div className="max-w-3xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-amber-400">
              risk identification · control testing
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink-100 sm:text-6xl">
              Which open Ecap risks are
              <br />
              <span className="text-coral-400">flying uncovered?</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-300 sm:text-lg">
              Load the <strong className="font-semibold text-sky-400">Ecap exceptions baseline</strong> and the{" "}
              <strong className="font-semibold text-mint-400">control-testing framework</strong>, set the rule —{" "}
              <em className="text-amber-400">e.g. “open items before April 2026”</em> — and every open exception is
              fuzzy-matched against the control risks, even when the{" "}
              <strong className="font-semibold text-ink-100">columns and wording differ</strong>. Each match gets a{" "}
              <strong className="font-semibold text-mint-400">High</strong> /{" "}
              <strong className="font-semibold text-sky-400">Medium</strong> /{" "}
              <strong className="font-semibold text-amber-400">Low</strong> confidence so borderline cases are easy
              to audit — and anything with no control at all is flagged as a{" "}
              <strong className="font-semibold text-coral-400">gap</strong>.
            </p>
          </div>

          {/* pipeline diagram */}
          <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            {[
              { label: "Ecap baseline", sub: base ? base.name : "issue log", color: "text-sky-400", border: base ? "border-sky-400/50" : "border-ink-700", dot: base ? "bg-sky-400" : "bg-ink-600" },
              { label: "Rule", sub: cfg?.dateFilterOn ? `open < ${cfg.cutoff || "cutoff"}` : "open items only", color: "text-amber-400", border: cfg ? "border-amber-400/50" : "border-ink-700", dot: cfg ? "bg-amber-400" : "bg-ink-600" },
              { label: "Control testing", sub: curr ? curr.name : "risk & control framework", color: "text-mint-400", border: curr ? "border-mint-400/50" : "border-ink-700", dot: curr ? "bg-mint-400" : "bg-ink-600" },
            ].map((node, i) => (
              <div key={node.label} className="flex flex-1 items-center gap-3">
                <div className={`flex-1 rounded-md border ${node.border} bg-ink-900/70 px-4 py-3 transition-all duration-500`}>
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-ink-400">
                    <span className={`h-1.5 w-1.5 rounded-full ${node.dot}`} />
                    {node.label}
                  </p>
                  <p className={`mt-0.5 truncate font-display text-sm font-semibold ${node.color}`} title={node.sub}>
                    {node.sub}
                  </p>
                </div>
                {i < 2 && (
                  <div
                    className="hidden h-[2px] w-10 shrink-0 sm:block"
                    style={{
                      backgroundImage: "repeating-linear-gradient(90deg, #527d88 0 6px, transparent 6px 12px)",
                      backgroundSize: "200% 100%",
                      animation: "dash-crawl 1.4s linear infinite",
                    }}
                  />
                )}
              </div>
            ))}
            <div className="flex items-center gap-3">
              <div
                className="hidden h-[2px] w-10 shrink-0 sm:block"
                style={{
                  backgroundImage: "repeating-linear-gradient(90deg, #527d88 0 6px, transparent 6px 12px)",
                  backgroundSize: "200% 100%",
                  animation: "dash-crawl 1.4s linear infinite",
                }}
              />
              <div
                className={`flex-1 rounded-md border px-4 py-3 transition-all duration-500 sm:flex-none ${
                  result
                    ? result.summary.gaps > 0
                      ? "border-coral-400/60 bg-coral-400/10"
                      : "border-mint-400/60 bg-mint-400/10"
                    : "border-ink-700 bg-ink-900/70"
                }`}
              >
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink-400">Verdict</p>
                <p
                  className={`mt-0.5 font-display text-sm font-semibold ${
                    result
                      ? result.summary.gaps > 0
                        ? "text-coral-400"
                        : "text-mint-400"
                      : "text-ink-500"
                  }`}
                >
                  {result
                    ? result.summary.gaps > 0
                      ? `${result.summary.gaps} uncovered`
                      : `${result.summary.covered} covered`
                    : "awaiting run"}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-4 flex items-center gap-2 font-mono text-[11px] tracking-wide text-ink-400">
            <span className={`h-1.5 w-1.5 rounded-full ${running ? "bg-amber-400" : "bg-mint-400"}`} style={{ animation: "pulse-dot 2s ease-in-out infinite" }} />
            {running
              ? "matcher running on the sample datasets…"
              : "the sample run fires automatically on load — hit “demo run” up top to replay it with your own pacing"}
          </p>
        </section>

        {/* ---------- 01 load ---------- */}
        <section className="reveal border-t border-ink-800 py-14">
          <StepHeading
            n="01"
            kicker="load the two datasets"
            title="The issue log meets the control framework"
            sub="The baseline is your Ecap exceptions list; the second file is the control-testing framework with its own risk descriptions. Column names and structure may differ completely — that's expected. Both are parsed locally, nothing is uploaded."
          />
          <div className="grid gap-5 lg:grid-cols-2">
            <FileDrop
              id="base"
              title="Ecap baseline workbook"
              role="issue log · the risks you carry"
              accent="sky"
              data={base}
              onData={(d) => {
                setBase(d);
                setResult(null);
                setCfg(null);
              }}
              onClear={() => {
                clearAll("base");
                setCfg(null);
                setResult(null);
              }}
              onLoadSample={() => {
                setBase(sampleBaseline);
                setCfg(null);
                setResult(null);
              }}
            />
            <FileDrop
              id="curr"
              title="Control-testing workbook"
              role="risk & control framework · the coverage map"
              accent="mint"
              data={curr}
              onData={(d) => {
                setCurr(d);
                setResult(null);
                setCfg(null);
              }}
              onClear={() => {
                clearAll("curr");
                setCfg(null);
                setResult(null);
              }}
              onLoadSample={() => {
                setCurr(sampleCurrent);
                setCfg(null);
                setResult(null);
              }}
            />
          </div>
        </section>

        {/* ---------- 02 rule ---------- */}
        <section className="reveal border-t border-ink-800 py-14">
          <StepHeading
            n="02"
            kicker="map fields & set the rule"
            title="Different columns, same risks — map and tune"
            sub="Headers are auto-detected per file with fuzzy matching (even typos like “NextAssessmentDat” find their slot), then each role maps baseline → control-testing independently. Confidence bands decide what counts as High, Medium or Low — borderline matches stay visible for audit."
          />
          {cfg ? (
            <ConfigPanel cfg={cfg} onChange={setCfg} base={base} curr={curr} />
          ) : (
            <div className="rounded-md border border-dashed border-ink-700 bg-ink-900/40 px-6 py-10 text-center font-mono text-xs text-ink-400">
              Load both workbooks above to unlock the rule builder — column mapping is detected automatically.
            </div>
          )}
        </section>

        {/* ---------- 03 run ---------- */}
        <section className="reveal border-t border-ink-800 py-14">
          <StepHeading
            n="03"
            kicker="run the coverage check"
            title="Fire the matcher"
            sub="Every in-scope exception is scored against every control risk across both risk-text fields, boosted by business-line alignment, then bucketed: covered with a confidence level — or a gap. Weakest matches sort to the top so you audit the borderline cases first."
          />

          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={run}
              disabled={!ready || running}
              className={`group relative overflow-hidden rounded-md px-8 py-4 font-display text-base font-bold uppercase tracking-wider transition-all duration-300 ${
                ready && !running
                  ? "bg-amber-400 text-ink-950 shadow-[0_0_40px_rgba(245,184,65,0.25)] hover:shadow-[0_0_60px_rgba(245,184,65,0.4)] hover:brightness-110 active:scale-95"
                  : "cursor-not-allowed bg-ink-700 text-ink-400"
              }`}
            >
              {running ? (
                <span className="flex items-center gap-3">
                  <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="9" opacity="0.25" />
                    <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
                  </svg>
                  {RUN_STEPS[runStep]}
                </span>
              ) : result ? (
                "Re-run reconciliation"
              ) : (
                "Run reconciliation"
              )}
              {running && (
                <span
                  className="absolute bottom-0 left-0 h-1 w-1/3 bg-ink-950/50"
                  style={{ animation: "scan 1.1s ease-in-out infinite" }}
                />
              )}
            </button>

            {!ready && !running && (
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                waiting on: {!base && "baseline"}{!base && !curr && " + "}{!curr && "current file"}
              </p>
            )}

            {(result || running) && (
              <button
                onClick={() => {
                  timers.current.forEach(clearTimeout);
                  setRunStep(-1);
                  setResult(null);
                }}
                className="rounded-sm border border-ink-600 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-ink-300 transition-colors hover:border-coral-400/60 hover:text-coral-400"
              >
                Reset
              </button>
            )}
          </div>

          {/* progress track */}
          {(running || result) && (
            <div className="mt-6 flex max-w-2xl items-center gap-2">
              {RUN_STEPS.map((label, i) => {
                const done = result != null || runStep > i;
                const active = running && runStep === i;
                return (
                  <div key={label} className="flex flex-1 items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] transition-all duration-300 ${
                        done
                          ? "border-mint-400/60 bg-mint-400/15 text-mint-400"
                          : active
                            ? "border-amber-400 bg-amber-400/15 text-amber-400"
                            : "border-ink-600 text-ink-500"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    {i < RUN_STEPS.length - 1 && (
                      <span className={`h-px flex-1 transition-colors duration-500 ${done ? "bg-mint-400/50" : "bg-ink-700"}`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-10">
            {result && cfg ? (
              <Results result={result} cfg={cfg} />
            ) : (
              !running && (
                <div className="rounded-md border border-dashed border-ink-700 bg-ink-900/40 px-6 py-10 text-center font-mono text-xs text-ink-400">
                  The verdict board lands here — exception counts, per-item findings, and a one-click .xlsx report.
                </div>
              )
            )}
          </div>
        </section>

        {/* ---------- 04 python ---------- */}
        <section id="automate" className="reveal scroll-mt-20 border-t border-ink-800 py-14">
          <StepHeading
            n="04"
            kicker="automate it"
            title="The same check, as a Python script"
            sub="Drop ecap_recon.py next to your files and run it by hand, on a schedule, or inside CI. Same fuzzy matching, same High / Medium / Low confidence levels — and it exits non-zero when uncovered risks exist, so alerting is trivial."
          />
          <PythonSection />
        </section>
      </main>

      {/* ---------- footer ---------- */}
      <footer className="border-t border-ink-800 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5">
          <p className="font-mono text-[11px] text-ink-400">
            Ecap Recon — files never leave this browser tab. No server, no upload, no excuses.
          </p>
          <div className="ml-auto flex items-center gap-4 font-mono text-[10px] uppercase tracking-widest text-ink-500">
            <span>baseline → rule → verdict</span>
            <span className="h-3 w-px bg-ink-700" />
            <span>est. close week</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
