/**
 * Hand-crafted procedural watercolor & architectural ink-and-wash paintings
 * for the final birthday greeting cutscene (and Simple Mode finale).
 *
 * Uses smooth curved splines and radial-feathered wet-on-wet pigment layers
 * (zero slow Canvas blur filters) so every painting renders in a few
 * milliseconds on mobile phones while looking genuinely hand-painted.
 */

export type PaintingId = "doorway" | "lantern" | "coffee" | "drafting" | "sunset";

const cache = new Map<string, string>();

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function gauss(r: () => number) {
  let u = 0;
  let v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

type Pt = [number, number];

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Recursively subdivide & organically displace vertices to mimic wet watercolor edges. */
function deformPoly(pts: Pt[], iterations: number, jitter: number, r: () => number): Pt[] {
  let cur = pts;
  let mag = jitter;
  for (let it = 0; it < iterations; it++) {
    const next: Pt[] = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % cur.length];
      next.push(a);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len > 3) {
        const nx = -dy / len;
        const ny = dx / len;
        const shift = gauss(r) * mag * Math.min(len * 0.34, 48);
        next.push([(a[0] + b[0]) * 0.5 + nx * shift, (a[1] + b[1]) * 0.5 + ny * shift]);
      }
    }
    cur = next;
    mag *= 0.6;
  }
  return cur;
}

/** Smooth closed quadratic spline so washes flow like liquid watercolor without polygonal facets. */
function traceSmooth(g: CanvasRenderingContext2D, pts: Pt[]) {
  const n = pts.length;
  if (n < 3) return;
  const last = pts[n - 1];
  const first = pts[0];
  g.beginPath();
  g.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % n];
    g.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
  }
  g.closePath();
}

interface WashOpts {
  layers?: number;
  alpha?: number;
  jitter?: number;
  composite?: GlobalCompositeOperation;
  rim?: boolean;
  soft?: boolean;
}

/** Fast wet-on-wet watercolor polygon wash with smooth organic edges & optional pigment backrun. */
function washPoly(g: CanvasRenderingContext2D, pts: Pt[], color: string, r: () => number, opts: WashOpts = {}) {
  const layers = opts.layers ?? 14;
  const alpha = opts.alpha ?? 0.06;
  const jitter = opts.jitter ?? 0.28;
  g.save();
  if (opts.composite) g.globalCompositeOperation = opts.composite;
  g.fillStyle = color;

  const base = deformPoly(pts, 3, jitter, r);
  for (let i = 0; i < layers; i++) {
    const deformed = deformPoly(base, 1, jitter * (0.45 + r() * 0.45), r);
    traceSmooth(g, deformed);
    g.globalAlpha = alpha * (0.72 + r() * 0.56);
    g.fill();
    if (opts.rim && i % 5 === 0) {
      g.strokeStyle = color;
      g.lineWidth = 1.1 + r() * 1.2;
      g.globalAlpha = alpha * 1.05;
      g.stroke();
    }
  }
  g.restore();
}

/** Feathered elliptical watercolor bloom / cloud / foliage dab (instant radial wet-bleed). */
function washBlob(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  r: () => number,
  opts: WashOpts & { sides?: number; rot?: number } = {}
) {
  const layers = opts.layers ?? 12;
  const alpha = opts.alpha ?? 0.065;
  const rot = opts.rot ?? 0;
  g.save();
  if (opts.composite) g.globalCompositeOperation = opts.composite;

  if (opts.soft) {
    // Layered feathered radial blooms: zero hard edges, authentic wet-in-wet sky & cloud bleed
    for (let i = 0; i < Math.max(4, Math.round(layers * 0.65)); i++) {
      const ox = cx + gauss(r) * rx * 0.22;
      const oy = cy + gauss(r) * ry * 0.22;
      const s = 0.72 + r() * 0.55;
      g.save();
      g.translate(ox, oy);
      g.rotate(rot + (r() - 0.5) * 0.3);
      g.scale(rx * s, ry * s);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, rgba(color, alpha * 1.9));
      gr.addColorStop(0.55, rgba(color, alpha * 1.1));
      gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
    return;
  }

  const sides = opts.sides ?? 12;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const pts: Pt[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const rad = 0.86 + r() * 0.28;
    const lx = Math.cos(a) * rx * rad;
    const ly = Math.sin(a) * ry * rad;
    pts.push([cx + lx * cos - ly * sin, cy + lx * sin + ly * cos]);
  }
  g.restore();
  washPoly(g, pts, color, r, { ...opts, layers, alpha });
}

/** Soft radial glaze for ambient glow, sunbeams, or atmospheric light. */
function glaze(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r0: number,
  r1: number,
  stops: [number, string][],
  composite: GlobalCompositeOperation = "source-over"
) {
  g.save();
  g.globalCompositeOperation = composite;
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, col] of stops) gr.addColorStop(at, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}

/** Cold-pressed cotton watercolor paper base. */
function paintPaper(g: CanvasRenderingContext2D, w: number, h: number, base: string, r: () => number) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) {
    washBlob(g, r() * w, r() * h, w * (0.22 + r() * 0.24), h * (0.22 + r() * 0.24), i % 2 ? "#e8dcc6" : "#fcf7eb", r, {
      layers: 6,
      alpha: 0.06,
      soft: true,
    });
  }
}

/** Overlay cold-pressed paper tooth, cotton fibers & soft vignette. */
function finishPaperGrain(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, intensity = 0.075) {
  g.save();
  for (let i = 0; i < 3600; i++) {
    const x = r() * w;
    const y = r() * h;
    const dark = r() > 0.45;
    g.fillStyle = dark ? `rgba(54,38,24,${r() * intensity})` : `rgba(255,250,238,${r() * intensity * 1.25})`;
    const sz = 1 + r() * 2.1;
    g.fillRect(x, y, sz, sz * (0.65 + r() * 0.8));
  }
  g.strokeStyle = `rgba(92,74,54,${intensity * 0.36})`;
  g.lineWidth = 0.7;
  for (let i = 0; i < 110; i++) {
    const y = r() * h;
    const x = r() * w;
    const len = 16 + r() * 82;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + (r() - 0.5) * 2);
    g.stroke();
  }
  glaze(g, w * 0.5, h * 0.5, Math.min(w, h) * 0.38, Math.max(w, h) * 0.74, [
    [0, "rgba(0,0,0,0)"],
    [0.74, "rgba(18,14,24,0.1)"],
    [1, "rgba(10,12,24,0.38)"],
  ]);
  g.restore();
}

/** Architectural sepia-ink hand-sketched line with subtle wobble and slight corner overshoot. */
function inkLine(
  g: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: () => number,
  opts: { color?: string; width?: number; alpha?: number; overshoot?: number; wobble?: number } = {}
) {
  const color = opts.color ?? "#261b14";
  const width = opts.width ?? 1.5;
  const alpha = opts.alpha ?? 0.62;
  const over = opts.overshoot ?? 4;
  const wobble = opts.wobble ?? 1.05;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const sx = x1 - ux * over;
  const sy = y1 - uy * over;
  const ex = x2 + ux * over;
  const ey = y2 + uy * over;
  const segs = Math.max(3, Math.round(len / 34));

  g.save();
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    g.lineWidth = width * (pass === 0 ? 1 : 0.55);
    g.globalAlpha = alpha * (pass === 0 ? 1 : 0.42);
    g.beginPath();
    g.moveTo(sx + gauss(r) * 0.45, sy + gauss(r) * 0.45);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = gauss(r) * wobble * (pass === 0 ? 1 : 1.35);
      g.lineTo(sx + (ex - sx) * t + nx * off, sy + (ey - sy) * t + ny * off);
    }
    g.lineTo(ex + gauss(r) * 0.45, ey + gauss(r) * 0.45);
    g.stroke();
  }
  g.restore();
}

function inkRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number, opts?: Parameters<typeof inkLine>[6]) {
  inkLine(g, x, y, x + w, y, r, opts);
  inkLine(g, x + w, y, x + w, y + h, r, opts);
  inkLine(g, x + w, y + h, x, y + h, r, opts);
  inkLine(g, x, y + h, x, y, r, opts);
}

/** Organic watercolor splatters / sunlit gouache dust specks. */
function splatter(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spreadX: number,
  spreadY: number,
  n: number,
  color: string,
  r: () => number,
  minR = 1,
  maxR = 4.2,
  alpha = 0.48
) {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = cx + gauss(r) * spreadX;
    const y = cy + gauss(r) * spreadY;
    const rad = minR + Math.pow(r(), 2) * (maxR - minR);
    g.globalAlpha = alpha * (0.4 + r() * 0.6);
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.72 + r() * 0.45), r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Soft dry-brush wood/stone strokes. */
function dryBrush(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, color: string, r: () => number, alpha = 0.14) {
  g.save();
  g.strokeStyle = color;
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const yy = y + r() * h;
    const xx = x + r() * w * 0.4;
    const len = w * (0.25 + r() * 0.55);
    g.lineWidth = 0.8 + r() * 2.1;
    g.globalAlpha = alpha * (0.4 + r() * 0.6);
    g.beginPath();
    g.moveTo(xx, yy);
    g.quadraticCurveTo(xx + len * 0.5, yy + gauss(r) * 3, Math.min(x + w, xx + len), yy + gauss(r) * 2);
    g.stroke();
  }
  g.restore();
}

/** Architectural sepia-ink hatching in shadow zones. */
function hatch(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, angle: number, r: () => number, color = "#221a16", alpha = 0.09) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = color;
  g.lineWidth = 0.9;
  g.globalAlpha = alpha;
  const diag = Math.hypot(w, h);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (let d = -diag; d < diag; d += step) {
    const ox = cx - sin * d;
    const oy = cy + cos * d;
    g.beginPath();
    g.moveTo(ox - cos * diag + gauss(r) * 1.4, oy - sin * diag + gauss(r) * 1.4);
    g.lineTo(ox + cos * diag + gauss(r) * 1.4, oy + sin * diag + gauss(r) * 1.4);
    g.stroke();
  }
  g.restore();
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. DOORWAY — Warm Golden-Hour Threshold (Architectural Ink & Wash)
   ═══════════════════════════════════════════════════════════════════════════ */
function paintDoorway(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(101);
  paintPaper(g, w, h, "#f6ebd6", r);

  const dx0 = w * 0.36;
  const dx1 = w * 0.64;
  const dy0 = h * 0.12;
  const dy1 = h * 0.74;

  // Sunlit outdoor sky & golden porch garden visible through open doorway
  washPoly(g, [[dx0 - 24, dy0 - 24], [dx1 + 24, dy0 - 24], [dx1 + 24, dy1 + 24], [dx0 - 24, dy1 + 24]], "#f8cf7c", r, { layers: 14, alpha: 0.1 });
  washBlob(g, w * 0.53, h * 0.25, w * 0.18, h * 0.18, "#fff4cf", r, { layers: 10, alpha: 0.14, soft: true });
  washBlob(g, w * 0.5, h * 0.2, w * 0.15, h * 0.11, "#c7dfee", r, { layers: 8, alpha: 0.08, soft: true });
  // Soft wet-on-wet garden trees & shrubs outside
  washBlob(g, w * 0.57, h * 0.43, w * 0.11, h * 0.17, "#6f8f64", r, { layers: 12, alpha: 0.09, soft: true });
  washBlob(g, w * 0.56, h * 0.44, w * 0.08, h * 0.12, "#6a8a5f", r, { layers: 10, alpha: 0.06, rim: true });
  washBlob(g, w * 0.47, h * 0.48, w * 0.1, h * 0.13, "#97a967", r, { layers: 10, alpha: 0.085, soft: true });
  washBlob(g, w * 0.54, h * 0.58, w * 0.14, h * 0.1, "#d19b53", r, { layers: 10, alpha: 0.09, soft: true });
  washPoly(g, [[dx0, h * 0.64], [dx1, h * 0.64], [dx1, dy1], [dx0, dy1]], "#dfb87e", r, { layers: 10, alpha: 0.1 });

  // Warm shadowed interior walls
  const leftWall: Pt[] = [[0, 0], [dx0, 0], [dx0, dy1], [0, h * 0.85]];
  const rightWall: Pt[] = [[dx1, 0], [w, 0], [w, h * 0.85], [dx1, dy1]];
  const topWall: Pt[] = [[0, 0], [w, 0], [w, dy0], [0, dy0]];
  washPoly(g, leftWall, "#354563", r, { layers: 14, alpha: 0.095, composite: "multiply" });
  washPoly(g, leftWall, "#634937", r, { layers: 10, alpha: 0.065, composite: "multiply" });
  washPoly(g, rightWall, "#2d3c57", r, { layers: 16, alpha: 0.1, composite: "multiply" });
  washPoly(g, rightWall, "#5f4534", r, { layers: 10, alpha: 0.065, composite: "multiply" });
  washPoly(g, topWall, "#2a3750", r, { layers: 12, alpha: 0.085, composite: "multiply" });

  // Entryway floor
  const floor: Pt[] = [[0, h * 0.84], [dx0, dy1], [dx1, dy1], [w, h * 0.84], [w, h], [0, h]];
  washPoly(g, floor, "#7a5e44", r, { layers: 14, alpha: 0.09, composite: "multiply" });
  washPoly(g, floor, "#3c435c", r, { layers: 8, alpha: 0.055, composite: "multiply" });

  // Luminous golden-hour sunbeam pouring diagonally across the entryway
  const beam: Pt[] = [[dx0 + 24, dy0 + 16], [dx1 - 4, dy0 + 6], [w * 0.56, h * 1.02], [w * 0.14, h * 1.02]];
  washPoly(g, beam, "#ffde91", r, { layers: 14, alpha: 0.075, composite: "screen" });
  const floorLight: Pt[] = [[dx0 + 6, dy1], [dx1 - 4, dy1], [w * 0.54, h], [w * 0.16, h]];
  washPoly(g, floorLight, "#ffd37a", r, { layers: 16, alpha: 0.095 });
  washPoly(g, floorLight, "#fff3cc", r, { layers: 10, alpha: 0.08 });

  // Swung-open warm timber door
  const doorOuterX = dx0 + (dx1 - dx0) * 0.34;
  const door: Pt[] = [[dx0, dy0], [doorOuterX, dy0 + h * 0.045], [doorOuterX, dy1 + h * 0.055], [dx0, dy1]];
  washPoly(g, door, "#8c542e", r, { layers: 16, alpha: 0.11, rim: true });
  washPoly(g, door, "#4e2a17", r, { layers: 8, alpha: 0.06, composite: "multiply" });
  dryBrush(g, dx0 + 4, dy0 + 20, doorOuterX - dx0 - 8, dy1 - dy0 - 20, 26, "#422414", r, 0.22);
  washPoly(g, [[doorOuterX - 8, dy0 + h * 0.045], [doorOuterX + 5, dy0 + h * 0.045], [doorOuterX + 5, dy1 + h * 0.055], [doorOuterX - 8, dy1 + h * 0.055]], "#ffe29c", r, { layers: 8, alpha: 0.14 });

  // Woven doormat & shoes waiting neatly by the doorstep
  const mat: Pt[] = [[dx0 + (dx1 - dx0) * 0.16, dy1 + h * 0.035], [dx1 - (dx1 - dx0) * 0.08, dy1 + h * 0.035], [dx1 - (dx1 - dx0) * 0.02, dy1 + h * 0.115], [dx0 + (dx1 - dx0) * 0.1, dy1 + h * 0.115]];
  washPoly(g, mat, "#a87b4a", r, { layers: 12, alpha: 0.095, rim: true });
  washBlob(g, dx1 + w * 0.036, dy1 + h * 0.054, 22, 10, "#4b2c1c", r, { layers: 10, alpha: 0.13, rot: -0.18 });
  washBlob(g, dx1 + w * 0.066, dy1 + h * 0.066, 22, 10, "#4b2c1c", r, { layers: 10, alpha: 0.13, rot: -0.08 });
  washBlob(g, dx1 + w * 0.02, dy1 + h * 0.084, 14, 7, "#914d3a", r, { layers: 8, alpha: 0.13, rot: 0.15 });
  washBlob(g, dx1 + w * 0.044, dy1 + h * 0.092, 14, 7, "#914d3a", r, { layers: 8, alpha: 0.13, rot: 0.22 });

  // Subtle framed architectural sketch on left wall
  const fx = w * 0.14;
  const fy = h * 0.28;
  const fw = w * 0.115;
  const fh = h * 0.2;
  g.save();
  g.fillStyle = "rgba(232,218,190,0.22)";
  g.beginPath();
  g.moveTo(fx, fy);
  g.lineTo(fx + fw, fy - 11);
  g.lineTo(fx + fw, fy + fh - 5);
  g.lineTo(fx, fy + fh);
  g.closePath();
  g.fill();
  g.restore();
  inkLine(g, fx, fy, fx + fw, fy - 11, r, { color: "#b58f4f", width: 2, alpha: 0.65, overshoot: 2 });
  inkLine(g, fx + fw, fy - 11, fx + fw, fy + fh - 5, r, { color: "#b58f4f", width: 2, alpha: 0.65, overshoot: 2 });
  inkLine(g, fx + fw, fy + fh - 5, fx, fy + fh, r, { color: "#b58f4f", width: 2, alpha: 0.65, overshoot: 2 });
  inkLine(g, fx, fy + fh, fx, fy, r, { color: "#b58f4f", width: 2, alpha: 0.65, overshoot: 2 });

  glaze(g, w * 0.52, h * 0.36, 12, w * 0.45, [
    [0, "rgba(255,236,178,0.48)"],
    [0.46, "rgba(248,186,98,0.18)"],
    [1, "rgba(248,186,98,0)"],
  ], "screen");

  // Architectural fountain-pen linework
  hatch(g, dx1 + 10, dy0, w - dx1, dy1 - dy0, 14, 0.72, r, "#1b1f32", 0.08);
  hatch(g, 0, dy0, dx0 - 10, dy1 - dy0, 15, -0.7, r, "#1b1f32", 0.07);
  inkRect(g, dx0, dy0, dx1 - dx0, dy1 - dy0, r, { width: 2.1, alpha: 0.72, overshoot: 8 });
  inkRect(g, dx0 - 14, dy0 - 14, dx1 - dx0 + 28, dy1 - dy0 + 14, r, { width: 1.3, alpha: 0.52, overshoot: 6 });
  inkLine(g, dx0, dy0, doorOuterX, dy0 + h * 0.045, r, { width: 2, alpha: 0.74 });
  inkLine(g, doorOuterX, dy0 + h * 0.045, doorOuterX, dy1 + h * 0.055, r, { width: 2.2, alpha: 0.76 });
  inkLine(g, doorOuterX, dy1 + h * 0.055, dx0, dy1, r, { width: 1.8, alpha: 0.7 });
  const px0 = dx0 + (doorOuterX - dx0) * 0.2;
  const px1 = dx0 + (doorOuterX - dx0) * 0.8;
  for (const [py0, py1] of [[0.18, 0.44], [0.5, 0.7]]) {
    const y0l = h * py0;
    const y0r = h * (py0 + 0.025);
    const y1l = h * py1;
    const y1r = h * (py1 + 0.03);
    inkLine(g, px0, y0l, px1, y0r, r, { width: 1.2, alpha: 0.5, overshoot: 2 });
    inkLine(g, px1, y0r, px1, y1r, r, { width: 1.2, alpha: 0.5, overshoot: 2 });
    inkLine(g, px1, y1r, px0, y1l, r, { width: 1.2, alpha: 0.5, overshoot: 2 });
    inkLine(g, px0, y1l, px0, y0l, r, { width: 1.2, alpha: 0.5, overshoot: 2 });
  }
  g.fillStyle = "#f4d382";
  g.beginPath();
  g.arc(doorOuterX - 16, h * 0.5, 5.5, 0, Math.PI * 2);
  g.fill();
  inkLine(g, 0, h * 0.84, dx0, dy1, r, { width: 1.6, alpha: 0.58 });
  inkLine(g, dx1, dy1, w, h * 0.84, r, { width: 1.6, alpha: 0.58 });
  for (let i = 0; i < 6; i++) {
    const fx2 = dx0 - w * 0.1 + i * (w * 0.12);
    inkLine(g, dx0 + (dx1 - dx0) * (i / 5), dy1, fx2, h, r, { width: 1, alpha: 0.28, overshoot: 0 });
  }
  for (const fy2 of [0.8, 0.87, 0.95]) inkLine(g, 0, h * fy2, w, h * fy2, r, { width: 0.9, alpha: 0.24, overshoot: 0 });
  inkLine(g, dx0 + 20, h * 0.68, dx1, h * 0.68, r, { width: 1.1, alpha: 0.36 });
  inkLine(g, dx0 + 20, h * 0.62, dx1, h * 0.62, r, { width: 1, alpha: 0.32 });

  splatter(g, w * 0.47, h * 0.54, w * 0.14, h * 0.18, 56, "#fff5d2", r, 1, 3.6, 0.6);
  splatter(g, w * 0.52, h * 0.38, w * 0.14, h * 0.14, 24, "#dc9846", r, 1.5, 4.2, 0.26);

  finishPaperGrain(g, w, h, r, 0.075);
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. LANTERN — Clearing Evening Sky & Glowing Brass Lantern (Ideal for ken-up)
   ═══════════════════════════════════════════════════════════════════════════ */
function paintLantern(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(202);
  paintPaper(g, w, h, "#f1e6d2", r);

  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#152647");
  sky.addColorStop(0.3, "#2e4d78");
  sky.addColorStop(0.56, "#8897b3");
  sky.addColorStop(0.75, "#ecc088");
  sky.addColorStop(1, "#374460");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // Silky feathered wet-on-wet clearing sky blooms
  washBlob(g, w * 0.54, h * 0.58, w * 0.48, h * 0.25, "#fad5a8", r, { layers: 14, alpha: 0.1, soft: true });
  washBlob(g, w * 0.48, h * 0.46, w * 0.38, h * 0.2, "#dfa282", r, { layers: 12, alpha: 0.08, soft: true });
  washBlob(g, w * 0.62, h * 0.24, w * 0.4, h * 0.18, "#5582b5", r, { layers: 12, alpha: 0.085, soft: true });

  // Softly feathered parting storm clouds with warm rose-gold undersides
  for (const [cx, cy, rx, ry, col] of [
    [0.18, 0.25, 0.28, 0.12, "#1e3052"],
    [0.82, 0.22, 0.29, 0.12, "#223458"],
    [0.23, 0.44, 0.25, 0.1, "#394b6e"],
    [0.79, 0.42, 0.26, 0.1, "#405173"],
    [0.52, 0.13, 0.32, 0.1, "#162340"],
  ] as [number, number, number, number, string][]) {
    washBlob(g, w * cx, h * cy, w * rx, h * ry, col, r, { layers: 14, alpha: 0.1, soft: true });
    washBlob(g, w * cx, h * (cy + ry * 0.48), w * rx * 0.82, h * ry * 0.42, "#f5c282", r, { layers: 10, alpha: 0.09, soft: true });
  }

  // Rolling twilight hills & valley mist
  const hill1: Pt[] = [[0, h * 0.73], [w * 0.24, h * 0.68], [w * 0.54, h * 0.74], [w * 0.82, h * 0.67], [w, h * 0.72], [w, h], [0, h]];
  const hill2: Pt[] = [[0, h * 0.82], [w * 0.3, h * 0.78], [w * 0.65, h * 0.84], [w, h * 0.77], [w, h], [0, h]];
  washPoly(g, hill1, "#33465e", r, { layers: 14, alpha: 0.1 });
  washPoly(g, hill2, "#1c293d", r, { layers: 16, alpha: 0.11 });
  washBlob(g, w * 0.5, h * 0.76, w * 0.54, h * 0.08, "#f5dab2", r, { layers: 10, alpha: 0.085, soft: true });

  // Warm brass lantern halo radiating into the clearing sky
  const lx = w * 0.5;
  const ly = h * 0.45;
  glaze(g, lx, ly, 8, w * 0.34, [
    [0, "rgba(255,246,204,0.95)"],
    [0.15, "rgba(255,200,98,0.62)"],
    [0.44, "rgba(235,144,58,0.24)"],
    [1, "rgba(235,144,58,0)"],
  ], "screen");
  washBlob(g, lx, ly, w * 0.16, h * 0.22, "#ffbe58", r, { layers: 10, alpha: 0.075, composite: "screen", soft: true });

  // Timber porch post & wrought-iron scroll bracket
  const postX = w * 0.32;
  const post: Pt[] = [[postX - 18, h * 0.04], [postX + 22, h * 0.04], [postX + 26, h], [postX - 24, h]];
  washPoly(g, post, "#382419", r, { layers: 14, alpha: 0.12, rim: true });
  washPoly(g, [[postX + 12, h * 0.08], [postX + 24, h * 0.08], [postX + 24, h], [postX + 14, h]], "#cf9046", r, { layers: 8, alpha: 0.085 });
  inkLine(g, postX + 18, h * 0.17, lx + 14, h * 0.17, r, { color: "#19151a", width: 4.5, alpha: 0.85, overshoot: 2 });
  inkLine(g, postX + 18, h * 0.3, lx - 48, h * 0.17, r, { color: "#19151a", width: 3.2, alpha: 0.8, overshoot: 2 });
  g.save();
  g.strokeStyle = "#19151a";
  g.lineWidth = 2.6;
  g.globalAlpha = 0.8;
  g.beginPath();
  g.moveTo(postX + 20, h * 0.23);
  g.bezierCurveTo(postX + 76, h * 0.27, postX + 96, h * 0.19, postX + 68, h * 0.19);
  g.stroke();
  g.restore();
  inkLine(g, lx, h * 0.17, lx, ly - h * 0.125, r, { color: "#19151a", width: 2.6, alpha: 0.85, overshoot: 0 });

  // Brass lantern body
  const lw = Math.min(w * 0.095, 118);
  const lh = h * 0.21;
  const glass: Pt[] = [[lx - lw * 0.44, ly - lh * 0.36], [lx + lw * 0.44, ly - lh * 0.36], [lx + lw * 0.34, ly + lh * 0.42], [lx - lw * 0.34, ly + lh * 0.42]];
  washPoly(g, glass, "#ffd97d", r, { layers: 14, alpha: 0.15 });
  washBlob(g, lx, ly + 4, lw * 0.38, lh * 0.36, "#fffae0", r, { layers: 10, alpha: 0.18, soft: true });
  const cap: Pt[] = [[lx, ly - lh * 0.66], [lx + lw * 0.56, ly - lh * 0.36], [lx - lw * 0.56, ly - lh * 0.36]];
  const base: Pt[] = [[lx - lw * 0.44, ly + lh * 0.42], [lx + lw * 0.44, ly + lh * 0.42], [lx + lw * 0.3, ly + lh * 0.55], [lx - lw * 0.3, ly + lh * 0.55]];
  washPoly(g, cap, "#4c351e", r, { layers: 14, alpha: 0.14, rim: true });
  washPoly(g, base, "#4c351e", r, { layers: 12, alpha: 0.14, rim: true });
  washPoly(g, [[lx - 7, ly + 8], [lx + 7, ly + 8], [lx + 8, ly + lh * 0.4], [lx - 8, ly + lh * 0.4]], "#f6e9ce", r, { layers: 8, alpha: 0.17 });
  g.fillStyle = "#fffbe4";
  g.beginPath();
  g.ellipse(lx, ly - 5, 5.5, 13, 0, 0, Math.PI * 2);
  g.fill();

  const ink = { color: "#1c1512", width: 2.2, alpha: 0.85, overshoot: 3 };
  inkLine(g, lx, ly - lh * 0.66, lx + lw * 0.56, ly - lh * 0.36, r, ink);
  inkLine(g, lx, ly - lh * 0.66, lx - lw * 0.56, ly - lh * 0.36, r, ink);
  inkLine(g, lx - lw * 0.56, ly - lh * 0.36, lx + lw * 0.56, ly - lh * 0.36, r, ink);
  inkLine(g, lx - lw * 0.44, ly - lh * 0.36, lx - lw * 0.34, ly + lh * 0.42, r, ink);
  inkLine(g, lx + lw * 0.44, ly - lh * 0.36, lx + lw * 0.34, ly + lh * 0.42, r, ink);
  inkLine(g, lx - lw * 0.14, ly - lh * 0.36, lx - lw * 0.11, ly + lh * 0.42, r, { ...ink, width: 1.4, alpha: 0.65 });
  inkLine(g, lx + lw * 0.14, ly - lh * 0.36, lx + lw * 0.11, ly + lh * 0.42, r, { ...ink, width: 1.4, alpha: 0.65 });
  inkLine(g, lx - lw * 0.44, ly + lh * 0.42, lx + lw * 0.44, ly + lh * 0.42, r, ink);
  inkLine(g, lx - lw * 0.3, ly + lh * 0.55, lx + lw * 0.3, ly + lh * 0.55, r, ink);
  inkLine(g, postX - 18, h * 0.04, postX - 24, h, r, { color: "#1c1410", width: 2, alpha: 0.7 });
  inkLine(g, postX + 22, h * 0.04, postX + 26, h, r, { color: "#1c1410", width: 2, alpha: 0.7 });

  splatter(g, w * 0.55, h * 0.15, w * 0.32, h * 0.09, 50, "#fff8e2", r, 0.8, 2.5, 0.78);
  splatter(g, lx, ly, lw * 1.4, lh * 0.9, 28, "#ffdc90", r, 1, 3.2, 0.42);

  finishPaperGrain(g, w, h, r, 0.072);
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. COFFEE — Quiet Morning Windowsill, Steaming Mug & Reading Glasses
   ═══════════════════════════════════════════════════════════════════════════ */
function paintCoffee(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(303);
  paintPaper(g, w, h, "#f6eddc", r);

  // Soft misty morning sky & sunlit watercolor garden outside
  washBlob(g, w * 0.5, h * 0.26, w * 0.52, h * 0.3, "#c5dced", r, { layers: 12, alpha: 0.1, soft: true });
  washBlob(g, w * 0.46, h * 0.34, w * 0.38, h * 0.24, "#fae0a4", r, { layers: 12, alpha: 0.11, soft: true });
  for (const [cx, cy, rx, ry, col] of [
    [0.24, 0.44, 0.19, 0.23, "#6a8e6c"],
    [0.39, 0.39, 0.17, 0.2, "#8ca674"],
    [0.64, 0.42, 0.2, 0.23, "#597d66"],
    [0.78, 0.45, 0.18, 0.21, "#819b6f"],
    [0.52, 0.53, 0.21, 0.16, "#c0a16e"],
  ] as [number, number, number, number, string][]) {
    washBlob(g, w * cx, h * cy, w * rx, h * ry, col, r, { layers: 12, alpha: 0.095, soft: true });
    washBlob(g, w * cx, h * cy, w * rx * 0.72, h * ry * 0.72, col, r, { layers: 8, alpha: 0.05, rim: true });
  }

  const winL = w * 0.2;
  const winR = w * 0.8;
  const sillY = h * 0.65;
  washPoly(g, [[0, 0], [winL, 0], [winL, sillY], [0, sillY]], "#454b60", r, { layers: 12, alpha: 0.085, composite: "multiply" });
  washPoly(g, [[winR, 0], [w, 0], [w, sillY], [winR, sillY]], "#454b60", r, { layers: 12, alpha: 0.085, composite: "multiply" });

  // Warm timber window frame
  const frameCol = "#755035";
  washPoly(g, [[winL - 16, 0], [winL + 14, 0], [winL + 14, sillY], [winL - 16, sillY]], frameCol, r, { layers: 12, alpha: 0.11 });
  washPoly(g, [[winR - 14, 0], [winR + 16, 0], [winR + 16, sillY], [winR - 14, sillY]], frameCol, r, { layers: 12, alpha: 0.11 });
  washPoly(g, [[w * 0.49, 0], [w * 0.51, 0], [w * 0.51, sillY], [w * 0.49, sillY]], frameCol, r, { layers: 10, alpha: 0.1 });
  washPoly(g, [[winL, h * 0.34], [winR, h * 0.34], [winR, h * 0.365], [winL, h * 0.365]], frameCol, r, { layers: 10, alpha: 0.1 });

  // Wide wooden windowsill with dry-brush grain
  const sill: Pt[] = [[0, sillY], [w, sillY], [w, h], [0, h]];
  washPoly(g, sill, "#a47449", r, { layers: 16, alpha: 0.1, rim: true });
  washPoly(g, [[0, h * 0.84], [w, h * 0.84], [w, h], [0, h]], "#4c3222", r, { layers: 12, alpha: 0.085, composite: "multiply" });
  dryBrush(g, 0, sillY + 6, w, h * 0.2, 40, "#593822", r, 0.16);

  // Diagonal morning sun shafts
  washPoly(g, [[w * 0.27, h * 0.1], [w * 0.56, h * 0.05], [w * 0.72, h * 0.94], [w * 0.31, h * 0.94]], "#ffeeba", r, {
    layers: 12,
    alpha: 0.07,
    composite: "screen",
  });
  glaze(g, w * 0.45, h * 0.38, 10, w * 0.45, [
    [0, "rgba(255,246,210,0.48)"],
    [0.5, "rgba(250,208,134,0.18)"],
    [1, "rgba(250,208,134,0)"],
  ], "screen");

  // Ceramic coffee mug (centered-left)
  const mx = w * 0.45;
  const my = h * 0.67;
  const mw = Math.min(w * 0.09, 108);
  const mh = h * 0.15;
  washBlob(g, mx + mw * 0.65, my + mh * 0.52, mw * 0.78, mh * 0.24, "#3a2926", r, { layers: 10, alpha: 0.085, composite: "multiply", soft: true });
  const mug: Pt[] = [[mx - mw * 0.5, my - mh * 0.42], [mx + mw * 0.5, my - mh * 0.42], [mx + mw * 0.41, my + mh * 0.52], [mx - mw * 0.41, my + mh * 0.52]];
  washPoly(g, mug, "#eadec9", r, { layers: 14, alpha: 0.13, rim: true });
  washPoly(g, [[mx - mw * 0.48, my - mh * 0.02], [mx + mw * 0.48, my - mh * 0.02], [mx + mw * 0.41, my + mh * 0.52], [mx - mw * 0.41, my + mh * 0.52]], "#3b5678", r, {
    layers: 14,
    alpha: 0.105,
    rim: true,
  });
  washBlob(g, mx - mw * 0.24, my + mh * 0.04, mw * 0.16, mh * 0.34, "#fff9ea", r, { layers: 8, alpha: 0.11, soft: true });
  washBlob(g, mx, my - mh * 0.41, mw * 0.44, mh * 0.13, "#362014", r, { layers: 12, alpha: 0.14 });

  // Soft rising translucent steam wisps (multi-pass feathered strokes — fast!)
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const sx = mx + (i - 1) * 18;
    for (const [lw2, al] of [[15, 0.07], [9, 0.11], [4, 0.16]]) {
      g.strokeStyle = `rgba(255,250,238,${al})`;
      g.lineWidth = lw2;
      g.beginPath();
      g.moveTo(sx, my - mh * 0.55);
      g.bezierCurveTo(sx - 18, my - mh * 1.05, sx + 22, my - mh * 1.45, sx - 6, my - mh * 2.05);
      g.stroke();
    }
  }
  g.restore();

  // Folded reading glasses beside the mug
  const gx = w * 0.585;
  const gy = h * 0.725;
  washBlob(g, gx + 12, gy + 14, 58, 16, "#3b2a24", r, { layers: 8, alpha: 0.08, composite: "multiply", soft: true });
  washBlob(g, gx - 24, gy, 21, 13, "#bdd8ea", r, { layers: 6, alpha: 0.12, soft: true });
  washBlob(g, gx + 24, gy + 4, 21, 13, "#bdd8ea", r, { layers: 6, alpha: 0.12, soft: true });

  // Sepia-ink architectural sketch lines
  inkLine(g, 0, sillY, w, sillY, r, { width: 2.2, alpha: 0.68 });
  inkLine(g, 0, h * 0.84, w, h * 0.84, r, { width: 1.4, alpha: 0.45 });
  inkRect(g, winL, -4, winR - winL, sillY + 4, r, { width: 2, alpha: 0.6 });
  inkLine(g, w * 0.5, 0, w * 0.5, sillY, r, { width: 1.8, alpha: 0.55 });
  inkLine(g, winL, h * 0.35, winR, h * 0.35, r, { width: 1.8, alpha: 0.55 });
  inkLine(g, mx - mw * 0.5, my - mh * 0.42, mx - mw * 0.41, my + mh * 0.52, r, { width: 2, alpha: 0.78, overshoot: 1 });
  inkLine(g, mx + mw * 0.5, my - mh * 0.42, mx + mw * 0.41, my + mh * 0.52, r, { width: 2, alpha: 0.78, overshoot: 1 });
  g.save();
  g.strokeStyle = "#251a14";
  g.lineWidth = 2.2;
  g.globalAlpha = 0.76;
  g.beginPath();
  g.ellipse(mx, my - mh * 0.42, mw * 0.5, mh * 0.14, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(mx, my + mh * 0.52, mw * 0.41, mh * 0.11, 0, 0, Math.PI);
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.arc(mx + mw * 0.47, my + 2, mh * 0.25, -Math.PI * 0.48, Math.PI * 0.48);
  g.stroke();
  g.strokeStyle = "#3a2215";
  g.lineWidth = 2.8;
  g.beginPath();
  g.ellipse(gx - 24, gy, 22, 13, -0.1, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(gx + 24, gy + 4, 22, 13, 0.08, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(gx - 2, gy);
  g.quadraticCurveTo(gx + 2, gy - 5, gx + 4, gy + 2);
  g.stroke();
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(gx - 44, gy - 5);
  g.lineTo(gx - 8, gy - 26);
  g.moveTo(gx + 44, gy - 1);
  g.lineTo(gx + 10, gy - 24);
  g.stroke();
  g.restore();

  splatter(g, w * 0.5, h * 0.5, w * 0.25, h * 0.22, 34, "#fff3c8", r, 1, 3.5, 0.48);
  finishPaperGrain(g, w, h, r, 0.072);
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. DRAFTING — Warm Late-Evening Architect's Desk, Blueprints & Brass Lamp
   ═══════════════════════════════════════════════════════════════════════════ */
function paintDrafting(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(404);
  paintPaper(g, w, h, "#ede3cf", r);

  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#15233e");
  bg.addColorStop(0.5, "#233658");
  bg.addColorStop(1, "#2a1f1b");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  washBlob(g, w * 0.22, h * 0.24, w * 0.3, h * 0.26, "#2d4670", r, { layers: 10, alpha: 0.09, soft: true });
  washBlob(g, w * 0.8, h * 0.24, w * 0.3, h * 0.26, "#2c4168", r, { layers: 10, alpha: 0.09, soft: true });

  // Warm walnut architect's drafting table across lower half
  const deskY = h * 0.46;
  const desk: Pt[] = [[0, deskY + h * 0.04], [w * 0.14, deskY], [w * 0.86, deskY], [w, deskY + h * 0.04], [w, h], [0, h]];
  washPoly(g, desk, "#8c5c38", r, { layers: 16, alpha: 0.12, rim: true });
  washPoly(g, desk, "#4d2f1e", r, { layers: 10, alpha: 0.06, composite: "multiply" });
  dryBrush(g, 0, deskY + 8, w, h - deskY, 44, "#3b2314", r, 0.2);

  // Golden desk-lamp light pool
  const lampX = w * 0.59;
  const lampY = h * 0.25;
  glaze(g, w * 0.5, h * 0.62, 16, w * 0.44, [
    [0, "rgba(255,232,162,0.72)"],
    [0.42, "rgba(240,168,78,0.32)"],
    [1, "rgba(240,168,78,0)"],
  ], "screen");

  // Large unrolled Prussian-blue architectural blueprint right in the center
  const bp: Pt[] = [[w * 0.3, h * 0.53], [w * 0.68, h * 0.52], [w * 0.72, h * 0.88], [w * 0.27, h * 0.89]];
  washPoly(g, bp, "#174278", r, { layers: 16, alpha: 0.14, rim: true });
  washPoly(g, bp, "#2d75b5", r, { layers: 10, alpha: 0.09 });
  const roll: Pt[] = [[w * 0.275, h * 0.53], [w * 0.315, h * 0.53], [w * 0.29, h * 0.89], [w * 0.255, h * 0.89]];
  washPoly(g, roll, "#efe6d3", r, { layers: 12, alpha: 0.13 });
  const tube: Pt[] = [[w * 0.24, h * 0.47], [w * 0.42, h * 0.455], [w * 0.425, h * 0.495], [w * 0.245, h * 0.51]];
  washPoly(g, tube, "#e7dcc5", r, { layers: 12, alpha: 0.12 });
  inkLine(g, w * 0.24, h * 0.47, w * 0.42, h * 0.455, r, { color: "#4d3826", width: 1.4, alpha: 0.65 });

  // White-gouache architectural elevation & blueprint grid
  const drawBp = { color: "#d6f4ff", width: 1.4, alpha: 0.72, overshoot: 3, wobble: 0.6 };
  inkRect(g, w * 0.33, h * 0.56, w * 0.33, h * 0.27, r, { ...drawBp, alpha: 0.52 });
  for (let i = 1; i < 4; i++) inkLine(g, w * (0.33 + i * 0.082), h * 0.56, w * (0.33 + i * 0.082), h * 0.83, r, { ...drawBp, width: 0.8, alpha: 0.28, overshoot: 0 });
  inkLine(g, w * 0.37, h * 0.75, w * 0.62, h * 0.75, r, drawBp);
  inkRect(g, w * 0.4, h * 0.64, w * 0.11, h * 0.11, r, drawBp);
  inkRect(g, w * 0.51, h * 0.665, w * 0.085, h * 0.085, r, drawBp);
  inkLine(g, w * 0.39, h * 0.64, w * 0.52, h * 0.64, r, { ...drawBp, width: 2.2 });
  inkLine(g, w * 0.4, h * 0.6, w * 0.595, h * 0.6, r, { ...drawBp, color: "#f6d488", alpha: 0.82 });

  // Warm ochre builder's hard hat
  const hx = w * 0.37;
  const hy = h * 0.49;
  washBlob(g, hx, hy + 18, 48, 16, "#2c1b12", r, { layers: 8, alpha: 0.09, composite: "multiply", soft: true });
  g.save();
  g.beginPath();
  g.arc(hx, hy + 8, 38, Math.PI, 0);
  g.closePath();
  g.clip();
  washBlob(g, hx, hy + 4, 46, 38, "#ebb536", r, { layers: 14, alpha: 0.16 });
  washBlob(g, hx - 10, hy - 12, 24, 15, "#fff2b5", r, { layers: 8, alpha: 0.15, soft: true });
  g.restore();
  washPoly(g, [[hx - 46, hy + 6], [hx + 46, hy + 8], [hx + 44, hy + 15], [hx - 44, hy + 13]], "#cc951e", r, { layers: 10, alpha: 0.14 });
  g.save();
  g.strokeStyle = "#3a2510";
  g.lineWidth = 2;
  g.globalAlpha = 0.78;
  g.beginPath();
  g.arc(hx, hy + 8, 38, Math.PI, 0);
  g.stroke();
  g.beginPath();
  g.moveTo(hx - 46, hy + 9);
  g.lineTo(hx + 46, hy + 11);
  g.stroke();
  g.restore();

  // Wooden scale ruler & gleaming brass drafting compass
  const ruler: Pt[] = [[w * 0.45, h * 0.81], [w * 0.65, h * 0.77], [w * 0.655, h * 0.798], [w * 0.455, h * 0.838]];
  washPoly(g, ruler, "#e0ba78", r, { layers: 12, alpha: 0.14 });
  inkLine(g, w * 0.45, h * 0.81, w * 0.65, h * 0.77, r, { color: "#3d2614", width: 1.5, alpha: 0.78 });
  inkLine(g, w * 0.41, h * 0.71, w * 0.378, h * 0.81, r, { color: "#f6d482", width: 2.4, alpha: 0.9, overshoot: 0 });
  inkLine(g, w * 0.41, h * 0.71, w * 0.442, h * 0.805, r, { color: "#f6d482", width: 2.4, alpha: 0.9, overshoot: 0 });

  // Articulated brass & heritage-green architect's desk lamp
  const baseX = w * 0.69;
  const baseY = h * 0.5;
  washBlob(g, baseX, baseY, 36, 13, "#a8823c", r, { layers: 12, alpha: 0.15 });
  inkLine(g, baseX, baseY - 6, w * 0.71, h * 0.3, r, { color: "#d4ac5c", width: 3.8, alpha: 0.9, overshoot: 0 });
  inkLine(g, w * 0.71, h * 0.3, lampX + 18, lampY - 12, r, { color: "#d4ac5c", width: 3.4, alpha: 0.9, overshoot: 0 });
  const shade: Pt[] = [[lampX - 20, lampY - 24], [lampX + 28, lampY - 12], [lampX + 46, lampY + 20], [lampX - 44, lampY + 28]];
  washPoly(g, shade, "#3e6250", r, { layers: 14, alpha: 0.16, rim: true });
  washPoly(g, shade, "#c49a48", r, { layers: 6, alpha: 0.09 });
  washBlob(g, lampX, lampY + 24, 42, 18, "#fff8d4", r, { layers: 10, alpha: 0.22, soft: true });
  washPoly(g, [[lampX - 40, lampY + 26], [lampX + 40, lampY + 22], [w * 0.76, h * 0.9], [w * 0.27, h * 0.88]], "#ffda88", r, {
    layers: 12,
    alpha: 0.048,
    composite: "screen",
  });
  inkLine(g, lampX - 20, lampY - 24, lampX + 28, lampY - 12, r, { color: "#221810", width: 2, alpha: 0.82 });
  inkLine(g, lampX - 44, lampY + 28, lampX + 46, lampY + 20, r, { color: "#221810", width: 2, alpha: 0.82 });
  inkLine(g, w * 0.14, deskY, w * 0.86, deskY, r, { color: "#1d1410", width: 2, alpha: 0.65 });

  splatter(g, w * 0.5, h * 0.62, w * 0.24, h * 0.18, 48, "#ffe7a4", r, 1, 3.6, 0.48);
  finishPaperGrain(g, w, h, r, 0.075);
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. SUNSET — Luminous Watercolor Sky over the Modern L-Shaped Home
   ═══════════════════════════════════════════════════════════════════════════ */
function paintSunset(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(505);
  paintPaper(g, w, h, "#faedd6", r);

  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#101e3e");
  sky.addColorStop(0.24, "#2f3e6b");
  sky.addColorStop(0.46, "#915e78");
  sky.addColorStop(0.66, "#e68e66");
  sky.addColorStop(0.83, "#fad086");
  sky.addColorStop(1, "#26253c");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // Feathered wet-on-wet sunset washes
  washBlob(g, w * 0.5, h * 0.78, w * 0.58, h * 0.25, "#ffe5a8", r, { layers: 14, alpha: 0.11, soft: true });
  washBlob(g, w * 0.3, h * 0.62, w * 0.38, h * 0.16, "#f0906c", r, { layers: 12, alpha: 0.09, soft: true });
  washBlob(g, w * 0.72, h * 0.6, w * 0.38, h * 0.16, "#e8826e", r, { layers: 12, alpha: 0.09, soft: true });
  washBlob(g, w * 0.52, h * 0.44, w * 0.42, h * 0.14, "#a86480", r, { layers: 12, alpha: 0.085, soft: true });

  // Softly painted sunset cumulus clouds with illuminated amber undersides
  for (const [cx, cy, rx, ry] of [
    [0.18, 0.35, 0.24, 0.085],
    [0.54, 0.29, 0.28, 0.09],
    [0.83, 0.37, 0.24, 0.085],
    [0.35, 0.52, 0.26, 0.075],
    [0.68, 0.5, 0.26, 0.075],
  ] as [number, number, number, number][]) {
    washBlob(g, w * cx, h * cy, w * rx, h * ry, "#4a3e68", r, { layers: 12, alpha: 0.085, soft: true });
    washBlob(g, w * cx, h * (cy + ry * 0.42), w * rx * 0.88, h * ry * 0.46, "#ffc075", r, { layers: 10, alpha: 0.11, soft: true });
    washBlob(g, w * cx, h * (cy + ry * 0.54), w * rx * 0.58, h * ry * 0.28, "#fff2c2", r, { layers: 8, alpha: 0.095, soft: true });
  }

  glaze(g, w * 0.5, h * 0.81, 14, w * 0.46, [
    [0, "rgba(255,250,220,0.9)"],
    [0.28, "rgba(255,200,110,0.48)"],
    [0.65, "rgba(238,130,84,0.18)"],
    [1, "rgba(238,130,84,0)"],
  ], "screen");

  // Distant twilight hills
  const horizonY = h * 0.84;
  const hill: Pt[] = [[0, horizonY + 12], [w * 0.25, horizonY - 4], [w * 0.5, horizonY + 2], [w * 0.78, horizonY - 6], [w, horizonY + 10], [w, h], [0, h]];
  washPoly(g, hill, "#182036", r, { layers: 16, alpha: 0.12 });

  // Crisp architectural silhouette of the contemporary flat-roofed residence (centered!)
  const hx0 = w * 0.415;
  const hw = w * 0.17;
  const hh = h * 0.068;
  const hy0 = horizonY - hh + 4;
  g.save();
  g.fillStyle = "#141b2e";
  g.fillRect(hx0, hy0, hw, hh);
  g.fillStyle = "#0e1526";
  g.fillRect(hx0 - 14, hy0 - 6, hw + 28, 8);
  g.fillRect(hx0 + hw, hy0 + 4, w * 0.045, 5);
  g.fillRect(hx0 + hw + w * 0.041, hy0 + 4, 4, hh - 4);
  for (const [wx, ww] of [[0.014, 0.042], [0.068, 0.022], [0.102, 0.052]]) {
    const x = hx0 + w * wx;
    const width = w * ww;
    const wy = hy0 + 9;
    const wh = hh - 13;
    const wg = g.createLinearGradient(0, wy, 0, wy + wh);
    wg.addColorStop(0, "#ffe8a6");
    wg.addColorStop(1, "#f5ae52");
    g.fillStyle = wg;
    g.fillRect(x, wy, width, wh);
    glaze(g, x + width / 2, wy + wh / 2, 2, 42, [
      [0, "rgba(255,218,125,0.48)"],
      [1, "rgba(255,180,80,0)"],
    ], "screen");
  }
  g.restore();

  // Watercolor garden trees flanking the residence
  for (const [tx, tr] of [[0.365, 28], [0.392, 20], [0.642, 23], [0.672, 30]]) {
    washBlob(g, w * tx, horizonY - tr * 0.65, tr * 0.9, tr * 1.15, "#172136", r, { layers: 12, alpha: 0.13 });
  }
  inkLine(g, hx0 - 14, hy0 - 5, hx0 + hw + 14, hy0 - 5, r, { color: "#0b1020", width: 2, alpha: 0.85, overshoot: 3 });

  // Delicate gouache starlight & warm watercolor bokeh orbs
  splatter(g, w * 0.5, h * 0.2, w * 0.36, h * 0.14, 58, "#fff8e6", r, 0.8, 2.4, 0.72);
  for (let i = 0; i < 18; i++) {
    const bx = w * (0.12 + r() * 0.76);
    const by = h * (0.34 + r() * 0.5);
    const br = 12 + r() * 26;
    washBlob(g, bx, by, br, br, i % 3 === 0 ? "#fff6d4" : "#ffd286", r, { layers: 6, alpha: 0.08, composite: "screen", soft: true });
  }

  finishPaperGrain(g, w, h, r, 0.068);
}

const PAINTERS: Record<PaintingId, (g: CanvasRenderingContext2D, w: number, h: number) => void> = {
  doorway: paintDoorway,
  lantern: paintLantern,
  coffee: paintCoffee,
  drafting: paintDrafting,
  sunset: paintSunset,
};

/** Generate (and cache) a watercolor painting data URL. */
export function getWatercolor(id: PaintingId): string {
  const small = typeof window !== "undefined" && Math.max(window.innerWidth, window.innerHeight) < 920;
  const key = `${id}:${small ? "m" : "d"}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = small ? 960 : 1280;
  c.height = small ? 540 : 720;
  const g = c.getContext("2d")!;
  PAINTERS[id](g, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.88);
  cache.set(key, url);
  return url;
}
