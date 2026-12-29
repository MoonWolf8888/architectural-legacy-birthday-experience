import { useEffect, useMemo, useRef, useState } from "react";
import { FAMILY_MESSAGE, FOYER_QUOTES, LIVING_MEMORIES, PLACE_CARDS, TIMELINE } from "../content";
import { ROOMS, type RoomId } from "../plan";
import { audio } from "../audio/AudioEngine";
import { getWatercolor } from "../art/watercolors";
import FloorPlan from "./FloorPlan";
import Modals, { type ModalData } from "./Modals";
import KnockSequence from "./KnockSequence";
import Cutscene from "./Cutscene";
import Finale from "./Finale";

const MAIN_ROOMS = ROOMS.filter((r) => r.id !== "powder" && r.id !== "store");

function Cake({ lit, onBlow }: { lit: boolean; onBlow: () => void }) {
  return (
    <button onClick={onBlow} className="group mx-auto block" aria-label={lit ? "Blow out the candles" : "Relight the candles"}>
      <svg viewBox="0 0 220 180" className="mx-auto w-44 sm:w-56">
        {[62, 80, 140, 158].map((x, i) => (
          <g key={x}>
            <rect x={x - 2} y={62} width={4} height={22} fill="#e2be78" />
            {lit && <ellipse className="animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy={55} rx={4} ry={7} fill="#ffc45e" />}
          </g>
        ))}
        {[
          ["5", 96],
          ["4", 124],
        ].map(([n, x]) => (
          <g key={n}>
            <text x={x} y={84} textAnchor="middle" fontSize="48" fontWeight="700" fill="#e2be78" fontFamily="var(--font-sans)">
              {n}
            </text>
            {lit && <ellipse className="animate-pulse" cx={x} cy={41} rx={5} ry={9} fill="#ffc45e" />}
          </g>
        ))}
        <rect x={50} y={84} width={120} height={36} rx={4} fill="#f6ecdc" />
        <rect x={32} y={120} width={156} height={44} rx={4} fill="#f6ecdc" />
        <path d="M50 88 q10 14 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v-6 h-120 Z M32 124 q13 16 26 0 t26 0 t26 0 t26 0 t26 0 t26 0 v-6 h-156 Z" fill="#4b2a1c" />
        <rect x={18} y={164} width={184} height={7} rx={3} fill="#c9a45c" />
      </svg>
      <span className="label group-hover:!text-champagne">{lit ? "Tap the cake to blow out the candles" : "Tap to relight"}</span>
    </button>
  );
}

function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; h: number }[] = [];
    let raf = 0;
    let next = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (c.width !== c.clientWidth) c.width = c.clientWidth;
      if (c.height !== c.clientHeight) c.height = c.clientHeight;
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "rgba(0,0,0,.18)";
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "lighter";
      if (now > next) {
        next = now + 700 + Math.random() * 900;
        const x = c.width * (0.1 + Math.random() * 0.8);
        const y = c.height * (0.12 + Math.random() * 0.35);
        const h = [40, 195, 340, 30][Math.floor(Math.random() * 4)];
        for (let i = 0; i < 90; i++) {
          const a = Math.random() * 7;
          const s = 1 + Math.random() * 3.2;
          sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, h });
        }
        audio.firework();
      }
      sparks = sparks.filter((s) => s.life > 0);
      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.975;
        s.vy = s.vy * 0.975 + 0.035;
        s.life -= 0.012;
        g.fillStyle = `hsla(${s.h},90%,68%,${s.life})`;
        g.fillRect(s.x, s.y, 2.4, 2.4);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}

export default function SimpleHouse({ onRestart }: { onRestart: () => void }) {
  const [room, setRoom] = useState<RoomId>("foyer");
  const [modal, setModal] = useState<ModalData | null>(null);
  const [phase, setPhase] = useState<"explore" | "knock" | "film" | "finale">("explore");
  const [lit, setLit] = useState(true);
  const [music, setMusic] = useState(audio.musicOn);
  const info = ROOMS.find((r) => r.id === room)!;
  const sunsetArt = useMemo(() => (phase === "finale" ? getWatercolor("sunset") : ""), [phase]);

  useEffect(() => {
    audio.play("home");
  }, []);

  const open = (kind: ModalData["kind"], index = 0) => {
    audio.click();
    setModal({ kind, index });
  };
  const blow = () => {
    if (lit) {
      audio.blow();
      window.setTimeout(() => audio.birthdayTune(), 500);
    }
    setLit(!lit);
  };

  const tile = (img: string, title: string, on: () => void) => (
    <button key={title} onClick={on} className="group border-4 border-champagne/70 bg-paper text-left">
      <img src={img} alt="" className="h-24 w-full object-cover transition group-hover:brightness-110 sm:h-28" />
      <span className="block truncate px-2 py-1 font-serif text-base font-semibold text-night">{title}</span>
    </button>
  );

  return (
    <div className="blueprint-bg absolute inset-0 overflow-auto">
      <div className="mx-auto grid max-w-6xl gap-4 px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:gap-5 sm:p-4 lg:grid-cols-2 lg:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
          <div>
            <p className="label">Simple mode · Interactive drawing</p>
            <h1 className="font-serif text-2xl font-semibold sm:text-3xl">A Legacy of 54 Years</h1>
          </div>
          <div className="flex gap-2">
            <button
              className="btn-line !min-h-[40px] !px-3 !py-2"
              onClick={() => {
                audio.setMusic(!music);
                setMusic(!music);
              }}
            >
              ♪ {music ? "On" : "Off"}
            </button>
            <button className="btn-line !min-h-[40px] !px-3 !py-2" onClick={onRestart}>
              Start over
            </button>
          </div>
        </header>

        {/* Quick thumb-friendly room selector tabs for mobile & desktop */}
        <nav className="flex gap-2 overflow-x-auto pb-1 lg:col-span-2" aria-label="Rooms">
          {MAIN_ROOMS.map((r) => {
            const active = room === r.id;
            return (
              <button
                key={r.id}
                onClick={() => {
                  audio.click();
                  setRoom(r.id as RoomId);
                }}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 border px-3 py-2 font-mono text-[11px] uppercase tracking-wider transition ${
                  active ? "border-champagne bg-champagne text-night font-semibold" : "border-cyan-print/30 bg-night/70 text-paper/80 hover:border-cyan-print"
                }`}
              >
                <span className="mr-1.5 opacity-75">{r.code}</span>
                {r.name.replace("Entrance ", "").replace("Outdoor ", "").replace(" Room", "")}
              </button>
            );
          })}
        </nav>

        <div className="sheet h-[38dvh] min-h-[240px] p-2 sm:h-[46dvh] lg:h-[68dvh]">
          <FloorPlan active={room} onRoom={(id) => (audio.click(), setRoom(id))} />
        </div>
        <section key={room} className="sheet rise p-4 sm:p-5 lg:max-h-[68dvh] lg:overflow-auto">
          <p className="label">Room {info.code}</p>
          <h2 className="font-serif text-3xl font-semibold">{info.name}</h2>
          <p className="mb-5 font-serif text-lg italic text-champagne">{info.subtitle}</p>

          {room === "foyer" && (
            <div className="space-y-3">
              {FOYER_QUOTES.map((q, i) => (
                <button key={q} onClick={() => open("quote", i)} className="block w-full border-4 border-champagne/70 bg-paper px-4 py-4 text-center font-serif text-xl italic text-night">
                  “{q}”
                </button>
              ))}
            </div>
          )}
          {room === "living" && (
            <>
              <div className="grid grid-cols-2 gap-3">{LIVING_MEMORIES.map((m, i) => tile(m.image, m.title, () => open("memory", i)))}</div>
              <button className="btn-gold mt-4 w-full" onClick={() => open("feature")}>
                {FAMILY_MESSAGE.title}
              </button>
            </>
          )}
          {room === "dining" && (
            <div className="grid grid-cols-2 gap-3">
              {PLACE_CARDS.map((c, i) => (
                <button key={c.name} onClick={() => open("card", i)} className="min-h-[64px] border border-[#b48d47] bg-paper py-5 font-serif text-2xl font-semibold italic text-night">
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {room === "study" && (
            <div className="grid grid-cols-2 gap-3">
              {TIMELINE.map((t, i) => (
                <button key={t.era} onClick={() => open("timeline", i)} className="border border-champagne/60 bg-paper px-3 py-5 text-night transition hover:brightness-105">
                  <span className="block font-serif text-4xl font-semibold text-[#96763e]">{i + 1}</span>
                  <span className="font-serif text-lg font-semibold">{t.era}</span>
                </button>
              ))}
            </div>
          )}
          {room === "patio" && (
            <div className="text-center">
              <Cake lit={lit} onBlow={blow} />
              <button
                onClick={() => setPhase("knock")}
                className="mx-auto mt-6 flex w-48 flex-col items-center rounded-t-sm border-4 border-amber-warm bg-gradient-to-b from-[#4a2d1c] to-[#2c1a10] px-4 py-10 shadow-[0_0_40px_rgba(255,165,61,.45)] transition hover:shadow-[0_0_60px_rgba(255,165,61,.7)]"
              >
                <span className="font-serif text-xl italic text-champagne">“One last thing, Papa.”</span>
                <span className="my-6 h-3 w-3 self-end rounded-full bg-champagne" />
                <span className="label">Knock on the door</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {modal && <Modals key={`${modal.kind}-${modal.index}`} data={modal} onClose={() => setModal(null)} />}
      {phase === "knock" && (
        <div className="fixed inset-0">
          <KnockSequence onDone={() => setPhase("film")} />
        </div>
      )}
      {phase === "film" && (
        <div className="fixed inset-0 z-50">
          <Cutscene
            onEnd={() => {
              setLit(true);
              setPhase("finale");
              audio.play("celebration", 3);
            }}
          />
        </div>
      )}
      {phase === "finale" && (
        <div className="fade-in fixed inset-0 z-40 bg-night">
          {sunsetArt && <img src={sunsetArt} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />}
          <Fireworks />
          <div className="absolute inset-0 flex items-end justify-center pb-52 sm:pb-28">
            <Cake lit={lit} onBlow={blow} />
          </div>
          <Finale
            candlesLit={lit}
            onCandles={blow}
            onReplay={() => setPhase("film")}
            onRevisit={() => {
              audio.play("home");
              setPhase("explore");
              setRoom("patio");
            }}
          />
        </div>
      )}
    </div>
  );
}
