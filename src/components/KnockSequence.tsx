import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/AudioEngine";

/**
 * Exactly three knocks → a held silence → fade to black.
 * The door never opens.
 */
export default function KnockSequence({ onKnock, onDone }: { onKnock?: (n: number) => void; onDone: () => void }) {
  const [count, setCount] = useState(0);
  const [black, setBlack] = useState(false);
  const cb = useRef({ onKnock, onDone });
  cb.current = { onKnock, onDone };

  useEffect(() => {
    audio.fadeOut(1.6);
    const knock = (n: 1 | 2 | 3) => {
      audio.knock(n);
      setCount(n);
      cb.current.onKnock?.(n);
    };
    const timers = [
      window.setTimeout(() => knock(1), 1300),
      window.setTimeout(() => knock(2), 2650),
      window.setTimeout(() => knock(3), 4100),
      window.setTimeout(() => setBlack(true), 6000), // a moment of silence first
      window.setTimeout(() => cb.current.onDone(), 9200),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <div className="absolute inset-0 z-40" aria-live="assertive">
      <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-black/90 via-black/60 to-transparent pb-[10vh] pt-32 transition-opacity duration-700 ${count === 3 && black ? "opacity-0" : "opacity-100"}`}>
        {count > 0 && <span key={count} className="ripple absolute top-4 h-24 w-24 rounded-full border-2 border-amber-warm" />}
        <p className="mb-4 h-10 font-serif text-3xl italic text-paper drop-shadow-[0_2px_8px_#000]">{["", "Knock…", "Knock…", "Knock."][count]}</p>
        <div className="flex gap-4">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`h-3 w-3 rotate-45 border border-champagne transition-colors ${count >= n ? "bg-champagne shadow-[0_0_14px_#e2be78]" : "bg-black/40"}`} />
          ))}
        </div>
        <span className="sr-only">{count > 0 ? `Knock ${count} of 3` : ""}</span>
      </div>
      <div className={`absolute inset-0 bg-black transition-opacity ease-in duration-[2800ms] ${black ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
