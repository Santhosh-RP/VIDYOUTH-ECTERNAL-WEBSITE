/**
 * The morphing particle swarm — one GPU particle system that flows through the
 * whole film and reshapes as you scroll:
 *   0 nebula → 1 chip → 2 Vidyouth seal → 3 three programmes → 4 globe
 *   → 5 infinity loop → 6 wafer halo
 * Every particle stores its target in each shape (attributes s0..s6). The
 * vertex shader blends between two shapes with a per-particle stagger, a
 * smoke-like swirl and a lift mid-flight, plus fake depth of field (particles
 * away from the focus distance grow soft and dim). Shapes are generated in
 * world space at each act's position, so the swarm travels with the camera.
 */
import * as THREE from "three";

export const SHAPES = 7;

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

type Seg = number[]; // [x1,y1,z1,x2,y2,z2]
const rect = (x: number, y: number, z: number, w: number, d: number): Seg[] => [
  [x, y, z, x + w, y, z], [x + w, y, z, x + w, y, z + d], [x + w, y, z + d, x, y, z + d], [x, y, z + d, x, y, z],
];

/** Write n points along segments into out[offset..], transformed by m. */
function fillSegments(out: Float32Array, offset: number, n: number, segs: Seg[], r: () => number, m: THREE.Matrix4, jitter = 0.02) {
  const lens = segs.map((s) => Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const v = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    let t = r() * total, i = 0;
    while (i < segs.length - 1 && t > lens[i]) { t -= lens[i]; i++; }
    const s = segs[i], u = lens[i] ? t / lens[i] : 0;
    v.set(
      s[0] + (s[3] - s[0]) * u + (r() - 0.5) * jitter,
      s[1] + (s[4] - s[1]) * u + (r() - 0.5) * jitter,
      s[2] + (s[5] - s[2]) * u + (r() - 0.5) * jitter,
    ).applyMatrix4(m);
    out.set([v.x, v.y, v.z], (offset + k) * 3);
  }
}

const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// ── Shape generators (world space) ────────────────────────────────────────
function nebula(n: number, r: () => number) {
  const out = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const a = r() * Math.PI * 2, rad = 7 + Math.pow(r(), 0.6) * 26, h = 1 + r() * 16;
    const swirl = a + rad * 0.08;
    out.set([Math.cos(swirl) * rad, h, Math.sin(swirl) * rad * 0.8], k * 3);
  }
  return out;
}

function chip(n: number, r: () => number) {
  const segs: Seg[] = [...rect(-3.1, 0.66, -3.1, 6.2, 6.2), ...rect(-1.3, 0.7, -1.3, 2.6, 2.6)];
  for (let i = -1.1; i <= 1.11; i += 0.22) segs.push([i, 0.72, -1.2, i, 0.72, 1.2], [-1.2, 0.72, i, 1.2, 0.72, i]);
  // bond wires (arcs approximated by 3 segments) from die pads to lead fingers
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 12; k++) {
      const t = -1.1 + (k / 11) * 2.2;
      const p0 = [1.3, 0.72, t], p1 = [1.85, 1.15, t * 1.35], p2 = [2.45, 1.0, t * 1.75], p3 = [2.9, 0.68, t * 2.05];
      const rot = (p: number[]) => {
        const c = Math.cos((side * Math.PI) / 2), s = Math.sin((side * Math.PI) / 2);
        return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
      };
      const a = rot(p0), b = rot(p1), c2 = rot(p2), d = rot(p3);
      segs.push([...a, ...b], [...b, ...c2], [...c2, ...d]);
    }
  }
  const out = new Float32Array(n * 3);
  fillSegments(out, 0, n, segs, r, M(), 0.03);
  return out;
}

function seal(n: number, r: () => number, img: HTMLImageElement | null) {
  const out = new Float32Array(n * 3);
  const pts: number[] = [];
  const S = 240;
  if (img) {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, dx = x - S / 2, dy = y - S / 2;
      if (d[i + 3] > 140 && dx * dx + dy * dy < (S * 0.48) ** 2 && (d[i] + d[i + 1] + d[i + 2]) / 3 < 120) pts.push(x, y);
    }
  }
  const W = 4.3;
  for (let k = 0; k < n; k++) {
    if (pts.length) {
      const j = Math.floor(r() * (pts.length / 2)) * 2;
      out.set([(pts[j] / S - 0.5) * W, 6.4 - (pts[j + 1] / S - 0.5) * W, (r() - 0.5) * 0.3], k * 3);
    } else {
      const a = r() * Math.PI * 2;
      out.set([Math.cos(a) * 2, 6.4 + Math.sin(a) * 2, 0], k * 3);
    }
  }
  return out;
}

function programs(n: number, r: () => number, group: Float32Array) {
  const out = new Float32Array(n * 3);
  const third = Math.floor(n / 3);
  // VLSI die
  const v: Seg[] = [...rect(-2, 0, -2, 4, 4), ...rect(-1.8, 0, -1.8, 3.6, 3.6)];
  for (let i = -1.6; i <= 1.6; i += 0.4) v.push([i, 0.02, -1.8, i, 0.02, 1.8], [-1.8, 0.02, i, 1.8, 0.02, i]);
  v.push(...rect(-0.9, 0.05, -0.9, 1.8, 1.8), ...rect(-0.5, 0.1, -0.5, 1, 1));
  // Embedded board
  const b: Seg[] = [...rect(-2.3, 0, -1.5, 4.6, 3), ...rect(-0.7, 0.12, -0.7, 1.4, 1.4), ...rect(-0.55, 0.14, -0.55, 1.1, 1.1)];
  for (let i = -0.55; i <= 0.56; i += 0.137) b.push([i, 0.06, -0.7, i, 0.06, -0.95], [i, 0.06, 0.7, i, 0.06, 0.95], [-0.7, 0.06, i, -0.95, 0.06, i], [0.7, 0.06, i, 0.95, 0.06, i]);
  for (let i = -2.0; i <= 2.01; i += 0.25) b.push(...rect(i - 0.07, 0.1, 1.05, 0.14, 0.14));
  // Physical-design layer stack
  const L: Seg[] = [];
  const rl = rng(77);
  for (let l = 0; l < 4; l++) {
    const y = l * 0.55;
    L.push(...rect(-2, y, -2, 4, 4));
    for (let k = 0; k < 9; k++) { const w = 0.4 + rl() * 1.2, d = 0.25 + rl() * 0.8; L.push(...rect(-1.9 + rl() * (3.8 - w), y, -1.9 + rl() * (3.8 - d), w, d)); }
    if (l < 3) for (let k = 0; k < 6; k++) { const x = -1.6 + rl() * 3.2, z = -1.6 + rl() * 3.2; L.push([x, y, z, x, y + 0.55, z]); }
  }
  [v, b, L].forEach((segs, i) => {
    const count = i < 2 ? third : n - third * 2;
    fillSegments(out, i * third, count, segs, r, M((i - 1) * 9, 2.2, -45, 0.55, 0.4 * (i - 1), 0), 0.02);
    for (let k = 0; k < count; k++) group[i * third + k] = i;
  });
  return out;
}

const latLon = (lat: number, lon: number) => {
  const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b));
};
/** The same static transform the globe group (marker + arcs) uses in world.ts. */
export const GLOBE = { pos: new THREE.Vector3(0, 5, -95), rot: new THREE.Euler(0.34, (-79 * Math.PI) / 180, 0), R: 6 };

function globe(n: number, r: () => number, hot: Float32Array) {
  const out = new Float32Array(n * 3);
  const india = latLon(22, 79);
  const m = M(GLOBE.pos.x, GLOBE.pos.y, GLOBE.pos.z, GLOBE.rot.x, GLOBE.rot.y, GLOBE.rot.z, GLOBE.R);
  const v = new THREE.Vector3();
  const golden = Math.PI * (3 - Math.sqrt(5));
  const surface = Math.floor(n * 0.86);
  // Tangent frame at India, for a soft round glow (not a box)
  const t1 = new THREE.Vector3(0, 1, 0).cross(india).normalize();
  const t2 = india.clone().cross(t1).normalize();
  for (let k = 0; k < n; k++) {
    if (k < surface) {
      const y = 1 - (k / (surface - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * k;
      v.set(Math.cos(th) * rad, y, Math.sin(th) * rad);
    } else {
      // extra density over India: a glowing continent cluster
      const a = r() * Math.PI * 2, rad = Math.min(0.32, 0.1 * Math.sqrt(-2 * Math.log(1 - r() * 0.999)));
      v.copy(india).addScaledVector(t1, Math.cos(a) * rad).addScaledVector(t2, Math.sin(a) * rad * 1.15).normalize();
    }
    hot[k] = THREE.MathUtils.smoothstep(v.dot(india), 0.94, 0.995);
    v.multiplyScalar(1 + (r() - 0.5) * 0.012).applyMatrix4(m);
    out.set([v.x, v.y, v.z], k * 3);
  }
  return out;
}

/** Infinity loop (lemniscate), local around (0,5,-135); the shader stands it upright on phones. */
function loop(n: number, r: () => number) {
  const out = new Float32Array(n * 3);
  const A = 11;
  for (let k = 0; k < n; k++) {
    const t = r() * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), d = 1 + s * s;
    const rad = Math.pow(r(), 1.8) * 0.55;
    const a = r() * Math.PI * 2;
    out.set([(A * c) / d + Math.cos(a) * rad * 0.4, 5 + (A * s * c) / d + Math.sin(a) * rad, -135 + Math.cos(a + 1) * rad], k * 3);
  }
  return out;
}

/** Wafer halo: scribe grid + rim, in the wafer's local plane (shader spins/tilts it). */
function wafer(n: number, r: () => number) {
  const out = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    if (r() < 0.35) {
      const a = r() * Math.PI * 2, rad = 5.25 + (r() - 0.5) * 0.08;
      out.set([Math.cos(a) * rad, 0.1, Math.sin(a) * rad], k * 3);
    } else {
      const line = Math.floor(r() * 15) - 7, along = (r() - 0.5) * 9.2, xz = line * 0.62 + 0.31;
      const horiz = r() < 0.5;
      const x = horiz ? along : xz, z = horiz ? xz : along;
      if (x * x + z * z > 4.6 * 4.6) { k--; continue; }
      out.set([x, 0.11, z], k * 3);
    }
  }
  return out;
}

const VERT = /* glsl */ `
attribute vec3 s0; attribute vec3 s1; attribute vec3 s2; attribute vec3 s3;
attribute vec3 s4; attribute vec3 s5; attribute vec3 s6;
attribute vec4 aRand; attribute float aGroup; attribute float aHot;
uniform float uFrom, uTo, uMix, uTime, uSize, uPixelRatio, uPortrait, uWaferRot, uTurb, uFocus, uOpacity;
varying vec3 vColor; varying float vAlpha;

vec3 shapeAt(float i) {
  if (i < 0.5) return s0; if (i < 1.5) return s1; if (i < 2.5) return s2; if (i < 3.5) return s3;
  if (i < 4.5) return s4; if (i < 5.5) return s5; return s6;
}
vec3 xform(float i, vec3 p) {
  if (abs(i - 5.0) < 0.5 && uPortrait > 0.5) {          // upright infinity loop on phones
    vec3 l = p - vec3(0.0, 5.0, -135.0);
    l = vec3(l.y, -l.x, l.z) * 0.58;
    return l + vec3(0.0, 9.6, -135.0);
  }
  if (abs(i - 6.0) < 0.5) {                              // wafer: spin, tilt, place
    float c = cos(uWaferRot), s = sin(uWaferRot);
    p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    float ct = cos(0.55), st = sin(0.55);
    p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
    return p + vec3(0.0, 3.2, -170.0);
  }
  return p;
}
vec3 colorFor(float i, vec3 local) {
  if (i < 0.5) return vec3(0.49, 0.83, 0.99);
  if (i < 1.5) return vec3(0.22, 0.74, 0.97);
  if (i < 2.5) return vec3(0.65, 0.95, 0.99);
  if (i < 3.5) return aGroup < 0.5 ? vec3(0.22, 0.74, 0.97) : (aGroup < 1.5 ? vec3(0.2, 0.83, 0.6) : vec3(0.65, 0.55, 0.98));
  if (i < 4.5) return mix(vec3(0.11, 0.44, 0.66), vec3(0.29, 0.87, 0.5), aHot);
  if (i < 5.5) return local.x < 0.0 ? vec3(0.38, 0.65, 0.98) : vec3(0.29, 0.87, 0.5);
  return vec3(0.77, 0.71, 0.99);
}
float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }

void main() {
  float k = ease(clamp((uMix - aRand.w * 0.35) / 0.65, 0.0, 1.0));
  vec3 la = shapeAt(uFrom), lb = shapeAt(uTo);
  vec3 a = xform(uFrom, la), b = xform(uTo, lb);
  vec3 pos = mix(a, b, k);
  float travel = sin(3.14159 * k);
  vec3 flow = vec3(
    sin(pos.y * 0.35 + uTime * 0.6 + aRand.x * 6.28),
    sin(pos.z * 0.30 + uTime * 0.5 + aRand.y * 6.28),
    sin(pos.x * 0.33 + uTime * 0.55 + aRand.z * 6.28));
  pos += flow * (0.035 + travel * (1.8 + aRand.x * 2.2)) * uTurb;
  pos.y += travel * (1.2 + aRand.y * 3.0);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  float dist = -mv.z;
  float blur = clamp(abs(dist - uFocus) / max(uFocus, 1.0), 0.0, 1.6);   // fake depth of field
  gl_PointSize = uSize * uPixelRatio * (0.55 + aRand.z) * (1.0 + blur * 2.4) * (24.0 / max(dist, 0.5));
  gl_PointSize = min(gl_PointSize, 42.0 * uPixelRatio);
  gl_Position = projectionMatrix * mv;

  vColor = mix(colorFor(uFrom, la), colorFor(uTo, lb), k) * (1.0 + aHot * 0.35 * step(3.5, uTo) * step(uTo, 4.5));
  float twinkle = 0.75 + 0.25 * sin(uTime * 2.2 + aRand.x * 40.0);
  vAlpha = uOpacity * (0.45 + 0.55 * aRand.y) * twinkle / (1.0 + blur * 3.0);
}`;

const FRAG = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  float a = exp(-d * 18.0) * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor * a, a);
}`;

/** Scroll timeline: [from p, to p, from shape, to shape]; holds in between. */
const STAGES: [number, number, number, number][] = [
  [0.035, 0.11, 0, 1],
  [0.17, 0.25, 1, 2],
  [0.31, 0.37, 2, 3],
  [0.49, 0.56, 3, 4],
  [0.69, 0.74, 4, 5],
  [0.83, 0.885, 5, 6],
];
export function stageAt(p: number): { from: number; to: number; mix: number; travel: number } {
  let shape = 0;
  for (const [a, b, f, t] of STAGES) {
    if (p < a) return { from: shape, to: shape, mix: 0, travel: 0 };
    if (p <= b) { const m = (p - a) / (b - a); return { from: f, to: t, mix: m, travel: Math.sin(Math.PI * m) }; }
    shape = t;
  }
  return { from: shape, to: shape, mix: 0, travel: 0 };
}

export function createSwarm(count: number, sealImg: HTMLImageElement | null) {
  const r = rng(101);
  const geo = new THREE.BufferGeometry();
  const group = new Float32Array(count), hot = new Float32Array(count), rand = new Float32Array(count * 4);
  for (let k = 0; k < count * 4; k++) rand[k] = r();
  const shapes = [
    nebula(count, rng(1)), chip(count, rng(2)), seal(count, rng(3), sealImg), programs(count, rng(4), group),
    globe(count, rng(5), hot), loop(count, rng(6)), wafer(count, rng(7)),
  ];
  geo.setAttribute("position", new THREE.BufferAttribute(shapes[0], 3)); // bounds only; shader positions
  shapes.forEach((s, i) => geo.setAttribute(`s${i}`, new THREE.BufferAttribute(s, 3)));
  geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
  geo.setAttribute("aGroup", new THREE.BufferAttribute(group, 1));
  geo.setAttribute("aHot", new THREE.BufferAttribute(hot, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, -80), 260);

  const uniforms = {
    uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 },
    uPixelRatio: { value: 1 }, uPortrait: { value: 0 }, uWaferRot: { value: 0 }, uTurb: { value: 1 },
    uFocus: { value: 20 }, uOpacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms, count };
}
