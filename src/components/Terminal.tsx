import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/AudioEngine";

const LINES = [
  "A = √(13² − 5²)",
  "B = ∫₀³ 3x² dx",
  "C = log₂ 64",
  "N = (A × B) ÷ C  =  ?",
];
const HINTS = [
  "Survey note: solve A, B and C one at a time, then combine them.",
  "Hint · A is the missing side of a right triangle: a² + b² = c².",
  "Hint · For B, the antiderivative of 3x² is x³. Evaluate it from 0 to 3.",
  "Hint · For C, ask: 2 raised to what power gives 64?",
  "Final note · Multiply A by B first, then divide the result by C.",
];

export default function Terminal({ onVerified }: { onVerified: () => void }) {
  const [typed, setTyped] = useState(0);
  const [value, setValue] = useState("");
  const [tries, setTries] = useState(0);
  const [status, setStatus] = useState<"idle" | "wrong" | "ok">("idle");
  const input = useRef<HTMLInputElement>(null);
  const total = LINES.join("").length;
  const done = typed >= total;

  useEffect(() => {
    let count = 0;
    let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        count++;
        setTyped(count);
        if (count % 3 === 0) audio.tick();
        if (count >= total) window.clearInterval(timer);
      }, 55);
    }, 1400);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [total]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    audio.unlock();
    if (status === "ok" || !value.trim()) return;
    if (Number(value.trim()) === 54) {
      setStatus("ok");
      document.title = "A Legacy of 54 Years — Happy Birthday, Papa";
      audio.verify();
      input.current?.blur();
      window.setTimeout(onVerified, 3600);
    } else {
      setStatus("idle");
      requestAnimationFrame(() => setStatus("wrong"));
      setTries((t) => t + 1);
      audio.error();
    }
  };

  let budget = typed;
  return (
    <div
      className="blueprint-bg absolute inset-0 overflow-auto"
      onPointerDown={() => {
        audio.unlock();
      }}
      onKeyDown={() => audio.unlock()}
    >
      {/* drafting linework */}
      <svg className="pointer-events-none fixed inset-0 h-full w-full text-cyan-print/25" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor">
        {[120, 320, 1280, 1480].map((x, i) => (
          <line key={x} x1={x} y1="0" x2={x} y2="1000" pathLength={1} className="draw" style={{ animationDelay: `${i * 0.2}s` }} strokeDasharray="1" />
        ))}
        {[110, 890].map((y, i) => (
          <line key={y} x1="0" y1={y} x2="1600" y2={y} pathLength={1} className="draw" style={{ animationDelay: `${0.5 + i * 0.2}s` }} />
        ))}
        <path d="M120 820 H320 V640 H250 V560 H120 Z M150 790 H290 V670 H220 V590 H150 Z" pathLength={1} className="draw" style={{ animationDelay: "1s" }} />
        <circle cx="1380" cy="240" r="90" pathLength={1} className="draw" style={{ animationDelay: "1.1s" }} />
        <path d="M1290 240 H1470 M1380 150 V330 M1316 176 L1444 304" pathLength={1} className="draw" style={{ animationDelay: "1.6s" }} />
        <path d="M1290 700 L1480 700 L1480 560 Z M1450 700 V672 H1480" pathLength={1} className="draw" style={{ animationDelay: "1.3s" }} />
        {["A", "B", "C", "D"].map((l, i) => (
          <g key={l} className="fade-in" style={{ animationDelay: `${1.4 + i * 0.2}s` }}>
            <circle cx={[120, 320, 1280, 1480][i]} cy="80" r="18" />
            <text x={[120, 320, 1280, 1480][i]} y="86" textAnchor="middle" fill="currentColor" stroke="none" fontSize="16" fontFamily="monospace">
              {l}
            </text>
          </g>
        ))}
      </svg>

      <div className="relative flex min-h-full flex-col items-center justify-center px-3 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(4rem,env(safe-area-inset-top))] sm:px-4">
        <div className="rise w-full max-w-xl">
          <div className="mb-3 flex justify-between">
            <span className="label">Project access terminal</span>
            <span className="label">Ref. PAPA-HOME</span>
          </div>
          <div className={`sheet corner-ticks ${status === "wrong" ? "shake" : ""}`}>
            <div className="border-b border-cyan-print/20 px-6 py-5 text-center">
              <p className="label !text-champagne">A private residence · Authorisation required</p>
              <h1 className="mt-2 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
                A Legacy of <span className="italic text-champagne">? ?</span> Years
              </h1>
            </div>

            {status !== "ok" ? (
              <div className="px-6 py-6">
                <p className="label mb-4">Structural verification · Resolve N to unlock the drawings</p>
                <div className="space-y-2 border-l border-champagne/50 pl-4 font-mono text-lg text-paper sm:text-xl" aria-label={LINES.join(", ")}>
                  {LINES.map((l, i) => {
                    const shown = l.slice(0, Math.max(0, budget));
                    const active = budget >= 0 && budget < l.length;
                    budget -= l.length;
                    return (
                      <div key={i} aria-hidden className={`min-h-[1.75rem] ${i === 3 ? "mt-3 text-cyan-print" : ""}`}>
                        {shown}
                        {(active && typed > 0) || (done && i === 3) ? <span className="caret text-champagne">▌</span> : null}
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={submit} className="mt-6 flex gap-3">
                  <label className="flex min-w-0 flex-1 items-center border border-cyan-print/50 bg-night px-3 shadow-[0_0_24px_rgba(127,220,245,.22)] focus-within:border-champagne focus-within:shadow-[0_0_28px_rgba(226,190,120,.35)]">
                    <span className="whitespace-nowrap font-mono text-cyan-print">N =</span>
                    <input
                      ref={input}
                      value={value}
                      onChange={(e) => setValue(e.target.value.replace(/[^0-9.\-]/g, ""))}
                      inputMode="decimal"
                      enterKeyHint="go"
                      autoComplete="off"
                      aria-label="Your answer"
                      className="w-full min-w-0 bg-transparent px-2.5 py-3 font-mono text-2xl text-champagne outline-none sm:px-3"
                    />
                  </label>
                  <button className="btn-gold shrink-0 !min-h-[48px] !px-4 sm:!px-5" type="submit">
                    Verify
                  </button>
                </form>
                <p className="mt-4 min-h-[2.5rem] font-mono text-xs leading-relaxed text-paper/60" role="status">
                  {tries === 0 ? HINTS[0] : `Check failed (${tries}). ${HINTS[Math.min(tries, HINTS.length - 1)]}`}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center px-6 py-8" role="status">
                <svg viewBox="0 0 200 200" className="h-44 w-44 text-cyan-print" fill="none" stroke="currentColor" strokeWidth="1.2">
                  <circle cx="100" cy="100" r="88" pathLength={1} className="draw" />
                  <rect x="38" y="38" width="124" height="124" pathLength={1} className="draw" style={{ animationDelay: ".2s" }} />
                  <path d="M100 12 L176 144 H24 Z" pathLength={1} className="draw" style={{ animationDelay: ".4s" }} />
                  <path d="M0 100 H200 M100 0 V200" opacity=".4" pathLength={1} className="draw" style={{ animationDelay: ".6s" }} />
                  <path d="M66 102 L90 126 L138 76" stroke="#e2be78" strokeWidth="6" pathLength={1} className="draw" style={{ animationDelay: "1.2s", animationDuration: ".8s" }} />
                </svg>
                <p className="rise mt-5 font-mono text-lg font-semibold tracking-[0.25em] text-champagne" style={{ animationDelay: "1.4s" }}>
                  VERIFICATION SUCCESSFUL
                </p>
                <p className="label rise mt-2" style={{ animationDelay: "1.9s" }}>
                  N = 54 · Drawings released
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 divide-x divide-cyan-print/20 border-t border-cyan-print/20 font-mono text-[10px] text-paper/50">
              <div className="px-3 py-2">DWG No. G-000</div>
              <div className="px-3 py-2 text-center">SCALE 1:100</div>
              <div className="px-3 py-2 text-right">SHEET 1 OF 1</div>
            </div>
          </div>
          <p className="mt-4 text-center font-mono text-[11px] text-paper/45">♪ Sound on for the full experience</p>
        </div>
      </div>
    </div>
  );
}
