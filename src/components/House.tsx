import { useCallback, useEffect, useRef, useState } from "react";
import { Engine, type TourState } from "../three/Engine";
import type { Interact } from "../three/builder";
import { ROOMS, roomSize, type Room, type RoomId } from "../plan";
import { audio } from "../audio/AudioEngine";
import FloorPlan, { type Layers } from "./FloorPlan";
import Modals, { type ModalData } from "./Modals";
import KnockSequence from "./KnockSequence";
import Cutscene from "./Cutscene";
import Finale from "./Finale";
import MusicToggle from "./MusicToggle";

type Phase = "loading" | "reveal" | "choose" | "explore" | "knock" | "film" | "finale";

const isTouch = () => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0);
const MAIN_ROOMS = ROOMS.filter((r) => r.id !== "powder" && r.id !== "store");

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (id.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    setKnob({ x, y });
    onMove(x, y);
  };
  const end = () => {
    id.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      className="pointer-events-auto relative h-28 w-28 touch-none select-none rounded-full border border-cyan-print/45 bg-night/50 shadow-lg shadow-black/40 backdrop-blur"
      onPointerDown={(e) => {
        e.stopPropagation();
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Movement joystick"
    >
      <span className="pointer-events-none absolute left-1/2 top-1.5 -translate-x-1/2 text-[9px] text-cyan-print/55" aria-hidden>▲</span>
      <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] text-cyan-print/55" aria-hidden>▼</span>
      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-cyan-print/55" aria-hidden>◀</span>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-cyan-print/55" aria-hidden>▶</span>
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 rounded-full border-2 border-champagne bg-champagne/30 shadow-[0_0_14px_rgba(226,190,120,.35)]"
        style={{ transform: `translate(calc(-50% + ${knob.x * 32}px), calc(-50% + ${knob.y * 32}px))` }}
      />
    </div>
  );
}

function Controls({ touch }: { touch: boolean }) {
  const rows = touch
    ? [["Joystick", "Move"], ["Drag", "Look around"], ["Tap", "Interact"], ["Buttons", "Plan · Mode · Menu"]]
    : [["W A S D", "Move (Shift to hurry)"], ["Mouse", "Drag, or click to capture"], ["E / Click", "Interact"], ["M", "Mini floor plan"], ["C", "Guided ⇄ Free"], ["Esc", "Pause & navigate"]];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-left font-mono text-[11px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="border border-cyan-print/30 px-2 py-0.5 text-center text-champagne">{k}</dt>
          <dd className="py-0.5 text-paper/75">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PlanSheet({ onClose, onRoom, pose }: { onClose: () => void; onRoom: (id: RoomId) => void; pose: { x: number; z: number; yaw: number } | null }) {
  const [layers, setLayers] = useState<Layers>({ furniture: true, structure: true, circulation: true, dimensions: true });
  return (
    <div
      className="fade-in absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Architectural floor plan"
    >
      <div className="sheet flex h-full w-full max-w-5xl flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-cyan-print/20 px-4 py-1.5 md:hidden">
          <span className="label truncate">Drawing A-101 · Tap a room</span>
          <button className="flex min-h-[40px] shrink-0 items-center whitespace-nowrap px-2 font-mono text-xs uppercase tracking-widest text-champagne" onClick={onClose}>
            Close ✕
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="min-h-0 flex-1 p-1 sm:p-3">
            <FloorPlan layers={layers} pose={pose} onRoom={onRoom} />
          </div>
          <aside className="flex max-h-[38%] shrink-0 flex-col gap-3 overflow-auto border-t border-cyan-print/25 p-3.5 sm:p-4 md:max-h-none md:w-64 md:border-l md:border-t-0">
            <div>
              <p className="label">Drawing A-101</p>
              <h2 className="font-serif text-xl font-semibold sm:text-2xl">Ground Floor Plan</h2>
              <p className="font-mono text-[10px] text-paper/50">A LEGACY OF 54 YEARS · RESIDENCE FOR PAPA</p>
              <p className="mt-1 font-mono text-[10px] text-paper/50">GFA 108.4 m² · L-PLAN · RC FRAME · FLAT ROOF WITH CONCEALED DRAINAGE</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(layers) as (keyof Layers)[]).map((k) => (
                <button key={k} aria-pressed={layers[k]} onClick={() => setLayers((l) => ({ ...l, [k]: !l[k] }))} className={`min-h-[32px] border px-2 py-1 font-mono text-[10px] uppercase ${layers[k] ? "border-champagne text-champagne" : "border-white/20 text-white/40"}`}>
                  {k}
                </button>
              ))}
            </div>
            <ul className="space-y-0.5">
              {MAIN_ROOMS.map((r) => (
                <li key={r.id}>
                  <button className="flex min-h-[38px] w-full items-center justify-between gap-2 border-b border-white/10 py-1 text-left text-sm hover:text-champagne" onClick={() => onRoom(r.id as RoomId)}>
                    <span>
                      <span className="mr-2 font-mono text-[10px] text-cyan-print">{r.code}</span>
                      {r.name}
                    </span>
                    <span className="font-mono text-[10px] text-paper/45">{roomSize(r)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button className="btn-line mt-auto hidden md:inline-flex" onClick={onClose}>
              Close drawing
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function House({ onSimple, onRestart }: { onSimple: () => void; onRestart: () => void }) {
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [load, setLoad] = useState({ p: 0, label: "Opening the drawings" });
  const [caption, setCaption] = useState<{ no: string; title: string; sub: string } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [pose, setPose] = useState({ x: 4.55, z: 11, yaw: 0 });
  const [tour, setTour] = useState<TourState | null>(null);
  const [mode, setMode] = useState<"free" | "guided">("free");
  const [modal, setModal] = useState<ModalData | null>(null);
  const [menu, setMenu] = useState(false);
  const [plan, setPlan] = useState(false);
  const [mini, setMini] = useState(() => window.innerWidth >= 900);
  const [music, setMusic] = useState(audio.musicOn);
  const [sfx, setSfx] = useState(audio.sfxOn);
  const [toast, setToast] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [fade, setFade] = useState(0);
  const [lit, setLit] = useState(true);
  const [help, setHelp] = useState(true);
  const [touch, setTouch] = useState(isTouch);
  const interactRef = useRef<(i: Interact) => void>(() => undefined);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const unlockedAt = useRef(-1000);

  /* build the engine once */
  useEffect(() => {
    const e = new Engine(mount.current!, {
      onCaption: setCaption,
      onRevealEnd: () => {
        setPhase("choose");
        audio.play("home");
      },
      onFocus: setFocus,
      onInteract: (i) => interactRef.current(i),
      onRoom: setRoom,
      onPose: (x, z, yaw) => setPose((p) => (Math.abs(p.x - x) + Math.abs(p.z - z) + Math.abs(p.yaw - yaw) > 0.02 ? { x, z, yaw } : p)),
      onTour: setTour,
      onPointerUnlock: () => {
        if (phaseRef.current !== "explore") return;
        unlockedAt.current = performance.now();
        setMenu(true);
      },
      onLowPerf: () => setSlow(true),
    });
    engine.current = e;
    let alive = true;
    e.build((p, label) => alive && setLoad({ p, label }))
      .then(() => {
        if (!alive) return;
        setPhase("reveal");
        e.startReveal();
        audio.play("home", 5);
      })
      .catch((err) => {
        console.error(err);
        if (alive) onSimple();
      });
    return () => {
      alive = false;
      e.dispose();
      engine.current = null;
    };
  }, [onSimple]);

  const inputOn = phase === "explore" && !modal && !menu && !plan;
  useEffect(() => engine.current?.setInput(inputOn), [inputOn]);
  useEffect(() => engine.current?.setActive(phase !== "film"), [phase]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (phase !== "explore") return;
    const t = window.setTimeout(() => setHelp(false), 14000);
    return () => window.clearTimeout(t);
  }, [phase]);

  const transition = useCallback((fn: () => void) => {
    setFade(1);
    window.setTimeout(() => {
      fn();
      setFade(0);
    }, 420);
  }, []);

  const startExplore = (kind: "free" | "guided") => {
    audio.click();
    transition(() => {
      setPhase("explore");
      setMode(kind);
      setMenu(false);
      engine.current?.explore(kind);
    });
  };

  const switchMode = () => {
    const next = mode === "free" ? "guided" : "free";
    audio.click();
    setToast(next === "guided" ? "Guided cinematic mode — sit back, or drag to glance around." : "Free exploration — the house is yours.");
    if (next === "guided") {
      transition(() => {
        setMode(next);
        engine.current?.explore(next);
      });
    } else {
      setMode(next);
      engine.current?.explore(next);
    }
  };

  const goRoom = (id: RoomId | "door" | "front") => {
    audio.click();
    setMenu(false);
    setPlan(false);
    setModal(null);
    transition(() => {
      setPhase("explore");
      setMode("free");
      const e = engine.current;
      e?.explore("free");
      e?.teleport(id);
    });
  };

  const beginKnock = () => {
    setModal(null);
    setMenu(false);
    setPlan(false);
    setFocus(null);
    setPhase("knock");
    engine.current?.setInput(false);
    engine.current?.focusFinalDoor();
  };

  interactRef.current = (i) => {
    const e = engine.current;
    if (!e) return;
    switch (i.kind) {
      case "quote":
      case "memory":
      case "feature":
      case "card":
      case "timeline":
        setModal({ kind: i.kind, index: i.index });
        break;
      case "service":
        setToast(i.label);
        break;
      case "cake":
        if (e.candlesLit) {
          if (e.blowCandles()) setToast("Make a wish, Papa… 🎂");
        } else {
          e.lightCandles();
          setToast("Candles relit. Select the cake to make another wish.");
        }
        break;
      case "finalDoor":
        beginKnock();
        break;
    }
  };

  /* keyboard shortcuts */
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (phaseRef.current !== "explore") return;
      if (ev.code === "Escape") {
        // some browsers report the same Esc twice when it also releases the mouse
        if (performance.now() - unlockedAt.current < 300) return;
        if (modal) setModal(null);
        else if (plan) setPlan(false);
        else setMenu((m) => !m);
      } else if (ev.code === "KeyM" && !modal && !menu) setMini((m) => !m);
      else if (ev.code === "KeyC" && !modal && !menu && !plan) switchMode();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // the standalone toggle changes the engine directly; keep the HUD label in step
  useEffect(() => setMusic(audio.musicOn), [phase]);

  const toggleMusic = () => {
    audio.unlock();
    audio.setMusic(!music);
    setMusic(!music);
  };

  const replayFilm = () => {
    audio.click();
    setPhase("film");
  };
  const endFilm = () => {
    setPhase("finale");
    setLit(true);
    engine.current?.setActive(true);
    engine.current?.celebrate();
    audio.play("celebration", 3);
  };

  const exploring = phase === "explore";

  return (
    <div
      className="absolute inset-0 bg-night"
      onPointerDownCapture={(e) => {
        if (e.pointerType === "touch" && !touch) setTouch(true);
      }}
    >
      <div ref={mount} className="absolute inset-0" />

      {phase === "loading" && (
        <div className="blueprint-bg absolute inset-0 z-30 flex flex-col items-center justify-center px-6">
          <svg viewBox="0 0 100 100" className="spin-slow mb-6 h-24 w-24 text-cyan-print" fill="none" stroke="currentColor" strokeWidth=".8">
            <circle cx="50" cy="50" r="44" strokeDasharray="3 3" />
            <path d="M22 66 L50 22 L78 66 Z" />
            <rect x="34" y="50" width="32" height="24" stroke="#e2be78" />
          </svg>
          <p className="label">Rendering the residence</p>
          <div className="mt-4 h-px w-64 bg-white/15">
            <div className="h-px bg-champagne transition-all duration-500" style={{ width: `${load.p * 100}%` }} />
          </div>
          <p className="mt-3 font-mono text-xs text-paper/60">
            {load.label} · {Math.round(load.p * 100)}%
          </p>
        </div>
      )}

      {phase === "reveal" && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {caption && (
            <div key={caption.title} className="rise absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-3 right-3 sm:bottom-[9%] sm:left-10 sm:right-auto">
              <div className="border-l-2 border-champagne bg-night/75 py-2.5 pl-4 pr-5 backdrop-blur sm:py-3 sm:pr-6">
                <p className="label">{caption.no}</p>
                <p className="font-sans text-xl font-medium uppercase tracking-wider sm:text-3xl">{caption.title}</p>
                <p className="font-serif text-base italic text-champagne sm:text-xl">{caption.sub}</p>
              </div>
            </div>
          )}
          <button
            className="btn-line pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] !min-h-[40px] !px-3.5 !py-2 sm:!px-5 sm:!py-3"
            onClick={() => {
              audio.click();
              engine.current?.skipReveal();
            }}
          >
            Skip sequence ⟶
          </button>
        </div>
      )}

      {(phase === "reveal" || phase === "choose" || phase === "finale") && (
        <MusicToggle
          className={`absolute top-[max(0.75rem,env(safe-area-inset-top))] z-[25] !min-h-[40px] ${
            phase === "reveal" ? "left-[max(0.75rem,env(safe-area-inset-left))]" : "right-[max(0.75rem,env(safe-area-inset-right))]"
          }`}
        />
      )}

      {phase === "choose" && (
        <div className="fade-in absolute inset-0 z-20 flex items-center justify-center overflow-auto bg-night/55 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(3.75rem,env(safe-area-inset-top))] backdrop-blur-[2px] !duration-300 sm:p-4">
          <div className="sheet corner-ticks rise my-auto w-full max-w-2xl p-5 text-center sm:p-8">
            <p className="label">You are standing in the foyer</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold italic sm:text-5xl">Welcome home, Papa.</h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-paper/70 sm:mt-3">Five rooms of memories are open, in any order. And at the far end of the patio, one last door.</p>
            <div className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2">
              <button className="btn-gold flex-col !py-4 sm:!py-5" onClick={() => startExplore("guided")}>
                Guided cinematic tour
                <span className="font-serif text-sm normal-case italic tracking-normal">Let the house show you around</span>
              </button>
              <button className="btn-line flex-col !py-4 sm:!py-5" onClick={() => startExplore("free")}>
                Free exploration
                <span className="font-serif text-sm normal-case italic tracking-normal">Wander at your own pace</span>
              </button>
            </div>
            <div className="mt-5 flex justify-center sm:mt-6">
              <Controls touch={touch} />
            </div>
          </div>
        </div>
      )}

      {exploring && (
        <div className="pointer-events-none absolute inset-0 z-10">
          <div className="absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] max-w-[48%] border-l-2 border-champagne bg-night/75 py-1.5 pl-2.5 pr-3 backdrop-blur sm:left-5 sm:top-5 sm:max-w-[55%] sm:pl-3 sm:pr-4">
            <p className="label">{room ? `Room ${room.code}` : "Site"}</p>
            <p className="truncate font-serif text-lg font-semibold leading-tight sm:text-2xl">{room?.name ?? "The Garden"}</p>
            <p className="truncate font-serif text-xs italic text-champagne sm:text-sm">{room?.subtitle ?? "Outside the residence"}</p>
          </div>

          <div className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] grid grid-cols-2 gap-1.5 sm:right-5 sm:top-5 sm:flex sm:flex-row">
            {[
              { label: "Plan", key: "M", on: () => setMini((m) => !m) },
              { label: mode === "guided" ? "Guided" : "Free", key: "C", on: switchMode },
              { label: music ? "♪ On" : "♪ Off", key: "", on: toggleMusic },
              { label: "Menu", key: "Esc", on: () => setMenu(true) },
            ].map((b, i) => (
              <button key={i} className="btn-line !min-h-[38px] !px-2.5 !py-1.5 !text-[10px] sm:!px-3 sm:!py-2" onClick={(e) => (e.currentTarget.blur(), b.on())}>
                {b.label}
                {b.key && !touch && <kbd className="font-mono text-champagne/80">{b.key}</kbd>}
              </button>
            ))}
          </div>

          {!touch && (
            <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 shadow-[0_0_4px_#000]" />
          )}

          {focus && (
            <div className="absolute inset-x-0 top-[46%] flex justify-center px-4 sm:top-[56%]">
              <button
                className="rise pointer-events-auto flex min-h-[44px] items-center gap-3 border border-champagne/80 bg-night/90 px-4 py-2 text-left text-sm shadow-lg shadow-black/50 backdrop-blur !duration-300"
                onClick={() => engine.current?.interact()}
              >
                <span className="border border-champagne px-2 py-0.5 font-mono text-xs text-champagne">{touch ? "TAP" : "E"}</span>
                {focus}
              </button>
            </div>
          )}

          {mini && (
            <div
              className={`pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] w-32 border border-cyan-print/30 bg-night/85 p-1 backdrop-blur sm:right-5 sm:w-52 ${
                touch ? "top-[calc(6.5rem+env(safe-area-inset-top))] sm:top-20" : mode === "guided" ? "top-20" : "bottom-5"
              }`}
            >
              <div className="aspect-[14.2/13.3]">
                <FloorPlan mini pose={pose} active={room?.id} onRoom={goRoom} />
              </div>
              <button className="label min-h-[28px] w-full border-t border-cyan-print/20 pt-1 !text-[9px] hover:!text-champagne" onClick={() => setPlan(true)}>
                Open full drawing ⤢
              </button>
            </div>
          )}

          {mode === "guided" && tour && (
            <div className="pointer-events-auto absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto max-w-xl border border-cyan-print/30 bg-night/88 p-3 text-center backdrop-blur sm:bottom-5 sm:p-4">
              <p className="label">
                Guided tour · Stop {tour.index + 1} of {tour.total}
              </p>
              {tour.stop ? (
                <div key={tour.stop.title} className="rise">
                  <p className="font-serif text-xl font-semibold text-champagne sm:text-2xl">{tour.stop.title}</p>
                  <p className="text-xs text-paper/80 sm:text-sm">{tour.stop.text}</p>
                </div>
              ) : (
                <p className="py-2 font-serif text-base italic text-paper/60 sm:py-3 sm:text-lg">Walking…</p>
              )}
              <div className="mt-2.5 flex justify-center gap-2 sm:mt-3">
                <button className="btn-line !min-h-[40px] !px-3 !py-1.5" onClick={() => engine.current?.tourGo(-1)}>
                  ← Back
                </button>
                <button className="btn-line !min-h-[40px] !px-3 !py-1.5" onClick={() => engine.current?.tourToggle()}>
                  {tour.playing ? "❚❚ Pause" : "▶ Play"}
                </button>
                <button className="btn-gold !min-h-[40px] !px-3 !py-1.5" onClick={() => engine.current?.tourGo(1)}>
                  {tour.index + 1 === tour.total ? "Restart" : "Next →"}
                </button>
              </div>
            </div>
          )}

          {mode === "free" && touch && (
            <>
              <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))]">
                <Joystick
                  onMove={(x, y) => {
                    if (help && (Math.abs(x) > 0.2 || Math.abs(y) > 0.2)) setHelp(false);
                    engine.current?.setJoystick(x, y);
                  }}
                />
              </div>
              {help && (
                <div className="rise absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] max-w-[11rem] border border-cyan-print/30 bg-night/80 px-3 py-2 font-mono text-[10px] leading-relaxed text-paper/80 backdrop-blur">
                  Left thumb: walk
                  <br />
                  Drag screen: look
                  <br />
                  Tap items to open
                </div>
              )}
            </>
          )}
          {mode === "free" && !touch && help && (
            <div className="rise absolute bottom-5 left-5 border border-cyan-print/25 bg-night/75 p-3 backdrop-blur">
              <Controls touch={false} />
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <p className="rise border border-champagne/50 bg-night/90 px-5 py-2 text-center font-serif text-lg italic" role="status">
            {toast}
          </p>
        </div>
      )}

      {slow && exploring && (
        <div className="absolute inset-x-3 bottom-40 z-20 mx-auto max-w-md border border-amber-warm/60 bg-night/95 p-4 text-center">
          <p className="text-sm">The 3D view is running slowly on this device.</p>
          <div className="mt-3 flex justify-center gap-2">
            <button className="btn-gold !py-2" onClick={onSimple}>
              Use simple mode
            </button>
            <button className="btn-line !py-2" onClick={() => setSlow(false)}>
              Stay in 3D
            </button>
          </div>
        </div>
      )}

      {modal && <Modals key={`${modal.kind}-${modal.index}`} data={modal} onClose={() => setModal(null)} />}
      {plan && <PlanSheet onClose={() => setPlan(false)} onRoom={goRoom} pose={pose} />}

      {menu && exploring && (
        <div
          className="fade-in absolute inset-0 z-30 flex overflow-auto bg-black/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm !duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Pause menu"
        >
          <div className="sheet corner-ticks m-auto w-full max-w-lg p-4 sm:p-7">
            <p className="label">Paused</p>
            <h2 className="font-serif text-3xl font-semibold">Where to, Papa?</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {MAIN_ROOMS.map((r) => (
                <button key={r.id} className="btn-line !min-h-[42px] !justify-start !px-2.5 !py-2 !text-[10px] sm:!px-3" onClick={() => goRoom(r.id as RoomId)}>
                  <span className="font-mono text-champagne">{r.code}</span>
                  <span className="truncate">{r.name}</span>
                </button>
              ))}
              <button className="btn-line !min-h-[42px] !justify-start !border-amber-warm/60 !px-2.5 !py-2 !text-[10px] sm:!px-3" onClick={() => goRoom("door")}>
                <span className="font-mono text-amber-warm">★</span>
                <span className="truncate">One last door</span>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-line !min-h-[38px] !px-3 !py-2 !text-[10px]" onClick={() => (setMenu(false), setPlan(true))}>
                Floor plan
              </button>
              <button className="btn-line !min-h-[38px] !px-3 !py-2 !text-[10px]" onClick={toggleMusic}>
                Music {music ? "on" : "off"}
              </button>
              <button
                className="btn-line !min-h-[38px] !px-3 !py-2 !text-[10px]"
                onClick={() => {
                  audio.setSfx(!sfx);
                  setSfx(!sfx);
                }}
              >
                Effects {sfx ? "on" : "off"}
              </button>
              <button className="btn-line !min-h-[38px] !px-3 !py-2 !text-[10px]" onClick={onSimple}>
                Simple mode
              </button>
              <button className="btn-line !min-h-[38px] !px-3 !py-2 !text-[10px]" onClick={onRestart}>
                Start over
              </button>
            </div>
            <div className="mt-4 hidden [@media(min-height:660px)]:block">
              <Controls touch={touch} />
            </div>
            <button className="btn-gold mt-5 !min-h-[46px] w-full" onClick={() => setMenu(false)}>
              Resume
            </button>
          </div>
        </div>
      )}

      {phase === "knock" && <KnockSequence onKnock={(n) => engine.current?.shake(0.006 + n * 0.004)} onDone={() => setPhase("film")} />}
      {phase === "film" && <Cutscene onEnd={endFilm} />}
      {phase === "finale" && (
        <Finale
          candlesLit={lit}
          onReplay={replayFilm}
          onRevisit={() => {
            audio.play("home");
            goRoom("patio");
          }}
          onCandles={() => {
            const e = engine.current;
            if (!e) return;
            if (lit) {
              if (e.blowCandles()) setLit(false);
            } else {
              e.lightCandles();
              setLit(true);
            }
          }}
        />
      )}

      <div className="pointer-events-none absolute inset-0 z-[45] bg-black transition-opacity duration-[400ms]" style={{ opacity: fade }} />
      {phase === "finale" && <div className="pointer-events-none absolute inset-0 z-[45] animate-[fadeIn_2.5s_ease_reverse_forwards] bg-black" />}
    </div>
  );
}
