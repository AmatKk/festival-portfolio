// HLAVNÝ STAGE – "Kryštál" 1:1 podľa referencie site/img/v3_main_V3.jpg:
// veľké brúsené kryštály (špičkou dole) s bodkovanými hranami, oranžové hroty po bokoch, LED v hĺbke,
// truss so svetlami, dlhé mólo so žiarovkami a okrúhly B-stage.
// Modelované v lokálnych metroch (x, výška, z = hĺbka od publika, hrana decku z=36), celé zväčšené CONFIG.mainStageScale.
// Kryštály a hroty sú zadané v PIXELOCH referenčnej fotky (1920×1080) a prepočítané cez kameru hlavného záberu
// (config.js -> camera.home), takže z domovského pohľadu sedia na fotku.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import { ledMaterial, quad } from './led.js';
import { rng, uni, glowMat, beamMat } from '../util.js';
import { glowPoints } from './glow.js';

const K = CONFIG.mainStageScale;
const DECK = 2.2;
const Z0 = (CONFIG.mainStageFrontY - 36 * K); // mapové y lokálneho z = 0
// (xa, xb, za, zb, y0, y1, druh): hĺbka za platí pre okraj xa, zb pre okraj xb
const PANELS = [
  [-12, 12, 56, 56, 6.0, 21.0, 'center'],
  [-21, -14, 51, 53, 5.5, 19.5, 'skillsL'], [14, 21, 53, 51, 5.5, 19.5, 'skillsR'],
  [-25.5, -23, 49, 49.5, 4.5, 18.0, 'stripL'], [23, 25.5, 49.5, 49, 4.5, 18.0, 'stripR'],
  [-43.5, -29, 41, 46, 6.5, 15.5, 'work0'], [29, 43.5, 46, 41, 6.5, 15.5, 'work1'],
];
const v = (x, y, z) => [x, y, -z]; // lokálne -> skupina (z ide od publika do -Z)
const panelCorners = ([xa, xb, za, zb, y0, y1]) => [v(xa, y1, za), v(xb, y1, zb), v(xb, y0, zb), v(xa, y0, za)];

// pixel referenčnej fotky -> lokálne (x, výška) v hĺbke z
const H = CONFIG.camera.home;
const CAM = { y: H.pos[1] / K, z: (H.pos[2] - Z0) / K };
const F = 540 / Math.tan(THREE.MathUtils.degToRad(CONFIG.camera.fov / 2)); // ohnisko v px pri výške 1080
const HORIZON = 549; // px – horizont na fotke (kamera je mierne sklonená dole)
const px2 = (px, py, z) => { const d = z - CAM.z; return [(px - 960) / F * d, CAM.y + (HORIZON - py) / F * d]; };

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, -z);
  return m;
}

// --- KRYŠTÁLY: [stred x px, vrch px, špička px, šírka px, hĺbka z, farba A, farba B]
const SHOW_GEMS = false; // kryštály nad stageom (true = zapnúť späť)
const GEMS = [
  [282, 150, 372, 215, 49, '#ff7a2a', '#b8281a'],
  [420, 178, 330, 125, 55, '#e0581e', '#7a1c10'],
  [556, 136, 338, 158, 51, '#25c07a', '#d8c040'],
  [688, 172, 300, 140, 56, '#ff9a3c', '#a03c16'],
  [770, 214, 330, 150, 47, '#2f8cff', '#21c0a0'],
  [868, 230, 312, 120, 53, '#c8d040', '#2fa0d0'],
  [1010, 208, 362, 212, 50, '#d0b02c', '#6c7a1c'],
  [1166, 184, 330, 190, 54, '#2ab4d8', '#1e48c0'],
  [1362, 120, 362, 232, 49, '#ff8a30', '#c03a1c'],
  [1560, 186, 382, 200, 52, '#3a72ff', '#1c3aa0'],
  [1238, 228, 318, 110, 57, '#ffb040', '#e0602a'],
  [470, 250, 340, 90, 46, '#3a9cff', '#ff7a30'],
];

function gemGeometry(R, w, h) {
  // briliant špičkou dole: tabuľka hore, korunka, rondista, dva prstence pavilónu, špička
  const n = 7 + Math.floor(R() * 3);
  const crown = h * 0.2, rd = w / 2, depth = uni(R, 0.55, 0.75);
  const ring = (r, y, tw) => Array.from({ length: n }, (_, i) => {
    const a = (i + tw) / n * Math.PI * 2 + uni(R, -0.12, 0.12);
    const k = r * uni(R, 0.88, 1.06);
    return new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k * depth);
  });
  const table = ring(rd * 0.55, crown, 0.5);
  const girdle = ring(rd, 0, 0);
  const pav = ring(rd * 0.62, -(h - crown) * 0.42, 0.5);
  const tip = new THREE.Vector3(uni(R, -0.1, 0.1) * rd, -(h - crown), uni(R, -0.1, 0.1) * rd * depth);
  const pos = [];
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const top = new THREE.Vector3(0, crown, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(top, table[j], table[i]);
    tri(table[i], table[j], girdle[j]); tri(table[i], girdle[j], girdle[i]);
    tri(girdle[i], girdle[j], pav[i]); tri(girdle[j], pav[j], pav[i]);
    tri(pav[i], pav[j], tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // neindexované -> ploché fazety
  return g;
}

const time = { value: 0 };
function gemMaterial(a, b, seed) {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uTime: time, uSeed: { value: seed } },
    vertexShader: `varying vec3 vN; varying vec3 vON; varying vec3 vV; varying float vY;
      void main(){
        vON = normal; vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vY = position.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uTime; uniform float uSeed;
      varying vec3 vN; varying vec3 vON; varying vec3 vV; varying float vY;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)) + uSeed * 7.13) * 43758.5453); }
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float f = h(floor(vON * 9.0));                 // náhodný jas každej fazety
        float fr = pow(1.0 - abs(dot(n, v)), 2.0);      // okraje fazet svietia
        vec3 c = mix(uA, uB, smoothstep(0.2, 0.9, f)) * (0.12 + 0.85 * f * f);
        c += uA * clamp(-vON.y, 0.0, 1.0) * 0.35;        // spodné fazety podsvietené zo stageu
        c += vec3(1.0, 0.92, 0.8) * fr * 0.16;
        float sp = step(0.9, f) * (0.55 + 0.45 * sin(uTime * 1.3 + uSeed * 11.0 + f * 40.0));
        c += vec3(1.0) * sp * 0.4;                      // trblietky
        gl_FragColor = vec4(c, 0.9);
      }`,
    transparent: true, side: THREE.DoubleSide, toneMapped: false,
  });
}

// body pozdĺž hrán (bodkovaná LED páska na hranách kryštálov a hrotov)
function edgeDots(edgesGeo, matrix, step, color, k, out) {
  const p = edgesGeo.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 2) {
    a.fromBufferAttribute(p, i).applyMatrix4(matrix);
    b.fromBufferAttribute(p, i + 1).applyMatrix4(matrix);
    const n = Math.max(1, Math.floor(a.distanceTo(b) / step));
    for (let s = 0; s <= n; s++) {
      const q = a.clone().lerp(b, s / n);
      out.push({ p: [q.x * K, q.y * K, q.z * K - Z0], c: color, k });
    }
  }
}

// --- HROTY: [vrchol x px, vrchol y px, polomer základne, hĺbka z]
const SPIRES = [
  [127, 255, 3.4, 47], [152, 322, 3.0, 45.5], [180, 400, 2.6, 44.5], [210, 478, 2.2, 43.5], [96, 470, 2.0, 49],
  [1795, 268, 3.4, 47], [1766, 345, 3.0, 45.5], [1741, 420, 2.6, 44.5], [1716, 482, 2.2, 43.5], [1830, 465, 2.0, 49],
];

export async function buildMainStage(scene) {
  const P = CONFIG.palette;
  const g = new THREE.Group();
  g.name = 'mainStage';
  g.scale.setScalar(K);
  g.position.set(0, 0, -Z0);
  const R = rng(5);
  const lampDots = [], trussDots = []; // čočky beamov a lampy rampy – samostatne, farbu im mení pult (lightshow.js)
  const dots = []; // svetielka vo svete (mimo škálovanej skupiny)
  const toWorld = (x, y, z) => [x * K, y * K, -Z0 - z * K];

  const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.85, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17171c, roughness: 0.8, metalness: 0.3 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x1c1a20, roughness: 0.6, metalness: 0.3 });
  const runMat = new THREE.MeshStandardMaterial({ color: 0x4a3c44, roughness: 0.8, metalness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x34343c, roughness: 0.5, metalness: 0.7 });

  // zadná konštrukcia (čierna), deck
  g.add(box(112, 24, 1, black, 0, 12, 61));
  g.add(box(108, DECK, 24, deckMat, 0, DECK / 2, 48));
  // rámy LED panelov (tmavosivé lešenie za obrazovkami)
  for (const p of PANELS) {
    const [xa, xb, za, zb, y0, y1] = p;
    const fr = box(Math.hypot(xb - xa, zb - za) + 1.4, y1 - y0 + 1.6, 0.8, dark, (xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2 + 0.6);
    fr.rotation.y = Math.atan2(zb - za, xb - xa);
    g.add(fr);
  }
  // podpery pod LED (nohy rámov až na deck)
  for (const x of [-38, -26, -17, 0, 17, 26, 38]) g.add(box(0.5, 6, 0.5, dark, x, 3.5, x === 0 ? 56.5 : 47));

  // MÓLO + B-stage (dlhé, podľa fotky)
  const RW = CONFIG.runway;
  const hw = RW.halfWidth / K, bz = (RW.bstageY - Z0) / K, br = RW.bstageR / K;
  const z1 = 36, z0 = bz + br * 0.7;
  g.add(box(hw * 2, DECK, z1 - z0, runMat, 0, DECK / 2, (z0 + z1) / 2));
  const bst = new THREE.Mesh(new THREE.CylinderGeometry(br, br, DECK, 64), runMat);
  bst.position.set(0, DECK / 2, -bz); g.add(bst);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(br + 0.7, br + 0.9, 0.9, 64), deckMat);
  step.position.set(0, 0.45, -bz); g.add(step);
  // žiarovky po okrajoch móla a okolo B-stageu
  for (let z = z0 + 0.6; z < z1; z += 2.1) for (const s of [-1, 1]) dots.push({ p: toWorld(s * (hw - 0.15), DECK + 0.12, z), c: '#ffe2b0', k: 3.2 });
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    dots.push({ p: toWorld(Math.cos(a) * (br - 0.12), DECK + 0.1, bz + Math.sin(a) * (br - 0.12)), c: '#ffd9a0', k: 3 });
  }
  // predná hrana decku – rad malých svetiel + svetelná linka
  for (let x = -52; x <= 52; x += 1.6) if (Math.abs(x) > hw + 0.5) dots.push({ p: toWorld(x, DECK - 0.2, 35.9), c: '#ffcf96', k: 1.6 });
  g.add(box(108, 0.06, 0.08, glowMat(P.glow, 1.3), 0, DECK - 0.5, 35.95));
  // biele svetielka na decku a pred ním (ako na fotke)
  for (let k = 0; k < 34; k++) dots.push({ p: toWorld(uni(R, -50, 50), DECK + uni(R, 0.2, 1.2), uni(R, 37, 44)), c: R() < 0.5 ? '#ffffff' : '#ffe0b8', k: 2.2 });

  // LED panely (obsah z content.js)
  // krajné LED (work0/work1) = nekonečná stena projektov (wall.js, materiál dostanú v main.js)
  const wallPanels = [];
  for (const p of PANELS) {
    const [a, b, c, d] = panelCorners(p);
    const isWall = p[6] === 'work0' || p[6] === 'work1';
    const mesh = new THREE.Mesh(quad(a, b, c, d), isWall ? new THREE.MeshBasicMaterial({ color: 0x060609 }) : await ledMaterial(p[6]));
    mesh.name = 'LED_' + p[6];
    if (isWall) wallPanels.push({ mesh, w: Math.hypot(p[1] - p[0], p[3] - p[2]), h: p[5] - p[4] });
    if (p[6] === 'center') mesh.userData.stop = 'about';
    g.add(mesh);
  }

  // PA a bočné veže
  for (const x of [-27.6, 27.6]) for (let k = 0; k < 10; k++) {
    const b = box(2, 1, 1.4, black, x, 20 - k * 1.1, 47.5); b.rotation.x = -k * 0.025; g.add(b);
  }
  // rampa so svetlami tesne nad ledkami (Maťo 2026-12-15: nič nesmie levitovať vysoko vo vzduchu); vrch hlavnej LED je na 21
  const TRUSS_Y = 23.2;
  for (const x of [-49, 49]) g.add(box(1.4, TRUSS_Y, 1.4, steel, x, TRUSS_Y / 2, 48));
  // truss nad LED (dvojitý nosník s diagonálami)
  for (const dy of [-0.5, 0.5]) g.add(box(100, 0.35, 0.35, steel, 0, TRUSS_Y + dy, 50));
  for (let x = -49; x < 49; x += 1.4) { const d = box(0.12, 1.4, 0.12, steel, x + 0.7, TRUSS_Y, 50); d.rotation.z = 0.78 * (Math.round(x / 1.4) % 2 ? 1 : -1); g.add(d); }
  // svetlá na trusse (žiaria dole aj dopredu – ako bodky na fotke)
  for (let k = 0; k < 22; k++) {
    const x = -47 + k * 94 / 21;
    g.add(box(0.8, 0.9, 0.7, black, x, TRUSS_Y - 0.9, 50));
    trussDots.push({ p: toWorld(x, TRUSS_Y - 1.2, 49.6), c: k % 3 ? '#ffffff' : '#9fc6ff', k: 3.2 });
  }

  // KRYŠTÁLY (zo súradníc fotky) – zatiaľ vypnuté (Maťo 2026-12-14): príde normálne postavený stage z Depence
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#ffe6c8').multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.42 });
  if (SHOW_GEMS) GEMS.forEach(([cx, top, tip, wpx, z, ca, cb], i) => {
    const [x, yTop] = px2(cx, top, z);
    const yTip = px2(cx, tip, z)[1];
    const w = wpx / F * (z - CAM.z);
    const hgt = yTop - yTip;
    const geo = gemGeometry(R, w, hgt);
    const m = new THREE.Mesh(geo, gemMaterial(ca, cb, i + 1));
    m.position.set(x, yTop - hgt * 0.2, -z);
    m.rotation.set(uni(R, -0.12, 0.12), uni(R, 0, Math.PI), uni(R, -0.16, 0.16));
    m.renderOrder = 2;
    g.add(m);
    const eg = new THREE.EdgesGeometry(geo, 1);
    const e = new THREE.LineSegments(eg, edgeMat);
    e.position.copy(m.position); e.rotation.copy(m.rotation);
    g.add(e);
    m.updateMatrix();
    edgeDots(eg, m.matrix, 2.6, '#fff1dc', 2.0, dots);
    // pár farebných svetiel vnútri kryštálu
    for (let k = 0; k < 2; k++) dots.push({ p: toWorld(x + uni(R, -w, w) * 0.25, yTop - hgt * uni(R, 0.3, 0.6), z + uni(R, -1, 1)), c: k ? '#9fd0ff' : '#ffffff', k: 2.2 });
  });

  // HROTY po bokoch (tenké pyramídy s oranžovými hranami, pri zemi žiara)
  const spireEdge = new THREE.LineBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(1.8), toneMapped: false });
  for (const [ax, ay, r, z] of SPIRES) {
    const [x, top] = px2(ax, ay, z);
    const geo = new THREE.ConeGeometry(r, top, 3, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uH: { value: top }, uC: { value: new THREE.Color(P.glow) } },
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uH; uniform vec3 uC; varying float vY;
        void main(){ float k = 1.0 - clamp(vY / uH + 0.5, 0.0, 1.0); gl_FragColor = vec4(uC * (0.02 + 0.32 * pow(k, 3.0)), 0.5 + 0.35 * k); }`,
      transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, top / 2, -z);
    m.rotation.y = uni(R, 0, Math.PI);
    g.add(m);
    const eg = new THREE.EdgesGeometry(new THREE.ConeGeometry(r, top, 3, 1));
    const e = new THREE.LineSegments(eg, spireEdge);
    e.position.copy(m.position); e.rotation.copy(m.rotation); g.add(e);
    m.updateMatrix();
    edgeDots(eg, m.matrix, 2.4, '#ffa050', 1.6, dots);
  }
  // žiara (iskry) pri základni pravých hrotov – ako na fotke
  for (let k = 0; k < 60; k++) dots.push({ p: toWorld(uni(R, 48, 57), uni(R, 0.3, 6), uni(R, 42, 50)), c: R() < 0.6 ? '#ff8a2a' : '#ffc060', k: uni(R, 1.2, 2.6) });

  // BEAMY z trussu za kryštálmi – len nahor (nikdy cez LED)
  const fixtures = [];
  const beamGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  beamGeo.translate(0, -0.5, 0); beamGeo.rotateX(Math.PI);
  const beamCols = ['#ffffff', P.cool, '#ffffff', '#cfe0ff'];
  const BEAM_Y = 22; // lišta s beamami hneď nad hlavnou LED (za ňou), beamy svietia len nahor
  g.add(box(90, 0.7, 0.7, steel, 0, BEAM_Y, 58));
  for (const x of [-45, 45]) g.add(box(0.7, BEAM_Y, 0.7, steel, x, BEAM_Y / 2, 58)); // nohy lišty až na zem
  for (let k = 0; k < 8; k++) {
    const x = -42 + k * 84 / 7;
    lampDots.push({ p: toWorld(x, BEAM_Y + 0.6, 58), c: '#ffffff', k: 2.6 });
    const beam = new THREE.Mesh(beamGeo, beamMat(beamCols[k % 4], CONFIG.beamOpacity));
    beam.position.set(x, BEAM_Y + 0.4, -58);
    beam.scale.set(1.4, 90, 1.4);
    beam.userData = { x: uni(R, -0.55, 0.55), z: uni(R, -0.25, 0.1), ph: uni(R, 0, 6.28), sp: uni(R, 0.12, 0.3) };
    g.add(beam); fixtures.push(beam);
  }
  // nízke beamy z rohov decku smerom von (mimo LED)
  for (const s of [-1, 1]) for (const x of [44, 50]) {
    const beam = new THREE.Mesh(beamGeo, beamMat(P.cool, CONFIG.beamOpacity * 0.8));
    beam.position.set(s * x, DECK, -37);
    beam.scale.set(1.4, 40, 1.4);
    beam.userData = { x: -s * uni(R, 0.7, 0.9), z: 0.25, ph: uni(R, 0, 6.28), sp: uni(R, 0.1, 0.2), low: true };
    g.add(beam); fixtures.push(beam);
  }

  // NÁSTROJE pripravené pre kapelu
  const blk = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9a9aa0, metalness: 0.9, roughness: 0.25 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.9, roughness: 0.3 });
  const shell = new THREE.MeshStandardMaterial({ color: 0x8a1c26, roughness: 0.35, metalness: 0.2 });
  const head = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.7 });
  g.add(box(8, 0.6, 4, blk, 0, DECK + 0.3, 46));
  const Y = DECK + 0.6;
  const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 24), shell); kick.rotation.x = Math.PI / 2; kick.position.set(0, Y + 0.42, -45); g.add(kick);
  for (const [tx, ty, tr] of [[-0.9, 1.0, 0.22], [0.9, 1.0, 0.22], [1.6, 0.55, 0.3], [-1.6, 0.6, 0.25]]) {
    const tm = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, 0.3, 20), shell); tm.position.set(tx, Y + ty, -45.3); g.add(tm);
    const th = new THREE.Mesh(new THREE.CircleGeometry(tr, 20), head); th.rotation.x = -Math.PI / 2; th.position.set(tx, Y + ty + 0.151, -45.3); g.add(th);
  }
  for (const [cx, cy] of [[-2.2, 1.6], [2.4, 1.7], [-0.4, 1.9], [1.2, 1.55]]) {
    const stn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cy, 6), chrome); stn.position.set(cx, Y + cy / 2, -45.6); g.add(stn);
    const cym = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.015, 24), brass); cym.position.set(cx, Y + cy, -45.6); cym.rotation.z = 0.15; g.add(cym);
  }
  for (const kx of [-10, 9]) g.add(box(2.8, 0.12, 0.5, blk, kx, DECK + 0.95, 41.2));
  for (const ax of [-16, -14, 13, 15.5]) g.add(box(1.6, 1.5, 0.6, blk, ax, DECK + 0.75, 46.3));

  // svetlo na mólo a nástroje
  const runLight = new THREE.SpotLight('#ffd2b0', 3500, 0, 0.5, 0.7, 2);
  runLight.position.set(0, 34, -24); runLight.target.position.set(0, DECK, -18);
  g.add(runLight, runLight.target);
  const instLight = new THREE.SpotLight('#ffb070', 3000, 0, 0.6, 0.6, 2);
  instLight.position.set(0, 30, -30); instLight.target.position.set(0, DECK, -44);
  g.add(instLight, instLight.target);

  scene.add(g);
  scene.add(glowPoints(dots, 0.75));
  const lamps = glowPoints([...lampDots, ...trussDots], 0.75); // 8 čočiek beamov + 22 lámp
  scene.add(lamps);

  // farebné svetlo zo stageu na dav (mimo skupiny, v metroch sveta)
  const wash = [];
  [P.acc, P.glow, P.acc].forEach((col, i) => {
    const s = new THREE.SpotLight(col, 0.28e5, 280, 0.55, 0.8, 2);
    s.position.set((i - 1) * 60, 55, -CONFIG.mainStageFrontY - 10);
    s.target.position.set((i - 1) * 80, 0, -CONFIG.mainStageFrontY + 150);
    scene.add(s, s.target); wash.push(s);
  });

  return {
    group: g, wallPanels, fixtures, lamps, wash: [...wash, runLight, instLight],
    update(t) {
      time.value = t;
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * (u.low ? 0.05 : 0.12);
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.7 + u.ph * 1.3) * (u.low ? 0.08 : 0.3);
      }
    },
  };
}
