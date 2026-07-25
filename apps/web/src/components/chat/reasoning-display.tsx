"use client";

import { useState, useEffect, useRef } from "react";

const AGENT_ICONS: Record<string, string> = {
  "Ingesta SUNAT": "cloud-download",
  "Conciliación": "git-merge",
  Finanzas: "bar-chart-2",
};

function parseSteps(text: string) {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function StepIcon({ step }: { step: string }) {
  if (step.startsWith("Consultando agente")) {
    const agent = Object.keys(AGENT_ICONS).find((k) => step.includes(k));
    if (agent === "Finanzas") {
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    }
    if (agent === "Conciliación") {
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="18" cy="18" r="3" /><circle cx="6" cy="6" r="3" /><path d="M6 21V9a9 9 0 0 0 9 9" />
        </svg>
      );
    }
    if (agent === "Ingesta SUNAT") {
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="8 17 12 21 16 17" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29" />
        </svg>
      );
    }
  }
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function ReasoningDisplay({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [wasAutoOpened, setWasAutoOpened] = useState(false);
  const prevTextRef = useRef(text);

  const steps = parseSteps(text);
  const lastStep = steps[steps.length - 1] ?? "Pensando";
  const isRouted = steps.some((s) => s.startsWith("Consultando agente"));

  useEffect(() => {
    if (text !== prevTextRef.current && !wasAutoOpened) {
      setOpen(true);
      setWasAutoOpened(true);
    }
    prevTextRef.current = text;
  }, [text, wasAutoOpened]);

  return (
    <div className="my-1.5 rounded-xl border border-[var(--border)] bg-[var(--ivory)] overflow-hidden transition-all">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-black/[0.02]"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--olive)]/10 text-[var(--olive)]">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </span>
        <span className="flex-1 font-medium text-[var(--olive-mid)] truncate">
          {isRouted ? lastStep : "Pensando"}
        </span>
        <span className="text-[10px] text-[var(--olive-light)]">
          {steps.length} {steps.length === 1 ? "paso" : "pasos"}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--olive-light)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-[var(--border)] px-3 py-2 space-y-1">
          {steps.map((step, i) => (
            <div key={i} className="flex items-start gap-2 text-[11px] text-[var(--olive-mid)]">
              <span className="mt-0.5 shrink-0 text-[var(--olive-light)]">
                <StepIcon step={step} />
              </span>
              <span className="leading-relaxed">{step}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
