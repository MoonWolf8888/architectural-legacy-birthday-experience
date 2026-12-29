import * as THREE from "three";
import { rng } from "./textures";

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,.7)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Night sky dome with stars and a soft moon. `uniforms.mixv` fades it in. */
export function createSky() {
  const group = new THREE.Group();
  const uniforms = { mixv: { value: 0 } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(180, 32, 20),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform float mixv; varying vec3 p;
        void main(){
          float h = normalize(p).y;
          vec3 top = vec3(0.012,0.022,0.060);
          vec3 mid = vec3(0.045,0.075,0.165);
          vec3 hor = vec3(0.230,0.150,0.190);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h));
          c = mix(c, top, smoothstep(0.18, 0.65, h));
          gl_FragColor = vec4(c, mixv);
          #include <colorspace_fragment>
        }`,
    })
  );
  dome.renderOrder = -10;
  group.add(dome);

  const r = rng(1972);
  const pos: number[] = [];
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2;
    const y = 0.06 + r() * 0.94;
    const s = Math.sqrt(1 - y * y);
    pos.push(Math.cos(a) * s * 170, y * 170, Math.sin(a) * s * 170);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
  group.add(new THREE.Points(geo, starMat));
  const moonMat = new THREE.SpriteMaterial({ map: dotTexture(), color: 0xe8eeff, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const moon = new THREE.Sprite(moonMat);
  moon.position.set(-70, 70, -110);
  moon.scale.setScalar(14);
  group.add(moon);

  return {
    group,
    set(k: number) {
      uniforms.mixv.value = k;
      starMat.opacity = k * 0.85;
      moonMat.opacity = k;
    },
  };
}

interface Burst {
  points: THREE.Points;
  vel: Float32Array;
  base: Float32Array;
  age: number;
  life: number;
  gravity: number;
  drag: number;
  flutter: boolean;
}

/** Fireworks, confetti and candle smoke. */
export class Particles {
  group = new THREE.Group();
  private tex = dotTexture();
  private bursts: Burst[] = [];
  private pending: { at: number; fn: () => void }[] = [];
  private time = 0;

  private spawn(n: number, size: number, life: number, gravity: number, drag: number, additive: boolean, init: (i: number, p: THREE.Vector3, v: THREE.Vector3, c: THREE.Color) => void, flutter = false) {
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      init(i, p, v, c);
      pos.set([p.x, p.y, p.z], i * 3);
      vel.set([v.x, v.y, v.z], i * 3);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size,
      map: this.tex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.group.add(points);
    this.bursts.push({ points, vel, base: col.slice(), age: 0, life, gravity, drag, flutter });
  }

  firework() {
    const x = -1 + Math.random() * 19;
    const y = 6.5 + Math.random() * 4.5;
    const z = -8 + Math.random() * 7;
    const hues = [0.11, 0.09, 0.55, 0.96, 0.13, 0.5];
    const hue = hues[Math.floor(Math.random() * hues.length)];
    this.spawn(1, 0.35, 0.85, 0, 0, true, (_, p, v, c) => {
      p.set(x, 0.5, z);
      v.set(0, (y - 0.5) / 0.85, 0);
      c.setRGB(1, 0.8, 0.5);
    });
    this.pending.push({
      at: this.time + 0.85,
      fn: () => {
        const speed = 3.2 + Math.random() * 1.8;
        this.spawn(260, 0.2, 2.3, 1.5, 1.35, true, (i, p, v, c) => {
          p.set(x, y, z);
          v.randomDirection().multiplyScalar(speed * (i % 5 === 0 ? 0.55 : 0.92 + Math.random() * 0.12));
          c.setHSL(i % 5 === 0 ? 0.12 : hue, 0.85, 0.55 + Math.random() * 0.2);
        });
      },
    });
  }

  confetti(x: number, y: number, z: number, n = 220, spread = 1) {
    const cols = [0xe2be78, 0x6fd6f2, 0xf5efe2, 0xffa552, 0x3c5da8];
    this.spawn(
      n,
      0.055,
      4,
      1.6,
      1.6,
      false,
      (i, p, v, c) => {
        p.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
        v.set((Math.random() - 0.5) * 3 * spread, 1.4 + Math.random() * 2.4, (Math.random() - 0.5) * 3 * spread);
        c.setHex(cols[i % cols.length]);
      },
      true
    );
  }

  smoke(x: number, y: number, z: number) {
    this.spawn(9, 0.07, 2, -0.15, 1, false, (_, p, v, c) => {
      p.set(x, y, z);
      v.set((Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.25, (Math.random() - 0.5) * 0.12);
      c.setRGB(0.45, 0.45, 0.5);
    });
  }

  update(dt: number) {
    this.time += dt;
    for (let i = this.pending.length - 1; i >= 0; i--)
      if (this.pending[i].at <= this.time) {
        this.pending[i].fn();
        this.pending.splice(i, 1);
      }
    for (let b = this.bursts.length - 1; b >= 0; b--) {
      const bu = this.bursts[b];
      bu.age += dt;
      const geo = bu.points.geometry;
      const pos = geo.attributes.position.array as Float32Array;
      const k = Math.exp(-bu.drag * dt);
      for (let i = 0; i < pos.length; i += 3) {
        bu.vel[i] *= k;
        bu.vel[i + 1] = bu.vel[i + 1] * k - bu.gravity * dt;
        bu.vel[i + 2] *= k;
        const fl = bu.flutter ? Math.sin(this.time * 7 + i) * 0.006 : 0;
        pos[i] += bu.vel[i] * dt + fl;
        pos[i + 1] += bu.vel[i + 1] * dt;
        pos[i + 2] += bu.vel[i + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      (bu.points.material as THREE.PointsMaterial).opacity = Math.min(1, (1 - bu.age / bu.life) * 1.8);
      if (bu.age >= bu.life) {
        this.group.remove(bu.points);
        geo.dispose();
        (bu.points.material as THREE.Material).dispose();
        this.bursts.splice(b, 1);
      }
    }
  }

  clear() {
    this.pending = [];
    for (const b of this.bursts) b.age = b.life;
    this.update(0);
  }
}
