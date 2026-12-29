/**
 * All music and sound effects are original and synthesised live with the Web
 * Audio API — no recordings, no licensing concerns, no downloads.
 */
export type Mood = "intro" | "home" | "cutscene" | "celebration";

type Note = [string | null, number]; // [pitch, beats]
interface Bar {
  chord: string[]; // first note is the bass
  melody: Note[];
}
interface Score {
  bpm: number;
  beats: number;
  bars: Bar[];
  level: number;
  voice: "intro" | "piano" | "box" | "full";
}

const bar = (chord: string, melody: string): Bar => ({
  chord: chord.split(" "),
  melody: melody.split(" ").map((m) => {
    const [p, b] = m.split(":");
    return [p === "-" ? null : p, parseFloat(b)] as Note;
  }),
});

// "Coming Home Waltz" — original, F major, 3/4
const HOME: Bar[] = [
  bar("F2 A3 C4", "A4:2 C5:1"),
  bar("E2 G3 C4", "G4:2 E4:1"),
  bar("D2 F3 A3", "F4:1 A4:1 D5:1"),
  bar("A#1 F3 A#3", "D5:2 C5:1"),
  bar("A2 C4 F4", "C5:2 A4:1"),
  bar("G2 A#3 D4", "A#4:1 A4:1 G4:1"),
  bar("C2 G3 A#3", "G4:2 A#4:1"),
  bar("F2 A3 C4", "A4:3"),
  bar("D2 F3 A3", "F5:2 E5:1"),
  bar("A1 E3 C4", "E5:1 C5:2"),
  bar("A#1 F3 D4", "D5:1 F5:1 D5:1"),
  bar("F2 A3 C4", "C5:3"),
  bar("G2 A#3 D4", "A#4:1 D5:1 G5:1"),
  bar("C2 A#3 E4", "E5:2 D5:1"),
  bar("F2 A3 C4", "C5:1 A4:1 F4:1"),
  bar("C2 G3 A#3", "G4:2 -:1"),
];

// "The Ground You Stand On" — original, C major, 4/4, music box
const FILM: Bar[] = [
  bar("C3 E4 G4", "E5:1.5 D5:0.5 C5:1 G5:1"),
  bar("B2 D4 G4", "D5:3 -:1"),
  bar("A2 C4 E4", "C5:1.5 B4:0.5 A4:1 E5:1"),
  bar("F2 A3 C4", "C5:3 -:1"),
  bar("E2 G3 C4", "G5:1.5 E5:0.5 C5:1 E5:1"),
  bar("F2 A3 C4", "F5:2 E5:1 D5:1"),
  bar("G2 C4 D4", "D5:2 C5:1 D5:1"),
  bar("G2 B3 D4", "G4:2 B4:2"),
];

const INTRO: Bar[] = [
  bar("D3 A3 F4", "-:2 A5:1 -:1"),
  bar("A#2 F3 D4", "F5:2 -:2"),
  bar("F3 A3 C4", "-:1 C6:1 A5:2"),
  bar("C3 G3 E4", "G5:2 -:2"),
];

const SCORES: Record<Mood, Score> = {
  intro: { bpm: 60, beats: 4, bars: INTRO, level: 0.5, voice: "intro" },
  home: { bpm: 78, beats: 3, bars: HOME, level: 0.55, voice: "piano" },
  cutscene: { bpm: 66, beats: 4, bars: FILM, level: 0.7, voice: "box" },
  celebration: { bpm: 94, beats: 3, bars: HOME, level: 0.62, voice: "full" },
};

const SEMI: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
export function freq(n: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(n)!;
  return 440 * Math.pow(2, (SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12);
}

interface Track {
  gain: GainNode;
  timer: number;
  next: number;
  index: number;
  mood: Mood;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private track: Track | null = null;
  private pluckCache = new Map<string, AudioBuffer>();
  private wanted: Mood = "intro";
  musicOn = true;
  sfxOn = true;

  /** Must be called from a user gesture (browser autoplay rules). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    void ctx.resume();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp);

    this.reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet);
    wet.connect(this.master);

    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? 1 : 0;
    this.music.connect(this.master);
    this.music.connect(this.reverb);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxOn ? 1 : 0;
    this.sfx.connect(this.master);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
    this.play(this.wanted, 4);
  }

  get mood() {
    return this.wanted;
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.2);
  }
  setSfx(on: boolean) {
    this.sfxOn = on;
    if (this.ctx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  /** Cross-fade to a different musical mood. */
  play(mood: Mood, fade = 2.5) {
    this.wanted = mood;
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.track?.mood === mood) {
      this.ramp(this.track.gain, SCORES[mood].level, fade);
      return;
    }
    this.fadeOut(fade);
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.music);
    this.ramp(gain, SCORES[mood].level, fade);
    const track: Track = { gain, timer: 0, next: ctx.currentTime + 0.1, index: 0, mood };
    const tick = () => {
      const s = SCORES[mood];
      const beat = 60 / s.bpm;
      if (track.next < ctx.currentTime) track.next = ctx.currentTime + 0.05;
      while (track.next < ctx.currentTime + 0.7) {
        this.scheduleBar(s, s.bars[track.index % s.bars.length], track.next, beat, gain, track.index);
        track.next += beat * s.beats;
        track.index++;
      }
    };
    tick();
    track.timer = window.setInterval(tick, 150);
    this.track = track;
  }

  private ramp(g: GainNode, to: number, secs: number) {
    const t = this.ctx!.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
    g.gain.linearRampToValueAtTime(Math.max(to, 0.0001), t + Math.max(secs, 0.05));
  }

  fadeOut(secs = 2) {
    const old = this.track;
    if (!old || !this.ctx) return;
    this.track = null;
    window.clearInterval(old.timer);
    this.ramp(old.gain, 0.0001, secs);
    window.setTimeout(() => old.gain.disconnect(), (secs + 4) * 1000);
  }

  /** Gentle swell during the film. */
  swell(level = 1, secs = 4) {
    if (this.track) this.ramp(this.track.gain, level, secs);
  }

  private scheduleBar(s: Score, b: Bar, t: number, beat: number, out: GainNode, index: number) {
    const [bass, ...upper] = b.chord;
    const dur = beat * s.beats;
    let m = t;
    for (const [p, len] of b.melody) {
      if (p) {
        const jitter = Math.random() * 0.012;
        if (s.voice === "box" || s.voice === "intro") this.box(out, freq(p), m + jitter, 0.13);
        else this.piano(out, freq(p), m + jitter, len * beat, 0.17);
        if (s.voice === "full") this.box(out, freq(p) * 2, m + jitter, 0.045);
      }
      m += len * beat;
    }
    if (s.voice === "intro") {
      this.pad(out, [bass, ...upper], t, dur, 0.018);
      return;
    }
    if (s.voice === "piano") {
      this.piano(out, freq(bass), t, dur, 0.13);
      for (let i = 1; i < s.beats; i++) upper.forEach((n, k) => this.piano(out, freq(n), t + i * beat + k * 0.015, beat * 0.8, 0.045));
      if (index >= 8) this.pad(out, upper, t, dur, 0.012);
      return;
    }
    if (s.voice === "box") {
      this.piano(out, freq(bass), t, dur, 0.1);
      const arp = [bass, upper[0], upper[1], upper[0]];
      for (let i = 1; i < s.beats * 2; i++) this.piano(out, freq(i % 4 === 0 ? upper[1] : arp[i % 4]), t + (i * beat) / 2, beat * 0.6, 0.033);
      this.pad(out, upper, t, dur, 0.012);
      return;
    }
    // full — celebration: guitar, strings, piano
    this.piano(out, freq(bass), t, dur, 0.14);
    const strum = [upper[0], upper[1], upper[0], upper[1], upper[0], upper[1]];
    strum.forEach((n, i) => this.pluck(out, n, t + (i * beat) / 2, i % 2 ? 0.07 : 0.11));
    this.pad(out, upper, t, dur, 0.024);
  }

  private env(out: AudioNode, t: number, peak: number, attack: number, decay: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  }

  private osc(out: AudioNode, type: OscillatorType, f: number, t: number, stop: number, detune = 0) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(out);
    o.start(t);
    o.stop(stop);
    return o;
  }

  private piano(out: AudioNode, f: number, t: number, dur: number, vel: number) {
    const decay = Math.min(3.2, dur + 1.2);
    const parts: [number, number, number][] = [[1, 1, 1], [2, 0.38, 0.6], [3, 0.16, 0.4], [4.01, 0.06, 0.25]];
    for (const [n, a, d] of parts) {
      const g = this.env(out, t, vel * a, 0.008, decay * d);
      this.osc(g, "sine", f * n, t, t + decay * d + 0.1, n === 1 ? 2 : 0);
    }
  }

  private box(out: AudioNode, f: number, t: number, vel: number) {
    const parts: [number, number, number][] = [[1, 1, 1.9], [3, 0.18, 0.5], [5.4, 0.07, 0.18]];
    for (const [n, a, d] of parts) {
      const g = this.env(out, t, vel * a, 0.003, d);
      this.osc(g, "sine", f * n, t, t + d + 0.1);
    }
  }

  private pad(out: AudioNode, notes: string[], t: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + dur * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.8);
    lp.connect(g);
    g.connect(out);
    for (const n of notes) {
      this.osc(lp, "sawtooth", freq(n), t, t + dur + 0.9, -7);
      this.osc(lp, "sawtooth", freq(n), t, t + dur + 0.9, 7);
    }
  }

  /** Karplus–Strong plucked string (soft acoustic guitar). */
  private pluck(out: AudioNode, note: string, t: number, vel: number) {
    const ctx = this.ctx!;
    let buf = this.pluckCache.get(note);
    if (!buf) {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 1.6);
      buf = ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      const N = Math.round(sr / freq(note));
      let prev = 0;
      for (let i = 0; i < N; i++) {
        prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5;
        d[i] = prev;
      }
      for (let i = N; i < len; i++) d[i] = 0.498 * (d[i - N] + d[i - N + 1]);
      this.pluckCache.set(note, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = this.env(out, t, vel, 0.004, 1.5);
    src.connect(g);
    src.start(t);
  }

  private burst(t: number, type: BiquadFilterType, f: number, q: number, peak: number, attack: number, decay: number, sweepTo?: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(f, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
    filter.Q.value = q;
    const g = this.env(this.sfx, t, peak, attack, decay);
    src.connect(filter);
    filter.connect(g);
    src.start(t, Math.random());
    src.stop(t + attack + decay + 0.1);
  }

  private get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  click() {
    if (!this.ctx) return;
    const t = this.now;
    this.osc(this.env(this.sfx, t, 0.09, 0.002, 0.07), "triangle", 1250, t, t + 0.1);
  }

  tick() {
    if (!this.ctx) return;
    this.burst(this.now, "highpass", 3500, 1, 0.035, 0.001, 0.02);
  }

  error() {
    if (!this.ctx) return;
    const t = this.now;
    this.osc(this.env(this.sfx, t, 0.1, 0.005, 0.18), "triangle", 220, t, t + 0.2);
    this.osc(this.env(this.sfx, t + 0.16, 0.1, 0.005, 0.22), "triangle", 175, t + 0.16, t + 0.45);
  }

  verify() {
    if (!this.ctx) return;
    ["D5", "F#5", "A5", "D6"].forEach((n, i) => this.box(this.sfx, freq(n), this.now + i * 0.13, 0.16));
  }

  chime() {
    if (!this.ctx) return;
    ["E6", "B5", "G#6", "E7"].forEach((n, i) => this.box(this.sfx, freq(n), this.now + i * 0.09, 0.09));
  }

  footstep(surface: "stone" | "wood" | "grass") {
    if (!this.ctx) return;
    const t = this.now;
    const f = surface === "stone" ? 1500 : surface === "wood" ? 650 : 2600;
    this.burst(t, "bandpass", f, surface === "grass" ? 0.6 : 1.4, surface === "grass" ? 0.04 : 0.085, 0.004, 0.08);
    if (surface !== "grass") this.osc(this.env(this.sfx, t, 0.06, 0.003, 0.08), "sine", surface === "wood" ? 110 : 85, t, t + 0.12);
  }

  door() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = this.now;
    this.burst(t, "bandpass", 2200, 3, 0.12, 0.002, 0.05); // latch
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(420, t + 0.1);
    bp.frequency.linearRampToValueAtTime(900, t + 1.3);
    bp.Q.value = 9;
    const g = this.env(this.sfx, t + 0.1, 0.07, 0.4, 0.9);
    bp.connect(g);
    const o = this.osc(bp, "sawtooth", 62, t + 0.1, t + 1.5);
    o.frequency.linearRampToValueAtTime(94, t + 1.3);
    this.burst(t + 0.1, "lowpass", 500, 0.5, 0.05, 0.5, 0.9);
  }

  slide() {
    if (!this.ctx) return;
    this.burst(this.now, "bandpass", 600, 0.8, 0.09, 0.25, 0.8, 1300);
    this.burst(this.now + 0.95, "lowpass", 300, 1, 0.14, 0.003, 0.14);
  }

  /** Wooden knock: n = 1 gentle, 2 deeper, 3 final. */
  knock(n: 1 | 2 | 3) {
    if (!this.ctx) return;
    const t = this.now + 0.02;
    const base = [190, 148, 112][n - 1];
    const vol = [0.34, 0.48, 0.68][n - 1];
    const o = this.osc(this.env(this.sfx, t, vol, 0.002, 0.2 + n * 0.08), "sine", base, t, t + 0.8);
    o.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.25);
    this.osc(this.env(this.sfx, t, vol * 0.3, 0.002, 0.09), "sine", base * 2.7, t, t + 0.15);
    this.burst(t, "bandpass", base * 3.6, 2.5, vol, 0.001, 0.07);
    const send = this.ctx.createGain();
    send.gain.value = 0.5;
    send.connect(this.reverb);
    this.osc(this.env(send, t, vol * 0.6, 0.002, 0.14), "sine", base, t, t + 0.2);
  }

  blow() {
    if (!this.ctx) return;
    this.burst(this.now, "bandpass", 500, 0.7, 0.3, 0.3, 0.9, 1800);
  }

  firework() {
    if (!this.ctx) return;
    const t = this.now;
    const o = this.osc(this.env(this.sfx, t, 0.018, 0.2, 0.5), "sine", 500, t, t + 0.8);
    o.frequency.exponentialRampToValueAtTime(1500, t + 0.7);
    this.burst(t + 0.85, "lowpass", 700, 0.6, 0.28, 0.005, 1.1, 90);
    for (let i = 0; i < 14; i++) this.burst(t + 1.0 + Math.random() * 0.9, "highpass", 3000 + Math.random() * 3000, 1, 0.05, 0.001, 0.025);
  }

  /** A single music-box "Happy Birthday" (public domain) after the candles. */
  birthdayTune() {
    if (!this.ctx) return;
    const seq: [string, number][] = [
      ["G5", 0.75], ["G5", 0.25], ["A5", 1], ["G5", 1], ["C6", 1], ["B5", 2],
      ["G5", 0.75], ["G5", 0.25], ["A5", 1], ["G5", 1], ["D6", 1], ["C6", 2],
    ];
    let t = this.now + 0.6;
    const g = this.ctx.createGain();
    g.gain.value = this.musicOn ? 1 : 0;
    g.connect(this.sfx);
    g.connect(this.reverb);
    // hush the soundtrack while the tune plays (different key), then bring it back
    const track = this.track;
    if (track) {
      this.ramp(track.gain, 0.0001, 0.5);
      window.setTimeout(() => {
        if (this.track === track) this.ramp(track.gain, SCORES[track.mood].level, 2.5);
      }, 8000);
    }
    for (const [n, b] of seq) {
      this.box(g, freq(n), t, 0.14);
      t += b * 0.5;
    }
  }
}

export const audio = new AudioEngine();
