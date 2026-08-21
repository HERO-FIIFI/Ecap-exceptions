import { useState } from "react";
import { PYTHON_SCRIPT } from "../lib/python";

export default function PythonSection() {
  const [copied, setCopied] = useState(false);

  const download = () => {
    const blob = new Blob([PYTHON_SCRIPT], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ecap_recon.py";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_SCRIPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — ignore */
    }
  };

  const steps = [
    {
      n: "01",
      title: "Install once",
      body: "pandas reads the workbooks, openpyxl writes the report.",
      cmd: "pip install pandas openpyxl",
    },
    {
      n: "02",
      title: "Run the check",
      body: "Point it at the baseline and the current-period file. If the files name columns differently, map each side (--base-* / --curr-*). Fuzzy pairing is on by default, so “EPI-Cards” still matches “EPI2333 EPI-Cards”; cutoff, statuses and tolerance are all flags.",
      cmd: 'python ecap_recon.py "Ecap_Exceptions_Baseline.xlsx" "Open_Items_Current.xlsx" --base-key "Ecap Ref" --curr-key "Ref No" --cutoff 2026-04-01',
    },
    {
      n: "03",
      title: "Read the report",
      body: "An .xlsx with Summary, All results and Exceptions sheets drops next to the script. Exit code 2 when exceptions exist — handy for cron / CI alerts.",
      cmd: "ecap_exceptions_report.xlsx",
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      {/* instructions */}
      <div className="space-y-4">
        {steps.map((s, i) => (
          <div
            key={s.n}
            className="group rounded-md border border-ink-700 bg-ink-900/60 p-5 transition-all duration-300 hover:border-ink-500 hover:bg-ink-900"
            style={{ transitionDelay: `${i * 40}ms` }}
          >
            <div className="flex items-baseline gap-4">
              <span className="font-display text-3xl font-bold text-mint-400/80 transition-colors group-hover:text-mint-400">{s.n}</span>
              <div className="min-w-0 flex-1">
                <h4 className="font-display text-base font-semibold text-ink-100">{s.title}</h4>
                <p className="mt-1 text-sm leading-relaxed text-ink-300">{s.body}</p>
                <code className="code-scroll mt-3 block overflow-x-auto whitespace-nowrap rounded-sm border border-ink-700 bg-ink-950 px-3 py-2 font-mono text-xs text-mint-400">
                  $ {s.cmd}
                </code>
              </div>
            </div>
          </div>
        ))}
        <div className="rounded-md border border-amber-400/30 bg-amber-400/5 p-4">
          <p className="font-mono text-[11px] leading-relaxed text-amber-400/90">
            <span className="font-semibold uppercase tracking-wider">Same logic as the browser tool.</span>{" "}
            Scope rule, key matching, status comparison and amount tolerance behave identically — run
            whichever fits the workflow. Schedule it weekly with cron or Task Scheduler for a hands-free
            exceptions feed.
          </p>
        </div>
      </div>

      {/* code */}
      <div className="flex flex-col overflow-hidden rounded-md border border-ink-700 bg-ink-950/90">
        <div className="flex items-center gap-2 border-b border-ink-700/80 bg-ink-900 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-coral-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-mint-400/70" />
          <span className="ml-2 font-mono text-xs text-ink-300">ecap_recon.py</span>
          <div className="ml-auto flex gap-2">
            <button
              onClick={copy}
              className="rounded-sm border border-ink-600 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-ink-300 transition-colors hover:border-mint-400/60 hover:text-mint-400"
            >
              {copied ? "copied ✓" : "copy"}
            </button>
            <button
              onClick={download}
              className="rounded-sm border border-mint-400/50 bg-mint-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-mint-400 transition-all hover:bg-mint-400/20 active:scale-95"
            >
              download .py
            </button>
          </div>
        </div>
        <pre className="code-scroll max-h-[480px] flex-1 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-ink-200">
          {PYTHON_SCRIPT.split("\n").map((line, i) => (
            <div key={i} className="flex">
              <span className="w-8 shrink-0 select-none pr-3 text-right text-ink-600">{i + 1}</span>
              <span
                className={
                  line.trim().startsWith("#") || line.trim().startsWith('"""') || (i > 0 && i < 24)
                    ? "text-ink-400"
                    : line.startsWith("def ") || line.startsWith("class ")
                      ? "text-sky-400"
                      : undefined
                }
              >
                {line || " "}
              </span>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
