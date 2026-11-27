/**
 * Vidyouth cinematic world (prototype, scenes 1-2).
 *
 * Our own Three.js scene in the spirit of an immersive scroll film:
 *   scene 1 - a silicon chip assembles from scattered die blocks above a foggy
 *             circuit-board landscape (on concentric glowing pedestal rings);
 *   scene 2 - the blocks fly apart into the segmented Vidyouth seal ring, a
 *             portal glow lights up and the seal forms as a particle sculpture.
 * Everything is generated in code (no external models). `update(p)` takes the
 * scroll progress 0..1; the camera flies along a spline driven by it.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export type Quality = "high" | "low";

const NAVY = 0x050b17;
const FOG = 0x081a31;
const CYAN = new THREE.Color("#38bdf8");
const ICE = new THREE.Color("#a5f3fc");

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Deterministic pseudo-random so every visit builds the same world.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Procedural circuit-board texture: right-angle traces, vias and pads. */
function circuitTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  const r = rng(7);
  const cell = size / 64;
  g.lineCap = "round";
  for (let i = 0; i < 520; i++) {
    let x = Math.floor(r() * 64) * cell;
    let y = Math.floor(r() * 64) * cell;
    const lw = r() < 0.15 ? cell * 0.28 : cell * 0.12;
    g.strokeStyle = `rgba(56,189,248,${0.25 + r() * 0.6})`;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(x, y);
    const segs = 2 + Math.floor(r() * 4);
    for (let s = 0; s < segs; s++) {
      const len = (2 + Math.floor(r() * 7)) * cell;
      const dir = Math.floor(r() * 4);
      if (dir === 0) x += len; else if (dir === 1) x -= len; else if (dir === 2) y += len; else y -= len;
      g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = `rgba(165,243,252,${0.5 + r() * 0.5})`;
    g.beginPath();
    g.arc(x, y, cell * (0.22 + r() * 0.2), 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Sample the seal image into a point cloud (bright, opaque pixels). */
function sealPoints(img: HTMLImageElement, count: number, width: number): Float32Array {
  const S = 220;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data;
  const pts: number[] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const a = d[i + 3], lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      const dx = x - S / 2, dy = y - S / 2;
      if (a > 140 && dx * dx + dy * dy < (S * 0.48) ** 2 && lum < 120) pts.push(x, y);
    }
  }
  const out = new Float32Array(count * 3);
  const r = rng(11);
  for (let k = 0; k < count; k++) {
    const j = Math.floor(r() * (pts.length / 2)) * 2;
    out[k * 3] = ((pts[j] ?? S / 2) / S - 0.5) * width + (r() - 0.5) * 0.02;
    out[k * 3 + 1] = -((pts[j + 1] ?? S / 2) / S - 0.5) * width + (r() - 0.5) * 0.02;
    out[k * 3 + 2] = (r() - 0.5) * 0.35;
  }
  return out;
}

export interface World {
  update(p: number, time: number, pointer: { x: number; y: number }): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

export function createWorld(canvas: HTMLCanvasElement, quality: Quality, sealImg: HTMLImageElement | null): World {
  const hi = quality === "high";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: hi, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hi ? 2 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NAVY);
  scene.fog = new THREE.FogExp2(FOG, 0.028);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

  // ── Lights ────────────────────────────────────────────────────────────────
  scene.add(new THREE.HemisphereLight(0x9cc9ff, NAVY, 0.55));
  const key = new THREE.DirectionalLight(0xcfe9ff, 1.3);
  key.position.set(-12, 20, 10);
  scene.add(key);
  const coreLight = new THREE.PointLight(CYAN, 0, 30, 1.6);
  coreLight.position.set(0, 2, 0);
  scene.add(coreLight);

  // ── Circuit landscape with soft hills (flat in the middle) ────────────────
  const traces = circuitTexture(hi ? 2048 : 1024);
  const groundGeo = new THREE.PlaneGeometry(220, 220, hi ? 220 : 120, hi ? 220 : 120);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const d = Math.sqrt(x * x + z * z);
    const hills = (Math.sin(x * 0.11) * Math.cos(z * 0.09) + Math.sin(x * 0.043 + z * 0.05) * 1.6) * 2.4;
    gp.setY(i, hills * smooth(14, 40, d) - 0.2);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      color: 0x08142a, roughness: 0.85, metalness: 0.2,
      emissive: CYAN, emissiveMap: traces, emissiveIntensity: 0.55,
    }),
  );
  scene.add(ground);

  // Concentric pedestal rings under the chip
  const pedestal = new THREE.Group();
  const ringMats: THREE.MeshBasicMaterial[] = [];
  [3.2, 4.6, 6.2, 8.2].forEach((rad, i) => {
    const m = new THREE.MeshBasicMaterial({ color: i % 2 ? ICE : CYAN, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    ringMats.push(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + (i === 0 ? 0.08 : 0.045), 160), m);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02 + i * 0.002;
    pedestal.add(ring);
  });
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.15, 3.3, 0.18, 96),
    new THREE.MeshStandardMaterial({ color: 0x0c1c36, roughness: 0.4, metalness: 0.7, emissive: CYAN, emissiveIntensity: 0.05 }),
  );
  disc.position.y = 0.09;
  pedestal.add(disc);
  scene.add(pedestal);

  // ── Chip: substrate + die blocks (instanced) + pins ───────────────────────
  const chip = new THREE.Group();
  const substrate = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.22, 5.4),
    new THREE.MeshStandardMaterial({ color: 0x0a1426, roughness: 0.35, metalness: 0.85, emissive: CYAN, emissiveIntensity: 0.02 }),
  );
  substrate.position.y = 0.4;
  chip.add(substrate);

  const N = 10, COUNT = N * N;
  const blockGeo = new THREE.BoxGeometry(0.44, 0.2, 0.44);
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x15304f, roughness: 0.3, metalness: 0.75, emissive: CYAN, emissiveIntensity: 0.18 });
  const blocks = new THREE.InstancedMesh(blockGeo, blockMat, COUNT);
  blocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chip.add(blocks);

  const r = rng(3);
  const chipPos: THREE.Vector3[] = [], scatter: THREE.Vector3[] = [], ringPos: THREE.Vector3[] = [];
  const scatterRot: THREE.Euler[] = [], ringRot: THREE.Euler[] = [], ringScale: number[] = [], delay: number[] = [];
  const RING_Y = 6.4;
  // Segmented seal ring: three concentric rings with gaps (arc segments).
  const ringSpec = [{ rad: 2.6, n: 22 }, { rad: 3.7, n: 34 }, { rad: 4.8, n: 44 }];
  const ringSlots: { a: number; rad: number; len: number }[] = [];
  ringSpec.forEach(({ rad, n }, ri) => {
    const gaps = [0.12, 0.33, 0.58, 0.8].map((g) => g + ri * 0.07);
    for (let k = 0; k < n; k++) {
      const u = k / n;
      if (gaps.some((g) => Math.abs(u - (g % 1)) < 0.018)) { ringSlots.push({ a: u * Math.PI * 2, rad: rad + 30, len: 0 }); continue; }
      ringSlots.push({ a: u * Math.PI * 2, rad, len: (2 * Math.PI * rad) / n });
    }
  });
  for (let i = 0; i < COUNT; i++) {
    const gx = (i % N) - (N - 1) / 2, gz = Math.floor(i / N) - (N - 1) / 2;
    chipPos.push(new THREE.Vector3(gx * 0.48, 0.62, gz * 0.48));
    const th = r() * Math.PI * 2, ph = 0.3 + r() * 1.0, rad = 9 + r() * 16;
    scatter.push(new THREE.Vector3(Math.cos(th) * Math.sin(ph) * rad, 3 + Math.cos(ph) * rad * 0.6 + r() * 6, Math.sin(th) * Math.sin(ph) * rad));
    scatterRot.push(new THREE.Euler(r() * 6, r() * 6, r() * 6));
    const slot = ringSlots[i % ringSlots.length];
    ringPos.push(new THREE.Vector3(Math.cos(slot.a) * slot.rad, RING_Y + Math.sin(slot.a) * slot.rad, 0));
    // tilt the block to face the camera (X), then turn it along the ring tangent (Z)
    ringRot.push(new THREE.Euler(Math.PI / 2, 0, slot.a + Math.PI / 2, "ZYX"));
    ringScale.push(slot.len ? Math.max(1, slot.len / 0.44) * 0.92 : 0.001);
    const cx = Math.abs(gx) + Math.abs(gz);
    delay.push(clamp01(cx / 10) * 0.45 + r() * 0.12);
  }

  const pinMat = new THREE.MeshStandardMaterial({ color: 0x9fb4c8, roughness: 0.25, metalness: 1, emissive: CYAN, emissiveIntensity: 0.0 });
  const PINS = 14;
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.06, 0.5), pinMat, PINS * 4);
  const tmp = new THREE.Object3D();
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < PINS; k++) {
      const off = (k - (PINS - 1) / 2) * 0.34;
      tmp.position.set(s < 2 ? off : (s === 2 ? 1 : -1) * 2.92, 0.34, s < 2 ? (s === 0 ? 1 : -1) * 2.92 : off);
      tmp.rotation.set(0, s < 2 ? 0 : Math.PI / 2, 0);
      tmp.updateMatrix();
      pins.setMatrixAt(s * PINS + k, tmp.matrix);
    }
  }
  chip.add(pins);
  scene.add(chip);

  // Portal ring (lights up for the seal)
  const portalMat = new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const portal = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.05, 16, 220), portalMat);
  portal.position.y = RING_Y;
  scene.add(portal);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(5.3, 6.4, 160),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  halo.position.y = RING_Y;
  scene.add(halo);

  // ── Seal particle sculpture ───────────────────────────────────────────────
  const SEAL_N = hi ? 9000 : 4000;
  const sealTarget = sealImg ? sealPoints(sealImg, SEAL_N, 4.2) : new Float32Array(SEAL_N * 3);
  const sealFrom = new Float32Array(SEAL_N * 3);
  const rs = rng(21);
  for (let k = 0; k < SEAL_N; k++) {
    const th = rs() * Math.PI * 2, ph = Math.acos(2 * rs() - 1), rad = 6 + rs() * 10;
    sealFrom[k * 3] = Math.sin(ph) * Math.cos(th) * rad;
    sealFrom[k * 3 + 1] = Math.cos(ph) * rad * 0.6;
    sealFrom[k * 3 + 2] = Math.sin(ph) * Math.sin(th) * rad;
  }
  const sealGeo = new THREE.BufferGeometry();
  const sealPos = new Float32Array(SEAL_N * 3);
  sealGeo.setAttribute("position", new THREE.BufferAttribute(sealPos, 3));
  const sealMat = new THREE.PointsMaterial({ color: ICE, size: hi ? 0.035 : 0.05, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  const seal = new THREE.Points(sealGeo, sealMat);
  seal.position.y = RING_Y;
  scene.add(seal);

  // ── Drifting dust ─────────────────────────────────────────────────────────
  const DUST = hi ? 2600 : 1100;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(DUST * 3);
  const rd = rng(5);
  for (let k = 0; k < DUST; k++) { dp[k * 3] = (rd() - 0.5) * 70; dp[k * 3 + 1] = rd() * 22; dp[k * 3 + 2] = (rd() - 0.5) * 70; }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: hi ? 0.05 : 0.07, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ── Camera path ───────────────────────────────────────────────────────────
  const camCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 26, 38),
    new THREE.Vector3(14, 12, 20),
    new THREE.Vector3(10, 6.5, 11),
    new THREE.Vector3(-8, 5.5, 10),
    new THREE.Vector3(-3, 6.8, 15),
    new THREE.Vector3(0, 6.6, 14.5),
    new THREE.Vector3(0, 6.5, 11.5),
  ]);
  const lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.6, 0),
    new THREE.Vector3(0, 0.7, 0),
    new THREE.Vector3(0, 1.6, 0),
    new THREE.Vector3(0, 4.8, 0),
    new THREE.Vector3(0, 6.4, 0),
    new THREE.Vector3(0, 6.4, 0),
  ]);

  // ── Post-processing (bloom on every device: the glow is part of the look) ─
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), hi ? 0.8 : 0.7, 0.5, 0.32);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const v = new THREE.Vector3(), look = new THREE.Vector3(), sc = new THREE.Vector3();

  function update(p: number, time: number, pointer: { x: number; y: number }) {
    const assemble = smooth(0.03, 0.34, p);
    const toRing = smooth(0.42, 0.7, p);
    const sealIn = smooth(0.62, 0.9, p);

    for (let i = 0; i < COUNT; i++) {
      const ta = easeInOut(clamp01((assemble - delay[i] * 0.6) / 0.62));
      const tr = easeInOut(clamp01((toRing - delay[i] * 0.45) / 0.7));
      v.copy(scatter[i]).lerp(chipPos[i], ta);
      v.y += Math.sin(ta * Math.PI) * 1.2;
      if (tr > 0) {
        const from = v.clone();
        v.copy(from).lerp(ringPos[i], tr);
        v.y += Math.sin(tr * Math.PI) * 2.5;
      }
      qa.setFromEuler(scatterRot[i]);
      qb.identity();
      q.slerpQuaternions(qa, qb, ta);
      if (tr > 0) { qa.setFromEuler(ringRot[i]); q.slerp(qa, tr); }
      const sl = 1 + (ringScale[i] - 1) * tr;
      // spare blocks (ring gaps) shrink away on every axis; ring blocks stretch along the arc
      const gone = tr > 0 && ringScale[i] < 0.01 ? Math.max(0.0001, 1 - tr * 1.6) : 1;
      sc.set(gone < 1 ? gone : sl, gone, gone);
      tmp.position.copy(v);
      tmp.quaternion.copy(q);
      tmp.scale.copy(sc);
      tmp.updateMatrix();
      blocks.setMatrixAt(i, tmp.matrix);
    }
    blocks.instanceMatrix.needsUpdate = true;
    blockMat.emissiveIntensity = 0.16 + assemble * 0.3 - toRing * 0.22;

    // chip shell fades as its blocks leave
    const shell = clamp01(assemble * 1.4) * (1 - toRing);
    (substrate.material as THREE.MeshStandardMaterial).opacity = shell;
    (substrate.material as THREE.MeshStandardMaterial).transparent = shell < 1;
    substrate.visible = shell > 0.01;
    pins.visible = shell > 0.01;
    pinMat.emissiveIntensity = 0.6 * smooth(0.25, 0.36, p) * (1 - toRing);
    coreLight.intensity = 18 * assemble * (1 - toRing * 0.6);

    ringMats.forEach((m, i) => {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 - i * 0.9);
      m.opacity = (0.15 + 0.5 * assemble) * (0.55 + 0.45 * pulse) * (1 - toRing * 0.5);
    });

    portalMat.opacity = smooth(0.55, 0.75, p) * (0.55 + 0.2 * Math.sin(time * 2.2));
    (halo.material as THREE.MeshBasicMaterial).opacity = smooth(0.58, 0.8, p) * 0.07;
    portal.rotation.z = time * 0.08;

    sealMat.opacity = sealIn * 0.85;
    const se = easeInOut(sealIn);
    for (let k = 0; k < SEAL_N; k++) {
      const w = Math.sin(time * 1.3 + k * 0.37) * 0.015 * se;
      sealPos[k * 3] = sealFrom[k * 3] + (sealTarget[k * 3] - sealFrom[k * 3]) * se + w;
      sealPos[k * 3 + 1] = sealFrom[k * 3 + 1] + (sealTarget[k * 3 + 1] - sealFrom[k * 3 + 1]) * se + w;
      sealPos[k * 3 + 2] = sealFrom[k * 3 + 2] + (sealTarget[k * 3 + 2] - sealFrom[k * 3 + 2]) * se;
    }
    sealGeo.attributes.position.needsUpdate = true;
    seal.rotation.y = Math.sin(time * 0.35) * 0.12 * se;

    dust.rotation.y = time * 0.01;
    dust.position.y = Math.sin(time * 0.2) * 0.4;

    const cp = easeInOut(clamp01(p));
    camCurve.getPointAt(cp, camera.position);
    lookCurve.getPointAt(cp, look);
    camera.position.x += pointer.x * 0.6;
    camera.position.y += pointer.y * 0.35;
    camera.lookAt(look);

    composer.render();
  }

  function resize(w: number, h: number) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(hi ? w : w / 2, hi ? h : h / 2);
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 42; // portrait phones see more of the scene
    camera.updateProjectionMatrix();
  }

  function dispose() {
    composer.dispose();
    renderer.dispose();
    traces.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
  }

  return { update, resize, dispose };
}
