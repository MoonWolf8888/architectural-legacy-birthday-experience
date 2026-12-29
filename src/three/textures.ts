import * as THREE from "three";
import { COLUMNS, FURNITURE, GRID_X, GRID_Z, ROOMS, WALLS, roomSize, wallPieces } from "../plan";

/** Deterministic pseudo-random so the house looks identical every visit. */
export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Repeating texture whose tile covers `mx × my` metres (geometry UVs are in metres). */
function tiled(px: number, mx: number, my: number, draw: (g: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void, seed = 7) {
  const t = canvasTexture(px, px, (g, w, h) => draw(g, w, h, rng(seed)));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / mx, 1 / my);
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = r() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`;
    const s = 1 + r() * 2.5;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: [number, number, number], r: () => number) {
  const k = 0.86 + r() * 0.28;
  g.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < w / 2.2; i++) {
    g.strokeStyle = r() > 0.45 ? `rgba(40,20,8,${0.08 + r() * 0.2})` : `rgba(255,220,170,${r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 1.6;
    const gx = x + r() * w;
    g.beginPath();
    g.moveTo(gx, y);
    g.bezierCurveTo(gx + (r() - 0.5) * 8, y + h * 0.3, gx + (r() - 0.5) * 8, y + h * 0.7, gx + (r() - 0.5) * 5, y + h);
    g.stroke();
  }
}

export function createMaterials() {
  const stoneFloor = tiled(512, 1.8, 1.8, (g, w, h, r) => {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const k = 0.95 + r() * 0.09;
        g.fillStyle = `rgb(${202 * k},${191 * k},${173 * k})`;
        g.fillRect((i * w) / 2, (j * h) / 2, w / 2, h / 2);
      }
    for (let v = 0; v < 22; v++) {
      g.strokeStyle = `rgba(${r() > 0.5 ? "120,105,85" : "255,250,240"},${0.1 + r() * 0.2})`;
      g.lineWidth = 0.5 + r() * 1.5;
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 7; s++) g.lineTo((x += (r() - 0.3) * 40), (y += (r() - 0.5) * 34));
      g.stroke();
    }
    speckle(g, w, h, r, 5000, 0.09);
    g.fillStyle = "rgba(90,80,66,.5)";
    for (let i = 0; i <= 2; i++) {
      g.fillRect((i * w) / 2 - 1, 0, 2, h);
      g.fillRect(0, (i * h) / 2 - 1, w, 2);
    }
  });

  const planks = (base: [number, number, number], mx: number, my: number, n: number, gap: number, seed: number) =>
    tiled(512, mx, my, (g, w, h, r) => {
      const pw = w / n;
      for (let i = 0; i < n; i++) {
        grain(g, i * pw, 0, pw, h, base, r);
        g.fillStyle = "rgba(15,8,3,.75)";
        g.fillRect(i * pw, 0, gap, h);
      }
    }, seed);

  const oak = planks([168, 112, 68], 1.2, 2.4, 9, 3, 11);
  const walnut = planks([92, 58, 38], 1.2, 2.4, 6, 2, 23);
  const deck = planks([132, 92, 62], 1.1, 2.6, 8, 5, 31);

  const concrete = tiled(512, 2.4, 2.4, (g, w, h, r) => {
    g.fillStyle = "#a6a49e";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 20 + r() * 80;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() > 0.5 ? "255,255,255" : "40,40,45";
      gr.addColorStop(0, `rgba(${c},.07)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, r, 7000, 0.12);
    g.fillStyle = "rgba(40,40,40,.25)";
    g.fillRect(0, 0, w, 2);
    g.fillRect(0, 0, 2, h);
    g.beginPath();
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      g.moveTo(x * w + 4, y * h);
      g.arc(x * w, y * h, 4, 0, 7);
    }
    g.fill();
  });

  const ashlar = tiled(512, 1.6, 1.2, (g, w, h, r) => {
    g.fillStyle = "#4a433a";
    g.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 80;
      const off = x;
      while (x < w) {
        const bw = 60 + r() * 130;
        const end = x + bw > w + off ? w + off : x + bw;
        const k = 0.78 + r() * 0.34;
        const warm = r() * 14;
        g.fillStyle = `rgb(${(148 + warm) * k},${(133 + warm * 0.5) * k},${112 * k})`;
        g.fillRect(x + 2, j * rh + 2, end - x - 3, rh - 3);
        if (end > w) g.fillRect(x + 2 - w, j * rh + 2, end - x - 3, rh - 3);
        g.fillStyle = "rgba(255,240,215,.14)";
        g.fillRect(x + 2, j * rh + 2, end - x - 3, 2);
        x = end;
        if (x >= w + off) break;
      }
    }
    speckle(g, w, h, r, 8000, 0.16);
  });

  const noiseTex = (color: string, n: number, a: number, m: number) =>
    tiled(256, m, m, (g, w, h, r) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, r, n, a);
    });

  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const glow = (color: number, intensity: number) => std({ color: 0x1a140c, emissive: color, emissiveIntensity: intensity });

  return {
    stoneFloor: std({ map: stoneFloor, roughness: 0.32, metalness: 0.05 }),
    oak: std({ map: oak, roughness: 0.6 }),
    walnut: std({ map: walnut, roughness: 0.45 }),
    deck: std({ map: deck, roughness: 0.75 }),
    concrete: std({ map: concrete, roughness: 0.85 }),
    concreteDark: std({ map: concrete, color: 0x77787c, roughness: 0.9 }),
    stone: std({ map: ashlar, roughness: 0.9 }),
    plaster: std({ map: noiseTex("#e6ded0", 2500, 0.06, 1.5), roughness: 0.95 }),
    ceiling: std({ color: 0xe9e2d6, roughness: 1, emissive: 0x3a2c1c, emissiveIntensity: 0.25 }),
    lawn: std({ map: noiseTex("#31503a", 6000, 0.22, 2.5), roughness: 1 }),
    soil: std({ color: 0x1d150f, roughness: 1 }),
    fabric: std({ map: noiseTex("#b9ac98", 9000, 0.14, 0.6), roughness: 1 }),
    fabricDark: std({ map: noiseTex("#3d4a5e", 9000, 0.14, 0.6), roughness: 1 }),
    rug: std({ map: noiseTex("#77695a", 12000, 0.2, 0.9), roughness: 1 }),
    leather: std({ color: 0x6b3b22, roughness: 0.5 }),
    linen: std({ color: 0xece4d4, roughness: 0.9 }),
    brass: std({ color: 0xc9a45c, metalness: 0.9, roughness: 0.28, emissive: 0x3a2a0c, emissiveIntensity: 0.35 }),
    metal: std({ color: 0x23252a, metalness: 0.7, roughness: 0.4 }),
    steel: std({ color: 0x9aa0a8, metalness: 0.85, roughness: 0.3 }),
    ceramic: std({ color: 0xf2eee6, roughness: 0.2 }),
    leaf: std({ color: 0x2f5233, roughness: 0.9, flatShading: true }),
    leaf2: std({ color: 0x45683a, roughness: 0.9, flatShading: true }),
    trunk: std({ color: 0x4a3526, roughness: 1 }),
    glass: std({ color: 0x9fc4d8, metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    cove: glow(0xffb866, 2.2),
    downlight: glow(0xffd9a0, 3),
    bulb: glow(0xffc36b, 3.5),
    doorGlow: glow(0xffa53d, 2.4),
    hardhat: std({ color: 0xe8b423, roughness: 0.4 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

export const SERIF = `"Cormorant Garamond", "Playfair Display", Georgia, serif`;
export const SANS = `"Jost", "Century Gothic", system-ui, sans-serif`;
export const MONO = `"IBM Plex Mono", ui-monospace, Menlo, monospace`;

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > max && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Framed architectural quote / sign. */
export function signTexture(opts: { w: number; h: number; kicker?: string; text: string; size: number; bg?: string; fg?: string; italic?: boolean }) {
  return canvasTexture(opts.w, opts.h, (g, w, h) => {
    g.fillStyle = opts.bg ?? "#f3ecdd";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(150,118,62,.75)";
    g.lineWidth = 2;
    g.strokeRect(14, 14, w - 28, h - 28);
    for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
      g.beginPath();
      g.moveTo(x - 10, y);
      g.lineTo(x + 10, y);
      g.moveTo(x, y - 10);
      g.lineTo(x, y + 10);
      g.stroke();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = opts.fg ?? "#1c2740";
    g.font = `${opts.italic === false ? "" : "italic "}600 ${opts.size}px ${SERIF}`;
    const lines = wrap(g, opts.text, w - 80);
    const lh = opts.size * 1.22;
    const top = h / 2 - ((lines.length - 1) * lh) / 2 + (opts.kicker ? 12 : 0);
    lines.forEach((l, i) => g.fillText(l, w / 2, top + i * lh));
    if (opts.kicker) {
      g.font = `500 ${Math.max(14, opts.size * 0.45)}px ${MONO}`;
      g.fillStyle = "#96763e";
      g.fillText(opts.kicker, w / 2, 40);
    }
  });
}

/** The 2D ground-floor blueprint laid on the site during the reveal. */
export function blueprintTexture() {
  const PX = 80; // pixels per metre
  const M = 6; // margin in metres
  const W = 25;
  const Hm = 24;
  return canvasTexture(W * PX, Hm * PX, (g, w, h) => {
    const X = (x: number) => (x + M) * PX;
    const Z = (z: number) => (z + M) * PX;
    g.fillStyle = "#0a1c36";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i <= W * 2; i++) {
      g.fillStyle = i % 2 ? "rgba(90,200,235,.07)" : "rgba(90,200,235,.16)";
      g.fillRect((i * PX) / 2, 0, 1.5, h);
    }
    for (let i = 0; i <= Hm * 2; i++) {
      g.fillStyle = i % 2 ? "rgba(90,200,235,.07)" : "rgba(90,200,235,.16)";
      g.fillRect(0, (i * PX) / 2, w, 1.5);
    }
    // structural grid
    g.strokeStyle = "rgba(226,190,120,.7)";
    g.fillStyle = "#e2be78";
    g.lineWidth = 2;
    g.font = `600 30px ${MONO}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const bubble = (x: number, y: number, l: string) => {
      g.beginPath();
      g.arc(x, y, 28, 0, Math.PI * 2);
      g.stroke();
      g.fillText(l, x, y);
    };
    g.setLineDash([22, 8, 4, 8]);
    GRID_X.forEach((a) => {
      g.beginPath();
      g.moveTo(X(a.x), Z(-2.4));
      g.lineTo(X(a.x), Z(13.2));
      g.stroke();
    });
    GRID_Z.forEach((a) => {
      g.beginPath();
      g.moveTo(X(-2.4), Z(a.z));
      g.lineTo(X(14.2), Z(a.z));
      g.stroke();
    });
    g.setLineDash([]);
    GRID_X.forEach((a) => bubble(X(a.x), Z(-2.75), a.label));
    GRID_Z.forEach((a) => bubble(X(-2.75), Z(a.z), a.label));

    // walls
    g.fillStyle = "rgba(125,225,255,.35)";
    g.strokeStyle = "#a8ecff";
    g.lineWidth = 3;
    for (const wall of WALLS) {
      for (const p of wallPieces(wall)) {
        if (p.y0 > 0) continue;
        const [x0, x1, z0, z1] = wall.axis === "h" ? [p.from, p.to, wall.at - wall.t / 2, wall.at + wall.t / 2] : [wall.at - wall.t / 2, wall.at + wall.t / 2, p.from, p.to];
        g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
        g.strokeRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
      }
      g.lineWidth = 2;
      for (const op of wall.openings) {
        const pt = (a: number, off: number): [number, number] => (wall.axis === "h" ? [X(a), Z(wall.at + off)] : [X(wall.at + off), Z(a)]);
        if (op.kind === "window" || op.kind === "slider" || op.kind === "sidelight") {
          for (const off of [-0.07, 0, 0.07]) {
            g.beginPath();
            g.moveTo(...pt(op.from, off));
            g.lineTo(...pt(op.to, off));
            g.stroke();
          }
        }
        if (op.kind === "entry" || op.kind === "door" || op.kind === "final" || op.kind === "service") {
          const wdt = (op.to - op.from) * PX;
          g.beginPath();
          if (wall.axis === "h") {
            const [hx, hz] = pt(op.from, 0);
            g.moveTo(hx, hz);
            g.lineTo(hx, hz - wdt);
            g.arc(hx, hz, wdt, -Math.PI / 2, 0);
          } else {
            const [hx, hz] = pt(op.to, 0);
            g.moveTo(hx, hz);
            g.lineTo(hx - wdt, hz);
            g.arc(hx, hz, wdt, Math.PI, Math.PI * 1.5);
          }
          g.stroke();
        }
      }
      g.lineWidth = 3;
    }
    g.fillStyle = "#e2be78";
    COLUMNS.forEach(([x, z]) => g.fillRect(X(x - 0.15), Z(z - 0.15), 0.3 * PX, 0.3 * PX));
    g.strokeStyle = "rgba(168,236,255,.55)";
    g.lineWidth = 1.5;
    FURNITURE.forEach((f) => g.strokeRect(X(f.x0), Z(f.z0), (f.x1 - f.x0) * PX, (f.z1 - f.z0) * PX));

    // room labels
    ROOMS.filter((r) => r.id !== "powder" && r.id !== "store").forEach((r) => {
      const cx = X((r.x0 + r.x1) / 2);
      const cz = Z(r.id === "living" ? 1.45 : r.id === "dining" ? 4.2 : r.id === "foyer" ? 7.4 : r.id === "study" ? 9.55 : 7.0);
      g.fillStyle = "#ffffff";
      g.font = `600 ${r.id === "study" || r.id === "foyer" ? 24 : 32}px ${SANS}`;
      g.fillText(`${r.code}  ${r.name.toUpperCase()}`.replace("ENTRANCE ", "").replace("OUTDOOR ", ""), cx, cz);
      g.fillStyle = "#8fd8f0";
      g.font = `500 20px ${MONO}`;
      g.fillText(roomSize(r), cx, cz + 32);
    });

    // dimensions
    const dim = (x1: number, z1: number, x2: number, z2: number, label: string) => {
      g.strokeStyle = "#dff6ff";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(x1), Z(z1));
      g.lineTo(X(x2), Z(z2));
      for (const [x, z] of [[x1, z1], [x2, z2]]) {
        g.moveTo(X(x) - 10, Z(z) + 10);
        g.lineTo(X(x) + 10, Z(z) - 10);
      }
      g.stroke();
      g.save();
      g.translate((X(x1) + X(x2)) / 2, (Z(z1) + Z(z2)) / 2);
      if (x1 === x2) g.rotate(-Math.PI / 2);
      g.fillStyle = "#dff6ff";
      g.font = `500 26px ${MONO}`;
      g.fillText(label, 0, -20);
      g.restore();
    };
    dim(0, -1.3, 13, -1.3, "13 000");
    dim(-1.4, 0, -1.4, 12, "12 000");
    dim(0, 13.2, 6, 13.2, "6 000");
    dim(14.3, 0, 14.3, 5.2, "5 200");
    dim(6, 11.6, 13, 11.6, "7 000");

    // title block
    g.strokeStyle = "#a8ecff";
    g.lineWidth = 3;
    g.strokeRect(30, 30, w - 60, h - 60);
    g.strokeRect(X(7.4), Z(13.9), 11.2 * PX, 3.5 * PX);
    g.textAlign = "left";
    g.fillStyle = "#ffffff";
    g.font = `700 44px ${SANS}`;
    g.fillText("A LEGACY OF 54 YEARS", X(7.8), Z(14.6));
    g.font = `500 26px ${MONO}`;
    g.fillStyle = "#8fd8f0";
    g.fillText("RESIDENCE FOR PAPA · GROUND FLOOR PLAN", X(7.8), Z(15.45));
    g.fillText("GFA 108.4 m² · RC FRAME · FLAT ROOF", X(7.8), Z(16.05));
    g.fillStyle = "#e2be78";
    g.fillText("DWG A-101   SCALE 1:54   REV 54", X(7.8), Z(16.8));
  });
}
export const BLUEPRINT_EXTENT = { x0: -6, z0: -6, w: 25, d: 24 };
