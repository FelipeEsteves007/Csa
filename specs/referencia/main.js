import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
gsap.registerPlugin(ScrollTrigger);

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('rm');
const MOBILE = matchMedia('(max-width: 768px)').matches;
if (RM) document.documentElement.classList.add('rm');

/* ------------------------------------------------------------------ */
/* Rolagem suave                                                       */
/* ------------------------------------------------------------------ */
let lenis = null;
if (!RM && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href');
  e.preventDefault();                      // nunca deixa o navegador dar o salto nativo
  if (id.length < 2) return;               // '#' = link provisório (WhatsApp/Instagram): não faz nada
  const el = id === '#topo' ? 0 : document.querySelector(id); if (el == null) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6 }); else (el === 0 ? scrollTo(0, 0) : el.scrollIntoView());
});

/* ------------------------------------------------------------------ */
/* Texturas geradas em canvas                                          */
/* ------------------------------------------------------------------ */
function canvasTex(w, h, draw, { srgb = true, rep = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
let seed = 7; const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function weave(g, w, h, base, amp, cell = 2) {
  const img = g.createImageData(w, h); const d = img.data;
  const [r0, g0, b0] = base;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    const over = (cx + cy) & 1;
    const fx = (x % cell) / cell, fy = (y % cell) / cell;
    const prof = over ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI);
    const n = (Math.random() - 0.5) * 0.5 + (over ? 0.15 : -0.15);
    const v = (prof * 0.6 + n) * amp;
    const i = (y * w + x) * 4;
    d[i] = r0 + v; d[i + 1] = g0 + v; d[i + 2] = b0 + v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
const weaveBump = canvasTex(256, 256, (g, w, h) => weave(g, w, h, [128, 128, 128], 90), { srgb: false, rep: [10, 10] });
const fineBump = canvasTex(256, 256, (g, w, h) => weave(g, w, h, [128, 128, 128], 70, 1), { srgb: false, rep: [6, 6] });

const quiltBump = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const n = 9, s = w / n;
  g.filter = 'blur(10px)'; g.strokeStyle = '#000'; g.lineWidth = 14;
  for (let i = -n; i <= 2 * n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + h, h); g.stroke();
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s - h, h); g.stroke();
  }
  g.filter = 'blur(3px)'; g.fillStyle = '#000';
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.beginPath(); g.arc(i * s, j * s, 7, 0, 7); g.fill(); }
  g.filter = 'none';
  const id = g.getImageData(0, 0, w, h);
  for (let i = 0; i < id.data.length; i += 4) { const v = (Math.random() - .5) * 18; id.data[i] += v; id.data[i + 1] += v; id.data[i + 2] += v; }
  g.putImageData(id, 0, 0);
}, { srgb: false });

const foamBump = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#bbb'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(0,0,0,${rnd(.15, .5)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(.6, 2.6), 0, 7); g.fill(); }
}, { srgb: false, rep: [4, 4] });

function woodDraw(base, dark, light) {
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = srand() * h, amp = 4 + srand() * 14, f = 0.002 + srand() * 0.006, ph = srand() * 9;
      g.strokeStyle = srand() < .5 ? dark : light; g.globalAlpha = 0.05 + srand() * 0.22; g.lineWidth = 0.6 + srand() * 2.4;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1) * amp * .3);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
}
const walnutTex = canvasTex(1024, 512, woodDraw('#6a4128', '#3b2214', '#8a5a39'));
const oakTex = canvasTex(1024, 512, woodDraw('#a77d55', '#6e4a2c', '#c79f74'));

const floorTex = canvasTex(2048, 2048, (g, w, h) => {
  const rows = 26, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = -srand() * 600;
    while (x < w) {
      const len = 380 + srand() * 620;
      const tone = 0.85 + srand() * 0.3;
      g.save(); g.beginPath(); g.rect(x, r * rh, len, rh); g.clip();
      g.fillStyle = `rgb(${150 * tone},${106 * tone},${70 * tone})`; g.fillRect(x, r * rh, len, rh);
      for (let i = 0; i < 40; i++) {
        const y = r * rh + srand() * rh, amp = 1 + srand() * 5, f = .003 + srand() * .01, ph = srand() * 9;
        g.strokeStyle = srand() < .6 ? '#5e3e24' : '#d3ab80'; g.globalAlpha = .06 + srand() * .2; g.lineWidth = .5 + srand() * 1.8;
        g.beginPath(); for (let xx = x; xx <= x + len; xx += 10) g.lineTo(xx, y + Math.sin(xx * f + ph) * amp); g.stroke();
      }
      g.globalAlpha = 1; g.restore();
      g.fillStyle = 'rgba(40,24,14,.55)'; g.fillRect(x, r * rh, 3, rh);
      x += len;
    }
    g.fillStyle = 'rgba(40,24,14,.5)'; g.fillRect(0, r * rh, w, 3);
  }
});
const floorRough = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0, .08)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(10, 80), 1); } }, { srgb: false, rep: [3, 3] });

const plasterTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#e9dfd2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(120,90,60,.016)' : 'rgba(255,255,255,.025)'; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 9), 0, 7); g.fill(); }
}, { rep: [3, 2] });

const rugTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#e2d5c2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(90,60,40,.06)' : 'rgba(255,255,255,.08)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(3, 8)); }
  g.strokeStyle = '#4a2c1c'; g.lineWidth = 34; g.strokeRect(60, 60, w - 120, h - 120);
  g.strokeStyle = '#c85a0c'; g.lineWidth = 6; g.strokeRect(104, 104, w - 208, h - 208);
  g.strokeStyle = 'rgba(74,44,28,.35)'; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(160, 180 + i * 85); for (let x = 160; x <= w - 160; x += 40) g.lineTo(x, 180 + i * 85 + ((x / 40) % 2 ? 14 : -14)); g.stroke(); }
});

const artTex = canvasTex(512, 640, (g, w, h) => {
  g.fillStyle = '#efe6d8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c85a0c'; g.beginPath(); g.arc(w * .58, h * .52, w * .3, Math.PI, 0); g.fill();
  g.fillStyle = '#3a2318'; g.fillRect(w * .12, h * .52, w * .76, h * .3);
  g.fillStyle = '#e8741a'; g.beginPath(); g.arc(w * .3, h * .82, w * .16, Math.PI, 0); g.fill();
  g.fillStyle = '#d8c6ae'; g.fillRect(w * .12, h * .22, w * .2, h * .04);
  const id = g.getImageData(0, 0, w, h);
  for (let i = 0; i < id.data.length; i += 4) { const v = (Math.random() - .5) * 16; id.data[i] += v; id.data[i + 1] += v; id.data[i + 2] += v; }
  g.putImageData(id, 0, 0);
});

const blobTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});

/* ------------------------------------------------------------------ */
/* Renderer, cena, luzes                                               */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

const hemi = new THREE.HemisphereLight(0xffe7cf, 0x2a1a12, 0.55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffcf98, 3.4);
sun.position.set(-7.5, 6.2, 1.4); sun.target.position.set(0, 0.3, -0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const key = new THREE.DirectionalLight(0xfff0e0, 1.1); key.position.set(5, 6, 6); scene.add(key);
const rim = new THREE.DirectionalLight(0xff9d55, 2.2); rim.position.set(2, 3, -7); scene.add(rim);

/* ------------------------------------------------------------------ */
/* Materiais                                                           */
/* ------------------------------------------------------------------ */
const mats = [];
function M(kind, opts) { const m = kind === 'p' ? new THREE.MeshPhysicalMaterial(opts) : new THREE.MeshStandardMaterial(opts); mats.push(m); return m; }
const fabric = (color, extra = {}) => M('p', { color, roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), .35), bumpMap: weaveBump, bumpScale: 1.2, ...extra });
const velvet = (color) => M('p', { color, roughness: 0.75, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffd9b5'), .5), bumpMap: fineBump, bumpScale: 0.6 });

const mat = {
  tecido: fabric('#f3eee6', { bumpMap: quiltBump, bumpScale: 4 }),
  pillowTop: fabric('#f6f1ea', { bumpMap: quiltBump, bumpScale: 2 }),
  conforto: M('s', { color: '#d9894a', roughness: 0.95, bumpMap: foamBump, bumpScale: 2 }),
  espuma: M('s', { color: '#eadcc2', roughness: 0.95, bumpMap: foamBump, bumpScale: 2 }),
  baseFoam: M('s', { color: '#8c7a6a', roughness: 0.9, bumpMap: foamBump, bumpScale: 1 }),
  steel: M('s', { color: '#b9b4ad', metalness: 1, roughness: 0.32 }),
  band: fabric('#e6dccd', { transparent: true }),
  piping: fabric('#3a2318', { transparent: true }),
  baseUph: fabric('#2c1b13'),
  headboard: velvet('#6e3b22'),
  walnut: M('s', { color: '#ffffff', map: walnutTex, roughness: 0.55 }),
  oak: M('s', { color: '#ffffff', map: oakTex, roughness: 0.6 }),
  lacquer: M('p', { color: '#e9dfcf', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
  brass: M('s', { color: '#c99a5b', metalness: 1, roughness: 0.28 }),
  floor: M('s', { color: '#ffffff', map: floorTex, roughness: 0.62, roughnessMap: floorRough }),
  slab: M('s', { color: '#3a2318', roughness: 0.85 }),
  wall: M('s', { color: '#ffffff', map: plasterTex, roughness: 0.95 }),
  wallCut: M('s', { color: '#d9c9b4', roughness: 0.9 }),
  frame: M('s', { color: '#f1ebe1', roughness: 0.6 }),
  glass: M('s', { color: '#000000', roughness: 0.1, metalness: 0, emissive: new THREE.Color('#f6dfc2'), emissiveIntensity: 1 }),
  duvet: fabric('#f2ede5'),
  pillow: fabric('#ece4d7'),
  throw: fabric('#cdb08c', { bumpMap: fineBump, bumpScale: 3 }),
  orangeVel: velvet('#c85a0c'),
  cushion: velvet('#e8741a'),
  rug: M('p', { color: '#ffffff', map: rugTex, roughness: 1, sheen: .6, sheenColor: new THREE.Color('#f5e6d0'), sheenRoughness: .8, bumpMap: fineBump, bumpScale: 3 }),
  ceramic: M('p', { color: '#b8541a', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15 }),
  shade: M('p', { color: '#efe4d2', roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color('#ffae5c'), emissiveIntensity: 0, sheen: .5, sheenColor: new THREE.Color('#fff') }),
  bulb: M('s', { color: '#fff3df', emissive: new THREE.Color('#ffc27a'), emissiveIntensity: 0 }),
  book1: M('s', { color: '#3a2318', roughness: .7 }), book2: M('s', { color: '#c85a0c', roughness: .7 }), book3: M('s', { color: '#d9cbb6', roughness: .8 }),
  vase: M('p', { color: '#efe6da', roughness: .45, clearcoat: .6 }),
  art: M('s', { map: artTex, roughness: .9 }),
};
mats.forEach((m) => { m.envMapIntensity = 0.5; });

const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: '#1a0e08', opacity: 0.55 });

/* ------------------------------------------------------------------ */
/* Helpers de geometria                                                */
/* ------------------------------------------------------------------ */
const RB = (w, h, d, r = 0.02, s = 4) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function mesh(geo, m, { cast = true, recv = true } = {}) { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
function puff(geo, amt, axis = 'y') {
  geo.computeBoundingBox(); const bb = geo.boundingBox, p = geo.attributes.position;
  const hx = (bb.max.x - bb.min.x) / 2, hz = (bb.max.z - bb.min.z) / 2, hy = (bb.max.y - bb.min.y) / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (axis === 'y') { const d = Math.max(Math.abs(x) / hx, Math.abs(z) / hz); p.setY(i, y * (1 - amt * d ** 2.4)); }
    else { const d = Math.max(Math.abs(x) / hx, Math.abs(y) / hy); p.setZ(i, z * (1 - amt * d ** 2.4)); }
  }
  geo.computeVertexNormals(); return geo;
}
function blob(w, d, op = 0.55) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat.clone()); m.material.opacity = op; m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1; return m; }

/* ------------------------------------------------------------------ */
/* O colchão (camadas)                                                 */
/* ------------------------------------------------------------------ */
const W = 1.58, L = 1.98;
const mattress = new THREE.Group(); scene.add(mattress);
const layers = [];
function addLayer(obj, y0, h, name, sub) { const g = new THREE.Group(); g.add(obj); g.userData = { base: y0 + h / 2, name, sub }; g.position.y = y0 + h / 2; mattress.add(g); layers.push(g); return g; }

// molas ensacadas
{
  const springs = new THREE.Group();
  const board = mesh(RB(W, 0.03, L, 0.012), mat.baseFoam); board.position.y = -0.075; springs.add(board);
  const pts = []; const turns = 6, H = 0.14, R = 0.03;
  for (let i = 0; i <= 240; i++) { const t = i / 240; pts.push(new THREE.Vector3(Math.cos(t * turns * Math.PI * 2) * R * (t < .08 || t > .92 ? .85 : 1), t * H, Math.sin(t * turns * Math.PI * 2) * R * (t < .08 || t > .92 ? .85 : 1))); }
  const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), MOBILE ? 120 : 200, 0.0032, 5, false);
  const sp = MOBILE ? 0.1 : 0.074, nx = Math.floor((W - 0.04) / sp), nz = Math.floor((L - 0.04) / sp);
  const inst = new THREE.InstancedMesh(coilGeo, mat.steel, nx * nz); inst.castShadow = true; inst.receiveShadow = true;
  const m4 = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { m4.makeTranslation(-((nx - 1) * sp) / 2 + i * sp, -0.06, -((nz - 1) * sp) / 2 + j * sp); inst.setMatrixAt(k++, m4); }
  springs.add(inst);
  addLayer(springs, 0, 0.18, 'Molas ensacadas', 'cada mola trabalha sozinha');
}
addLayer(mesh(RB(W, 0.05, L, 0.02), mat.espuma), 0.18, 0.05, 'Espuma de alta resiliência', 'sustenta sem afundar');
addLayer(mesh(RB(W, 0.04, L, 0.018), mat.conforto), 0.23, 0.04, 'Camada de conforto', 'acompanha o corpo');
addLayer(mesh(puff(RB(W, 0.065, L, 0.03, 6), 0.35), mat.pillowTop), 0.27, 0.065, 'Pillow top', 'maciez extra por cima');
addLayer(mesh(puff(RB(W + 0.006, 0.022, L + 0.006, 0.01, 6), 0.3), mat.tecido), 0.335, 0.022, 'Tecido', 'toque macio e respirável');
const MT_H = 0.357;
// faixa lateral (fecha o colchão)
const band = new THREE.Group();
band.add(mesh(RB(W + 0.012, 0.272, L + 0.012, 0.03), mat.band));
const pip1 = mesh(RB(W + 0.022, 0.014, L + 0.022, 0.007), mat.piping); pip1.position.y = 0.136; band.add(pip1);
const pip2 = pip1.clone(); pip2.position.y = -0.133; band.add(pip2);
band.position.y = 0.136; mattress.add(band);

/* ------------------------------------------------------------------ */
/* Quarto                                                              */
/* ------------------------------------------------------------------ */
const room = new THREE.Group(); scene.add(room);
const FX = 2.8, FZ = 2.2, WH = 2.7, WT = 0.15;
const bedX = -0.4, bedZ = -0.95;

// piso
const floor = new THREE.Group(); room.add(floor);
{
  const slab = mesh(RB(FX * 2, 0.28, FZ * 2, 0.02), mat.slab); slab.position.y = -0.14; floor.add(slab);
  const top = mesh(new THREE.PlaneGeometry(FX * 2 - 0.02, FZ * 2 - 0.02), mat.floor, { cast: false }); top.rotation.x = -Math.PI / 2; top.position.y = 0.001; floor.add(top);
}
// parede do fundo
const backWall = new THREE.Group(); backWall.position.set(0, 0, -FZ); room.add(backWall);
{
  const w = mesh(new THREE.BoxGeometry(FX * 2, WH, WT), [mat.wallCut, mat.wallCut, mat.wallCut, mat.wallCut, mat.wall, mat.wallCut]); w.position.set(0, WH / 2, WT / 2); backWall.add(w);
  const sk = mesh(RB(FX * 2 - WT, 0.09, 0.02, 0.004), mat.frame); sk.position.set(WT / 2, 0.045, WT + 0.01); backWall.add(sk);
}
// parede esquerda com janela
const leftWall = new THREE.Group(); leftWall.position.set(-FX, 0, 0); room.add(leftWall);
const WIN = { z0: -1.05, z1: 0.25, y0: 0.85, y1: 2.25 };
{
  const wm = [mat.wall, mat.wallCut, mat.wallCut, mat.wallCut, mat.wallCut, mat.wallCut];
  const piece = (z0, z1, y0, y1) => { const m = mesh(new THREE.BoxGeometry(WT, y1 - y0, z1 - z0), wm); m.position.set(WT / 2, (y0 + y1) / 2, (z0 + z1) / 2); leftWall.add(m); };
  piece(-FZ, WIN.z0, 0, WH); piece(WIN.z1, FZ, 0, WH); piece(WIN.z0, WIN.z1, 0, WIN.y0); piece(WIN.z0, WIN.z1, WIN.y1, WH);
  const sk = mesh(RB(0.02, 0.09, FZ * 2 - WT, 0.004), mat.frame); sk.position.set(WT + 0.01, 0.045, WT / 2); leftWall.add(sk);
}
const win = new THREE.Group(); win.position.set(-FX + WT / 2, 0, 0); room.add(win);
{
  const zc = (WIN.z0 + WIN.z1) / 2, yc = (WIN.y0 + WIN.y1) / 2, ww = WIN.z1 - WIN.z0, wh = WIN.y1 - WIN.y0, t = 0.05;
  const bar = (w, h, d, y, z) => { const m = mesh(new THREE.BoxGeometry(d, h, w), mat.frame); m.position.set(0, y, z); win.add(m); };
  bar(ww, t, WT + 0.02, WIN.y0 + t / 2, zc); bar(ww, t, WT + 0.02, WIN.y1 - t / 2, zc);
  bar(t, wh, WT + 0.02, yc, WIN.z0 + t / 2); bar(t, wh, WT + 0.02, yc, WIN.z1 - t / 2);
  bar(0.03, wh, 0.05, yc, zc); bar(ww, 0.03, 0.05, yc + 0.18, zc);
  const sill = mesh(RB(0.22, 0.035, ww + 0.12, 0.008), mat.frame); sill.position.set(WT / 2 + 0.05, WIN.y0 - 0.01, zc); win.add(sill);
  const gl = mesh(new THREE.PlaneGeometry(ww, wh), mat.glass, { cast: false, recv: false }); gl.rotation.y = Math.PI / 2; gl.position.set(0, yc, zc); win.add(gl);
}

// feixe de luz da janela (volume aditivo)
const beam = (() => {
  const d = new THREE.Vector3().subVectors(sun.position, sun.target.position).normalize();
  const x = -FX + WT + 0.01;
  const P = [[WIN.z0, WIN.y0], [WIN.z1, WIN.y0], [WIN.z1, WIN.y1], [WIN.z0, WIN.y1]].map(([z, y]) => new THREE.Vector3(x, y, z));
  const Q = P.map((p) => p.clone().addScaledVector(d, -(p.y / d.y)));
  const pos = [], col = [];
  const push = (v, a) => { pos.push(v.x, v.y, v.z); col.push(1, 0.78, 0.52, a); };
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4], a2 = Q[i], b2 = Q[(i + 1) % 4];
    push(a, .075); push(b, .075); push(b2, 0); push(a, .075); push(b2, 0); push(a2, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
  m.renderOrder = 5; m.visible = false; room.add(m); return m;
})();

// cama (base + cabeceira)
const bed = new THREE.Group(); bed.position.set(bedX, 0, bedZ); room.add(bed);
{
  const base = mesh(RB(1.66, 0.3, 2.04, 0.035), mat.baseUph); base.position.y = 0.25; bed.add(base);
  const legG = new THREE.CylinderGeometry(0.025, 0.018, 0.1, 16);
  for (const [x, z] of [[-.74, -.93], [.74, -.93], [-.74, .93], [.74, .93]]) { const l = mesh(legG, mat.walnut); l.position.set(x, 0.05, z); bed.add(l); }
  const hb = new THREE.Group(); hb.position.set(0, 0, -1.04); bed.add(hb);
  const back = mesh(RB(1.96, 1.28, 0.07, 0.03), mat.baseUph); back.position.set(0, 0.74, -0.03); hb.add(back);
  const n = 7, cw = 1.9 / n;
  for (let i = 0; i < n; i++) { const c = mesh(puff(RB(cw - 0.012, 0.96, 0.11, 0.05, 6), 0.28, 'z'), mat.headboard); c.position.set(-0.95 + cw / 2 + i * cw, 0.86, 0.035); hb.add(c); }
  bed.add(blob(2.5, 2.9, 0.6)).children.at(-1).position.z = -0.05;
}
const MATT_HOME = new THREE.Vector3(bedX, 0.4, bedZ + 0.01);

// roupa de cama
const bedding = new THREE.Group(); bedding.position.set(bedX, 0.4 + MT_H, bedZ); room.add(bedding);
const duvet = new THREE.Group(); bedding.add(duvet);
{
  const top = mesh(puff(RB(1.74, 0.07, 1.42, 0.035, 6), 0.25), mat.duvet); top.position.set(0, 0.03, 0.29); duvet.add(top);
  for (const s of [-1, 1]) { const side = mesh(RB(0.035, 0.36, 1.42, 0.015), mat.duvet); side.position.set(s * 0.86, -0.15, 0.29); side.rotation.z = s * 0.06; duvet.add(side); }
  const foot = mesh(RB(1.74, 0.36, 0.035, 0.015), mat.duvet); foot.position.set(0, -0.15, 1.0); foot.rotation.x = -0.06; duvet.add(foot);
  const fold = mesh(RB(1.76, 0.09, 0.22, 0.045, 6), mat.duvet); fold.position.set(0, 0.06, -0.39); duvet.add(fold);
}
const throwB = new THREE.Group(); bedding.add(throwB);
{
  const t = mesh(RB(1.8, 0.035, 0.5, 0.015), mat.throw); t.position.set(0, 0.085, 0.66); throwB.add(t);
  for (const s of [-1, 1]) { const sd = mesh(RB(0.03, 0.42, 0.5, 0.012), mat.throw); sd.position.set(s * 0.9, -0.12, 0.66); sd.rotation.z = s * 0.05; throwB.add(sd); }
}
const pillows = [];
{
  const pg = puff(RB(0.74, 0.26, 0.5, 0.11, 8), 0.6);
  for (const x of [-0.39, 0.39]) { const p = mesh(pg, mat.pillow); p.position.set(x, 0.13, -0.74); p.rotation.x = -0.55; bedding.add(p); pillows.push(p); }
  const lg = puff(RB(0.56, 0.15, 0.3, 0.07, 6), 0.5);
  const lum = mesh(lg, mat.cushion); lum.position.set(0.05, 0.12, -0.5); lum.rotation.x = -0.35; lum.rotation.y = 0.06; bedding.add(lum); pillows.push(lum);
}

// tapete (desenrola)
const rugW = 3.0, rugD = 2.3;
const rugPivot = new THREE.Group(); rugPivot.position.set(bedX - rugW / 2, 0.005, bedZ + 0.55); room.add(rugPivot);
const rug = mesh(RB(rugW, 0.016, rugD, 0.006), mat.rug, { cast: false }); rug.geometry.translate(rugW / 2, 0.008, 0); rugPivot.add(rug);
const rugRoll = mesh(new THREE.CylinderGeometry(1, 1, rugD, 32), mat.rug); rugRoll.rotation.x = Math.PI / 2; room.add(rugRoll);

// quadro
const art = new THREE.Group(); art.position.set(bedX, 1.98, -FZ + WT + 0.025); room.add(art);
{
  const fr = mesh(RB(0.84, 1.04, 0.04, 0.008), mat.walnut); art.add(fr);
  const cv = mesh(new THREE.PlaneGeometry(0.72, 0.92), mat.art, { cast: false }); cv.position.z = 0.021; art.add(cv);
}

// banco nos pés da cama
const bench = new THREE.Group(); bench.position.set(bedX, 0, bedZ + 1.42); room.add(bench);
{
  const seat = mesh(puff(RB(1.3, 0.14, 0.42, 0.06, 6), 0.3), mat.orangeVel); seat.position.y = 0.4; bench.add(seat);
  const lg = new THREE.CylinderGeometry(0.02, 0.014, 0.34, 14);
  for (const [x, z] of [[-.58, -.16], [.58, -.16], [-.58, .16], [.58, .16]]) { const l = mesh(lg, mat.walnut); l.position.set(x, 0.17, z); bench.add(l); }
  bench.add(blob(1.6, 0.7, 0.5));
}

// criados-mudos
function nightstand(x) {
  const g = new THREE.Group(); g.position.set(x, 0, -1.78); room.add(g);
  const body = mesh(RB(0.52, 0.42, 0.42, 0.014), mat.walnut); body.position.y = 0.33; g.add(body);
  for (const y of [0.235, 0.425]) {
    const d = mesh(RB(0.48, 0.17, 0.02, 0.006), mat.oak); d.position.set(0, y, 0.215); g.add(d);
    const kn = mesh(new THREE.SphereGeometry(0.014, 16, 12), mat.brass); kn.position.set(0, y, 0.232); g.add(kn);
  }
  const lg = new THREE.CylinderGeometry(0.016, 0.01, 0.12, 12);
  for (const [lx, lz] of [[-.22, -.17], [.22, -.17], [-.22, .17], [.22, .17]]) { const l = mesh(lg, mat.walnut); l.position.set(lx, 0.06, lz); g.add(l); }
  g.add(blob(0.8, 0.7, 0.55));
  return g;
}
const nsL = nightstand(bedX - 1.19), nsR = nightstand(bedX + 1.19);
const NS_TOP = 0.54;

// livros + vaso no criado esquerdo
const deco = new THREE.Group(); deco.position.set(bedX - 1.19, NS_TOP, -1.78); room.add(deco);
{
  const b = [[0.3, 0.04, 0.22, mat.book1, 0.02, 0.08], [0.27, 0.035, 0.2, mat.book2, 0.0575, -0.06], [0.24, 0.03, 0.18, mat.book3, 0.09, 0.15]];
  b.forEach(([w, h, d, m, y, r]) => { const o = mesh(RB(w, h, d, 0.004), m); o.position.set(-0.08, y, 0.02); o.rotation.y = r; deco.add(o); });
  const prof = [[0, 0], [0.05, 0], [0.07, 0.04], [0.065, 0.12], [0.03, 0.2], [0.025, 0.24], [0.032, 0.26]].map(([x, y]) => new THREE.Vector2(x, y));
  const v = mesh(new THREE.LatheGeometry(prof, 32), mat.vase); v.position.set(0.15, 0, -0.04); deco.add(v);
}

// luminária
const lamp = new THREE.Group(); lamp.position.set(bedX + 1.19, NS_TOP, -1.82); room.add(lamp);
const lampLight = new THREE.PointLight(0xffa04a, 0, 6, 2);
{
  const prof = [[0, 0], [0.07, 0], [0.085, 0.02], [0.11, 0.1], [0.1, 0.19], [0.05, 0.27], [0.02, 0.29], [0.012, 0.32]].map(([x, y]) => new THREE.Vector2(x, y));
  const base = mesh(new THREE.LatheGeometry(prof, 48), mat.ceramic); lamp.add(base);
  const stem = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), mat.brass); stem.position.y = 0.36; lamp.add(stem);
  const shade = mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.22, 48, 1, true), mat.shade, { cast: false }); shade.position.y = 0.45; lamp.add(shade);
  const bulb = mesh(new THREE.SphereGeometry(0.035, 16, 12), mat.bulb, { cast: false }); bulb.position.y = 0.42; lamp.add(bulb);
  lampLight.position.set(0, 0.42, 0.05); lamp.add(lampLight);
}

// gobo: recorte de janela invisível que projeta a luz da janela no hero
const gobo = new THREE.Group(); scene.add(gobo);
{
  const gm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const part = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), gm); m.position.set(x, y, 0); m.castShadow = true; gobo.add(m); };
  const ow = 1.7, oh = 1.25, big = 8;
  part(big, big, 0, oh / 2 + big / 2); part(big, big, 0, -oh / 2 - big / 2);
  part(big, oh, -ow / 2 - big / 2, 0); part(big, oh, ow / 2 + big / 2, 0);
  part(0.07, oh, 0, 0); part(ow, 0.06, 0, 0.18);
  const dir = new THREE.Vector3().subVectors(sun.position, sun.target.position).normalize();
  const c = new THREE.Vector3(0.15, 1.25, -0.55);
  gobo.position.copy(c).addScaledVector(dir, 2.6); gobo.lookAt(c); gobo.rotateZ(0.12);
}
const haloTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,200,140,1)'); gr.addColorStop(.25, 'rgba(255,170,90,.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
halo.scale.setScalar(1.5); halo.position.set(0, 0.45, 0.05); lamp.add(halo);

// guarda-roupa
const wardrobe = new THREE.Group(); wardrobe.position.set(1.98, 0, -1.74); room.add(wardrobe);
{
  const body = mesh(RB(1.2, 2.16, 0.6, 0.012), mat.walnut); body.position.y = 1.14; wardrobe.add(body);
  const plinth = mesh(RB(1.14, 0.06, 0.54, 0.006), mat.baseUph); plinth.position.y = 0.03; wardrobe.add(plinth);
  for (const s of [-1, 1]) {
    const d = mesh(RB(0.584, 2.06, 0.025, 0.008), mat.lacquer); d.position.set(s * 0.296, 1.14, 0.31); wardrobe.add(d);
    const h = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.6, 12), mat.brass); h.position.set(s * 0.04, 1.15, 0.345); wardrobe.add(h);
    for (const yy of [0.85, 1.45]) { const st = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), mat.brass); st.rotation.x = Math.PI / 2; st.position.set(s * 0.04, yy, 0.33); wardrobe.add(st); }
  }
  wardrobe.add(blob(1.6, 1.0, 0.6));
}

/* ------------------------------------------------------------------ */
/* Animação: "chegadas" controladas por um proxy p (0..1)              */
/* ------------------------------------------------------------------ */
function arrive(obj, o = {}) {
  const home = obj.position.clone(), hr = obj.rotation.clone();
  const px = { p: 0 };
  px.apply = () => {
    const q = 1 - px.p;
    obj.position.set(home.x + (o.dx || 0) * q, home.y + (o.dy || 0) * q, home.z + (o.dz || 0) * q);
    obj.rotation.set(hr.x + (o.rx || 0) * q, hr.y + (o.ry || 0) * q, hr.z + (o.rz || 0) * q);
    const s = o.s != null ? o.s + (1 - o.s) * px.p : 1; obj.scale.setScalar(s);
    obj.visible = px.p > 0.0005;
  };
  px.apply(); return px;
}
function grow(obj) { const px = { p: 0 }; px.apply = () => { obj.scale.set(1, Math.max(px.p, 1e-4), 1); obj.visible = px.p > 0.0005; }; px.apply(); return px; }
const rugPx = { p: 0, apply() {
  const p = this.p; rugPivot.scale.set(Math.max(p, 1e-4), 1, 1); rugPivot.visible = p > 0.0005;
  const r = 0.11 * Math.sqrt(1 - p) + 0.012; rugRoll.scale.set(r, 1, r);
  rugRoll.position.set(bedX - rugW / 2 + rugW * p, r + 0.004, bedZ + 0.55); rugRoll.visible = p > 0.0005 && p < 0.995;
} }; rugPx.apply();

// estado do colchão / câmera
const S = { beam: 0, mrz: -0.09, gobo: 1, explode: 0, spin: 1, mx: 0.15, my: 1.2, mz: -0.55, mry: 0.55, mrx: 0, lampOn: 0 };
const cam = { tx: 0.15, ty: 1.22, tz: -0.55, r: 4.7, th: 0.62, ph: 0.36, shift: 0.15 };
if (MOBILE) { cam.shift = 0; cam.ty = 1.0; cam.r = 5.9; }

/* ------------------------------------------------------------------ */
/* Textos, palavra gigante, contador                                   */
/* ------------------------------------------------------------------ */
const STEPS = [
  { word: 'Descanso', title: 'Tudo começa por dentro.', text: 'Molas ensacadas, espuma de alta resiliência e camadas de conforto. É o que você não vê que decide como você acorda.' },
  { word: 'Estrutura', title: 'Uma base que segura o dia.', text: 'Base firme e cabeceira estofada. O colchão encaixa e a cama ganha presença no quarto.' },
  { word: 'Abrigo', title: 'O quarto ganha paredes.', text: 'Janela, luz da manhã e espaço para respirar. Tudo em volta de onde você dorme.' },
  { word: 'Aconchego', title: 'Agora ele é seu.', text: 'Edredom, travesseiros, manta, tapete e um banco nos pés da cama. Os detalhes que fazem o quarto parecer casa.' },
  { word: 'Luz', title: 'O fim do dia tem outra cor.', text: 'Criados-mudos, livros na cabeceira e a luminária acesa. A luz baixa avisa que é hora de desacelerar.' },
  { word: 'Casa', title: 'O quarto inteiro, numa loja perto de você.', text: 'Do colchão ao guarda-roupa, você escolhe tudo em Cerqueira César ou Avaré, e logo em Itaí.', cta: true },
];
const PALETTES = [
  { bg: '#1E1410', ink: '#EFE6DA', word: '#2C1E17', soft: 'rgba(239,230,218,.62)' }, // hero / 01
  { bg: '#3A2318', ink: '#EFE6DA', word: '#46291c', soft: 'rgba(239,230,218,.66)' }, // 02
  { bg: '#EFE6DA', ink: '#3A2318', word: '#e3d4c1', soft: 'rgba(58,35,24,.72)' },   // 03
  { bg: '#C85A0C', ink: '#2A170E', word: '#bb530a', soft: 'rgba(42,23,14,.8)' },    // 04 (texto marrom sobre laranja)
  { bg: '#1E1410', ink: '#EFE6DA', word: '#2a1b14', soft: 'rgba(239,230,218,.62)' }, // 05
  { bg: '#FAF6F0', ink: '#3A2318', word: '#efe5d8', soft: 'rgba(58,35,24,.7)' },    // 06
];
const root = document.documentElement;
const vars = (p) => ({ '--bg': p.bg, '--ink': p.ink, '--word': p.word, '--soft': p.soft });

const bigword = document.getElementById('bigword');
const labelsEl = document.getElementById('labels');
const stepCopy = document.getElementById('stepCopy'), stepTitle = document.getElementById('stepTitle'), stepText = document.getElementById('stepText'), stepCta = document.getElementById('stepCta');
const cNum = document.getElementById('cNum'), cName = document.getElementById('cName'), cBar = document.getElementById('cBar');
const counter = document.getElementById('counter'), heroCopy = document.getElementById('heroCopy');

function setWord(word, animate = true) {
  const make = () => { bigword.innerHTML = [...word].map((c) => `<span class="ch">${c}</span>`).join(''); return bigword.querySelectorAll('.ch'); };
  if (!animate || RM) { make(); return; }
  gsap.killTweensOf('.bigword-inner .ch');
  const old = bigword.querySelectorAll('.ch');
  const tl = gsap.timeline();
  if (old.length) tl.to(old, { yPercent: -110, opacity: 0, duration: 0.35, ease: 'power3.in', stagger: 0.02 });
  tl.add(() => { const n = make(); gsap.fromTo(n, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: 0.035 }); });
}
let curStep = -2, stepTl = null;
function setStep(i) {
  if (i === curStep) return; const prev = curStep; curStep = i;
  if (stepTl) stepTl.kill(); gsap.killTweensOf([stepCopy, counter]);
  if (i < 0) {
    stepTl = gsap.timeline().to(stepCopy, { autoAlpha: 0, y: 20, duration: 0.25 }).to(counter, { opacity: 0, duration: 0.25 }, 0);
    if (prev !== -2) setWord('Descanso'); return;
  }
  const s = STEPS[i];
  setWord(s.word, prev !== -2);
  cNum.textContent = String(i + 1).padStart(2, '0'); cName.textContent = s.word;
  stepTl = gsap.timeline();
  stepTl.to(counter, { opacity: 1, duration: 0.4 }, 0);
  stepTl.to(stepCopy, { autoAlpha: 0, y: -14, duration: 0.22, ease: 'power2.in' }, 0)
    .add(() => { stepTitle.textContent = s.title; stepText.textContent = s.text; stepCta.classList.toggle('on', !!s.cta); }, 0.22)
    .fromTo(stepCopy, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'expo.out' }, 0.22);
}
setWord('Descanso', false);

// rótulos das camadas
const lblEls = layers.map((l) => { const d = document.createElement('div'); d.className = 'lbl'; d.innerHTML = `<i></i><b>${l.userData.name}</b><span>${l.userData.sub}</span>`; labelsEl.appendChild(d); return d; }).reverse();
const layersTopDown = [...layers].reverse();

/* ------------------------------------------------------------------ */
/* Linha do tempo principal (scrub)                                    */
/* ------------------------------------------------------------------ */
const B = [0.7, 2.3, 3.9, 5.4, 7.0, 8.6, 10.4];   // início de cada etapa (+fim)
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.set({}, {}, B[6]);
const C = (hex) => { const c = new THREE.Color(hex); return { r: c.r, g: c.g, b: c.b }; };
const LT = { hemi: 0.1, sun: 7.5, key: 0.18, rim: 3.0, env: 0.16, exp: 0.82 };

// hero → 01
tl.to(heroCopy, { autoAlpha: 0, y: -40, duration: 0.45, ease: 'power2.in' }, 0.15);
tl.to(S, { spin: 0, duration: 0.6 }, 0.1);
// 01 explode
tl.fromTo('.bigword', { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, B[0] - 0.2);
tl.to(LT, { hemi: 0.3, key: 0.5, sun: 5.2, duration: 0.6 }, B[0]);
tl.to(S, { mry: 0.75, mrx: 0, mrz: 0, my: 1.05, duration: 0.9 }, B[0]);
tl.to('#glow', { opacity: 0, duration: 0.6 }, B[1]);
tl.to(S, { explode: 1, duration: 0.9, ease: 'power3.inOut' }, B[0] + 0.05);
tl.to(cam, { r: 7.6, th: 0.9, ph: 0.3, ty: 1.45, tx: 0.35, shift: MOBILE ? -0.13 : 0.1, duration: 1.0 }, B[0]);
// 02 estrutura
tl.to(S, { explode: 0, duration: 0.5, ease: 'power3.inOut' }, B[1]);
tl.to(S, { gobo: 0, duration: 0.01 }, B[1] + 0.3);
tl.to(LT, { hemi: 0.5, key: 1.0, sun: 3.6, rim: 1.6, env: 0.45, exp: 1.0, duration: 0.6 }, B[1] + 0.2);
const floorPx = arrive(floor, { dy: -1.2, s: 0.82 }); tl.to(floorPx, { p: 1, duration: 0.55, ease: 'power3.out', onUpdate: floorPx.apply }, B[1] + 0.25);
const bedPx = arrive(bed, { dy: 3.4, ry: 0.25 }); tl.to(bedPx, { p: 1, duration: 0.6, ease: 'back.out(1.15)', onUpdate: bedPx.apply }, B[1] + 0.45);
tl.to(S, { mx: MATT_HOME.x, my: MATT_HOME.y, mz: MATT_HOME.z, mry: 0, mrx: 0, duration: 0.75, ease: 'power3.inOut' }, B[1] + 0.6);
tl.to(cam, { r: 10.2, th: 0.78, ph: 0.4, tx: -0.2, ty: 0.75, tz: -0.75, shift: MOBILE ? 0 : 0.14, duration: 1.1 }, B[1] + 0.15);
// 03 abrigo
const bwPx = grow(backWall); tl.to(bwPx, { p: 1, duration: 0.55, ease: 'power3.out', onUpdate: bwPx.apply }, B[2] + 0.05);
const lwPx = grow(leftWall); tl.to(lwPx, { p: 1, duration: 0.55, ease: 'power3.out', onUpdate: lwPx.apply }, B[2] + 0.25);
const winPx = arrive(win, { dx: -0.6, s: 0.9 }); tl.to(winPx, { p: 1, duration: 0.4, ease: 'power3.out', onUpdate: winPx.apply }, B[2] + 0.6);
tl.to(cam, { r: 11.6, th: 0.72, ph: 0.42, tx: -0.05, ty: 0.95, tz: -0.6, duration: 1.0 }, B[2]);
tl.to(LT, { sun: 5.0, hemi: 0.38, key: 0.7, duration: 0.6 }, B[2] + 0.6);
tl.to(S, { beam: 1, duration: 0.6 }, B[2] + 0.7);
// 04 aconchego
tl.to(rugPx, { p: 1, duration: 0.6, ease: 'power2.inOut', onUpdate: () => rugPx.apply() }, B[3] + 0.05);
const duvPx = arrive(duvet, { dy: 1.6, rx: -0.12, s: 1.04 }); tl.to(duvPx, { p: 1, duration: 0.5, ease: 'power3.out', onUpdate: duvPx.apply }, B[3] + 0.3);
pillows.forEach((p, i) => { const px = arrive(p, { dy: 1.4 + i * 0.2, rz: (i - 1) * 0.5, rx: 0.4 }); tl.to(px, { p: 1, duration: 0.45, ease: 'back.out(1.3)', onUpdate: px.apply }, B[3] + 0.5 + i * 0.1); });
const thPx = arrive(throwB, { dy: 1.2, dx: -0.5, rz: 0.15 }); tl.to(thPx, { p: 1, duration: 0.45, ease: 'power3.out', onUpdate: thPx.apply }, B[3] + 0.75);
const artPx = arrive(art, { dy: 0.9 }); tl.to(artPx, { p: 1, duration: 0.45, ease: 'back.out(1.4)', onUpdate: artPx.apply }, B[3] + 0.85);
const bnPx = arrive(bench, { dz: 1.6 }); tl.to(bnPx, { p: 1, duration: 0.5, ease: 'power3.out', onUpdate: bnPx.apply }, B[3] + 0.95);
tl.to(cam, { r: 10.6, th: 0.62, ph: 0.36, tx: -0.25, ty: 0.85, tz: -0.4, duration: 1.4 }, B[3]);
// 05 luz
const nlPx = arrive(nsL, { dx: -1.4 }); tl.to(nlPx, { p: 1, duration: 0.45, ease: 'power3.out', onUpdate: nlPx.apply }, B[4] + 0.05);
const nrPx = arrive(nsR, { dx: 1.4 }); tl.to(nrPx, { p: 1, duration: 0.45, ease: 'power3.out', onUpdate: nrPx.apply }, B[4] + 0.12);
const dcPx = arrive(deco, { dy: 0.8 }); tl.to(dcPx, { p: 1, duration: 0.4, ease: 'back.out(1.5)', onUpdate: dcPx.apply }, B[4] + 0.45);
const lpPx = arrive(lamp, { dy: 1.0 }); tl.to(lpPx, { p: 1, duration: 0.4, ease: 'back.out(1.5)', onUpdate: lpPx.apply }, B[4] + 0.5);
tl.to(LT, { sun: 0.35, hemi: 0.12, key: 0.12, rim: 0.4, env: 0.12, exp: 1.15, duration: 0.6 }, B[4] + 0.55);
tl.to(sun.color, { ...C('#7d93c9'), duration: 0.6 }, B[4] + 0.55);
tl.to(mat.glass.emissive, { ...C('#121726'), duration: 0.6 }, B[4] + 0.55);
tl.to(S, { beam: 0, duration: 0.5 }, B[4] + 0.55);
tl.to(S, { lampOn: 1, duration: 0.25, ease: 'power1.in' }, B[4] + 0.9);
tl.to(cam, { r: 9.4, th: 0.5, ph: 0.3, tx: 0.15, ty: 0.85, tz: -1.0, shift: MOBILE ? 0.08 : 0.14, duration: 1.4 }, B[4]);
// 06 casa
const wdPx = arrive(wardrobe, { dx: 1.6, dy: 0 }); tl.to(wdPx, { p: 1, duration: 0.55, ease: 'power3.out', onUpdate: wdPx.apply }, B[5] + 0.15);
tl.to(LT, { sun: 3.2, hemi: 0.45, key: 0.8, rim: 1.4, env: 0.42, exp: 1.05, duration: 0.7 }, B[5] + 0.1);
tl.to(sun.color, { ...C('#ffb36e'), duration: 0.7 }, B[5] + 0.1);
tl.to(mat.glass.emissive, { ...C('#f3c89a'), duration: 0.7 }, B[5] + 0.1);
tl.to(S, { beam: 0.8, duration: 0.7 }, B[5] + 0.2);
tl.to(S, { lampOn: 0.75, duration: 0.5 }, B[5] + 0.1);
tl.to(cam, { r: 12.2, th: 0.18, ph: 0.34, tx: 0.2, ty: 0.95, tz: -0.4, shift: MOBILE ? 0 : 0.14, duration: 1.6, ease: 'sine.inOut' }, B[5]);

// paletas (variáveis CSS)
// derivadas da posição atual a cada quadro (idempotente: saltos de rolagem não deixam estado misturado)
const parseC = (c) => { if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; } const m = c.match(/[0-9.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
const KEYS = ['bg', 'ink', 'word', 'soft'];
const P = (p) => KEYS.map((k) => parseC(p[k]));
const STAGE_P = PALETTES.map(P);
const SEC_P = [['.ftr', P({ bg: '#1E1410', ink: '#EFE6DA', word: '#1E1410', soft: 'rgba(239,230,218,.62)' })], ['.stores', P({ bg: '#EFE6DA', ink: '#3A2318', word: '#EFE6DA', soft: 'rgba(58,35,24,.7)' })], ['.feat', P({ bg: '#2A1A12', ink: '#EFE6DA', word: '#2A1A12', soft: 'rgba(239,230,218,.62)' })], ['.frete', P({ bg: '#C85A0C', ink: '#2A170E', word: '#C85A0C', soft: 'rgba(42,23,14,.8)' })]].map(([s, p]) => [document.querySelector(s), p]);
const lerpP = (a, b, k) => a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k));
function targetPalette() {
  for (const [el, p] of SEC_P) if (el.getBoundingClientRect().top <= 60) return p;
  const time = tl.time(); let cur = STAGE_P[0];
  for (let i = 1; i < 6; i++) cur = lerpP(cur, STAGE_P[i], Math.min(1, Math.max(0, (time - (B[i] - 0.05)) / 0.5)));
  return cur;
}
let shownP = null, lastCss = '';
function syncPalette() {
  const t = targetPalette();
  shownP = shownP ? lerpP(shownP, t, 0.22) : t;
  const css = shownP.map((c) => `rgba(${c[0].toFixed(0)},${c[1].toFixed(0)},${c[2].toFixed(0)},${c[3].toFixed(3)})`);
  const key = css.join('|'); if (key === lastCss) return; lastCss = key;
  KEYS.forEach((k, i) => root.style.setProperty(`--${k}`, css[i]));
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */
let vw = 0, vh = 0;
function resize() {
  const r = canvas.getBoundingClientRect(); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
  renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix();
}
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

const v3 = new THREE.Vector3(), clock = new THREE.Clock();
let spinAngle = 0.0;
const intro = { y: 0, ry: 0 };
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;

  // colchão
  if (S.spin > 0.999 && !RM) spinAngle += dt * 0.22;
  const wrapped = Math.atan2(Math.sin(spinAngle), Math.cos(spinAngle));
  mattress.position.set(S.mx, S.my + (intro.y + Math.sin(t * 1.1) * 0.035) * S.spin, S.mz);
  mattress.rotation.set(S.mrx + Math.sin(t * .7) * 0.03 * S.spin, S.mry + (wrapped + intro.ry) * S.spin, S.mrz + Math.sin(t * .9) * 0.02 * S.spin);
  const ex = S.explode, gap = MOBILE ? 0.3 : 0.27;
  layers.forEach((l, i) => { l.position.y = l.userData.base + ex * i * gap * (1 + i * 0.08); l.rotation.y = ex * (i - 2) * 0.035; });
  const bo = Math.max(0, 1 - ex * 4);
  band.visible = bo > 0.01; mat.band.opacity = bo; mat.piping.opacity = bo;
  mat.band.depthWrite = mat.piping.depthWrite = bo > 0.99;

  // luzes
  hemi.intensity = LT.hemi; sun.intensity = LT.sun; key.intensity = LT.key; rim.intensity = LT.rim; renderer.toneMappingExposure = LT.exp;
  mats.forEach((m) => { m.envMapIntensity = LT.env; });
  const flick = 1 + Math.sin(t * 13) * 0.01;
  gobo.visible = S.gobo > 0.5; beam.visible = S.beam > 0.01; beam.material.opacity = S.beam; halo.material.opacity = S.lampOn * 0.6 * flick;
  lampLight.intensity = S.lampOn * 2.6 * flick; mat.shade.emissiveIntensity = S.lampOn * 1.4; mat.bulb.emissiveIntensity = S.lampOn * 6;

  // câmera
  const narrow = vw / vh < 1 ? Math.min(2.1, (1.15 / (vw / vh)) ** 0.8) : 1;
  const roomK = vw / vh < 1 ? 1 + 0.24 * Math.min(1, Math.max(0, (tl.time() - B[1]) / 1.2)) : 1;
  const th = cam.th + mouse.sx * 0.05, ph = cam.ph - mouse.sy * 0.025, r = cam.r * narrow * roomK;
  camera.position.set(cam.tx + r * Math.cos(ph) * Math.sin(th), cam.ty + r * Math.sin(ph), cam.tz + r * Math.cos(ph) * Math.cos(th));
  camera.lookAt(cam.tx, cam.ty, cam.tz);
  if (cam.shift) camera.setViewOffset(vw, vh, -cam.shift * vw, 0, vw, vh); else camera.clearViewOffset();

  renderer.render(scene, camera);

  // rótulos
  if (ex > 0.02) {
    labelsEl.style.visibility = 'visible';
    layersTopDown.forEach((l, i) => {
      v3.set(W / 2 + 0.02, 0, L / 2).applyMatrix4(l.matrixWorld).project(camera);
      const x = (v3.x * 0.5 + 0.5) * vw, y = (-v3.y * 0.5 + 0.5) * vh;
      lblEls[i].style.transform = `translate(${x + 8}px, ${y - 8}px)`;
      lblEls[i].style.opacity = Math.min(1, Math.max(0, (ex - 0.55 - i * 0.05) * 3));
    });
  } else labelsEl.style.visibility = 'hidden';
}

let active = true;
resize(); addEventListener('resize', () => { resize(); ScrollTrigger.refresh(); });

if (RM) {
  tl.progress(1);
  setStep(5);
  gsap.set(heroCopy, { autoAlpha: 0 });
  frame(); setTimeout(frame, 300);
  addEventListener('resize', () => frame());
} else {
  tl.eventCallback('onUpdate', () => {
    const time = tl.time();
    let s = -1; for (let i = 0; i < 6; i++) if (time >= B[i]) s = i;
    setStep(s);
    cBar.style.transform = `scaleX(${s < 0 ? 0 : Math.min(1, (time - B[0]) / (B[6] - B[0]))})`;
  });
  tl.time(0);
  ScrollTrigger.create({
    trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: 0.6, animation: tl,
  });
  new IntersectionObserver(([e]) => { active = e.isIntersecting; }).observe(document.querySelector('.stage'));
  gsap.ticker.add(() => { if (active) frame(); });
  // entrada do hero
  gsap.from('.hero-title .ln > span', { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: 0.09, delay: 0.15 });
  gsap.from(['.hero-kicker', '.hero-sub', '.scroll-cue'], { opacity: 0, y: 16, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.6 });
  if (scrollY < 5) gsap.from(intro, { y: 1.2, ry: -1.2, duration: 2.2, ease: 'expo.out' });
}

/* ------------------------------------------------------------------ */
/* Header vidro + cores por seção                                      */
/* ------------------------------------------------------------------ */
const hdr = document.getElementById('hdr');
const onScroll = () => hdr.classList.toggle('is-glass', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
gsap.ticker.add(syncPalette); syncPalette();
/* ------------------------------------------------------------------ */
/* Frete e montagem grátis: a entrega percorre a cidade e o móvel se   */
/* monta na porta de casa (segundo renderer, mesmo estilo de maquete)  */
/* ------------------------------------------------------------------ */
const frete = (() => {
  const cv = document.getElementById('gl2'); if (!cv) return null;
  const r2 = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r2.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
  r2.outputColorSpace = THREE.SRGBColorSpace; r2.toneMapping = THREE.ACESFilmicToneMapping; r2.toneMappingExposure = 1.0;
  r2.shadowMap.enabled = true; r2.shadowMap.type = THREE.PCFSoftShadowMap; r2.setClearColor(0, 0);
  const sc = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r2); sc.environment = pm.fromScene(new RoomEnvironment(r2), 0.04).texture;
  const cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  sc.add(new THREE.HemisphereLight(0xfff0dc, 0x5a3016, 0.7));
  const sn = new THREE.DirectionalLight(0xffd6a8, 3.2); sn.position.set(-5, 8, 5); sn.target.position.set(0.5, 0, 0);
  sn.castShadow = true; sn.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
  Object.assign(sn.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 }); sn.shadow.bias = -0.0004; sn.shadow.normalBias = 0.02;
  sc.add(sn, sn.target);
  const fill = new THREE.DirectionalLight(0xffe7d0, 0.6); fill.position.set(6, 4, 6); sc.add(fill);

  const m2 = {
    ground: M('s', { color: '#efe6da', map: plasterTex, roughness: 0.95 }),
    base: M('s', { color: '#3a2318', roughness: 0.85 }),
    route: M('s', { color: '#e8741a', roughness: 0.5, emissive: new THREE.Color('#e8741a'), emissiveIntensity: 0.25 }),
    guide: M('s', { color: '#d8c8b3', roughness: 0.9 }),
    facade: M('s', { color: '#e8741a', roughness: 0.75 }),
    band: M('s', { color: '#3a2318', roughness: 0.7 }),
    glassD: M('s', { color: '#2b1d16', roughness: 0.2, metalness: 0.1 }),
    house: M('s', { color: '#faf6f0', roughness: 0.9 }),
    roof: M('s', { color: '#5a3422', roughness: 0.8 }),
    warm: M('s', { color: '#000', emissive: new THREE.Color('#ffc78a'), emissiveIntensity: 0.9 }),
    leaf: M('s', { color: '#7b7142', roughness: 0.9, flatShading: true }),
    truck: M('p', { color: '#faf6f0', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    tire: M('s', { color: '#241812', roughness: 0.8 }),
    kraft: M('s', { color: '#c79a68', roughness: 0.85, bumpMap: fineBump, bumpScale: 1 }),
    tape: M('s', { color: '#e3c49a', roughness: 0.5 }),
  };
  const signTex = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#3a2318'; g.fillRect(0, 0, w, h); g.fillStyle = '#faf6f0'; g.font = '700 74px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CASA MÓVEIS', w / 2, h / 2 + 4); });
  const signMat = M('s', { map: signTex, roughness: 0.7 });
  const truckTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#faf6f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8741a'; g.fillRect(0, h * .62, w, h * .14); g.fillStyle = '#3a2318'; g.font = '700 46px Inter, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('CASA MÓVEIS', 34, h * .36); });
  const truckSide = M('p', { map: truckTex, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  document.fonts && document.fonts.ready.then(() => {
    const redraw = (t, fn) => { const c = t.image, g = c.getContext('2d'); fn(g, c.width, c.height); t.needsUpdate = true; };
    redraw(signTex, (g, w, h) => { g.fillStyle = '#3a2318'; g.fillRect(0, 0, w, h); g.fillStyle = '#faf6f0'; g.font = '700 74px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CASA MÓVEIS', w / 2, h / 2 + 4); });
    redraw(truckTex, (g, w, h) => { g.fillStyle = '#faf6f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8741a'; g.fillRect(0, h * .62, w, h * .14); g.fillStyle = '#3a2318'; g.font = '700 46px Inter, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('CASA MÓVEIS', 34, h * .36); });
  });

  // terreno (maquete)
  const GW = 10, GD = 5.6;
  const slab = mesh(RB(GW, 0.34, GD, 0.03), m2.base); slab.position.y = -0.19; sc.add(slab);
  const top = mesh(RB(GW - 0.06, 0.04, GD - 0.06, 0.015), m2.ground); top.position.y = -0.02; sc.add(top);

  // loja (fachada laranja com faixa marrom, como a loja real)
  const store = new THREE.Group(); store.position.set(-3.7, 0, -0.9); sc.add(store);
  {
    const body = mesh(RB(1.9, 1.3, 1.2, 0.015), m2.facade); body.position.y = 0.65; store.add(body);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.25), signMat); band.position.set(0, 0.68, 0.622); store.add(band);
    const sideBand = mesh(RB(1.93, 0.26, 1.22, 0.006), m2.band); sideBand.position.set(0, 0.68, 0); sideBand.scale.set(1, 1, 0.98); store.add(sideBand);
    for (let i = 0; i < 4; i++) { const w = mesh(RB(0.34, 0.16, 0.03, 0.004), m2.glassD); w.position.set(-0.66 + i * 0.44, 1.04, 0.6); store.add(w); }
    const awn = mesh(RB(1.8, 0.04, 0.34, 0.008), m2.band); awn.position.set(0, 0.48, 0.74); awn.rotation.x = 0.28; store.add(awn);
    const vit = mesh(RB(1.6, 0.34, 0.03, 0.004), m2.warm); vit.position.set(0, 0.2, 0.6); store.add(vit);
    store.add(blob(2.6, 1.9, 0.35));
  }
  // casa
  const house = new THREE.Group(); house.position.set(3.4, 0, -0.9); sc.add(house);
  {
    const body = mesh(RB(1.4, 0.95, 1.1, 0.015), m2.house); body.position.y = 0.475; house.add(body);
    const pitch = 0.62, run = 0.8, rise = 0.7 * Math.tan(pitch), len = run / Math.cos(pitch);
    for (const s of [-1, 1]) { const rf = mesh(RB(len, 0.05, 1.26, 0.012), m2.roof); rf.rotation.z = -s * pitch; rf.position.set(s * (run / 2 - 0.02), 0.95 + (run / 2) * Math.tan(pitch) + 0.01, 0); house.add(rf); }
    const tri = new THREE.Shape(); tri.moveTo(-0.7, 0); tri.lineTo(0.7, 0); tri.lineTo(0, rise); tri.closePath();
    const gable = mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.1, bevelEnabled: false }), m2.house); gable.position.set(0, 0.95, -0.55); house.add(gable);
    const ch = mesh(RB(0.16, 0.36, 0.16, 0.01), m2.roof); ch.position.set(0.36, 1.32, -0.25); house.add(ch);
    const door = mesh(RB(0.26, 0.48, 0.03, 0.006), oakDoor()); door.position.set(0.28, 0.24, 0.56); house.add(door);
    for (const x of [-0.34]) { const w = mesh(RB(0.36, 0.3, 0.03, 0.005), m2.warm); w.position.set(x, 0.55, 0.56); house.add(w); }
    house.add(blob(2.2, 1.8, 0.35));
  }
  function oakDoor() { return mat.oak; }
  // árvores
  const tree = (x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); const t = mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.4, 8), mat.walnut); t.position.y = 0.2; g.add(t); const f = mesh(new THREE.IcosahedronGeometry(0.32, 1), m2.leaf); f.position.y = 0.6; f.scale.y = 1.15; g.add(f); g.add(blob(0.9, 0.9, 0.3)); sc.add(g); };
  tree(-2.2, -1.9, 1.1); tree(-0.9, 2.1, 0.85); tree(1.3, -1.8, 1.2); tree(4.55, -1.9, 0.9); tree(-4.4, 1.8, 0.8); tree(4.4, 1.9, 0.75);

  // rota
  const curve = new THREE.CatmullRomCurve3([[-3.7, 0.02, 0.05], [-3.2, 0.02, 1.25], [-1.7, 0.02, 1.35], [-0.6, 0.02, 0.1], [0.7, 0.02, -0.7], [1.8, 0.02, 0.5], [2.5, 0.02, 1.5], [3.35, 0.02, 1.4], [3.65, 0.02, 0.95], [3.65, 0.02, 0.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.3);
  const guide = mesh(new THREE.TubeGeometry(curve, 400, 0.012, 6, false), m2.guide, { cast: false }); guide.position.y = -0.008; sc.add(guide);
  const routeGeo = new THREE.TubeGeometry(curve, 400, 0.022, 8, false);
  const route = mesh(routeGeo, m2.route, { cast: false }); sc.add(route);
  const routeCount = routeGeo.index.count;
  const pinGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 32);
  const pinA = mesh(pinGeo, m2.route); pinA.position.copy(curve.getPointAt(0)); sc.add(pinA);
  const pinB = mesh(pinGeo, m2.route); pinB.position.copy(curve.getPointAt(1)); sc.add(pinB);

  // caminhão
  const truck = new THREE.Group(); sc.add(truck);
  const tk = new THREE.Group(); truck.add(tk); // eixo local: frente = +x
  {
    const cargo = mesh(RB(0.82, 0.5, 0.46, 0.03), [truckSide, truckSide, m2.truck, m2.truck, truckSide, truckSide]); cargo.position.set(-0.12, 0.36, 0); tk.add(cargo);
    const cab = mesh(RB(0.3, 0.36, 0.44, 0.05), m2.facade); cab.position.set(0.45, 0.29, 0); tk.add(cab);
    const ws = mesh(RB(0.02, 0.15, 0.38, 0.005), m2.glassD); ws.position.set(0.6, 0.36, 0); tk.add(ws);
    const chassis = mesh(RB(1.05, 0.06, 0.4, 0.01), m2.tire); chassis.position.set(0.04, 0.12, 0); tk.add(chassis);
    const wg = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20);
    for (const [x, z] of [[-0.32, 0.2], [-0.32, -0.2], [0.44, 0.2], [0.44, -0.2]]) { const w = mesh(wg, m2.tire); w.rotation.x = Math.PI / 2; w.position.set(x, 0.075, z); tk.add(w); }
    tk.add(blob(1.4, 0.8, 0.45));
  }
  tk.scale.setScalar(0.85);

  // caixa de papelão
  const SPOT = new THREE.Vector3(2.6, 0, 0.22);
  const boxG = new THREE.Group(); boxG.position.copy(SPOT); sc.add(boxG);
  const BW = 0.62, BH = 0.46, BD = 0.5;
  const flaps = [];
  {
    const b = mesh(RB(BW, BH, BD, 0.012), m2.kraft); b.position.y = BH / 2; boxG.add(b);
    const tp = mesh(RB(0.1, 0.005, BD + 0.004, 0.002), m2.tape); tp.position.y = BH + 0.002; boxG.add(tp);
    for (const [s, axis] of [[1, 'x'], [-1, 'x'], [1, 'z'], [-1, 'z']]) {
      const hinge = new THREE.Group(); const f = mesh(RB(axis === 'x' ? BW / 2 : BW, 0.008, axis === 'x' ? BD : BD / 2, 0.003), m2.kraft);
      if (axis === 'x') { hinge.position.set(s * BW / 2, BH, 0); f.position.x = -s * BW / 4; } else { hinge.position.set(0, BH, s * BD / 2); f.position.z = -s * BD / 4; }
      hinge.add(f); hinge.userData = { s, axis }; boxG.add(hinge); flaps.push(hinge);
    }
    boxG.add(blob(1.0, 0.9, 0.45));
  }
  const boxPx = { p: 0 }; // 0: dentro do caminhão, 1: no chão
  const flapPx = { p: 0 }, boxGone = { p: 0 };

  // móvel montado em peças (criado-mudo em escala de maquete)
  const piece = new THREE.Group(); piece.position.copy(SPOT); piece.position.x += 0.05; piece.rotation.y = -0.35; sc.add(piece);
  const S2 = 1.25, parts = [];
  const add = (geo, m, x, y, z, from) => { const o = mesh(geo, m); o.position.set(x * S2, y * S2, z * S2); o.scale.setScalar(1); piece.add(o); parts.push([o, from]); return o; };
  {
    const lg = new THREE.CylinderGeometry(0.016 * S2, 0.01 * S2, 0.12 * S2, 12);
    [[-.22, -.17], [.22, -.17], [-.22, .17], [.22, .17]].forEach(([x, z], i) => add(lg, mat.walnut, x, 0.06, z, { dy: 0.9 + i * 0.05, dx: x * 3, dz: z * 3, rz: 1.2, rx: 0.8 }));
    add(RB(0.52 * S2, 0.025 * S2, 0.42 * S2, 0.006), mat.walnut, 0, 0.1325, 0, { dy: 1.2, rx: 0.9 });
    add(RB(0.025 * S2, 0.4 * S2, 0.42 * S2, 0.006), mat.walnut, -0.2475, 0.33, 0, { dx: -0.9, dy: 0.8, rz: -0.9 });
    add(RB(0.025 * S2, 0.4 * S2, 0.42 * S2, 0.006), mat.walnut, 0.2475, 0.33, 0, { dx: 0.9, dy: 0.8, rz: 0.9 });
    add(RB(0.47 * S2, 0.4 * S2, 0.015 * S2, 0.004), mat.walnut, 0, 0.33, -0.2025, { dz: -0.9, dy: 0.9, rx: -0.8 });
    add(RB(0.52 * S2, 0.025 * S2, 0.42 * S2, 0.006), mat.walnut, 0, 0.5375, 0, { dy: 1.5, ry: 0.8, rz: 0.3 });
    for (const y of [0.235, 0.425]) {
      const d = add(RB(0.47 * S2, 0.17 * S2, 0.02 * S2, 0.005), mat.oak, 0, y, 0.205, { dz: 0.9, dy: 0.25 });
      add(new THREE.SphereGeometry(0.014 * S2, 16, 12), mat.brass, 0, y, 0.222, { dz: 1.0, dy: 0.6, s: 0.01 });
    }
    // luminária pequena por cima, para o final
    const lampMini = new THREE.Group(); lampMini.position.set(0.1 * S2, 0.55 * S2, -0.02 * S2); piece.add(lampMini);
    const prof = [[0, 0], [0.05, 0], [0.065, 0.02], [0.08, 0.08], [0.07, 0.14], [0.035, 0.2], [0.01, 0.22]].map(([x, y]) => new THREE.Vector2(x * S2, y * S2));
    lampMini.add(mesh(new THREE.LatheGeometry(prof, 32), mat.ceramic));
    const sh = mesh(new THREE.CylinderGeometry(0.085 * S2, 0.12 * S2, 0.15 * S2, 32, 1, true), mat.shade, { cast: false }); sh.position.y = 0.3 * S2; lampMini.add(sh);
    parts.push([lampMini, { dy: 0.6, s: 0.5 }]);
    piece.add(blob(0.95, 0.8, 0.5));
  }
  const partPx = parts.map(([o, f]) => arrive(o, f));

  // estado
  const st = { u: 0, line: 0, cr: 15.5, cth: 0.08, cph: 0.86, ctx: -0.55, cty: 0.0, ctz: 0.1, shift: MOBILE ? 0 : 0.2, sy: 0 };
  function placeTruck() {
    const u = Math.min(0.9999, Math.max(0, st.u));
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    truck.position.set(p.x, 0, p.z); truck.rotation.y = Math.atan2(-t.z, t.x);
    truck.visible = st.u > 0.002 || true;
  }
  function placeBox() {
    const q = boxPx.p;
    // sai de trás do caminhão (ponto fixo no fim da rota) e cai no lugar
    const from = new THREE.Vector3(3.65, 0.34, 1.0);
    boxG.position.set(from.x + (SPOT.x - from.x) * q, from.y * (1 - q) + Math.sin(q * Math.PI) * 0.35, from.z + (SPOT.z - from.z) * q);
    boxG.rotation.y = -0.35 * q; boxG.visible = q > 0.001 && boxGone.p < 0.999;
    const g = boxGone.p; boxG.scale.set(1 - g * 0.15, Math.max(0.001, 1 - g), 1 - g * 0.15);
    flaps.forEach((h) => { const a = flapPx.p * 2.1 * h.userData.s; if (h.userData.axis === 'x') h.rotation.z = a; else h.rotation.x = -a; });
  }

  const ftl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  ftl.set({}, {}, 10);
  ftl.to(st, { u: 1, duration: 4.6, ease: 'power1.inOut' }, 0.4);
  ftl.to(st, { cr: 14.6, cth: 0.2, duration: 4.6, ease: 'sine.inOut' }, 0.4);
  ftl.to(st, { cr: 7.4, cth: 0.4, cph: 0.44, ctx: 2.95, cty: 0.45, ctz: -0.25, shift: MOBILE ? 0 : 0.2, duration: 1.4, ease: 'power2.inOut' }, 4.7);
  ftl.to(boxPx, { p: 1, duration: 0.7, ease: 'power2.out' }, 5.3);
  ftl.to(flapPx, { p: 1, duration: 0.6, ease: 'back.out(1.6)' }, 6.1);
  ftl.to(boxGone, { p: 1, duration: 0.5, ease: 'power2.in' }, 6.8);
  // ordem: pés(0-3), base, laterais, fundo, tampo, gaveta+puxador ×2 e, por último, a luminária sobre o tampo já montado
  const lampIdx = partPx.length - 1;
  partPx.forEach((px, i) => ftl.to(px, { p: 1, duration: 0.55, ease: i === lampIdx ? 'power3.out' : 'back.out(1.25)', onUpdate: px.apply }, i === lampIdx ? 9.35 : 6.75 + i * 0.2));
  ftl.to(st, { cth: 0.62, cr: 6.9, duration: 3, ease: 'sine.inOut' }, 7.0);

  const fs = [document.getElementById('fs0'), document.getElementById('fs1')];
  const fsBars = fs.map((el) => el.querySelector('.fs-bar span'));
  function syncCopy() {
    const t = ftl.time();
    const a = Math.min(1, t / 5.2), b = Math.min(1, Math.max(0, (t - 5.6) / 3.9));
    fs[0].classList.toggle('on', t < 5.6); fs[1].classList.toggle('on', t >= 5.6);
    fsBars[0].style.transform = `scaleX(${a})`; fsBars[1].style.transform = `scaleX(${b})`;
  }

  let w2 = 1, h2 = 1;
  function size() { const r = cv.getBoundingClientRect(); w2 = Math.max(1, r.width); h2 = Math.max(1, r.height); r2.setSize(w2, h2, false); cam2.aspect = w2 / h2; cam2.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);
  function render() {
    routeGeo.setDrawRange(0, Math.floor((routeCount * Math.min(1, st.u + 0.004)) / 3) * 3);
    route.visible = st.u > 0.003;
    placeTruck(); placeBox();
    const narrow = w2 / h2 < 1 ? Math.min(2.3, (1.2 / (w2 / h2)) ** 0.85) : 1;
    const th = st.cth + mouse.sx * 0.04, ph = st.cph - mouse.sy * 0.02, r = st.cr * narrow;
    cam2.position.set(st.ctx + r * Math.cos(ph) * Math.sin(th), st.cty + r * Math.sin(ph), st.ctz + r * Math.cos(ph) * Math.cos(th));
    cam2.lookAt(st.ctx, st.cty, st.ctz);
    if (MOBILE) cam2.setViewOffset(w2, h2, 0, h2 * 0.17, w2, h2); else cam2.clearViewOffset(); // no desktop o canvas já começa depois da coluna de texto
    mats.forEach((m) => { m.envMapIntensity = 0.45; });
    r2.render(sc, cam2);
  }
  return { ftl, render, syncCopy, size };
})();

if (frete) {
  let on = false;
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(document.getElementById('frete'));
  if (RM) {
    frete.ftl.progress(1); frete.ftl.getChildren().forEach((c) => c.vars && c.vars.onUpdate && c.vars.onUpdate());
    frete.syncCopy(); setTimeout(frete.render, 50); setTimeout(frete.render, 600); addEventListener('resize', () => frete.render());
  } else {
    frete.ftl.eventCallback('onUpdate', frete.syncCopy); frete.syncCopy();
    ScrollTrigger.create({ trigger: '#frete', start: 'top top', end: 'bottom bottom', scrub: 0.6, animation: frete.ftl });
    gsap.ticker.add(() => { if (on) frete.render(); });
  }
}

/* ------------------------------------------------------------------ */
/* Destaques: galeria horizontal                                       */
/* ------------------------------------------------------------------ */
const feat = document.querySelector('.feat'), track = document.getElementById('featTrack'), featBar = document.getElementById('featBar');
if (!RM) {
  const setH = () => { feat.style.height = `${track.scrollWidth - innerWidth + innerHeight * 1.15}px`; };
  setH(); ScrollTrigger.addEventListener('refreshInit', setH);
  gsap.to(track, {
    x: () => -(track.scrollWidth - innerWidth), ease: 'none',
    scrollTrigger: { trigger: feat, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true, onUpdate: (st) => { featBar.style.transform = `scaleX(${st.progress})`; } },
  });
  // tilt 3D
  document.querySelectorAll('[data-tilt]').forEach((card) => {
    const img = card.querySelector('img');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 10}deg) translateZ(10px)`;
      if (img) img.style.transform = `scale(1.08) translate(${-x * 14}px, ${-y * 14}px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; if (img) img.style.transform = ''; });
  });
  // footer: a marca sobe (um único momento orquestrado)
}

/* ------------------------------------------------------------------ */
/* Botão magnético                                                     */
/* ------------------------------------------------------------------ */
document.querySelectorAll('[data-magnetic]').forEach((b) => {
  if (RM || matchMedia('(hover: none)').matches) return;
  const label = b.querySelector('.btn-mag-label');
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    b.style.setProperty('--mx', `${x}px`); b.style.setProperty('--my', `${y}px`);
    gsap.to(b, { x: (x - r.width / 2) * 0.25, y: (y - r.height / 2) * 0.35, duration: 0.5, ease: 'power3.out' });
    gsap.to(label, { x: (x - r.width / 2) * 0.08, duration: 0.5, ease: 'power3.out' });
  });
  b.addEventListener('pointerenter', (e) => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`); });
  b.addEventListener('pointerleave', () => { gsap.to([b, label], { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }); });
});

window.__lenis = lenis; window.__ready = true;
