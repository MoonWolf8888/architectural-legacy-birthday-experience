import { useRef, useState } from "react";
import { audio } from "../audio/AudioEngine";

const TEASES = ["", "Not that one, Papa 😄", "The NO button is under renovation.", "Structurally impossible.", "Building code says: YES only.", "It runs faster than we do!", "Just press YES. We insist. ❤️"];

export default function Confirm({ onYes }: { onYes: () => void }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dodges, setDodges] = useState(0);
  const yes = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const no = useRef<HTMLButtonElement>(null);

  const dodge = () => {
    const el = no.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const avoids = [yes.current?.getBoundingClientRect(), heading.current?.getBoundingClientRect()].filter(Boolean) as DOMRect[];
    const baseX = r.left - offset.x;
    const baseY = r.top - offset.y;
    let nx = 0;
    let ny = 0;
    const minJump = Math.min(170, window.innerWidth * 0.32);
    // choose a new spot inside the viewport, clear of the headline and the YES button
    for (let i = 0; i < 50; i++) {
      const x = 16 + Math.random() * Math.max(20, window.innerWidth - r.width - 32);
      const y = 76 + Math.random() * Math.max(40, window.innerHeight - r.height - 120);
      const overlaps = avoids.some((b) => x < b.right + 14 && x + r.width > b.left - 14 && y < b.bottom + 14 && y + r.height > b.top - 14);
      nx = x - baseX;
      ny = y - baseY;
      if (!overlaps && Math.hypot(x - r.left, y - r.top) > minJump) break;
    }
    setOffset({ x: nx, y: ny });
    setDodges((d) => d + 1);
    audio.click();
  };

  return (
    <div className="blueprint-bg fade-in absolute inset-0 flex flex-col items-center justify-center overflow-hidden px-4 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center sm:px-5">
      <svg viewBox="0 0 320 190" className="mb-4 w-56 text-cyan-print/70 sm:mb-6 sm:w-80" fill="none" stroke="currentColor" strokeWidth="1.1">
        {["M20 160 H300", "M45 160 V78 H185 V160", "M185 160 V100 H275 V160", "M35 78 H195 M35 70 H195 V78 M35 70 V78", "M180 100 H285 V93 H195", "M62 160 V100 H96 V160", "M112 98 H168 V136 H112 Z M140 98 V136", "M200 115 H262 V160 M231 115 V160"].map((d, i) => (
          <path key={d} d={d} pathLength={1} className="draw" style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
        <path d="M45 44 H275 M45 38 V50 M275 38 V50" stroke="#e2be78" pathLength={1} className="draw" style={{ animationDelay: "1.6s" }} />
        <text x="160" y="36" textAnchor="middle" fill="#e2be78" stroke="none" fontSize="11" fontFamily="monospace" className="fade-in" style={{ animationDelay: "2s" }}>
          54 YEARS
        </text>
      </svg>
      <p className="label rise">Clearance granted · One question remains</p>
      <h1 ref={heading} className="rise mt-3 max-w-2xl font-serif text-3xl font-medium italic leading-tight sm:mt-4 sm:text-6xl" style={{ animationDelay: ".2s" }}>
        Are you ready for your birthday surprise?
      </h1>
      <div className="rise mt-8 flex items-center gap-4 sm:mt-10 sm:gap-6" style={{ animationDelay: ".5s" }}>
        <button
          ref={yes}
          className="btn-gold relative z-20 min-w-28 !py-4 sm:min-w-36"
          style={{ transform: `scale(${1 + Math.min(dodges, 5) * 0.035})` }}
          onClick={() => {
            audio.unlock();
            audio.verify();
            onYes();
          }}
        >
          Yes
        </button>
        <button
          ref={no}
          className="btn-line relative z-10 min-w-28 !bg-night/95 !py-4 !transition-transform sm:min-w-36"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
          onPointerEnter={(e) => e.pointerType === "mouse" && dodge()}
          onPointerDown={(e) => {
            e.preventDefault();
            dodge();
          }}
          onFocus={(e) => e.target.matches(":focus-visible") && dodge()}
          onClick={(e) => e.preventDefault()}
        >
          No
        </button>
      </div>
      <p className="mt-7 min-h-[1.75rem] font-serif text-lg italic text-champagne sm:mt-8 sm:text-xl" role="status">
        {TEASES[Math.min(dodges, TEASES.length - 1)]}
      </p>
    </div>
  );
}
