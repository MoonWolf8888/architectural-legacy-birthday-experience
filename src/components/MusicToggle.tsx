import { useState } from "react";
import { audio } from "../audio/AudioEngine";

export default function MusicToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(audio.musicOn);
  return (
    <button
      className={`btn-line pointer-events-auto !px-3 !py-2 !text-[10px] ${className}`}
      aria-pressed={on}
      aria-label={on ? "Turn music off" : "Turn music on"}
      onClick={() => {
        audio.unlock();
        audio.setMusic(!on);
        setOn(!on);
      }}
    >
      ♪ {on ? "On" : "Off"}
    </button>
  );
}
