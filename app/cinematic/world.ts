/**
 * Vidyouth cinematic world — the whole scroll film, in our own Three.js code.
 *
 * Acts along a misty circuit-board corridor (camera flies -z):
 *   A  (z 0)     a premium chip (glossy package, glowing die, gold bond wires)
 *                assembles from die blocks; the blocks fly into the segmented
 *                seal ring while the particle swarm forms the Vidyouth seal
 *   B  (z -45)   three programme pedestals; the swarm becomes VLSI die ·
 *                embedded board · physical-design stack
 *   C  (z -70)   portal fly-through; the swarm becomes a globe with India lit,
 *                Hyderabad marked, partnership arcs
 *   D  (z -135)  the infinity flywheel in light (nodes light in order)
 *   E  (z -170)  an iridescent silicon wafer wrapped in a particle halo
 * One GPU swarm (swarm.ts) morphs through every act. Film look: bloom, fog
 * banks, light shafts, then grain / chromatic aberration / grading / vignette.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createSwarm, stageAt, GLOBE } from "./swarm";

export type Quality = "high" | "low";
export type LabelAnchor = { x: number; y: number; on: boolean };
export type WorldStats = { cam: [number, number, number]; particles: number; travel: number };

const NAVY = 0x050b17;
const FOG = 0x081a31;
const CYAN = new THREE.Color("#38bdf8");
const ICE = new THREE.Color("#a5f3fc");
const NEON = new THREE.Color("#4ade80");
const GOLD = new THREE.Color("#d9a92e");
const PROGRAM_COLORS = ["#38bdf8", "#34d399", "#a78bfa"];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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
    g.strokeStyle = `rgba(56,189,248,${0.25 + r() * 0.6})`;
    g.lineWidth = r() < 0.15 ? cell * 0.28 : cell * 0.12;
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
  tex.repeat.set(6, 11);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Die layout: standard-cell rows, macros and a power grid (emissive map). */
function dieTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#02060d";
  g.fillRect(0, 0, size, size);
  const r = rng(19);
  const row = size / 48;
  for (let y = 0; y < 48; y++) {
    let x = 0;
    while (x < size) {
      const w = row * (0.6 + r() * 3.5);
      g.fillStyle = `rgba(56,189,248,${0.08 + r() * 0.35})`;
      g.fillRect(x, y * row + 1, w - 1, row - 2);
      x += w;
    }
  }
  for (let k = 0; k < 7; k++) {
    const w = size * (0.12 + r() * 0.18), h = size * (0.1 + r() * 0.16);
    const x = r() * (size - w), y = r() * (size - h);
    g.fillStyle = "rgba(2,6,13,0.85)";
    g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(165,243,252,0.8)";
    g.lineWidth = size / 400;
    g.strokeRect(x, y, w, h);
  }
  g.strokeStyle = "rgba(165,243,252,0.35)";
  g.lineWidth = size / 500;
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo((i / 8) * size, 0); g.lineTo((i / 8) * size, size); g.stroke();
    g.beginPath(); g.moveTo(0, (i / 8) * size); g.lineTo(size, (i / 8) * size); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft cloud sprite for fog banks / light shafts. */
function softTexture(kind: "cloud" | "shaft"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  if (kind === "cloud") {
    const r = rng(33);
    for (let k = 0; k < 26; k++) {
      const x = 40 + r() * 176, y = 40 + r() * 176, rad = 30 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,0.22)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    }
  } else {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    const side = g.createLinearGradient(0, 0, 256, 0);
    side.addColorStop(0, "rgba(0,0,0,1)");
    side.addColorStop(0.5, "rgba(0,0,0,0)");
    side.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = side;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}

/** Film look: chromatic aberration, grading, vignette, grain (after tone mapping). */
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uCA: { value: 0.0015 }, uGrain: { value: 0.06 }, uVignette: { value: 0.42 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uCA, uGrain, uVignette; varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5; float r = dot(c, c);
      vec2 off = c * uCA * (0.4 + r * 2.5);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col * vec3(0.9, 1.02, 1.1), col * vec3(1.05, 1.0, 0.95), smoothstep(0.25, 0.85, l));
      col = (col - 0.5) * 1.07 + 0.5;
      col *= mix(1.0, 1.0 - uVignette, smoothstep(0.12, 0.75, r * 1.7));
      float n = fract(sin(dot(vUv * vec2(12.9898, 78.233) + fract(uTime) * 7.0, vec2(1.0))) * 43758.5453);
      col += (n - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export interface World {
  update(p: number, time: number, pointer: { x: number; y: number }): void;
  resize(w: number, h: number): void;
  /** Screen positions of the 15 flywheel nodes + hub (for HTML labels). */
  labels(): LabelAnchor[];
  stats(): WorldStats;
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
  let vw = 1, vh = 1;

  scene.add(new THREE.HemisphereLight(0x9cc9ff, NAVY, 0.55));
  const key = new THREE.DirectionalLight(0xcfe9ff, 1.3);
  key.position.set(-12, 20, 10);
  scene.add(key);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ── Ground: one long circuit corridor (flat along x≈0, hills to the sides) ─
  const traces = circuitTexture(hi ? 2048 : 1024);
  const groundGeo = new THREE.PlaneGeometry(220, 420, hi ? 200 : 110, hi ? 380 : 200);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, 0, -80);
  const gp = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const hills = (Math.sin(x * 0.11) * Math.cos(z * 0.09) + Math.sin(x * 0.043 + z * 0.05) * 1.6) * 2.4;
    gp.setY(i, hills * smooth(14, 40, Math.abs(x)) - 0.2);
  }
  groundGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x08142a, roughness: 0.85, metalness: 0.2, emissive: CYAN, emissiveMap: traces, emissiveIntensity: 0.55 })));

  const addMat = (color: THREE.ColorRepresentation, opacity = 0) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const tmp = new THREE.Object3D();

  // ── Atmosphere: drifting fog banks + soft light shafts ────────────────────
  const cloudTex = softTexture("cloud"), shaftTex = softTexture("shaft");
  const fogBanks: THREE.Mesh[] = [];
  const rf = rng(9);
  for (let k = 0; k < (hi ? 26 : 12); k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({ map: cloudTex, color: 0x3b6e9e, transparent: true, opacity: 0.05 + rf() * 0.05, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((rf() - 0.5) * 60, 0.6 + rf() * 2.4, 30 - rf() * 220);
    m.userData.speed = 0.15 + rf() * 0.3;
    scene.add(m);
    fogBanks.push(m);
  }
  const shafts: THREE.Mesh[] = [];
  [[-6, -2], [7, -38], [-8, -88], [6, -128], [-5, -166]].forEach(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 34),
      new THREE.MeshBasicMaterial({ map: shaftTex, color: i % 2 ? 0x7dd3fc : 0xa5f3fc, transparent: true, opacity: 0.055, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, 14, z);
    m.rotation.z = 0.32 * (i % 2 ? -1 : 1);
    scene.add(m);
    shafts.push(m);
  });

  // ═══ ACT A — premium chip → blocks fly into the seal ring ═══════════════
  const actA = new THREE.Group();
  scene.add(actA);
  const coreLight = new THREE.PointLight(CYAN, 0, 30, 1.6);
  coreLight.position.set(0, 2, 0);
  actA.add(coreLight);
  const ringMats: THREE.MeshBasicMaterial[] = [];
  [3.6, 4.9, 6.4, 8.4].forEach((rad, i) => {
    const m = addMat(i % 2 ? ICE : CYAN);
    ringMats.push(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + (i === 0 ? 0.08 : 0.045), 160), m);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02 + i * 0.002;
    actA.add(ring);
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.18, 96),
    new THREE.MeshStandardMaterial({ color: 0x0c1c36, roughness: 0.4, metalness: 0.7, emissive: CYAN, emissiveIntensity: 0.05 }));
  disc.position.y = 0.09;
  actA.add(disc);

  // Package: glossy rounded body, die window with glowing layout, gold wires + leads
  const chipShell = new THREE.Group();
  actA.add(chipShell);
  const pkgMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1322, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18, envMap: envTex, envMapIntensity: 0.9, transparent: true });
  const pkg = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.5, 6.2, 4, 0.14), pkgMat);
  pkg.position.y = 0.43;
  chipShell.add(pkg);
  const dieTex = dieTexture(hi ? 1024 : 512);
  const dieMat = new THREE.MeshStandardMaterial({ color: 0x0b1a2e, metalness: 0.6, roughness: 0.3, emissive: CYAN, emissiveMap: dieTex, emissiveIntensity: 0, envMap: envTex, transparent: true });
  const die = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 2.6), dieMat);
  die.position.y = 0.71;
  chipShell.add(die);
  const wireGeos: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 12; k++) {
      const t = -1.1 + (k / 11) * 2.2;
      const pts = [new THREE.Vector3(1.3, 0.74, t), new THREE.Vector3(1.85, 1.15, t * 1.35), new THREE.Vector3(2.45, 1.0, t * 1.75), new THREE.Vector3(2.92, 0.7, t * 2.05)];
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, hi ? 0.016 : 0.022, 6, false);
      g.rotateY((side * Math.PI) / 2);
      wireGeos.push(g);
    }
  }
  const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.26, envMap: envTex, envMapIntensity: 1.2, emissive: GOLD, emissiveIntensity: 0, transparent: true });
  const wires = new THREE.Mesh(mergeGeometries(wireGeos), goldMat);
  chipShell.add(wires);
  wireGeos.forEach((g) => g.dispose());
  const leads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.05, 0.6), goldMat, 16 * 4);
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 16; k++) {
      const off = (k - 7.5) * 0.36;
      tmp.position.set(s < 2 ? off : (s === 2 ? 1 : -1) * 3.35, 0.3, s < 2 ? (s === 0 ? 1 : -1) * 3.35 : off);
      tmp.rotation.set(0, s < 2 ? 0 : Math.PI / 2, 0);
      tmp.scale.set(1, 1, 1);
      tmp.updateMatrix();
      leads.setMatrixAt(s * 16 + k, tmp.matrix);
    }
  }
  chipShell.add(leads);

  // Die blocks that assemble onto the package, then fly into the seal ring
  const N = 10, COUNT = N * N;
  const blockMat = new THREE.MeshPhysicalMaterial({ color: 0x15304f, roughness: 0.25, metalness: 0.7, clearcoat: 0.6, envMap: envTex, envMapIntensity: 0.6, emissive: CYAN, emissiveIntensity: 0.18 });
  const blocks = new THREE.InstancedMesh(new RoundedBoxGeometry(0.44, 0.18, 0.44, 2, 0.04), blockMat, COUNT);
  blocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  actA.add(blocks);
  const r = rng(3);
  const chipPos: THREE.Vector3[] = [], scatter: THREE.Vector3[] = [], ringPos: THREE.Vector3[] = [];
  const scatterRot: THREE.Euler[] = [], ringRot: THREE.Euler[] = [], ringScale: number[] = [], delay: number[] = [];
  const RING_Y = 6.4;
  const ringSlots: { a: number; rad: number; len: number }[] = [];
  [{ rad: 2.6, n: 22 }, { rad: 3.7, n: 34 }, { rad: 4.8, n: 44 }].forEach(({ rad, n }, ri) => {
    const gaps = [0.12, 0.33, 0.58, 0.8].map((g) => g + ri * 0.07);
    for (let k = 0; k < n; k++) {
      const u = k / n;
      if (gaps.some((g) => Math.abs(u - (g % 1)) < 0.018)) { ringSlots.push({ a: u * Math.PI * 2, rad: rad + 30, len: 0 }); continue; }
      ringSlots.push({ a: u * Math.PI * 2, rad, len: (2 * Math.PI * rad) / n });
    }
  });
  for (let i = 0; i < COUNT; i++) {
    const gx = (i % N) - (N - 1) / 2, gz = Math.floor(i / N) - (N - 1) / 2;
    chipPos.push(new THREE.Vector3(gx * 0.48, 0.8, gz * 0.48));
    const th = r() * Math.PI * 2, ph = 0.3 + r() * 1.0, rad = 9 + r() * 16;
    scatter.push(new THREE.Vector3(Math.cos(th) * Math.sin(ph) * rad, 3 + Math.cos(ph) * rad * 0.6 + r() * 6, Math.sin(th) * Math.sin(ph) * rad));
    scatterRot.push(new THREE.Euler(r() * 6, r() * 6, r() * 6));
    const slot = ringSlots[i % ringSlots.length];
    ringPos.push(new THREE.Vector3(Math.cos(slot.a) * slot.rad, RING_Y + Math.sin(slot.a) * slot.rad, 0));
    // tilt the block to face the camera (X), then turn it along the ring tangent (Z)
    ringRot.push(new THREE.Euler(Math.PI / 2, 0, slot.a + Math.PI / 2, "ZYX"));
    ringScale.push(slot.len ? Math.max(1, slot.len / 0.44) * 0.92 : 0.001);
    delay.push(clamp01((Math.abs(gx) + Math.abs(gz)) / 10) * 0.45 + r() * 0.12);
  }
  const portalAMat = addMat(ICE);
  const portalA = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.05, 16, 220), portalAMat);
  portalA.position.y = RING_Y;
  actA.add(portalA);
  const haloMat = addMat(CYAN);
  const halo = new THREE.Mesh(new THREE.RingGeometry(5.3, 6.4, 160), haloMat);
  halo.position.y = RING_Y;
  actA.add(halo);

  // ═══ ACT B — programme pedestals (the swarm forms the sculptures) ════════
  const actB = new THREE.Group();
  actB.position.set(0, 0, -45);
  scene.add(actB);
  const pedRingMats: THREE.MeshBasicMaterial[] = [];
  PROGRAM_COLORS.forEach((hex, i) => {
    const g = new THREE.Group();
    g.position.set((i - 1) * 9, 0, 0);
    actB.add(g);
    const color = new THREE.Color(hex);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x0c1c36, roughness: 0.3, metalness: 0.75, clearcoat: 0.8, envMap: envTex, envMapIntensity: 0.6, emissive: color, emissiveIntensity: 0.06 }));
    ped.position.y = 0.12;
    g.add(ped);
    const ringMat = addMat(color);
    pedRingMats.push(ringMat);
    [2.9, 3.6].forEach((rad) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + 0.05, 128), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(ring);
    });
  });

  // ═══ ACT C — portal + globe furniture (marker, arcs) ═════════════════
  const actC = new THREE.Group();
  scene.add(actC);
  const portalCMats: THREE.MeshBasicMaterial[] = [];
  const portalRings: THREE.Mesh[] = [];
  ([[7.2, 0.09, ICE], [7.8, 0.04, CYAN], [8.6, 0.03, CYAN]] as [number, number, THREE.Color][]).forEach(([rad, tube, col]) => {
    const m = addMat(col);
    portalCMats.push(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 16, 240), m);
    ring.position.set(0, 5, -70);
    actC.add(ring);
    portalRings.push(ring);
  });
  const globe = new THREE.Group();
  globe.position.copy(GLOBE.pos);
  globe.rotation.copy(GLOBE.rot);
  actC.add(globe);
  const latLon = (lat: number, lon: number, rad: number) => {
    const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
    return new THREE.Vector3(Math.cos(a) * Math.sin(b) * rad, Math.sin(a) * rad, Math.cos(a) * Math.cos(b) * rad);
  };
  const hydPos = latLon(17.385, 78.4867, GLOBE.R * 1.012);
  const hydMat = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0 });
  const hyd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), hydMat);
  hyd.position.copy(hydPos);
  globe.add(hyd);
  const hydRingMat = addMat(NEON);
  const hydRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 48), hydRingMat);
  hydRing.position.copy(hydPos);
  hydRing.lookAt(hydPos.clone().multiplyScalar(2));
  globe.add(hydRing);
  const HUBS: [number, number][] = [[37.4, -122.0], [24.8, 121.0], [35.7, 139.7], [37.3, 127.0], [1.35, 103.8], [51.4, 5.5], [48.1, 11.6]];
  const arcMat = new THREE.LineBasicMaterial({ color: NEON, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs: THREE.Line[] = [];
  HUBS.forEach(([la, lo]) => {
    const a = hydPos.clone(), b = latLon(la, lo, GLOBE.R * 1.012);
    const mid = a.clone().add(b).normalize().multiplyScalar(GLOBE.R * (1.25 + a.distanceTo(b) / 30));
    const geo = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(80));
    geo.setDrawRange(0, 0);
    const line = new THREE.Line(geo, arcMat);
    globe.add(line);
    arcs.push(line);
  });

  // ═══ ACT D — infinity flywheel in light ═══════════════════════════════
  const actD = new THREE.Group();
  actD.position.set(0, 5, -135);
  scene.add(actD);
  const A = 11;
  const lem = (t: number, out = new THREE.Vector3()) => {
    const s = Math.sin(t), c = Math.cos(t), d = 1 + s * s;
    return out.set((A * c) / d, (A * s * c) / d, 0);
  };
  class Lem extends THREE.Curve<THREE.Vector3> {
    t0: number; t1: number;
    constructor(t0: number, t1: number) { super(); this.t0 = t0; this.t1 = t1; }
    getPoint(u: number, target = new THREE.Vector3()) { return lem(this.t0 + (this.t1 - this.t0) * u, target); }
  }
  const loopL = new Lem(Math.PI / 2, (3 * Math.PI) / 2), loopR = new Lem(-Math.PI / 2, Math.PI / 2);
  const tubeLMat = addMat("#3b82f6"), tubeRMat = addMat("#22c55e");
  actD.add(new THREE.Mesh(new THREE.TubeGeometry(loopL, 240, 0.07, 8, false), tubeLMat));
  actD.add(new THREE.Mesh(new THREE.TubeGeometry(loopR, 240, 0.07, 8, false), tubeRMat));
  const nodeT = [
    ...Array.from({ length: 7 }, (_, k) => (3 * Math.PI) / 2 - (k + 1) * (Math.PI / 8)),
    ...Array.from({ length: 8 }, (_, k) => Math.PI / 2 - (k + 1) * (Math.PI / 9)),
  ];
  const nodeColor = (i: number) => (i < 7 ? new THREE.Color("#38bdf8") : i === 7 || i === 13 ? NEON : new THREE.Color("#34d399"));
  const nodeMats: THREE.MeshBasicMaterial[] = [];
  const nodeMeshes: THREE.Object3D[] = [];
  nodeT.forEach((t, i) => {
    const m = new THREE.MeshBasicMaterial({ color: nodeColor(i), transparent: true, opacity: 0.25 });
    nodeMats.push(m);
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), m);
    lem(t, node.position);
    actD.add(node);
    nodeMeshes.push(node);
  });
  const hubMat = new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0.4 });
  const hubMesh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 32), hubMat);
  actD.add(hubMesh);
  nodeMeshes.push(hubMesh);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), pulseMat);
  actD.add(pulse);

  // ═══ ACT E — iridescent silicon wafer ═════════════════════════════════
  const actE = new THREE.Group();
  actE.position.set(0, 3.2, -170);
  scene.add(actE);
  const waferMat = new THREE.MeshPhysicalMaterial({
    color: 0x8aa3c2, metalness: 0.9, roughness: 0.2, envMap: envTex, envMapIntensity: 0.5,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 620], transparent: true, opacity: 0,
  });
  const wafer = new THREE.Group();
  actE.add(wafer);
  wafer.add(new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.12, 160), waferMat));
  const wdMat = new THREE.MeshPhysicalMaterial({ color: 0x1b3556, metalness: 0.8, roughness: 0.25, envMap: envTex, envMapIntensity: 0.45, iridescence: 0.8, emissive: CYAN, emissiveIntensity: 0.07, transparent: true, opacity: 0 });
  const dieSpots: THREE.Vector3[] = [];
  for (let x = -4.5; x <= 4.5; x += 0.62) for (let z = -4.5; z <= 4.5; z += 0.62) if (x * x + z * z < 4.55 * 4.55) dieSpots.push(new THREE.Vector3(x, 0.08, z));
  const wdies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.04, 0.56), wdMat, dieSpots.length);
  dieSpots.forEach((v, i) => { tmp.position.copy(v); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); wdies.setMatrixAt(i, tmp.matrix); });
  wafer.add(wdies);
  wafer.rotation.x = 0.55;
  const waferLight = new THREE.PointLight(0xbfe9ff, 0, 40, 1.5);
  waferLight.position.set(3, 8, 6);
  actE.add(waferLight);

  // ── The morphing swarm ────────────────────────────────────────────────────
  const swarm = createSwarm(hi ? 150000 : 45000, sealImg);
  swarm.uniforms.uSize.value = hi ? 1.25 : 1.6;
  scene.add(swarm.points);

  // ── Dust along the whole corridor ─────────────────────────────────────────
  const DUST = hi ? 4200 : 1800;
  const dp = new Float32Array(DUST * 3);
  const rd = rng(5);
  for (let k = 0; k < DUST; k++) { dp[k * 3] = (rd() - 0.5) * 70; dp[k * 3 + 1] = rd() * 22; dp[k * 3 + 2] = 40 - rd() * 250; }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: hi ? 0.05 : 0.07, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ── Camera keyframes [p, position, look-at]; eased Catmull-Rom between them
  const K: [number, number[], number[]][] = [
    [0.0, [0, 26, 38], [0, 0, 0]],
    [0.05, [14, 12, 20], [0, 0.6, 0]],
    [0.1, [10, 6.5, 11], [0, 0.7, 0]],
    [0.15, [-8, 5.5, 10], [0, 1.6, 0]],
    [0.2, [-3, 6.8, 15], [0, 4.8, 0]],
    [0.25, [0, 6.6, 14.5], [0, 6.4, 0]],
    [0.3, [0, 6.5, 11.5], [0, 6.4, 0]],
    [0.322, [0, 16.5, 2], [0, 6, -24]],
    [0.345, [0, 10.5, -14], [0, 3, -45]],
    [0.38, [-9, 5.2, -35], [-9, 2.4, -45]],
    [0.42, [0, 5.2, -35], [0, 2.4, -45]],
    [0.46, [9, 5.2, -35], [9, 2.4, -45]],
    [0.5, [0, 6, -54], [0, 5, -70]],
    [0.535, [0, 5, -71], [0, 5, -95]],
    [0.58, [0, 5.5, -79], [0, 5, -95]],
    [0.63, [5, 7, -81], [0, 5, -95]],
    [0.68, [-4, 4.5, -81.5], [0, 5, -95]],
    [0.72, [0, 6, -112], [0, 5, -135]],
    [0.76, [0, 5, -114], [0, 5, -135]],
    [0.82, [0, 5, -114], [0, 5, -135]],
    [0.86, [0, 7.5, -151], [0, 3.2, -170]],
    [0.91, [7, 8.5, -155], [0, 3.2, -170]],
    [0.96, [-6, 9, -155], [0, 3.2, -170]],
    [1.0, [0, 14, -147], [0, 3.2, -170]],
  ];
  const camPts = K.map((k) => new THREE.Vector3(...(k[1] as [number, number, number])));
  const lookPts = K.map((k) => new THREE.Vector3(...(k[2] as [number, number, number])));
  const cr = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, out: THREE.Vector3) => {
    const t2 = t * t, t3 = t2 * t;
    const f = (a: number, b: number, c: number, d: number) =>
      0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return out.set(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z));
  };
  const sample = (pts: THREE.Vector3[], p: number, out: THREE.Vector3) => {
    let i = 0;
    while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const t = smooth(0, 1, (p - K[i][0]) / (K[i + 1][0] - K[i][0]));
    return cr(pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)], t, out);
  };

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM_BASE = hi ? 0.8 : 0.7;
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM_BASE, 0.5, 0.32);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const film = new ShaderPass(FilmShader);
  composer.addPass(film);

  const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const v = new THREE.Vector3(), from = new THREE.Vector3(), look = new THREE.Vector3(), sc = new THREE.Vector3(), proj = new THREE.Vector3();
  const anchors: LabelAnchor[] = nodeMeshes.map(() => ({ x: 0, y: 0, on: false }));
  let lastP = 0, lastTravel = 0;

  function update(p: number, time: number, pointer: { x: number; y: number }) {
    lastP = p;
    // ── Act A (its own 0..1 clock over the first 30% of the film) ──
    const pa = clamp01(p / 0.3);
    actA.visible = p < 0.36;
    if (actA.visible) {
      const assemble = smooth(0.03, 0.34, pa), toRing = smooth(0.42, 0.7, pa);
      for (let i = 0; i < COUNT; i++) {
        const ta = easeInOut(clamp01((assemble - delay[i] * 0.6) / 0.62));
        const tr = easeInOut(clamp01((toRing - delay[i] * 0.45) / 0.7));
        v.copy(scatter[i]).lerp(chipPos[i], ta);
        v.y += Math.sin(ta * Math.PI) * 1.2;
        if (tr > 0) { from.copy(v); v.copy(from).lerp(ringPos[i], tr); v.y += Math.sin(tr * Math.PI) * 2.5; }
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
      const shell = clamp01(assemble * 1.6);
      pkgMat.opacity = shell;
      chipShell.visible = shell > 0.01;
      // the die lights up once the blocks lift off it; gold wires glint
      dieMat.opacity = shell;
      dieMat.emissiveIntensity = 0.25 * assemble + 1.4 * smooth(0.4, 0.6, pa) * (0.85 + 0.15 * Math.sin(time * 3));
      goldMat.opacity = shell;
      goldMat.emissiveIntensity = 0.08 + 0.12 * Math.sin(time * 1.4);
      coreLight.intensity = 18 * assemble * (1 - toRing * 0.6);
      ringMats.forEach((m, i) => { m.opacity = (0.15 + 0.5 * assemble) * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 1.6 - i * 0.9))) * (1 - toRing * 0.5); });
      portalAMat.opacity = smooth(0.55, 0.75, pa) * (0.55 + 0.2 * Math.sin(time * 2.2));
      haloMat.opacity = smooth(0.58, 0.8, pa) * 0.07;
      portalA.rotation.z = time * 0.08;
    }

    // ── Act B pedestals glow as the swarm forms each sculpture ──
    actB.visible = p > 0.26 && p < 0.58;
    if (actB.visible) pedRingMats.forEach((m, i) => { m.opacity = (0.15 + 0.55 * smooth(0.33 + i * 0.04, 0.385 + i * 0.04, p)) * (0.7 + 0.3 * Math.sin(time * 1.8 + i)); });

    // ── Act C: portal + globe furniture ──
    actC.visible = p > 0.44 && p < 0.76;
    if (actC.visible) {
      const pg = smooth(0.46, 0.53, p);
      portalCMats.forEach((m, i) => { m.opacity = pg * (0.7 - i * 0.2) * (0.8 + 0.2 * Math.sin(time * 2 + i)); });
      portalRings.forEach((rg, i) => { rg.rotation.z = time * (0.1 + i * 0.05) * (i % 2 ? -1 : 1); });
      hydMat.opacity = smooth(0.57, 0.6, p);
      hydRingMat.opacity = hydMat.opacity * (0.5 + 0.5 * Math.sin(time * 3));
      hydRing.scale.setScalar(1 + 0.6 * ((time * 0.8) % 1));
      arcMat.opacity = smooth(0.6, 0.64, p) * 0.9;
      const grow = smooth(0.6, 0.68, p);
      arcs.forEach((a, i) => a.geometry.setDrawRange(0, Math.floor(81 * clamp01(grow * 1.4 - i * 0.06))));
    }

    // ── Act D: flywheel lights up in order ──
    actD.visible = p > 0.66 && p < 0.9;
    if (actD.visible) {
      const tIn = smooth(0.7, 0.74, p);
      tubeLMat.opacity = tubeRMat.opacity = tIn * 0.6;
      const litN = smooth(0.74, 0.82, p) * 15;
      nodeMats.forEach((m, i) => { m.opacity = tIn * (i < litN ? 0.95 : 0.25); });
      hubMat.opacity = tIn * (0.45 + 0.35 * Math.sin(time * 2));
      const u = (time * 0.12) % 1;
      if (u < 0.5) loopL.getPoint(u * 2, pulse.position); else loopR.getPoint((u - 0.5) * 2, pulse.position);
      pulseMat.opacity = tIn;
    }

    // ── Act E: wafer ──
    actE.visible = p > 0.8;
    const waferRot = time * 0.15;
    if (actE.visible) {
      const wIn = smooth(0.84, 0.88, p);
      waferMat.opacity = wdMat.opacity = wIn;
      waferLight.intensity = wIn * 2.2;
      wafer.rotation.y = waferRot;
    }

    // ── Atmosphere ──
    fogBanks.forEach((m) => { m.rotation.z = time * 0.01 * m.userData.speed; });
    shafts.forEach((s, i) => { (s.material as THREE.MeshBasicMaterial).opacity = 0.04 + 0.025 * Math.sin(time * 0.4 + i * 1.7); });
    dust.rotation.y = Math.sin(time * 0.05) * 0.02;
    dust.position.y = Math.sin(time * 0.2) * 0.4;

    // ── Camera ──
    sample(camPts, p, camera.position);
    sample(lookPts, p, look);
    if (vw < vh) {
      const dW = smooth(0.69, 0.73, p) * (1 - smooth(0.83, 0.86, p));
      camera.position.z += 3 * dW;
      camera.position.y += 6.5 * dW;
      look.y += 6.2 * dW;
    }
    camera.position.x += pointer.x * 0.6;
    camera.position.y += pointer.y * 0.35;
    camera.lookAt(look);
    camera.updateMatrixWorld();
    shafts.forEach((s) => { s.rotation.y = Math.atan2(camera.position.x - s.position.x, camera.position.z - s.position.z); });

    // ── Swarm morph + film transitions ──
    const st = stageAt(p);
    const su = swarm.uniforms;
    su.uFrom.value = st.from;
    su.uTo.value = st.to;
    su.uMix.value = st.mix;
    su.uTime.value = time;
    su.uWaferRot.value = waferRot;
    su.uPortrait.value = vw < vh ? 1 : 0;
    su.uFocus.value = camera.position.distanceTo(look);
    su.uOpacity.value = 0.55 + 0.45 * smooth(0.0, 0.06, p);
    lastTravel = st.travel;
    bloom.strength = BLOOM_BASE + 0.35 * st.travel;
    film.uniforms.uTime.value = time;
    film.uniforms.uCA.value = 0.0014 + 0.0075 * st.travel;

    composer.render();
  }

  function labels(): LabelAnchor[] {
    const on = lastP > 0.71 && lastP < 0.86;
    nodeMeshes.forEach((m, i) => {
      m.getWorldPosition(proj).project(camera);
      anchors[i].x = (proj.x * 0.5 + 0.5) * vw;
      anchors[i].y = (-proj.y * 0.5 + 0.5) * vh;
      anchors[i].on = on && proj.z < 1;
    });
    return anchors;
  }

  function stats(): WorldStats {
    return { cam: [camera.position.x, camera.position.y, camera.position.z], particles: swarm.count, travel: lastTravel };
  }

  function resize(w: number, h: number) {
    vw = w; vh = h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(hi ? w : w / 2, hi ? h : h / 2);
    swarm.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 42;
    // Portrait: stand the infinity loop upright (Vidyouth cycle on top) so it fits
    actD.rotation.z = w < h ? -Math.PI / 2 : 0;
    actD.scale.setScalar(w < h ? 0.58 : 1);
    actD.position.y = w < h ? 9.6 : 5;
    actD.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
  }

  function dispose() {
    composer.dispose();
    pmrem.dispose();
    envTex.dispose();
    renderer.dispose();
    [traces, dieTex, cloudTex, shaftTex].forEach((t) => t.dispose());
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
  }

  return { update, resize, labels, stats, dispose };
}
