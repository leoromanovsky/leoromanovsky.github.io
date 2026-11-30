// Head in the Cloud: a small, wet, explorable city. Prototype.
// Everything is procedural: geometry, canvas textures and synthesized sound. Only three.js is loaded.
import * as THREE from 'three';
import { EffectComposer } from '/assets/js/vendor/three-addons/postprocessing/EffectComposer.js';
import { RenderPass } from '/assets/js/vendor/three-addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '/assets/js/vendor/three-addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '/assets/js/vendor/three-addons/postprocessing/OutputPass.js';

const $ = (s) => document.querySelector(s);
const TEXT_MODE_URL = '/';

// ---------------------------------------------------------------- palette
const C = {
  pink: 0xff2f6d, teal: 0x2fd6d0, amber: 0xffa040, sodium: 0xffb36b, warm: 0xffd9a8,
  red: 0xff3030, ice: 0xd8e6f0, orange: 0xff6a2b, violet: 0xa060ff, bg: 0x07090d, steel: 0x2a2d33,
};

// ---------------------------------------------------------------- utils
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hot = (c, k = 3) => new THREE.Color(c).multiplyScalar(k); // values above 1 feed the bloom
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- feature check
function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
if (!hasWebGL()) { $('#enter').textContent = 'this browser can’t render the city'; $('#keys').hidden = true; throw new Error('no webgl'); }
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');

// ---------------------------------------------------------------- renderer
const canvas = $('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio, isTouch ? 1.5 : 1.75);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const FOG_LOW = new THREE.Color(C.bg), FOG_HIGH = new THREE.Color(0x0c1020);
scene.background = FOG_LOW.clone();
scene.fog = new THREE.FogExp2(C.bg, 0.026);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.7, 0.5, 0.9);
composer.addPass(bloom); composer.addPass(new OutputPass());
function fitCamera() { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 72 : 55; camera.updateProjectionMatrix(); }
fitCamera();
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); fitCamera(); });

// light: a dim polluted sky, a little moon, and practical lights in the street
scene.add(new THREE.HemisphereLight(0x3a4562, 0x0b0906, 1.1));
const moonLight = new THREE.DirectionalLight(0x7f8fb8, 0.55); moonLight.position.set(-40, 90, 50); scene.add(moonLight);

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const beamTex = canvasTex(8, 128, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
});
const rectTex = canvasTex(16, 16, (g) => { g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(3, 2, 10, 12); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(1, 0, 14, 16); });
const cloudTex = canvasTex(128, 128, (g) => {
  for (let i = 0; i < 18; i++) {
    const x = 64 + rand(-28, 28), y = 64 + rand(-16, 16), r = rand(18, 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
});
function noiseFill(g, w, h, base, amt) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}
const facadeTex = canvasTex(256, 256, (g) => {
  noiseFill(g, 256, 256, '#2a2d33', 22);
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let x = 0; x <= 256; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${rand(0.05, 0.3)})`; g.fillRect(rand(0, 256), rand(0, 256), rand(2, 7), rand(30, 140)); }
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(rand(0, 230), rand(0, 240), rand(14, 26), rand(6, 10)); } // vents
});
facadeTex.wrapS = facadeTex.wrapT = THREE.RepeatWrapping;
const asphaltTex = canvasTex(256, 256, (g) => {
  noiseFill(g, 256, 256, '#15171b', 26);
  for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(0,0,0,${rand(0.1, 0.3)})`; g.beginPath(); g.ellipse(rand(0, 256), rand(0, 256), rand(8, 40), rand(4, 18), rand(0, 3), 0, 7); g.fill(); }
});
asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
const puddleTex = canvasTex(256, 256, (g) => { // roughness: dark = glossy puddles
  noiseFill(g, 256, 256, '#8a8a8a', 40);
  for (let i = 0; i < 16; i++) {
    const x = rand(0, 256), y = rand(0, 256), r = rand(14, 46);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(10,10,10,.95)'); gr.addColorStop(1, 'rgba(10,10,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
}, false);
puddleTex.wrapS = puddleTex.wrapT = THREE.RepeatWrapping;

function textTex(lines, { color = '#ffffff', size = 56, weight = 500, glow = 18, vertical = false } = {}) {
  lines = Array.isArray(lines) ? lines : [lines];
  const font = `${weight} ${size}px "IBM Plex Mono", ui-monospace, monospace`;
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const chars = vertical ? [...lines[0]] : null, pad = glow + 8;
  const w = vertical ? size * 1.2 + pad * 2 : Math.ceil(Math.max(...lines.map((l) => m.measureText(l).width))) + pad * 2;
  const h = vertical ? chars.length * size * 1.05 + pad * 2 : lines.length * size * 1.25 + pad * 2;
  const tex = canvasTex(w, h, (g) => {
    g.font = font; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = glow; g.textBaseline = 'middle'; g.textAlign = 'center';
    if (vertical) chars.forEach((ch, i) => g.fillText(ch, w / 2, pad + size * 0.55 + i * size * 1.05));
    else lines.forEach((l, i) => g.fillText(l, w / 2, pad + size * 0.62 + i * size * 1.25));
  });
  return { tex, aspect: w / h };
}
function textPlane(lines, height, opts = {}) {
  const { tex, aspect } = textTex(lines, opts);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: opts.opacity ?? 1 });
  mat.color.setScalar(opts.k ?? 1);
  return new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), mat);
}
function textSprite(lines, height, opts = {}) {
  const { tex, aspect } = textTex(lines, opts);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: opts.opacity ?? 1, fog: opts.fog ?? true });
  mat.color.setScalar(opts.k ?? 1);
  const s = new THREE.Sprite(mat); s.scale.set(height * aspect, height, 1); return s;
}

// ---------------------------------------------------------------- materials and primitives
const MAT = {
  concrete: [0xb8bcc6, 0xa8aab0, 0xc4c0b8, 0x9aa2ae].map((c) => new THREE.MeshStandardMaterial({ color: c, map: facadeTex, roughness: 0.93, metalness: 0.05 })),
  metal: new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.45, metalness: 0.8 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.7, metalness: 0.3 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.85, side: THREE.DoubleSide }),
  paint: new THREE.MeshStandardMaterial({ color: 0x55554f, roughness: 0.8 }),
};
function boxGeo(w, h, d, tile = 7) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, (uv.getX(k) * dims[f][0]) / tile, (uv.getY(k) * dims[f][1]) / tile); }
  return g;
}
function glow(color, size, opacity = 1, k = 3, fog = true) {
  const mat = new THREE.SpriteMaterial({ map: glowTex, color: hot(color, k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity, fog });
  const s = new THREE.Sprite(mat); s.scale.setScalar(size); return s;
}
// wet-street reflection: a stretched smear of light laid on the ground, running toward the viewer
function streak(x, y, z, color, width, len, opacity = 0.25) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), new THREE.MeshBasicMaterial({ map: glowTex, color: hot(color, 1.4), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.04, z + len * 0.38); scene.add(m); return m;
}
// a cone of light hanging from its apex (rain-lit lamp, projector, searchlight)
function beam(height, radius, color, opacity = 0.08, k = 1.5) {
  const geo = new THREE.ConeGeometry(radius, height, 24, 1, true); geo.translate(0, -height / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: beamTex, color: hot(color, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  return new THREE.Mesh(geo, mat);
}
function lineSegs(points, color, opacity = 1, additive = false) {
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !additive }));
}
function circlePts(r, n = 48, y = 0) { const pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } return pts; }
function holoLine(points, color, k = 2, opacity = 0.85, loop = false) {
  const mat = new THREE.LineBasicMaterial({ color: hot(color, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  return loop ? new THREE.Line(geo, mat) : new THREE.LineSegments(geo, mat);
}
function holoEdges(geo, color, k = 2, opacity = 0.85) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: hot(color, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
}
const holos = []; // materials that flicker like cheap projectors
function flickers(mat) { mat.userData.base = mat.opacity; holos.push(mat); return mat; }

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
const STALL = { x: -14, z: 30 };
const DISTRICTS = [
  { name: 'TRAILHEAD', sub: 'level 01 · strava · infrastructure' },
  { name: 'AUTONOMY YARD', sub: 'level 02 · uber · self-driving' },
  { name: 'THE FORK', sub: 'level 03 · eppo · experimentation' },
  { name: 'HEAD IN THE CLOUD', sub: 'level ∞ · type to build' },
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
const boxes = [];
function addBox(cx, cz, w, d, layer = 'ground') { boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, layer }); }
function boxHit(x, z, pad, layer) {
  for (const b of boxes) if (b.layer === layer && x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) return true;
  return false;
}

// ---------------------------------------------------------------- static city
const animated = [];
const windowPts = [], windowCols = [];
const WINDOW_COLORS = [[0xffc27a, 0.5], [0xdfe8ff, 0.28], [C.teal, 0.12], [C.pink, 0.1]].map(([c, w]) => [new THREE.Color(c), w]);
function windowColor() { let r = Math.random(); for (const [c, w] of WINDOW_COLORS) { if ((r -= w) <= 0) return c; } return WINDOW_COLORS[0][0]; }
const blinkers = [];
const lamps = [];

// animated ad screens: a few channels drawn on canvases, shared by many screens
const ADS = [
  { a: '#ff2f6d', b: '#2a0620', top: 'ON CALL', sub: '24/7' },
  { a: '#2fd6d0', b: '#04202a', top: 'RUN', sub: 'log every mile' },
  { a: '#ffa040', b: '#2a1004', top: '200 OK', sub: 'all systems' },
  { a: '#c8d2ff', b: '#0e1230', top: 'SHIP IT', sub: 'behind a flag' },
  { a: '#b070ff', b: '#16062a', top: 'P99', sub: 'under 40ms' },
];
const channels = ADS.map((ad) => { const c = document.createElement('canvas'); c.width = 160; c.height = 240; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return { ad, c, tex }; });
function drawAd(ch, t) {
  const g = ch.c.getContext('2d'), W = 160, H = 240, { a, b, top, sub } = ch.ad;
  const gr = g.createLinearGradient(0, 0, W * 0.3, H); gr.addColorStop(0, b); gr.addColorStop(clamp(0.5 + 0.35 * Math.sin(t * 0.35), 0.05, 0.95), a); gr.addColorStop(1, b);
  g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.45; g.fillStyle = b; g.beginPath(); g.arc(W / 2 + Math.sin(t * 0.25) * 18, H * 0.68, 52, 0, 7); g.fill();
  g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '600 38px "IBM Plex Mono", monospace'; g.fillText(top, W / 2, 70);
  g.font = '400 17px "IBM Plex Mono", monospace'; g.fillText(sub, W / 2, 98);
  g.globalAlpha = 0.22; g.fillStyle = '#000'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.globalAlpha = 0.1; g.fillStyle = '#fff'; g.fillRect(0, (t * 50) % H, W, 12);
  g.globalAlpha = 1; ch.tex.needsUpdate = true;
}
let screenLights = 0;
function adScreen(x, y, z, rotY, w, h, chIdx, { light = false, k = 1.6, reflect = 0 } = {}) {
  const ch = channels[chIdx % channels.length];
  const mat = new THREE.MeshBasicMaterial({ map: ch.tex }); mat.color.setScalar(k);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m);
  if (light && screenLights < 6) {
    screenLights++;
    const pl = new THREE.PointLight(new THREE.Color(ch.ad.a), 90, 26, 1.6);
    pl.position.set(x + Math.sin(rotY) * 3, y - h * 0.2, z + Math.cos(rotY) * 3); scene.add(pl);
  }
  if (reflect) streak(x + Math.sin(rotY) * 1.5, reflect, z, new THREE.Color(ch.ad.a).getHex(), w * 0.8, 9, 0.18);
  return m;
}

function tower(cx, cz, w, d, baseY, h, { lit = 0.14, collide = true, roof = true } = {}) {
  const m = new THREE.Mesh(boxGeo(w, h, d), pick(MAT.concrete)); m.position.set(cx, baseY + h / 2, cz); scene.add(m);
  const faces = [[0, 1, w, d / 2], [0, -1, w, -d / 2], [1, 0, d, w / 2], [-1, 0, d, -w / 2]];
  for (const [fx, fz, span, off] of faces) {
    for (let y = baseY + 1.4; y < baseY + h - 0.8; y += 1.4) {
      for (let s = -span / 2 + 0.7; s < span / 2 - 0.5; s += 1.1) {
        if (Math.random() > lit) continue;
        const x = fx ? cx + off + fx * 0.06 : cx + s, z = fx ? cz + s : cz + off + fz * 0.06;
        windowPts.push(x, y, z); const c = windowColor(); windowCols.push(c.r * 2.2, c.g * 2.2, c.b * 2.2);
      }
    }
  }
  if (roof) {
    const top = baseY + h;
    for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) {
      const bw = rand(1.2, 3), bd = rand(1.2, 3), bh = rand(0.8, 2.2);
      const b = new THREE.Mesh(boxGeo(bw, bh, bd), MAT.concrete[0]); b.position.set(cx + rand(-w / 3, w / 3), top + bh / 2, cz + rand(-d / 3, d / 3)); scene.add(b);
    }
    if (Math.random() < 0.6) {
      const ax = cx + rand(-w / 3, w / 3), az = cz + rand(-d / 3, d / 3), ah = rand(3, 10);
      scene.add(lineSegs([new THREE.Vector3(ax, top, az), new THREE.Vector3(ax, top + ah, az)], 0x3a3e46, 1));
      const bl = glow(C.red, 1.1, 1, 4); bl.position.set(ax, top + ah, az); scene.add(bl); blinkers.push({ s: bl, o: Math.random() * 2 });
    }
  }
  if (collide) addBox(cx, cz, w, d);
  return m;
}
const SIGNS = ['OPEN', 'NO SIGNAL', '24H', 'DATA', 'LOGS', 'P99', '200 OK', 'ON CALL', 'CACHE', 'RETRY', 'KM 42', 'UPTIME', 'HOTEL', 'NIGHT SHIFT', 'BAR', 'ROOMS'];
const signs = [];
function neonSign(x, y, z, faceX, text, color, groundY) {
  const vertical = text.length <= 5 && !/\s/.test(text);
  const s = textPlane(text, vertical ? text.length * 1.3 : 1.2, { color, vertical, size: 64, k: 2.6 });
  s.position.set(x, y, z); s.rotation.y = faceX > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(s);
  if (y - groundY < 12) streak(x + faceX * 1.2, groundY, z, new THREE.Color(color).getHex(), 1.4, 7, 0.16);
  const sg = { s, base: 2.6, x, z, y, next: rand(1, 6), flaky: Math.random() < 0.3 };
  signs.push(sg);
}
function streetLamp(x, y, z, side) {
  scene.add(lineSegs([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 5.4, z), new THREE.Vector3(x, y + 5.4, z), new THREE.Vector3(x - side * 1.3, y + 5.7, z)], 0x4a4e56, 1));
  const hx = x - side * 1.3;
  const head = glow(C.sodium, 1.6, 1, 3); head.position.set(hx, y + 5.55, z); scene.add(head);
  const cone = beam(5.5, 2.2, C.sodium, 0.022, 1); cone.position.set(hx, y + 5.5, z); scene.add(cone);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: glowTex, color: hot(C.sodium, 0.9), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(hx, y + 0.03, z); scene.add(pool);
  const st = streak(hx, y, z, C.sodium, 1.2, 8, 0.2);
  addBox(x, z, 0.5, 0.5);
  lamps.push({ head, cone, pool, st, x: hx, z, y });
}

function buildPlatforms() {
  for (const p of PLATFORMS) {
    const len = p.maxZ - p.minZ, cz = (p.minZ + p.maxZ) / 2;
    const slab = new THREE.Mesh(boxGeo(HALF * 2, 90, len), MAT.concrete[3]); slab.position.set(0, p.y - 45.02, cz); scene.add(slab);
    const gg = new THREE.PlaneGeometry(HALF * 2, len); const uv = gg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * HALF * 2) / 14, (uv.getY(i) * len) / 14);
    const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x9aa0aa, map: asphaltTex, roughnessMap: puddleTex, roughness: 1, metalness: 0.35 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, p.y, cz); scene.add(ground);
    // curbs, worn lane paint
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(boxGeo(0.4, 0.18, len), MAT.concrete[1]); curb.position.set(sx * 17, p.y + 0.09, cz); scene.add(curb);
    }
    const dash = []; for (let z = p.minZ + 2; z < p.maxZ - 2; z += 5) dash.push(new THREE.Vector3(0, p.y + 0.02, z), new THREE.Vector3(0, p.y + 0.02, z + 2.2));
    scene.add(lineSegs(dash, 0x6a6a60, 0.5));
    // guardrails + hazard lights where the platform ends in a drop
    for (const ez of [p.minZ, p.maxZ]) {
      const posts = [];
      for (let x = -HALF; x <= HALF; x += 2) {
        if (Math.abs(x) < 6 && ez !== 70) continue; // gap for the ramp
        posts.push(new THREE.Vector3(x, p.y, ez), new THREE.Vector3(x, p.y + 1.1, ez));
      }
      posts.push(new THREE.Vector3(-HALF, p.y + 1.1, ez), new THREE.Vector3(ez === 70 ? HALF : -6, p.y + 1.1, ez));
      if (ez !== 70) posts.push(new THREE.Vector3(6, p.y + 1.1, ez), new THREE.Vector3(HALF, p.y + 1.1, ez));
      scene.add(lineSegs(posts, 0x4a4e56, 0.9));
      for (let x = -HALF + 2; x < HALF; x += 6) { if (Math.abs(x) < 6 && ez !== 70) continue; const h = glow(C.amber, 0.7, 0.9, 3); h.position.set(x, p.y + 1.2, ez); scene.add(h); blinkers.push({ s: h, o: x * 0.05, slow: true }); }
    }
    // towers lining the street, leaving a corridor
    for (const side of [-1, 1]) {
      let z = p.maxZ - rand(1, 4);
      while (z > p.minZ + 4) {
        const d = rand(5, 11), w = rand(7, 12);
        if (z - d < p.minZ + 1) break;
        const cx = side * (HALF - w / 2 - rand(0, 1.5));
        if (p.id === 0 && side < 0 && Math.abs(z - d / 2 - STALL.z) < 6 + d / 2) { z -= d + 2; continue; }
        const h = rand(14, 50) + p.id * 6;
        tower(cx, z - d / 2, w, d, p.y, h);
        const innerX = cx - side * (w / 2 + 0.08), zc = z - d / 2;
        const r = Math.random();
        if (r < 0.28 && d > 6) adScreen(innerX - side * 0.02, p.y + rand(7, 12), zc, side > 0 ? -Math.PI / 2 : Math.PI / 2, d * 0.7, d * 1.05, Math.floor(rand(0, 5)), { light: true, reflect: p.y });
        else if (r < 0.8) neonSign(innerX, p.y + rand(3.5, Math.min(h - 2, 14)), zc + rand(-d / 4, d / 4), -side, pick(SIGNS), pick(['#ff2f6d', '#2fd6d0', '#ffa040', '#dfe8ff', '#b070ff']), p.y);
        z -= d + rand(1.5, 4);
      }
    }
    for (let z = p.maxZ - 6; z > p.minZ + 3; z -= 13) for (const side of [-1, 1]) {
      if (p.id === 0 && side < 0 && Math.abs(z - STALL.z) < 6) continue;
      streetLamp(side * 15.5, p.y, z, side);
    }
  }
  // ramps, with a conduit whose status lights chase uphill, shifting from one era's colour to the next
  const ERA = [[C.orange, C.teal], [C.teal, C.pink]];
  RAMPS.forEach((r, ri) => {
    const L = Math.hypot(r.maxZ - r.minZ, r.y1 - r.y0), ang = Math.atan2(r.y1 - r.y0, r.maxZ - r.minZ);
    const m = new THREE.Mesh(boxGeo(r.hw * 2, 0.5, L), MAT.concrete[1]); m.position.set(0, (r.y0 + r.y1) / 2 - 0.25, (r.minZ + r.maxZ) / 2); m.rotation.x = ang; scene.add(m);
    const rails = [];
    for (const sx of [-r.hw, r.hw]) { rails.push(new THREE.Vector3(sx, r.y0 + 1.1, r.maxZ), new THREE.Vector3(sx, r.y1 + 1.1, r.minZ)); for (let i = 0; i <= 6; i++) { const t = i / 6; const z = lerp(r.maxZ, r.minZ, t), y = lerp(r.y0, r.y1, t); rails.push(new THREE.Vector3(sx, y, z), new THREE.Vector3(sx, y + 1.1, z)); } }
    scene.add(lineSegs(rails, 0x4a4e56, 0.9));
    const a = new THREE.Color(ERA[ri][0]), b = new THREE.Color(ERA[ri][1]);
    const leds = [];
    for (let i = 0; i < 14; i++) { const t = i / 13; const s = glow(a.getHex(), 0.45, 1, 3); s.position.set(-r.hw + 0.25, lerp(r.y0, r.y1, t) + 0.5, lerp(r.maxZ, r.minZ, t)); s.material.color.copy(a).lerp(b, t).multiplyScalar(3); scene.add(s); leds.push(s); }
    animated.push((dt, t) => { leds.forEach((s, i) => { s.material.opacity = 0.15 + 0.85 * Math.max(0, Math.sin(t * 4 - i * 0.6)) ** 4; }); });
  });
}

function buildSkyline() {
  for (let i = 0; i < 70; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * rand(48, 150), z = rand(-330, 90), w = rand(10, 28), d = rand(10, 28), h = rand(60, 165);
    tower(x, z, w, d, -90, h, { lit: 0.05, collide: false, roof: Math.random() < 0.5 });
    if (Math.random() < 0.12) adScreen(x - side * (w / 2 + 0.1), rand(10, 40), z, side > 0 ? -Math.PI / 2 : Math.PI / 2, d * 0.8, d * 1.2, i, { k: 1.4 });
  }
  // a giant billboard on a megastructure: it doubles as the quiet quest hint
  const bbCanvas = document.createElement('canvas'); bbCanvas.width = 512; bbCanvas.height = 256;
  const bbTex = new THREE.CanvasTexture(bbCanvas); bbTex.colorSpace = THREE.SRGBColorSpace;
  const bbMat = new THREE.MeshBasicMaterial({ map: bbTex }); bbMat.color.setScalar(1.5);
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), bbMat); bb.position.set(52, 34, -60); bb.rotation.y = -0.75; scene.add(bb);
  const msgs = () => (state.found < 3
    ? [['FIND', 'THE MEMORIES'], [`${state.found} / 3`, 'RECOVERED'], ['3 MEMORIES', 'OPEN THE LIFT']]
    : [['UP', 'TAKE THE LIFT'], ['TYPE', 'TO BUILD'], ['∞', 'HEAD IN THE CLOUD']]);
  let idx = 0, next = 0;
  animated.push((dt, t) => {
    if (t < next) return; next = t + 3.2;
    const [a, b] = msgs()[idx++ % 3]; const g = bbCanvas.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, '#2a0620'); gr.addColorStop(1, '#0a0418');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.textAlign = 'center';
    g.fillStyle = '#ff2f6d'; g.font = '600 96px "IBM Plex Mono", monospace'; g.fillText(a, 256, 132);
    g.fillStyle = '#e8eef8'; g.font = '500 30px "IBM Plex Mono", monospace'; g.fillText(b, 256, 200);
    g.globalAlpha = 0.25; g.fillStyle = '#000'; for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 512, 2); g.globalAlpha = 1;
    bbTex.needsUpdate = true;
  });
  // searchlights sweeping the cloud deck from the far towers
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.position.set((i % 2 ? 1 : -1) * rand(60, 110), rand(20, 50), rand(-250, 20)); scene.add(g);
    const b = beam(90, 5, 0xdfe8ff, 0.04, 1); b.rotation.x = Math.PI; g.add(b);
    const ph = rand(0, 9);
    animated.push((dt, t) => { g.rotation.z = Math.sin(t * 0.21 + ph) * 0.5; g.rotation.x = Math.cos(t * 0.17 + ph) * 0.35; });
  }
  // spinners crossing the canyon
  for (let i = 0; i < 7; i++) {
    const v = new THREE.Group();
    v.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 3.4), MAT.metal));
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.5), MAT.dark); cab.position.set(0, 0.45, -0.3); v.add(cab);
    for (const sx of [-0.55, 0.55]) { const hl = glow(0xeaf2ff, 1.4, 1, 4); hl.position.set(sx, 0, -1.75); v.add(hl); }
    const tl = glow(C.red, 1.1, 1, 4); tl.position.z = 1.75; v.add(tl);
    const belly = glow(0x5a8aff, 1.6, 0.8, 4); belly.position.y = -0.4; v.add(belly);
    scene.add(v);
    const y = rand(18, 34), x0 = rand(-40, 40), dir = Math.random() < 0.5 ? 1 : -1, speed = rand(8, 18), phase = rand(0, 400);
    v.rotation.y = dir > 0 ? 0 : Math.PI;
    animated.push((dt, t) => {
      const z = 100 - ((t * speed + phase) % 420);
      v.position.set(x0 + Math.sin(t * 0.2 + i) * 4, y + Math.sin(t * 0.5 + i) * 0.4, dir > 0 ? z : -320 - z + 100);
      belly.material.opacity = (t * 1.5 + i) % 1 < 0.15 ? 1 : 0.15;
    });
  }
  // steam vents and low smog
  for (let i = 0; i < 10; i++) {
    const p = pick(PLATFORMS); const x = pick([-1, 1]) * rand(8, 13), z = rand(p.minZ + 4, p.maxZ - 4);
    const puffs = [];
    for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x5a6474, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); puffs.push({ s, o: k / 6 }); }
    animated.push((dt, t) => {
      for (const pf of puffs) {
        const u = (t * 0.22 + pf.o) % 1;
        pf.s.position.set(x + Math.sin(u * 5 + i) * 0.8, p.y + u * 8, z);
        pf.s.scale.setScalar(2 + u * 8); pf.s.material.opacity = 0.16 * Math.sin(u * Math.PI);
      }
    });
  }
  for (let i = 0; i < 40; i++) {
    const p = pick(PLATFORMS);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x4a5468, transparent: true, depthWrite: false, opacity: 0.35 }));
    s.position.set(rand(-26, 26), p.y + rand(0.5, 3), rand(p.minZ, p.maxZ)); s.scale.set(rand(14, 26), rand(3, 6), 1); scene.add(s);
    const v = rand(0.2, 0.6); animated.push((dt) => { s.position.x += dt * v; if (s.position.x > 28) s.position.x = -28; });
  }
  animated.push((dt, t) => { for (const b of blinkers) b.s.material.opacity = b.slow ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6 + b.o)) : ((t + b.o) % 2 < 0.18 ? 1 : 0.08); });
}

// ---------------------------------------------------------------- figures: you, and the runners
function makeFigure(accent = C.warm, scale = 1) {
  const g = new THREE.Group();
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 1.25, 12), MAT.dark); coat.position.y = 0.66; g.add(coat);
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.32, 12), MAT.dark); shoulders.position.y = 1.36; g.add(shoulders);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), MAT.metal); head.position.y = 1.66; g.add(head);
  const collar = glow(accent, 0.35, 1, 4); collar.position.set(0, 1.5, 0.2); g.add(collar);
  g.scale.setScalar(scale);
  return g;
}

// ---------------------------------------------------------------- memories: projected holograms, each marked by a searchlight
const shards = [];
const interactables = []; // {x,z,layer,r,enabled(),label(),act()}
const flags = [];
let tree = null;

const MEMORIES = {
  strava: {
    k: 'memory 01 · strava', h: 'Strava infrastructure',
    b: 'I was an early engineer on Strava’s infrastructure team.\n\nAthletes upload runs, rides and swims from around the world. Our team ran the systems that store that data and serve it back.',
  },
  uber: {
    k: 'memory 02 · uber', h: 'Self-driving cars',
    b: 'I worked on Uber’s self-driving car program.\n\nUber’s engineering blog covers how the program’s machine-learning models were versioned and managed through their life cycle: <a href="https://www.uber.com/blog/machine-learning-model-life-cycle-version-control/" target="_blank" rel="noopener">read the post</a>.',
  },
  eppo: {
    k: 'memory 03 · eppo → datadog', h: 'Eppo, now Datadog',
    b: 'I’m a founding software engineer at Eppo, an experimentation and feature-flagging platform. Teams use it to ship changes behind flags and measure their impact with experiments.\n\nDatadog acquired Eppo in 2025.',
  },
  longtail: {
    k: 'memory ✦ · the long tail', h: 'Long-tail bugs',
    b: 'Some bugs show up once in a million requests: a brief spike on a graph, or a p99.9 that won’t settle.\n\nYou rarely fix one on first sight. You instrument the place it appeared, wait for it to recur, and capture it.\n\nThis one took three repros.',
  },
  plaque: {
    k: 'colophon', h: 'How this was built',
    b: 'No modeling tools and no asset store. I described this city to an AI model in plain language and refined it over many iterations. Geometry, textures and sound are all generated in code.\n\nThe brief began: “since the blog is head in the cloud … the blade runner world that was very dark and mysterious, lent itself towards exploration.”\n\nThe terminal behind you is simpler. It is a keyword-based generator: type a description and it builds a hologram from the words it recognizes.',
  },
};

function makeMemory(id, x, y, z, color, mem, extra) {
  const base = new THREE.Group(); base.position.set(x, y, z); scene.add(base);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.9, 16), MAT.metal); ped.position.y = 0.45; base.add(ped);
  const lens = glow(color, 0.7, 1, 4); lens.position.y = 0.95; base.add(lens);
  const proj = beam(1.5, 0.95, color, 0.14, 1.4); proj.rotation.x = Math.PI; proj.position.y = 0.95; base.add(proj);
  const pool = glow(color, 3.2, 0.3, 1.2); pool.position.y = 0.08; base.add(pool);
  addBox(x, z, 0.9, 0.9);
  const holo = new THREE.Group(); holo.position.set(x, y + 2.3, z); scene.add(holo);
  const core = holoEdges(new THREE.OctahedronGeometry(0.55), color, 2.4, 0.9); flickers(core.material); holo.add(core);
  const ring = holoLine(circlePts(0.95, 40), color, 1.6, 0.45, true); ring.rotation.x = Math.PI / 2.4; flickers(ring.material); holo.add(ring);
  if (extra) holo.add(extra(color));
  const search = new THREE.Group(); search.position.set(x, y + 1, z); scene.add(search);
  const sb = beam(85, 3.4, color, 0.055, 1.2); sb.rotation.x = Math.PI; search.add(sb);
  const s = { id, g: holo, core, base, search, color, mem, active: false, layer: 'ground', career: true, baseY: y };
  animated.push((dt, t) => {
    core.rotation.y += dt * (s.active ? 0.3 : 1); ring.rotation.z += dt * 0.5;
    holo.position.y = y + 2.3 + Math.sin(t * 1.4 + id) * 0.12;
    search.rotation.z = Math.sin(t * 0.3 + id) * 0.28; search.rotation.x = Math.cos(t * 0.23 + id * 2) * 0.22;
  });
  interactables.push({ x, z, layer: 'ground', r: 2.3, enabled: () => s.active, label: () => '[E] open memory', act: () => openPanel(s.mem) });
  shards.push(s); return s;
}
const extraRoutes = (c) => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const pts = circlePts(0.5 + i * 0.22, 30).map((p, k) => p.multiplyScalar(1 + Math.sin(k * 0.9 + i) * 0.18)); const l = holoLine(pts, c, 1.4, 0.6, true); l.position.y = -0.9; flickers(l.material); g.add(l); } return g; };
const extraCar = (c) => { const e = holoEdges(new THREE.BoxGeometry(0.5, 0.2, 0.9), c, 1.6, 0.7); e.position.y = -0.9; flickers(e.material); return e; };
const extraFork = (c) => { const l = holoLine([new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0, -0.8, 0), new THREE.Vector3(0, -0.8, 0), new THREE.Vector3(-0.4, -0.45, 0), new THREE.Vector3(0, -0.8, 0), new THREE.Vector3(0.4, -0.45, 0)], c, 1.6, 0.7); flickers(l.material); return l; };

function buildTrailhead() {
  const y = 0;
  // night runners with headlamps, looping the streets
  for (let i = 0; i < 4; i++) {
    const pts = []; const cx = rand(-4, 6), cz = rand(16, 54), rx = rand(6, 11), rz = rand(8, 14);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; pts.push(new THREE.Vector3(clamp(cx + Math.cos(a) * rx * rand(0.7, 1.2), -12, 13), y, clamp(cz + Math.sin(a) * rz * rand(0.7, 1.2), 4, 66))); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    for (let r = 0; r < 2; r++) {
      const f = makeFigure(0xffffff, 0.82); scene.add(f);
      const lamp = glow(0xf4f8ff, 0.45, 1, 3); lamp.position.set(0, 1.52, 0.22); f.add(lamp);
      const tail = glow(C.red, 0.4, 1, 4); tail.position.set(0, 1.2, -0.25); f.add(tail);
      const off = r / 2 + i * 0.13, sp = rand(0.012, 0.02);
      animated.push((dt, t) => {
        const u = (t * sp + off) % 1, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
        f.position.set(p.x, y + Math.abs(Math.sin(t * 9 + i)) * 0.08, p.z); f.rotation.y = Math.atan2(tg.x, tg.z);
        tail.material.opacity = (t * 2 + r) % 1 < 0.5 ? 1 : 0.1;
      });
    }
  }
  // a late-night food stall, steam rising
  const S = STALL;
  const counter = new THREE.Mesh(boxGeo(3.2, 1.1, 1.4), MAT.concrete[2]); counter.position.set(S.x, y + 0.55, S.z); scene.add(counter);
  const canopy = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), MAT.cloth); canopy.position.set(S.x, y + 2.7, S.z + 0.3); canopy.rotation.x = -Math.PI / 2 + 0.25; scene.add(canopy);
  for (const sx of [-1.9, 1.9]) scene.add(lineSegs([new THREE.Vector3(S.x + sx, y, S.z - 0.6), new THREE.Vector3(S.x + sx, y + 2.9, S.z - 0.6)], 0x4a4e56));
  const warm = glow(0xffc98a, 2.6, 0.9, 2.5); warm.position.set(S.x, y + 2.2, S.z + 0.2); scene.add(warm);
  const pl = new THREE.PointLight(0xffb070, 30, 11, 1.6); pl.position.set(S.x, y + 2.1, S.z + 1); scene.add(pl);
  const sign = textPlane('OPEN LATE', 0.55, { color: '#ff2f6d', k: 2.8 }); sign.position.set(S.x, y + 3.35, S.z + 1.3); scene.add(sign);
  for (const sx of [-0.9, 0, 0.9]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 10), MAT.metal); st.position.set(S.x + sx, y + 0.35, S.z + 1.3); scene.add(st); }
  streak(S.x, y, S.z + 1, 0xffb070, 3, 6, 0.2);
  addBox(S.x, S.z, 3.4, 1.6);
  const ts = textSprite('TRAILHEAD', 0.8, { color: '#ffa040', k: 0.9 }); ts.position.set(0, 9.5, 46); scene.add(ts);
  makeMemory(1, 12, y, 18, C.orange, MEMORIES.strava, extraRoutes);
}

const cars = [];
const lidarPool = [];
function buildYard() {
  const y = 6, cz = -47;
  const corners = [[-13, -22], [13, -22], [13, 22], [-13, 22]];
  const pts = [];
  corners.forEach(([x, z], i) => { const [nx, nz] = corners[(i + 1) % 4]; pts.push(new THREE.Vector3(x, y + 0.02, z + cz), new THREE.Vector3(lerp(x, nx, 0.5), y + 0.02, lerp(z, nz, 0.5) + cz)); });
  const road = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const rp = road.getPoints(240);
  const dashes = []; for (let i = 0; i < rp.length - 1; i += 4) dashes.push(rp[i], rp[i + 1]);
  scene.add(lineSegs(dashes, 0x8a8a7a, 0.6));
  for (const off of [-2, 2]) {
    const e = rp.map((p, i) => { const tt = road.getTangentAt(i / rp.length); return new THREE.Vector3(p.x + tt.z * off, p.y, p.z - tt.x * off); });
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(e), new THREE.LineBasicMaterial({ color: 0x5a5a52, transparent: true, opacity: 0.6 })));
  }
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    car.add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 3.9), MAT.metal));
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 2), MAT.dark); cab.position.set(0, 0.6, -0.2); car.add(cab);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.32, 14), MAT.metal); pod.position.y = 1.05; car.add(pod);
    const podLed = glow(C.red, 0.5, 1, 4); podLed.position.set(0.28, 1.05, 0); pod.add(podLed);
    for (const sx of [-0.65, 0.65]) {
      const hl = glow(0xeef4ff, 1.4, 1, 5); hl.position.set(sx, 0.05, 1.97); car.add(hl);
      const tl = glow(C.red, 0.8, 1, 4); tl.position.set(sx, 0.1, -1.97); car.add(tl);
    }
    const hb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8), new THREE.MeshBasicMaterial({ map: glowTex, color: hot(0xeef4ff, 0.7), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    hb.rotation.x = -Math.PI / 2; hb.position.set(0, -0.42, 5.6); car.add(hb);
    car.position.y = y + 0.45; scene.add(car);
    cars.push({ car, pod, u: i / 4, speed: 7 + i * 0.6, scan: rand(0, 1.2) });
  }
  const lg = new THREE.BufferGeometry().setFromPoints(circlePts(1, 72));
  for (let i = 0; i < 12; i++) { const l = new THREE.Points(lg, new THREE.PointsMaterial({ color: hot(C.red, 3), size: 0.09, transparent: true, opacity: 0, depthWrite: false })); l.visible = false; scene.add(l); lidarPool.push({ l, t: 1 }); }
  animated.push((dt) => {
    for (const c of cars) {
      c.u = (c.u + (dt * c.speed) / road.getLength()) % 1;
      const p = road.getPointAt(c.u), tg = road.getTangentAt(c.u);
      c.car.position.x = p.x; c.car.position.z = p.z; c.car.rotation.y = Math.atan2(tg.x, tg.z);
      c.pod.rotation.y += dt * 9;
      if ((c.scan -= dt) <= 0) { c.scan = 1.3; const L = lidarPool.find((q) => q.t >= 1); if (L) { L.t = 0; L.l.visible = true; L.l.position.set(p.x, y + 0.05, p.z); } }
      if (player.layer === 'ground' && Math.abs(player.pos.y - y) < 1 && d2(player.pos, c.car.position) < 1.9) {
        const dx = player.pos.x - c.car.position.x, dz = player.pos.z - c.car.position.z, l = Math.hypot(dx, dz) || 1;
        player.knock.set((dx / l) * 14, 0, (dz / l) * 14); sfx.bump();
      }
    }
    for (const L of lidarPool) {
      if (L.t >= 1) continue; L.t += dt * 0.8;
      L.l.scale.setScalar(0.6 + L.t * 8); L.l.material.opacity = 0.9 * (1 - L.t);
      if (L.t >= 1) L.l.visible = false;
    }
  });
  // a scanner mast at the heart of the yard, sweeping red lasers
  scene.add(lineSegs([new THREE.Vector3(0, y, cz - 4), new THREE.Vector3(0, y + 9, cz - 4)], 0x4a4e56));
  const fan = new THREE.Group(); fan.position.set(0, y + 9, cz - 4); scene.add(fan);
  const fpts = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 0.4 - 0.2; fpts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.sin(a) * 26, -9, Math.cos(a) * 26)); }
  fan.add(holoLine(fpts, C.red, 1.6, 0.12));
  const fl = glow(C.red, 0.8, 1, 4); fan.add(fl);
  animated.push((dt) => { fan.rotation.y += dt * 1.1; });
  addBox(0, cz - 4, 0.4, 0.4);
  const ys = textSprite('AUTONOMY YARD', 0.8, { color: '#2fd6d0', k: 0.9 }); ys.position.set(0, y + 9.5, -16); scene.add(ys);
  makeMemory(2, 0, y, cz, C.teal, MEMORIES.uber, extraCar);
}

function buildFork() {
  const y = 12, cz = -124;
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.5, 32), MAT.metal); dais.position.set(0, y + 0.25, cz); scene.add(dais);
  const lens = glow(C.amber, 1.4, 1, 3); lens.position.set(0, y + 0.6, cz); scene.add(lens);
  const pj = beam(3, 2, C.amber, 0.1, 1.3); pj.rotation.x = Math.PI; pj.position.set(0, y + 0.55, cz); scene.add(pj);
  addBox(0, cz, 4.2, 4.2);
  // the experiment tree: a projected decision tree, one beam splitting into A and B forever
  const segs = [], leaves = []; const rng = mulberry32(42);
  (function branch(p, dir, len, depth, path) {
    const q = p.clone().addScaledVector(dir, len); segs.push(p, q); const np = [...path, q];
    if (depth === 0) { leaves.push(np); return; }
    const axis = new THREE.Vector3(Math.cos(depth * 1.9 + rng()), 0, Math.sin(depth * 1.9 + rng())).cross(dir).normalize();
    for (const s of [-1, 1]) branch(q, dir.clone().applyAxisAngle(axis, s * (0.42 + rng() * 0.2)).normalize(), len * 0.74, depth - 1, np);
  })(new THREE.Vector3(0, y + 0.6, cz), new THREE.Vector3(0, 1, 0), 4, 6, [new THREE.Vector3(0, y + 0.6, cz)]);
  const treeLines = holoLine(segs, 0xffe0b0, 1.3, 0.55); flickers(treeLines.material); scene.add(treeLines);
  const pulses = [];
  for (let i = 0; i < 14; i++) { const s = glow(C.amber, 0.9, 1, 3); scene.add(s); pulses.push({ s, path: pick(leaves), u: Math.random() }); }
  tree = { mat: treeLines.material, pulses, lit: false, speed: 0.35 };
  animated.push((dt) => {
    for (const p of pulses) {
      p.u += dt * tree.speed;
      if (p.u >= 1) { p.u = 0; p.path = pick(leaves); p.s.material.color.copy(hot(tree.lit ? C.amber : Math.random() < 0.5 ? C.teal : C.pink, 3)); }
      const f = p.u * (p.path.length - 1), i = Math.floor(f), k = f - i;
      p.s.position.lerpVectors(p.path[i], p.path[Math.min(i + 1, p.path.length - 1)], k);
    }
  });
  // feature flags: physical banners on poles, each with a status lamp
  for (const fx of [-11, 11]) for (const fz of [-104, -116, -132, -144]) {
    const g = new THREE.Group(); g.position.set(fx, y, fz); scene.add(g);
    g.add(lineSegs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 4, 0)], 0x6a6e76));
    const mat = MAT.cloth.clone(); mat.emissive = new THREE.Color(0x000000);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), mat); cloth.position.set(-Math.sign(fx) * 0.9, 3.3, 0); g.add(cloth);
    const lamp = glow(C.red, 0.8, 1, 4); lamp.position.y = 4.1; g.add(lamp);
    flags.push({ g, cloth, lamp, on: false, x: fx, z: fz, y });
    addBox(fx, fz, 0.4, 0.4);
  }
  animated.push((dt, t) => { for (const f of flags) f.cloth.rotation.y = Math.sin(t * 2 + f.z) * 0.25; });
  const fs = textSprite('THE FORK', 0.8, { color: '#ff2f6d', k: 0.9 }); fs.position.set(0, y + 9.5, -98); scene.add(fs);
  makeMemory(3, 6, y, -108, C.pink, MEMORIES.eppo, extraFork);
}

// the lift: an open steel shaft with a lit cab
let liftLamp, liftCab;
function buildLift() {
  const r = 1.8, pts = [];
  const cs = [[-r, -r], [r, -r], [r, r], [-r, r]];
  for (const [x, z] of cs) pts.push(new THREE.Vector3(LIFT.x + x, 12, LIFT.z + z), new THREE.Vector3(LIFT.x + x, SKY.y, LIFT.z + z));
  for (let yy = 12; yy < SKY.y; yy += 4) for (let i = 0; i < 4; i++) { const [ax, az] = cs[i], [bx, bz] = cs[(i + 1) % 4]; if (i === 2) continue; pts.push(new THREE.Vector3(LIFT.x + ax, yy, LIFT.z + az), new THREE.Vector3(LIFT.x + bx, yy + 4, LIFT.z + bz)); }
  scene.add(lineSegs(pts, 0x50545c, 0.9));
  liftCab = new THREE.Group(); liftCab.position.set(LIFT.x, 12, LIFT.z); scene.add(liftCab);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.2), MAT.metal); floor.position.y = -0.1; liftCab.add(floor);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 3.2), MAT.metal); roof.position.y = 3; liftCab.add(roof);
  const cpts = []; for (const [x, z] of cs) cpts.push(new THREE.Vector3(x * 0.85, 0, z * 0.85), new THREE.Vector3(x * 0.85, 3, z * 0.85));
  liftCab.add(lineSegs(cpts, 0x6a6e76));
  const inner = glow(0xffe2bf, 1.6, 0.6, 1.4); inner.position.y = 2.6; liftCab.add(inner);
  liftLamp = glow(C.red, 1, 1, 4); liftLamp.position.set(LIFT.x, 15.6, LIFT.z + r + 0.1); scene.add(liftLamp);
  const sign = textSprite('LIFT', 0.7, { color: '#dfe8ff', k: 1.6 }); sign.position.set(LIFT.x, 16.6, LIFT.z + r); scene.add(sign);
  interactables.push({
    x: LIFT.x, z: LIFT.z, layer: 'ground', r: 2.6, enabled: () => true,
    label: () => (state.found >= 3 ? '[E] ride up' : `[E] lift locked · ${state.found}/3 memories`),
    act: () => { if (state.found >= 3) startRide('up'); else { toast(`the lift needs ${3 - state.found} more ${3 - state.found === 1 ? 'memory' : 'memories'}`); sfx.denied(); } },
  });
  interactables.push({ x: SKY.x, z: SKY.z, layer: 'sky', r: 2.4, enabled: () => true, label: () => '[E] descend to the city', act: () => startRide('down') });
}
function unlockLift() { liftLamp.material.color.copy(hot(0xdfffff, 3)); }

// ---------------------------------------------------------------- above the cloud deck
const constructs = [];
let headGroup;
const env = { k: 0, stars: null, moon: null };
function buildSky() {
  const y = SKY.y;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(SKY.r, SKY.r * 0.7, 3, 64), MAT.concrete[1]); deck.position.set(SKY.x, y - 1.5, SKY.z); scene.add(deck);
  const paint = new THREE.Mesh(new THREE.RingGeometry(13.6, 14, 96), MAT.paint); paint.rotation.x = -Math.PI / 2; paint.position.set(SKY.x, y + 0.02, SKY.z); scene.add(paint);
  for (const [w, d, ox] of [[0.6, 5, -1.4], [0.6, 5, 1.4], [2.8, 0.6, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.paint); p.rotation.x = -Math.PI / 2; p.position.set(SKY.x + ox, y + 0.02, SKY.z + 7); scene.add(p); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const b = glow(i % 2 ? 0xffffff : C.red, 0.6, 1, 4); b.position.set(SKY.x + Math.cos(a) * (SKY.r - 0.4), y + 0.25, SKY.z + Math.sin(a) * (SKY.r - 0.4)); scene.add(b); blinkers.push({ s: b, o: i * 0.11 }); }
  // the head in the cloud: a colossal sculpture, lit from below
  headGroup = new THREE.Group(); headGroup.position.set(SKY.x, y + 12, SKY.z - 36); scene.add(headGroup);
  const hg = new THREE.SphereGeometry(10, 48, 36);
  const pos = hg.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    r += 0.22 * Math.exp(-(v.x * v.x * 60 + (v.y + 0.05) * (v.y + 0.05) * 10)) * Math.max(0, v.z);
    r += 0.08 * Math.exp(-((v.y - 0.25) ** 2) * 60) * Math.max(0, v.z);
    r -= 0.1 * Math.exp(-(((Math.abs(v.x) - 0.32) ** 2) * 80 + ((v.y - 0.12) ** 2) * 80)) * Math.max(0, v.z);
    if (v.y < -0.3) r *= 1 - Math.abs(v.x) * 0.35 * (-v.y - 0.3);
    pos.setXYZ(i, v.x * r * 10 * 0.82, v.y * r * 10 * 1.15, v.z * r * 10 * 0.95);
  }
  hg.computeVertexNormals();
  headGroup.add(new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x4a4d55, roughness: 0.8, metalness: 0.2, flatShading: true })));
  const l1 = new THREE.PointLight(C.teal, 110, 80, 1.6); l1.position.set(16, -12, 16); headGroup.add(l1);
  const l2 = new THREE.PointLight(C.pink, 80, 80, 1.6); l2.position.set(-16, -10, 14); headGroup.add(l2);
  const eyes = [];
  for (const sx of [-1, 1]) { const e = glow(0xffd9a8, 1.6, 0.9, 4, false); e.position.set(sx * 2.7, 1.3, 8.4); headGroup.add(e); eyes.push(e); }
  animated.push((dt, t) => {
    headGroup.rotation.y = Math.sin(t * 0.13) * 0.3; headGroup.rotation.x = Math.sin(t * 0.09) * 0.05;
    headGroup.position.y = y + 12 + Math.sin(t * 0.4) * 0.5;
    const o = (t % 7) < 0.12 ? 0.05 : 0.9; eyes.forEach((e) => { e.material.opacity = o; });
  });
  // the terminal
  const term = new THREE.Mesh(boxGeo(1.4, 1.6, 0.7), MAT.concrete[0]); term.position.set(SKY.x, y + 0.8, SKY.z - 13); scene.add(term);
  const tc = document.createElement('canvas'); tc.width = 256; tc.height = 160; const tg = tc.getContext('2d');
  tg.fillStyle = '#12020a'; tg.fillRect(0, 0, 256, 160); tg.fillStyle = '#ff2f6d'; tg.font = '600 44px "IBM Plex Mono", monospace'; tg.textAlign = 'center'; tg.fillText('BUILD', 128, 78);
  tg.font = '400 20px "IBM Plex Mono", monospace'; tg.fillText('type_', 128, 118);
  const ttex = new THREE.CanvasTexture(tc); ttex.colorSpace = THREE.SRGBColorSpace;
  const smat = new THREE.MeshBasicMaterial({ map: ttex }); smat.color.setScalar(2);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), smat); scr.position.set(SKY.x, y + 1.2, SKY.z - 12.64); scene.add(scr);
  const tl = new THREE.PointLight(C.pink, 5, 7, 1.6); tl.position.set(SKY.x, y + 1.6, SKY.z - 11.6); scene.add(tl);
  animated.push((dt, t) => { smat.color.setScalar(Math.random() < 0.02 ? 0.6 : 2); });
  addBox(SKY.x, SKY.z - 13, 1.6, 0.8, 'sky');
  interactables.push({ x: SKY.x, z: SKY.z - 13, layer: 'sky', r: 2.6, enabled: () => true, label: () => '[E] use terminal', act: openOracle });
  // stage projector for new builds
  const st = beam(9, 3.2, 0xffd0e0, 0.02, 1); st.rotation.x = Math.PI; st.position.set(STAGE.x, y + 0.05, STAGE.z); scene.add(st);
  const sl = glow(C.pink, 0.8, 0.8, 2); sl.position.set(STAGE.x, y + 0.1, STAGE.z); scene.add(sl);
  // colophon plaque
  const plb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.25), MAT.metal); plb.position.set(SKY.x - 9, y + 0.45, SKY.z - 8); scene.add(plb);
  const pl = textSprite(['HOW THIS', 'WAS BUILT'], 0.9, { color: '#dfe8ff', opacity: 0.85, k: 0.75, glow: 6 }); pl.position.set(SKY.x - 9, y + 1.7, SKY.z - 8); scene.add(pl);
  addBox(SKY.x - 9, SKY.z - 8, 2.6, 0.6, 'sky');
  interactables.push({ x: SKY.x - 9, z: SKY.z - 8, layer: 'sky', r: 2.4, enabled: () => true, label: () => '[E] read', act: () => openPanel(MEMORIES.plaque) });
  // stars and a moon, seen only above the deck
  const sp = [];
  for (let i = 0; i < 1600; i++) { const a = rand(0, Math.PI * 2), e = rand(0.05, 1.3), r = 420; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 40, Math.sin(a) * Math.cos(e) * r - 150); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  env.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfefff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(env.stars);
  env.moon = new THREE.Group(); env.moon.position.set(-150, 190, -480);
  env.moon.add(glow(0xbcd6ff, 150, 0.3, 1, false));
  const md = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshBasicMaterial({ color: hot(0xdfe8ff, 1.3), fog: false })); md.lookAt(0, 70, -150); env.moon.add(md);
  scene.add(env.moon);
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x6b7ca8, transparent: true, depthWrite: false, opacity: 0.35, fog: false }));
    const a = rand(0, Math.PI * 2), r = rand(24, 60); s.position.set(SKY.x + Math.cos(a) * r, y + rand(-8, 3), SKY.z + Math.sin(a) * r - 10);
    s.scale.setScalar(rand(20, 40)); scene.add(s);
  }
}

// ---------------------------------------------------------------- atmosphere: the cloud deck and the rain
let rain;
function buildAtmosphere() {
  const tints = [0x2c3550, 0x452a48, 0x46382a, 0x2c3550];
  for (let i = 0; i < 240; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: pick(tints), transparent: true, depthWrite: false, opacity: rand(0.35, 0.6), fog: false }));
    s.position.set(rand(-160, 160), rand(36, 58), rand(-360, 120)); s.scale.setScalar(rand(30, 70)); scene.add(s);
    const dz = rand(0.4, 1.2);
    animated.push((dt) => { s.position.x += dt * dz; if (s.position.x > 160) s.position.x = -160; });
  }
  const N = 1600; const p = new Float32Array(N * 6); const drops = [];
  for (let i = 0; i < N; i++) drops.push({ x: rand(-34, 34), y: rand(-4, 34), z: rand(-46, 18), v: rand(30, 42) });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9ab0c8, transparent: true, opacity: 0.28 }));
  rain.frustumCulled = false; scene.add(rain);
  animated.push((dt) => {
    if (!rain.visible) return;
    const ox = player.pos.x, oy = player.pos.y, oz = player.pos.z;
    for (let i = 0; i < N; i++) {
      const d = drops[i]; d.y -= d.v * dt; if (d.y < -3) d.y += 37;
      const x = ox + d.x, y = oy + d.y, z = oz + d.z;
      p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z; p[i * 6 + 3] = x + 0.14; p[i * 6 + 4] = y + 0.9; p[i * 6 + 5] = z;
    }
    g.attributes.position.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- the anomaly: a long-tail bug
// It lives somewhere in the city and only shows itself for a moment, now and then. Lamps stutter and static rises
// as you get close. Tag it with your tracer while it's visible to reproduce it; three repros and it's caught.
const BUG_SPOTS = [
  [{ x: -13, z: 20, y: 0 }, { x: 13, z: 56, y: 0 }],
  [{ x: -12, z: -28, y: 6 }, { x: 11, z: -72, y: 6 }],
  [{ x: -13, z: -138, y: 12 }, { x: 12, z: -122, y: 12 }],
];
const bug = { stage: 0, spot: null, on: 0, next: 4, seen: false, caught: false, g: null, frags: [], tears: [], wx: 0, wz: 0 };
function buildBug() {
  bug.spot = pick(BUG_SPOTS[0]);
  const g = new THREE.Group(); g.visible = false; scene.add(g); bug.g = g;
  const cols = [0xff0040, 0x00ffd0, 0x4060ff, 0xffffff];
  for (let i = 0; i < 34; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: hot(cols[i % 4], 2.6), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(s); bug.frags.push(s);
  }
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false })); g.add(s); bug.tears.push(s); }
}
function updateBug(dt, t) {
  if (bug.caught) return;
  const sp = bug.spot;
  bug.wx = sp.x + Math.sin(t * 0.37 + bug.stage) * 2.4; bug.wz = sp.z + Math.cos(t * 0.29 + bug.stage) * 2.4;
  const dist = player.layer === 'ground' ? Math.hypot(player.pos.x - bug.wx, player.pos.z - bug.wz) + Math.abs(player.pos.y - sp.y) * 3 : 999;
  if (bug.on > 0) { bug.on -= dt; if (bug.on <= 0) bug.g.visible = false; }
  else if (state.mode === 'play' && dist < 24 && t > bug.next) {
    bug.on = rand(0.8, 1.4) - bug.stage * 0.15; bug.next = t + rand(3, 6.5); bug.g.visible = true; sfx.glitch();
    if (!bug.seen && dist < 20) { bug.seen = true; updateMem(); setTimeout(() => toast('anomaly detected · tag it with your tracer', 2.8), 500); }
  }
  if (state.mode === 'play' && dist < 30 && Math.random() < dt * (30 - dist) * 0.22) sfx.static(1 - dist / 30);
  for (const L of lamps) {
    const near = Math.abs(L.y - sp.y) < 1 && Math.hypot(L.x - bug.wx, L.z - bug.wz) < 14;
    const f = near && Math.random() < (bug.on > 0 ? 0.5 : 0.05) ? 0.08 : 1;
    L.head.material.opacity = f; L.cone.material.opacity = 0.022 * f; L.pool.material.opacity = 0.28 * f; L.st.material.opacity = 0.2 * f;
  }
  for (const s of signs) s.glitch = Math.abs(s.y - sp.y) < 16 && Math.hypot(s.x - bug.wx, s.z - bug.wz) < 16;
  if (bug.on > 0) {
    bug.g.position.set(bug.wx, sp.y + 1.2, bug.wz);
    for (const f of bug.frags) { f.position.set(rand(-0.9, 0.9), rand(-0.7, 0.8), rand(-0.3, 0.3)); f.scale.set(rand(0.05, 0.7), rand(0.03, 0.18), 1); f.material.opacity = Math.random() < 0.2 ? 0 : 0.9; }
    for (const f of bug.tears) { f.position.set(rand(-0.6, 0.6), rand(-0.6, 0.6), 0.35); f.scale.set(rand(0.2, 1.4), rand(0.04, 0.2), 1); }
    if (dist < 18 && Math.random() < 0.12) { canvas.classList.add('glitch'); setTimeout(() => canvas.classList.remove('glitch'), 90); }
  }
}
function reproBug() {
  bug.on = 0; bug.g.visible = false; bug.stage++; sfx.glitch(); sparks(bug.g.position, 0xffffff);
  if (bug.stage >= 3) {
    bug.caught = true; sfx.caught(); updateMem();
    for (const L of lamps) { L.head.material.opacity = 1; L.cone.material.opacity = 0.022; L.pool.material.opacity = 0.28; L.st.material.opacity = 0.2; }
    for (const s of signs) s.glitch = false;
    setTimeout(() => openPanel(MEMORIES.longtail), 700);
    return;
  }
  bug.spot = pick(BUG_SPOTS[bug.stage]); bug.next = clock.elapsedTime + 3; updateMem();
  toast(`repro ${bug.stage}/3 · it moved up a level`, 3);
}

// ---------------------------------------------------------------- you
const player = {
  pos: new THREE.Vector3(0, 0, 60), vel: new THREE.Vector3(), knock: new THREE.Vector3(), layer: 'ground', facing: Math.PI,
  dashT: 0, dashCd: 0, moveTarget: null, stepT: 0, mesh: null, light: null,
};
const ripples = [];
function buildPlayer() {
  player.mesh = makeFigure(C.warm); scene.add(player.mesh);
  player.light = new THREE.PointLight(0xffe2bf, 7, 10, 1.6); scene.add(player.light);
  const rm = () => new THREE.LineBasicMaterial({ color: 0xb8c8dc, transparent: true, opacity: 0 });
  const rg = new THREE.BufferGeometry().setFromPoints(circlePts(1, 24));
  for (let i = 0; i < 14; i++) { const r = new THREE.Line(rg, rm()); r.visible = false; scene.add(r); ripples.push({ r, t: 1 }); }
}
function ripple(x, y, z, size = 1) {
  const R = ripples.find((q) => q.t >= 1); if (!R) return;
  R.t = 0; R.size = size; R.r.visible = true; R.r.position.set(x, y + 0.04, z);
}
function canStand(x, z) {
  const g = groundAt(x, z, player.layer);
  if (g === null || Math.abs(g - player.pos.y) > 1.2) return false;
  return !boxHit(x, z, 0.45, player.layer);
}
function tryMove(dx, dz) {
  const p = player.pos; const cands = [[dx, dz], [dx, 0], [0, dz]];
  if (player.moveTarget) for (const a of [0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), sn = Math.sin(a); cands.push([(dx * c - dz * sn) * 0.85, (dx * sn + dz * c) * 0.85]); }
  for (const [mx, mz] of cands) {
    if ((mx || mz) && canStand(p.x + mx, p.z + mz)) { p.x += mx; p.z += mz; p.y = groundAt(p.x, p.z, player.layer); return true; }
  }
  return false;
}

// ---------------------------------------------------------------- the tracer: a thrown ring that ricochets and always comes back
const ring = { state: 'held', pos: new THREE.Vector3(), vel: new THREE.Vector3(), t: 0, bounces: 0, y: 0, mesh: null, glow: null, trail: [], trailLine: null, layer: 'ground', hitBug: false };
function buildRing() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 32), MAT.metal));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 6, 40), new THREE.MeshBasicMaterial({ color: hot(C.amber, 4) })));
  ring.glow = glow(C.amber, 1.1, 0.5, 2); g.add(ring.glow);
  scene.add(g); ring.mesh = g;
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  ring.trailLine = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: hot(C.warm, 1.3), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.trailLine.frustumCulled = false; scene.add(ring.trailLine);
}
function throwRing(target) {
  if (ring.state !== 'held' || state.mode !== 'play' || player.layer === 'ride') return;
  const dir = new THREE.Vector3(target.x - player.pos.x, 0, target.z - player.pos.z);
  if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  dir.normalize();
  ring.state = 'out'; ring.t = 0; ring.bounces = 0; ring.layer = player.layer; ring.hitBug = false;
  ring.y = player.pos.y + 1.15;
  ring.pos.set(player.pos.x + dir.x * 0.7, ring.y, player.pos.z + dir.z * 0.7);
  ring.vel.copy(dir).multiplyScalar(34); ring.trail = [];
  player.facing = Math.atan2(dir.x, dir.z);
  sfx.throw();
}
function ringBlocked(x, z) {
  if (ring.layer === 'sky') return Math.hypot(x - SKY.x, z - SKY.z) > SKY.r + 2;
  if (Math.abs(x) > HALF - 0.3 || z > 71) return true;
  const g = groundAt(x, z, 'ground');
  if (g !== null && g > ring.y - 0.4) return true;
  return boxHit(x, z, 0.35, 'ground');
}
function updateRing(dt) {
  const m = ring.mesh;
  if (ring.state === 'held') {
    m.position.set(player.pos.x - Math.sin(player.facing) * 0.4, player.pos.y + 1.0, player.pos.z - Math.cos(player.facing) * 0.4);
    m.rotation.set(0, player.facing, 0); ring.glow.material.opacity = 0.25; ring.trailLine.visible = false; return;
  }
  ring.glow.material.opacity = 0.7; ring.trailLine.visible = true; ring.t += dt;
  if (ring.state === 'out') {
    const steps = Math.max(4, Math.ceil(dt * 90)), sdt = dt / steps;
    for (let s = 0; s < steps && ring.state === 'out'; s++) {
      const nx = ring.pos.x + ring.vel.x * sdt, nz = ring.pos.z + ring.vel.z * sdt;
      if (ringBlocked(nx, nz)) {
        const bx = ringBlocked(nx, ring.pos.z), bz = ringBlocked(ring.pos.x, nz);
        if (bx) ring.vel.x *= -1; if (bz) ring.vel.z *= -1; if (!bx && !bz) { ring.vel.x *= -1; ring.vel.z *= -1; }
        ring.bounces++; sfx.bounce(ring.bounces); sparks(ring.pos, C.amber);
        if (ring.bounces >= 4) ring.state = 'return';
      } else { ring.pos.x = nx; ring.pos.z = nz; }
      ringHits();
    }
    if (ring.t > 1.5) ring.state = 'return';
    if (ring.state === 'out') ring.pos.y = ring.y;
  } else {
    const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
    const to = target.clone().sub(ring.pos); const dist = to.length();
    ring.vel.copy(to.normalize().multiplyScalar(Math.min(40, 18 + ring.t * 20)));
    ring.pos.addScaledVector(ring.vel, dt);
    if (dist < 1.1) { ring.state = 'held'; sfx.catch(); return; }
    ringHits();
  }
  m.position.copy(ring.pos); m.rotation.x = Math.PI / 2; m.rotation.z += dt * 22;
  ring.trail.unshift(ring.pos.clone()); if (ring.trail.length > 16) ring.trail.pop();
  const a = ring.trailLine.geometry.attributes.position;
  for (let i = 0; i < 16; i++) { const p = ring.trail[Math.min(i, ring.trail.length - 1)]; a.setXYZ(i, p.x, p.y, p.z); }
  a.needsUpdate = true;
}
function ringHits() {
  for (const s of shards) {
    if (s.active || s.layer !== ring.layer) continue;
    if (ring.pos.distanceTo(s.g.position) < 1.7) { activateShard(s); ring.state = 'return'; }
  }
  if (ring.layer === 'ground') for (const f of flags) {
    if (!f.on && Math.hypot(ring.pos.x - f.x, ring.pos.z - f.z) < 1.3 && Math.abs(ring.pos.y - f.y - 1.5) < 3) switchFlag(f);
  }
  if (!bug.caught && bug.on > 0 && !ring.hitBug && ring.layer === 'ground' && Math.hypot(ring.pos.x - bug.wx, ring.pos.z - bug.wz) < 1.8 && Math.abs(ring.pos.y - bug.spot.y - 1.2) < 1.6) {
    ring.hitBug = true; ring.state = 'return'; reproBug();
  }
}
// flags only roll forward: a ricochet can't undo your rollout
function switchFlag(f) {
  if (f.on) return; f.on = true;
  f.lamp.material.color.copy(hot(C.teal, 4));
  f.cloth.material.emissive.set(0x0c6a6a); f.cloth.material.emissiveIntensity = 1.6;
  sfx.flag(true); sparks(new THREE.Vector3(f.x, f.y + 3.3, f.z), C.teal);
  const n = flags.filter((q) => q.on).length;
  if (n === flags.length) {
    tree.lit = true; tree.speed = 0.9; tree.mat.color.copy(hot(C.amber, 2.4)); tree.mat.userData.base = 0.85;
    toast('ALL FLAGS ON · rolled out to 100%', 3); sfx.fanfare();
  } else toast(`flag on · ${n}/${flags.length} rolled out`, 1.4);
}

// ---------------------------------------------------------------- fx
const fx = [];
function sparks(at, color, n = 9) {
  const list = [];
  for (let i = 0; i < n; i++) { const s = glow(color, 0.35, 1, 4); s.position.copy(at); scene.add(s); list.push({ s, v: new THREE.Vector3(rand(-5, 5), rand(1, 6), rand(-5, 5)) }); }
  let t = 0;
  fx.push((dt) => {
    t += dt;
    for (const q of list) { q.v.y -= 18 * dt; q.s.position.addScaledVector(q.v, dt); q.s.material.opacity = 1 - t / 0.5; }
    if (t > 0.5) { list.forEach((q) => { scene.remove(q.s); q.s.material.dispose(); }); return false; }
    return true;
  });
}

// ---------------------------------------------------------------- the machine that builds what you ask for
// A small listener: it pulls nouns, colors, sizes and emoji out of the prompt, composes a body plan plus
// features, and says back what it heard. New builds are projected on the stage in front of the head.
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
  const L = listen(text); const r = mulberry32(fnv(text));
  const kind = L.body || ['tower', 'orbit', 'spiral', 'bloom', 'lattice'][Math.floor(r() * 5)];
  const hue = L.hue ?? r();
  const col = new THREE.Color().setHSL(hue, L.pale ? 0.1 : 0.85, L.pale ? 0.85 : 0.62);
  const col2 = new THREE.Color().setHSL((hue + 0.12 + r() * 0.2) % 1, L.pale ? 0.15 : 0.9, L.pale ? 0.75 : 0.6);
  const geos = [() => new THREE.BoxGeometry(1, 1, 1), () => new THREE.OctahedronGeometry(0.7), () => new THREE.IcosahedronGeometry(0.7), () => new THREE.TetrahedronGeometry(0.8), () => new THREE.TorusGeometry(0.6, 0.14, 6, 16), () => new THREE.DodecahedronGeometry(0.7)];
  const favorite = Math.floor(r() * geos.length);
  const prim = (c, op = 0.85, geo = r() < 0.6 ? favorite : Math.floor(r() * geos.length)) => holoEdges(geos[geo](), c, 1.8, op);
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); const parts = [];
  const add = (m, x, y, z, sc = 1, ud = {}) => { m.position.set(x, y, z); Object.assign(m.userData, { s: sc, spin: (r() - 0.5) * 1.4 }, ud); m.scale.setScalar(0.001); body.add(m); parts.push(m); if (m.material) flickers(m.material); return m; };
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
      orb.add(holoLine(circlePts(rr, 48), col2, 1.3, 0.35, true)); const moon = prim(col2); moon.position.x = rr; moon.scale.setScalar(0.5); orb.add(moon);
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
      add(holoLine([new THREE.Vector3(), q.clone().sub(p)], col, 1.5, 0.7), p.x, p.y, p.z, 1, { spin: 0 });
      if (depth === 0) { add(prim(col2), q.x, q.y, q.z, 0.45); return; }
      for (let k = 0; k < 2 + (r() < 0.3 ? 1 : 0); k++) br(q, d.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.6, r() - 0.5)).normalize(), len * 0.72, depth - 1);
    })(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 2.6, 4);
  } else {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(prim((i + j) % 2 ? col : col2, 0.7), (i - 2) * 1.3, 1, (j - 2) * 1.3, 0.55, { wave: i + j });
  }
  const F = L.feats;
  if (F.includes('wings')) for (const sd of [-1, 1]) add(holoLine([[0, 0], [3.4, 1.6], [2.8, 0.3], [3.6, -0.3], [2.0, -0.4], [1.2, -0.9], [0, 0]].map(([x, y]) => new THREE.Vector3(sd * x, y, 0)), col2, 1.6, 0.85, true), sd * 0.5, top * 0.62, 0, 1, { spin: 0, flap: sd });
  if (F.includes('eyes')) for (const sd of [-1, 1]) add(glow(col2, 1, 1, 3), sd * 0.45, top * 0.86, 1.1, 1.1, { spin: 0, blink: true });
  if (F.includes('ears')) for (const sd of [-1, 1]) add(prim(col, 0.9, 3), sd * 0.6, top + 0.3, 0, 0.6, { spin: 0 });
  if (F.includes('wheels')) for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) { const w = prim(col2, 0.9, 4); w.rotation.y = Math.PI / 2; add(w, x, 0.6, z, 0.8, { spin: 0, roll: true }); }
  if (F.includes('rain')) for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, rr = 0.8 + r() * 2.2; add(holoLine([new THREE.Vector3(), new THREE.Vector3(0, 0.6, 0)], 0x9cc4e4, 1.2, 0.7), Math.cos(a) * rr, 0, Math.sin(a) * rr, 1, { spin: 0, fall: r(), h: top + 2 }); }
  if (F.includes('fire')) for (let i = 0; i < 5; i++) add(glow(C.orange, 1, 0.9, 3), (r() - 0.5) * 1.2, top + 0.3 + r() * 0.8, (r() - 0.5) * 1.2, 1.6, { spin: 0, flicker: r() * 10 });
  if (F.includes('flags')) for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, fg = new THREE.Group(); fg.add(holoLine([new THREE.Vector3(), new THREE.Vector3(0, 2.4, 0)], C.ice, 1.2, 0.8)); const cl = holoEdges(new THREE.PlaneGeometry(1.1, 0.7), C.teal, 1.8, 0.9); cl.position.set(0.55, 2.05, 0); fg.add(cl); add(fg, Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, 1, { spin: 0 }); }
  if (F.includes('crown')) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(prim(0xffd36a, 1, 3), Math.cos(a) * 0.8, top + 0.4, Math.sin(a) * 0.8, 0.45); }
  if (F.includes('moons')) { const orb = new THREE.Group(); orb.add(holoLine(circlePts(3, 48), col2, 1.2, 0.3, true)); const m = prim(col2); m.position.x = 3; m.scale.setScalar(0.5); orb.add(m); orb.rotation.x = 0.4; add(orb, 0, top * 0.5, 0, 1, { spin: 0, orbit: 0.8 }); }
  if (F.includes('beacon')) {
    add(glow(0xfff2c0, 1, 0.8, 2), 0, top + 0.6, 0, 2, { spin: 0 });
    const fan = new THREE.Group(); const pts = []; for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 0.35; pts.push(new THREE.Vector3(), new THREE.Vector3(Math.sin(a) * 14, -1.5, Math.cos(a) * 14)); }
    fan.add(holoLine(pts, 0xfff2c0, 1, 0.12)); add(fan, 0, top + 0.6, 0, 1, { spin: 0, orbit: 0.9 });
  }
  const label = textSprite(`“${text.length > 34 ? text.slice(0, 33) + '…' : text}”`, 0.6, { color: '#dfe8ff', opacity: 0.7, size: 40, k: 0.6, glow: 6 });
  label.position.y = top + 2.4; g.add(label);
  g.scale.setScalar(0.6 * L.size);
  if (where === 'stage') { const prev = constructs.find((c) => c.where === 'stage'); if (prev) moveConstruct(prev, USER_SLOTS[userSlot++ % USER_SLOTS.length]); }
  else removeAt(where);
  g.position.copy(slotPos(where)); g.rotation.y = facing(where); scene.add(g);
  constructs.push({ g, where, kind, parts, body, born: clock.elapsedTime, moveT: 1 });
  const said = L.heard.length ? `matched “${L.heard.join(' · ')}” → ${kind}${F.length ? ' + ' + F.join(' + ') : ''}` : `no keywords matched · built a ${kind}`;
  if (!silent) { sfx.build(r); sparks(slotPos(where).clone().setY(SKY.y + 2), col.getHex(), 18); toast(said, 4.5); }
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
    static(v) { noise({ dur: 0.02 + Math.random() * 0.05, vol: 0.06 * v, type: 'bandpass', f: 1500 + Math.random() * 5000, q: 5 }); },
    glitch() { for (let i = 0; i < 9; i++) tone({ f: 150 + Math.random() * 3200, type: 'square', dur: 0.03, vol: 0.035, delay: i * 0.028, lp: 5000 }); },
    caught() { [0, 3, 7, 10, 12, 15].forEach((i, k) => tone({ f: 262 * Math.pow(2, i / 12), type: 'triangle', dur: 1.4, vol: 0.07, delay: 0.25 + k * 0.1 })); },
    open() { tone({ f: 880, f2: 1760, type: 'sine', dur: 0.12, vol: 0.04 }); },
    jack() { tone({ f: 1200, f2: 40, type: 'sine', dur: 0.6, vol: 0.15 }); noise({ dur: 0.4, vol: 0.12, f: 4000, f2: 200 }); },
  };
})();

// ---------------------------------------------------------------- UI
const state = { mode: 'splash', found: 0, district: -1, escArmed: 0, hinted: [true, false, false, false] };
let toastTimer = 0;
function toast(msg, secs = 2) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), secs * 1000); }
let typeTimer = 0;
function openPanel(m) {
  state.mode = 'panel'; const P = $('#panel'); P.querySelector('.k').textContent = m.k; P.querySelector('h2').textContent = m.h;
  const b = P.querySelector('.b'); clearInterval(typeTimer);
  const tmp = document.createElement('div'); tmp.innerHTML = m.b; const plain = tmp.textContent; let i = 0; b.textContent = '';
  typeTimer = setInterval(() => { i += 3; b.textContent = plain.slice(0, i); if (i >= plain.length) { clearInterval(typeTimer); b.innerHTML = m.b; } }, 16);
  P.classList.add('on'); sfx.open();
}
function closePanel() { clearInterval(typeTimer); $('#panel').classList.remove('on'); $('#oracle').classList.remove('on'); state.mode = 'play'; }
function activateShard(s) {
  if (s.active) return; s.active = true; state.found++;
  s.search.visible = false; s.core.material.userData.base = 0.35;
  sfx.shard(); sparks(s.g.position, s.color); updateMem();
  openPanel(s.mem);
  if (state.found === 3) { unlockLift(); setTimeout(() => toast('3/3 memories · lift unlocked', 3), 400); }
}
function updateMem() {
  $('#mem .d').textContent = shards.map((s) => (s.active ? '◆' : '◇')).join('') + (bug.caught ? ' ✦' : '');
  const lines = [state.found < 3 ? `memories ${state.found}/3` : 'lift unlocked'];
  if (bug.caught) lines.push('long tail caught'); else if (bug.seen) lines.push(`anomaly · ${bug.stage}/3 repros`);
  $('#mem .l').textContent = lines.join('\n');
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

// ---------------------------------------------------------------- lift ride
let ride = null;
function startRide(dir) {
  state.mode = 'ride'; player.layer = 'ride'; ring.state = 'held';
  player.pos.set(LIFT.x, player.pos.y, LIFT.z);
  ride = { dir, t: 0, dur: 4.6, from: dir === 'up' ? 12 : SKY.y, to: dir === 'up' ? SKY.y : 12 };
  sfx.lift(dir === 'up'); toast(dir === 'up' ? 'ascending ↑' : 'descending ↓', 2);
}
function updateRide(dt) {
  ride.t += dt; const u = clamp(ride.t / ride.dur, 0, 1);
  player.pos.y = lerp(ride.from, ride.to, ease(u)); liftCab.position.y = player.pos.y;
  if (u >= 1) {
    player.layer = ride.dir === 'up' ? 'sky' : 'ground'; state.mode = 'play';
    if (ride.dir === 'up') { player.pos.z = SKY.z + 4; player.pos.y = SKY.y; } else { player.pos.z = LIFT.z + 4; player.pos.y = 12; }
    ride = null;
  }
}

// ---------------------------------------------------------------- input
const keys = {};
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
    else { state.escArmed = performance.now() + 2500; toast('press esc again for text mode', 2.5); }
    return;
  }
  if (e.code === 'KeyE' || e.code === 'Enter') { if (state.mode === 'panel') { closePanel(); return; } if (state.mode === 'play') interact(); return; }
  if (e.code === 'KeyM') { $('#mute').click(); return; }
  if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyJ') { e.preventDefault(); if (state.mode === 'play') throwRing(aimAhead()); return; }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') { dash(); return; }
  keys[e.code] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
// keyboard aim: the throw goes where you face, nudged onto the nearest target inside a cone ahead
function aimAhead() {
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing); let best = null, bs = -1;
  for (const q of throwTargets()) {
    const dx = q.x - player.pos.x, dz = q.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.5 || d > 26 || Math.abs(q.y - player.pos.y) > 4) continue;
    const c = (dx * fx + dz * fz) / d; if (c < 0.8) continue;
    const score = c * 2 - d / 26; if (score > bs) { bs = score; best = q; }
  }
  return best || forwardPoint();
}
function forwardPoint() { return new THREE.Vector3(player.pos.x + Math.sin(player.facing) * 10, 0, player.pos.z + Math.cos(player.facing) * 10); }
function throwTargets() {
  return [...shards.filter((s) => !s.active && s.layer === player.layer).map((s) => s.g.position),
    ...(bug.on > 0 && !bug.caught ? [new THREE.Vector3(bug.wx, bug.spot.y + 1.2, bug.wz)] : []),
    ...flags.filter((f) => !f.on).map((f) => new THREE.Vector3(f.x, f.y, f.z))];
}
canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play') return;
  const p = screenToGround(e.clientX, e.clientY, player.pos.y + 1.15); if (!p) return;
  if (e.pointerType === 'mouse') { if (e.button === 0) throwRing(p); else if (e.button === 2) player.moveTarget = p; return; }
  const near = throwTargets().find((q) => d2(q, p) < 2.5 && d2(q, player.pos) > 3);
  if (near) throwRing(near); else player.moveTarget = p;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
$('#t-throw').addEventListener('click', () => {
  const near = throwTargets().filter((q) => d2(q, player.pos) < 22).sort((a, b) => d2(a, player.pos) - d2(b, player.pos))[0];
  throwRing(near || forwardPoint());
});
$('#t-act').addEventListener('click', () => { if (state.mode === 'panel') closePanel(); else if (state.mode === 'play') { if (!interact()) dash(); } });
function dash() { if (state.mode !== 'play' || player.dashCd > 0 || player.layer === 'ride') return; player.dashT = 0.16; player.dashCd = 0.7; sfx.step(); ripple(player.pos.x, player.pos.y, player.pos.z, 2); }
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
  player.dashCd -= dt;
  let ix = 0, iz = 0;
  if (state.mode === 'play') {
    if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (ix || iz) player.moveTarget = null;
    else if (player.moveTarget) { const dx = player.moveTarget.x - player.pos.x, dz = player.moveTarget.z - player.pos.z, d = Math.hypot(dx, dz); if (d < 0.4) player.moveTarget = null; else { ix = dx / d; iz = dz / d; } }
  }
  const len = Math.hypot(ix, iz); if (len) { ix /= len; iz /= len; player.facing = Math.atan2(ix, iz); }
  let speed = 8;
  if (player.dashT > 0) { player.dashT -= dt; speed = 24; if (!len) { ix = Math.sin(player.facing); iz = Math.cos(player.facing); } }
  const vx = (len || player.dashT > 0 ? ix * speed : 0) + player.knock.x, vz = (len || player.dashT > 0 ? iz * speed : 0) + player.knock.z;
  player.knock.multiplyScalar(Math.exp(-dt * 7));
  let moved = false;
  if (player.layer !== 'ride' && (vx || vz)) { moved = tryMove(vx * dt, vz * dt); if (!moved && player.moveTarget) player.moveTarget = null; }
  player.vel.set(len ? ix * speed : 0, 0, len ? iz * speed : 0);
  const moving = len > 0 && moved && state.mode === 'play';
  if (moving && (player.stepT -= dt) <= 0) { player.stepT = 0.34; sfx.step(); ripple(player.pos.x, player.pos.y, player.pos.z, 0.6); }
  const m = player.mesh; m.position.copy(player.pos);
  m.rotation.y += ((((player.facing - m.rotation.y) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * (1 - Math.exp(-dt * 14));
  m.children[0].position.y = 0.66 + (moving ? Math.abs(Math.sin(clock.elapsedTime * 10)) * 0.05 : 0);
  player.light.position.set(player.pos.x, player.pos.y + 3.2, player.pos.z + 0.4);
  for (const R of ripples) { if (R.t >= 1) continue; R.t += dt * 1.3; R.r.scale.setScalar(0.2 + R.t * R.size * 1.6); R.r.material.opacity = 0.3 * (1 - R.t); if (R.t >= 1) R.r.visible = false; }
}
function updateCamera(dt) {
  const sky = player.layer === 'sky';
  const off = state.mode === 'ride' ? new THREE.Vector3(0, 3, 17) : sky ? new THREE.Vector3(0, 9, 20) : new THREE.Vector3(0, 7, 13);
  const look = state.mode === 'ride' ? new THREE.Vector3(0, 2, -6) : sky ? new THREE.Vector3(0, 5, -12) : new THREE.Vector3(0, 2.8, -9);
  const k = 1 - Math.exp(-dt * (state.mode === 'ride' ? 2.5 : 4));
  camPos.lerp(player.pos.clone().add(off), k); camLook.lerp(player.pos.clone().add(look), k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function updateEnv() {
  const k = smooth(28, 62, camera.position.y); env.k = k;
  scene.fog.color.copy(FOG_LOW).lerp(FOG_HIGH, k); scene.background.copy(scene.fog.color);
  scene.fog.density = lerp(0.026, 0.0045, k);
  env.stars.material.opacity = k; env.stars.visible = k > 0.01; env.moon.visible = k > 0.01;
  rain.visible = k < 0.6; rain.material.opacity = 0.28 * (1 - k);
  sfx.setAltitude(k);
}
const HINTS = ['', 'the cars drive themselves · mind the traffic', 'hit the flags with your tracer to roll them out\nthe lift is at the far end', 'type into the terminal ahead to build a hologram'];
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
  for (const s of shards) if (!s.active && s.layer === player.layer && d2(s.g.position, player.pos) < 1.6 && Math.abs(s.baseY - player.pos.y) < 1.5) activateShard(s);
}
let adNext = 0;
function updateAmbient(dt, t) {
  if (t > adNext) { adNext = t + 0.12; for (const ch of channels) drawAd(ch, t); }
  for (const m of holos) m.opacity = m.userData.base * (Math.random() < 0.04 ? 0.25 : 0.9 + Math.random() * 0.1);
  for (const s of signs) {
    const mat = s.s.material;
    if (s.glitch) { mat.color.setScalar(Math.random() < 0.3 ? 0.2 : s.base); s.s.position.x += (Math.random() - 0.5) * 0.02; }
    else if (s.flaky && t > s.next) { mat.color.setScalar(Math.random() < 0.5 ? 0.3 : s.base); s.next = t + (Math.random() < 0.7 ? 0.06 : rand(1, 5)); }
    else if (!s.flaky) mat.color.setScalar(s.base);
  }
}
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 10), t = clock.elapsedTime;
  if (state.mode !== 'splash') {
    if (state.mode === 'ride') updateRide(dt);
    updatePlayer(dt); updateRing(dt); updateBug(dt, t); updateShardProximity(); updateHUD();
  }
  for (const f of animated) f(dt, t);
  for (let i = fx.length - 1; i >= 0; i--) if (!fx[i](dt)) fx.splice(i, 1);
  updateAmbient(dt, t); updateConstructs(dt, t);
  updateCamera(dt); updateEnv();
  composer.render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
const SPOTS = {
  start: [0, 60, 'ground'], stall: [STALL.x, STALL.z + 5, 'ground'], yard: [0, -20, 'ground'],
  fork: [0, -100, 'ground'], lift: [0, -146, 'ground'], sky: [0, SKY.z + 4, 'sky'],
};
function teleport(name) {
  const s = SPOTS[name]; if (!s) return; player.layer = s[2]; player.pos.set(s[0], 0, s[1]); player.pos.y = groundAt(s[0], s[1], s[2]);
  if (s[2] === 'sky') liftCab.position.y = SKY.y;
  camPos.copy(player.pos).add(new THREE.Vector3(0, 7, 13)); camLook.copy(player.pos);
}
async function boot() {
  try { await Promise.race([document.fonts.load('500 48px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* system mono */ }
  buildPlatforms(); buildSkyline(); buildTrailhead(); buildYard(); buildFork(); buildLift(); buildSky(); buildAtmosphere();
  buildPlayer(); buildRing(); buildBug();
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(windowPts, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(windowCols, 3));
  scene.add(new THREE.Points(wg, new THREE.PointsMaterial({ size: 0.5, map: rectTex, vertexColors: true, transparent: true, depthWrite: false })));
  for (const ch of channels) drawAd(ch, 0);
  loadConstructs(); updateMem();
  const q = new URLSearchParams(location.search);
  const at = q.get('at') || location.hash.slice(1); if (at) teleport(at);
  requestAnimationFrame(frame);
  if (isTouch) {
    $('#keys').innerHTML = 'tap to walk · tap glowing things or <kbd>throw</kbd> · <kbd>act</kbd> to interact';
    document.querySelectorAll('[data-close]').forEach((b) => { b.textContent = 'close'; });
  }
  const enter = $('#enter'); enter.disabled = false; enter.textContent = 'enter the city';
  enter.addEventListener('click', () => {
    sfx.init(); $('#splash').remove(); $('#hud').hidden = false; document.body.classList.add('playing'); state.mode = 'play'; clock.getDelta();
    setTimeout(() => toast(isTouch ? 'tap to walk · tap a light to throw your tracer' : 'space throws your tracer · it returns to you', 3.2), 1200);
  }, { once: true });
}
boot();

window.__world = { state, player, shards, bug, flags, teleport, buildConstruct, throwRing, interact, activateShard, constructs, listen, reproBug, get ring() { return ring; } };
