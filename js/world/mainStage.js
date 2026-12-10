// HLAVNÝ STAGE – "Kryštál": deck, mólo + B-stage, LED v hĺbke (stred vzadu, kraje bližšie),
// kryštálová strecha, hroty po bokoch, truss so svetlami, nástroje pre kapelu.
// Modelované v lokálnych metroch (x, výška, z = hĺbka od publika, hrana decku z=36), celé zväčšené CONFIG.mainStageScale.
// Dodané reálne modely (Maťo) sa dajú vložiť do skupiny `group` namiesto tohto provizória.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import { ledMaterial, quad } from './led.js';
import { rng, uni, glowMat, beamMat } from '../util.js';

const DECK = 2.2;
// (xa, xb, za, zb, y0, y1, druh): hĺbka za platí pre okraj xa, zb pre okraj xb – rovnaké ako v návrhoch
const PANELS = [
  [-12, 12, 56, 56, 6.0, 21.0, 'center'],
  [-21, -14, 51, 53, 5.5, 19.5, 'skillsL'], [14, 21, 53, 51, 5.5, 19.5, 'skillsR'],
  [-25.5, -23, 49, 49.5, 4.5, 18.0, 'stripL'], [23, 25.5, 49.5, 49, 4.5, 18.0, 'stripR'],
  [-42, -29, 41, 46, 6.5, 15.5, 'work0'], [29, 42, 46, 41, 6.5, 15.5, 'work1'],
];
const v = (x, y, z) => [x, y, -z]; // lokálne -> skupina (z ide od publika do -Z)

const panelCorners = ([xa, xb, za, zb, y0, y1]) => [v(xa, y1, za), v(xb, y1, zb), v(xb, y0, zb), v(xa, y0, za)];

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, -z);
  return m;
}

export async function buildMainStage(scene) {
  const K = CONFIG.mainStageScale;
  const P = CONFIG.palette;
  const g = new THREE.Group();
  g.name = 'mainStage';
  g.scale.setScalar(K);
  g.position.set(0, 0, -CONFIG.mainStageFrontY + 36 * K);
  const R = rng(5);

  const dark = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.8, metalness: 0.2 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6, metalness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.5, metalness: 0.7 });

  // zadná stena + deck + mólo + B-stage
  g.add(box(110, 26, 1, dark, 0, 13, 60.5));
  g.add(box(110, DECK, 24, deckMat, 0, DECK / 2, 48));
  g.add(box(6, DECK, 18, deckMat, 0, DECK / 2, 27));
  const edge = glowMat(P.acc, 2.2);
  for (const s of [-1, 1]) g.add(box(0.12, 0.08, 18, edge, s * 3, DECK + 0.04, 27));
  const bst = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, DECK, 48), deckMat);
  bst.position.set(0, DECK / 2, -13); g.add(bst);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.06, 6, 96), glowMat(P.glow, 2.4));
  ring.rotation.x = Math.PI / 2; ring.position.set(0, DECK + 0.02, -13); g.add(ring);
  // predná hrana decku – svetelná linka
  g.add(box(110, 0.08, 0.1, glowMat(P.glow, 1.6), 0, DECK - 0.15, 35.95));

  // LED panely (obsah z content.js)
  for (const p of PANELS) {
    const [a, b, c, d] = panelCorners(p);
    const mesh = new THREE.Mesh(quad(a, b, c, d), await ledMaterial(p[6]));
    mesh.name = 'LED_' + p[6];
    if (/^work\d$/.test(p[6])) mesh.userData.work = CONTENT.mainStageWorks[+p[6].slice(4)]; // klikateľné
    g.add(mesh);
    // rám panelu (čierny)
    const frame = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([a, b, c, d].map((q) => new THREE.Vector3(...q))), new THREE.LineBasicMaterial({ color: 0x050505 }));
    g.add(frame);
  }

  // truss veže a PA
  for (const x of [-46, 46]) g.add(box(2, 26, 2, steel, x, 13, 47));
  for (const x of [-27.5, 27.5]) for (let k = 0; k < 10; k++) {
    const b = box(2, 1, 1.4, dark, x, 20 - k * 1.1, 47); b.rotation.x = -k * 0.025; g.add(b);
  }

  // kryštálová strecha
  const edgeLine = new THREE.LineBasicMaterial({ color: 0x9a9aa8, transparent: true, opacity: 0.7 });
  for (let k = 0; k < 26; k++) {
    const cx = uni(R, -48, 48), cy = uni(R, 24, 34) - Math.abs(cx) * 0.08, cz = uni(R, 42, 58), sz = uni(R, 4, 9);
    const col = new THREE.Color(k % 2 ? P.cool : P.glow);
    const geo = new THREE.OctahedronGeometry(sz * 0.6, 0);
    const mat = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.35), emissive: col, emissiveIntensity: 0.28, transparent: true, opacity: 0.62, roughness: 0.15, metalness: 0.4, flatShading: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, cy, -cz);
    m.scale.set(1, 0.55, 0.6);
    m.rotation.set(uni(R, -0.5, 0.5), uni(R, 0, Math.PI), uni(R, -0.4, 0.4));
    g.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeLine);
    e.position.copy(m.position); e.scale.copy(m.scale); e.rotation.copy(m.rotation);
    g.add(e);
  }
  // hroty po bokoch
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const hgt = 14 + k * 5;
    const geo = new THREE.ConeGeometry(2, hgt, 4);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(P.glow).multiplyScalar(0.15), roughness: 0.4, emissive: P.glow, emissiveIntensity: 0.12 }));
    m.position.set(s * (46 + k * 3), hgt / 2, -(44 + k));
    g.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(2.2), toneMapped: false }));
    e.position.copy(m.position); g.add(e);
  }

  // truss nad kryštálmi + svetlá + beamy (len nahor – nikdy cez LED)
  const fixtures = [];
  const beamGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  beamGeo.translate(0, -0.5, 0); beamGeo.rotateX(Math.PI); // špička v počiatku, kužeľ ide do +Y
  const bulb = new THREE.SphereGeometry(0.35, 10, 8);
  const beamCols = [P.glow, P.cool, P.acc, '#ffffff'];
  for (const [yy, zz, n] of [[36, 52, 26], [31, 47, 22]]) {
    g.add(box(100, 0.8, 0.8, steel, 0, yy, zz));
    for (let k = 0; k < n; k++) {
      const x = -48 + k * 96 / (n - 1);
      const col = beamCols[k % 4];
      const b = new THREE.Mesh(bulb, glowMat('#fff4e6', 3));
      b.position.set(x, yy - 0.7, -zz); g.add(b);
      const beam = new THREE.Mesh(beamGeo, beamMat(col, CONFIG.beamOpacity));
      beam.position.set(x, yy, -zz);
      beam.scale.set(2.6, 75, 2.6);
      const base = { x: uni(R, -0.7, 0.7), z: uni(R, -0.35, 0.15), ph: uni(R, 0, 6.28), sp: uni(R, 0.15, 0.4) };
      beam.userData = base;
      g.add(beam);
      fixtures.push(beam);
    }
  }
  // blindre a svetlá na hrotoch
  for (let k = 0; k < 12; k++) { const b = box(1.2, 0.5, 0.4, glowMat('#ffc88c', 2.2), -44 + k * 8, 23.5, 45); g.add(b); }
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
    const b = new THREE.Mesh(bulb, glowMat('#ffe6c8', 2.6)); b.position.set(s * (47 + (k % 4) * 3), 4 + k * 3, -45); g.add(b);
  }

  // NÁSTROJE pripravené pre kapelu
  const black = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9a9aa0, metalness: 0.9, roughness: 0.25 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.9, roughness: 0.3 });
  const shell = new THREE.MeshStandardMaterial({ color: 0x8a1c26, roughness: 0.35, metalness: 0.2 });
  const head = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.7 });
  g.add(box(8, 0.6, 4, black, 0, DECK + 0.3, 46)); // drum riser
  const Y = DECK + 0.6;
  const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 24), shell); kick.rotation.x = Math.PI / 2; kick.position.set(0, Y + 0.42, -45); g.add(kick);
  const kickHead = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), head); kickHead.position.set(0, Y + 0.42, -44.74); g.add(kickHead);
  for (const [tx, ty, tr] of [[-0.9, 1.0, 0.22], [0.9, 1.0, 0.22], [1.6, 0.55, 0.3], [-1.6, 0.6, 0.25]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, 0.3, 20), shell); t.position.set(tx, Y + ty, -45.3); g.add(t);
    const th = new THREE.Mesh(new THREE.CircleGeometry(tr, 20), head); th.rotation.x = -Math.PI / 2; th.position.set(tx, Y + ty + 0.151, -45.3); g.add(th);
  }
  for (const [cx, cy] of [[-2.2, 1.6], [2.4, 1.7], [-0.4, 1.9], [1.2, 1.55]]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cy, 6), chrome); st.position.set(cx, Y + cy / 2, -45.6); g.add(st);
    const cy_ = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.015, 24), brass); cy_.position.set(cx, Y + cy, -45.6); cy_.rotation.z = 0.15; g.add(cy_);
  }
  for (const kx of [-10, 9]) { // klávesy
    g.add(box(2.8, 0.12, 0.5, black, kx, DECK + 0.95, 41.2));
    const keys = box(2.6, 0.02, 0.18, head, kx, DECK + 1.02, 41.05); g.add(keys);
    for (const s of [-1, 1]) { const l = box(0.04, 1.2, 0.04, chrome, kx + s * 0.6, DECK + 0.45, 41.2); l.rotation.z = s * 0.5; g.add(l); }
  }
  for (const ax of [-16, -14, 13, 15.5]) g.add(box(1.6, 1.5, 0.6, black, ax, DECK + 0.75, 46.3));
  for (const gx of [-15, 14.2]) { const gt = box(0.35, 1.1, 0.08, new THREE.MeshStandardMaterial({ color: 0xa85a28, roughness: 0.4 }), gx, DECK + 0.6, 43); gt.rotation.z = 0.12; g.add(gt); }
  for (const mx of [-6, -2, 2, 6]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), chrome); st.position.set(mx, DECK + 0.8, -38.5); g.add(st);
    const wedge = box(1, 0.35, 0.6, black, mx, DECK + 0.17, 36.9); wedge.rotation.x = -0.3; g.add(wedge);
  }
  // teplé svetlo na nástroje
  const instLight = new THREE.SpotLight('#ffb070', 3000, 0, 0.6, 0.6, 2);
  instLight.position.set(0, 30, -30); instLight.target.position.set(0, DECK, -44);
  g.add(instLight, instLight.target);

  scene.add(g);

  // farebné svetlo zo stageu na dav (mimo skupiny, v metroch sveta)
  const washCols = [P.acc, P.cool, P.glow];
  washCols.forEach((col, i) => {
    const s = new THREE.SpotLight(col, 1.2e5, 280, 0.55, 0.8, 2);
    s.position.set((i - 1) * 60, 55, -CONFIG.mainStageFrontY - 10);
    s.target.position.set((i - 1) * 80, 0, -CONFIG.mainStageFrontY + 150);
    scene.add(s, s.target);
  });

  return {
    group: g,
    update(t) {
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * 0.12;
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.7 + u.ph * 1.3) * 0.3;
      }
    },
  };
}
