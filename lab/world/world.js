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
scene.fog = new THREE.FogExp2(C.bg, 0.012);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.7, 0.5, 0.9);
composer.addPass(bloom); composer.addPass(new OutputPass());
function fitCamera() { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 92 : 76; camera.updateProjectionMatrix(); }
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
// One dense street. Every storefront is a section of the site; the lift at the end goes to the roof.
const ST = { minZ: -56, maxZ: 46, half: 15 };
const SKY = { x: 0, z: -50, r: 21, y: 70 };
const LIFT = { x: 0, z: -50 };
function groundAt(x, z, layer) {
  if (layer === 'sky') return Math.hypot(x - SKY.x, z - SKY.z) < SKY.r - 0.6 ? SKY.y : null;
  if (Math.abs(x) > ST.half - 0.5 || z > ST.maxZ - 0.5 || z < ST.minZ + 0.5) return null;
  return 0;
}
const boxes = [];
function addBox(cx, cz, w, d, layer = 'ground') { boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, layer }); }
function boxHit(x, z, pad, layer) {
  for (const b of boxes) if (b.layer === layer && x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) return true;
  return false;
}

// a dim, neon-tinted equirect so chrome and paint have something to reflect
const envTex = canvasTex(512, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#0b0e18'); gr.addColorStop(0.5, '#1a1424'); gr.addColorStop(1, '#050608');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 60; i++) { g.fillStyle = pick(['#ff2f6d', '#2fd6d0', '#ffb36b', '#dfe8ff', '#b070ff']); g.globalAlpha = rand(0.2, 0.8); g.fillRect(rand(0, 512), rand(70, 170), rand(2, 14), rand(4, 40)); }
  g.globalAlpha = 1;
});
envTex.mapping = THREE.EquirectangularReflectionMapping;
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(envTex).texture;
scene.environmentIntensity = 0.55;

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
  { a: '#c8d2ff', b: '#0e1230', top: '12 SDKs', sub: 'team of 3' },
  { a: '#ffd36a', b: '#2a1e04', top: '8×', sub: 'faster releases' },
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


// ---------------------------------------------------------------- storefronts: each one is a section of the site
const PLACES = [
  { key: 'work', name: 'WORK', sub: 'Datadog · Eppo · Uber · Strava', side: -1, z: 28, color: '#ffb36b', hex: 0xffb36b },
  { key: 'talks', name: 'TALKS', sub: 'LeadDev New York 2025', side: 1, z: -37, color: '#ffd36a', hex: 0xffd36a },
  { key: 'writing', name: 'WRITING', sub: 'posts from the blog', side: 1, z: 15, color: '#2fd6d0', hex: 0x2fd6d0 },
  { key: 'reading', name: 'READING', sub: 'what I’m reading', side: -1, z: 0, color: '#ff8a3d', hex: 0xff8a3d },
  { key: 'projects', name: 'PROJECTS', sub: 'things I’ve built', side: 1, z: -16, color: '#b070ff', hex: 0xb070ff },
  { key: 'about', name: 'ABOUT', sub: 'who I am, where to find me', side: -1, z: -31, color: '#ff2f6d', hex: 0xff2f6d },
];
// what each window shows from the street
function interiorTex(kind, color) {
  return canvasTex(320, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#2a2018'); gr.addColorStop(1, '#0a0806');
    g.fillStyle = gr; g.fillRect(0, 0, 320, 128);
    g.fillStyle = color; g.globalAlpha = 0.18; g.fillRect(0, 0, 320, 128); g.globalAlpha = 1;
    const R = mulberry32(fnv(kind));
    if (kind === 'reading') {
      for (let row = 0; row < 3; row++) for (let x = 12; x < 308;) { const w = 4 + R() * 7, h = 22 + R() * 12; g.fillStyle = `hsl(${R() * 50 + 10},${40 + R() * 30}%,${30 + R() * 30}%)`; g.fillRect(x, 34 + row * 34 - h + 20, w, h); x += w + 1; }
      for (let row = 0; row < 3; row++) { g.fillStyle = '#3a2a1a'; g.fillRect(8, 54 + row * 34, 304, 3); }
    } else if (kind === 'writing') {
      for (let i = 0; i < 18; i++) { g.fillStyle = `hsl(${R() * 360},60%,${45 + R() * 20}%)`; g.fillRect(14 + (i % 9) * 34, 28 + Math.floor(i / 9) * 44, 26, 36); }
      g.fillStyle = color; g.font = '600 14px "IBM Plex Mono", monospace'; g.fillText('LATEST', 14, 20);
    } else if (kind === 'projects') {
      g.strokeStyle = color; g.globalAlpha = 0.5; for (let x = 10; x < 310; x += 12) for (let y = 14; y < 70; y += 12) { g.beginPath(); g.arc(x, y, 1.2, 0, 7); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#1a1a1e'; g.fillRect(20, 82, 280, 10); g.fillStyle = color; g.fillRect(40, 70, 60, 12); g.fillRect(180, 64, 90, 18);
    } else if (kind === 'talks') {
      g.fillStyle = '#1a1206'; g.fillRect(10, 10, 300, 108);
      for (let x = 14; x < 310; x += 10) { g.fillStyle = (x / 10) % 2 ? '#ffd36a' : '#a8802a'; g.beginPath(); g.arc(x, 14, 2.2, 0, 7); g.arc(x, 114, 2.2, 0, 7); g.fill(); }
      g.fillStyle = '#ffd36a'; g.textAlign = 'center';
      g.font = '500 12px "IBM Plex Mono", monospace'; g.fillText('NOW SHOWING · LEADDEV NYC 2025', 160, 38);
      g.font = '600 22px "IBM Plex Mono", monospace'; g.fillText('12 SDKs, TEAM OF 3', 160, 70);
      g.font = '400 12px "IBM Plex Mono", monospace'; g.fillText('75% less duplicate code · 8× faster releases', 160, 96);
      g.textAlign = 'left';
    } else if (kind === 'work') {
      g.fillStyle = '#e8e4dc'; g.font = '600 15px "IBM Plex Mono", monospace'; g.fillText('DIRECTORY', 20, 26);
      g.font = '400 13px "IBM Plex Mono", monospace';
      ['03  DATADOG · EPPO', '02  UBER · SELF-DRIVING', '01  STRAVA · INFRA'].forEach((l, i) => g.fillText(l, 20, 52 + i * 22));
      g.fillStyle = color; g.fillRect(20, 34, 140, 1);
    } else {
      g.fillStyle = color; g.globalAlpha = 0.5; g.beginPath(); g.arc(250, 64, 34, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#e8e4dc'; g.font = '600 18px "IBM Plex Mono", monospace'; g.fillText('INFO', 24, 50);
    }
  });
}
let shopLights = 0;
function storefront(P, d) {
  const side = P.side, face = side * ST.half;
  const w = rand(11, 14), h = rand(40, 70);
  tower(side * (ST.half + w / 2), P.z, w, d, 0, h, { lit: 0.12 });
  const rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2; // face the street
  const win = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.82, 3.6), new THREE.MeshBasicMaterial({ map: interiorTex(P.key, P.color) }));
  win.material.color.setScalar(1.3); win.position.set(face - side * 0.06, 2.2, P.z); win.rotation.y = rotY; scene.add(win);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, d * 0.88), MAT.metal); frame.position.set(face - side * 0.02, 2.2, P.z); scene.add(frame);
  frame.position.x += side * 0.12;
  const awn = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, d * 0.9), MAT.metal); awn.position.set(face - side * 0.9, 4.5, P.z); scene.add(awn);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, d * 0.9), new THREE.MeshBasicMaterial({ color: hot(P.hex, 4) })); strip.position.set(face - side * 1.8, 4.45, P.z); scene.add(strip);
  // big sign along the facade, and a blade sign sticking out so it reads from down the street
  const sign = textPlane(P.name, 1.5, { color: P.color, size: 72, k: 3 }); sign.position.set(face - side * 0.1, 6.4, P.z); sign.rotation.y = rotY; scene.add(sign);
  const blade = textPlane(P.name, P.name.length * 0.95, { color: P.color, vertical: true, size: 64, k: 3 });
  blade.position.set(face - side * 1.1, 10 + P.name.length * 0.48, P.z + d * 0.42); scene.add(blade);
  const bladeBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, P.name.length * 0.98 + 0.4, 1.3), MAT.dark); bladeBox.position.copy(blade.position); bladeBox.position.z -= 0.08; scene.add(bladeBox);
  blade.position.z += 0.0; blade.rotation.y = 0;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, d * 0.9), new THREE.MeshBasicMaterial({ map: glowTex, color: hot(P.hex, 1), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(face - side * 2.5, 0.03, P.z); scene.add(pool);
  streak(face - side * 1.5, 0, P.z, P.hex, 2.4, 10, 0.25);
  if (shopLights < 6) { shopLights++; const pl = new THREE.PointLight(P.hex, 16, 14, 1.6); pl.position.set(face - side * 2.6, 3.4, P.z); scene.add(pl); }
  const door = glow(P.hex, 2.2, 0.5, 1.6); door.position.set(face - side * 0.3, 1.4, P.z + d * 0.3); scene.add(door);
  P.x = face - side * 2.2; P.door = new THREE.Vector3(face - side * 3.5, 0, P.z); P.facing = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  animated.push((dt, t) => { if (Math.random() < 0.004) { sign.material.color.setScalar(0.4); setTimeout(() => sign.material.color.setScalar(3), 70); } });
}

function buildStreet() {
  const len = ST.maxZ - ST.minZ, cz = (ST.minZ + ST.maxZ) / 2;
  const slab = new THREE.Mesh(boxGeo(ST.half * 2, 90, len), MAT.concrete[3]); slab.position.set(0, -45.02, cz); scene.add(slab);
  const gg = new THREE.PlaneGeometry(ST.half * 2, len); const uv = gg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * ST.half * 2) / 12, (uv.getY(i) * len) / 12);
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x9aa0aa, map: asphaltTex, roughnessMap: puddleTex, roughness: 1, metalness: 0.4, envMapIntensity: 1.2 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, cz); scene.add(ground);
  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(boxGeo(0.35, 0.16, len), MAT.concrete[1]); curb.position.set(sx * 6.5, 0.08, cz); scene.add(curb);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(8.5, len), new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.55, metalness: 0.2 }));
    walk.rotation.x = -Math.PI / 2; walk.position.set(sx * 10.75, 0.01, cz); scene.add(walk);
  }
  const dash = []; for (let z = ST.minZ + 2; z < ST.maxZ - 2; z += 5) dash.push(new THREE.Vector3(0, 0.02, z), new THREE.Vector3(0, 0.02, z + 2.4));
  scene.add(lineSegs(dash, 0x8a8a7a, 0.55));
  // railings at both ends, looking out over the drop
  for (const ez of [ST.minZ, ST.maxZ]) {
    const posts = []; for (let x = -ST.half; x <= ST.half; x += 1.5) posts.push(new THREE.Vector3(x, 0, ez), new THREE.Vector3(x, 1.1, ez));
    posts.push(new THREE.Vector3(-ST.half, 1.1, ez), new THREE.Vector3(ST.half, 1.1, ez), new THREE.Vector3(-ST.half, 0.55, ez), new THREE.Vector3(ST.half, 0.55, ez));
    scene.add(lineSegs(posts, 0x5a5e66, 0.9));
    for (let x = -ST.half + 1; x < ST.half; x += 4) { const h = glow(C.amber, 0.6, 0.9, 3); h.position.set(x, 1.2, ez); scene.add(h); blinkers.push({ s: h, o: x * 0.08, slow: true }); }
  }
  // buildings: storefronts at fixed slots, ordinary towers between
  for (const side of [-1, 1]) {
    const slots = PLACES.filter((p) => p.side === side).map((p) => p.z);
    let z = ST.maxZ;
    while (z > ST.minZ + 1) {
      const shop = PLACES.find((p) => p.side === side && Math.abs(p.z - (z - 5.5)) < 6.5 && !p.built);
      if (shop) { const d = 11; z = Math.min(z, shop.z + d / 2); storefront(shop, d); shop.built = true; z -= d + 0.4; continue; }
      let d = rand(6, 11);
      const nextShop = slots.filter((s) => s < z).sort((a, b) => b - a)[0];
      if (nextShop !== undefined && z - d < nextShop + 5.9) d = Math.max(2, z - (nextShop + 5.9));
      if (z - d < ST.minZ) d = z - ST.minZ;
      const w = rand(9, 14), lowPlaza = side > 0 && z < 6 && z > -8;
      const h = lowPlaza ? rand(7, 10) : rand(26, 72);
      tower(side * (ST.half + w / 2), z - d / 2, w, d, 0, h, { lit: lowPlaza ? 0.3 : 0.13 });
      const innerX = side * (ST.half + 0.08), zc = z - d / 2, r = Math.random(), rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      if (!lowPlaza && r < 0.35 && d > 6) adScreen(innerX - side * 0.04, rand(12, 26), zc, rotY, d * 0.8, d * 1.25, Math.floor(rand(0, 5)), { light: true, reflect: 0 });
      else if (d > 3) neonSign(innerX - side * 0.04, rand(3.5, lowPlaza ? 6 : 12), zc + rand(-d / 4, d / 4), -side, pick(SIGNS), pick(['#ff2f6d', '#2fd6d0', '#ffa040', '#dfe8ff', '#b070ff']), 0);
      z -= d;
    }
  }
  for (let z = ST.maxZ - 5; z > ST.minZ + 3; z -= 12) for (const side of [-1, 1]) {
    if (PLACES.some((p) => p.side === side && Math.abs(p.z - z) < 5)) continue;
    streetLamp(side * 12.5, 0, z, -side);
  }
}

// ---------------------------------------------------------------- colossi
const STONE = new THREE.MeshStandardMaterial({ color: 0x3e4047, roughness: 0.85, metalness: 0.15, flatShading: true });
const BRONZE = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.45, metalness: 0.7, flatShading: true });
function part(geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; }
// a kneeling machine-god at the end of the street, one hand open
function buildColossus() {
  const g = new THREE.Group(); g.position.set(0, -24, -108); scene.add(g);
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  part(B(26, 8, 16), STONE, 0, 4, 0, g); // plinth
  part(B(8, 22, 9), STONE, -6, 19, -2, g, -0.2); part(B(8, 22, 9), STONE, 6, 19, 4, g, 0.5); // thighs
  part(B(7, 7, 20), STONE, -6, 10, -10, g); // shin on the ground (kneeling)
  part(B(7, 18, 7), STONE, 6, 17, 13, g);
  const torso = new THREE.Group(); torso.position.set(0, 44, 0); torso.rotation.x = 0.12; g.add(torso);
  part(B(22, 26, 12), STONE, 0, 0, 0, torso);
  for (let i = 0; i < 5; i++) part(B(18 - i * 1.5, 1.2, 12.6), BRONZE, 0, -8 + i * 3.6, 0, torso); // ribbed plating
  part(B(28, 6, 13), STONE, 0, 12, 0, torso); // shoulders
  const head = new THREE.Group(); head.position.set(0, 20, 1); torso.add(head);
  part(B(8, 10, 9), STONE, 0, 0, 0, head); part(B(8.4, 2, 9.4), BRONZE, 0, 1.2, 0, head);
  part(new THREE.CylinderGeometry(3, 4.5, 4, 8), STONE, 0, -6, 0, head);
  for (const sx of [-1.8, 1.8]) { const e = glow(C.red, 3.2, 1, 5); e.position.set(sx, 1.2, 4.8); head.add(e); }
  // arms: one hanging, one reaching toward the street, palm up
  part(B(6, 20, 6), STONE, -16, -2, 0, torso, 0, 0, 0.12); part(B(5.5, 18, 5.5), STONE, -18, -20, 3, torso, -0.4);
  const arm = new THREE.Group(); arm.position.set(16, 10, 0); arm.rotation.set(-1.15, 0, -0.15); torso.add(arm);
  part(B(6, 20, 6), STONE, 0, -10, 0, arm);
  const fore = new THREE.Group(); fore.position.set(0, -20, 0); fore.rotation.x = -0.4; arm.add(fore);
  part(B(5.5, 18, 5.5), STONE, 0, -9, 0, fore);
  const palm = new THREE.Group(); palm.position.set(0, -19, 0); fore.add(palm);
  part(B(8, 2.4, 9), BRONZE, 0, 0, 0, palm);
  for (let i = 0; i < 4; i++) part(B(1.6, 5, 1.6), BRONZE, -3 + i * 2, 2, -4, palm, -0.5);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshBasicMaterial({ color: hot(C.warm, 3) })); orb.position.set(0, 3.6, 0); palm.add(orb);
  const ol = new THREE.PointLight(C.warm, 900, 60, 1.6); ol.position.set(0, 6, 0); palm.add(ol);
  const up1 = new THREE.PointLight(C.teal, 2200, 140, 1.6); up1.position.set(-30, 10, 30); g.add(up1);
  const up2 = new THREE.PointLight(C.pink, 1600, 140, 1.6); up2.position.set(30, 20, 30); g.add(up2);
  animated.push((dt, t) => { head.rotation.y = Math.sin(t * 0.07) * 0.12; orb.scale.setScalar(1 + Math.sin(t * 1.3) * 0.05); });
}
// a hand rising out of the abyss beside the street, holding a lantern
function buildHand() {
  const g = new THREE.Group(); g.position.set(-52, 34, -50); g.rotation.set(0, 0.6, 0.12); scene.add(g);
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  part(B(9, 40, 9), BRONZE, 0, 0, 0, g);
  const palm = new THREE.Group(); palm.position.set(0, 24, 0); g.add(palm);
  part(B(12, 12, 4), BRONZE, 0, 0, 0, palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.position.set(-4.5 + i * 3, 6, 0); f.rotation.x = 0.7 + i * 0.08; palm.add(f); part(B(2.2, 7, 2.2), BRONZE, 0, 3.5, 0, f); const tip = new THREE.Group(); tip.position.y = 7; tip.rotation.x = 0.6; f.add(tip); part(B(2, 5, 2), BRONZE, 0, 2.5, 0, tip); }
  const thumb = new THREE.Group(); thumb.position.set(6, 0, 1); thumb.rotation.set(0.4, 0, -0.9); palm.add(thumb); part(B(2.6, 8, 2.6), BRONZE, 0, 4, 0, thumb);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), new THREE.MeshBasicMaterial({ color: hot(C.teal, 3) })); lantern.position.set(0, 9, 5); palm.add(lantern);
  const ll = new THREE.PointLight(C.teal, 2500, 70, 1.6); ll.position.set(0, 9, 8); palm.add(ll);
  animated.push((dt, t) => { lantern.rotation.y += dt * 0.4; });
}
// a giant hologram runner striding above the low plaza
function buildRunner() {
  const g = new THREE.Group(); g.position.set(40, -4, -1); g.rotation.y = -Math.PI / 2 - 0.5; scene.add(g);
  const mat = new THREE.MeshBasicMaterial({ color: hot(C.teal, 1.8), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const emat = new THREE.LineBasicMaterial({ color: hot(C.teal, 2.6), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  flickers(mat); flickers(emat);
  const limb = (len, rad, parent, x, y, z) => {
    const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p);
    const geo = new THREE.CapsuleGeometry(rad, len, 4, 10); geo.translate(0, -len / 2, 0);
    p.add(new THREE.Mesh(geo, mat)); p.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), emat));
    return p;
  };
  const hips = new THREE.Group(); hips.position.y = 28; g.add(hips);
  const torso = limb(13, 4.2, hips, 0, 15, 0); torso.rotation.x = Math.PI + 0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 12), mat); head.position.set(0, 21, 1.5); hips.add(head);
  const thighL = limb(11, 2.4, hips, -2.6, 0, 0), thighR = limb(11, 2.4, hips, 2.6, 0, 0);
  const shinL = limb(11, 2, thighL, 0, -12.5, 0), shinR = limb(11, 2, thighR, 0, -12.5, 0);
  const armL = limb(9, 1.6, hips, -5.6, 13.5, 0.5), armR = limb(9, 1.6, hips, 5.6, 13.5, 0.5);
  const foreL = limb(8, 1.4, armL, 0, -10, 0), foreR = limb(8, 1.4, armR, 0, -10, 0);
  const base = glow(C.teal, 30, 0.25, 1.2); base.position.y = 2; g.add(base);
  animated.push((dt, t) => {
    const p = t * 2.6;
    thighL.rotation.x = Math.sin(p) * 0.7; thighR.rotation.x = -Math.sin(p) * 0.7;
    shinL.rotation.x = -Math.max(0, -Math.cos(p)) * 1.3 - 0.2; shinR.rotation.x = -Math.max(0, Math.cos(p)) * 1.3 - 0.2;
    armL.rotation.x = -Math.sin(p) * 0.8; armR.rotation.x = Math.sin(p) * 0.8; foreL.rotation.x = -1.2; foreR.rotation.x = -1.2;
    hips.position.y = 28 + Math.abs(Math.cos(p)) * 1.5;
    head.material.opacity = mat.opacity;
  });
}

// ---------------------------------------------------------------- hover cars
const carBody = (() => {
  const s = new THREE.Shape();
  s.moveTo(2.3, 0.18); s.lineTo(2.38, 0.42); s.quadraticCurveTo(1.7, 0.58, 0.75, 0.74); s.quadraticCurveTo(-0.15, 1.08, -1.25, 0.95);
  s.lineTo(-2.3, 0.7); s.lineTo(-2.36, 0.3); s.lineTo(-2.0, 0.1); s.lineTo(1.9, 0.1); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, 0, -0.9); geo.rotateY(-Math.PI / 2); return geo;
})();
const carGlass = (() => {
  const s = new THREE.Shape(); s.moveTo(0.72, 0.76); s.quadraticCurveTo(-0.15, 1.1, -1.25, 0.97); s.lineTo(-1.0, 0.78); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: false }); geo.translate(0, 0.02, -0.81); geo.rotateY(-Math.PI / 2); return geo;
})();
const GLASS = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 1, envMapIntensity: 2 });
const PAINTS = [0xd9dde4, 0x15171b, 0x8a1022, 0x1e3a70, 0xb08a3a, 0x2a2d33].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.75, envMapIntensity: 1.6 }));
function makeCar(accent = pick([C.teal, C.pink, C.amber, C.violet])) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(carBody, pick(PAINTS)));
  g.add(new THREE.Mesh(carGlass, GLASS));
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: hot(0xeef6ff, 2.5) })); front.position.set(0, 0.42, 2.42); g.add(front);
  const rear = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: hot(C.red, 4) })); rear.position.set(0, 0.62, -2.4); g.add(rear);
  for (const sx of [-1.02, 1.02]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 3.6), new THREE.MeshBasicMaterial({ color: hot(accent, 3) })); st.position.set(sx, 0.3, 0); g.add(st); }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5), new THREE.MeshBasicMaterial({ map: glowTex, color: hot(accent, 1.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = -0.3; g.add(under);
  return g;
}
function buildTraffic() {
  // parked along the curbs, hovering a hand's width off the wet road
  const spots = [[-8, 38], [8, 32], [-8, 8], [8, -2], [-8, -12], [8, 22], [-8, -40], [8, -42]];
  spots.forEach(([x, z], i) => {
    const c = makeCar(); c.position.set(x, 0.38, z); c.rotation.y = x < 0 ? 0 : Math.PI; scene.add(c); addBox(x, z, 2.3, 5);
    const ph = i * 1.7; animated.push((dt, t) => { c.position.y = 0.38 + Math.sin(t * 1.4 + ph) * 0.05; });
  });
  // flying lanes between the towers
  const lanes = [{ y: 9, x: -4, dir: -1 }, { y: 9, x: 4, dir: 1 }, { y: 18, x: -8, dir: 1 }, { y: 18, x: 8, dir: -1 }, { y: 30, x: 0, dir: 1 }, { y: 42, x: -12, dir: -1 }];
  for (const L of lanes) {
    const n = 5, speed = rand(18, 30);
    for (let i = 0; i < n; i++) {
      const c = makeCar(); c.rotation.y = L.dir > 0 ? 0 : Math.PI; scene.add(c);
      const off = (i / n) * 320 + rand(0, 30), bank = rand(-0.06, 0.06);
      animated.push((dt, t) => {
        const u = ((t * speed + off) % 320) - 220; // z from -220 to 100
        c.position.set(L.x + Math.sin(t * 0.3 + off) * 0.8, L.y + Math.sin(t * 0.9 + off) * 0.3, L.dir > 0 ? u : -120 - u);
        c.rotation.z = bank;
        if (L.y < 12 && player.layer === 'ground' && Math.abs(c.position.z - player.pos.z) < 3 && Math.abs(c.position.x - player.pos.x) < 2 && Math.random() < 0.02) sfx.whoosh?.();
      });
    }
  }
}

// ---------------------------------------------------------------- skyline beyond the street
function buildSkyline() {
  for (let i = 0; i < 80; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * rand(40, 150), z = rand(-260, 110), w = rand(10, 28), d = rand(10, 28), h = rand(70, 180);
    if (Math.abs(x) < 70 && z < -60 && z > -170) continue; // keep the colossus framed
    if (side < 0 && Math.abs(x + 52) < 20 && Math.abs(z + 50) < 20) continue; // and the hand
    if (side > 0 && Math.abs(x - 40) < 18 && Math.abs(z + 1) < 18) continue; // and the runner
    tower(x, z, w, d, -90, h, { lit: 0.05, collide: false, roof: Math.random() < 0.5 });
    if (Math.random() < 0.12) adScreen(x - side * (w / 2 + 0.1), rand(15, 45), z, side > 0 ? -Math.PI / 2 : Math.PI / 2, d * 0.8, d * 1.2, i, { k: 1.4 });
  }
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.position.set((i % 2 ? 1 : -1) * rand(60, 110), rand(20, 50), rand(-200, 60)); scene.add(g);
    const b = beam(90, 5, 0xdfe8ff, 0.035, 1); b.rotation.x = Math.PI; g.add(b);
    const ph = rand(0, 9);
    animated.push((dt, t) => { g.rotation.z = Math.sin(t * 0.21 + ph) * 0.5; g.rotation.x = Math.cos(t * 0.17 + ph) * 0.35; });
  }
  for (let i = 0; i < 6; i++) {
    const x = pick([-1, 1]) * rand(8, 13), z = rand(ST.minZ + 4, ST.maxZ - 4);
    const puffs = [];
    for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x5a6474, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); puffs.push({ s, o: k / 6 }); }
    animated.push((dt, t) => { for (const pf of puffs) { const u = (t * 0.22 + pf.o) % 1; pf.s.position.set(x + Math.sin(u * 5 + i) * 0.8, u * 8, z); pf.s.scale.setScalar(2 + u * 8); pf.s.material.opacity = 0.16 * Math.sin(u * Math.PI); } });
  }
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x4a5468, transparent: true, depthWrite: false, opacity: 0.3 }));
    s.position.set(rand(-14, 14), rand(0.5, 3), rand(ST.minZ, ST.maxZ)); s.scale.set(rand(14, 26), rand(3, 6), 1); scene.add(s);
    const v = rand(0.2, 0.6); animated.push((dt) => { s.position.x += dt * v; if (s.position.x > 16) s.position.x = -16; });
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


// ---------------------------------------------------------------- site content
// content.json is generated by Jekyll from _posts, _data/projects.yml and _data/reading.yml.
// The fallback keeps the world working when the file isn't there (local preview, standalone copies).
const SITE = (() => { try { return new URL(TEXT_MODE_URL, location.href).origin + '/'; } catch (e) { return '/'; } })();
let CONTENT = {
  posts: [],
  projects: [{ name: 'leoromanovsky.com', year: 2026, status: 'Live', summary: 'This site. Jekyll 4 on Ruby 4, deployed with GitHub Actions, with a hand-rolled theme and generated topographic contours.', url: 'https://github.com/leoromanovsky/leoromanovsky.github.io' }],
  reading: [],
  talks: [{
    title: 'Developing and supporting 12 SDKs with a team of 3', event: 'LeadDev New York 2025',
    url: 'https://leaddev.com/software-quality/developing-and-supporting-12-sdks-with-a-team-of-3',
    slides: 'https://leaddev.com/wp-content/uploads/2025/10/LeadDev-2025-NYC-Leo-Romanovsky.pdf',
    summary: 'How Eppo by Datadog runs a dozen production SDKs with a team of three by treating them as one platform instead of twelve separate codebases.',
    results: [['75%', 'duplicate code eliminated'], ['8×', 'faster SDK releases'], ['0', 'cross-language drift']],
    approach: 'A shared Rust evaluation core with generated bindings, one backend-driven flag configuration that every SDK reads, a cross-language validation suite every SDK must pass, and AI drafting the repetitive code while engineers review it.',
  }],
};
fetch('content.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && typeof j === 'object') CONTENT = { ...CONTENT, ...j }; }).catch(() => {});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => { try { return new URL(u, SITE).href; } catch (e) { return '#'; } };
function placePanel(key) {
  if (key === 'work') return {
    k: 'work', h: 'Career',
    b: `<h3>Datadog · Eppo</h3><p>I’m a staff engineer at Datadog. I was a founding software engineer at Eppo, an experimentation and feature-flagging platform that Datadog acquired in 2025. Teams use it to ship changes behind flags and measure their impact with experiments. Our team of three supports 12 production SDKs; I spoke about how at LeadDev New York 2025 (press <b>2</b>).</p>
<h3>Uber · self-driving</h3><p>I worked on Uber’s self-driving car program. Uber’s engineering blog covers how the program’s machine-learning models were versioned and managed through their life cycle: <a href="https://www.uber.com/blog/machine-learning-model-life-cycle-version-control/" target="_blank" rel="noopener">read the post</a>.</p>
<h3>Strava · infrastructure</h3><p>I was an early engineer on Strava’s infrastructure team. Athletes upload runs, rides and swims from around the world; our team ran the systems that store that data and serve it back.</p>`,
  };
  if (key === 'talks') {
    const ts = CONTENT.talks || [];
    return {
      k: 'talks', h: 'Talks',
      b: ts.map((t) => `<h3>${esc(t.event)}</h3><p class="talk-title"><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.title)}</a></p><p>${esc(t.summary)}</p>${
        (t.results || []).length ? `<ul class="facts">${t.results.map(([n, l]) => `<li><b>${esc(n)}</b>${esc(l)}</li>`).join('')}</ul>` : ''}${
        t.approach ? `<p>${esc(t.approach)}</p>` : ''}<p><a href="${esc(t.url)}" target="_blank" rel="noopener">Watch the talk</a>${t.slides ? ` · <a href="${esc(t.slides)}" target="_blank" rel="noopener">Slides (PDF)</a>` : ''}</p>`).join(''),
    };
  }
  if (key === 'writing') {
    const p = CONTENT.posts || [];
    const list = p.length
      ? `<ul class="list">${p.map((x) => `<li><a href="${esc(abs(x.url))}">${esc(x.title)}</a><span class="meta">${esc(x.date)}</span>${x.excerpt ? `<p>${esc(x.excerpt)}</p>` : ''}</li>`).join('')}</ul>`
      : '<p>No posts published yet. <a href="' + esc(abs('feed.xml')) + '">Subscribe via RSS</a> to get the first one.</p>';
    return { k: 'writing', h: 'Writing', b: `${list}<p class="more-link"><a href="${esc(abs('writing/'))}">Writing archive →</a></p>` };
  }
  if (key === 'reading') {
    const r = CONTENT.reading || [];
    const list = r.length
      ? `<ul class="list">${r.map((x) => `<li>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : `<strong>${esc(x.title)}</strong>`}<span class="meta">${esc(x.author || '')}</span>${x.note ? `<p>${esc(x.note)}</p>` : ''}</li>`).join('')}</ul>`
      : '<p>Nothing listed yet.</p>';
    return { k: 'reading', h: 'Reading', b: list };
  }
  if (key === 'projects') {
    const r = CONTENT.projects || [];
    return {
      k: 'projects', h: 'Projects',
      b: `<ul class="list">${r.map((x) => `<li>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : `<strong>${esc(x.name)}</strong>`}<span class="meta">${esc([x.year, x.status].filter(Boolean).join(' · '))}</span><p>${esc(x.summary)}</p></li>`).join('')}</ul><p class="more-link"><a href="${esc(abs('projects/'))}">All projects →</a></p>`,
    };
  }
  return {
    k: 'about', h: 'Leo Romanovsky',
    b: `<p>I’m a software engineer who builds the systems underneath products: data platforms, infrastructure, and tools that help teams make better decisions.</p>
<p>Staff engineer at Datadog, which acquired Eppo, where I was a founding engineer. Before that, Uber’s self-driving car program, and before that, Strava’s infrastructure team.</p>
<ul class="links"><li><a href="https://github.com/leoromanovsky" target="_blank" rel="noopener">GitHub</a></li><li><a href="https://x.com/leoromanovsky" target="_blank" rel="noopener">X</a></li><li><a href="${esc(abs('feed.xml'))}">RSS</a></li><li><a href="${esc(abs('about/'))}">About page</a></li></ul>`,
  };
}
const visited = new Set();
function openPlace(key) { visited.add(key); updateMem(); openPanel(placePanel(key)); }

// ---------------------------------------------------------------- the lift to the roof
let liftCab;
function buildLift() {
  const r = 1.8, pts = [], cs = [[-r, -r], [r, -r], [r, r], [-r, r]];
  for (const [x, z] of cs) pts.push(new THREE.Vector3(LIFT.x + x, 0, LIFT.z + z), new THREE.Vector3(LIFT.x + x, SKY.y, LIFT.z + z));
  for (let yy = 0; yy < SKY.y; yy += 4) for (let i = 0; i < 4; i++) { if (i === 2) continue; const [ax, az] = cs[i], [bx, bz] = cs[(i + 1) % 4]; pts.push(new THREE.Vector3(LIFT.x + ax, yy, LIFT.z + az), new THREE.Vector3(LIFT.x + bx, yy + 4, LIFT.z + bz)); }
  scene.add(lineSegs(pts, 0x50545c, 0.9));
  liftCab = new THREE.Group(); liftCab.position.set(LIFT.x, 0, LIFT.z); scene.add(liftCab);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.2), MAT.metal); floor.position.y = -0.1; liftCab.add(floor);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 3.2), MAT.metal); roof.position.y = 3; liftCab.add(roof);
  const cpts = []; for (const [x, z] of cs) cpts.push(new THREE.Vector3(x * 0.85, 0, z * 0.85), new THREE.Vector3(x * 0.85, 3, z * 0.85));
  liftCab.add(lineSegs(cpts, 0x6a6e76));
  const inner = glow(0xffe2bf, 1.6, 0.6, 1.4); inner.position.y = 2.6; liftCab.add(inner);
  const lamp = glow(0xdfffff, 1, 1, 3); lamp.position.set(LIFT.x, 3.6, LIFT.z + r + 0.1); scene.add(lamp);
  const sign = textPlane('ROOF ↑', 1.1, { color: '#dfe8ff', size: 64, k: 2.4 }); sign.position.set(LIFT.x, 4.6, LIFT.z + r + 0.1); scene.add(sign);
  interactables.push({ x: LIFT.x, z: LIFT.z, layer: 'ground', r: 3, enabled: () => true, label: () => '[E] ride up to the roof', act: () => startRide('up') });
  interactables.push({ x: SKY.x, z: SKY.z, layer: 'sky', r: 2.4, enabled: () => true, label: () => '[E] back down to the street', act: () => startRide('down') });
}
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
const BUG_SPOTS = [{ x: -11, z: 36, y: 0 }, { x: 11, z: 4, y: 0 }, { x: -10, z: -20, y: 0 }, { x: 10, z: 30, y: 0 }, { x: -11, z: -44, y: 0 }, { x: 8, z: -28, y: 0 }];
const bug = { stage: 0, spot: null, on: 0, next: 4, seen: false, caught: false, g: null, frags: [], tears: [], wx: 0, wz: 0 };
function buildBug() {
  bug.spot = pick(BUG_SPOTS);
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
  { const prev = bug.spot; bug.spot = pick(BUG_SPOTS.filter((s) => s !== prev && Math.hypot(s.x - prev.x, s.z - prev.z) > 20)); } bug.next = clock.elapsedTime + 3; updateMem();
  toast(`repro ${bug.stage}/3 · it moved`, 3);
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
  if (Math.abs(x) > ST.half - 0.3 || z > ST.maxZ || z < ST.minZ) return true;
  return boxHit(x, z, 0.35, 'ground');
}
function updateRing(dt) {
  const m = ring.mesh;
  if (ring.state === 'held') {
    m.position.set(player.pos.x + Math.cos(player.facing) * 0.42, player.pos.y + 0.85, player.pos.z - Math.sin(player.facing) * 0.42);
    m.rotation.set(0, player.facing + Math.PI / 2, 0); ring.glow.material.opacity = 0.25; ring.trailLine.visible = false; return;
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
const state = { mode: 'splash', found: 0, place: '', escArmed: 0 };
let toastTimer = 0;
function toast(msg, secs = 2) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), secs * 1000); }
function openPanel(m) {
  state.mode = 'panel'; const P = $('#panel'); P.querySelector('.k').textContent = m.k; P.querySelector('h2').textContent = m.h;
  P.querySelector('.b').innerHTML = m.b;
  P.classList.add('on'); sfx.open();
  P.querySelector('.b').scrollTop = 0;
}
function closePanel() { $('#panel').classList.remove('on'); $('#oracle').classList.remove('on'); state.mode = 'play'; document.activeElement?.blur?.(); }
function activateShard() {}
function updateMem() {
  $('#mem .d').textContent = PLACES.map((p) => (visited.has(p.key) ? '◆' : '◇')).join('') + (bug.caught ? ' ✦' : '');
  const lines = [`visited ${visited.size}/${PLACES.length}`];
  if (bug.caught) lines.push('anomaly caught'); else if (bug.seen) lines.push(`anomaly · ${bug.stage}/3 repros`);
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

// ---------------------------------------------------------------- travel: number keys jump straight to a place
const TRAVEL = [...PLACES.map((p) => p.key), 'roof'];
function travel(key) {
  if (state.mode === 'jackout' || state.mode === 'ride') return;
  if (state.mode === 'panel' || state.mode === 'oracle') closePanel();
  const f = $('#fade'); f.classList.add('on');
  setTimeout(() => {
    if (key === 'roof') { player.layer = 'sky'; player.pos.set(SKY.x, SKY.y, SKY.z + 4); player.facing = Math.PI; liftCab.position.y = SKY.y; }
    else { const P = PLACES.find((p) => p.key === key); player.layer = 'ground'; player.pos.set(P.door.x, 0, P.door.z); player.facing = P.facing; liftCab.position.y = 0; }
    camYaw = player.facing; snapCamera(); ring.state = 'held';
    f.classList.remove('on');
    if (key !== 'roof') setTimeout(() => openPlace(key), 350);
  }, 180);
}
$('#legend').addEventListener('click', (e) => { const b = e.target.closest('button[data-go]'); if (b) { travel(b.dataset.go); b.blur(); } });

// ---------------------------------------------------------------- lift ride
let ride = null;
function startRide(dir) {
  state.mode = 'ride'; player.layer = 'ride'; ring.state = 'held';
  player.pos.set(LIFT.x, player.pos.y, LIFT.z);
  ride = { dir, t: 0, dur: 4.2, from: dir === 'up' ? 0 : SKY.y, to: dir === 'up' ? SKY.y : 0 };
  sfx.lift(dir === 'up'); toast(dir === 'up' ? 'ascending ↑' : 'descending ↓', 2);
}
function updateRide(dt) {
  ride.t += dt; const u = clamp(ride.t / ride.dur, 0, 1);
  player.pos.y = lerp(ride.from, ride.to, ease(u)); liftCab.position.y = player.pos.y;
  if (u >= 1) {
    player.layer = ride.dir === 'up' ? 'sky' : 'ground'; state.mode = 'play';
    if (ride.dir === 'up') { player.pos.z = SKY.z + 4; player.pos.y = SKY.y; player.facing = Math.PI; } else { player.pos.z = LIFT.z + 4; player.pos.y = 0; player.facing = 0; }
    ride = null;
  }
}

// ---------------------------------------------------------------- input: keyboard first
const keys = {};
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function screenToGround(cx, cy, h) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  plane.constant = -h; const out = new THREE.Vector3(); return ray.ray.intersectPlane(plane, out) ? out : null;
}
addEventListener('keydown', (e) => {
  if (state.mode === 'splash') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('#enter').click(); } else if (e.code === 'Escape') location.href = TEXT_MODE_URL; return; }
  if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') closePanel(); return; }
  const digit = /^Digit([1-7])$/.exec(e.code) || /^Numpad([1-7])$/.exec(e.code);
  if (digit) { travel(TRAVEL[+digit[1] - 1]); return; }
  if (e.code === 'Escape') {
    if (state.mode === 'panel' || state.mode === 'oracle') closePanel();
    else if (performance.now() < state.escArmed) jackOut();
    else { state.escArmed = performance.now() + 2500; toast('press esc again for text mode', 2.5); }
    return;
  }
  if (state.mode === 'panel') { if (e.code === 'KeyE' || e.code === 'Backspace') { e.preventDefault(); closePanel(); } return; }
  if (e.code === 'KeyE' || e.code === 'Enter') { if (state.mode === 'play') interact(); return; }
  if (e.code === 'KeyM') { $('#mute').click(); return; }
  if (e.code === 'Space' || e.code === 'KeyF') { e.preventDefault(); if (state.mode === 'play') throwRing(aimAhead()); return; }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { dash(); return; }
  keys[e.code] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function forwardPoint() { return new THREE.Vector3(player.pos.x + Math.sin(player.facing) * 10, 0, player.pos.z + Math.cos(player.facing) * 10); }
function throwTargets() { return bug.on > 0 && !bug.caught ? [new THREE.Vector3(bug.wx, bug.spot.y + 1.2, bug.wz)] : []; }
function aimAhead() {
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing); let best = null, bs = -1;
  for (const q of throwTargets()) {
    const dx = q.x - player.pos.x, dz = q.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.5 || d > 26) continue;
    const c = (dx * fx + dz * fz) / d; if (c < 0.75) continue;
    const score = c * 2 - d / 26; if (score > bs) { bs = score; best = q; }
  }
  return best || forwardPoint();
}
canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play' || e.pointerType === 'mouse') return;
  const p = screenToGround(e.clientX, e.clientY, player.pos.y + 1.15); if (!p) return;
  const near = throwTargets().find((q) => d2(q, p) < 2.5);
  if (near) throwRing(near); else player.moveTarget = p;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
$('#t-throw').addEventListener('click', () => throwRing(aimAhead()));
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
const camPos = new THREE.Vector3(0, 2, 60), camLook = new THREE.Vector3(0, 2, 40);
let camYaw = Math.PI;
function updatePlayer(dt) {
  player.dashCd -= dt;
  let turn = 0, fwd = 0;
  if (state.mode === 'play') {
    if (keys.KeyA || keys.ArrowLeft) turn += 1; if (keys.KeyD || keys.ArrowRight) turn -= 1;
    if (keys.KeyW || keys.ArrowUp) fwd += 1; if (keys.KeyS || keys.ArrowDown) fwd -= 0.6;
    if (keys.KeyQ) turn += 1; if (keys.KeyR) turn -= 1;
    if (turn || fwd) player.moveTarget = null;
    else if (player.moveTarget) {
      const dx = player.moveTarget.x - player.pos.x, dz = player.moveTarget.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.5) player.moveTarget = null;
      else { const want = Math.atan2(dx, dz); const diff = ((want - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI; player.facing += clamp(diff, -dt * 4, dt * 4); fwd = Math.abs(diff) < 1 ? 1 : 0.2; }
    }
  }
  player.facing += turn * dt * 2.3;
  let speed = 7.5;
  if (player.dashT > 0) { player.dashT -= dt; speed = 22; if (!fwd) fwd = 1; }
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
  const vx = fx * fwd * speed + player.knock.x, vz = fz * fwd * speed + player.knock.z;
  player.knock.multiplyScalar(Math.exp(-dt * 7));
  let moved = false;
  if (player.layer !== 'ride' && (Math.abs(vx) + Math.abs(vz) > 0.001)) { moved = tryMove(vx * dt, vz * dt); if (!moved && player.moveTarget) player.moveTarget = null; }
  player.vel.set(fx * fwd * speed, 0, fz * fwd * speed);
  const moving = fwd !== 0 && moved && state.mode === 'play';
  if (moving && (player.stepT -= dt) <= 0) { player.stepT = 0.34; sfx.step(); ripple(player.pos.x, player.pos.y, player.pos.z, 0.6); }
  const m = player.mesh; m.position.copy(player.pos); m.rotation.y = player.facing;
  m.children[0].position.y = 0.66 + (moving ? Math.abs(Math.sin(clock.elapsedTime * 10)) * 0.05 : 0);
  player.light.position.set(player.pos.x - fx * 1.5, player.pos.y + 3, player.pos.z - fz * 1.5);
  for (const R of ripples) { if (R.t >= 1) continue; R.t += dt * 1.3; R.r.scale.setScalar(0.2 + R.t * R.size * 1.6); R.r.material.opacity = 0.3 * (1 - R.t); if (R.t >= 1) R.r.visible = false; }
}
// low, close, wide: the camera sits at shoulder height so the city towers over you
function camTargets() {
  const f = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw)), r = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
  const sky = player.layer === 'sky', riding = state.mode === 'ride';
  const back = riding ? 6 : sky ? 4.6 : 3.7, side = riding ? 0 : 1.05, up = riding ? 2.2 : 1.9;
  const pos = player.pos.clone().addScaledVector(f, -back).addScaledVector(r, side); pos.y += up;
  if (player.layer === 'ground') { pos.x = clamp(pos.x, -ST.half + 0.4, ST.half - 0.4); pos.z = Math.min(pos.z, ST.maxZ + 2); }
  const look = player.pos.clone().addScaledVector(f, 14); look.y += riding ? 6 : 2.1;
  return { pos, look };
}
function snapCamera() { const { pos, look } = camTargets(); camPos.copy(pos); camLook.copy(look); }
function updateCamera(dt) {
  const dy = ((player.facing - camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  camYaw += dy * (1 - Math.exp(-dt * 7));
  const { pos, look } = camTargets(); const k = 1 - Math.exp(-dt * 9);
  camPos.lerp(pos, k); camLook.lerp(look, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function updateEnv() {
  const k = smooth(28, 62, camera.position.y); env.k = k;
  scene.fog.color.copy(FOG_LOW).lerp(FOG_HIGH, k); scene.background.copy(scene.fog.color);
  scene.fog.density = lerp(0.012, 0.0045, k);
  env.stars.material.opacity = k; env.stars.visible = k > 0.01; env.moon.visible = k > 0.01;
  rain.visible = k < 0.6; rain.material.opacity = 0.28 * (1 - k);
  sfx.setAltitude(k);
}
function updateHUD() {
  let name = 'THE STREET', sub = 'press 1–7 to jump to a place';
  if (player.layer === 'sky' || (state.mode === 'ride' && player.pos.y > 40)) { name = 'THE ROOF'; sub = 'type into the terminal to build a hologram'; }
  else {
    const near = PLACES.map((p) => ({ p, d: Math.hypot(player.pos.x - p.x, player.pos.z - p.z) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 9) { name = near.p.name; sub = near.p.sub; }
    else if (Math.abs(player.pos.z - LIFT.z) < 8) { name = 'THE LIFT'; sub = 'up to the roof'; }
  }
  if (name !== state.place) {
    state.place = name; const L = $('#loc'); L.style.opacity = 0;
    setTimeout(() => { L.querySelector('.name').textContent = name; L.querySelector('.sub').textContent = sub; L.style.opacity = 1; }, 200);
  }
  const it = state.mode === 'play' ? nearestInteractable() : null; const act = $('#act');
  if (it) { act.textContent = isTouch ? it.label().replace('[E]', '[act]') : it.label(); act.classList.add('on'); } else act.classList.remove('on');
}
let adNext = 0;
function updateAmbient(dt, t) {
  if (t > adNext) { adNext = t + 0.12; for (const ch of channels) drawAd(ch, t); }
  for (const m of holos) m.opacity = m.userData.base * (Math.random() < 0.04 ? 0.25 : 0.9 + Math.random() * 0.1);
  for (const s of signs) {
    const mat = s.s.material;
    if (s.glitch) { mat.color.setScalar(Math.random() < 0.3 ? 0.2 : s.base); }
    else if (s.flaky && t > s.next) { mat.color.setScalar(Math.random() < 0.5 ? 0.3 : s.base); s.next = t + (Math.random() < 0.7 ? 0.06 : rand(1, 5)); }
    else if (!s.flaky) mat.color.setScalar(s.base);
  }
}
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 10), t = clock.elapsedTime;
  if (state.mode !== 'splash') {
    if (state.mode === 'ride') updateRide(dt);
    updatePlayer(dt); updateRing(dt); updateBug(dt, t); updateHUD();
  }
  for (const f of animated) f(dt, t);
  for (let i = fx.length - 1; i >= 0; i--) if (!fx[i](dt)) fx.splice(i, 1);
  updateAmbient(dt, t); updateConstructs(dt, t);
  updateCamera(dt); updateEnv();
  composer.render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
async function boot() {
  try { await Promise.race([document.fonts.load('500 48px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* system mono */ }
  buildStreet(); buildSkyline(); buildColossus(); buildHand(); buildRunner(); buildTraffic(); buildLift(); buildSky(); buildAtmosphere();
  for (const P of PLACES) interactables.push({ x: P.x, z: P.z, layer: 'ground', r: 4.2, enabled: () => true, label: () => `[E] enter ${P.name.toLowerCase()}`, act: () => openPlace(P.key) });
  buildPlayer(); buildRing(); buildBug();
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(windowPts, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(windowCols, 3));
  scene.add(new THREE.Points(wg, new THREE.PointsMaterial({ size: 0.5, map: rectTex, vertexColors: true, transparent: true, depthWrite: false })));
  for (const ch of channels) drawAd(ch, 0);
  loadConstructs(); updateMem();
  const at = new URLSearchParams(location.search).get('at') || location.hash.slice(1);
  snapCamera();
  requestAnimationFrame(frame);
  if (isTouch) {
    $('#keys').innerHTML = 'tap to walk · tap a place below to jump there';
    document.querySelectorAll('[data-close]').forEach((b) => { b.textContent = 'close'; });
  }
  const enter = $('#enter'); enter.disabled = false; enter.textContent = 'enter the city';
  enter.addEventListener('click', () => {
    sfx.init(); $('#splash').remove(); $('#hud').hidden = false; document.body.classList.add('playing'); state.mode = 'play'; clock.getDelta();
    if (TRAVEL.includes(at)) travel(at);
    setTimeout(() => toast(isTouch ? 'tap to walk · places are listed below' : 'W/S walk · A/D turn · 1–7 jump to a place', 3.4), 1200);
  }, { once: true });
}
boot();

window.__world = { state, player, bug, travel, buildConstruct, throwRing, interact, constructs, listen, reproBug, PLACES, get ring() { return ring; } };
