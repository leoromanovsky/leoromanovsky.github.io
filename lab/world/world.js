// Head in the Cloud — a small explorable city. Wireframe prototype.
// Everything is procedural: geometry, textures and sound. No assets to load besides three.js.
import * as THREE from '/assets/js/vendor/three.module.min.js';

const $ = (s) => document.querySelector(s);
const TEXT_MODE_URL = '/';

// ---------------------------------------------------------------- palette
const C = {
  cyan: 0x3ff0ff, amber: 0xffa63d, magenta: 0xff3d7f, orange: 0xff6a2b,
  ice: 0xcfe8ff, red: 0xff2a3a, slab: 0x1b4a5a, grid: 0x0d2230, fill: 0x06080d, bg: 0x05070c,
};

// ---------------------------------------------------------------- utils
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- feature check
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
if (!hasWebGL()) {
  $('#enter').textContent = 'this browser can’t render the city';
  $('#keys').hidden = true;
  throw new Error('no webgl');
}
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');

// ---------------------------------------------------------------- renderer
const canvas = $('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
const FOG_LOW = new THREE.Color(C.bg), FOG_HIGH = new THREE.Color(0x0a0f22);
scene.background = FOG_LOW.clone();
scene.fog = new THREE.FogExp2(C.bg, 0.022);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
function fitCamera() { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 72 : 55; camera.updateProjectionMatrix(); }
fitCamera();
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); fitCamera(); });

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const cloudTex = canvasTex(128, 128, (g) => {
  for (let i = 0; i < 18; i++) {
    const x = 64 + rand(-28, 28), y = 64 + rand(-16, 16), r = rand(18, 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
});
function textTex(lines, { color = '#3ff0ff', size = 56, weight = 500, glow = 22, vertical = false } = {}) {
  lines = Array.isArray(lines) ? lines : [lines];
  const font = `${weight} ${size}px "IBM Plex Mono", "Hiragino Sans", "Noto Sans JP", monospace`;
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const chars = vertical ? [...lines[0]] : null;
  const pad = glow + 8;
  const w = vertical ? size * 1.2 + pad * 2 : Math.ceil(Math.max(...lines.map((l) => m.measureText(l).width))) + pad * 2;
  const h = vertical ? chars.length * size * 1.1 + pad * 2 : lines.length * size * 1.25 + pad * 2;
  const tex = canvasTex(w, h, (g) => {
    g.font = font; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = glow; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let k = 0; k < 2; k++) {
      if (vertical) chars.forEach((ch, i) => g.fillText(ch, w / 2, pad + size * 0.55 + i * size * 1.1));
      else lines.forEach((l, i) => g.fillText(l, w / 2, pad + size * 0.62 + i * size * 1.25));
    }
  });
  return { tex, aspect: w / h };
}
function textPlane(lines, height, opts = {}) {
  const { tex, aspect } = textTex(lines, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: opts.opacity ?? 1 }));
  return m;
}
function textSprite(lines, height, opts = {}) {
  const { tex, aspect } = textTex(lines, opts);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: opts.opacity ?? 1, fog: opts.fog ?? true }));
  s.scale.set(height * aspect, height, 1); return s;
}
function glow(color, size, opacity = 1, fog = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity, fog }));
  s.scale.setScalar(size); return s;
}
function edges(geo, color, opacity = 1) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}
function solidEdges(geo, color, opacity = 1, fill = C.fill) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: fill }));
  m.add(edges(geo, color, opacity)); return m;
}
function lineSegs(points, color, opacity = 1) {
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}
function circlePts(r, n = 48, y = 0) {
  const pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } return pts;
}
function circleLine(r, color, opacity = 1, n = 48) {
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(circlePts(r, n)), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

// ---------------------------------------------------------------- world layout
// Each career era is a platform built higher than the last. Ramps connect them; a lift climbs to the clouds.
const HALF = 32;
const PLATFORMS = [
  { id: 0, minZ: 0, maxZ: 70, y: 0 },
  { id: 1, minZ: -82, maxZ: -12, y: 6 },
  { id: 2, minZ: -164, maxZ: -94, y: 12 },
];
const RAMPS = [
  { minZ: -12, maxZ: 0, y0: 0, y1: 6, hw: 5 },
  { minZ: -94, maxZ: -82, y0: 6, y1: 12, hw: 5 },
];
const SKY = { x: 0, z: -152, r: 21, y: 70 };
const LIFT = { x: 0, z: -152 };
const ARENA = { x: -14, z: 30, r: 7.5 };
const DISTRICTS = [
  { name: 'TRAILHEAD · 足跡', sub: 'level 01 — where the miles were kept' },
  { name: 'AUTONOMY YARD · 自律', sub: 'level 02 — machines learning the road' },
  { name: 'THE FORK · 分岐', sub: 'level 03 — every decision, an experiment' },
  { name: 'HEAD IN THE CLOUD · 雲の上', sub: 'level ∞ — ask, and it is built' },
];

function groundAt(x, z, layer) {
  if (layer === 'sky') return Math.hypot(x - SKY.x, z - SKY.z) < SKY.r - 0.6 ? SKY.y : null;
  if (Math.abs(x) > HALF - 0.6) return null;
  for (const p of PLATFORMS) if (z >= p.minZ && z <= p.maxZ) return p.y;
  for (const r of RAMPS) if (z > r.minZ && z < r.maxZ) {
    if (Math.abs(x) > r.hw) return null;
    return r.y0 + (r.y1 - r.y0) * ((r.maxZ - z) / (r.maxZ - r.minZ));
  }
  return null;
}
const boxes = []; // xz colliders: {minX,maxX,minZ,maxZ,layer}
function addBox(cx, cz, w, d, layer = 'ground') { boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, layer }); }
function boxHit(x, z, pad, layer) {
  for (const b of boxes) if (b.layer === layer && x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) return true;
  return false;
}

// ---------------------------------------------------------------- static city
const animated = []; // fn(dt, t)
const windowPts = [], windowCols = [];
const WINDOW_COLORS = [[C.amber, 0.45], [C.ice, 0.3], [C.cyan, 0.17], [C.magenta, 0.08]].map(([c, w]) => [new THREE.Color(c), w]);
function windowColor() { let r = Math.random(); for (const [c, w] of WINDOW_COLORS) { if ((r -= w) <= 0) return c; } return WINDOW_COLORS[0][0]; }

function tower(cx, cz, w, d, baseY, h, { color = C.slab, opacity = 0.55, lit = 0.16, collide = true, bands = true } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = solidEdges(geo, color, opacity);
  m.position.set(cx, baseY + h / 2, cz); scene.add(m);
  if (bands) {
    const pts = []; const step = rand(4, 7);
    for (let y = baseY + step; y < baseY + h - 1; y += step) {
      const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
      for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4]; pts.push(new THREE.Vector3(cx + ax, y, cz + az), new THREE.Vector3(cx + bx, y, cz + bz)); }
    }
    if (pts.length) scene.add(lineSegs(pts, color, opacity * 0.4));
  }
  // windows on all four faces
  const faces = [[0, 1, w, d / 2], [0, -1, w, -d / 2], [1, 0, d, w / 2], [-1, 0, d, -w / 2]];
  for (const [fx, fz, span, off] of faces) {
    for (let y = baseY + 1.2; y < baseY + h - 0.8; y += 1.3) {
      for (let s = -span / 2 + 0.6; s < span / 2 - 0.4; s += 1.05) {
        if (Math.random() > lit) continue;
        const x = fx ? cx + off + fx * 0.06 : cx + s, z = fx ? cz + s : cz + off + fz * 0.06;
        windowPts.push(x, y, z); const c = windowColor(); windowCols.push(c.r, c.g, c.b);
      }
    }
  }
  if (collide) addBox(cx, cz, w, d);
  return m;
}
const SIGNS = ['雲', '記憶', 'OPEN', '電脳', 'ログ', '夜', 'NO SIGNAL', '24H', '自律', '分岐', 'ラーメン', 'DATA', '端末'];
function neonSign(x, y, z, faceX, text, color) {
  const vertical = /[^\x00-\x7f]/.test(text) && text.length <= 4;
  const s = textPlane(text, vertical ? text.length * 1.6 : 1.4, { color, vertical, size: 64 });
  s.position.set(x, y, z); s.rotation.y = faceX > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(s);
  if (Math.random() < 0.35) {
    const base = s.material.opacity; let next = rand(1, 6);
    animated.push((dt, t) => { if (t > next) { s.material.opacity = Math.random() < 0.5 ? 0.15 : base; if (Math.random() < 0.7) s.material.opacity = base; next = t + rand(0.05, 3); } });
  }
}

function buildPlatforms() {
  for (const p of PLATFORMS) {
    const len = p.maxZ - p.minZ, cz = (p.minZ + p.maxZ) / 2;
    const slab = solidEdges(new THREE.BoxGeometry(HALF * 2, 90, len), C.slab, 0.6);
    slab.position.set(0, p.y - 45, cz); scene.add(slab);
    // floor grid
    const pts = [];
    for (let x = -HALF; x <= HALF; x += 4) pts.push(new THREE.Vector3(x, p.y + 0.01, p.minZ), new THREE.Vector3(x, p.y + 0.01, p.maxZ));
    for (let z = p.minZ; z <= p.maxZ; z += 4) pts.push(new THREE.Vector3(-HALF, p.y + 0.01, z), new THREE.Vector3(HALF, p.y + 0.01, z));
    scene.add(lineSegs(pts, C.grid, 0.9));
    // bright lip
    scene.add(lineSegs([
      new THREE.Vector3(-HALF, p.y + 0.02, p.minZ), new THREE.Vector3(HALF, p.y + 0.02, p.minZ),
      new THREE.Vector3(-HALF, p.y + 0.02, p.maxZ), new THREE.Vector3(HALF, p.y + 0.02, p.maxZ),
      new THREE.Vector3(-HALF, p.y + 0.02, p.minZ), new THREE.Vector3(-HALF, p.y + 0.02, p.maxZ),
      new THREE.Vector3(HALF, p.y + 0.02, p.minZ), new THREE.Vector3(HALF, p.y + 0.02, p.maxZ),
    ], C.cyan, 0.5));
    // side towers (with a clear corridor in the middle)
    for (const side of [-1, 1]) {
      let z = p.maxZ - rand(1, 4);
      while (z > p.minZ + 4) {
        const d = rand(5, 11), w = rand(7, 12);
        if (z - d < p.minZ + 1) break;
        const cx = side * (HALF - w / 2 - rand(0, 1.5));
        if (p.id === 0 && side < 0 && Math.abs(z - d / 2 - ARENA.z) < ARENA.r + d / 2 + 3) { z -= d + 2; continue; }
        const h = rand(10, 46) + p.id * 6;
        tower(cx, z - d / 2, w, d, p.y, h, { color: Math.random() < 0.15 ? C.magenta : C.slab, opacity: rand(0.35, 0.65) });
        const innerX = cx - side * (w / 2 + 0.08);
        if (Math.random() < 0.55) neonSign(innerX, p.y + rand(5, Math.min(h - 2, 18)), z - d / 2 + rand(-d / 4, d / 4), -side, pick(SIGNS), pick(['#ff3d7f', '#3ff0ff', '#ffa63d', '#cfe8ff']));
        z -= d + rand(1.5, 4);
      }
    }
    // street lamps lining the corridor
    for (let z = p.maxZ - 6; z > p.minZ + 3; z -= 13) {
      for (const side of [-1, 1]) {
        const x = side * 15;
        if (p.id === 0 && side < 0 && Math.abs(z - ARENA.z) < ARENA.r + 3) continue;
        scene.add(lineSegs([new THREE.Vector3(x, p.y, z), new THREE.Vector3(x, p.y + 5, z), new THREE.Vector3(x, p.y + 5, z), new THREE.Vector3(x - side * 1.2, p.y + 5.3, z)], C.slab, 0.9));
        const g = glow(0xffc98a, 3.2, 0.8); g.position.set(x - side * 1.2, p.y + 5.2, z); scene.add(g);
        const pool = glow(0xffa63d, 7, 0.13); pool.position.set(x - side * 1.2, p.y + 0.05, z); scene.add(pool);
        addBox(x, z, 0.5, 0.5);
      }
    }
  }
  // ramps — and pulses that climb them, changing color from one era to the next
  const ERA = [[C.orange, C.cyan], [C.cyan, C.magenta]];
  RAMPS.forEach((r, ri) => {
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, r.y0 + 0.05, r.maxZ + 10), new THREE.Vector3(0, r.y0 + 0.05, r.maxZ), new THREE.Vector3(0, r.y1 + 0.05, r.minZ), new THREE.Vector3(0, r.y1 + 0.05, r.minZ - 10)], false, 'catmullrom', 0.05);
    const a = new THREE.Color(ERA[ri][0]), b = new THREE.Color(ERA[ri][1]);
    const lp = path.getPoints(60), cols = [];
    lp.forEach((_, i) => { const c = a.clone().lerp(b, i / 60); cols.push(c.r, c.g, c.b); });
    const lg = new THREE.BufferGeometry().setFromPoints(lp); lg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    scene.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5 })));
    for (let i = 0; i < 5; i++) {
      const gl = glow(a.getHex(), 1.3); scene.add(gl);
      animated.push((dt, t) => { const u = (t * 0.12 + i / 5) % 1; gl.position.copy(path.getPointAt(u)); gl.position.y += 0.3; gl.material.color.copy(a).lerp(b, u); });
    }
  });
  for (const r of RAMPS) {
    const L = Math.hypot(r.maxZ - r.minZ, r.y1 - r.y0), ang = Math.atan2(r.y1 - r.y0, r.maxZ - r.minZ);
    const m = solidEdges(new THREE.BoxGeometry(r.hw * 2, 0.4, L), C.cyan, 0.5);
    m.position.set(0, (r.y0 + r.y1) / 2 - 0.2, (r.minZ + r.maxZ) / 2); m.rotation.x = ang; scene.add(m);
    for (let i = 0; i < 6; i++) { // chevrons pointing uphill
      const t = (i + 0.5) / 6, z = r.maxZ - t * (r.maxZ - r.minZ), y = r.y0 + t * (r.y1 - r.y0) + 0.03;
      const ch = lineSegs([new THREE.Vector3(-1.2, y, z + 0.6), new THREE.Vector3(0, y + 0.3, z - 0.3), new THREE.Vector3(0, y + 0.3, z - 0.3), new THREE.Vector3(1.2, y, z + 0.6)], C.cyan, 0.5);
      scene.add(ch);
      animated.push((dt, tt) => { ch.material.opacity = 0.15 + 0.6 * Math.max(0, Math.sin(tt * 3 - i * 0.8)); });
    }
  }
}

function buildSkyline() {
  // megastructures beyond and beneath the platforms
  for (let i = 0; i < 70; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * rand(48, 150), z = rand(-330, 90);
    const w = rand(10, 28), d = rand(10, 28), h = rand(60, 170);
    tower(x, z, w, d, -90, h, { color: Math.random() < 0.1 ? C.magenta : C.slab, opacity: rand(0.18, 0.4), lit: 0.035, collide: false, bands: Math.random() < 0.5 });
  }
  // giant billboard — doubles as the quest hint
  const bbCanvas = document.createElement('canvas'); bbCanvas.width = 512; bbCanvas.height = 256;
  const bbTex = new THREE.CanvasTexture(bbCanvas); bbTex.colorSpace = THREE.SRGBColorSpace;
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), new THREE.MeshBasicMaterial({ map: bbTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  bb.position.set(52, 34, -60); bb.rotation.y = -0.75; scene.add(bb);
  const bbFrame = edges(new THREE.PlaneGeometry(36.6, 18.6), C.magenta, 0.5); bb.add(bbFrame);
  const msgs = () => state.found < 3
    ? [['記憶を探せ', 'FIND THE MEMORIES'], [`${state.found} / 3`, 'RECOVERED'], ['雲の上', 'THE CLOUD IS WAITING']]
    : [['上へ', 'TAKE THE LIFT'], ['ASK', 'ANYTHING'], ['雲の上', 'HEAD IN THE CLOUD']];
  let idx = 0, next = 0;
  animated.push((dt, t) => {
    if (t < next) return; next = t + 3.2;
    const [a, b] = msgs()[idx++ % 3]; const g = bbCanvas.getContext('2d');
    g.clearRect(0, 0, 512, 256); g.textAlign = 'center'; g.shadowBlur = 24;
    g.shadowColor = g.fillStyle = '#ff3d7f'; g.font = '500 92px "IBM Plex Mono", "Noto Sans JP", sans-serif'; g.fillText(a, 256, 130);
    g.shadowColor = g.fillStyle = '#cfe8ff'; g.font = '500 30px "IBM Plex Mono", monospace'; g.fillText(b, 256, 205);
    bbTex.needsUpdate = true;
  });
  // flying vehicles crossing the canyon
  for (let i = 0; i < 7; i++) {
    const v = new THREE.Group();
    v.add(edges(new THREE.BoxGeometry(1.6, 0.5, 3.2), C.ice, 0.8));
    const l1 = glow(C.red, 1.6); l1.position.z = 1.6; v.add(l1);
    const l2 = glow(C.ice, 2.4); l2.position.z = -1.7; v.add(l2);
    scene.add(v);
    const y = rand(18, 34), x0 = rand(-40, 40), dir = Math.random() < 0.5 ? 1 : -1, speed = rand(8, 18), phase = rand(0, 400);
    v.rotation.y = dir > 0 ? Math.PI : 0;
    animated.push((dt, t) => {
      const z = 100 - ((t * speed + phase) % 420);
      v.position.set(x0 + Math.sin(t * 0.2 + i) * 4, y, dir > 0 ? z : -320 - z + 100);
      l1.material.opacity = (t * 2 + i) % 1 < 0.5 ? 1 : 0.2;
    });
  }
  // steam vents
  for (let i = 0; i < 9; i++) {
    const p = pick(PLATFORMS); const x = pick([-1, 1]) * rand(9, 13), z = rand(p.minZ + 4, p.maxZ - 4);
    const puffs = [];
    for (let k = 0; k < 6; k++) { const s = glow(0x8aa4bf, 3, 0.0); scene.add(s); puffs.push({ s, o: k / 6 }); }
    animated.push((dt, t) => {
      for (const pf of puffs) {
        const u = (t * 0.25 + pf.o) % 1;
        pf.s.position.set(x + Math.sin(u * 5 + i) * 0.6, p.y + u * 7, z);
        pf.s.scale.setScalar(2 + u * 6); pf.s.material.opacity = 0.12 * Math.sin(u * Math.PI);
      }
    });
  }
}

// ---------------------------------------------------------------- districts: set pieces
const shards = [];
const interactables = []; // {x,z,layer,r,label(),act()}
const flags = [];
let tree = null;

function makeShard(id, x, y, z, color, mem, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, y + 1.6, z);
  const core = solidEdges(new THREE.OctahedronGeometry(0.75), color, 1, 0x0a1a22); g.add(core);
  const ring = circleLine(1.25, color, 0.7); ring.rotation.x = Math.PI / 2.4; g.add(ring);
  const halo = glow(color, 4.5, 0.55); g.add(halo);
  const beam = lineSegs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 46, 0)], color, 0.35); g.add(beam);
  const beamGlow = glow(color, 9, 0.25); beamGlow.position.y = 46; g.add(beamGlow);
  scene.add(g);
  const s = { id, g, core, ring, halo, beam, color, mem, active: false, layer: opts.layer || 'ground', hidden: !!opts.hidden, career: opts.career !== false };
  if (s.hidden) g.visible = false;
  animated.push((dt, t) => {
    core.rotation.y += dt * (s.active ? 0.4 : 1.2); ring.rotation.z += dt * 0.6;
    g.position.y = y + 1.6 + Math.sin(t * 1.6 + id) * 0.18;
    halo.material.opacity = s.active ? 0.2 : 0.4 + 0.25 * Math.sin(t * 3 + id);
  });
  interactables.push({ x, z, get layer() { return s.layer; }, r: 2.2, enabled: () => s.active && g.visible, label: () => '[E] replay memory', act: () => openMemory(s) });
  shards.push(s); return s;
}

const MEMORIES = {
  strava: {
    k: 'memory 01 · strava', h: 'Keeper of the miles',
    b: 'An early engineer on Strava’s infrastructure team.\n\nEvery run, ride and swim uploaded anywhere in the world had to land somewhere, stay there, and come back fast. I built pieces of the somewhere.\n\nWhat I kept: infrastructure is invisible until the moment it isn’t.',
  },
  uber: {
    k: 'memory 02 · uber atg', h: 'Teaching cars to see',
    b: 'Uber’s self-driving car program. I worked on the life cycle of the machine-learning models that decided how a car reads the road: how they were versioned, trained and shipped. (<a href="https://www.uber.com/blog/machine-learning-model-life-cycle-version-control/" target="_blank" rel="noopener">the write-up</a>)\n\nWhat I kept: once software leaves the screen and enters the street, rigor stops being optional.',
  },
  eppo: {
    k: 'memory 03 · eppo → datadog', h: 'Founding the fork',
    b: 'Founding software engineer at Eppo, the experimentation and feature-flagging platform. We built the machinery that lets teams test every decision instead of guessing.\n\nIn 2025 Datadog acquired Eppo, and the stack grew another floor.\n\nWhat I kept: measure first, then believe.',
  },
  echo: {
    k: 'memory 04 · the echo', h: 'Rematch',
    b: 'Every level of this city is built on the one beneath it.\n\nThe opponent was always the last version of me: the old system, the old idea, the old assumption. Beat it, and it becomes the foundation for the next one.',
  },
  plaque: {
    k: 'colophon', h: 'Everything here was asked for',
    b: 'No modeling tools and no asset store: this whole city was described to a machine in plain words, then iterated wireframe by wireframe.\n\nThe brief began: “since the blog is head in the cloud … the blade runner world that was very dark and mysterious, lent itself towards exploration … I have no limits on my imagination to ask a machine to create.”\n\nThe terminal behind you works the same way. Ask it for something.',
  },
};

function buildTrailhead() {
  const y = 0;
  // GPS traces: looping routes glowing on wet asphalt
  for (let i = 0; i < 4; i++) {
    const pts = []; const cx = rand(-6, 10), cz = rand(14, 56), rx = rand(6, 12), rz = rand(6, 14);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; pts.push(new THREE.Vector3(clamp(cx + Math.cos(a) * rx * rand(0.6, 1.2), -13, 14), y + 0.03, clamp(cz + Math.sin(a) * rz * rand(0.6, 1.2), 3, 67))); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(200)), new THREE.LineBasicMaterial({ color: C.orange, transparent: true, opacity: 0.45 }));
    scene.add(line);
    for (let r = 0; r < 3; r++) {
      const runner = glow(C.orange, 1.4); scene.add(runner); const off = r / 3, sp = rand(0.02, 0.04);
      animated.push((dt, t) => { const p = curve.getPointAt((t * sp + off) % 1); runner.position.set(p.x, y + 0.35, p.z); });
    }
  }
  const sign = textSprite(['TRAILHEAD · 足跡'], 0.9, { color: '#ff6a2b' }); sign.position.set(0, 8, 46); scene.add(sign);
  makeShard(1, 12, y, 18, C.orange, MEMORIES.strava);
  // sparring ring
  const ring = circleLine(ARENA.r, C.magenta, 0.55, 64); ring.position.set(ARENA.x, y + 0.04, ARENA.z); scene.add(ring);
  const ring2 = circleLine(ARENA.r - 0.5, C.magenta, 0.2, 64); ring2.position.copy(ring.position); scene.add(ring2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, px = ARENA.x + Math.cos(a) * (ARENA.r + 0.6), pz = ARENA.z + Math.sin(a) * (ARENA.r + 0.6);
    const py = solidEdges(new THREE.CylinderGeometry(0.18, 0.25, 2.6, 6), C.magenta, 0.8); py.position.set(px, y + 1.3, pz); scene.add(py);
    const gl = glow(C.magenta, 1.6, 0.8); gl.position.set(px, y + 2.8, pz); scene.add(gl);
    addBox(px, pz, 0.4, 0.4);
  }
  const lab = textSprite('SPARRING · 対戦', 0.8, { color: '#ff3d7f' }); lab.position.set(ARENA.x, y + 4.6, ARENA.z - ARENA.r - 0.6); scene.add(lab); echo.label = lab;
}

const cars = [];
const lidarPool = [];
function buildYard() {
  const y = 6, cz = -47;
  const corners = [[-13, -22], [13, -22], [13, 22], [-13, 22]];
  const pts = [];
  corners.forEach(([x, z], i) => { const [nx, nz] = corners[(i + 1) % 4]; pts.push(new THREE.Vector3(x, y + 0.03, z + cz), new THREE.Vector3(lerp(x, nx, 0.5), y + 0.03, lerp(z, nz, 0.5) + cz)); });
  const road = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const rp = road.getPoints(240);
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rp), new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.25 })));
  // lane edges
  for (const off of [-1.8, 1.8]) {
    const e = rp.map((p, i) => { const tt = road.getTangentAt(i / rp.length); return new THREE.Vector3(p.x + tt.z * off, p.y, p.z - tt.x * off); });
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(e), new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.18 })));
  }
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    car.add(solidEdges(new THREE.BoxGeometry(1.9, 0.7, 3.8), C.ice, 0.9));
    const cab = solidEdges(new THREE.BoxGeometry(1.5, 0.6, 1.9), C.ice, 0.9); cab.position.set(0, 0.62, -0.2); car.add(cab);
    const pod = solidEdges(new THREE.CylinderGeometry(0.3, 0.3, 0.35, 10), C.cyan, 1); pod.position.y = 1.1; car.add(pod);
    for (const sx of [-0.65, 0.65]) {
      const hl = glow(0xeaf6ff, 2.2); hl.position.set(sx, 0.05, 1.95); car.add(hl);
      const tl = glow(C.red, 1.1); tl.position.set(sx, 0.1, -1.95); car.add(tl);
    }
    car.position.y = y + 0.45; scene.add(car);
    cars.push({ car, pod, u: i / 4, speed: 7 + i * 0.6, scan: rand(0, 1.2) });
  }
  for (let i = 0; i < 16; i++) { const l = circleLine(1, C.cyan, 0, 40); l.visible = false; scene.add(l); lidarPool.push({ l, t: 1 }); }
  animated.push((dt) => {
    for (const c of cars) {
      c.u = (c.u + (dt * c.speed) / road.getLength()) % 1;
      const p = road.getPointAt(c.u), tg = road.getTangentAt(c.u);
      c.car.position.x = p.x; c.car.position.z = p.z; c.car.rotation.y = Math.atan2(tg.x, tg.z);
      c.pod.rotation.y += dt * 8;
      if ((c.scan -= dt) <= 0) {
        c.scan = 1.3; const L = lidarPool.find((q) => q.t >= 1);
        if (L) { L.t = 0; L.l.visible = true; L.l.position.set(p.x, y + 1.1, p.z); }
      }
      // gentle bump if the visitor wanders into traffic
      if (player.layer === 'ground' && Math.abs(player.pos.y - y) < 1 && d2(player.pos, c.car.position) < 1.9) {
        const dx = player.pos.x - c.car.position.x, dz = player.pos.z - c.car.position.z, l = Math.hypot(dx, dz) || 1;
        player.knock.set((dx / l) * 14, 0, (dz / l) * 14); sfx.bump();
      }
    }
    for (const L of lidarPool) {
      if (L.t >= 1) continue; L.t += dt * 0.9;
      L.l.scale.setScalar(0.5 + L.t * 9); L.l.material.opacity = 0.7 * (1 - L.t);
      if (L.t >= 1) L.l.visible = false;
    }
  });
  // spinning scanner mast at the heart of the yard
  const mast = lineSegs([new THREE.Vector3(0, y, cz), new THREE.Vector3(0, y + 9, cz)], C.cyan, 0.6); scene.add(mast);
  const fan = new THREE.Group(); fan.position.set(0, y + 9, cz); scene.add(fan);
  const fpts = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * 0.5 - 0.25; fpts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.sin(a) * 26, -9, Math.cos(a) * 26)); }
  fan.add(lineSegs(fpts, C.cyan, 0.08));
  animated.push((dt) => { fan.rotation.y += dt * 1.1; });
  const sign = textSprite(['AUTONOMY YARD · 自律'], 0.9, { color: '#3ff0ff' }); sign.position.set(0, y + 8, -16); scene.add(sign);
  makeShard(2, 0, y, cz, C.cyan, MEMORIES.uber);
}

function buildFork() {
  const y = 12, cz = -124;
  // the experiment tree: one beam splits into A/B forever
  const segs = [], leaves = [];
  const rng = mulberry32(42);
  (function branch(p, dir, len, depth, path) {
    const q = p.clone().addScaledVector(dir, len); segs.push(p, q); const np = [...path, q];
    if (depth === 0) { leaves.push(np); return; }
    const axis = new THREE.Vector3(Math.cos(depth * 1.9 + rng()), 0, Math.sin(depth * 1.9 + rng())).cross(dir).normalize();
    for (const s of [-1, 1]) branch(q, dir.clone().applyAxisAngle(axis, s * (0.42 + rng() * 0.2)).normalize(), len * 0.74, depth - 1, np);
  })(new THREE.Vector3(0, y, cz), new THREE.Vector3(0, 1, 0), 4.2, 6, [new THREE.Vector3(0, y, cz)]);
  const treeMat = new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.45 });
  const treeLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), treeMat); scene.add(treeLines);
  const pulses = [];
  for (let i = 0; i < 14; i++) { const s = glow(C.cyan, 1.2); scene.add(s); pulses.push({ s, path: pick(leaves), u: Math.random() }); }
  tree = { mat: treeMat, pulses, lit: false, speed: 0.35 };
  animated.push((dt) => {
    for (const p of pulses) {
      p.u += dt * tree.speed;
      if (p.u >= 1) { p.u = 0; p.path = pick(leaves); p.s.material.color.set(tree.lit ? C.amber : Math.random() < 0.5 ? C.cyan : C.magenta); }
      const f = p.u * (p.path.length - 1), i = Math.floor(f), k = f - i;
      p.s.position.lerpVectors(p.path[i], p.path[Math.min(i + 1, p.path.length - 1)], k);
    }
  });
  const ab = textSprite(['A ⟋ ⟍ B'], 1.4, { color: '#cfe8ff', opacity: 0.6 }); ab.position.set(0, y + 2.5, cz + 2); scene.add(ab);
  // feature flags: hit them with the ring to switch them on
  for (const fx of [-11, 11]) for (const fz of [-104, -116, -132, -144]) {
    const g = new THREE.Group(); g.position.set(fx, y, fz); scene.add(g);
    g.add(lineSegs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3.8, 0)], C.ice, 0.7));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshBasicMaterial({ color: 0x2a3440, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    cloth.position.set(-Math.sign(fx) * 0.9, 3.2, 0); cloth.rotation.y = Math.PI / 2 * 0; g.add(cloth);
    const frame = edges(new THREE.PlaneGeometry(1.8, 1.1), C.ice, 0.6); cloth.add(frame);
    const lamp = glow(C.red, 1.4, 0.8); lamp.position.y = 4; g.add(lamp);
    flags.push({ g, cloth, frame, lamp, on: false, cd: 0, x: fx, z: fz, y });
    addBox(fx, fz, 0.4, 0.4);
  }
  animated.push((dt, t) => { for (const f of flags) { f.cd -= dt; f.cloth.rotation.y = Math.sin(t * 2 + f.z) * 0.25; } });
  const sign = textSprite(['THE FORK · 分岐'], 0.9, { color: '#ff3d7f' }); sign.position.set(0, y + 8, -98); scene.add(sign);
  makeShard(3, 6, y, -108, C.magenta, MEMORIES.eppo);
}

// lift between the fork and the clouds
let liftMat, liftGlow;
function buildLift() {
  const pts = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pts.push(new THREE.Vector3(LIFT.x + Math.cos(a) * 1.6, 12, LIFT.z + Math.sin(a) * 1.6), new THREE.Vector3(LIFT.x + Math.cos(a) * 1.6, SKY.y, LIFT.z + Math.sin(a) * 1.6)); }
  liftMat = new THREE.LineBasicMaterial({ color: C.red, transparent: true, opacity: 0.35 });
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), liftMat));
  const rings = [];
  for (let i = 0; i < 6; i++) { const r = circleLine(1.7, C.red, 0.6, 24); r.position.set(LIFT.x, 12, LIFT.z); scene.add(r); rings.push(r); }
  liftGlow = glow(C.red, 6, 0.4); liftGlow.position.set(LIFT.x, 12.2, LIFT.z); scene.add(liftGlow);
  animated.push((dt, t) => {
    rings.forEach((r, i) => { const u = ((t * 0.12 + i / 6) % 1); r.position.y = 12 + u * (SKY.y - 12); r.material.opacity = 0.6 * Math.sin(u * Math.PI); r.material.color.copy(liftMat.color); });
  });
  const sign = textSprite('LIFT · 上へ', 1, { color: '#cfe8ff' }); sign.position.set(LIFT.x, 16, LIFT.z + 1); scene.add(sign);
  interactables.push({
    x: LIFT.x, z: LIFT.z, layer: 'ground', r: 2.6, enabled: () => true,
    label: () => (state.found >= 3 ? '[E] ride up into the cloud' : `[E] lift locked · ${state.found}/3 memories`),
    act: () => { if (state.found >= 3) startRide('up'); else { toast(`the lift needs ${3 - state.found} more ${3 - state.found === 1 ? 'memory' : 'memories'}`); sfx.denied(); } },
  });
  interactables.push({ x: SKY.x, z: SKY.z, layer: 'sky', r: 2.4, enabled: () => true, label: () => '[E] descend to the city', act: () => startRide('down') });
}
function unlockLift() { liftMat.color.set(C.cyan); liftGlow.material.color.set(C.cyan); }

// ---------------------------------------------------------------- the cloud layer
const constructs = [];
let headGroup;
function buildSky() {
  const y = SKY.y;
  const deck = solidEdges(new THREE.CylinderGeometry(SKY.r, SKY.r * 0.6, 3, 64, 1), C.cyan, 0.35, 0x070b14);
  deck.position.set(SKY.x, y - 1.5, SKY.z); scene.add(deck);
  const pts = [];
  for (const r of [7, 14]) { const c = circlePts(r, 64, y + 0.02); for (let i = 0; i < c.length - 1; i++) pts.push(c[i].clone().add(new THREE.Vector3(SKY.x, 0, SKY.z)), c[i + 1].clone().add(new THREE.Vector3(SKY.x, 0, SKY.z))); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; pts.push(new THREE.Vector3(SKY.x + Math.cos(a) * 2.5, y + 0.02, SKY.z + Math.sin(a) * 2.5), new THREE.Vector3(SKY.x + Math.cos(a) * SKY.r, y + 0.02, SKY.z + Math.sin(a) * SKY.r)); }
  scene.add(lineSegs(pts, C.cyan, 0.18));
  // the head in the cloud
  headGroup = new THREE.Group(); headGroup.position.set(SKY.x, y + 12, SKY.z - 36); scene.add(headGroup);
  const hg = new THREE.SphereGeometry(10, 28, 20);
  const pos = hg.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    r += 0.22 * Math.exp(-(v.x * v.x * 60 + (v.y + 0.05) * (v.y + 0.05) * 10)) * Math.max(0, v.z); // nose
    r += 0.08 * Math.exp(-((v.y - 0.25) ** 2) * 60) * Math.max(0, v.z); // brow
    r -= 0.1 * Math.exp(-(((Math.abs(v.x) - 0.32) ** 2) * 80 + ((v.y - 0.12) ** 2) * 80)) * Math.max(0, v.z); // eye sockets
    if (v.y < -0.3) r *= 1 - (Math.abs(v.x) * 0.35) * (-v.y - 0.3); // jaw taper
    pos.setXYZ(i, v.x * r * 10 * 0.82, v.y * r * 10 * 1.15, v.z * r * 10 * 0.95);
  }
  hg.computeVertexNormals();
  const head = new THREE.LineSegments(new THREE.WireframeGeometry(hg), new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.16, fog: false }));
  headGroup.add(head);
  const fillHead = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0.6, fog: false })); fillHead.scale.setScalar(0.99); headGroup.add(fillHead);
  const eyes = [];
  for (const sx of [-1, 1]) { const e = glow(C.cyan, 3.5, 0.9, false); e.position.set(sx * 2.9, 1.3, 8.6); headGroup.add(e); eyes.push(e); }
  animated.push((dt, t) => {
    headGroup.rotation.y = Math.sin(t * 0.13) * 0.35; headGroup.rotation.x = Math.sin(t * 0.09) * 0.06;
    headGroup.position.y = y + 12 + Math.sin(t * 0.4) * 0.6;
    const blink = (t % 7) < 0.12 ? 0.05 : 0.9; eyes.forEach((e) => { e.material.opacity = blink; });
  });
  // terminal
  const term = solidEdges(new THREE.BoxGeometry(1.4, 1.5, 0.6), C.magenta, 0.9); term.position.set(SKY.x, y + 0.75, SKY.z - 13); scene.add(term);
  const scr = glow(C.magenta, 2.2, 0.7); scr.position.set(SKY.x, y + 1.3, SKY.z - 12.6); scene.add(scr);
  const tlab = textSprite(['ASK · 問え'], 0.8, { color: '#ff3d7f' }); tlab.position.set(SKY.x, y + 2.6, SKY.z - 13); scene.add(tlab);
  animated.push((dt, t) => { scr.material.opacity = 0.5 + 0.3 * Math.sin(t * 4); });
  addBox(SKY.x, SKY.z - 13, 1.6, 0.8, 'sky');
  interactables.push({ x: SKY.x, z: SKY.z - 13, layer: 'sky', r: 2.6, enabled: () => true, label: () => '[E] ask the machine', act: openOracle });
  // colophon plaque
  const pl = textSprite(['EVERYTHING HERE', 'WAS ASKED FOR'], 1.1, { color: '#cfe8ff', opacity: 0.85 }); pl.position.set(SKY.x - 9, y + 2.2, SKY.z - 8); scene.add(pl);
  const plb = solidEdges(new THREE.BoxGeometry(2.4, 0.8, 0.3), C.ice, 0.6); plb.position.set(SKY.x - 9, y + 0.4, SKY.z - 8); scene.add(plb);
  addBox(SKY.x - 9, SKY.z - 8, 2.6, 0.6, 'sky');
  interactables.push({ x: SKY.x - 9, z: SKY.z - 8, layer: 'sky', r: 2.4, enabled: () => true, label: () => '[E] read', act: () => openPanel(MEMORIES.plaque) });
  // stars and a moon, only really visible above the cloud deck
  const sp = [];
  for (let i = 0; i < 1600; i++) { const a = rand(0, Math.PI * 2), e = rand(0.05, 1.3), r = 420; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 40, Math.sin(a) * Math.cos(e) * r - 150); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  env.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfefff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(env.stars);
  env.moon = new THREE.Group(); env.moon.position.set(-150, 190, -480);
  env.moon.add(glow(0xbcd6ff, 160, 0.35, false)); const mc = circleLine(22, 0xdfefff, 0.8, 64); mc.rotation.x = Math.PI / 2; mc.material.fog = false; env.moon.add(mc);
  scene.add(env.moon);
  // a few clouds curling around the deck
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x6b7ca8, transparent: true, depthWrite: false, opacity: 0.25, fog: false }));
    const a = rand(0, Math.PI * 2), r = rand(24, 60); s.position.set(SKY.x + Math.cos(a) * r, y + rand(-8, 4), SKY.z + Math.sin(a) * r - 10);
    s.scale.setScalar(rand(20, 40)); scene.add(s);
  }
}

// ---------------------------------------------------------------- atmosphere
const env = { k: 0, stars: null, moon: null };
let rain;
function buildAtmosphere() {
  // the cloud deck: a lit ceiling from below, a sea from above
  const tints = [0x26324e, 0x3b2442, 0x3a2f24, 0x26324e];
  for (let i = 0; i < 240; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: pick(tints), transparent: true, depthWrite: false, opacity: rand(0.25, 0.5), fog: false }));
    s.position.set(rand(-160, 160), rand(36, 58), rand(-360, 120)); s.scale.setScalar(rand(30, 70)); scene.add(s);
    const dz = rand(0.4, 1.2);
    animated.push((dt) => { s.position.x += dt * dz; if (s.position.x > 160) s.position.x = -160; });
  }
  // rain
  const N = 1400; const p = new Float32Array(N * 6); const drops = [];
  for (let i = 0; i < N; i++) drops.push({ x: rand(-34, 34), y: rand(-4, 34), z: rand(-46, 18), v: rand(32, 44) });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x7c9cbf, transparent: true, opacity: 0.32 }));
  rain.frustumCulled = false; scene.add(rain);
  animated.push((dt) => {
    if (!rain.visible) return;
    const ox = player.pos.x, oy = player.pos.y, oz = player.pos.z;
    for (let i = 0; i < N; i++) {
      const d = drops[i]; d.y -= d.v * dt; if (d.y < -3) d.y += 37;
      const x = ox + d.x, y = oy + d.y, z = oz + d.z;
      p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z; p[i * 6 + 3] = x + 0.12; p[i * 6 + 4] = y + 0.9; p[i * 6 + 5] = z;
    }
    g.attributes.position.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- player
const player = {
  pos: new THREE.Vector3(0, 0, 60), vel: new THREE.Vector3(), knock: new THREE.Vector3(), layer: 'ground', facing: Math.PI,
  dashT: 0, dashCd: 0, integrity: 3, hurtT: 0, moveTarget: null, stepT: 0, mesh: null, ringBack: null,
};
const ripples = [];
function buildPlayer() {
  const g = new THREE.Group();
  const body = solidEdges(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 6), C.ice, 1, 0x0b1420); body.position.y = 0.72; g.add(body);
  const coat = edges(new THREE.CylinderGeometry(0.46, 0.62, 0.9, 6, 1, true), C.ice, 0.35); coat.position.y = 0.45; g.add(coat);
  const head = solidEdges(new THREE.OctahedronGeometry(0.27), C.ice, 1, 0x0b1420); head.position.y = 1.62; g.add(head);
  const visor = glow(C.cyan, 0.7); visor.position.set(0, 1.64, 0.22); g.add(visor);
  const foot = glow(C.cyan, 2.2, 0.35); foot.position.y = 0.05; g.add(foot);
  scene.add(g); player.mesh = g;
  for (let i = 0; i < 14; i++) { const r = circleLine(1, 0x9cc4e4, 0, 24); r.visible = false; scene.add(r); ripples.push({ r, t: 1 }); }
}
function ripple(x, y, z, size = 1) {
  const R = ripples.find((q) => q.t >= 1); if (!R) return;
  R.t = 0; R.size = size; R.r.visible = true; R.r.position.set(x, y + 0.03, z);
}
function canStand(x, z) {
  const g = groundAt(x, z, player.layer);
  if (g === null || Math.abs(g - player.pos.y) > 1.2) return false;
  return !boxHit(x, z, 0.45, player.layer);
}
function tryMove(dx, dz) {
  const p = player.pos; const cands = [[dx, dz], [dx, 0], [0, dz]];
  // tap-to-walk steers around small obstacles instead of stopping dead
  if (player.moveTarget) for (const a of [0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), sn = Math.sin(a); cands.push([(dx * c - dz * sn) * 0.85, (dx * sn + dz * c) * 0.85]); }
  for (const [mx, mz] of cands) {
    if ((mx || mz) && canStand(p.x + mx, p.z + mz)) { p.x += mx; p.z += mz; p.y = groundAt(p.x, p.z, player.layer); return true; }
  }
  return false;
}

// ---------------------------------------------------------------- the ring (thrown disc)
const ring = { state: 'held', pos: new THREE.Vector3(), vel: new THREE.Vector3(), t: 0, bounces: 0, y: 0, mesh: null, glow: null, trail: [], trailLine: null, layer: 'ground' };
function buildRing() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 28), new THREE.MeshBasicMaterial({ color: C.cyan })));
  const inner = circleLine(0.25, C.ice, 0.8, 16); g.add(inner);
  ring.glow = glow(C.cyan, 2.4, 0.7); g.add(ring.glow);
  scene.add(g); ring.mesh = g;
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  ring.trailLine = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.5 })); ring.trailLine.frustumCulled = false; scene.add(ring.trailLine);
}
function throwRing(target) {
  if (ring.state !== 'held' || state.mode !== 'play' || player.layer === 'ride') return;
  const dir = new THREE.Vector3(target.x - player.pos.x, 0, target.z - player.pos.z);
  if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  dir.normalize();
  ring.state = 'out'; ring.t = 0; ring.bounces = 0; ring.layer = player.layer; ring.hitEcho = false;
  ring.y = player.pos.y + 1.15;
  ring.pos.set(player.pos.x + dir.x * 0.7, ring.y, player.pos.z + dir.z * 0.7);
  ring.vel.copy(dir).multiplyScalar(34); ring.trail = [];
  player.facing = Math.atan2(dir.x, dir.z);
  sfx.throw();
}
function ringBlocked(x, z) {
  if (ring.layer === 'sky') return Math.hypot(x - SKY.x, z - SKY.z) > SKY.r + 2;
  if (Math.abs(x) > HALF - 0.3) return true;
  const g = groundAt(x, z, 'ground');
  if (g !== null && g > ring.y - 0.4) return true;
  if (g === null && !(z > 70.5)) { /* over the void: the ring flies on */ }
  if (z > 71) return true;
  return boxHit(x, z, 0.35, 'ground');
}
function updateRing(dt) {
  const m = ring.mesh;
  if (ring.state === 'held') {
    const bx = player.pos.x - Math.sin(player.facing) * 0.42, bz = player.pos.z - Math.cos(player.facing) * 0.42;
    m.position.set(bx, player.pos.y + 1.0, bz); m.rotation.set(0, player.facing, 0); ring.glow.material.opacity = 0.35;
    ring.trailLine.visible = false; return;
  }
  ring.glow.material.opacity = 0.8; ring.trailLine.visible = true;
  ring.t += dt;
  if (ring.state === 'out') {
    const steps = Math.max(4, Math.ceil(dt * 90)), sdt = dt / steps;
    for (let s = 0; s < steps && ring.state === 'out'; s++) {
      const nx = ring.pos.x + ring.vel.x * sdt, nz = ring.pos.z + ring.vel.z * sdt;
      if (ringBlocked(nx, nz)) {
        const bx = ringBlocked(nx, ring.pos.z), bz = ringBlocked(ring.pos.x, nz);
        if (bx) ring.vel.x *= -1; if (bz) ring.vel.z *= -1; if (!bx && !bz) { ring.vel.x *= -1; ring.vel.z *= -1; }
        ring.bounces++; sfx.bounce(ring.bounces); sparks(ring.pos, C.cyan);
        if (ring.bounces >= 4) ring.state = 'return';
      } else { ring.pos.x = nx; ring.pos.z = nz; }
      ringHits();
    }
    if (ring.t > 1.5) ring.state = 'return';
  } else {
    const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
    const to = target.clone().sub(ring.pos); const dist = to.length();
    ring.vel.copy(to.normalize().multiplyScalar(Math.min(40, 18 + ring.t * 20)));
    ring.pos.addScaledVector(ring.vel, dt);
    ring.y = ring.pos.y;
    if (dist < 1.1) { ring.state = 'held'; sfx.catch(); return; }
    ringHits();
  }
  if (ring.state === 'out') ring.pos.y = ring.y;
  m.position.copy(ring.pos); m.rotation.x = Math.PI / 2; m.rotation.z += dt * 22;
  ring.trail.unshift(ring.pos.clone()); if (ring.trail.length > 16) ring.trail.pop();
  const a = ring.trailLine.geometry.attributes.position;
  for (let i = 0; i < 16; i++) { const p = ring.trail[Math.min(i, ring.trail.length - 1)]; a.setXYZ(i, p.x, p.y, p.z); }
  a.needsUpdate = true;
}
function ringHits() {
  for (const s of shards) {
    if (!s.g.visible || s.active || s.layer !== ring.layer) continue;
    if (ring.pos.distanceTo(s.g.position) < 1.6) { activateShard(s); ring.state = 'return'; }
  }
  if (ring.layer === 'ground') for (const f of flags) {
    if (!f.on && Math.hypot(ring.pos.x - f.x, ring.pos.z - f.z) < 1.3 && Math.abs(ring.pos.y - f.y - 1.5) < 3) switchFlag(f);
  }
  if (echo.state === 'fight') {
    // parry: your ring knocks its rings out of the air
    for (const sh of echo.shots) if (sh.life > 0 && d2(ring.pos, sh.s.position) < 1.1) { sh.life = 0; sh.s.visible = false; sparks(sh.s.position, C.ice); sfx.parry(); }
    if (!ring.hitEcho && d2(ring.pos, echo.g.position) < 1.3) { ring.hitEcho = true; hitEcho(); ring.state = 'return'; }
  }
}
// flags only roll forward: a ricochet can't undo your rollout
function switchFlag(f) {
  if (f.on) return; f.on = true;
  f.lamp.material.color.set(C.cyan); f.frame.material.color.set(C.cyan);
  f.cloth.material.color.set(0x0f6a78); f.cloth.material.opacity = 0.6;
  sfx.flag(true); sparks(new THREE.Vector3(f.x, f.y + 3.2, f.z), C.cyan);
  const n = flags.filter((q) => q.on).length;
  if (n === flags.length) {
    tree.lit = true; tree.speed = 0.9; tree.mat.color.set(C.amber); tree.mat.opacity = 0.8;
    toast('ALL FLAGS ON · rolled out to 100%', 3); sfx.fanfare();
  } else toast(`flag on · ${n}/${flags.length} rolled out`, 1.4);
}

// ---------------------------------------------------------------- the echo (sparring opponent)
// Opt-in duel: step into the ring and press E. Parry its rings with yours, dash through them, or out-throw it.
const echo = { state: 'idle', hp: 5, g: null, body: null, halo: null, angle: 0, cool: 1.5, shots: [], flashT: 0, walls: null, wallK: 0, label: null };
function buildEcho() {
  const g = new THREE.Group();
  echo.body = solidEdges(new THREE.CylinderGeometry(0.3, 0.45, 1.4, 5), C.magenta, 1, 0x1a0710); echo.body.position.y = 0.75; g.add(echo.body);
  const head = solidEdges(new THREE.OctahedronGeometry(0.3), C.magenta, 1, 0x1a0710); head.position.y = 1.72; g.add(head);
  const v = glow(C.magenta, 0.9); v.position.set(0, 1.74, 0.24); g.add(v);
  echo.halo = circleLine(0.5, C.magenta, 0.6, 20); echo.halo.position.set(0, 1.0, -0.42); g.add(echo.halo);
  g.position.set(ARENA.x, 0, ARENA.z); scene.add(g); echo.g = g;
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Group(); s.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: C.magenta }))); s.add(glow(C.magenta, 2.2, 0.8));
    s.visible = false; scene.add(s); echo.shots.push({ s, vel: new THREE.Vector3(), life: 0, bounced: false });
  }
  // light walls rise from the ring when the duel starts
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(ARENA.r, ARENA.r, 2.4, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: C.magenta, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  const lip = circleLine(ARENA.r, C.magenta, 0.8, 64); lip.position.y = 1.2; wall.add(lip);
  wall.position.set(ARENA.x, 0, ARENA.z); wall.visible = false; scene.add(wall); echo.walls = wall;
  interactables.push({ x: ARENA.x, z: ARENA.z, layer: 'ground', r: ARENA.r + 1.5, enabled: () => echo.state === 'idle', label: () => '[E] challenge the echo', act: startDuel });
}
function startDuel() {
  echo.state = 'fight'; echo.cool = 1.8; echo.hp = 5; player.integrity = 3; updateIntegrity();
  echo.label.visible = false;
  toast(isTouch ? 'THE ECHO · a rematch with yourself\ntap it to throw · hit its rings to parry' : 'THE ECHO · a rematch with yourself\nclick to throw · hit its rings to parry · space to dash', 3.4);
  sfx.alarm();
}
function updateEcho(dt, t) {
  echo.wallK = lerp(echo.wallK, echo.state === 'fight' ? 1 : 0, 1 - Math.exp(-dt * 4));
  echo.walls.scale.y = Math.max(0.001, echo.wallK); echo.walls.position.y = 1.2 * echo.wallK; echo.walls.visible = echo.wallK > 0.01;
  if (echo.state === 'dead') return;
  const g = echo.g;
  if (echo.state === 'idle') {
    g.position.set(ARENA.x + Math.sin(t * 0.5) * 1.2, Math.sin(t * 2) * 0.08, ARENA.z);
    g.rotation.y = Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z);
    return;
  }
  if (d2(player.pos, ARENA) > ARENA.r + 6 || player.layer !== 'ground') { resetEcho('the echo waits'); return; }
  const rage = 5 - echo.hp;
  echo.angle += dt * (0.6 + rage * 0.14);
  const tx = ARENA.x + Math.cos(echo.angle) * 4.8, tz = ARENA.z + Math.sin(echo.angle) * 4.8;
  g.position.x = lerp(g.position.x, tx, 1 - Math.exp(-dt * 3)); g.position.z = lerp(g.position.z, tz, 1 - Math.exp(-dt * 3));
  g.rotation.y = Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z);
  echo.flashT -= dt; echo.body.children[0].material.color.set(echo.flashT > 0 ? 0xffffff : C.magenta);
  echo.cool -= dt;
  const tele = echo.cool < 0.45; // telegraph: its ring flares before it throws
  echo.halo.scale.setScalar(tele ? 1 + (0.45 - echo.cool) * 3 : 1); echo.halo.material.opacity = tele ? 1 : 0.6;
  if (echo.cool <= 0) {
    echo.cool = 1.6 - rage * 0.16;
    const sh = echo.shots.find((q) => q.life <= 0);
    if (sh) {
      // once it's hurt, it starts leading its throws
      const speed = 13 + rage * 1.3, dist = d2(player.pos, g.position), lead = echo.hp <= 3 ? 0.65 : 0;
      const aimAt = player.pos.clone().addScaledVector(player.vel, (dist / speed) * lead);
      sh.life = 2.4; sh.bounced = false; sh.s.visible = true; sh.s.position.set(g.position.x, 1.15, g.position.z);
      sh.vel.set(aimAt.x - g.position.x, 0, aimAt.z - g.position.z).normalize().multiplyScalar(speed);
      sfx.enemyThrow();
    }
  }
  for (const sh of echo.shots) {
    if (sh.life <= 0) continue;
    sh.life -= dt; sh.s.position.addScaledVector(sh.vel, dt); sh.s.rotation.x = Math.PI / 2; sh.s.rotation.z += dt * 20;
    // when it's losing, its rings bank once off the light wall
    if (echo.hp <= 2 && !sh.bounced && d2(sh.s.position, ARENA) > ARENA.r) {
      const n = new THREE.Vector3(sh.s.position.x - ARENA.x, 0, sh.s.position.z - ARENA.z).normalize();
      sh.vel.addScaledVector(n, -2 * sh.vel.dot(n)); sh.bounced = true; sfx.bounce(2); sparks(sh.s.position, C.magenta);
    }
    if (sh.life <= 0) { sh.s.visible = false; continue; }
    if (d2(sh.s.position, player.pos) < 0.85 && player.dashT <= 0 && player.hurtT <= 0) {
      sh.life = 0; sh.s.visible = false; player.integrity--; player.hurtT = 0.6; updateIntegrity();
      player.knock.copy(sh.vel).setY(0).normalize().multiplyScalar(16); flash(); sfx.hurt(); sparks(player.pos.clone().setY(1.1), C.magenta);
      if (player.integrity <= 0) {
        derez(player.pos.clone().setY(0.8), C.ice, 40);
        player.pos.set(ARENA.x, 0, ARENA.z + ARENA.r + 5); player.knock.set(0, 0, 0);
        resetEcho('SIGNAL LOST · parry its rings with yours, or dash through them');
      }
    }
  }
}
function resetEcho(msg) {
  echo.state = 'idle'; echo.hp = 5; echo.label.visible = true; for (const sh of echo.shots) { sh.life = 0; sh.s.visible = false; }
  $('#integrity').style.display = 'none'; if (msg) toast(msg, 2.8);
}
function hitEcho() {
  echo.hp--; echo.flashT = 0.15; sfx.echoHit(); sparks(echo.g.position.clone().setY(1.1), C.ice);
  updateIntegrity();
  if (echo.hp <= 0) {
    echo.state = 'dead'; echo.g.visible = false; for (const sh of echo.shots) { sh.life = 0; sh.s.visible = false; }
    derez(echo.g.position.clone().setY(0.8), C.magenta, 90); sfx.derez();
    $('#integrity').style.display = 'none';
    const s = shards.find((q) => q.id === 4); s.g.visible = true; s.hidden = false;
    toast('the echo left something behind', 2.4);
  }
}
function updateIntegrity() {
  const el = $('#integrity'); el.style.display = echo.state === 'fight' ? 'block' : 'none';
  const hp = Math.max(0, player.integrity);
  el.textContent = `you ${'▮'.repeat(hp)}${'▯'.repeat(3 - hp)}   echo ${'▮'.repeat(echo.hp)}${'▯'.repeat(5 - echo.hp)}`;
}

// ---------------------------------------------------------------- fx
const fx = [];
const cubeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.16, 0.16, 0.16));
function derez(at, color, n = 60) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
  const bits = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.LineSegments(cubeGeo, mat); b.position.copy(at).add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.7, 0.9), rand(-0.3, 0.3)));
    scene.add(b); bits.push({ b, v: new THREE.Vector3(rand(-3, 3), rand(1, 6), rand(-3, 3)), r: rand(-6, 6) });
  }
  let t = 0; const floor = at.y - 0.8;
  fx.push((dt) => {
    t += dt; mat.opacity = Math.max(0, 1 - t / 1.8);
    for (const q of bits) { q.v.y -= 14 * dt; q.b.position.addScaledVector(q.v, dt); if (q.b.position.y < floor) { q.b.position.y = floor; q.v.y *= -0.3; q.v.x *= 0.7; q.v.z *= 0.7; } q.b.rotation.x += q.r * dt; q.b.rotation.y += q.r * dt; }
    if (t > 1.8) { bits.forEach((q) => scene.remove(q.b)); mat.dispose(); return false; }
    return true;
  });
}
function sparks(at, color) {
  const list = [];
  for (let i = 0; i < 7; i++) { const s = glow(color, 0.7); s.position.copy(at); scene.add(s); list.push({ s, v: new THREE.Vector3(rand(-6, 6), rand(-1, 5), rand(-6, 6)) }); }
  let t = 0;
  fx.push((dt) => {
    t += dt; for (const q of list) { q.s.position.addScaledVector(q.v, dt); q.s.material.opacity = 1 - t / 0.35; }
    if (t > 0.35) { list.forEach((q) => { scene.remove(q.s); q.s.material.dispose(); }); return false; } return true;
  });
}

// ---------------------------------------------------------------- the machine that builds what you ask for
// A small listener: it pulls nouns, colors, sizes and emoji out of the prompt, composes a body plan plus
// features, and says back what it heard. New builds appear on the stage in front of the head.
const STAGE = new THREE.Vector3(SKY.x, SKY.y, SKY.z - 19);
const RING_SLOTS = [];
for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.4, x = Math.sin(a), z = Math.cos(a); if (z < -0.6) continue; RING_SLOTS.push(new THREE.Vector3(SKY.x + x * 17, SKY.y, SKY.z + z * 17)); }
const SEED_SLOTS = [0, RING_SLOTS.length - 1], USER_SLOTS = RING_SLOTS.map((_, i) => i).filter((i) => !SEED_SLOTS.includes(i));
let userSlot = 0;
const EMOJI = { '🐉': 'dragon', '🐲': 'dragon', '🌧': 'rain', '☔': 'rain', '⛈': 'storm', '🌃': 'city', '🏙': 'city', '🐱': 'cat', '🐈': 'cat', '🐋': 'whale', '🐳': 'whale', '🌙': 'moon', '🌕': 'moon', '🌳': 'tree', '🌲': 'tree', '🔥': 'fire', '⭐': 'star', '🌟': 'star', '🚀': 'rocket', '🌊': 'ocean', '👁': 'eye', '🤖': 'robot', '🌸': 'flower', '🦋': 'butterfly', '🐦': 'bird', '👑': 'crown', '🚗': 'car', '🏰': 'castle', '🐍': 'snake', '🦊': 'fox', '🍄': 'mushroom', '💡': 'light', '🚩': 'flag' };
const COLOR_WORDS = { red: 0.0, crimson: 0.98, orange: 0.07, amber: 0.09, gold: 0.13, golden: 0.13, yellow: 0.15, lime: 0.25, green: 0.33, emerald: 0.38, teal: 0.47, cyan: 0.5, blue: 0.6, indigo: 0.68, purple: 0.75, violet: 0.78, magenta: 0.88, pink: 0.92 };
const BODY = [
  ['tower', /\b(city|tower|building|castle|lighthouse|spire|stack|temple|skyscraper|robot|statue|totem|rocket|house)/],
  ['orbit', /\b(planet|star|moon|sun|galaxy|atom|orbit|balancer|satellite|solar|universe|eye)/],
  ['spiral', /\b(dragon|snake|whale|fish|river|dna|spiral|worm|eel|tornado|serpent|storm)/],
  ['bloom', /\b(tree|forest|flower|plant|garden|root|grow|coral|bonsai|vine|mushroom|logs?)\b/],
  ['lattice', /\b(ocean|sea|field|grid|net|web|desert|map|quilt|chess|swarm|car|train)/],
];
const FEATURES = [
  ['wings', /\b(wings?|bird|dragon|angel|fly|flying|butterfly|bat|plane|owl|phoenix)/],
  ['eyes', /\b(eyes?|cat|owl|face|watch|seeing|robot|head|ghost|monster|dragon|whale|fox)/],
  ['ears', /\b(cat|fox|rabbit|bunny|dog|kitten|wolf)/],
  ['wheels', /\b(car|train|bike|truck|cart|wheels?|rover|bus|tank)/],
  ['rain', /\b(rain|storm|cloud|weep|cry|drizzle|sad)/],
  ['fire', /\b(fire|flame|burn|lava|sun|dragon|phoenix|hot|rocket)/],
  ['flags', /\b(flags?|experiment|test|variant|feature)/],
  ['crown', /\b(king|queen|crown|royal|emperor|empress)/],
  ['moons', /\b(moon|satellite|balancer|orbit)/],
  ['beacon', /\b(lighthouse|beacon|signal|lantern|light|packets?)/],
];
function listen(text) {
  let s = text; for (const [e, w] of Object.entries(EMOJI)) s = s.split(e).join(` ${w} `); s = s.toLowerCase();
  const heard = [];
  let body = null, at = 1e9;
  for (const [k, re] of BODY) { const m = s.match(re); if (m && m.index < at) { at = m.index; body = k; } }
  for (const [, re] of BODY) { const m = s.match(re); if (m) heard.push(m[1]); }
  const feats = [];
  for (const [k, re] of FEATURES) { const m = s.match(re); if (m) { feats.push(k); heard.push(m[1]); } }
  if (body === 'orbit' && feats.includes('moons')) feats.splice(feats.indexOf('moons'), 1);
  let hue = null; for (const [w, h] of Object.entries(COLOR_WORDS)) if (new RegExp('\\b' + w + '\\b').test(s)) { hue = h; heard.push(w); break; }
  const pale = /\b(white|silver|ghostly|pale)\b/.test(s);
  const sm = s.match(/\b(giant|huge|enormous|colossal|massive|big|tiny|small|little|mini|baby)\b/);
  const size = !sm ? 1 : /tiny|small|little|mini|baby/.test(sm[1]) ? 0.65 : 1.35; if (sm) heard.push(sm[1]);
  return { body, feats, hue, pale, size, heard: [...new Set(heard)] };
}
function buildConstruct(prompt, { where = 'stage', silent = false } = {}) {
  const text = prompt.trim().slice(0, 80); if (!text) return null;
  const L = listen(text); const r = mulberry32(fnv(text)); // seeded by exactly what you typed
  const kind = L.body || ['tower', 'orbit', 'spiral', 'bloom', 'lattice'][Math.floor(r() * 5)];
  const hue = L.hue ?? r();
  const col = new THREE.Color().setHSL(hue, L.pale ? 0.1 : 0.85, L.pale ? 0.85 : 0.62);
  const col2 = new THREE.Color().setHSL((hue + 0.12 + r() * 0.2) % 1, L.pale ? 0.15 : 0.9, L.pale ? 0.75 : 0.6);
  const geos = [() => new THREE.BoxGeometry(1, 1, 1), () => new THREE.OctahedronGeometry(0.7), () => new THREE.IcosahedronGeometry(0.7), () => new THREE.TetrahedronGeometry(0.8), () => new THREE.TorusGeometry(0.6, 0.14, 6, 16), () => new THREE.DodecahedronGeometry(0.7)];
  const favorite = Math.floor(r() * geos.length); // each prompt has a favorite primitive
  const prim = (c, op = 0.9, geo = r() < 0.6 ? favorite : Math.floor(r() * geos.length)) => new THREE.LineSegments(new THREE.EdgesGeometry(geos[geo]()), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op }));
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); const parts = [];
  const add = (m, x, y, z, sc = 1, ud = {}) => { m.position.set(x, y, z); Object.assign(m.userData, { s: sc, spin: (r() - 0.5) * 1.4 }, ud); m.scale.setScalar(0.001); body.add(m); parts.push(m); return m; };
  let top = 2;
  if (kind === 'tower') {
    let y = 0.5; const n = 6 + Math.floor(r() * 7);
    for (let i = 0; i < n; i++) { const sc = (1.7 - i * 0.1) * (0.8 + r() * 0.5); add(prim(i % 3 ? col : col2), (r() - 0.5) * 0.4, y, (r() - 0.5) * 0.4, sc); y += sc * 0.9; }
    top = y;
  } else if (kind === 'orbit') {
    add(prim(col), 0, 4, 0, 2.2);
    const rings = 2 + Math.floor(r() * 3);
    for (let i = 0; i < rings; i++) {
      const rr = 2.6 + i * 1.3; const orb = new THREE.Group(); orb.rotation.set(r() * 1.2, 0, r() * 1.2);
      orb.add(circleLine(rr, col2, 0.35)); const moon = prim(col2); moon.position.x = rr; moon.scale.setScalar(0.5); orb.add(moon);
      add(orb, 0, 4, 0, 1, { spin: 0, orbit: 0.4 + r() });
    }
    top = 6.5;
  } else if (kind === 'spiral') {
    const n = 18 + Math.floor(r() * 14), turns = 1.5 + r() * 2;
    for (let i = 0; i < n; i++) { const u = i / n, a = u * turns * Math.PI * 2; add(prim(i % 4 ? col : col2), Math.cos(a) * (2.2 - u), 0.6 + u * 8, Math.sin(a) * (2.2 - u), 0.9 - u * 0.5); }
    top = 8.6;
  } else if (kind === 'bloom') {
    (function br(p, d, len, depth) {
      if (depth < 0) return; const q = p.clone().addScaledVector(d, len); top = Math.max(top, q.y);
      add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), q.clone().sub(p)]), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 })), p.x, p.y, p.z, 1, { spin: 0 });
      if (depth === 0) { add(prim(col2), q.x, q.y, q.z, 0.45); return; }
      for (let k = 0; k < 2 + (r() < 0.3 ? 1 : 0); k++) br(q, d.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.6, r() - 0.5)).normalize(), len * 0.72, depth - 1);
    })(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 2.6, 4);
  } else {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(prim((i + j) % 2 ? col : col2, 0.7), (i - 2) * 1.3, 1, (j - 2) * 1.3, 0.55, { wave: i + j });
    top = 2;
  }
  // features, composed from what it heard
  const F = L.feats;
  if (F.includes('wings')) for (const sd of [-1, 1]) {
    const w = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[0, 0], [3.4, 1.6], [2.8, 0.3], [3.6, -0.3], [2.0, -0.4], [1.2, -0.9], [0, 0]].map(([x, y]) => new THREE.Vector3(sd * x, y, 0))), new THREE.LineBasicMaterial({ color: col2, transparent: true, opacity: 0.85 }));
    add(w, sd * 0.5, top * 0.62, 0, 1, { spin: 0, flap: sd });
  }
  if (F.includes('eyes')) for (const sd of [-1, 1]) add(glow(col2, 1, 1), sd * 0.45, top * 0.86, 1.1, 1.1, { spin: 0, blink: true });
  if (F.includes('ears')) for (const sd of [-1, 1]) add(prim(col, 0.9, 3), sd * 0.6, top + 0.3, 0, 0.6, { spin: 0 });
  if (F.includes('wheels')) for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) { const w = prim(col2, 0.9, 4); w.rotation.y = Math.PI / 2; add(w, x, 0.6, z, 0.8, { spin: 0, roll: true }); }
  if (F.includes('rain')) for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, rr = 0.8 + r() * 2.2; add(lineSegs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.6, 0)], 0x9cc4e4, 0.7), Math.cos(a) * rr, 0, Math.sin(a) * rr, 1, { spin: 0, fall: r(), h: top + 2 }); }
  if (F.includes('fire')) for (let i = 0; i < 5; i++) add(glow(C.orange, 1, 0.9), (r() - 0.5) * 1.2, top + 0.3 + r() * 0.8, (r() - 0.5) * 1.2, 1.6, { spin: 0, flicker: r() * 10 });
  if (F.includes('flags')) for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, fg = new THREE.Group(); fg.add(lineSegs([new THREE.Vector3(), new THREE.Vector3(0, 2.4, 0)], C.ice, 0.8)); const cl = edges(new THREE.PlaneGeometry(1.1, 0.7), C.cyan, 0.9); cl.position.set(0.55, 2.05, 0); fg.add(cl); add(fg, Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, 1, { spin: 0 }); }
  if (F.includes('crown')) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(prim(0xffd36a, 1, 3), Math.cos(a) * 0.8, top + 0.4, Math.sin(a) * 0.8, 0.45); }
  if (F.includes('moons')) { const orb = new THREE.Group(); orb.add(circleLine(3, col2, 0.3)); const m = prim(col2); m.position.x = 3; m.scale.setScalar(0.5); orb.add(m); orb.rotation.x = 0.4; add(orb, 0, top * 0.5, 0, 1, { spin: 0, orbit: 0.8 }); }
  if (F.includes('beacon')) {
    add(glow(0xfff2c0, 1, 1), 0, top + 0.6, 0, 3.5, { spin: 0 });
    const fan = new THREE.Group(); const pts = []; for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 0.35; pts.push(new THREE.Vector3(), new THREE.Vector3(Math.sin(a) * 14, -1.5, Math.cos(a) * 14)); }
    fan.add(lineSegs(pts, 0xfff2c0, 0.12)); add(fan, 0, top + 0.6, 0, 1, { spin: 0, orbit: 0.9 });
  }

  const label = textSprite(`“${text.length > 34 ? text.slice(0, 33) + '…' : text}”`, 0.9, { color: '#cfe8ff', opacity: 0.8, size: 40 });
  label.position.y = top + 2.4; g.add(label);
  g.scale.setScalar(0.6 * L.size);
  // placement: new builds take the stage; the previous one moves out to the ring
  if (where === 'stage') {
    const prev = constructs.find((c) => c.where === 'stage');
    if (prev) moveConstruct(prev, USER_SLOTS[userSlot++ % USER_SLOTS.length]);
  } else removeAt(where);
  g.position.copy(slotPos(where)); g.rotation.y = facing(where); scene.add(g);
  constructs.push({ g, where, kind, parts, body, born: clock.elapsedTime, moveT: 1 });
  const said = L.heard.length ? `heard “${L.heard.join(' · ')}” → ${kind}${F.length ? ' + ' + F.join(' + ') : ''}` : `no words I know yet · dreaming a ${kind} from the shape of your sentence`;
  if (!silent) { sfx.build(r); derez(slotPos(where).clone().setY(SKY.y + 3), col.getHex(), 30); toast(said, 4.5); }
  return said;
}
function slotPos(w) { return w === 'stage' ? STAGE : RING_SLOTS[w]; }
function facing(w) { const p = slotPos(w); return w === 'stage' ? 0 : Math.atan2(SKY.x - p.x, SKY.z - p.z); }
function removeAt(w) { const c = constructs.find((q) => q.where === w); if (c) { scene.remove(c.g); constructs.splice(constructs.indexOf(c), 1); } }
function moveConstruct(c, w) { removeAt(w); c.where = w; c.from = c.g.position.clone(); c.fromRot = c.g.rotation.y; c.moveT = 0; }
function updateConstructs(dt, t) {
  for (const c of constructs) {
    if (c.moveT < 1) {
      c.moveT = Math.min(1, c.moveT + dt / 1.8); const e = ease(c.moveT);
      c.g.position.lerpVectors(c.from, slotPos(c.where), e); c.g.position.y += Math.sin(c.moveT * Math.PI) * 3;
      c.g.rotation.y = lerp(c.fromRot, facing(c.where), e);
    }
    const age = t - c.born;
    c.parts.forEach((m, i) => {
      const u = clamp((age - i * 0.04) / 0.5, 0, 1), ud = m.userData;
      let s = ud.s * (u < 1 ? ease(u) : 1);
      if (ud.spin) m.rotation.y += ud.spin * dt;
      if (ud.orbit) m.rotation.y += ud.orbit * dt;
      if (ud.wave !== undefined) m.position.y = 1 + Math.sin(t * 1.6 + ud.wave * 0.7) * 0.6;
      if (ud.flap) m.rotation.y = ud.flap * Math.sin(t * 3) * 0.5;
      if (ud.roll) m.rotation.z += dt * 3;
      if (ud.fall !== undefined) m.position.y = ud.h - ((t * 4 + ud.fall * ud.h) % ud.h);
      if (ud.blink && (t % 5) < 0.12) s = 0.001;
      if (ud.flicker !== undefined) s *= 0.7 + 0.3 * Math.sin(t * 13 + ud.flicker);
      m.scale.setScalar(Math.max(0.001, s));
    });
    if (c.kind === 'spiral') c.body.rotation.y = t * 0.3;
    if (c.kind === 'bloom') c.body.rotation.y = Math.sin(t * 0.3) * 0.3;
  }
}
const SAVED_KEY = 'hitc-constructs';
function loadConstructs() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (e) { saved = []; }
  ['a lighthouse for lost packets', 'a whale made of query plans'].forEach((p, i) => buildConstruct(p, { where: SEED_SLOTS[i], silent: true }));
  for (const p of saved.slice(-USER_SLOTS.length)) buildConstruct(p, { where: USER_SLOTS[userSlot++ % USER_SLOTS.length], silent: true });
}
function saveConstruct(p) {
  try { const a = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); a.push(p); localStorage.setItem(SAVED_KEY, JSON.stringify(a.slice(-USER_SLOTS.length))); } catch (e) { /* private mode: fine */ }
}

// ---------------------------------------------------------------- sound: all synthesized
const sfx = (() => {
  let ctx = null, master = null, noiseBuf = null, rainGain, windGain, droneGain, muted = false;
  function init() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0.75;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // drone: detuned saws through a slowly breathing low-pass
    droneGain = ctx.createGain(); droneGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 5;
    [[55, 'sawtooth', 0.5], [55.35, 'sawtooth', 0.5], [82.4, 'triangle', 0.3], [110.3, 'sine', 0.15], [164.8, 'sine', 0.06]].forEach(([f, type, v]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = v; o.connect(g); g.connect(lp); o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06; const lg = ctx.createGain(); lg.gain.value = 200; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    lp.connect(droneGain); droneGain.connect(master);
    droneGain.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 4);
    // rain and wind beds
    const loop = (filters, gain) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; let n = s; for (const f of filters) { n.connect(f); n = f; } n.connect(gain); gain.connect(master); s.start(); };
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1100;
    const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 7000;
    rainGain = ctx.createGain(); rainGain.gain.value = 0; loop([hp, lp2], rainGain);
    rainGain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 3);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0; loop([bp], windGain);
  }
  const now = () => ctx.currentTime;
  function tone({ f = 440, f2 = null, type = 'sine', dur = 0.15, vol = 0.2, delay = 0, attack = 0.005, lp = null }) {
    if (!ctx) return; const t0 = now() + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let n = o; if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
    n.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise({ dur = 0.2, vol = 0.2, type = 'bandpass', f = 1000, f2 = null, q = 1, delay = 0 }) {
    if (!ctx) return; const t0 = now() + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t0);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  const note = (base, i) => base * Math.pow(2, PENTA[i % PENTA.length] / 12);
  return {
    init,
    get on() { return !!ctx && !muted; },
    toggle() { if (!ctx) init(); muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.75, now(), 0.05); return !muted; },
    setAltitude(k) { if (!ctx) return; rainGain.gain.setTargetAtTime(0.06 * (1 - k), now(), 0.4); windGain.gain.setTargetAtTime(0.08 * k, now(), 0.4); droneGain.gain.setTargetAtTime(0.07 * (1 - k * 0.5), now(), 0.6); },
    step() { noise({ dur: 0.05, vol: 0.05, type: 'highpass', f: 2600 }); },
    throw() { noise({ dur: 0.28, vol: 0.18, f: 700, f2: 3200, q: 2 }); tone({ f: 330, f2: 990, type: 'square', dur: 0.18, vol: 0.04, lp: 2000 }); },
    bounce(n) { const f = 900 + n * 160 + Math.random() * 60; tone({ f, type: 'sine', dur: 0.14, vol: 0.16 }); tone({ f: f * 2.01, type: 'triangle', dur: 0.08, vol: 0.05 }); },
    catch() { tone({ f: 1320, type: 'sine', dur: 0.06, vol: 0.08 }); tone({ f: 1760, type: 'sine', dur: 0.08, vol: 0.06, delay: 0.04 }); },
    shard() { [0, 2, 4, 5, 7].forEach((i, k) => tone({ f: note(392, i), type: 'triangle', dur: 0.9, vol: 0.09, delay: k * 0.08 })); tone({ f: 98, type: 'sawtooth', dur: 2.5, vol: 0.06, attack: 0.4, lp: 600 }); },
    parry() { tone({ f: 1760, f2: 2640, type: 'triangle', dur: 0.12, vol: 0.1 }); noise({ dur: 0.1, vol: 0.1, type: 'highpass', f: 5000 }); },
    flag(on) { tone({ f: on ? 660 : 440, f2: on ? 990 : 330, type: 'square', dur: 0.1, vol: 0.05, lp: 2400 }); },
    fanfare() { [0, 2, 4, 7, 9].forEach((i, k) => tone({ f: note(523, i), type: 'triangle', dur: 0.5, vol: 0.08, delay: k * 0.1 })); },
    alarm() { [0, 0.22].forEach((d) => tone({ f: 220, f2: 180, type: 'sawtooth', dur: 0.18, vol: 0.07, delay: d, lp: 1400 })); },
    enemyThrow() { noise({ dur: 0.22, vol: 0.12, f: 500, f2: 1800, q: 3 }); tone({ f: 180, f2: 420, type: 'sawtooth', dur: 0.16, vol: 0.04, lp: 1200 }); },
    hurt() { tone({ f: 160, f2: 40, type: 'sawtooth', dur: 0.35, vol: 0.14, lp: 900 }); noise({ dur: 0.2, vol: 0.12, type: 'lowpass', f: 900 }); },
    echoHit() { tone({ f: 520, f2: 260, type: 'square', dur: 0.14, vol: 0.07, lp: 2400 }); },
    derez() { for (let i = 0; i < 22; i++) tone({ f: 1400 * Math.pow(0.9, i) * (1 + Math.random() * 0.05), type: 'square', dur: 0.05, vol: 0.05, delay: i * 0.035, lp: 3000 }); noise({ dur: 1, vol: 0.08, f: 3000, f2: 200 }); },
    bump() { tone({ f: 220, f2: 140, type: 'square', dur: 0.1, vol: 0.05, lp: 1000 }); tone({ f: 880, type: 'sine', dur: 0.08, vol: 0.04, delay: 0.05 }); },
    denied() { tone({ f: 196, type: 'square', dur: 0.12, vol: 0.05, lp: 900 }); tone({ f: 147, type: 'square', dur: 0.2, vol: 0.05, delay: 0.12, lp: 900 }); },
    lift(up) { if (!ctx) return; tone({ f: up ? 70 : 280, f2: up ? 280 : 70, type: 'sawtooth', dur: 4.4, vol: 0.08, attack: 0.6, lp: 700 }); noise({ dur: 4.4, vol: 0.08, f: up ? 300 : 2000, f2: up ? 2000 : 300, q: 1 }); },
    build(r) { const base = 220 * Math.pow(2, Math.floor(r() * 5) / 12); for (let i = 0; i < 8; i++) tone({ f: note(base, Math.floor(r() * 9)), type: r() < 0.5 ? 'triangle' : 'sine', dur: 0.4, vol: 0.07, delay: i * 0.07 }); },
    open() { tone({ f: 880, f2: 1760, type: 'sine', dur: 0.12, vol: 0.04 }); },
    jack() { tone({ f: 1200, f2: 40, type: 'sine', dur: 0.6, vol: 0.15 }); noise({ dur: 0.4, vol: 0.12, f: 4000, f2: 200 }); },
  };
})();

// ---------------------------------------------------------------- UI
const state = { mode: 'splash', found: 0, district: -1, toastT: 0, escArmed: 0, hinted: [true, false, false, false] };
let toastTimer = 0;
function toast(msg, secs = 2) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), secs * 1000); }
function flash() { const el = $('#flash'); el.style.transition = 'none'; el.style.opacity = 0.35; requestAnimationFrame(() => { el.style.transition = 'opacity .45s'; el.style.opacity = 0; }); }
let typeTimer = 0;
function openPanel(m) {
  state.mode = 'panel'; const P = $('#panel'); P.querySelector('.k').textContent = m.k; P.querySelector('h2').textContent = m.h;
  const b = P.querySelector('.b'); clearInterval(typeTimer);
  // typewriter, but keep links intact: type plain text, then swap in the HTML
  const tmp = document.createElement('div'); tmp.innerHTML = m.b; const plain = tmp.textContent; let i = 0; b.textContent = '';
  typeTimer = setInterval(() => { i += 3; b.textContent = plain.slice(0, i); if (i >= plain.length) { clearInterval(typeTimer); b.innerHTML = m.b; } }, 16);
  P.classList.add('on'); sfx.open();
}
function closePanel() { clearInterval(typeTimer); $('#panel').classList.remove('on'); $('#oracle').classList.remove('on'); state.mode = 'play'; canvas.focus?.(); }
function openMemory(s) { openPanel(s.mem); }
function activateShard(s) {
  if (s.active) return; s.active = true; if (s.career) state.found++;
  s.beam.material.opacity = 0.08; s.core.children[0].material.opacity = 0.5;
  sfx.shard(); sparks(s.g.position, s.color); updateMem();
  openPanel(s.mem);
  if (s.career && state.found === 3) { unlockLift(); setTimeout(() => toast('three memories recovered · the lift is open', 3), 400); }
}
function updateMem() {
  const career = shards.filter((s) => s.career);
  $('#mem .d').textContent = career.map((s) => (s.active ? '◆' : '◇')).join('') + (shards.find((s) => s.id === 4)?.active ? ' ✦' : '');
  $('#mem .l').textContent = state.found < 3 ? `memories ${state.found}/3` : 'the lift is open';
}
function openOracle() {
  state.mode = 'oracle'; $('#oracle').classList.add('on'); sfx.open();
  const inp = $('#oracle-in'); inp.value = ''; setTimeout(() => inp.focus(), 30);
}
$('#oracle form').addEventListener('submit', (e) => {
  e.preventDefault(); const v = $('#oracle-in').value.trim(); if (!v) return;
  closePanel(); buildConstruct(v); saveConstruct(v);
});
$('#oracle .ideas').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { $('#oracle-in').value = e.target.textContent; $('#oracle-in').focus(); } });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanel));

function jackOut(e) {
  e?.preventDefault?.(); if (state.mode === 'jackout') return;
  state.mode = 'jackout'; sfx.jack(); $('#jackout').classList.add('on');
  setTimeout(() => { location.href = TEXT_MODE_URL; }, 650);
}
$('#jack').addEventListener('click', jackOut);
$('#mute').addEventListener('click', (e) => { const on = sfx.toggle(); e.currentTarget.textContent = on ? '♪ on' : '♪ off'; e.currentTarget.blur(); });

// ---------------------------------------------------------------- ride
let ride = null;
function startRide(dir) {
  state.mode = 'ride'; player.layer = 'ride'; ring.state = 'held';
  player.pos.set(LIFT.x, player.pos.y, LIFT.z);
  ride = { dir, t: 0, dur: 4.6, from: dir === 'up' ? 12 : SKY.y, to: dir === 'up' ? SKY.y : 12 };
  sfx.lift(dir === 'up'); toast(dir === 'up' ? 'ascending · 上へ' : 'descending · 下へ', 2);
}
function updateRide(dt) {
  ride.t += dt; const u = clamp(ride.t / ride.dur, 0, 1);
  player.pos.y = lerp(ride.from, ride.to, ease(u));
  if (u >= 1) {
    player.layer = ride.dir === 'up' ? 'sky' : 'ground'; state.mode = 'play';
    if (ride.dir === 'up') { player.pos.z = SKY.z + 4; player.pos.y = SKY.y; } else { player.pos.z = LIFT.z + 4; player.pos.y = 12; }
    ride = null;
  }
}

// ---------------------------------------------------------------- input
const keys = {};
const aim = new THREE.Vector3(); let aimValid = false;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function screenToGround(cx, cy, h) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  plane.constant = -h; const out = new THREE.Vector3(); return ray.ray.intersectPlane(plane, out) ? out : null;
}
addEventListener('keydown', (e) => {
  if (state.mode === 'splash') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('#enter').click(); } else if (e.code === 'Escape') location.href = TEXT_MODE_URL; return; }
  if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') closePanel(); return; }
  if (e.code === 'Escape') {
    if (state.mode === 'panel' || state.mode === 'oracle') closePanel();
    else if (performance.now() < state.escArmed) jackOut();
    else { state.escArmed = performance.now() + 2500; toast('jack out to text mode?  press esc again', 2.5); }
    return;
  }
  if (e.code === 'KeyE' || e.code === 'Enter') { if (state.mode === 'panel') { closePanel(); return; } if (state.mode === 'play') interact(); return; }
  if (e.code === 'KeyM') { $('#mute').click(); return; }
  if (e.code === 'Space') { e.preventDefault(); dash(); return; }
  if (e.code === 'KeyF') { throwRing(aimValid ? aim : forwardPoint()); return; }
  keys[e.code] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function forwardPoint() { return new THREE.Vector3(player.pos.x + Math.sin(player.facing) * 10, 0, player.pos.z + Math.cos(player.facing) * 10); }
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const p = screenToGround(e.clientX, e.clientY, player.pos.y + 1.15); if (p) { aim.copy(p); aimValid = true; }
});
canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play') return;
  const p = screenToGround(e.clientX, e.clientY, player.pos.y + 1.15); if (!p) return;
  if (e.pointerType === 'mouse') { if (e.button === 0) throwRing(p); else if (e.button === 2) player.moveTarget = p; return; }
  // touch: tap near something throwable → throw at it, otherwise walk there
  const targets = [...shards.filter((s) => s.g.visible && !s.active && s.layer === player.layer).map((s) => s.g.position), ...flags.map((f) => new THREE.Vector3(f.x, f.y, f.z)), ...(echo.state === 'fight' ? [echo.g.position] : [])];
  const near = targets.find((q) => d2(q, p) < 2.5 && d2(q, player.pos) > 3);
  if (near) throwRing(near); else player.moveTarget = p;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
$('#t-throw').addEventListener('click', () => {
  const targets = [...shards.filter((s) => s.g.visible && !s.active && s.layer === player.layer).map((s) => s.g.position), ...(echo.state === 'fight' ? [echo.g.position] : []), ...flags.filter((f) => !f.on).map((f) => new THREE.Vector3(f.x, f.y, f.z))];
  const near = targets.filter((q) => d2(q, player.pos) < 22).sort((a, b) => d2(a, player.pos) - d2(b, player.pos))[0];
  throwRing(near || forwardPoint());
});
$('#t-act').addEventListener('click', () => { if (state.mode === 'panel') closePanel(); else if (state.mode === 'play') { if (!interact()) dash(); } });
function dash() { if (state.mode !== 'play' || player.dashCd > 0 || player.layer === 'ride') return; player.dashT = 0.16; player.dashCd = 0.7; sfx.throw(); ripple(player.pos.x, player.pos.y, player.pos.z, 2); }
function nearestInteractable() {
  let best = null, bd = 1e9;
  for (const it of interactables) { if (it.layer !== player.layer || !it.enabled()) continue; const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z); if (d < it.r && d < bd) { best = it; bd = d; } }
  return best;
}
function interact() { const it = nearestInteractable(); if (it) { it.act(); return true; } return false; }

// ---------------------------------------------------------------- per-frame
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 9, 74), camLook = new THREE.Vector3(0, 1, 50);
function updatePlayer(dt) {
  player.dashCd -= dt; player.hurtT -= dt;
  let ix = 0, iz = 0;
  if (state.mode === 'play') {
    if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (ix || iz) player.moveTarget = null;
    else if (player.moveTarget) { const dx = player.moveTarget.x - player.pos.x, dz = player.moveTarget.z - player.pos.z, d = Math.hypot(dx, dz); if (d < 0.4) player.moveTarget = null; else { ix = dx / d; iz = dz / d; } }
  }
  const len = Math.hypot(ix, iz); if (len) { ix /= len; iz /= len; player.facing = Math.atan2(ix, iz); }
  let speed = 8.5;
  if (player.dashT > 0) { player.dashT -= dt; speed = 26; if (!len) { ix = Math.sin(player.facing); iz = Math.cos(player.facing); } }
  const vx = (len || player.dashT > 0 ? ix * speed : 0) + player.knock.x, vz = (len || player.dashT > 0 ? iz * speed : 0) + player.knock.z;
  player.knock.multiplyScalar(Math.exp(-dt * 7));
  let moved = false;
  if (player.layer !== 'ride' && (vx || vz)) { moved = tryMove(vx * dt, vz * dt); if (!moved && player.moveTarget) player.moveTarget = null; }
  player.vel.set(len ? ix * speed : 0, 0, len ? iz * speed : 0);
  const moving = len > 0 && moved && state.mode === 'play';
  if (moving && (player.stepT -= dt) <= 0) { player.stepT = 0.32; sfx.step(); ripple(player.pos.x, player.pos.y, player.pos.z, 0.6); }
  const m = player.mesh; m.position.copy(player.pos);
  m.rotation.y += ((((player.facing - m.rotation.y) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * (1 - Math.exp(-dt * 14));
  m.children[0].position.y = 0.72 + (moving ? Math.abs(Math.sin(clock.elapsedTime * 11)) * 0.06 : 0);
  m.visible = !(player.hurtT > 0 && Math.floor(player.hurtT * 20) % 2);
  for (const R of ripples) { if (R.t >= 1) continue; R.t += dt * 1.4; R.r.scale.setScalar(0.2 + R.t * R.size * 1.6); R.r.material.opacity = 0.45 * (1 - R.t); if (R.t >= 1) R.r.visible = false; }
}
function updateCamera(dt) {
  const sky = player.layer === 'sky';
  const off = state.mode === 'ride' ? new THREE.Vector3(0, 3, 17) : sky ? new THREE.Vector3(0, 9, 20) : new THREE.Vector3(0, 7.5, 13);
  const look = state.mode === 'ride' ? new THREE.Vector3(0, 2, -6) : sky ? new THREE.Vector3(0, 5, -12) : new THREE.Vector3(0, 2.6, -9);
  const k = 1 - Math.exp(-dt * (state.mode === 'ride' ? 2.5 : 4));
  camPos.lerp(player.pos.clone().add(off), k); camLook.lerp(player.pos.clone().add(look), k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function updateEnv(dt) {
  const k = smooth(28, 62, camera.position.y);
  env.k = k;
  scene.fog.color.copy(FOG_LOW).lerp(FOG_HIGH, k); scene.background.copy(scene.fog.color);
  scene.fog.density = lerp(0.022, 0.0045, k);
  env.stars.material.opacity = k; env.stars.visible = k > 0.01; env.moon.visible = k > 0.01;
  rain.visible = k < 0.6; rain.material.opacity = 0.32 * (1 - k);
  sfx.setAltitude(k);
}
const HINTS = ['', 'the cars drive themselves · mind the traffic', 'hit the flags with your ring to roll them out\nthe lift is at the far end', 'the terminal ahead builds whatever you ask for'];
function updateHUD() {
  const d = player.layer === 'sky' || (state.mode === 'ride' && player.pos.y > 40) ? 3 : player.pos.z > -6 ? 0 : player.pos.z > -88 ? 1 : 2;
  if (d !== state.district) {
    state.district = d; const L = $('#loc'); L.style.opacity = 0;
    setTimeout(() => {
      L.querySelector('.name').textContent = DISTRICTS[d].name; L.querySelector('.sub').textContent = DISTRICTS[d].sub;
      L.querySelector('.lvl').innerHTML = ['01', '02', '03', '∞'].map((x, i) => (i === d ? `<b>${x}</b>` : x)).join(' ▸ ');
      L.style.opacity = 1;
    }, 300);
    if (!state.hinted[d]) { state.hinted[d] = true; setTimeout(() => toast(HINTS[d], 3.5), 1600); }
  }
  const it = state.mode === 'play' ? nearestInteractable() : null; const act = $('#act');
  if (it) { act.textContent = isTouch ? it.label().replace('[E]', '[act]') : it.label(); act.classList.add('on'); } else act.classList.remove('on');
}
function updateShardProximity() {
  if (state.mode !== 'play') return;
  for (const s of shards) if (!s.active && s.g.visible && s.layer === player.layer && d2(s.g.position, player.pos) < 1.4 && Math.abs(s.g.position.y - 1.6 - player.pos.y) < 1.5) activateShard(s);
}
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 10), t = clock.elapsedTime;
  if (state.mode !== 'splash') {
    if (state.mode === 'ride') updateRide(dt);
    updatePlayer(dt); updateRing(dt); updateEcho(dt, t); updateShardProximity();
    updateHUD();
  }
  for (const f of animated) f(dt, t);
  for (let i = fx.length - 1; i >= 0; i--) if (!fx[i](dt)) fx.splice(i, 1);
  updateConstructs(dt, t);
  updateCamera(dt); updateEnv(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
const SPOTS = {
  start: [0, 60, 'ground'], arena: [ARENA.x, ARENA.z + ARENA.r + 3, 'ground'], ring: [ARENA.x, ARENA.z + 3, 'ground'], yard: [0, -20, 'ground'],
  fork: [0, -100, 'ground'], lift: [0, -146, 'ground'], sky: [0, SKY.z + 4, 'sky'],
};
function teleport(name) {
  const s = SPOTS[name]; if (!s) return; player.layer = s[2]; player.pos.set(s[0], 0, s[1]); player.pos.y = groundAt(s[0], s[1], s[2]);
  camPos.copy(player.pos).add(new THREE.Vector3(0, 9, 14)); camLook.copy(player.pos);
}
async function boot() {
  try { await Promise.race([document.fonts.load('500 48px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fall back to system mono */ }
  buildPlatforms(); buildSkyline(); buildTrailhead(); buildYard(); buildFork(); buildLift(); buildSky(); buildAtmosphere();
  makeShard(4, ARENA.x, 0, ARENA.z, C.magenta, MEMORIES.echo, { hidden: true, career: false });
  buildPlayer(); buildRing(); buildEcho();
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(windowPts, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(windowCols, 3));
  scene.add(new THREE.Points(wg, new THREE.PointsMaterial({ size: 0.55, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  loadConstructs(); updateMem();
  const q = new URLSearchParams(location.search);
  if (q.get('at')) teleport(q.get('at'));
  // splash: render the city behind it
  requestAnimationFrame(frame);
  if (isTouch) {
    $('#keys').innerHTML = 'tap to walk · tap glowing things or <kbd>throw</kbd> · <kbd>act</kbd> to interact';
    document.querySelectorAll('[data-close]').forEach((b) => { b.textContent = 'close'; });
  }
  const enter = $('#enter'); enter.disabled = false; enter.textContent = 'enter the city';
  enter.addEventListener('click', () => {
    sfx.init(); $('#splash').remove(); $('#hud').hidden = false; document.body.classList.add('playing'); state.mode = 'play'; clock.getDelta();
    setTimeout(() => toast(isTouch ? 'tap to walk · tap a glowing thing to throw your ring' : 'click to throw your ring · it always comes back', 3.2), 1200);
  }, { once: true });
}
boot();

// test / debug handle
window.__world = { state, player, shards, echo, flags, teleport, buildConstruct, throwRing, interact, activateShard, startDuel, constructs, listen, get ring() { return ring; } };
