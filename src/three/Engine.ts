import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TOUR, VIEWPOINTS, WALLS, roomAt, wallPieces, type Room, type RoomId } from "../plan";
import { audio } from "../audio/AudioEngine";
import { buildHouse, type House, type Interact, type Stage } from "./builder";
import { BLUEPRINT_EXTENT, blueprintTexture, createMaterials, type Materials } from "./textures";
import { createSky, Particles } from "./effects";

export type ViewMode = "idle" | "reveal" | "free" | "guided" | "celebration";
export interface TourState {
  stop: { title: string; text: string } | null;
  index: number;
  total: number;
  playing: boolean;
}

export interface EngineEvents {
  onCaption(c: { no: string; title: string; sub: string } | null): void;
  onRevealEnd(): void;
  onFocus(label: string | null): void;
  onInteract(i: Interact): void;
  onRoom(r: Room | null): void;
  onPose(x: number, z: number, yaw: number): void;
  onTour(t: TourState | null): void;
  onPointerUnlock(): void;
  onLowPerf(): void;
}

const STAGE: Record<Stage, [number, number]> = {
  foundation: [5.0, 0.6],
  column: [6.4, 1.0],
  beam: [8.0, 0.9],
  wall: [9.4, 1.8],
  roof: [12.4, 0.7],
  opening: [13.8, 1.0],
  finish: [15.6, 2.2],
  furniture: [16.0, 1.5],
  landscape: [17.4, 1.8],
};
const CAPTIONS: [number, string, string, string][] = [
  [0.3, "A-101", "The Drawing", "Every life worth celebrating begins as a plan."],
  [4.8, "STAGE 01", "Foundations", "Poured with patience."],
  [6.4, "STAGE 02", "Columns", "Raised by sacrifice — they carry what others never see."],
  [8.1, "STAGE 03", "Beams & Slabs", "Dedication, spanning every gap."],
  [9.6, "STAGE 04", "Walls & Openings", "Protection, with room to let the light in."],
  [12.6, "STAGE 05", "The Roof", "Shelter over everyone you love."],
  [15.6, "STAGE 06", "Materials", "Stone, timber, concrete and glass."],
  [18.2, "STAGE 07", "Light", "And then, love switched everything on."],
  [21.5, "COMPLETE", "A Legacy of 54 Years", "Built for Papa."],
  [30.0, "ENTRY", "Welcome Home", "The door has been waiting for you."],
  [38.6, "", "", ""],
];
const REVEAL_END = 39;
const EYE = 1.62;
const RADIUS = 0.22;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.05, 420);
  private house!: House;
  private M!: Materials;
  private sky = createSky();
  private particles = new Particles();
  private hemi = new THREE.HemisphereLight(0x9fb4e0, 0x3a2a1c, 1.5);
  private moon = new THREE.DirectionalLight(0xaec4ff, 2);
  private lawn!: THREE.Mesh;
  private sheet!: THREE.Mesh;
  private drawing!: THREE.LineSegments;

  mode: ViewMode = "idle";
  private inputEnabled = false;
  private active = true;
  private raf = 0;
  private last = 0;
  private time = 0;
  private disposed = false;

  private pos = new THREE.Vector3(4.55, EYE, 14);
  private yaw = 0;
  private pitch = 0;
  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private stride = 0;
  private pace = 0;
  private vel = { x: 0, z: 0 };

  private revealT = 0;
  private revealMeshes: { mesh: THREE.Mesh; mat: THREE.Material; at: number }[] = [];
  private captionIdx = -1;
  private orbitEnd = new THREE.Vector3();
  private doorSound = false;

  private tour = { i: 0, playing: true, dwell: 0, moving: false, dir: 1, target: 0 };
  private look = { yaw: 0, pitch: 0 };

  private ray = new THREE.Raycaster();
  private focus: THREE.Object3D | null = null;
  private focusTimer = 0;
  private roomId: string | null = "";
  private shakeAmt = 0;
  private drag: { id: number; x: number; y: number; moved: number } | null = null;
  private expectUnlock = false;
  private hoverAt = 0;
  private celebrationT = 0;
  private fwTimer = 0;
  private blowing = -1;
  private fps = { frames: 0, time: 0, level: 0 };
  private baked = false;
  private cleanup: (() => void)[] = [];

  constructor(private container: HTMLElement, private ev: EngineEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 800 ? 1.25 : 1.6));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
    container.appendChild(this.renderer.domElement);
  }

  async build(progress: (p: number, label: string) => void) {
    const step = async (p: number, label: string) => {
      progress(p, label);
      await new Promise((r) => setTimeout(r, 60));
    };
    await step(0.08, "Loading drawing fonts");
    await Promise.race([
      Promise.all(['600 40px "Cormorant Garamond"', 'italic 600 40px "Cormorant Garamond"', '500 20px "IBM Plex Mono"', '600 20px "Jost"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]).catch(() => undefined);
    if (this.disposed) return;
    await step(0.22, "Preparing stone, timber & concrete");
    this.M = createMaterials();
    await step(0.42, "Erecting the structural frame");
    this.house = buildHouse(this.M);
    this.scene.add(this.house.root, this.sky.group, this.particles.group);
    await step(0.66, "Drawing site plan A-101");
    this.buildSite();
    this.buildLights();
    await step(0.8, "Calibrating warm lighting");
    this.buildEnvironment();
    this.resize();
    await step(0.9, "Compiling the render");
    this.setFinished();
    this.pos.set(4.55, EYE, 14);
    this.camera.position.set(14, 9, 22);
    this.camera.lookAt(6, 1, 6);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    if (this.disposed) return;
    this.bind();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    await step(1, "Ready");
  }

  private buildSite() {
    this.scene.background = new THREE.Color(0x0a1c36);
    this.scene.fog = new THREE.FogExp2(0x0c1328, 0.008);
    this.lawn = new THREE.Mesh(new THREE.CircleGeometry(70, 64), this.M.lawn);
    const uv = this.lawn.geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 140, uv.getY(i) * 140);
    this.lawn.rotation.x = -Math.PI / 2;
    this.lawn.position.set(6, -0.19, 6);
    this.lawn.receiveShadow = true;
    this.scene.add(this.lawn);

    const E = BLUEPRINT_EXTENT;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(E.w, E.d), new THREE.MeshBasicMaterial({ map: blueprintTexture(), transparent: true, toneMapped: false, fog: false }));
    this.sheet.rotation.x = -Math.PI / 2;
    this.sheet.position.set(E.x0 + E.w / 2, -0.185, E.z0 + E.d / 2);
    this.scene.add(this.sheet);

    // Lines that "draft themselves" over the plan
    const pts: number[] = [];
    const rect = (x0: number, z0: number, x1: number, z1: number) =>
      pts.push(x0, 0, z0, x1, 0, z0, x1, 0, z0, x1, 0, z1, x1, 0, z1, x0, 0, z1, x0, 0, z1, x0, 0, z0);
    for (const w of WALLS)
      for (const p of wallPieces(w)) {
        if (p.y0 > 0) continue;
        if (w.axis === "h") rect(p.from, w.at - w.t / 2, p.to, w.at + w.t / 2);
        else rect(w.at - w.t / 2, p.from, w.at + w.t / 2, p.to);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.drawing = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbdf3ff, transparent: true, toneMapped: false }));
    this.drawing.position.y = 0.01;
    this.scene.add(this.drawing);
  }

  private buildLights() {
    this.moon.position.set(-6, 16, 14);
    this.moon.target.position.set(6.5, 0, 6);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(window.innerWidth < 800 ? 1024 : 2048, window.innerWidth < 800 ? 1024 : 2048);
    const c = this.moon.shadow.camera;
    c.left = c.bottom = -14;
    c.right = c.top = 14;
    c.far = 50;
    this.moon.shadow.bias = -0.0004;
    this.moon.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.moon, this.moon.target);
  }

  private buildEnvironment() {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x141c30);
    const panel = (color: number, x: number, y: number, z: number, s: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(0xffd29a, 5, 2, 3, 4);
    panel(0xffb366, -5, 1, -2, 3);
    panel(0x8fa8e0, 0, 6, -2, 6);
    panel(0x3a2a1c, 0, -5, 0, 10);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(env, 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pm.dispose();
  }

  /* ───────────────────────── appearance state ───────────────────────── */
  private setNight(k: number) {
    this.sky.set(k);
    (this.scene.background as THREE.Color).set(0x0a1c36).lerp(new THREE.Color(0x070c1c), k);
    this.hemi.intensity = THREE.MathUtils.lerp(1.5, 0.8, k);
    this.moon.intensity = THREE.MathUtils.lerp(2.0, 1.35, k);
  }

  private setLamps(k: number) {
    for (const l of this.house.lights) l.light.intensity = l.base * k;
    for (const g of this.house.glows) g.mat.emissiveIntensity = g.base * (0.04 + 0.96 * k);
    for (const w of this.house.washes) w.mat.opacity = w.base * k;
  }

  private setFinished() {
    for (const p of this.house.parts) {
      p.obj.visible = true;
      p.obj.scale.y = 1;
      p.obj.position.y = p.y;
    }
    for (const r of this.revealMeshes) r.mesh.material = r.mat;
    this.revealMeshes = [];
    this.house.edges.forEach((e) => (e.visible = false));
    this.sheet.visible = false;
    this.drawing.visible = false;
    this.lawn.visible = true;
    this.setNight(1);
    this.setLamps(1);
    this.house.markers.forEach((m) => (m.obj.visible = true));
  }

  /* ───────────────────────── the reveal ───────────────────────── */
  startReveal() {
    this.mode = "reveal";
    this.revealT = 0;
    this.captionIdx = -1;
    this.doorSound = false;
    const clay = new THREE.MeshStandardMaterial({ color: 0xc3ccd8, roughness: 0.9 });
    const ghost = new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
    this.revealMeshes = [];
    for (const p of this.house.parts) {
      p.obj.visible = false;
      if (!["foundation", "column", "beam", "wall", "roof", "opening"].includes(p.stage)) continue;
      p.obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || Array.isArray(m.material) || m.material.visible === false) return;
        this.revealMeshes.push({ mesh: m, mat: m.material, at: 15.4 + clamp((m.getWorldPosition(new THREE.Vector3()).x + 13 - p.obj.position.z) / 27) * 2.6 });
        m.material = m.material === this.M.glass ? ghost : clay;
      });
    }
    this.house.edges.forEach((e) => (e.visible = true));
    this.house.edgeMat.opacity = 0.9;
    this.sheet.visible = true;
    this.drawing.visible = true;
    this.house.markers.forEach((m) => (m.obj.visible = false));
    this.setNight(0);
    this.setLamps(0);
  }

  skipReveal() {
    if (this.mode !== "reveal") return;
    this.finishReveal();
  }

  private finishReveal() {
    this.setFinished();
    this.ev.onCaption(null);
    this.house.doors[0].force = false;
    this.house.doors[0].open = 0; // close without sweeping through the camera
    this.pos.set(4.55, EYE, 11.0);
    this.yaw = 0;
    this.pitch = -0.02;
    this.mode = "idle";
    this.bake();
    this.ev.onRevealEnd();
  }

  private updateReveal(dt: number) {
    this.revealT += dt;
    const t = this.revealT;
    let idx = -1;
    for (let i = 0; i < CAPTIONS.length; i++) if (t >= CAPTIONS[i][0]) idx = i;
    if (idx !== this.captionIdx) {
      this.captionIdx = idx;
      const c = idx >= 0 ? CAPTIONS[idx] : null;
      this.ev.onCaption(c && c[2] ? { no: c[1], title: c[2], sub: c[3] } : null);
      if (c && c[2] && t < 20) audio.tick();
      if (idx === 8) audio.chime();
    }

    for (const p of this.house.parts) {
      const [start, spread] = STAGE[p.stage];
      const k = ease(clamp((t - start - p.order * spread) / 1.3));
      p.obj.visible = k > 0;
      if (p.drop) p.obj.position.y = p.y + (1 - k) * 4.5;
      else p.obj.scale.y = Math.max(k, 0.001);
    }
    for (const r of this.revealMeshes) if (t >= r.at && r.mesh.material !== r.mat) r.mesh.material = r.mat;

    this.sheet.visible = t < 18.4;
    (this.sheet.material as THREE.MeshBasicMaterial).opacity = Math.min(clamp(t / 1.2), 1 - clamp((t - 15.8) / 2.5));
    this.lawn.visible = t > 15.8;
    const total = this.drawing.geometry.attributes.position.count;
    this.drawing.geometry.setDrawRange(0, Math.floor((ease(clamp((t - 1) / 3.4)) * total) / 2) * 2);
    (this.drawing.material as THREE.LineBasicMaterial).opacity = 1 - clamp((t - 9.5) / 3);
    this.house.edgeMat.opacity = 0.9 * (1 - clamp((t - 15.5) / 3));
    this.setNight(clamp((t - 15.5) / 3.5));
    this.setLamps(ease(clamp((t - 18.2) / 3)));

    /* camera */
    const aspectK = clamp(1.15 / this.camera.aspect, 1, 1.7);
    const keys: [number, number, number, number][] = [
      // t, azimuth, polar, radius
      [0, 0, 0.001, 30],
      [4.2, 0, 0.001, 25],
      [7.5, 0.55, 0.85, 26],
      [12, 0.85, 0.98, 25],
      [15.5, 0.45, 1.12, 24],
      [19, -0.25, 1.22, 22],
      [27, -0.25 + Math.PI * 2, 1.2, 21],
    ];
    const centre = new THREE.Vector3(6.5, 0.8, 6);
    const spherical = (az: number, pol: number, r: number) =>
      new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(r * aspectK).add(centre);
    if (t < 27) {
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
      // one continuous move: velocity is carried through every keyframe
      const slope = (n: number, c: number) => {
        if (n === 0 || n === keys.length - 1) return 0;
        const l = (keys[n][c] - keys[n - 1][c]) / (keys[n][0] - keys[n - 1][0]);
        const r = (keys[n + 1][c] - keys[n][c]) / (keys[n + 1][0] - keys[n][0]);
        return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
      };
      const span = keys[i + 1][0] - keys[i][0];
      const u = clamp((t - keys[i][0]) / span);
      const at = (c: number) => {
        const u2 = u * u;
        const u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * keys[i][c] + (u3 - 2 * u2 + u) * span * slope(i, c) + (3 * u2 - 2 * u3) * keys[i + 1][c] + (u3 - u2) * span * slope(i + 1, c);
      };
      this.camera.position.copy(spherical(at(1), at(2), at(3)));
      this.camera.lookAt(centre);
      this.orbitEnd.copy(this.camera.position);
    } else {
      const seg = (a: number, b: number) => ease(clamp((t - a) / (b - a)));
      const look = new THREE.Vector3();
      if (t < 30.5) {
        const k = seg(27, 30.5);
        this.camera.position.lerpVectors(this.orbitEnd, new THREE.Vector3(4.55, 1.65, 16.2), k);
        look.lerpVectors(centre, new THREE.Vector3(4.55, 1.45, 11.8), k);
      } else {
        const k = seg(31.6, 35);
        this.camera.position.set(4.55, 1.65 - 0.03 * k, THREE.MathUtils.lerp(16.2, 10.9, k));
        look.set(4.55, 1.45, 7);
        // pan along the hallway: quote wall, then back towards the living room
        look.lerp(new THREE.Vector3(5.7, 1.55, 8.3), seg(34.4, 36.4));
        look.lerp(new THREE.Vector3(4.55, 1.5, 6), seg(36.8, 38.6));
      }
      this.camera.lookAt(look);
      if (t > 30.4) {
        this.house.doors[0].force = true;
        if (!this.doorSound) {
          this.doorSound = true;
          audio.door();
        }
      }
    }
    if (t >= REVEAL_END) this.finishReveal();
  }

  /** Merge static meshes by material — far fewer draw calls while exploring. */
  private bake() {
    if (this.baked) return;
    this.baked = true;
    const skip = new Set<THREE.Object3D>();
    this.house.doors.forEach((d) => skip.add(d.pivot));
    this.house.slider.panels.forEach((p) => skip.add(p.obj));
    this.house.balloons.forEach((b) => skip.add(b));
    this.house.flames.forEach((f) => skip.add(f.group));
    this.house.interactives.forEach((o) => skip.add(o));
    this.house.markers.forEach((m) => skip.add(m.obj));
    const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; cast: boolean }>();
    this.house.root.updateMatrixWorld(true);
    const visit = (o: THREE.Object3D) => {
      if (skip.has(o)) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material)) {
        const mat = m.material;
        const g = m.geometry;
        if (mat.visible && !mat.transparent && !m.userData.ignoreRay && g.attributes.uv && g.attributes.normal) {
          const key = `${mat.uuid}:${m.castShadow}`;
          let entry = groups.get(key);
          if (!entry) groups.set(key, (entry = { mat, geos: [], meshes: [], cast: m.castShadow }));
          const clone = g.index ? g.toNonIndexed() : g.clone();
          for (const name of Object.keys(clone.attributes)) if (!["position", "normal", "uv"].includes(name)) clone.deleteAttribute(name);
          clone.clearGroups();
          clone.applyMatrix4(m.matrixWorld);
          entry.geos.push(clone);
          entry.meshes.push(m);
        }
      }
      o.children.forEach(visit);
    };
    visit(this.house.root);
    for (const { mat, geos, meshes, cast } of groups.values()) {
      const merged = geos.length > 1 ? mergeGeometries(geos, false) : null;
      if (!merged) continue;
      for (const m of meshes) {
        // drop construction outlines together with the source mesh
        m.children.filter((c) => (c as THREE.LineSegments).isLineSegments).forEach((c) => m.remove(c));
        if (m.children.length) m.layers.disableAll();
        else m.removeFromParent();
      }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /* ───────────────────────── modes ───────────────────────── */
  setActive(on: boolean) {
    this.active = on;
    this.last = performance.now();
  }

  setInput(on: boolean) {
    this.inputEnabled = on;
    this.keys.clear();
    this.vel = { x: 0, z: 0 };
    this.joy = { x: 0, y: 0 };
    if (!on) {
      this.releasePointer();
      this.setFocus(null);
    }
  }

  releasePointer() {
    if (document.pointerLockElement === this.renderer.domElement) {
      this.expectUnlock = true;
      document.exitPointerLock();
    }
  }

  private poseFrom(id: keyof typeof VIEWPOINTS) {
    const v = VIEWPOINTS[id];
    this.pos.set(v.pos[0], EYE, v.pos[1]);
    this.yaw = yawTo(v.look[0] - v.pos[0], v.look[1] - v.pos[1]);
    this.pitch = v.pitch;
  }

  teleport(id: RoomId | "door" | "front") {
    this.poseFrom(id);
    this.particles.clear();
    this.setFocus(null);
    this.focusTimer = 0;
  }

  explore(kind: "free" | "guided") {
    this.bake();
    const wasCelebrating = this.mode === "celebration";
    this.mode = kind;
    this.camera.fov = 62;
    this.resize();
    if (wasCelebrating) {
      this.particles.clear();
      this.poseFrom("patio");
    }
    if (kind === "guided") {
      // join the tour at the stop for the room you are standing in
      const room = roomAt(this.pos.x, this.pos.z)?.id;
      let i = TOUR.findIndex((p) => !!p.stop && p.stop.room === room && p.stop.title !== "Arrival");
      if (i < 0) i = 0;
      this.jumpTour(i);
      this.tour.playing = true;
    } else {
      this.ev.onTour(null);
    }
  }

  /* ───────────────────────── guided tour ───────────────────────── */
  private stops() {
    return TOUR.map((p, i) => (p.stop ? i : -1)).filter((i) => i >= 0);
  }

  private emitTour() {
    const stops = this.stops();
    const p = TOUR[this.tour.i];
    this.ev.onTour({
      stop: !this.tour.moving && p.stop ? p.stop : null,
      index: Math.max(0, stops.indexOf(this.tour.moving ? this.tour.target : this.tour.i)),
      total: stops.length,
      playing: this.tour.playing,
    });
  }

  private jumpTour(i: number) {
    const p = TOUR[i];
    this.tour.i = i;
    this.tour.target = i;
    this.tour.moving = false;
    this.tour.dwell = 0;
    this.pos.set(p.pos[0], EYE, p.pos[1]);
    if (p.look) this.yaw = yawTo(p.look[0] - p.pos[0], p.look[1] - p.pos[1]);
    this.pitch = p.pitch ?? 0;
    this.look = { yaw: 0, pitch: 0 };
    this.emitTour();
  }

  tourGo(dir: 1 | -1) {
    if (this.mode !== "guided") return;
    const stops = this.stops();
    const from = this.tour.moving ? this.tour.target : this.tour.i;
    const next = dir > 0 ? stops.find((s) => s > from) : [...stops].reverse().find((s) => s < from);
    if (next === undefined) {
      if (dir > 0) this.jumpTour(0);
      return;
    }
    this.tour.target = next;
    this.tour.dir = next > this.tour.i ? 1 : -1;
    this.tour.moving = true;
    this.tour.dwell = 0;
    this.look = { yaw: 0, pitch: 0 };
    this.emitTour();
  }

  tourToggle() {
    this.tour.playing = !this.tour.playing;
    this.emitTour();
  }

  private updateTour(dt: number) {
    const tr = this.tour;
    let wantYaw = this.yaw;
    let wantPitch = this.pitch;
    const cur = TOUR[tr.i];
    if (tr.moving) {
      if (tr.playing && this.inputEnabled) {
        const ni = tr.i + tr.dir;
        const n = TOUR[ni];
        const dx = n.pos[0] - this.pos.x;
        const dz = n.pos[1] - this.pos.z;
        const dist = Math.hypot(dx, dz);
        // ease out of each stop and settle gently into the next
        const left = Math.abs(ni - tr.target) === 0 ? dist : 9;
        this.pace += (Math.min(1.35, 0.25 + left * 1.3) - this.pace) * (1 - Math.exp(-dt * 3));
        const step = this.pace * dt;
        if (dist <= step) {
          this.walkBy(dx, dz);
          tr.i = ni;
          if (ni === tr.target) {
            tr.moving = false;
            this.pace = 0;
            this.emitTour();
          }
        } else this.walkBy((dx / dist) * step, (dz / dist) * step);
        if (ni === tr.target && n.look && dist < 1.3) {
          wantYaw = yawTo(n.look[0] - n.pos[0], n.look[1] - n.pos[1]);
          wantPitch = n.pitch ?? 0;
        } else if (dist > 0.05) {
          wantYaw = yawTo(dx, dz);
          wantPitch = -0.05;
        }
      }
    } else {
      if (cur.look) {
        wantYaw = yawTo(cur.look[0] - this.pos.x, cur.look[1] - this.pos.z) + this.look.yaw + Math.sin(this.time * 0.25) * 0.09;
        wantPitch = (cur.pitch ?? 0) + this.look.pitch;
      }
      const last = tr.i === TOUR.length - 1;
      if (tr.playing && this.inputEnabled && !last) {
        tr.dwell += dt;
        if (tr.dwell > 9) this.tourGo(1);
      }
    }
    const k = 1 - Math.exp(-dt * 3.2);
    this.yaw += angleDiff(this.yaw, wantYaw) * k;
    this.pitch += (wantPitch - this.pitch) * k;
  }

  private walkBy(dx: number, dz: number) {
    this.pos.x += dx;
    this.pos.z += dz;
    this.footsteps(Math.hypot(dx, dz));
  }

  private footsteps(d: number) {
    this.stride += d;
    if (this.stride < 0.7) return;
    this.stride = 0;
    const r = roomAt(this.pos.x, this.pos.z);
    audio.footstep(!r ? "grass" : r.id === "patio" ? "wood" : "stone");
  }

  /* ───────────────────────── free movement & collision ───────────────────────── */
  private blocked(x: number, z: number) {
    if (x < -3 || x > 12.6 || z < -3 || z > 17.5) return true;
    for (const c of this.house.colliders) {
      if (c.active && !c.active()) continue;
      const dx = x - clamp(x, c.x0, c.x1);
      const dz = z - clamp(z, c.z0, c.z1);
      if (dx * dx + dz * dz < RADIUS * RADIUS) return true;
    }
    return false;
  }

  private updateFree(dt: number) {
    if (!this.inputEnabled) return;
    const k = this.keys;
    let f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - this.joy.y;
    let s = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + this.joy.x;
    const turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0);
    this.yaw += turn * dt * 1.8;
    const len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 3.8 : 2.2;
    const blend = 1 - Math.exp(-dt * 11);
    this.vel.x += ((-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * speed - this.vel.x) * blend;
    this.vel.z += ((-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * speed - this.vel.z) * blend;
    if (Math.hypot(this.vel.x, this.vel.z) < 0.02) return;
    const dx = this.vel.x * dt;
    const dz = this.vel.z * dt;
    const ox = this.pos.x;
    const oz = this.pos.z;
    // resolve each axis separately so you slide along walls
    // (if a mode switch ever leaves you overlapping furniture, let you walk out)
    const stuck = this.blocked(ox, oz);
    if (stuck ? this.pos.x + dx > -3 && this.pos.x + dx < 12.6 : !this.blocked(this.pos.x + dx, this.pos.z)) this.pos.x += dx;
    if (stuck || !this.blocked(this.pos.x, this.pos.z + dz)) this.pos.z += dz;
    this.footsteps(Math.hypot(this.pos.x - ox, this.pos.z - oz));
  }

  private updateDoors(dt: number) {
    const near = (x: number, z: number, d: number) => Math.hypot(this.camera.position.x - x, this.camera.position.z - z) < d;
    const playing = this.mode === "free" || this.mode === "guided";
    let moving = false;
    for (const d of this.house.doors) {
      // hysteresis: an open door waits until you are clear before swinging shut
      const inside = this.camera.position.z < d.cz;
      const reach = d.id === "entry" ? (d.open > 0.5 ? 2.1 : inside ? 0.8 : 2.1) : d.open > 0.5 ? 1.8 : 1.5;
      const want = d.force || (playing && near(d.cx, d.cz, reach)) ? 1 : 0;
      if (want && d.open < 0.02 && playing) audio.door();
      const prev = d.open;
      d.open += clamp(want - d.open, -dt * 0.8, dt * 0.8);
      d.pivot.rotation.y = ease(d.open) * d.angle;
      if (prev !== d.open) moving = true;
    }
    const sl = this.house.slider;
    const dx = this.camera.position.x - clamp(this.camera.position.x, 8.15, 10.45);
    const want = playing && Math.hypot(dx, this.camera.position.z - 5.05) < 1.8 ? 1 : 0;
    if (want && sl.open < 0.02) audio.slide();
    const prev = sl.open;
    sl.open += clamp(want - sl.open, -dt * 0.9, dt * 0.9);
    for (const p of sl.panels) p.obj.position.x = p.x + p.dx * ease(sl.open);
    if (moving || prev !== sl.open) this.renderer.shadowMap.needsUpdate = true;
  }

  /* ───────────────────────── interaction ───────────────────────── */
  private owner(o: THREE.Object3D | null) {
    while (o && !o.userData.interact) o = o.parent;
    return o;
  }

  private cast(ndc: THREE.Vector2, far: number) {
    this.ray.setFromCamera(ndc, this.camera);
    this.ray.far = far;
    const hits = this.ray.intersectObjects(this.scene.children.filter((c) => c !== this.sky.group && c !== this.particles.group && c !== this.drawing && c !== this.sheet), true);
    for (const h of hits) {
      const o = h.object;
      if (o.userData.ignoreRay || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine) continue;
      const own = this.owner(o);
      if (own) return own;
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && (mat.transparent || mat.visible === false)) continue;
      return null; // something solid is in the way
    }
    return null;
  }

  private findFocus() {
    let found = this.cast(new THREE.Vector2(0, 0), 4.0);
    if (!found) {
      // forgiving fallback: the closest memory roughly in front of you
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      let best = 0.78;
      const p = new THREE.Vector3();
      for (const o of this.house.interactives) {
        o.getWorldPosition(p);
        const to = p.clone().sub(this.camera.position);
        const flat = Math.hypot(to.x, to.z);
        if (flat > 2.5) continue;
        const dot = (to.x * dir.x + to.z * dir.z) / (flat * Math.hypot(dir.x, dir.z) || 1);
        if (dot > best) {
          const n = p.clone().project(this.camera);
          if (this.cast(new THREE.Vector2(clamp(n.x, -1, 1), clamp(n.y, -1, 1)), 4.0) === o) {
            best = dot;
            found = o;
          }
        }
      }
    }
    return found;
  }

  /** Forgiving raycast for finger taps — checks center plus a tiny 4-point cross. */
  private castTap(ndc: THREE.Vector2, touch: boolean) {
    const direct = this.cast(ndc, 6.2);
    if (direct || !touch) return direct;
    const d = 0.036;
    for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      const hit = this.cast(new THREE.Vector2(clamp(ndc.x + ox, -1, 1), clamp(ndc.y + oy, -1, 1)), 6.2);
      if (hit) return hit;
    }
    return null;
  }

  private setFocus(o: THREE.Object3D | null) {
    if (o === this.focus) return;
    this.focus = o;
    this.ev.onFocus(o ? (o.userData.interact as Interact).label : null);
  }

  interact(target: THREE.Object3D | null = this.focus) {
    if (!this.inputEnabled || !target) return;
    audio.click();
    this.ev.onInteract(target.userData.interact as Interact);
  }

  setJoystick(x: number, y: number) {
    this.joy = { x, y };
  }

  private bind() {
    const el = this.renderer.domElement;
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K | string, fn: (e: never) => void) => {
      t.addEventListener(type, fn as EventListener);
      this.cleanup.push(() => t.removeEventListener(type, fn as EventListener));
    };
    on(window, "resize", () => this.resize());
    on(window, "orientationchange", () => window.setTimeout(() => this.resize(), 180));
    on(el, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      this.ev.onLowPerf();
    });
    on(window, "keydown", (e: KeyboardEvent) => {
      if (!this.inputEnabled) return;
      if (e.code.startsWith("Arrow")) e.preventDefault();
      if (e.code === "KeyE" && !e.repeat) this.interact();
      this.keys.add(e.code);
    });
    on(window, "keyup", (e: KeyboardEvent) => this.keys.delete(e.code));
    on(window, "blur", () => this.keys.clear());
    on(el, "pointerdown", (e: PointerEvent) => {
      if (!this.inputEnabled || this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      if (document.pointerLockElement !== el) el.setPointerCapture?.(e.pointerId);
    });
    const turn = (dx: number, dy: number, s: number) => {
      if (this.mode === "guided") {
        this.look.yaw += dx * s;
        this.look.pitch = clamp(this.look.pitch + dy * s, -0.8, 0.8);
      } else {
        this.yaw += dx * s;
        this.pitch = clamp(this.pitch + dy * s, -1.2, 1.2);
      }
    };
    on(el, "pointermove", (e: PointerEvent) => {
      if (!this.inputEnabled) return;
      if (document.pointerLockElement === el) {
        turn(-e.movementX, -e.movementY, 0.0022);
        return;
      }
      if (this.drag && this.drag.id === e.pointerId) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        turn(dx, dy, e.pointerType === "touch" ? 0.0052 : 0.0042);
      } else if (e.pointerType === "mouse" && e.timeStamp - this.hoverAt > 90) {
        this.hoverAt = e.timeStamp;
        el.style.cursor = this.cast(this.ndc(e), 5) ? "pointer" : "grab";
      }
    });
    on(el, "pointerup", (e: PointerEvent) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      const isTouchPtr = e.pointerType === "touch";
      if (!this.inputEnabled || d.moved > (isTouchPtr ? 16 : 8)) return;
      if (document.pointerLockElement === el) {
        this.interact();
        return;
      }
      const hit = this.castTap(this.ndc(e), isTouchPtr);
      if (hit) this.interact(hit);
      else if (e.pointerType === "mouse" && this.mode === "free") {
        try {
          const r = el.requestPointerLock() as unknown as Promise<void> | undefined;
          r?.catch?.(() => undefined);
        } catch {
          /* pointer lock unavailable — drag to look still works */
        }
      }
    });
    on(el, "pointercancel", (e: PointerEvent) => {
      if (this.drag?.id === e.pointerId) this.drag = null;
    });
    on(document, "pointerlockchange", () => {
      if (document.pointerLockElement) return;
      if (!this.expectUnlock && this.inputEnabled) this.ev.onPointerUnlock();
      this.expectUnlock = false;
    });
  }

  private ndc(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.mode === "free" || this.mode === "guided") this.camera.fov = w / h < 1 ? 76 : 62;
    else this.camera.fov = w / h < 1 ? 68 : 55;
    this.camera.updateProjectionMatrix();
  }

  /* ───────────────────────── celebration ───────────────────────── */
  focusFinalDoor() {
    this.bake();
    this.mode = "idle";
    this.poseFrom("door");
    this.ev.onTour(null);
  }

  shake(strength: number) {
    this.shakeAmt = strength;
  }

  celebrate() {
    this.bake();
    this.mode = "celebration";
    this.celebrationT = 0;
    this.fwTimer = 0.8;
    this.ev.onTour(null);
    this.lightCandles();
    this.resize();
  }

  get candlesLit() {
    return this.house.flames.some((f) => f.lit);
  }

  lightCandles() {
    this.blowing = -1;
    this.house.flames.forEach((f) => {
      f.lit = true;
      f.group.visible = true;
      f.group.scale.setScalar(1);
    });
  }

  blowCandles() {
    if (this.blowing >= 0 || !this.candlesLit) return false;
    this.blowing = 0;
    audio.blow();
    return true;
  }

  private updateCake(dt: number) {
    const flames = this.house.flames;
    // the "54" candles always turn to face you, so they never read backwards
    this.house.numerals.rotation.y = Math.atan2(this.camera.position.x - 9.6, this.camera.position.z - 8.65);
    if (this.blowing >= 0) {
      this.blowing += dt;
      flames.forEach((f, i) => {
        const at = 0.45 + ((i * 7) % flames.length) * 0.08;
        if (f.lit && this.blowing > at) {
          f.lit = false;
          f.group.visible = false;
          const p = new THREE.Vector3();
          f.group.getWorldPosition(p);
          this.particles.smoke(p.x, p.y + 0.03, p.z);
        }
      });
      if (!this.candlesLit) {
        this.blowing = -1;
        this.particles.confetti(9.6, 1.7, 8.65, 180, 0.6);
        audio.birthdayTune();
      }
    }
    let lit = 0;
    flames.forEach((f, i) => {
      if (!f.lit) return;
      lit++;
      const lean = this.blowing >= 0 ? Math.min(1, this.blowing * 2.5) : 0;
      f.group.rotation.z = Math.sin(this.time * 9 + i) * 0.08 + lean * (0.8 + Math.sin(this.time * 34 + i) * 0.3);
      f.group.scale.set(1, 1 + Math.sin(this.time * 13 + i * 2.1) * 0.12, 1);
    });
    this.house.candleLight.intensity = (lit / flames.length) * (1.7 + Math.sin(this.time * 11) * 0.15);
  }

  private updateCelebration(dt: number) {
    this.celebrationT += dt;
    const t = this.celebrationT;
    const k = ease(clamp(t / 7));
    const portrait = this.camera.aspect < 1;
    const sway = Math.sin(t * 0.14);
    this.camera.position.set(9.4 + sway * 1.3 * k, THREE.MathUtils.lerp(1.6, 2.25, k), THREE.MathUtils.lerp(10.1, portrait ? 14.4 : 12.9, k));
    this.camera.lookAt(9.5 + sway * 0.2, THREE.MathUtils.lerp(1.3, portrait ? 3.2 : 2.9, k), THREE.MathUtils.lerp(8.65, 4, k));
    this.fwTimer -= dt;
    if (this.fwTimer <= 0 && t > 1) {
      this.particles.firework();
      if (t < 25 && Math.random() > 0.5) this.particles.firework();
      audio.firework();
      this.fwTimer = t < 20 ? 0.8 + Math.random() * 0.7 : 1.8 + Math.random() * 1.6;
    }
    if (t > 0.4 && t - dt <= 0.4) this.particles.confetti(9.5, 2.6, 9.4, 300, 1.3);
  }

  /* ───────────────────────── frame loop ───────────────────────── */
  private monitor(dt: number) {
    if (this.mode === "reveal" || document.hidden || this.fps.level > 2) return;
    this.fps.frames++;
    this.fps.time += dt;
    if (this.fps.time < 4) return;
    const rate = this.fps.frames / this.fps.time;
    this.fps.frames = 0;
    this.fps.time = 0;
    if (rate >= 30) return;
    if (this.fps.level === 0) this.renderer.setPixelRatio(1);
    else if (this.fps.level === 1) {
      this.renderer.setPixelRatio(0.75);
      this.moon.castShadow = false;
    } else if (rate < 14) this.ev.onLowPerf();
    this.fps.level++;
    this.resize();
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, Math.max(0, raw));
    this.last = now;
    if (!this.active) return;
    this.time += dt;
    this.monitor(Math.min(raw, 0.5));

    if (this.mode === "reveal") this.updateReveal(Math.min(0.25, Math.max(0, raw)));
    else if (this.mode === "free") this.updateFree(dt);
    else if (this.mode === "guided") this.updateTour(dt);

    // the celebration follows the wall clock so it stays in step with the music
    const wall = Math.min(0.25, Math.max(0, raw));
    if (this.mode === "celebration") this.updateCelebration(wall);
    else if (this.mode !== "reveal") {
      this.shakeAmt *= Math.exp(-dt * 9);
      this.camera.position.copy(this.pos);
      this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
      if (this.shakeAmt > 0.0005) {
        this.camera.position.y += Math.sin(this.time * 60) * this.shakeAmt;
        this.camera.rotation.z = Math.sin(this.time * 47) * this.shakeAmt * 0.3;
      }
    }

    this.updateDoors(dt);
    this.updateCake(dt);
    this.particles.update(this.mode === "celebration" ? wall : dt);
    this.house.markers.forEach((m, i) => {
      m.obj.position.y = m.y + Math.sin(this.time * 2 + i) * 0.022;
      m.obj.rotation.y = this.time * 1.2;
    });
    this.house.balloons.forEach((b, i) => (b.position.y = Math.sin(this.time * 0.9 + i * 1.3) * 0.035));

    const playing = this.mode === "free" || this.mode === "guided";
    this.focusTimer += Math.min(0.2, Math.max(0, raw)); // real time, so slow devices stay responsive
    if (this.focusTimer > 0.12) {
      this.focusTimer = 0;
      if (playing && this.inputEnabled) {
        this.setFocus(this.findFocus());
        this.ev.onPose(this.pos.x, this.pos.z, this.yaw);
        const room = roomAt(this.pos.x, this.pos.z);
        if ((room?.id ?? null) !== this.roomId) {
          this.roomId = room?.id ?? null;
          this.ev.onRoom(room);
        }
      }
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.releasePointer();
    this.cleanup.forEach((f) => f());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
