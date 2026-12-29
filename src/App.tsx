import { lazy, Suspense, useCallback, useState } from "react";
import Terminal from "./components/Terminal";
import Confirm from "./components/Confirm";
import SimpleHouse from "./components/SimpleHouse";
import MusicToggle from "./components/MusicToggle";
import { audio } from "./audio/AudioEngine";

const House = lazy(() => import("./components/House"));

function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

type Stage = "terminal" | "confirm" | "house" | "simple";

export default function App() {
  const [stage, setStage] = useState<Stage>("terminal");

  const toSimple = useCallback(() => setStage("simple"), []);
  const restart = useCallback(() => {
    audio.play("intro");
    setStage("terminal");
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden" onPointerDownCapture={() => audio.unlock()} onKeyDownCapture={() => audio.unlock()}>
      {stage === "terminal" && <Terminal onVerified={() => setStage("confirm")} />}
      {stage === "confirm" && <Confirm onYes={() => setStage(hasWebGL() ? "house" : "simple")} />}
      {stage === "house" && (
        <Suspense fallback={<div className="blueprint-bg absolute inset-0" />}>
          <House onSimple={toSimple} onRestart={restart} />
        </Suspense>
      )}
      {(stage === "terminal" || stage === "confirm") && (
        <MusicToggle className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-10" />
      )}
      {stage === "simple" && <SimpleHouse onRestart={restart} />}
    </main>
  );
}
