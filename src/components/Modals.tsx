import { useEffect, useRef, useState } from "react";
import { FAMILY_MESSAGE, FOYER_QUOTES, LIVING_MEMORIES, PLACE_CARDS, TIMELINE, type Memory } from "../content";
import { audio } from "../audio/AudioEngine";

export interface ModalData {
  kind: "quote" | "memory" | "feature" | "card" | "timeline";
  index: number;
}

function Shell({
  onClose,
  sheet,
  title,
  children,
  wide,
  onSwipe,
}: {
  onClose: () => void;
  sheet: string;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
  onSwipe?: (dir: 1 | -1) => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), []);

  return (
    <div
      className="fade-in absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm !duration-300 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`sheet corner-ticks rise flex max-h-full w-full flex-col ${wide ? "max-w-3xl" : "max-w-xl"}`}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          if (e.touches.length === 1) swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const s = swipeStart.current;
          swipeStart.current = null;
          if (!s || !onSwipe || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) onSwipe(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-cyan-print/20 px-4 py-1.5 sm:px-5 sm:py-2.5">
          <span className="label truncate">
            {sheet} · {title}
          </span>
          <button ref={close} onClick={onClose} className="flex min-h-[40px] shrink-0 items-center px-2 font-mono text-xs uppercase tracking-widest text-champagne hover:text-white">
            Close ✕
          </button>
        </div>
        <div className="overflow-auto">{children}</div>
      </div>
    </div>
  );
}

function Stepper({ index, total, onChange }: { index: number; total: number; onChange: (i: number) => void }) {
  const go = (d: number) => {
    audio.click();
    onChange((index + d + total) % total);
  };
  return (
    <div className="flex items-center justify-between border-t border-cyan-print/20 px-3 py-1 sm:px-5 sm:py-2">
      <button className="label flex min-h-[44px] items-center px-2 hover:!text-champagne" onClick={() => go(-1)}>
        ← Previous
      </button>
      <span className="font-mono text-xs text-paper/50">
        {index + 1} / {total}
      </span>
      <button className="label flex min-h-[44px] items-center px-2 hover:!text-champagne" onClick={() => go(1)}>
        Next →
      </button>
    </div>
  );
}

function Photo({ m }: { m: Memory }) {
  return (
    <div className="mx-auto w-fit border-[6px] border-paper bg-paper shadow-lg sm:border-[10px]">
      <img key={m.image} src={m.image} alt={m.title} className="fade-in mx-auto block max-h-[42dvh] w-auto max-w-full object-contain sm:max-h-[46vh]" />
    </div>
  );
}

export default function Modals({ data, onClose }: { data: ModalData; onClose: () => void }) {
  const [index, setIndex] = useState(data.index);
  const len = { quote: FOYER_QUOTES.length, memory: LIVING_MEMORIES.length, card: PLACE_CARDS.length, timeline: TIMELINE.length, feature: 1 }[data.kind];

  const swipe = (d: 1 | -1) => {
    if (len <= 1) return;
    audio.click();
    setIndex((i) => (i + d + len) % len);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % len);
      if (e.key === "ArrowLeft") setIndex((i) => (i + len - 1) % len);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [len]);

  if (data.kind === "quote")
    return (
      <Shell onClose={onClose} sheet="Room 01" title="The Welcome Gallery" onSwipe={swipe}>
        <div className="bg-paper p-3 text-night sm:p-4">
          <div className="border border-[#96763e]/60 px-5 py-9 text-center sm:px-6 sm:py-12">
            <p key={index} className="rise font-serif text-2xl font-medium italic leading-snug sm:text-4xl">
              “{FOYER_QUOTES[index]}”
            </p>
            <div className="mx-auto mt-7 h-px w-20 bg-[#96763e] sm:mt-8" />
          </div>
        </div>
        <Stepper index={index} total={FOYER_QUOTES.length} onChange={setIndex} />
      </Shell>
    );

  if (data.kind === "memory") {
    const m = LIVING_MEMORIES[index];
    return (
      <Shell onClose={onClose} sheet="Room 02" title="The Memory Collection" wide onSwipe={swipe}>
        <div className="p-4 sm:p-5">
          <Photo m={m} />
          <div key={index} className="rise mt-4 text-center">
            <h2 className="font-serif text-2xl font-semibold text-champagne sm:text-3xl">{m.title}</h2>
            <p className="mx-auto mt-2 max-w-lg font-serif text-lg italic text-paper/90 sm:text-xl">{m.caption}</p>
            {m.date && <p className="label mt-3">{m.date}</p>}
          </div>
        </div>
        <Stepper index={index} total={LIVING_MEMORIES.length} onChange={setIndex} />
      </Shell>
    );
  }

  if (data.kind === "feature")
    return (
      <Shell onClose={onClose} sheet="Room 02" title="Feature wall">
        <div className="px-5 py-6 sm:px-7 sm:py-8">
          <h2 className="font-serif text-3xl font-semibold italic text-champagne sm:text-4xl">{FAMILY_MESSAGE.title}</h2>
          {FAMILY_MESSAGE.body.map((p, i) => (
            <p key={i} className="rise mt-4 font-serif text-lg leading-relaxed sm:text-xl" style={{ animationDelay: `${0.2 + i * 0.35}s` }}>
              {p}
            </p>
          ))}
          <p className="label mt-7 text-right !text-champagne sm:mt-8">— {FAMILY_MESSAGE.signature}</p>
        </div>
      </Shell>
    );

  if (data.kind === "card") {
    const c = PLACE_CARDS[index];
    return (
      <Shell onClose={onClose} sheet="Room 03" title="The Family Table" onSwipe={swipe}>
        <div key={index} className="rise m-3 border border-[#b48d47] bg-paper px-5 py-6 text-night sm:m-5 sm:px-7 sm:py-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#96763e]">A birthday wish from</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold italic sm:text-4xl">{c.name}</h2>
          <p className="mt-4 font-serif text-xl leading-relaxed sm:mt-5 sm:text-2xl">{c.message}</p>
        </div>
        <Stepper index={index} total={PLACE_CARDS.length} onChange={setIndex} />
      </Shell>
    );
  }

  const t = TIMELINE[index];
  return (
    <Shell onClose={onClose} sheet="Room 04" title="A Life Well Built" wide onSwipe={swipe}>
      <div className="flex overflow-x-auto px-2 pt-3 sm:px-3 sm:pt-4" role="tablist">
        {TIMELINE.map((x, i) => (
          <button
            key={x.era}
            role="tab"
            aria-selected={i === index}
            onClick={() => {
              audio.click();
              setIndex(i);
            }}
            className="group relative min-h-[44px] min-w-24 flex-1 pb-2 text-center"
          >
            <span className={`block font-mono text-[10px] uppercase tracking-wider ${i === index ? "text-champagne" : "text-paper/50 group-hover:text-paper"}`}>{x.era}</span>
            <span className="relative mt-2 block h-px w-full bg-champagne/40">
              <span className={`absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-champagne ${i <= index ? "bg-champagne" : "bg-night"}`} />
            </span>
          </button>
        ))}
      </div>
      <div key={index} className="rise grid items-center gap-4 p-4 sm:grid-cols-[11rem_1fr] sm:gap-5 sm:p-5">
        <div className="flex h-28 items-center justify-center border border-champagne/60 bg-paper font-serif text-7xl font-semibold text-[#96763e] sm:h-40 sm:text-8xl" aria-hidden>
          {index + 1}
        </div>
        <div>
          <p className="label">Phase {String(index + 1).padStart(2, "0")}</p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-champagne sm:text-3xl">{t.title}</h2>
          <p className="mt-2.5 font-serif text-lg leading-relaxed sm:mt-3 sm:text-xl">{t.caption}</p>
          {t.date && <p className="label mt-3">{t.date}</p>}
        </div>
      </div>
      <Stepper index={index} total={TIMELINE.length} onChange={setIndex} />
    </Shell>
  );
}
