/**
 * ARCHITECTURAL SOURCE OF TRUTH — Drawing A-101
 * Units: metres. X = east (right on plan), Z = south (down on plan / front of house).
 * The 2D drawings, the 3D model, collision detection and the construction
 * animation are all generated from this file, so they can never drift apart.
 */

export const H = 3.0; // clear floor-to-ceiling height
export const ROOF_T = 0.25;
export const EXT_T = 0.3;
export const INT_T = 0.15;

export type Pt = [number, number];

export type OpeningKind =
  | "window"
  | "open"
  | "entry" // main front door
  | "sidelight"
  | "door" // interior swing door
  | "service" // closed service door
  | "slider" // glazed sliding doors
  | "final"; // the last door

export interface Opening {
  kind: OpeningKind;
  from: number; // coordinate along the wall axis (x for horizontal, z for vertical)
  to: number;
  sill: number;
  head: number;
}

export interface Wall {
  id: string;
  axis: "h" | "v";
  at: number; // z for horizontal walls, x for vertical walls
  from: number;
  to: number;
  t: number;
  ext: boolean;
  height?: number;
  openings: Opening[];
}

const o = (kind: OpeningKind, from: number, to: number, sill: number, head: number): Opening => ({
  kind,
  from,
  to,
  sill,
  head,
});

export const WALLS: Wall[] = [
  { id: "north", axis: "h", at: 0.15, from: 0, to: 13, t: EXT_T, ext: true, openings: [o("window", 7.2, 8.8, 1.0, 2.55), o("window", 9.8, 11.4, 1.0, 2.55)] },
  { id: "west", axis: "v", at: 0.15, from: 0.3, to: 11.7, t: EXT_T, ext: true, openings: [o("window", 0.9, 4.4, 0.05, 2.75)] },
  { id: "east", axis: "v", at: 12.85, from: 0.3, to: 5.2, t: EXT_T, ext: true, openings: [] },
  { id: "dining-south", axis: "h", at: 5.05, from: 6.0, to: 12.7, t: EXT_T, ext: true, openings: [o("slider", 7.0, 11.6, 0, 2.6)] },
  { id: "patio-west", axis: "v", at: 5.85, from: 4.9, to: 11.7, t: EXT_T, ext: true, openings: [o("window", 5.75, 6.2, 0.3, 2.7)] },
  { id: "front", axis: "h", at: 11.85, from: 0, to: 6.0, t: EXT_T, ext: true, openings: [o("window", 0.75, 2.65, 0.8, 2.6), o("entry", 3.95, 5.15, 0, 2.5), o("sidelight", 5.28, 5.58, 0.1, 2.5)] },
  // Interior partitions
  { id: "living-service", axis: "h", at: 5.2, from: 0.3, to: 3.375, t: INT_T, ext: false, openings: [] },
  { id: "living-dining", axis: "v", at: 6.0, from: 0.3, to: 4.9, t: INT_T, ext: false, openings: [o("open", 1.3, 4.6, 0, 2.6)] },
  { id: "study-foyer", axis: "v", at: 3.3, from: 5.275, to: 11.7, t: INT_T, ext: false, openings: [o("service", 5.45, 6.3, 0, 2.3), o("service", 6.8, 7.65, 0, 2.3), o("door", 10.45, 11.45, 0, 2.4)] },
  { id: "powder-store", axis: "h", at: 6.575, from: 0.3, to: 3.225, t: INT_T, ext: false, openings: [] },
  { id: "store-study", axis: "h", at: 7.9, from: 0.3, to: 3.225, t: INT_T, ext: false, openings: [] },
  // Garden wall carrying the final door
  { id: "garden", axis: "v", at: 12.85, from: 5.2, to: 10.6, t: EXT_T, ext: true, height: 3.1, openings: [o("final", 7.5, 8.6, 0, 2.45)] },
];

/** Reinforced-concrete columns on structural grid A–C / 1–3. */
export const COLUMNS: Pt[] = [
  [0.15, 0.15], [5.85, 0.15], [12.85, 0.15],
  [0.15, 5.05], [5.85, 5.05], [12.85, 5.05],
  [0.15, 11.85], [5.85, 11.85],
];
export const CANOPY_POSTS: Pt[] = [[6.12, 7.72], [12.6, 7.0]];
export const GRID_X = [
  { x: 0.15, label: "A" },
  { x: 5.85, label: "B" },
  { x: 12.85, label: "C" },
];
export const GRID_Z = [
  { z: 0.15, label: "1" },
  { z: 5.05, label: "2" },
  { z: 11.85, label: "3" },
];

/** External outline of the L-shaped building (gross area 108.4 m²). */
export const OUTLINE: Pt[] = [
  [0, 0], [13, 0], [13, 5.2], [6, 5.2], [6, 12], [0, 12],
];

export type RoomId = "foyer" | "living" | "dining" | "study" | "patio";

export interface Room {
  id: RoomId | "powder" | "store";
  code: string;
  name: string;
  subtitle: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export const ROOMS: Room[] = [
  { id: "foyer", code: "01", name: "Entrance Foyer", subtitle: "The Welcome Gallery", x0: 3.375, x1: 5.7, z0: 5.2, z1: 11.7 },
  { id: "living", code: "02", name: "Living Room", subtitle: "The Memory Collection", x0: 0.3, x1: 5.925, z0: 0.3, z1: 5.2 },
  { id: "dining", code: "03", name: "Dining Room", subtitle: "The Family Table", x0: 6.075, x1: 12.7, z0: 0.3, z1: 4.9 },
  { id: "study", code: "04", name: "Study", subtitle: "A Life Well Built", x0: 0.3, x1: 3.225, z0: 7.975, z1: 11.7 },
  { id: "patio", code: "05", name: "Outdoor Patio", subtitle: "The Celebration", x0: 6.0, x1: 12.7, z0: 5.2, z1: 10.6 },
  { id: "powder", code: "S1", name: "Powder", subtitle: "Service", x0: 0.3, x1: 3.225, z0: 5.275, z1: 6.5 },
  { id: "store", code: "S2", name: "Store", subtitle: "Service", x0: 0.3, x1: 3.225, z0: 6.65, z1: 7.825 },
];

export type FurnitureType =
  | "sofa" | "chaise" | "coffee" | "media" | "armchair" | "plant" | "floorlamp"
  | "table" | "chairN" | "chairS" | "chairW" | "chairE" | "sideboard"
  | "console" | "bookshelf" | "desk" | "deskchair" | "readingchair"
  | "toilet" | "basin" | "shelving"
  | "caketable" | "lounge" | "loungetable" | "loungechair" | "planter";

export interface Furniture {
  type: FurnitureType;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const f = (type: FurnitureType, x0: number, x1: number, z0: number, z1: number): Furniture => ({ type, x0, x1, z0, z1 });

export const FURNITURE: Furniture[] = [
  // Living
  f("sofa", 1.0, 3.7, 3.25, 4.15),
  f("chaise", 1.0, 1.9, 2.1, 3.25),
  f("coffee", 2.3, 3.45, 2.05, 2.75),
  f("media", 1.3, 4.5, 0.3, 0.72),
  f("armchair", 4.75, 5.55, 0.6, 1.3),
  f("plant", 0.45, 0.85, 0.4, 0.8),
  f("floorlamp", 0.45, 0.75, 4.6, 4.9),
  // Dining — eight seats
  f("table", 8.2, 10.6, 2.05, 3.15),
  f("chairN", 8.35, 8.85, 1.55, 2.05),
  f("chairN", 9.15, 9.65, 1.55, 2.05),
  f("chairN", 9.95, 10.45, 1.55, 2.05),
  f("chairS", 8.35, 8.85, 3.15, 3.65),
  f("chairS", 9.15, 9.65, 3.15, 3.65),
  f("chairS", 9.95, 10.45, 3.15, 3.65),
  f("chairW", 7.7, 8.2, 2.35, 2.85),
  f("chairE", 10.6, 11.1, 2.35, 2.85),
  f("sideboard", 8.4, 10.2, 0.3, 0.72),
  f("plant", 12.1, 12.5, 0.45, 0.85),
  // Foyer
  f("console", 3.375, 3.72, 8.45, 9.65),
  f("plant", 5.3, 5.66, 11.25, 11.65),
  // Study
  f("bookshelf", 0.3, 3.225, 7.975, 8.32),
  f("desk", 1.15, 2.35, 10.1, 10.75),
  f("deskchair", 1.5, 2.0, 10.95, 11.45),
  f("readingchair", 2.45, 3.12, 8.45, 9.12),
  // Service
  f("toilet", 0.35, 0.95, 5.65, 6.1),
  f("basin", 2.2, 2.8, 5.28, 5.68),
  f("shelving", 0.3, 0.7, 6.7, 7.8),
  // Patio
  f("caketable", 8.9, 10.3, 8.3, 9.0),
  f("lounge", 6.1, 6.9, 8.3, 10.2),
  f("loungetable", 7.2, 7.85, 8.85, 9.65),
  f("loungechair", 7.05, 7.85, 9.95, 10.5),
  f("planter", 6.1, 8.0, 10.6, 10.95),
  f("planter", 11.0, 12.7, 10.6, 10.95),
];

export const DIMENSIONS = {
  footprint: "13.00 × 12.00 m (L-plan)",
  gross: 108.4,
};

export function roomArea(r: Room) {
  return (r.x1 - r.x0) * (r.z1 - r.z0);
}
export function roomSize(r: Room) {
  return `${(r.x1 - r.x0).toFixed(2)} × ${(r.z1 - r.z0).toFixed(2)} m`;
}

export function roomAt(x: number, z: number): Room | null {
  return ROOMS.find((r) => x >= r.x0 - 0.1 && x <= r.x1 + 0.1 && z >= r.z0 - 0.05 && z <= r.z1 + 0.05) ?? null;
}

/** Solid wall pieces (in plan) once the openings are removed. */
export function wallPieces(w: Wall) {
  const pieces: { from: number; to: number; y0: number; y1: number; opening?: Opening }[] = [];
  const h = w.height ?? H;
  let cursor = w.from;
  const sorted = [...w.openings].sort((a, b) => a.from - b.from);
  for (const op of sorted) {
    if (op.from > cursor) pieces.push({ from: cursor, to: op.from, y0: 0, y1: h });
    if (op.sill > 0) pieces.push({ from: op.from, to: op.to, y0: 0, y1: op.sill, opening: op });
    if (op.head < h) pieces.push({ from: op.from, to: op.to, y0: op.head, y1: h, opening: op });
    cursor = op.to;
  }
  if (cursor < w.to) pieces.push({ from: cursor, to: w.to, y0: 0, y1: h });
  return pieces;
}

/** Teleport / presentation viewpoints: [standing position, look-at point]. */
export const VIEWPOINTS: Record<RoomId | "door" | "front", { pos: Pt; look: Pt; pitch: number }> = {
  front: { pos: [4.55, 15.2], look: [4.55, 11], pitch: 0.03 },
  foyer: { pos: [4.35, 11.1], look: [4.9, 7], pitch: -0.02 },
  living: { pos: [4.8, 4.4], look: [2.0, 1.2], pitch: -0.14 },
  dining: { pos: [6.7, 4.3], look: [10.2, 2.2], pitch: -0.18 },
  study: { pos: [2.8, 10.7], look: [0.6, 9.2], pitch: -0.12 },
  patio: { pos: [8.0, 6.3], look: [10.4, 9.0], pitch: -0.12 },
  door: { pos: [10.45, 8.05], look: [13, 8.05], pitch: 0.07 },
};

/** Guided cinematic route. Stops with a caption pause the camera. */
export interface TourPoint {
  pos: Pt;
  look?: Pt;
  pitch?: number;
  stop?: { room: RoomId; title: string; text: string };
}

export const TOUR: TourPoint[] = [
  { pos: [4.55, 13.6], look: [4.55, 9], stop: { room: "foyer", title: "Arrival", text: "The front door — 1.20 m of solid timber that has waited for you." } },
  { pos: [4.55, 11.0], look: [4.55, 6], stop: { room: "foyer", title: "01 · Entrance Foyer", text: "The Welcome Gallery. Select a framed quote on the wall to read it." } },
  { pos: [3.9, 10.95] },
  { pos: [2.85, 10.9] },
  { pos: [2.75, 9.6], look: [0.3, 9.6], pitch: -0.08, stop: { room: "study", title: "04 · The Study", text: "A Life Well Built. Each frame on the brass line is a chapter — select one." } },
  { pos: [2.85, 10.9] },
  { pos: [3.9, 10.95] },
  { pos: [4.5, 9.0] },
  { pos: [4.55, 6.2] },
  { pos: [4.65, 4.1], look: [2.2, 0.6], pitch: -0.1, stop: { room: "living", title: "02 · Living Room", text: "The Memory Collection. Photographs behind the sofa, a message on the feature wall." } },
  { pos: [4.7, 2.9] },
  { pos: [6.8, 2.9] },
  { pos: [7.1, 4.2], look: [10.2, 2.0], pitch: -0.2, stop: { room: "dining", title: "03 · Dining Room", text: "The Family Table. Every place card holds a birthday wish." } },
  { pos: [9.3, 4.3] },
  { pos: [9.3, 5.6] },
  { pos: [8.2, 6.6], look: [10.0, 8.9], pitch: -0.2, stop: { room: "patio", title: "05 · Outdoor Patio", text: "The Celebration. The cake is waiting — the candles are yours to blow." } },
  { pos: [10.9, 7.0] },
  { pos: [10.45, 8.05], look: [13, 8.05], pitch: 0.07, stop: { room: "patio", title: "One Last Door", text: "There is one more thing. Approach the door and knock." } },
];
