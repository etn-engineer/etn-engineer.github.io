// The eagle: built feather by feather, low-poly, in the brand's lapis and gold.
import * as THREE from 'three';

const PAL = {
  body: 0x23308f, chest: 0x2f41b8, scale: 0x4a5ed8,
  primary: [0x1d2a8a, 0x24339d], secondary: 0x3043bd, covert: 0x4659d6, covert2: 0x5a6de3, edge: 0x6b7ef0,
  white: 0xc8cde4, brow: 0xa4aaca, gold: 0xe8b04a, dark: 0x0c0e26,
};

const mats = new Map();
function m(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide, ...opts }));
  }
  return mats.get(key);
}
const goldM = () => m(PAL.gold, { metalness: 0.75, roughness: 0.32, emissive: 0x2a1800 });

const geos = new Map();
// a feather: a long leaf shape lying in the XY plane, pointing along +x
function featherGeo(len, wid) {
  const key = `${len.toFixed(2)}:${wid.toFixed(2)}`;
  if (geos.has(key)) return geos.get(key);
  const s = new THREE.Shape();
  s.moveTo(0, -wid * 0.28);
  s.quadraticCurveTo(len * 0.42, -wid * 0.62, len * 0.9, -wid * 0.2);
  s.quadraticCurveTo(len * 1.0, 0, len * 0.9, wid * 0.16);
  s.quadraticCurveTo(len * 0.42, wid * 0.55, 0, wid * 0.28);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.018, bevelSegments: 1, curveSegments: 3 });
  g.translate(0, 0, -0.0175);
  geos.set(key, g);
  return g;
}
function feather(len, wid, color, angle, x, y, z) {
  const f = new THREE.Mesh(featherGeo(len, wid), m(color));
  f.position.set(x, y, z);
  f.rotation.z = angle;
  return f;
}
const deg = d => (d * Math.PI) / 180;

function buildWing() {
  const shoulder = new THREE.Group();
  const arm = new THREE.Group();
  shoulder.add(arm);

  // leading edge of the arm
  arm.add(feather(1.95, 0.34, PAL.edge, deg(2), -0.05, 0.08, 0.09));
  // coverts, two rows, sitting over the secondaries
  for (let i = 0; i < 7; i++) {
    const x = 0.12 + i * 0.25;
    arm.add(feather(0.62, 0.3, PAL.covert2, deg(-96 + i * 2), x, 0.02, 0.075));
    arm.add(feather(0.92, 0.32, PAL.covert, deg(-94 + i * 2), x + 0.1, -0.22, 0.05));
  }
  // secondaries along the arm
  const secondaries = [];
  for (let i = 0; i < 9; i++) {
    const f = feather(1.62 - i * 0.02, 0.4, PAL.secondary, deg(-97 + i * 2.4), 0.05 + i * 0.205, -0.08, 0.01 - i * 0.002);
    arm.add(f); secondaries.push({ f, base: f.rotation.z });
  }

  const hand = new THREE.Group();
  hand.position.set(1.82, 0, 0);
  arm.add(hand);
  hand.add(feather(1.25, 0.3, PAL.edge, deg(6), -0.05, 0.08, 0.09));
  for (let i = 0; i < 5; i++) {
    hand.add(feather(0.72, 0.3, PAL.covert, deg(-62 + i * 11), 0.05 + i * 0.2, -0.02, 0.06));
  }
  // primaries fan out from the hand
  const primaries = [];
  const lens = [1.8, 1.95, 2.1, 2.25, 2.38, 2.45, 2.42, 2.3, 2.1];
  for (let i = 0; i < lens.length; i++) {
    const a = deg(-74 + i * 9.2);
    const f = feather(lens[i], 0.36, PAL.primary[i % 2], a, 0.05 + i * 0.12, -0.05 + i * 0.012, 0.03 - i * 0.004);
    hand.add(f); primaries.push({ f, base: a, i });
  }
  return { shoulder, arm, hand, primaries, secondaries };
}

export function buildEagle() {
  const eagle = new THREE.Group();
  const body = new THREE.Group();
  eagle.add(body);

  // torso: a lathe profile, faceted
  const prof = [[0, -1.42], [0.3, -1.3], [0.58, -0.95], [0.74, -0.45], [0.76, 0.05], [0.66, 0.5], [0.48, 0.86], [0.34, 1.02], [0, 1.08]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 12), m(PAL.body));
  torso.scale.set(1, 1, 0.72);
  body.add(torso);
  const chestProf = prof.slice(1, 7).map(v => new THREE.Vector2(v.x * 0.86, v.y));
  const chest = new THREE.Mesh(new THREE.LatheGeometry(chestProf, 8, -Math.PI / 2.4, Math.PI / 1.2), m(PAL.chest));
  chest.scale.set(1, 1, 0.78);
  chest.position.z = 0.06;
  body.add(chest);
  // breast feathers, in rows, like scales
  for (let row = 0; row < 6; row++) {
    const n = [4, 5, 5, 5, 4, 3][row];
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.23 + (row % 2) * 0.05;
      const y = 0.62 - row * 0.3;
      const f = feather(0.42, 0.28, row % 2 ? PAL.scale : 0x3f53cf, deg(-90), x, y, 0);
      const r = 0.66 - Math.abs(x) * 0.25 - Math.abs(y - 0.05) * 0.12;
      f.position.z = Math.sqrt(Math.max(0.01, r * r - x * x)) * 0.72 + 0.06;
      f.rotation.y = -x * 0.9;
      body.add(f);
    }
  }

  // gold collar and the white hood
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.18, 10), goldM());
  collar.position.y = 0.92;
  body.add(collar);
  const head = new THREE.Group();
  head.position.set(0, 1.36, 0.1);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), m(PAL.white, { roughness: 0.7 }));
  skull.scale.set(0.95, 0.92, 1.05);
  head.add(skull);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const f = feather(0.42, 0.26, PAL.white, deg(-90), Math.sin(a) * 0.36, -0.28, Math.cos(a) * 0.3);
    f.rotation.y = a + Math.PI / 2;
    f.rotation.x = 0.35;
    head.add(f);
  }
  // eyes under a stern brow
  for (const s of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.IcosahedronGeometry(0.078, 1), m(PAL.gold, { emissive: 0x3a2600, roughness: 0.25 }));
    iris.position.set(0.19 * s, 0.07, 0.38);
    head.add(iris);
    const pupil = new THREE.Mesh(new THREE.IcosahedronGeometry(0.042, 1), m(PAL.dark, { roughness: 0.2 }));
    pupil.position.set(0.2 * s, 0.07, 0.445);
    head.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.16), m(PAL.brow));
    brow.position.set(0.18 * s, 0.16, 0.36);
    brow.rotation.z = -0.32 * s;
    brow.rotation.x = -0.2;
    head.add(brow);
  }
  // hooked beak
  const bs = new THREE.Shape();
  bs.moveTo(0, 0.13);
  bs.quadraticCurveTo(0.3, 0.14, 0.44, 0.02);
  bs.quadraticCurveTo(0.5, -0.06, 0.43, -0.17);
  bs.quadraticCurveTo(0.38, -0.08, 0.3, -0.07);
  bs.lineTo(0.02, -0.1);
  bs.closePath();
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 4 });
  bg.translate(0, 0, -0.1);
  bg.rotateY(-Math.PI / 2);
  const beak = new THREE.Mesh(bg, goldM());
  beak.position.set(0, -0.05, 0.3);
  head.add(beak);

  // tail fan
  const tail = new THREE.Group();
  tail.position.set(0, -1.15, -0.18);
  body.add(tail);
  const tailF = [];
  for (let i = 0; i < 7; i++) {
    const a = deg(-90 + (i - 3) * 11);
    const len = 1.5 - Math.abs(i - 3) * 0.08;
    const f = feather(len, 0.42, i % 2 ? PAL.secondary : PAL.primary[1], a, 0, 0, -Math.abs(i - 3) * 0.01);
    tail.add(f); tailF.push({ f, base: a, i });
  }

  // legs: feathered thighs, gold shanks, dark talons
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0.26 * s, -1.05, 0.22);
    const thigh = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 7), m(PAL.covert));
    thigh.rotation.x = Math.PI;
    thigh.position.y = -0.1;
    leg.add(thigh);
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.5, 6), goldM());
    shank.position.y = -0.55;
    leg.add(shank);
    for (const t of [-0.5, 0, 0.5]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 4), m(PAL.dark));
      claw.position.set(Math.sin(t) * 0.09, -0.82, Math.cos(t) * 0.09);
      claw.rotation.x = 1.9;
      claw.rotation.z = -t * 0.6;
      leg.add(claw);
    }
    body.add(leg);
  }

  // wings
  const wings = [];
  for (const side of [1, -1]) {
    const w = buildWing();
    w.shoulder.position.set(0.42 * side, 0.55, -0.08);
    w.shoulder.scale.x = side;
    eagle.add(w.shoulder);
    wings.push({ ...w, side });
  }

  // the rider: Etana, a gold point that never touches the peak
  const rider = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 3), m(PAL.gold, { metalness: 0.8, roughness: 0.25, emissive: 0x4a3200 }));
  rider.position.set(0, 2.42, 0.05);
  eagle.add(rider);

  function pose(t, amp, fold, speed, look = 0) {
    const ph = t * speed;
    const open = 1 - fold;
    for (const w of wings) {
      const s = w.side;
      w.shoulder.rotation.z = s * (amp * Math.sin(ph) + 0.1 * open - fold * 1.05);
      w.shoulder.rotation.y = -s * fold * 1.15;
      w.hand.rotation.z = s * (amp * 0.75 * Math.sin(ph - 0.7) - fold * 0.6) * 1;
      w.hand.rotation.y = -s * fold * 1.5;
      for (const p of w.primaries) {
        const lag = Math.sin(ph - 1.3) * amp * 0.16 * (p.i / 8);
        p.f.rotation.z = (deg(-88) + (p.base - deg(-88)) * (0.25 + 0.75 * open)) + lag;
      }
      for (const q of w.secondaries) q.f.rotation.z = q.base + Math.sin(ph - 1) * amp * 0.05;
    }
    for (const q of tailF) q.f.rotation.z = deg(-90) + (q.base - deg(-90)) * (0.45 + 0.55 * open) + Math.sin(t * 0.9) * 0.04;
    body.rotation.x = -Math.sin(ph) * amp * 0.06;
    head.rotation.y = look * 0.5;
    head.rotation.x = Math.sin(t * 0.7) * 0.04;
  }

  return { eagle, body, head, rider, pose };
}
