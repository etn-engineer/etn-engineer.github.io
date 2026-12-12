// The sky, the eagle and the five scenes of the Etana story, driven by scroll.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { buildEagle } from './eagle-model.js?v=mxkhkx0g';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../vendor/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { Lensflare, LensflareElement } from '../vendor/jsm/objects/Lensflare.js';

// a soft round dot, for stars, dust and the halo
function softTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const DOT = () => softTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);

// vignette and a little film grain
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.03 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; varying vec2 vUv;
    void main(){
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.85);
      vec2 ca = (vUv - 0.5) * 0.0035 * length(d) * 2.0;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + ca).r;
      c.b = texture2D(tDiffuse, vUv - ca).b;
      // split tone: lapis in the shadows, warm gold in the highlights
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, c.rgb * vec3(0.82, 0.9, 1.25), (1.0 - smoothstep(0.0, 0.35, l)) * 0.35);
      c.rgb = mix(c.rgb, c.rgb * vec3(1.12, 1.03, 0.86), smoothstep(0.45, 1.0, l) * 0.35);
      float v = smoothstep(0.82, 0.18, length(d));
      c.rgb *= mix(0.5, 1.0, v);
      float n = fract(sin(dot(vUv * 913.0 + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * uGrain;
      gl_FragColor = c;
    }`,
};

const C = {
  night: 0x14173d, night2: 0x1b1f4e, lapis: 0x2a3ba8, lapis2: 0x3a4cc4, lapis3: 0x5468e0,
  gold: 0xe8b04a, clay: 0xf6f1e6, clayDark: 0xcbbd9c, slate: 0x5b5f80, mist: 0xc9cce8, white: 0xeef0fa,
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.78, metalness: 0, ...extra });

function keyframes(frames, p) {
  // frames: [[p, {k: v}], ...] sorted; returns interpolated object with smoothstep easing
  if (p <= frames[0][0]) return { ...frames[0][1] };
  for (let i = 0; i < frames.length - 1; i++) {
    const [p0, a] = frames[i], [p1, b] = frames[i + 1];
    if (p <= p1) {
      const t = smooth(p0, p1, p);
      const o = {};
      for (const k in a) o[k] = lerp(a[k], b[k] ?? a[k], t);
      return o;
    }
  }
  return { ...frames[frames.length - 1][1] };
}

// ---------- scenes ----------
// the ascent: a peak with two fainter peaks under it, the brand's line of the climb
function buildAscent() {
  const g = new THREE.Group();
  const peaks = [[0.2, 4.1, 0x2c3a9e], [-1.35, 5.2, 0x222c7c], [-2.9, 6.3, 0x1b2263]];
  for (const [apex, half, color] of peaks) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const h = 6;
    for (const s of [-1, 1]) {
      const dx = half * s, dy = -h;
      const len = Math.hypot(dx, dy);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, len, 4, 12), mat);
      leg.position.set(dx / 2, apex + dy / 2, 0);
      leg.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      g.add(leg);
    }
  }
  return g;
}


function buildStars() {
  const n = 1600, pos = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = 40 + Math.random() * 60;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = -Math.abs(r * Math.sin(ph) * Math.sin(th)) * 0.9 - 10;
    size[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 0.42, map: DOT(), sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  return new THREE.Points(g, m);
}

function buildCity() {
  const g = new THREE.Group();
  const stone = mat(0x3a3f7a), stone2 = mat(0x2f3470), palmM = mat(0x2a3ba8), trunkM = mat(C.slate);
  const steps = [[3.2, 0.7], [2.3, 0.65], [1.5, 0.6], [0.8, 0.5]];
  let y = 0;
  steps.forEach(([w, h], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), i % 2 ? stone2 : stone);
    b.position.y = y + h / 2; y += h; g.add(b);
  });
  // walls
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55 + (i % 3) * 0.12, 0.3), stone2);
    w.position.set(Math.cos(a) * 5.2, 0.3, Math.sin(a) * 3.2 - 0.5);
    w.rotation.y = -a + Math.PI / 2;
    g.add(w);
  }
  // palms
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.6, 5), trunkM);
    trunk.position.y = 0.8; p.add(trunk);
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 3), palmM);
      leaf.position.y = 1.6; leaf.rotation.z = 1.1; leaf.rotation.y = (k / 6) * Math.PI * 2;
      leaf.geometry.translate(0, 0.45, 0);
      p.add(leaf);
    }
    const a = (i / 9) * Math.PI * 2 + 0.3;
    p.position.set(Math.cos(a) * 3.8, 0, Math.sin(a) * 2.2 - 0.4);
    p.scale.setScalar(0.8 + (i % 3) * 0.15);
    g.add(p);
  }
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.2, 9), mat(C.night2));
  ground.position.y = -0.1; g.add(ground);
  return g;
}

function buildPit() {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.RingGeometry(2.1, 9, 9, 1), mat(C.night2, { side: THREE.DoubleSide }));
  ground.rotation.x = -Math.PI / 2;
  g.add(ground);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.7, 3.4, 9, 1, true), mat(0x0e1030, { side: THREE.BackSide }));
  wall.position.y = -1.7;
  g.add(wall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 9), mat(0x0b0d26));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3.4;
  g.add(floor);
  // rocks on the rim
  for (let i = 0; i < 12; i++) {
    const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25 + Math.random() * 0.3, 0), mat(i % 2 ? 0x3a3f7a : 0x2f3470));
    const a = (i / 12) * Math.PI * 2;
    r.position.set(Math.cos(a) * 2.6, 0.1, Math.sin(a) * 2.6);
    g.add(r);
  }
  // the rope Etana lowers, in gold
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), mat(C.gold, { emissive: 0x4a3200 }));
  rope.geometry.translate(0, -0.5, 0);
  rope.position.set(0.15, 7, 0.4);
  g.add(rope);
  return { group: g, rope };
}

function buildClouds() {
  const g = new THREE.Group();
  const m = [mat(C.mist), mat(0xa9aed6), mat(C.slate)];
  const list = [];
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const n = 3 + (i % 3);
    for (let k = 0; k < n; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + Math.random() * 0.6, 0), m[i % 3]);
      b.position.set(k * 0.9 - n * 0.45, Math.random() * 0.4, Math.random() * 0.5);
      b.scale.y = 0.6;
      c.add(b);
    }
    const side = i % 2 ? 1 : -1;
    c.userData = { x: side * (3 + Math.random() * 6), y: Math.random() * 24 - 12, z: -2 - Math.random() * 8, speed: 0.6 + Math.random() * 0.8 };
    c.position.set(c.userData.x, c.userData.y, c.userData.z);
    g.add(c); list.push(c);
  }
  return { group: g, list };
}

function buildEarth() {
  const g = new THREE.Group();
  const land = new THREE.Mesh(new THREE.CircleGeometry(9, 10), mat(0x2b3170, { side: THREE.DoubleSide }));
  land.rotation.x = -Math.PI / 2;
  g.add(land);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(3.6, 9), mat(C.lapis, { side: THREE.DoubleSide }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(4, 0.02, -2.5);
  g.add(sea);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 14), mat(C.lapis3, { side: THREE.DoubleSide }));
  river.rotation.x = -Math.PI / 2; river.rotation.z = 0.5; river.position.y = 0.03;
  g.add(river);
  // fields and orchards
  const fM = [mat(0x3a3f7a), mat(C.slate), mat(0x343a86)];
  for (let i = 0; i < 46; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.6 + Math.random(), 0.12, 0.5 + Math.random() * 0.8), fM[i % 3]);
    const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 6.5;
    f.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
    if (f.position.distanceTo(new THREE.Vector3(4, 0, -2.5)) < 3.8) continue;
    f.rotation.y = Math.random() * 0.6;
    g.add(f);
  }
  return g;
}

function buildSeal() {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(12, 3.4, 0.5), mat(0xe9e0cb));
  slab.position.z = -0.6;
  g.add(slab);
  // impressions: the peak and the rider, repeated as the seal rolls
  const marks = [];
  const markM = mat(C.clayDark);
  const dotM = mat(0xb9a57a);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Group();
    for (const s of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.1), markM);
      bar.position.set(0.36 * s, -0.25, 0);
      bar.rotation.z = 0.5 * s;
      m.add(bar);
    }
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), dotM);
    dot.rotation.x = Math.PI / 2; dot.position.y = 0.92;
    m.add(dot);
    m.position.set(-4.8 + i * 1.6, 0, -0.3);
    m.userData.x = m.position.x;
    m.scale.setScalar(0.001);
    g.add(m); marks.push(m);
  }
  // the cylinder seal, in lapis
  const cyl = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.6, 14), mat(C.lapis, { roughness: 0.45 }));
  cyl.add(stone);
  for (let i = 0; i < 14; i++) {
    const fleck = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat(C.gold, { emissive: 0x4a3200 }));
    const a = Math.random() * Math.PI * 2;
    fleck.position.set(Math.cos(a) * 1.05, Math.random() * 3.2 - 1.6, Math.sin(a) * 1.05);
    stone.add(fleck);
  }
  // carved ridges
  for (let i = 0; i < 7; i++) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), mat(C.lapis3));
    const a = (i / 7) * Math.PI * 2;
    ridge.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
    ridge.rotation.y = -a;
    stone.add(ridge);
  }
  cyl.position.z = 0.75;
  g.add(cyl);
  return { group: g, cyl, stone, marks };
}

// ---------- main ----------
export function createSky(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(C.night, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 300);
  scene.background = new THREE.Color(C.night);
  scene.fog = new THREE.FogExp2(C.night, 0.016);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xdfe3ff, 0x14173d, 0.75));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(6, 10, 9);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xe8b04a, 2.4);
  rim.position.set(-7, 4, -6);
  scene.add(rim);

  const stars = buildStars(); scene.add(stars);
  const ascent = buildAscent(); ascent.position.z = -2.5; scene.add(ascent);
  const back = new THREE.DirectionalLight(0x6b7ef0, 2.2);
  back.position.set(0, 6, -8);
  scene.add(back);
  const E = buildEagle(); scene.add(E.eagle);
  E.rider.material.emissive.set(0xc88a18);
  E.rider.material.emissiveIntensity = 0.55;

  // a wide soft light behind the eagle, like the moon through haze
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTexture([[0, 'rgba(120,140,255,.55)'], [0.25, 'rgba(70,90,220,.28)'], [0.6, 'rgba(42,59,168,.08)'], [1, 'rgba(42,59,168,0)']]),
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(22);
  scene.add(halo);

  // shafts of light fanning out behind the eagle
  const beamTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512;
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.15, 'rgba(255,255,255,.9)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, 64, 512);
    g.globalCompositeOperation = 'destination-in';
    const h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = h; g.fillRect(0, 0, 64, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const rays = new THREE.Group();
  const rayMats = [];
  for (let i = 0; i < 11; i++) {
    const mt = new THREE.MeshBasicMaterial({ map: beamTex, color: i % 3 ? 0x5f74ff : 0xe8b04a, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + (i % 4) * 0.7, 26), mt);
    ray.geometry.translate(0, 13, 0);
    ray.rotation.z = (i / 11) * Math.PI * 2;
    ray.userData = { base: ray.rotation.z, speed: 0.02 + (i % 5) * 0.008, phase: i * 1.7 };
    rays.add(ray); rayMats.push(mt);
  }
  scene.add(rays);

  // a lens flare on Etana, the gold point
  const flareLight = new THREE.PointLight(0xffd28a, 0.6, 6);
  const flareTex = softTexture([[0, 'rgba(255,240,210,1)'], [0.2, 'rgba(255,200,120,.6)'], [1, 'rgba(255,170,60,0)']]);
  const ringTex = softTexture([[0, 'rgba(255,255,255,0)'], [0.75, 'rgba(255,255,255,0)'], [0.85, 'rgba(255,220,160,.35)'], [1, 'rgba(255,220,160,0)']]);
  const flare = new Lensflare();
  flare.addElement(new LensflareElement(flareTex, 95, 0, new THREE.Color(0x8a6a3a)));
  flare.addElement(new LensflareElement(ringTex, 60, 0.5, new THREE.Color(0x2a3270)));
  flareLight.add(flare);
  E.rider.add(flareLight);

  // streaks of wind rushing past in flight
  const windN = 70, windPos = new Float32Array(windN * 6), windSeed = [];
  for (let i = 0; i < windN; i++) windSeed.push({ x: (Math.random() - 0.5) * 18, y: Math.random() * 20 - 10, z: Math.random() * 6 - 3, l: 0.8 + Math.random() * 2.2, v: 6 + Math.random() * 8 });
  const windG = new THREE.BufferGeometry();
  windG.setAttribute('position', new THREE.BufferAttribute(windPos, 3));
  const wind = new THREE.LineSegments(windG, new THREE.LineBasicMaterial({ color: 0xc9cce8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(wind);

  // dust in the light, drifting up
  const dustN = 320, dustPos = new Float32Array(dustN * 3), dustSeed = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 22;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 14;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    dustSeed[i] = Math.random();
  }
  const dustG = new THREE.BufferGeometry();
  dustG.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustG, new THREE.PointsMaterial({
    color: 0xf2c46a, size: 0.12, map: DOT(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  scene.add(dust);
  const city = buildCity(); scene.add(city);
  const skyDot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 2), mat(C.gold, { emissive: 0x6a4a00, roughness: 0.4 }));
  scene.add(skyDot);
  const pit = buildPit(); scene.add(pit.group);
  const clouds = buildClouds(); scene.add(clouds.group);
  const earth = buildEarth(); scene.add(earth);
  const seal = buildSeal(); scene.add(seal.group);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let target = 0, p = 0, mx = 0, my = 0, pmx = 0, pmy = 0;
  let w = 1, h = 1, phone = false, running = true, visible = true;
  const look = new THREE.Vector3();

  // quality: drop the heavy passes on weak devices, or if frames get slow
  let lite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  let slowFrames = 0, frameCount = 0;
  let composer = null, bloom = null, film = null;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    phone = w < 700;
    renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1 : phone ? 1.5 : 2));
    renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.resolution.set(w, h); }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.2, 0.4, 0.98);
  composer.addPass(bloom);
  film = new ShaderPass(FilmShader);
  composer.addPass(film);
  composer.addPass(new OutputPass());
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', e => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const camFrames = [
    [0, { x: 0, y: 0.4, z: 15, lx: 0, ly: 0.4, lz: 0 }],
    [1, { x: 0, y: 1.5, z: 17, lx: 0, ly: 0.8, lz: 0 }],
    [2, { x: 0, y: 10.5, z: 6.5, lx: 0, ly: -2.4, lz: 0 }],
    [3, { x: 0, y: -0.5, z: 14, lx: 0, ly: 0.8, lz: 0 }],
    [4, { x: 0.01, y: 13, z: 4.5, lx: 0, ly: -1, lz: 0 }],
    [5, { x: 0, y: 0, z: 12.5, lx: 0, ly: 0, lz: 0 }],
  ];
  const eagleFrames = [
    [0, { x: 0, y: 0.55, z: 0, s: 0.72, rx: 0, ry: 0, fold: 0, amp: 0.32, show: 1 }],
    [0.9, { x: 0, y: 3, z: -6, s: 0.45, rx: -0.2, ry: 0, fold: 0, amp: 0.4, show: 1 }],
    [1.25, { x: 0, y: 3, z: -6, s: 0.001, rx: 0, ry: 0, fold: 0.6, amp: 0.1, show: 0 }],
    [1.6, { x: 0, y: -2.3, z: 0, s: 0.7, rx: -0.5, ry: 0, fold: 1, amp: 0.04, show: 1 }],
    [2.2, { x: 0, y: -2.3, z: 0, s: 0.7, rx: -0.5, ry: 0, fold: 1, amp: 0.04, show: 1 }],
    [3, { x: 0, y: 0.6, z: 0, s: 0.68, rx: -0.25, ry: 0, fold: 0, amp: 0.6, show: 1 }],
    [4, { x: 0, y: 2.6, z: 0, s: 0.5, rx: -1.15, ry: 0, fold: 0, amp: 0.38, show: 1 }],
    [4.55, { x: 0, y: 2.6, z: 0.5, s: 0.001, rx: -1.15, ry: 0, fold: 0, amp: 0.3, show: 0 }],
  ];

  const clock = new THREE.Clock();
  let bornAt = performance.now();

  let flapPhase = 0;
  let t = 0;

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    if (!visible) return;
    if (document.hidden) return;
    const raw = clock.getDelta();
    const dt = Math.min(raw, 0.05);
    if (!lite && ++frameCount > 30) { slowFrames = raw > 0.045 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 40) { lite = true; resize(); } }
    bloom.enabled = !lite && !phone;
    film.enabled = !lite;
    t += reduce ? dt * 0.25 : dt;
    p += (target - p) * (reduce ? 1 : 1 - Math.pow(0.0015, dt));
    pmx += (mx - pmx) * 0.05; pmy += (my - pmy) * 0.05;

    // view offset: keep the 3D to one side of the text on wide screens
    const storyShift = phone ? 0 : (w < 1000 ? 0.22 : 0.24);
    const heroShift = phone ? 0 : 0.14;
    const shift = lerp(heroShift, storyShift, smooth(0.2, 0.9, p)) * (1 - smooth(5.4, 6, p) * 0);
    const vshift = phone ? lerp(-0.1, 0.16, smooth(0.3, 1, p)) : 0;
    const sgn = document.documentElement.dir === 'ltr' ? -1 : 1;
    camera.setViewOffset(w, h, w * shift * sgn, h * vshift, w, h);

    const cf = keyframes(camFrames, p);
    // narrow screens: step the camera back so the wings fit
    const k = phone ? Math.min(2.1, 0.62 / camera.aspect + 0.3) : 1;
    look.set(cf.lx, cf.ly, cf.lz);
    const drift = reduce ? 0 : 1;
    camera.position.set(
      cf.lx + (cf.x - cf.lx) * k + pmx * 0.6 + Math.sin(t * 0.13) * 0.6 * drift,
      cf.ly + (cf.y - cf.ly) * k - pmy * 0.3 + Math.sin(t * 0.09) * 0.3 * drift,
      cf.lz + (cf.z - cf.lz) * k + Math.sin(t * 0.07) * 0.5 * drift);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.11) * 0.012 * drift);

    // eagle
    const ef = keyframes(eagleFrames, p);
    E.eagle.position.set(ef.x, ef.y + Math.sin(t * 1.3) * 0.12 * (1 - ef.fold), ef.z);
    // the opening shot: the eagle flies in out of the haze
    const intro = reduce ? 1 : smooth(0.2, 3.6, (performance.now() - bornAt) / 1000);
    const introLeft = (1 - intro) * (1 - smooth(0, 0.3, p));
    E.eagle.position.x += introLeft * -3;
    E.eagle.position.y += introLeft * -3.5;
    E.eagle.position.z += introLeft * -34;
    E.eagle.scale.setScalar(ef.s);
    E.eagle.visible = ef.s > 0.01;
    E.eagle.rotation.x = ef.rx + pmy * 0.12;
    E.eagle.rotation.y = ef.ry + pmx * 0.35 + Math.sin(t * 0.31) * 0.08;
    E.eagle.rotation.z = Math.sin(t * 0.45) * (0.05 + smooth(2.4, 3, p) * (1 - smooth(3.6, 4, p)) * 0.1);

    // halo follows the eagle, strongest on the first screen and in flight
    const haloW = Math.max(1 - smooth(0.3, 0.9, p), smooth(2.4, 2.9, p) * (1 - smooth(3.8, 4.3, p)) * 0.8);
    halo.visible = haloW > 0.01;
    halo.material.opacity = haloW * (0.5 + Math.sin(t * 0.6) * 0.06);
    halo.position.set(E.eagle.position.x, E.eagle.position.y + 0.6, -9);

    // dust drifts up and wraps
    const dp = dustG.attributes.position.array;
    for (let i = 0; i < dustN; i++) {
      dp[i * 3 + 1] += dt * (0.12 + dustSeed[i] * 0.25) * (reduce ? 0 : 1);
      dp[i * 3] += Math.sin(t * 0.3 + dustSeed[i] * 9) * dt * 0.05;
      if (dp[i * 3 + 1] > 7) dp[i * 3 + 1] = -7;
    }
    dustG.attributes.position.needsUpdate = true;
    dust.material.opacity = 0.75 * (1 - smooth(4.4, 4.8, p));
    // a few strong beats, then a long glide, like a big bird holding the air
    const glide = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.32);
    const beat = 0.25 + 0.75 * glide * glide;
    flapPhase += dt * (1.5 + ef.amp * 2.2 + introLeft * 2) * (0.55 + 0.45 * beat);
    E.pose(flapPhase, (ef.amp + introLeft * 0.35) * beat, ef.fold, 1, pmx);
    E.eagle.rotation.x += introLeft * -0.5;

    // light shafts turn slowly behind the eagle
    rays.position.copy(halo.position);
    rays.position.z = -8.5;
    rays.visible = haloW > 0.01;
    rays.children.forEach((r, i) => {
      r.rotation.z = r.userData.base + Math.sin(t * r.userData.speed * 6 + r.userData.phase) * 0.12 + t * 0.01;
      rayMats[i].opacity = haloW * (0.045 + 0.04 * (0.5 + 0.5 * Math.sin(t * 0.5 + r.userData.phase))) * intro;
    });
    flareLight.visible = E.rider.visible && E.eagle.visible && p < 4.4;

    // wind
    const windW = smooth(2.5, 2.9, p) * (1 - smooth(3.7, 4.1, p));
    wind.visible = windW > 0.01;
    if (wind.visible) {
      const wp = windG.attributes.position.array;
      windSeed.forEach((w, i) => {
        w.y -= dt * w.v * (reduce ? 0.2 : 1);
        if (w.y < -12) { w.y = 12; w.x = (Math.random() - 0.5) * 18; }
        wp.set([w.x, w.y, w.z, w.x, w.y + w.l, w.z], i * 6);
      });
      windG.attributes.position.needsUpdate = true;
      wind.material.opacity = windW * 0.35;
    }
    // the rider rides higher in flight, never touching
    E.rider.position.y = 2.42 + smooth(2.3, 3, p) * (1 - smooth(4, 4.5, p)) * 0.25 + Math.sin(t * 2) * 0.05;
    E.rider.visible = !(p > 1.3 && p < 2.6);

    // the ascent lines sit under the eagle on the first screen only
    const hw = 1 - smooth(0.12, 0.6, p);
    ascent.visible = hw > 0.01;
    ascent.position.y = -(1 - hw) * 6;
    ascent.scale.setScalar(Math.max(0.001, 0.75 + hw * 0.25));

    // stars drift
    stars.rotation.z = t * 0.004;
    stars.position.y = -smooth(2.3, 4, p) * 14;

    // chapter 1: Kish and the gold point in the sky
    const c1 = smooth(0.55, 1, p) * (1 - smooth(1.25, 1.6, p));
    city.scale.setScalar(Math.max(0.001, c1));
    city.position.set(0, -4.2 + (1 - c1) * -2, -1);
    city.rotation.y = 0.35 + t * 0.03;
    city.visible = c1 > 0.01;
    skyDot.position.set(1.6, 4.2 + Math.sin(t) * 0.1, -2);
    skyDot.scale.setScalar(Math.max(0.001, c1));
    skyDot.visible = c1 > 0.01;

    // chapter 2: the pit and the rope
    const c2 = smooth(1.35, 1.8, p) * (1 - smooth(2.3, 2.7, p));
    pit.group.scale.setScalar(Math.max(0.001, c2));
    pit.group.position.set(0, 0, 0);
    pit.group.visible = c2 > 0.01;
    const ropeLen = 1 + smooth(1.75, 2.15, p) * 8.4;
    pit.rope.scale.y = ropeLen;
    // the eagle climbs out as the chapter ends
    if (p > 2.2 && p < 3) E.eagle.position.y += 0;

    // chapter 3: clouds streaming past as they climb
    const c3 = smooth(2.4, 2.9, p) * (1 - smooth(3.6, 4.1, p));
    clouds.group.visible = c3 > 0.01;
    clouds.group.scale.setScalar(Math.max(0.001, c3));
    for (const c of clouds.list) {
      const u = c.userData;
      let y = u.y - t * u.speed * 1.4 - p * 9;
      y = ((y % 26) + 26) % 26 - 13;
      c.position.set(u.x, y, u.z);
    }

    // chapter 4: the earth shrinks in three looks
    const c4 = smooth(3.4, 3.8, p) * (1 - smooth(4.45, 4.7, p));
    const looks = 1 - smooth(3.85, 4.05, p) * 0.45 - smooth(4.1, 4.25, p) * 0.3 - smooth(4.3, 4.45, p) * 0.25;
    earth.visible = c4 > 0.01;
    earth.scale.setScalar(Math.max(0.001, c4 * looks * 0.62));
    earth.position.set(0, -4 - (1 - looks) * 10, 0);
    earth.rotation.y = t * 0.02;

    // chapter 5: the seal rolls across the clay, printing the scene
    const c5 = smooth(4.45, 4.8, p) * (1 - smooth(5.55, 6, p));
    seal.group.visible = c5 > 0.01;
    seal.group.scale.setScalar(Math.max(0.001, c5 * (phone ? 0.46 : 0.48)));
    seal.group.position.set(0, phone ? 0.6 : 0, 0);
    const roll = reduce ? smooth(4.7, 4.9, p) : smooth(4.7, 5.3, p);
    const cx = lerp(5.6, -5.6, roll);
    seal.cyl.position.x = cx;
    seal.stone.rotation.y = -cx / 1.05 + t * 0.05;
    for (const m of seal.marks) {
      const k = smooth(m.userData.x + 0.9, m.userData.x - 0.3, cx);
      m.scale.setScalar(Math.max(0.001, k));
    }

    film.uniforms.uTime.value = t;
    composer.render();
  }
  requestAnimationFrame(frame);

  return {
    setProgress(v) { target = v; },
    restartIntro() { bornAt = performance.now(); },
    setVisible(v) { if (v && !visible) clock.getDelta(); visible = v; },
    stop() { running = false; },
  };
}
