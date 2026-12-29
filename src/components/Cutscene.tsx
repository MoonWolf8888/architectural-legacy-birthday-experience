import { useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/AudioEngine";
import { getWatercolor, type PaintingId } from "../art/watercolors";
import MusicToggle from "./MusicToggle";

/** The birthday greeting script — preserved exactly as written. */
export const SCRIPT = {
  one: "Every story has a foundation. Before any journey begins, someone has to build the ground you stand on.",
  two: "Through the quiet mornings, the heavy days, and every step along the way—you’ve been the steady anchor that keeps everything standing strong.",
  three: "You don't always ask for the spotlight, Papa, and you rarely talk about how much weight you carry.",
  four: "But none of it goes unnoticed. Every lesson, every sacrifice, and every quiet moment of support has shaped who I am today.",
  five: "Today isn’t just another day on the calendar. It’s a celebration of your strength, your patience, and the life you’ve built for us.",
  happy: "Happy Birthday, Papa!",
  final: "Happy Birthday, Papa! 🎂✨",
  wish: "May this new chapter bring you good health, restful days, and every bit of happiness you’ve always given to us.",
};

interface Scene {
  dur: number; // seconds
  image: PaintingId;
  move: "ken-zoom" | "ken-up" | "ken-drift";
  text?: string;
  kind?: "happy" | "final";
  hold?: boolean; // the scripted pause
}

const SCENES: Scene[] = [
  { dur: 10, image: "doorway", move: "ken-zoom", text: SCRIPT.one },
  { dur: 11, image: "lantern", move: "ken-up", text: SCRIPT.two },
  { dur: 8.5, image: "coffee", move: "ken-drift", text: SCRIPT.three },
  { dur: 2, image: "coffee", move: "ken-drift", hold: true }, // [PAUSE FOR 2 SECONDS]
  { dur: 10.5, image: "drafting", move: "ken-zoom", text: SCRIPT.four },
  { dur: 11, image: "sunset", move: "ken-zoom", text: SCRIPT.five },
  { dur: 7, image: "sunset", move: "ken-zoom", kind: "happy" },
  { dur: 13, image: "sunset", move: "ken-zoom", kind: "final" },
];
const INTRO = 2.2;
const STARTS = SCENES.map((_, i) => INTRO + SCENES.slice(0, i).reduce((a, s) => a + s.dur, 0));
const TOTAL = STARTS[STARTS.length - 1] + SCENES[SCENES.length - 1].dur;
const LAYERS: PaintingId[] = [...new Set(SCENES.map((s) => s.image))];

function Particles({ mode, paused }: { mode: "none" | "fireflies" | "confetti"; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ mode, paused });
  state.current = { mode, paused };

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    let raf = 0;
    let amount = 0;
    const compact = window.innerWidth < 640;
    const flies = Array.from({ length: compact ? 55 : 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, s: 0.015 + Math.random() * 0.045, p: Math.random() * 7 }));
    const bits = Array.from({ length: compact ? 85 : 140 }, (_, i) => ({ x: Math.random(), y: -Math.random() * 1.2, s: 0.08 + Math.random() * 0.12, p: Math.random() * 7, c: ["#e2be78", "#7fdcf5", "#fff4df", "#ffa552"][i % 4] }));
    let last = performance.now();
    let t = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { mode: m, paused: p } = state.current;
      if (p) return;
      t += dt;
      const w = (c.width = c.clientWidth);
      const h = (c.height = c.clientHeight);
      amount += ((m === "none" ? 0 : 1) - amount) * dt * 0.8;
      if (amount < 0.02) return;
      g.globalCompositeOperation = "lighter";
      for (const f of flies) {
        f.y -= f.s * dt;
        if (f.y < -0.05) f.y = 1.05;
        const x = f.x * w + Math.sin(t * 0.7 + f.p) * 22;
        const y = f.y * h;
        const a = amount * (0.45 + 0.55 * Math.sin(t * 1.8 + f.p) ** 2);
        const gr = g.createRadialGradient(x, y, 0, x, y, f.r * 5);
        gr.addColorStop(0, `rgba(255,226,150,${a})`);
        gr.addColorStop(1, "rgba(255,180,80,0)");
        g.fillStyle = gr;
        g.fillRect(x - f.r * 5, y - f.r * 5, f.r * 10, f.r * 10);
      }
      if (m === "confetti") {
        g.globalCompositeOperation = "source-over";
        for (const b of bits) {
          b.y += b.s * dt;
          if (b.y > 1.05) b.y = -0.05;
          g.save();
          g.translate(b.x * w + Math.sin(t * 2 + b.p) * 18, b.y * h);
          g.rotate(t * 2 + b.p);
          g.fillStyle = b.c;
          g.fillRect(-4, -2 * Math.abs(Math.sin(t * 3 + b.p)), 8, 4 * Math.abs(Math.sin(t * 3 + b.p)) + 1);
          g.restore();
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}

export default function Cutscene({ onEnd }: { onEnd: () => void }) {
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState(false);
  // Paint the opening watercolor right away, then paint the rest asynchronously so frames stay smooth.
  const [paintings, setPaintings] = useState<Partial<Record<PaintingId, string>>>(() => ({
    doorway: getWatercolor("doorway"),
  }));
  const pausedRef = useRef(false);
  const ended = useRef(false);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  pausedRef.current = paused;
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    const rest = LAYERS.slice(1);
    const timers = rest.map((id, i) =>
      window.setTimeout(() => {
        setPaintings((prev) => (prev[id] ? prev : { ...prev, [id]: getWatercolor(id) }));
      }, (i + 1) * 90)
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    audio.play("cutscene", 3.5);
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let shown = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (pausedRef.current || document.hidden) return;
      t += dt;
      if (t - shown > 0.1) {
        shown = t;
        setTime(t);
      }
      if (t >= TOTAL && !ended.current) {
        ended.current = true;
        endRef.current();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const index = useMemo(() => {
    let i = -1;
    STARTS.forEach((s, n) => time >= s && (i = n));
    return i;
  }, [time]);
  const scene = index >= 0 ? SCENES[index] : null;

  useEffect(() => {
    if (index === 2) audio.chime(); // [SOUND EFFECT: a soft chime]
    if (index === 5) audio.swell(1.05, 6); // music swells with the fireflies
    if (index === 6) {
      audio.swell(1.15, 2);
      audio.verify();
    }
  }, [index]);

  // optional spoken narration, synchronised with the on-screen text
  useEffect(() => {
    if (!canSpeak || !voice || !scene) return;
    const line = scene.kind === "final" ? SCRIPT.wish : scene.kind === "happy" ? SCRIPT.happy : scene.text;
    if (!line) return;
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 0.88;
    u.pitch = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return () => window.speechSynthesis.cancel();
  }, [index, voice]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!canSpeak) return;
    if (paused) window.speechSynthesis.pause();
    else window.speechSynthesis.resume();
  }, [paused, canSpeak]);

  const local = scene ? time - STARTS[index] : 0;
  const textVisible = scene && local > 0.35 && local < scene.dur - (scene.kind === "final" ? 0 : 0.9);
  const bright = scene?.kind === "happy" || scene?.kind === "final";

  return (
    <div className="absolute inset-0 z-50 overflow-hidden bg-black" role="region" aria-label="Birthday greeting film">
      {LAYERS.map((name) => {
        const on = scene?.image === name;
        const move = SCENES.find((s) => s.image === name)!.move;
        const src = paintings[name];
        const mounted = !!src && index >= SCENES.findIndex((s) => s.image === name) - 1;
        return (
          <div key={name} className="absolute inset-0 transition-opacity duration-[2200ms]" style={{ opacity: on ? 1 : 0 }}>
            {mounted && (
              <img
                key={on || index > SCENES.findIndex((s) => s.image === name) ? "live" : "wait"}
                src={src}
                alt=""
                className={`h-full w-full object-cover object-center ${move}`}
                style={{ animationPlayState: paused ? "paused" : "running" }}
              />
            )}
          </div>
        );
      })}
      <div
        className="absolute inset-0 transition-[background] duration-[2000ms]"
        style={{
          background: bright
            ? "radial-gradient(ellipse at center, rgba(32,16,10,.46), rgba(16,8,8,.16) 72%), linear-gradient(to top, rgba(7,12,30,.55), transparent 50%)"
            : "radial-gradient(ellipse at center, rgba(8,11,22,.64), rgba(8,11,22,.34) 64%, rgba(4,6,14,.78))",
        }}
      />
      <Particles mode={index >= 6 ? "confetti" : index >= 5 ? "fireflies" : "none"} paused={paused} />

      {bright && (
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {[6, 16, 26, 74, 84, 92].map((x, i) => (
            <div key={x} className="balloon absolute bottom-0" style={{ left: `${x}%`, animationDuration: `${11 + (i % 3) * 3}s`, animationDelay: `${i * -0.7}s`, animationPlayState: paused ? "paused" : "running" }}>
              <div className="h-14 w-11 rounded-[50%] shadow-inner sm:h-20 sm:w-16" style={{ background: `radial-gradient(circle at 32% 28%, #fff8, ${["#e2be78", "#2c4a86", "#f1e8d6"][i % 3]} 55%)` }} />
              <div className="mx-auto h-20 w-px bg-white/40 sm:h-24" />
            </div>
          ))}
        </div>
      )}

      <div className="absolute inset-0 flex items-center justify-center px-5 pb-16 pt-12 text-center sm:px-8" aria-live="polite">
        {scene?.kind === "happy" && (
          <h1 key="happy" className="rise font-sans text-4xl font-bold tracking-tight text-white drop-shadow-[0_4px_30px_rgba(0,0,0,.75)] sm:text-7xl lg:text-8xl">
            {SCRIPT.happy}
          </h1>
        )}
        {scene?.kind === "final" && (
          <div key="final" className="max-w-4xl">
            <h1 className="rise font-sans text-3xl font-bold text-white drop-shadow-[0_4px_24px_rgba(0,0,0,.85)] sm:text-5xl lg:text-6xl">{SCRIPT.final}</h1>
            <p className="rise mt-5 font-serif text-xl italic leading-relaxed text-paper drop-shadow-[0_2px_12px_#000] sm:mt-7 sm:text-3xl" style={{ animationDelay: "1.4s" }}>
              {SCRIPT.wish}
            </p>
          </div>
        )}
        {scene?.text && (
          <div key={index} className={`transition-opacity duration-[900ms] ${textVisible ? "opacity-100" : "opacity-0"}`}>
            <p className="rise max-w-3xl font-serif text-2xl font-medium leading-relaxed text-paper drop-shadow-[0_2px_18px_#000] sm:text-4xl sm:leading-relaxed" style={{ animationDuration: "1.6s" }}>
              {scene.text}
            </p>
          </div>
        )}
      </div>

      {/* fade in from black */}
      <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-[2400ms]" style={{ opacity: time < 0.6 ? 1 : 0 }} />
      {/* cinema bars & controls */}
      <div className="absolute inset-x-0 top-0 h-[max(2.25rem,5dvh)] bg-black pt-[env(safe-area-inset-top)]" />
      <div className="absolute inset-x-0 bottom-0 bg-black pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* full-width progress bar along the cinema bar edge so mobile controls never feel cramped */}
        <div className="h-[2px] w-full bg-white/15">
          <div className="h-full bg-champagne transition-[width] duration-150" style={{ width: `${Math.min(100, (time / TOTAL) * 100)}%` }} />
        </div>
        <div className="flex min-h-[3rem] items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
          <button className="label flex min-h-[40px] items-center px-1.5 hover:!text-champagne" onClick={() => setPaused((p) => !p)}>
            {paused ? "▶ Resume" : "❚❚ Pause"}
          </button>
          <div className="flex items-center gap-3 sm:gap-5">
            <MusicToggle className="!min-h-[40px] !border-0 !bg-transparent !px-1.5 !py-0" />
            {canSpeak && (
              <button className="label flex min-h-[40px] items-center px-1.5 hover:!text-champagne" aria-pressed={voice} onClick={() => setVoice((v) => !v)}>
                Voice {voice ? "on" : "off"}
              </button>
            )}
          </div>
          <button
            className="label flex min-h-[40px] items-center px-1.5 hover:!text-champagne"
            onClick={() => {
              if (!ended.current) {
                ended.current = true;
                onEnd();
              }
            }}
          >
            Skip ⟶
          </button>
        </div>
      </div>
    </div>
  );
}
