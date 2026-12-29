interface Props {
  onReplay: () => void;
  onRevisit: () => void;
  onCandles: () => void;
  candlesLit: boolean;
}

export default function Finale({ onReplay, onRevisit, onCandles, candlesLit }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(4rem,8dvh)] text-center">
      <div className="fade-in absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#050a18]/85 to-transparent" />
      <div className="relative">
        <p className="label rise" style={{ animationDelay: "0.4s" }}>
          A Legacy of 54 Years · Project complete
        </p>
        <h1 className="rise mt-2.5 max-w-4xl font-serif text-3xl font-bold uppercase leading-tight tracking-wide text-paper drop-shadow-[0_4px_30px_rgba(0,0,0,.8)] sm:mt-3 sm:text-6xl lg:text-7xl" style={{ animationDelay: "0.8s" }}>
          Happy <span className="text-champagne">54th</span> Birthday, Papa!
        </h1>
        <p className="rise mt-3 font-serif text-lg italic text-paper drop-shadow-[0_2px_10px_#000] sm:mt-4 sm:text-3xl" style={{ animationDelay: "1.4s" }}>
          “Thank you for being the foundation of our family.”
        </p>
      </div>
      <div className="rise pointer-events-auto relative flex flex-wrap items-center justify-center gap-2 sm:gap-3" style={{ animationDelay: "2.0s" }}>
        <button className="btn-gold !min-h-[44px] !px-4 !py-2.5 sm:!px-5 sm:!py-3" onClick={onReplay}>
          ↻ Replay greeting
        </button>
        <button className="btn-line !min-h-[44px] !px-4 !py-2.5 sm:!px-5 sm:!py-3" onClick={onCandles}>
          {candlesLit ? "Blow out the candles" : "Relight candles"}
        </button>
        <button className="btn-line !min-h-[44px] !px-4 !py-2.5 sm:!px-5 sm:!py-3" onClick={onRevisit}>
          ⌂ Revisit the house
        </button>
      </div>
    </div>
  );
}
