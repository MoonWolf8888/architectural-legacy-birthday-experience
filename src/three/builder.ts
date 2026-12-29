import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CANOPY_POSTS, COLUMNS, FURNITURE, H, ROOF_T, ROOMS, WALLS, wallPieces, type Furniture, type Wall } from "../plan";
import { FAMILY_MESSAGE, FOYER_QUOTES, LIVING_MEMORIES, PLACE_CARDS, TIMELINE } from "../content";
import { canvasTexture, rng, signTexture, MONO, SANS, SERIF, type Materials } from "./textures";

export type Stage = "foundation" | "column" | "beam" | "wall" | "roof" | "opening" | "finish" | "furniture" | "landscape";

export interface Part {
  obj: THREE.Group;
  stage: Stage;
  order: number;
  drop?: boolean;
  y: number;
}

export type InteractKind = "quote" | "memory" | "feature" | "card" | "timeline" | "cake" | "finalDoor" | "service";
export interface Interact {
  kind: InteractKind;
  index: number;
  label: string;
}

export interface Collider {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  active?: () => boolean;
}

export interface SwingDoor {
  id: "entry" | "study";
  pivot: THREE.Group;
  cx: number;
  cz: number;
  angle: number;
  open: number;
  force: boolean;
}

export interface SliderPanel {
  obj: THREE.Group;
  x: number;
  dx: number;
}

export interface Flame {
  group: THREE.Group;
  lit: boolean;
}

export interface House {
  root: THREE.Group;
  parts: Part[];
  interactives: THREE.Object3D[];
  colliders: Collider[];
  doors: SwingDoor[];
  slider: { panels: SliderPanel[]; open: number };
  lights: { light: THREE.PointLight; base: number }[];
  glows: { mat: THREE.MeshStandardMaterial; base: number }[];
  washes: { mat: THREE.MeshBasicMaterial; base: number }[];
  markers: { obj: THREE.Mesh; y: number }[];
  flames: Flame[];
  numerals: THREE.Group;
  candleLight: THREE.PointLight;
  balloons: THREE.Group[];
  edges: THREE.LineSegments[];
  edgeMat: THREE.LineBasicMaterial;
  finalDoor: THREE.Group;
}

type P3 = [number, number, number];

/** Box with UVs in metres so textures keep a true architectural scale. */
function uvBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) uv.setXY(f * 4 + v, uv.getX(f * 4 + v) * dims[f][0], uv.getY(f * 4 + v) * dims[f][1]);
  return g;
}

function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, p: P3, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.castShadow = cast && !(mat as THREE.MeshStandardMaterial).transparent;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** y is the BOTTOM of the box. */
const box = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = true) =>
  mesh(parent, uvBox(w, h, d), mat, [x, y + h / 2, z], cast);

const soft = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.08) =>
  mesh(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), mat, [x, y + h / 2, z]);

const cyl = (parent: THREE.Object3D, r0: number, r1: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 20) =>
  mesh(parent, new THREE.CylinderGeometry(r0, r1, h, seg), mat, [x, y + h / 2, z]);

export function buildHouse(M: Materials): House {
  const root = new THREE.Group();
  const rand = rng(54);
  const house: House = {
    root,
    parts: [],
    interactives: [],
    colliders: [],
    doors: [],
    slider: { panels: [], open: 0 },
    lights: [],
    glows: [],
    washes: [],
    markers: [],
    flames: [],
    numerals: new THREE.Group(),
    candleLight: new THREE.PointLight(0xffa640, 0, 4, 2),
    balloons: [],
    edges: [],
    edgeMat: new THREE.LineBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0.9 }),
    finalDoor: new THREE.Group(),
  };
  for (const m of [M.cove, M.downlight, M.bulb, M.doorGlow]) house.glows.push({ mat: m, base: m.emissiveIntensity });

  const part = (stage: Stage, x = 0, y = 0, z = 0, order = rand(), drop = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    root.add(g);
    house.parts.push({ obj: g, stage, order, drop, y });
    return g;
  };

  const outline = (m: THREE.Mesh) => {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), house.edgeMat);
    m.add(lines);
    house.edges.push(lines);
  };

  const interact = (obj: THREE.Object3D, kind: InteractKind, index: number, label: string, marker?: P3) => {
    obj.userData.interact = { kind, index, label } satisfies Interact;
    house.interactives.push(obj);
    if (marker) {
      const holder = part("furniture", marker[0], 0, marker[2], 0.9);
      const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xf4d693 }));
      d.position.y = marker[1];
      d.userData.ignoreRay = true;
      holder.add(d);
      house.markers.push({ obj: d, y: marker[1] });
    }
  };

  const light = (x: number, y: number, z: number, color: number, intensity: number, distance: number) => {
    const l = new THREE.PointLight(color, 0, distance, 1.8);
    l.position.set(x, y, z);
    root.add(l);
    house.lights.push({ light: l, base: intensity });
    return l;
  };

  // elliptical falloff that reaches zero before every edge of the quad
  const washTex = canvasTexture(64, 128, (g) => {
    const img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        const dx = (x - 31.5) / 31;
        const dy = y < 24 ? (y - 24) / 23 : (y - 24) / 102;
        const a = Math.pow(Math.max(0, 1 - Math.hypot(dx, dy)), 1.5);
        img.data.set([255, 255, 255, a * 255], (y * 64 + x) * 4);
      }
    g.putImageData(img, 0, 0);
  });
  /** Soft cone of light on a wall (fake wall-washer — very cheap to render). */
  const wash = (x: number, y: number, z: number, rotY: number, w: number, h: number, down = true, op = 0.5) => {
    const mat = new THREE.MeshBasicMaterial({ map: washTex, color: 0xffa95a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = part("finish", x, 0, z, 0.8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.y = y;
    m.rotation.set(0, rotY, down ? 0 : Math.PI);
    m.userData.ignoreRay = true;
    g.add(m);
    house.washes.push({ mat, base: op });
  };

  const loader = new THREE.TextureLoader();
  const photo = (url: string, aspect: number) => {
    const t = loader.load(url, (tx) => {
      const img = tx.image as HTMLImageElement;
      const a = img.width / img.height;
      if (a > aspect) {
        tx.repeat.set(aspect / a, 1);
        tx.offset.set((1 - aspect / a) / 2, 0);
      } else {
        tx.repeat.set(1, a / aspect);
        tx.offset.set(0, (1 - a / aspect) / 2);
      }
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  /** Framed picture facing +z before rotation. */
  const frame = (tex: THREE.Texture, w: number, h: number, mat: THREE.Material, p: P3, rotY: number, order = rand()) => {
    const g = part("furniture", p[0], p[1] - h / 2, p[2], order);
    g.rotation.y = rotY;
    box(g, w + 0.09, h + 0.09, 0.04, mat, 0, -0.045, 0, false);
    const pm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 });
    mesh(g, new THREE.PlaneGeometry(w, h), pm, [0, h / 2, 0.022], false);
    return g;
  };

  /* ───────────────────────── FOUNDATION & FLOORS ───────────────────────── */
  const lShape = (pts: [number, number][], top: number, depth: number, mat: THREE.Material, stage: Stage, drop = false) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, depth, 0);
    const g = part(stage, 0, top - depth, 0, 0, drop);
    const m = mesh(g, geo, mat, [0, 0, 0]);
    outline(m);
    return m;
  };
  lShape([[-0.08, -0.08], [13.08, -0.08], [13.08, 5.2], [6, 5.2], [6, 12.08], [-0.08, 12.08]], -0.02, 0.16, M.concreteDark, "foundation");

  for (const r of ROOMS) {
    if (r.id === "patio") continue;
    const g = part("foundation", (r.x0 + r.x1) / 2, -0.04, (r.z0 + r.z1) / 2, 0.5);
    const extraX = r.id === "living" ? 0.15 : 0;
    box(g, r.x1 - r.x0 + extraX, 0.04, r.z1 - r.z0 + (r.id === "living" ? 0.15 : 0), M.stoneFloor, extraX / 2, 0, r.id === "living" ? 0.07 : 0, false);
  }
  // thresholds
  const thr = part("foundation", 0, -0.042, 0, 0.6);
  box(thr, 0.2, 0.04, 3.3, M.stoneFloor, 6.0, 0, 2.95, false);
  box(thr, 4.6, 0.04, 0.34, M.stoneFloor, 9.3, 0, 5.05, false);
  box(thr, 1.25, 0.04, 0.34, M.stoneFloor, 4.55, 0, 11.86, false);
  box(thr, 0.2, 0.04, 1.0, M.stoneFloor, 3.3, 0, 10.95, false);

  /* ───────────────────────── STRUCTURE ───────────────────────── */
  COLUMNS.forEach(([x, z], i) => {
    const g = part("column", x, 0, z, i / COLUMNS.length);
    const ix = x < 1 ? 0.005 : x > 12 ? -0.005 : 0;
    outline(box(g, 0.29, H, 0.29, M.concrete, ix, 0, z < 1 ? 0.005 : z > 11 ? -0.005 : 0));
  });
  const beams: [number, number, number, number][] = [
    [0, 13, 0.15, 0.15], [0, 13, 5.05, 5.05], [0, 6, 11.85, 11.85],
    [0.15, 0.15, 0, 12], [5.85, 5.85, 0, 12], [12.85, 12.85, 0, 5.2],
  ];
  beams.forEach(([x0, x1, z0, z1], i) => {
    const horiz = z0 === z1;
    const g = part("beam", (x0 + x1) / 2, H - 0.24, (z0 + z1) / 2, i / beams.length);
    outline(box(g, horiz ? x1 - x0 : 0.27, 0.238, horiz ? 0.27 : z1 - z0, M.concrete, 0, 0, 0, false));
  });

  /* ───────────────────────── WALLS ───────────────────────── */
  const wallGeo = (w: Wall, from: number, to: number, y0: number, y1: number, offset: number, thick: number, mat: THREE.Material, stage: Stage, order: number) => {
    const len = to - from;
    const mid = (from + to) / 2;
    const at = w.at + offset;
    const g = w.axis === "h" ? part(stage, mid, y0, at, order) : part(stage, at, y0, mid, order);
    return box(g, w.axis === "h" ? len : thick, y1 - y0, w.axis === "h" ? thick : len, mat, 0, 0, 0);
  };
  WALLS.forEach((w, wi) => {
    const ext = w.id === "garden";
    for (const p of wallPieces(w)) {
      const m = wallGeo(w, p.from, p.to, p.y0, p.y1, 0, w.t - 0.004, ext ? M.concrete : M.plaster, "wall", (wi + rand()) / (WALLS.length + 1));
      outline(m);
    }
  });

  /** Apply a finish (cladding) to one face of a wall, respecting its openings. */
  const clad = (id: string, side: 1 | -1, from: number, to: number, mat: THREE.Material, height = H, battens = false) => {
    const w = WALLS.find((x) => x.id === id)!;
    const off = side * (w.t / 2 + 0.012);
    for (const p of wallPieces(w)) {
      const a = Math.max(from, p.from);
      const b = Math.min(to, p.to);
      const y1 = Math.min(p.y1, height);
      if (b - a < 0.02 || y1 <= p.y0) continue;
      wallGeo(w, a, b, p.y0, y1, off, 0.026, mat, "finish", rand());
      if (battens)
        for (let s = a + 0.06; s < b - 0.02; s += 0.14) wallGeo(w, s - 0.025, s + 0.025, p.y0, y1, off + side * 0.025, 0.03, mat, "finish", rand()).castShadow = false;
    }
  };
  // exterior finishes
  clad("front", 1, 0, 3.55, M.stone, H + 0.0);
  clad("front", 1, 3.55, 6.0, M.oak, H, true);
  clad("west", -1, 4.6, 11.7, M.stone);
  clad("west", -1, 0.3, 4.6, M.concrete);
  clad("north", -1, 0, 6.0, M.stone);
  clad("north", -1, 6.0, 13, M.concrete);
  clad("east", 1, 0.3, 5.2, M.concrete);
  clad("patio-west", 1, 5.2, 11.7, M.oak);
  clad("dining-south", 1, 6.0, 12.7, M.concrete);
  clad("garden", -1, 5.2, 10.6, M.stone, 3.1);
  clad("garden", 1, 5.2, 10.6, M.concrete, 3.1);
  // interior feature walls
  clad("patio-west", -1, 6.35, 11.2, M.oak, H, true); // foyer timber wall
  clad("north", 1, 0.3, 1.45, M.oak, H, true); // living media wall
  clad("north", 1, 1.45, 4.35, M.stone);
  clad("north", 1, 4.35, 5.925, M.oak, H, true);
  clad("east", -1, 0.3, 4.9, M.stone); // dining feature
  clad("study-foyer", -1, 7.975, 10.4, M.walnut); // study
  clad("front", -1, 0.3, 0.75, M.walnut);
  clad("front", -1, 0.75, 3.225, M.walnut);
  clad("west", 1, 7.975, 11.7, M.walnut);

  /* ───────────────────────── ROOF ───────────────────────── */
  lShape([[-0.55, -0.35], [13.35, -0.35], [13.35, 5.36], [6.32, 5.36], [6.32, 12.65], [-0.55, 12.65]], H + ROOF_T, ROOF_T, M.concrete, "roof", true);
  const parapet = part("roof", 0, H + ROOF_T, 0, 0.6, true);
  const edge = (x0: number, z0: number, x1: number, z1: number) =>
    outline(box(parapet, Math.abs(x1 - x0) + 0.14, 0.26, Math.abs(z1 - z0) + 0.14, M.concrete, (x0 + x1) / 2, 0, (z0 + z1) / 2));
  edge(-0.48, -0.28, 13.28, -0.28);
  edge(13.28, -0.28, 13.28, 5.29);
  edge(6.25, 5.29, 13.28, 5.29);
  edge(6.25, 5.29, 6.25, 12.58);
  edge(-0.48, 12.58, 6.25, 12.58);
  edge(-0.48, -0.28, -0.48, 12.58);
  // concealed rainwater outlets (scuppers) at the rear
  box(parapet, 0.22, 0.08, 0.16, M.metal, 0.6, 0.02, -0.34);
  box(parapet, 0.22, 0.08, 0.16, M.metal, 12.4, 0.02, -0.34);
  // entrance canopy
  const porch = part("roof", 4.55, 2.66, 12.75, 0.9, true);
  outline(box(porch, 2.7, 0.16, 1.5, M.concrete, 0, 0, 0));
  box(porch, 2.5, 0.03, 1.3, M.oak, 0, -0.03, 0, false);
  cyl(porch, 0.07, 0.07, 0.02, M.downlight, 0, -0.05, 0.1);

  // ceilings, cove strips, downlights
  for (const r of ROOMS) {
    if (r.id === "patio") continue;
    const g = part("roof", (r.x0 + r.x1) / 2, H - 0.012, (r.z0 + r.z1) / 2, 0.2, true);
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    box(g, w, 0.01, d, M.ceiling, 0, 0, 0, false);
    if (r.id === "living" || r.id === "dining") {
      for (const s of [-1, 1]) {
        box(g, w - 0.5, 0.012, 0.035, M.cove, 0, -0.014, s * (d / 2 - 0.22), false);
        box(g, 0.035, 0.012, d - 0.5, M.cove, s * (w / 2 - 0.22), -0.014, 0, false);
      }
    } else if (r.id === "foyer") {
      box(g, 0.035, 0.012, d - 0.6, M.cove, w / 2 - 0.2, -0.014, 0, false);
      box(g, 0.035, 0.012, d - 0.6, M.cove, -w / 2 + 0.2, -0.014, 0, false);
    }
    const nx = Math.max(1, Math.round(w / 1.6));
    const nz = Math.max(1, Math.round(d / 1.5));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) cyl(g, 0.05, 0.05, 0.012, M.downlight, -w / 2 + ((i + 0.5) * w) / nx, -0.016, -d / 2 + ((j + 0.5) * d) / nz, 12);
  }

  /* ───────────────────────── GLAZING & DOORS ───────────────────────── */
  const glazing = (axis: "h" | "v", at: number, from: number, to: number, sill: number, head: number, mullion: number) => {
    const len = to - from;
    const g = part("opening", axis === "h" ? (from + to) / 2 : at, sill, axis === "h" ? at : (from + to) / 2);
    const h = head - sill;
    const bar = (a: number, y: number, w: number, hh: number, mat: THREE.Material, t = 0.07) =>
      box(g, axis === "h" ? w : t, hh, axis === "h" ? t : w, mat, axis === "h" ? a : 0, y, axis === "h" ? 0 : a, false);
    bar(0, 0, len, h, M.glass, 0.02);
    bar(0, 0, len, 0.05, M.metal);
    bar(0, h - 0.05, len, 0.05, M.metal);
    const n = Math.max(1, Math.round(len / mullion));
    for (let i = 0; i <= n; i++) bar(-len / 2 + (i * len) / n + (i === 0 ? 0.025 : i === n ? -0.025 : 0), 0, 0.05, h, M.metal);
  };
  for (const w of WALLS)
    for (const op of w.openings) if (op.kind === "window" || op.kind === "sidelight") glazing(w.axis, w.at, op.from, op.to, op.sill, op.head, 1.2);

  // Sliding glass doors: two fixed, two sliding
  const panelW = 4.6 / 4;
  for (let i = 0; i < 4; i++) {
    const x = 7.0 + panelW * (i + 0.5);
    const z = 5.05 + (i === 1 || i === 2 ? -0.05 : 0.04);
    const g = part("opening", x, 0, z, i / 4);
    box(g, panelW, 2.56, 0.015, M.glass, 0, 0.02, 0, false);
    for (const s of [-1, 1]) box(g, 0.05, 2.6, 0.045, M.metal, s * (panelW / 2 - 0.025), 0, 0, false);
    box(g, panelW, 0.06, 0.045, M.metal, 0, 0, 0, false);
    box(g, panelW, 0.06, 0.045, M.metal, 0, 2.54, 0, false);
    if (i === 1 || i === 2) box(g, 0.025, 0.35, 0.07, M.brass, (i === 1 ? 1 : -1) * (panelW / 2 - 0.1), 0.95, 0, false);
    house.slider.panels.push({ obj: g, x, dx: i === 1 ? -panelW + 0.03 : i === 2 ? panelW - 0.03 : 0 });
  }

  // Main entrance door (swings inward)
  const entry = part("opening", 3.97, 0, 11.82, 0.95);
  const entryPivot = new THREE.Group();
  entry.add(entryPivot);
  box(entryPivot, 1.16, 2.47, 0.07, M.walnut, 0.58, 0.01, 0);
  for (let i = 1; i < 5; i++) box(entryPivot, 0.012, 2.3, 0.082, M.metal, i * 0.23, 0.09, 0, false);
  box(entryPivot, 0.035, 0.9, 0.035, M.brass, 1.02, 0.7, 0.07);
  box(entryPivot, 0.035, 0.9, 0.035, M.brass, 1.02, 0.7, -0.07);
  house.doors.push({ id: "entry", pivot: entryPivot, cx: 4.55, cz: 11.85, angle: 1.65, open: 0, force: false });

  // Study door
  const sd = part("opening", 3.3, 0, 11.44, 0.7);
  const sdPivot = new THREE.Group();
  sd.add(sdPivot);
  box(sdPivot, 0.05, 2.37, 0.98, M.oak, 0, 0.01, -0.49);
  box(sdPivot, 0.14, 0.03, 0.03, M.brass, 0, 1.02, -0.86);
  house.doors.push({ id: "study", pivot: sdPivot, cx: 3.3, cz: 10.95, angle: 1.5, open: 0, force: false });
  // door frames
  const frameAround = (x: number, z0: number, z1: number, h: number) => {
    const g = part("opening", x, 0, (z0 + z1) / 2);
    box(g, 0.19, h, 0.04, M.oak, 0, 0, -(z1 - z0) / 2);
    box(g, 0.19, h, 0.04, M.oak, 0, 0, (z1 - z0) / 2);
    box(g, 0.19, 0.04, z1 - z0, M.oak, 0, h, 0);
  };
  frameAround(3.3, 10.45, 11.45, 2.4);
  frameAround(3.3, 5.45, 6.3, 2.3);
  frameAround(3.3, 6.8, 7.65, 2.3);
  frameAround(6.0, 1.3, 4.6, 2.6);
  [[5.875, "Powder room — a small, necessary service space."], [7.225, "Store — where the festival decorations live."]].forEach(([z, label], i) => {
    const g = part("opening", 3.3, 0, z as number);
    box(g, 0.05, 2.28, 0.83, M.oak, 0, 0.01, 0);
    box(g, 0.1, 0.03, 0.14, M.brass, 0, 1.02, 0.26);
    interact(g, "service", i, label as string);
  });

  /* ───────────────────────── FURNITURE ───────────────────────── */
  const centre = (f: Furniture) => ({ cx: (f.x0 + f.x1) / 2, cz: (f.z0 + f.z1) / 2, w: f.x1 - f.x0, d: f.z1 - f.z0 });
  const legs = (g: THREE.Group, w: number, d: number, h: number, mat: THREE.Material, t = 0.045, inset = 0.06) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, t, h, t, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset));
  };
  const plant = (g: THREE.Object3D, x: number, z: number, s: number) => {
    cyl(g, 0.17 * s, 0.13 * s, 0.38 * s, M.concreteDark, x, 0, z);
    for (let i = 0; i < 7; i++) {
      const m = mesh(g, new THREE.IcosahedronGeometry((0.11 + rand() * 0.08) * s, 0), i % 2 ? M.leaf : M.leaf2, [
        x + (rand() - 0.5) * 0.24 * s,
        (0.45 + rand() * 0.55) * s,
        z + (rand() - 0.5) * 0.24 * s,
      ]);
      m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    }
  };

  for (const f of FURNITURE) {
    const { cx, cz, w, d } = centre(f);
    const g = part(f.type === "planter" || ["caketable", "lounge", "loungetable", "loungechair"].includes(f.type) ? "landscape" : "furniture", cx, 0, cz);
    switch (f.type) {
      case "sofa":
        box(g, w, 0.12, d, M.walnut, 0, 0.06, 0);
        soft(g, w, 0.26, d, M.fabric, 0, 0.18, 0);
        soft(g, w, 0.45, 0.22, M.fabric, 0, 0.4, d / 2 - 0.11);
        soft(g, 0.2, 0.3, d, M.fabric, w / 2 - 0.1, 0.4, 0);
        for (let i = 0; i < 3; i++) soft(g, 0.78, 0.14, 0.64, M.linen, -w / 2 + 0.45 + i * 0.82, 0.43, -0.1);
        for (const [x, m] of [[-1, M.fabricDark], [0.95, M.leather]] as const) soft(g, 0.42, 0.34, 0.14, m, x, 0.55, 0.2, 0.07).rotation.x = -0.2;
        break;
      case "chaise":
        box(g, w, 0.12, d, M.walnut, 0, 0.06, 0);
        soft(g, w, 0.26, d, M.fabric, 0, 0.18, 0);
        soft(g, 0.2, 0.45, d, M.fabric, -w / 2 + 0.1, 0.4, 0);
        soft(g, 0.64, 0.14, d - 0.08, M.linen, 0.08, 0.43, 0);
        break;
      case "coffee":
        soft(g, w, 0.09, d, M.stone, 0, 0.32, 0, 0.02);
        box(g, w * 0.6, 0.32, d * 0.55, M.metal, 0, 0, 0);
        box(g, 0.3, 0.035, 0.22, M.fabricDark, -0.2, 0.41, 0);
        cyl(g, 0.09, 0.07, 0.07, M.brass, 0.25, 0.41, 0.05);
        break;
      case "media":
        box(g, w, 0.36, d, M.walnut, 0, 0.14, 0);
        box(g, w - 0.1, 0.02, 0.02, M.cove, 0, 0.11, d / 2 - 0.08, false);
        box(g, 0.34, 0.24, 0.1, M.ceramic, -1.2, 0.5, 0);
        cyl(g, 0.07, 0.11, 0.34, M.brass, 1.25, 0.5, 0);
        break;
      case "armchair":
        g.rotation.y = -0.7;
        soft(g, 0.72, 0.22, 0.66, M.leather, 0, 0.22, 0);
        soft(g, 0.72, 0.5, 0.18, M.leather, 0, 0.36, -0.28);
        for (const s of [-1, 1]) soft(g, 0.14, 0.24, 0.66, M.leather, s * 0.34, 0.38, 0);
        legs(g, 0.7, 0.64, 0.22, M.walnut);
        break;
      case "plant":
        plant(g, 0, 0, 1.1);
        break;
      case "floorlamp":
        cyl(g, 0.13, 0.13, 0.02, M.metal, 0, 0, 0);
        cyl(g, 0.012, 0.012, 1.55, M.brass, 0, 0, 0);
        cyl(g, 0.12, 0.2, 0.28, M.linen, 0, 1.45, 0);
        cyl(g, 0.1, 0.1, 0.02, M.downlight, 0, 1.45, 0);
        break;
      case "table": {
        soft(g, w, 0.07, d, M.oak, 0, 0.71, 0, 0.02);
        for (const s of [-1, 1]) box(g, 0.09, 0.71, d * 0.65, M.walnut, s * (w / 2 - 0.35), 0, 0);
        box(g, w - 0.8, 0.07, 0.07, M.walnut, 0, 0.3, 0);
        box(g, 1.5, 0.008, 0.26, M.linen, 0, 0.78, 0, false);
        for (const x of [-0.45, 0.4]) {
          cyl(g, 0.06, 0.09, 0.2, M.ceramic, x, 0.785, 0);
          for (let i = 0; i < 4; i++) mesh(g, new THREE.IcosahedronGeometry(0.055, 0), M.leaf2, [x + (rand() - 0.5) * 0.12, 1.04 + rand() * 0.07, (rand() - 0.5) * 0.1]);
        }
        const seats: [number, number][] = [[-0.8, -0.36], [0, -0.36], [0.8, -0.36], [-0.8, 0.36], [0, 0.36], [0.8, 0.36], [-1.04, 0], [1.04, 0]];
        for (const [x, z] of seats) {
          cyl(g, 0.13, 0.12, 0.014, M.ceramic, x, 0.78, z, 24);
          cyl(g, 0.033, 0.025, 0.11, M.glass, x + 0.17, 0.78, z * 0.6 + 0.03, 10);
        }
        break;
      }
      case "chairN":
      case "chairS":
      case "chairW":
      case "chairE":
        g.rotation.y = { chairN: 0, chairS: Math.PI, chairW: Math.PI / 2, chairE: -Math.PI / 2 }[f.type];
        soft(g, 0.46, 0.07, 0.44, M.fabric, 0, 0.43, 0, 0.025);
        legs(g, 0.46, 0.44, 0.43, M.walnut, 0.038, 0.035);
        box(g, 0.035, 0.45, 0.035, M.walnut, -0.19, 0.46, -0.2);
        box(g, 0.035, 0.45, 0.035, M.walnut, 0.19, 0.46, -0.2);
        soft(g, 0.44, 0.17, 0.045, M.walnut, 0, 0.76, -0.2, 0.015);
        break;
      case "sideboard":
        box(g, w, 0.68, d, M.walnut, 0, 0.12, 0);
        legs(g, w, d, 0.12, M.brass, 0.03);
        for (let i = 1; i < 4; i++) box(g, 0.01, 0.6, 0.01, M.metal, -w / 2 + (i * w) / 4, 0.16, d / 2, false);
        cyl(g, 0.13, 0.08, 0.3, M.ceramic, -0.5, 0.8, 0);
        cyl(g, 0.17, 0.1, 0.09, M.brass, 0.45, 0.8, 0);
        break;
      case "console":
        box(g, w, 0.06, d, M.walnut, 0, 0.76, 0);
        legs(g, w, d, 0.76, M.brass, 0.028, 0.04);
        box(g, w - 0.08, 0.02, d - 0.08, M.walnut, 0, 0.2, 0);
        cyl(g, 0.09, 0.11, 0.03, M.brass, 0, 0.82, -0.4);
        cyl(g, 0.012, 0.012, 0.26, M.brass, 0, 0.85, -0.4);
        cyl(g, 0.08, 0.13, 0.17, M.linen, 0, 1.08, -0.4);
        cyl(g, 0.14, 0.08, 0.07, M.ceramic, 0, 0.82, 0.3);
        break;
      case "bookshelf": {
        for (const x of [-w / 2 + 0.02, -w / 6, w / 6, w / 2 - 0.02]) box(g, 0.04, 2.7, d, M.walnut, x, 0, 0);
        const shelves = [0.08, 0.6, 1.1, 1.6, 2.1, 2.66];
        shelves.forEach((y) => box(g, w, 0.04, d, M.walnut, 0, y, 0));
        box(g, w, 2.7, 0.02, M.walnut, 0, 0, -d / 2 + 0.01);
        const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 190);
        const tmp = new THREE.Object3D();
        const col = new THREE.Color();
        const palette = [0x1f3352, 0x6e2b2b, 0x2f4a38, 0xb89a62, 0xd9cfbb, 0x3b3b45, 0x8a5a34];
        let n = 0;
        shelves.slice(0, 5).forEach((y, row) => {
          let x = -w / 2 + 0.08;
          while (x < w / 2 - 0.1 && n < 190) {
            const bw = 0.028 + rand() * 0.04;
            const gap = Math.abs(x + w / 6) < 0.06 || Math.abs(x - w / 6) < 0.06;
            if (!gap && !(row === 2 && x > -0.35 && x < 0.4) && rand() > 0.07) {
              const bh = 0.24 + rand() * 0.18;
              tmp.position.set(x, y + 0.04 + bh / 2, 0.01);
              tmp.scale.set(bw * 0.92, bh, d * 0.65);
              tmp.updateMatrix();
              books.setMatrixAt(n, tmp.matrix);
              books.setColorAt(n++, col.setHex(palette[Math.floor(rand() * palette.length)]));
            }
            x += bw + 0.003;
          }
        });
        books.count = n;
        g.add(books);
        // a model house, a globe and a trophy
        box(g, 0.24, 0.13, 0.18, M.ceramic, -0.15, 1.14, 0.02);
        box(g, 0.28, 0.025, 0.22, M.brass, -0.15, 1.27, 0.02);
        mesh(g, new THREE.SphereGeometry(0.11, 20, 14), M.fabricDark, [0.22, 1.29, 0.02]);
        cyl(g, 0.06, 0.08, 0.05, M.brass, 0.22, 1.14, 0.02);
        break;
      }
      case "desk":
        box(g, w, 0.06, d, M.walnut, 0, 0.72, 0);
        for (const s of [-1, 1]) box(g, 0.05, 0.72, d - 0.08, M.walnut, s * (w / 2 - 0.06), 0, 0);
        box(g, 0.48, 0.006, 0.34, M.fabricDark, -0.12, 0.78, 0.02, false);
        box(g, 0.42, 0.004, 0.28, M.linen, -0.12, 0.787, 0.02, false);
        cyl(g, 0.07, 0.08, 0.025, M.brass, 0.43, 0.78, -0.15);
        cyl(g, 0.01, 0.01, 0.3, M.brass, 0.43, 0.8, -0.15);
        soft(g, 0.27, 0.07, 0.12, M.brass, 0.36, 1.08, -0.15, 0.03);
        box(g, 0.2, 0.008, 0.07, M.downlight, 0.36, 1.072, -0.15, false);
        mesh(g, new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.hardhat, [-0.45, 0.785, -0.12]);
        cyl(g, 0.135, 0.135, 0.012, M.hardhat, -0.45, 0.78, -0.12);
        break;
      case "deskchair":
        soft(g, w, 0.09, d, M.leather, 0, 0.44, 0, 0.03);
        soft(g, w, 0.55, 0.09, M.leather, 0, 0.53, d / 2 - 0.05, 0.04);
        cyl(g, 0.03, 0.03, 0.4, M.metal, 0, 0.05, 0);
        cyl(g, 0.24, 0.26, 0.05, M.metal, 0, 0, 0);
        break;
      case "readingchair":
        g.rotation.y = -0.65;
        soft(g, 0.6, 0.22, 0.56, M.fabricDark, 0, 0.22, 0);
        soft(g, 0.6, 0.65, 0.16, M.fabricDark, 0, 0.36, -0.24);
        for (const s of [-1, 1]) soft(g, 0.11, 0.22, 0.56, M.fabricDark, s * 0.28, 0.4, 0);
        legs(g, 0.58, 0.54, 0.22, M.walnut);
        break;
      case "toilet":
        soft(g, 0.2, 0.75, d, M.ceramic, -w / 2 + 0.1, 0, 0, 0.04);
        soft(g, 0.4, 0.4, 0.36, M.ceramic, 0.08, 0, 0, 0.14);
        break;
      case "basin":
        box(g, w, 0.8, d, M.walnut, 0, 0, 0);
        soft(g, 0.45, 0.1, 0.32, M.ceramic, 0, 0.8, 0, 0.03);
        break;
      case "shelving":
        for (const y of [0.4, 0.95, 1.5, 2.05]) {
          box(g, w, 0.04, d, M.oak, 0, y, 0);
          for (let i = 0; i < 3; i++) box(g, 0.3, 0.26, 0.26, i % 2 ? M.linen : M.leather, 0, y + 0.04, -d / 2 + 0.22 + i * 0.34);
        }
        break;
      case "caketable":
        cyl(g, 0.3, 0.36, 0.05, M.brass, 0, 0, 0);
        box(g, 0.1, 0.72, 0.1, M.brass, 0, 0.02, 0);
        soft(g, w, 0.06, d, M.walnut, 0, 0.72, 0, 0.02);
        box(g, 0.62, 0.012, d + 0.04, M.linen, 0, 0.782, 0);
        for (const s of [-1, 1]) box(g, 0.62, 0.3, 0.012, M.linen, 0, 0.49, s * (d / 2 + 0.02));
        break;
      case "lounge":
        box(g, w, 0.18, d, M.oak, 0, 0.05, 0);
        soft(g, w - 0.04, 0.18, d - 0.04, M.linen, 0, 0.23, 0);
        soft(g, 0.2, 0.42, d, M.linen, -w / 2 + 0.1, 0.36, 0);
        for (const s of [-1, 1]) soft(g, w, 0.2, 0.18, M.linen, 0, 0.36, s * (d / 2 - 0.09));
        for (const z of [-0.45, 0.4]) soft(g, 0.14, 0.34, 0.44, M.fabricDark, -0.14, 0.42, z, 0.06);
        break;
      case "loungetable":
        box(g, w, 0.06, d, M.stone, 0, 0.32, 0);
        legs(g, w, d, 0.32, M.metal);
        cyl(g, 0.05, 0.06, 0.12, M.glass, 0, 0.38, 0);
        cyl(g, 0.02, 0.02, 0.05, M.bulb, 0, 0.38, 0, 8);
        break;
      case "loungechair":
        box(g, w, 0.1, d, M.oak, 0, 0.16, 0);
        legs(g, w, d, 0.16, M.oak);
        soft(g, w - 0.1, 0.14, d - 0.08, M.linen, 0, 0.26, 0);
        soft(g, w - 0.1, 0.4, 0.14, M.linen, 0, 0.38, d / 2 - 0.08);
        break;
      case "planter":
        box(g, w, 0.45, d, M.concreteDark, 0, -0.02, 0);
        for (let i = 0; i < w * 6; i++) {
          const m = mesh(g, new THREE.IcosahedronGeometry(0.13 + rand() * 0.1, 0), i % 2 ? M.leaf : M.leaf2, [-w / 2 + 0.15 + (i / (w * 6)) * (w - 0.2), 0.5 + rand() * 0.12, 0]);
          m.rotation.set(rand() * 3, rand() * 3, 0);
        }
        break;
    }
    house.colliders.push({ x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1 });
  }

  // rugs
  const rug = part("furniture", 0, 0, 0, 0.1);
  box(rug, 3.4, 0.012, 2.5, M.rug, 2.75, 0, 2.45, false);
  box(rug, 1.9, 0.012, 1.9, M.rug, 1.8, 0, 10.1, false);
  box(rug, 1.3, 0.012, 2.1, M.rug, 4.55, 0, 9.0, false);
  for (const x of [3.62, 5.46]) box(rug, 0.025, 0.006, 6.0, M.brass, x, 0.001, 8.45, false);

  // pendants
  const ring = part("furniture", 2.75, 0, 2.45, 0.9);
  mesh(ring, new THREE.TorusGeometry(0.55, 0.022, 8, 48), M.brass, [0, 2.45, 0]).rotation.x = Math.PI / 2;
  mesh(ring, new THREE.TorusGeometry(0.55, 0.012, 8, 48), M.cove, [0, 2.425, 0]).rotation.x = Math.PI / 2;
  cyl(ring, 0.004, 0.004, 0.55, M.metal, 0, 2.45, 0, 6);
  for (const x of [8.7, 9.4, 10.1]) {
    const p = part("furniture", x, 0, 2.6);
    cyl(p, 0.004, 0.004, 1.05, M.metal, 0, 1.95, 0, 6);
    cyl(p, 0.05, 0.17, 0.2, M.brass, 0, 1.78, 0);
    cyl(p, 0.12, 0.12, 0.012, M.bulb, 0, 1.775, 0);
  }

  /* ───────────────────────── PICTURES, QUOTES, MEMORIES ───────────────────────── */
  // 01 foyer: three quote frames on the timber wall
  [7.15, 8.75, 10.35].forEach((z, i) => {
    const tex = signTexture({ w: 768, h: 560, text: `“${FOYER_QUOTES[i]}”`, size: 52, kicker: `QUOTE 0${i + 1}` });
    const g = frame(tex, 0.96, 0.7, M.brass, [5.635, 1.62, z], -Math.PI / 2, i / 3);
    interact(g, "quote", i, `Read framed quote ${i + 1}`, [5.5, 2.17, z]);
    wash(5.652, 2.35, z, -Math.PI / 2, 1.3, 1.2, true, 0.28);
  });
  // round porcelain disc with a brass rim above the console
  const mirror = part("furniture", 3.4, 0, 9.05, 0.5);
  mesh(mirror, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 48), M.brass, [0, 1.62, 0], false).rotation.z = Math.PI / 2;
  mesh(mirror, new THREE.CylinderGeometry(0.335, 0.335, 0.034, 48), M.ceramic, [0.002, 1.62, 0], false).rotation.z = Math.PI / 2;

  // 02 living: photo gallery behind the sofa
  const spots: [number, number][] = [[2.85, 1.92], [1.85, 1.92], [0.85, 1.92], [2.35, 1.24], [1.35, 1.24]];
  LIVING_MEMORIES.slice(0, 5).forEach((mem, i) => {
    const [x, y] = spots[i];
    const g = frame(photo(mem.image, 0.76 / 0.52), 0.76, 0.52, M.brass, [x, y, 5.095], Math.PI, i / 5);
    interact(g, "memory", i, `View “${mem.title}”`);
  });
  const galleryMark = part("furniture", 0, 0, 0, 0.9);
  box(galleryMark, 2.8, 0.02, 0.06, M.cove, 1.85, 2.36, 5.07, false);
  // feature wall message
  const feature = canvasTexture(1024, 640, (g, w, h) => {
    g.fillStyle = "#121d36";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a45c";
    g.lineWidth = 3;
    g.strokeRect(26, 26, w - 52, h - 52);
    g.textAlign = "center";
    g.fillStyle = "#c9a45c";
    g.font = `500 28px ${MONO}`;
    g.fillText("FEATURE WALL · A FAMILY MESSAGE", w / 2, 110);
    g.fillStyle = "#f6efe0";
    g.font = `italic 600 74px ${SERIF}`;
    g.fillText("To the man who", w / 2, 270);
    g.fillText("built our home", w / 2, 355);
    g.font = `400 30px ${SANS}`;
    g.fillStyle = "#e2be78";
    g.fillText("—  select to read  —", w / 2, 500);
  });
  const fg = frame(feature, 1.6, 1.0, M.brass, [2.9, 1.68, 0.365], 0, 0.5);
  interact(fg, "feature", 0, `Read “${FAMILY_MESSAGE.title}”`, [2.9, 2.38, 0.45]);
  wash(2.9, 2.5, 0.345, 0, 2.6, 1.1, true, 0.3);

  // 03 dining: place cards
  const cardSpots: [number, number][] = [[8.6, 2.3], [9.4, 2.3], [10.2, 2.3], [8.6, 2.9], [9.4, 2.9], [10.2, 2.9]];
  PLACE_CARDS.slice(0, 6).forEach((c, i) => {
    const [x, z] = cardSpots[i];
    const tex = canvasTexture(320, 160, (g, w, h) => {
      g.fillStyle = "#fbf6ea";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#b48d47";
      g.lineWidth = 5;
      g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = "#1c2740";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `italic 600 60px ${SERIF}`;
      g.fillText(c.name, w / 2, h / 2, w - 36);
    });
    const g = part("furniture", x, 0.782, z, i / 6);
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xcac4b8, roughness: 0.9, envMapIntensity: 0.3 });
    for (const s of [-1, 1]) {
      const m = mesh(g, new THREE.PlaneGeometry(0.23, 0.115), mat, [0, 0.054, s * 0.027], false);
      m.rotation.order = "YXZ";
      m.rotation.set(-0.42, s > 0 ? 0 : Math.PI, 0);
    }
    const hit = mesh(g, new THREE.BoxGeometry(0.34, 0.22, 0.26), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.09, 0], false);
    hit.receiveShadow = false;
    interact(g, "card", i, `Read the card from ${c.name}`, [x, 1.05, z]);
  });

  // 04 study: timeline along a brass datum line
  const line = part("furniture", 0, 0, 0, 0.3);
  box(line, 0.012, 0.022, 3.1, M.brass, 0.34, 1.46, 9.95, false);
  TIMELINE.slice(0, 6).forEach((t, i) => {
    const z = 11.25 - i * 0.51;
    const up = i % 2 === 0;
    const y = up ? 1.8 : 1.12;
    const plate = canvasTexture(420, 340, (c, w, h) => {
      c.fillStyle = "#f3ecdd";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(150,118,62,.75)";
      c.lineWidth = 3;
      c.strokeRect(16, 16, w - 32, h - 32);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#96763e";
      c.font = `600 130px ${SERIF}`;
      c.fillText(String(i + 1), w / 2, 135);
      c.fillStyle = "#1c2740";
      c.font = `italic 600 44px ${SERIF}`;
      c.fillText(t.title, w / 2, 255, w - 60);
    });
    const g = frame(plate, 0.42, 0.34, M.brass, [0.355, y, z], Math.PI / 2, i / 6);
    interact(g, "timeline", i, `Timeline · ${t.era}`);
    const tag = canvasTexture(320, 72, (c, w, h) => {
      c.fillStyle = "#171b26";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#e2be78";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `600 30px ${SANS}`;
      c.fillText(`${i + 1} · ${t.era.toUpperCase()}`, w / 2, h / 2, w - 20);
    });
    const tg = part("furniture", 0.352, up ? 2.02 : 0.87, z);
    tg.rotation.y = Math.PI / 2;
    mesh(tg, new THREE.PlaneGeometry(0.44, 0.1), new THREE.MeshBasicMaterial({ map: tag }), [0, 0, 0], false);
    box(line, 0.01, 0.11, 0.01, M.brass, 0.342, up ? 1.48 : 1.36, z, false);
  });
  wash(0.345, 2.3, 9.95, Math.PI / 2, 3.2, 1.3, true, 0.3);

  /* ───────────────────────── PATIO ───────────────────────── */
  const deck = part("landscape", 9.35, -0.1, 7.9, 0.1);
  box(deck, 6.7, 0.08, 5.4, M.deck, 0, 0, 0, false);
  const canopy = part("roof", 9.6, 2.96, 6.55, 0.7, true);
  outline(box(canopy, 6.7, 0.1, 2.45, M.concrete, 0, 0.04, 0));
  for (let z = -1.1; z <= 1.11; z += 0.2) box(canopy, 6.7, 0.045, 0.11, M.oak, 0, -0.005, z, false);
  for (const x of [-2.4, -0.8, 0.8, 2.4]) cyl(canopy, 0.055, 0.055, 0.012, M.downlight, x, -0.016, 0.5, 12);
  CANOPY_POSTS.forEach(([x, z]) => {
    const g = part("column", x, 0, z, 0.9);
    outline(box(g, 0.14, 2.98, 0.14, M.metal, 0, 0, 0));
    house.colliders.push({ x0: x - 0.08, x1: x + 0.08, z0: z - 0.08, z1: z + 0.08 });
  });

  // festoon lights
  const festoon = part("landscape", 0, 0, 0, 0.9);
  for (const x of [6.25, 12.55]) cyl(festoon, 0.03, 0.04, 2.85, M.metal, x, 0, 10.45, 8);
  const strands: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(6.25, 2.85, 10.45), new THREE.Vector3(12.55, 2.85, 10.45)],
    [new THREE.Vector3(6.3, 2.9, 7.75), new THREE.Vector3(12.55, 2.85, 10.45)],
    [new THREE.Vector3(12.6, 2.9, 7.75), new THREE.Vector3(6.25, 2.85, 10.45)],
  ];
  const bulbGeo = new THREE.SphereGeometry(0.035, 8, 6);
  for (const [a, b] of strands) {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.55;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    mesh(festoon, new THREE.TubeGeometry(curve, 24, 0.006, 4), M.metal, [0, 0, 0], false);
    for (let i = 1; i < 18; i++) {
      const p = curve.getPoint(i / 18);
      mesh(festoon, bulbGeo, M.bulb, [p.x, p.y - 0.045, p.z], false);
    }
  }
  // bunting on the canopy fascia
  const bunting = part("landscape", 0, 0, 0, 0.95);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-0.11, 0, 0, 0.11, 0, 0, 0, -0.22, 0], 3));
  tri.computeVertexNormals();
  const flags = [0xc9a45c, 0x1f3357, 0xf1ead9].map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.18 }));
  for (let i = 0; i < 24; i++) {
    const x = 6.4 + i * 0.27;
    mesh(bunting, tri, flags[i % 3], [x, 2.94 - Math.abs(Math.sin((i / 8) * Math.PI)) * 0.14, 7.82], false);
  }
  // balloons
  const balloonMats = [0xd3ad62, 0x223a66, 0xf2ecdf].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.45, emissive: c, emissiveIntensity: 0.08 }));
  for (const [bx, bz] of [[6.55, 7.85], [12.3, 9.9]]) {
    const holder = part("landscape", bx, 0, bz, 1);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Group();
      const ox = (rand() - 0.5) * 0.55;
      const oz = (rand() - 0.5) * 0.4;
      const y = 1.6 + rand() * 0.75;
      mesh(b, new THREE.SphereGeometry(0.16, 20, 16), balloonMats[i % 3], [ox, y, oz]).scale.y = 1.2;
      const s = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(ox, y - 0.19, oz)]);
      b.add(new THREE.Line(s, new THREE.LineBasicMaterial({ color: 0xbfb39a, transparent: true, opacity: 0.6 })));
      holder.add(b);
      house.balloons.push(b);
    }
  }

  /* The cake */
  const cake = part("landscape", 9.6, 0.8, 8.65, 1);
  const frost = new THREE.MeshStandardMaterial({ color: 0xf6ecdc, roughness: 0.55, emissive: 0x2a1c10, emissiveIntensity: 0.4 });
  const choc = new THREE.MeshStandardMaterial({ color: 0x4b2a1c, roughness: 0.4 });
  cyl(cake, 0.34, 0.36, 0.02, M.brass, 0, 0, 0, 40);
  const tier = (r: number, h: number, y: number) => {
    cyl(cake, r, r, h, frost, 0, y, 0, 40);
    mesh(cake, new THREE.TorusGeometry(r, 0.014, 8, 48), M.brass, [0, y + 0.022, 0]).rotation.x = Math.PI / 2;
    mesh(cake, new THREE.TorusGeometry(r - 0.008, 0.018, 8, 48), choc, [0, y + h, 0]).rotation.x = Math.PI / 2;
    for (let i = 0; i < r * 90; i++) {
      const a = (i / Math.floor(r * 90)) * Math.PI * 2;
      mesh(cake, new THREE.SphereGeometry(0.013, 8, 6), choc, [Math.cos(a) * r, y + h - 0.025 - (i % 3) * 0.012, Math.sin(a) * r], false).scale.y = 1.8;
    }
  };
  tier(0.3, 0.15, 0.02);
  tier(0.21, 0.13, 0.17);

  const flameTex = canvasTexture(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,225,160,1)");
    gr.addColorStop(0.3, "rgba(255,160,60,.45)");
    gr.addColorStop(1, "rgba(255,120,30,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const haloMat = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const flame = (x: number, y: number, z: number, s = 1, parent: THREE.Object3D = cake) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.011 * s, 8, 8), flameMat);
    f.scale.y = 2.4;
    f.position.y = 0.024 * s;
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(0.13 * s);
    halo.position.y = 0.028 * s;
    g.add(f, halo);
    parent.add(g);
    house.flames.push({ group: g, lit: true });
  };
  // "5" and "4" candles
  const wax = new THREE.MeshStandardMaterial({ color: 0xe0b765, metalness: 0.5, roughness: 0.3, emissive: 0x4a3410 });
  const stroke = (pts: [number, number][], ox: number) => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < pts.length; i++)
      path.add(new THREE.LineCurve3(new THREE.Vector3(ox + pts[i - 1][0], 0.32 + pts[i - 1][1], 0), new THREE.Vector3(ox + pts[i][0], 0.32 + pts[i][1], 0)));
    mesh(house.numerals, new THREE.TubeGeometry(path, 80, 0.012, 8), wax, [0, 0, 0]);
  };
  stroke([[0.035, 0.14], [-0.035, 0.14], [-0.035, 0.08], [0.012, 0.083], [0.038, 0.06], [0.038, 0.025], [0.012, 0.002], [-0.035, 0.006]], -0.065);
  stroke([[0.02, 0.0], [0.02, 0.14], [-0.042, 0.048], [0.045, 0.048]], 0.065);
  cake.add(house.numerals);
  flame(-0.065, 0.47, 0, 1.4, house.numerals);
  flame(0.085, 0.47, 0, 1.4, house.numerals);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.255;
    const z = Math.sin(a) * 0.255;
    cyl(cake, 0.007, 0.007, 0.08, i % 2 ? M.brass : frost, x, 0.17, z, 6);
    flame(x, 0.253, z, 0.8);
  }
  house.candleLight.position.set(9.6, 1.45, 8.65);
  root.add(house.candleLight);
  const cakeHit = mesh(cake, new THREE.CylinderGeometry(0.4, 0.4, 0.55, 12), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.26, 0], false);
  cakeHit.receiveShadow = false;
  interact(cake, "cake", 0, "Blow out the birthday candles", [9.6, 1.55, 8.65]);

  /* ───────────────────────── THE FINAL DOOR ───────────────────────── */
  const fd = part("opening", 12.83, 0, 8.05, 1);
  house.finalDoor = fd;
  box(fd, 0.09, 2.43, 1.09, M.walnut, 0, 0.01, 0);
  for (const y of [0.22, 1.32]) {
    box(fd, 0.02, 0.9, 0.8, M.walnut, -0.052, y, 0, false);
    for (const [hh, ww, yy, zz] of [[0.014, 0.82, y, 0], [0.014, 0.82, y + 0.9, 0], [0.9, 0.014, y, -0.41], [0.9, 0.014, y, 0.41]]) box(fd, 0.012, hh, ww, M.brass, -0.064, yy, zz, false);
  }
  mesh(fd, new THREE.SphereGeometry(0.043, 16, 12), M.brass, [-0.115, 1.06, -0.4]);
  box(fd, 0.012, 0.2, 0.07, M.brass, -0.052, 0.96, -0.4, false);
  // glowing reveal around the frame
  const halo = part("finish", 12.66, 0, 8.05, 1);
  for (const s of [-1, 1]) box(halo, 0.035, 2.5, 0.025, M.doorGlow, 0, 0, s * 0.585, false);
  box(halo, 0.035, 0.025, 1.195, M.doorGlow, 0, 2.5, 0, false);
  box(halo, 0.4, 0.04, 1.4, M.stoneFloor, -0.12, -0.04, 0, false);
  const plaque = part("finish", 12.655, 2.71, 8.05, 1);
  plaque.rotation.y = -Math.PI / 2;
  const plaqueTex = canvasTexture(768, 144, (g, w, h) => {
    g.fillStyle = "#1a130d";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a45c";
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#f4d693";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `italic 600 70px ${SERIF}`;
    g.fillText("“One last thing, Papa.”", w / 2, h / 2 + 4);
  });
  mesh(plaque, new THREE.PlaneGeometry(1.2, 0.225), new THREE.MeshBasicMaterial({ map: plaqueTex }), [0, 0, 0], false);
  interact(fd, "finalDoor", 0, "Knock on the final door", [12.55, 2.98, 8.05]);
  wash(12.648, 1.9, 8.05, -Math.PI / 2, 2.6, 2.2, false, 0.32);

  /* ───────────────────────── LANDSCAPE & EXTERIOR LIGHT ───────────────────────── */
  const path = part("landscape", 0, -0.15, 0, 0.2);
  for (let i = 0; i < 7; i++) box(path, 1.7, 0.07, 0.62, M.stone, 4.55, 0, 12.55 + i * 0.8, false);
  box(path, 2.0, 0.13, 0.55, M.stoneFloor, 4.55, 0, 12.25, false);
  for (const [x, z] of [[3.35, 13.2], [5.75, 13.2], [3.35, 15.3], [5.75, 15.3], [3.35, 17.4], [5.75, 17.4], [7.7, 11.9], [11.6, 11.9]]) {
    const g = part("landscape", x, -0.15, z);
    cyl(g, 0.045, 0.045, 0.55, M.metal, 0, 0, 0, 10);
    cyl(g, 0.05, 0.05, 0.07, M.bulb, 0, 0.55, 0, 10);
    cyl(g, 0.08, 0.08, 0.02, M.metal, 0, 0.62, 0, 10);
  }
  const tree = (x: number, z: number, s: number) => {
    const g = part("landscape", x, -0.15, z);
    cyl(g, 0.08 * s, 0.16 * s, 1.9 * s, M.trunk, 0, 0, 0, 8);
    for (let i = 0; i < 9; i++) {
      const m = mesh(g, new THREE.IcosahedronGeometry((0.5 + rand() * 0.45) * s, 1), i % 2 ? M.leaf : M.leaf2, [(rand() - 0.5) * 1.3 * s, (2.0 + rand() * 1.4) * s, (rand() - 0.5) * 1.3 * s]);
      m.rotation.set(rand() * 3, rand() * 3, 0);
    }
  };
  [[-4, -2], [-5.5, 8], [-3.5, 16], [17.5, -2], [21.5, 14], [10, -5], [3, -6], [15.5, 21], [-8, 2], [19, 5]].forEach(([x, z]) => tree(x, z, 0.8 + rand() * 0.5));
  const shrubs = part("landscape", 0, -0.15, 0, 0.7);
  const shrub = (x: number, z: number) => {
    const m = mesh(shrubs, new THREE.IcosahedronGeometry(0.2 + rand() * 0.16, 1), rand() > 0.5 ? M.leaf : M.leaf2, [x, 0.18, z]);
    m.scale.y = 0.8;
  };
  for (let x = 0.2; x < 3.3; x += 0.42) shrub(x, 12.55);
  for (let z = 4.8; z < 12; z += 0.55) shrub(-0.65, z);
  for (let x = 6.4; x < 13; x += 0.6) shrub(x + rand() * 0.2, 13.9 + rand() * 0.5);
  for (let z = 5.5; z < 11; z += 0.55) shrub(13.55, z);

  // exterior wall-washers
  for (const x of [0.4, 3.2]) wash(x, 1.5, 12.04, 0, 0.9, 2.6, true, 0.75);
  wash(3.6, 1.55, 12.075, 0, 0.6, 2.3, false, 0.6);
  wash(5.75, 1.55, 12.075, 0, 0.6, 2.3, false, 0.6);
  for (const z of [5.8, 8.2, 10.6]) wash(-0.04, 1.5, z, -Math.PI / 2, 1.3, 2.7, true, 0.6);
  for (const x of [1.2, 4.2, 9.3, 12]) wash(x, 1.5, -0.04, Math.PI, 1.4, 2.7, true, 0.55);
  for (const z of [7.0, 9.4]) wash(6.05, 1.7, z, Math.PI / 2, 1.3, 2.4, true, 0.45);

  // interior & exterior lights
  light(4.55, 2.55, 7.0, 0xffc98a, 5, 5.5);
  light(4.55, 2.55, 10.2, 0xffc98a, 5, 5.5);
  light(2.7, 2.35, 2.45, 0xffc27d, 9, 6.5);
  light(4.9, 2.5, 4.3, 0xffd09a, 3.5, 4.5);
  light(9.4, 1.95, 2.6, 0xffbb70, 4.5, 6);
  light(7.2, 2.6, 3.4, 0xffd09a, 4, 5);
  light(1.9, 2.3, 9.7, 0xffbd74, 6, 4.5);
  light(9.4, 2.7, 6.6, 0xffbd74, 7, 6.5);
  light(9.4, 2.4, 10.2, 0xffae5c, 5, 6);
  light(12.2, 2.75, 8.05, 0xffa645, 3.5, 3.5);
  light(4.55, 2.4, 12.8, 0xffbd74, 5, 6);
  light(-1.2, 1.6, 8.5, 0xffa655, 3, 6);

  /* ───────────────────────── COLLISION FROM WALL DATA ───────────────────────── */
  for (const w of WALLS) {
    const rect = (from: number, to: number, active?: () => boolean): Collider =>
      w.axis === "h" ? { x0: from, x1: to, z0: w.at - w.t / 2, z1: w.at + w.t / 2, active } : { x0: w.at - w.t / 2, x1: w.at + w.t / 2, z0: from, z1: to, active };
    let cur = w.from;
    for (const op of [...w.openings].sort((a, b) => a.from - b.from)) {
      if (op.kind === "open" || op.kind === "door" || op.kind === "entry" || op.kind === "slider") {
        house.colliders.push(rect(cur, op.from));
        cur = op.to;
        if (op.kind === "door" || op.kind === "entry") {
          const door = house.doors.find((d) => d.id === (op.kind === "entry" ? "entry" : "study"))!;
          house.colliders.push(rect(op.from, op.to, () => door.open < 0.6));
        }
        if (op.kind === "slider") {
          house.colliders.push(rect(7.0, 8.15), rect(10.45, 11.6), rect(8.15, 10.45, () => house.slider.open < 0.6));
        }
      }
    }
    house.colliders.push(rect(cur, w.to));
  }
  COLUMNS.forEach(([x, z]) => house.colliders.push({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15 }));

  return house;
}
