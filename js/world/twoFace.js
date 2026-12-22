// HLAVNÝ STAGE „TWO-FACE“ (návrh Adam): ľavá strana čistá (stĺpy, celý disk), pravá spálená (črepy, rozbitý disk, pixelové linky).
// Model: assets/models/two_face.glb (export zo StageCraft projektu, metre, +z k publiku). Tu sa rozloží na skupiny a zväčší:
//   deck a pozície ramien V – širšie a menej hlboké, stĺpy a črepy ARM×, disk DISC.scale× (aby sa naň zmestili všetky info).
// Celý obsah hlavných LED je na disku: my dvaja, skilly, pásy a nekonečná stena projektov. Pravidlo ostáva: ŽIADNE SVETLO CEZ LED,
// preto sú beamy za diskom alebo na ramenách a mieria len von/hore; pixelové linky idú od okraja disku von.
// Prepínač medzi týmto a pôvodným stageom: config.js -> mainStage.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { ledMaterial, quad, DISC_R } from './led.js';
import { rng, uni, glowMat, beamMat, ver } from '../util.js';
import { glowPoints } from './glow.js';

const TF = CONFIG.twoFace;
const [KX, KY, KZ] = TF.deck;         // mierka decku (x, výška, hĺbka)
const ARM = TF.arm, CTR = TF.centre;  // mierka stĺpov/črepov a stredu (DJ, socha)
const DECK = 1.2 * KY;
const CY = TF.discY, DU = DISC_R;     // stred disku (m) a jeho polomer v jednotkách rozloženia (led.js)
const R = DU * TF.disc;               // skutočný polomer LED (m)
const DS = R / 7.45;                  // disk v modeli má LED polomer 7.45 a stred vo výške 9.1
const LED_Z = -1.4;                   // rovina LED (lokálne z, + k publiku)
const WALL = { w: 18.4, h: 14.6, x: 10.2, y: -5.1 }; // stena projektov na disku

// kusy rozbitej polovice (metre od stredu disku); praskliny idú MEDZI blokmi textu (rozloženie: led.js -> drawDisc)
const deg = THREE.MathUtils.degToRad;
const arc = (a0, a1, Rn, n = 10) => Array.from({ length: n + 1 }, (_, i) => { // rozbitý okraj
  const a = deg(a0 + (a1 - a0) * i / n), r = DU - (i === 0 || i === n ? 0 : Rn() * 0.9);
  return [Math.cos(a) * r, Math.sin(a) * r];
});
function jag(a, b, Rn, step = 2.6, amp = 0.16) { // zubatá prasklina a -> b (bez koncov)
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / step)), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  return Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n, o = uni(Rn, -amp, amp); return [a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]; });
}
function pieces(Rn) {
  const rim = (a) => [Math.cos(deg(a)) * DU, Math.sin(deg(a)) * DU];
  const line = (...p) => p.flatMap((q, i) => (i < p.length - 1 ? [q, ...jag(q, p[i + 1], Rn)] : [q]));
  return [
    { z: 0.0, r: [0, 0], p: [...line([0.35, 3.0], [19.75, 2.9], [19.85, 11.9], rim(43)), ...arc(43, 89.4, Rn, 14).slice(1)] },          // Adam
    { z: 0.7, r: [0, 0.02], p: [...line([20.35, -12.1], rim(-20.5)), ...arc(-20.5, 41.6, Rn, 16).slice(1), ...line([20.45, 11.5], [20.3, 2.6]).slice(0)] }, // skilly
    { z: 0.35, r: [0, -0.01], p: line([0.35, -12.7], [19.6, -12.6], [19.65, 2.4], [0.35, 2.45]) },                                      // stena projektov
    { z: 0.9, r: [0.012, 0.015], p: [...line([0.35, -18.2], [15, -18.5], rim(-33)), ...arc(-33, -22, Rn, 4).slice(1), ...line([19.9, -13.1], [0.35, -13.3])] }, // pás
    { z: 0.2, r: [-0.015, 0.01], p: [...line([9, -19.1], [13, -25], rim(-61)), ...arc(-61, -34.6, Rn, 8).slice(1), ...line([15, -19.1], [9, -19.1]).slice(0, -1)] },
    { z: 0.55, r: [0, 0], p: [...line([0.35, -33.9], [0.35, -18.8], [8.4, -19.1], [12.3, -25.2], rim(-62.5)), ...arc(-62.5, -89.4, Rn, 8).slice(1)] },
  ];
}
// LED plocha z obrysu, UV podľa polohy na disku -> všetky kusy zdieľajú jeden obraz
function face(pts) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))));
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * DU) + 0.5, p.getY(i) / (2 * DU) + 0.5);
  return g;
}

// nasvietenie zospodu bez skutočných svetiel (tie stoja výkon v každom pixeli scény): farba slabne s výškou
const up = { L: { value: new THREE.Color() }, R: { value: new THREE.Color() }, C: { value: new THREE.Color() } };
function uplit(src, col, k, h) {
  const m = src.clone();
  m.onBeforeCompile = (s) => {
    s.uniforms.uUp = col; s.uniforms.uUpK = { value: new THREE.Vector3(k, DECK, h) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uUp; uniform vec3 uUpK;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float fall = exp(-max(vWp.y - uUpK.y, 0.0) / uUpK.z);
        totalEmissiveRadiance += diffuseColor.rgb * uUp * uUpK.x * (0.10 + 0.9 * fall) * (0.25 + 0.75 * clamp(wn.z * 0.6 + 0.4 - wn.x * 0.25, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'tf-uplit';
  return m;
}

// pixelové linky: rozdelené na pixely, po nich beží svetlo (uv.x = metre pozdĺž linky)
const time = { value: 0 };
const pixMat = (a, b, k, flick) => new THREE.ShaderMaterial({
  uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: k }, uF: { value: flick }, uT: time },
  vertexShader: 'attribute float aS; varying float vS; varying float vM; void main(){ vS = aS; vM = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uK; uniform float uF; uniform float uT; varying float vS; varying float vM;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    void main(){
      float id = floor(vM / 0.7);
      float run = pow(0.5 + 0.5 * sin(id * 0.16 - uT * (1.1 + vS) + vS * 40.0), 6.0);
      float n = mix(1.0, 0.55 + 0.45 * h(id + floor(uT * 3.0 + vS * 9.0) * 17.0), uF);
      float dotp = 0.55 + 0.45 * smoothstep(0.5, 0.3, abs(fract(vM / 0.7) - 0.5));
      gl_FragColor = vec4(mix(uA, uB, run) * uK * (0.45 + 0.9 * run) * n * dotp, 1.0);
    }`,
  toneMapped: false,
});
function tube(pts, rad, seed) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const L = c.getLength(), g = new THREE.TubeGeometry(c, Math.max(12, Math.round(L / 1.2)), rad, 5);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L);
  g.setAttribute('aS', new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(seed), 1));
  return g;
}

export async function buildTwoFace(scene) {
  const P = CONFIG.palette, Rn = rng(12);
  const g = new THREE.Group(); g.name = 'mainStage';
  g.position.set(0, 0, -TF.discMapY);
  const wpos = (x, y, z) => [x, y, z - TF.discMapY];
  const gltf = await new GLTFLoader().loadAsync(ver('assets/models/two_face.glb'));

  // --- materiály podľa strany
  const cache = new Map();
  const side = (m, n) => { // L = čistá, R = spálená, C = stred
    const s = /clean|column|flowing/i.test(n) ? 'L' : /burnt|shard|folded/i.test(n) ? 'R' : 'C';
    const key = m.name + s + (/Deck/.test(n) ? 'd' : '');
    if (!cache.has(key)) {
      let r;
      if (m.name === 'Oxblood') { r = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a12').multiplyScalar(/Centre|Collar/.test(n) ? 0.35 : 1.5), toneMapped: false, side: THREE.DoubleSide }); }
      else if (s === 'L') r = uplit(m, up.L, /Deck/.test(n) ? 0.22 : m.name === 'Flow white' ? 0.5 : 1.1, 20);
      else if (s === 'R') r = uplit(m, up.R, m.name === 'Burnt copper' ? 0.9 : 1.7, 13);
      else r = uplit(m, up.C, 0.6, 14);
      cache.set(key, r);
    }
    return cache.get(key);
  };
  const tops = { L: [], R: [] };
  for (const o of [...gltf.scene.children]) {
    const n = o.userData.name ?? o.name;
    if (/^LED wall|^Torn line/.test(n)) continue; // LED aj linky sa stavajú nižšie (linky nesmú ísť cez text)
    o.traverse((c) => { if (c.isMesh) c.material = side(c.material, n); });
    const p = o.position;
    if (/^Disc/.test(n)) { o.scale.setScalar(DS); p.set(p.x * DS, CY + (p.y - 9.1) * DS, p.z * DS); }
    else if (/^(Column|Shard)/.test(n)) {
      const h = [11.2, 9.2, 7.3, 5.5, 3.8][+n.split(' ')[1] - 1];
      o.scale.setScalar(ARM); p.set(p.x * KX, DECK, p.z * KZ);
      (n[0] === 'C' ? tops.L : tops.R).push([p.x + (n[0] === 'C' ? 0 : 1.1 * ARM), DECK + h * ARM, p.z]);
    } else if (/^(Deck|Stairs)/.test(n)) { o.scale.set(KX, KY, KZ); p.set(p.x * KX, p.y * KY, p.z * KZ); }
    else if (/^Collar/.test(n)) { o.scale.set(4.3, 2.3, 2); p.set(0, DECK, 1); }
    else { o.scale.setScalar(CTR); p.set(p.x * CTR, DECK + (p.y - 1.2) * CTR, p.z * CTR + 1.5); }
    g.add(o);
  }

  // --- LED DISK: ľavá polovica celá, pravá z kusov; všetko jeden obraz (led.js -> 'disc')
  const led = new THREE.Group(); led.position.set(0, CY, LED_Z); led.scale.setScalar(TF.disc); g.add(led);
  const mat = await ledMaterial('disc');
  const clean = new THREE.Mesh(face([[-0.25, -DU], [-0.25, DU], ...Array.from({ length: 63 }, (_, i) => { const a = Math.PI / 2 + (i + 0.5) / 63 * Math.PI; return [Math.cos(a) * DU, Math.sin(a) * DU]; }).filter((q) => q[0] < -0.25)]), mat);
  clean.name = 'LED_disc_clean'; led.add(clean);
  const wallPanels = [];
  const wallQuad = (parent, sx, name) => {
    const { w, h, y } = WALL, x = sx * WALL.x;
    const m = new THREE.Mesh(quad([x - w / 2, y + h / 2, 0.12], [x + w / 2, y + h / 2, 0.12], [x + w / 2, y - h / 2, 0.12], [x - w / 2, y - h / 2, 0.12]), new THREE.MeshBasicMaterial({ color: 0x060609 }));
    m.name = 'LED_' + name; parent.add(m); wallPanels.push({ mesh: m, w, h });
  };
  wallQuad(led, -1, 'work0');
  pieces(Rn).forEach((q, i) => {
    const geo = face(q.p); geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, 0);
    const m = new THREE.Mesh(geo, mat); m.position.set(c.x, c.y, q.z); m.rotation.set(q.r[0], q.r[1], 0); m.name = 'LED_disc_burnt' + i;
    led.add(m);
    if (i === 2) { const h = new THREE.Group(); h.position.set(-c.x, -c.y, 0); m.add(h); wallQuad(h, 1, 'work1'); }
  });
  // neviditeľný terč: klik na nás dvoch = detail „About us“; kamera zarámuje túto časť, ťahaním sa ide na zvyšok disku
  const hit = new THREE.Mesh(quad([-20.4, 26, 1.4], [20.4, 26, 1.4], [20.4, 3.4, 1.4], [-20.4, 3.4, 1.4]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  hit.visible = false; hit.name = 'LED_center'; hit.userData.stop = 'about'; hit.userData.pan = { x: 18, y: 6, down: 30 };
  led.add(hit);

  // --- PIXELOVÉ LINKY
  const cold = [], hot = [];
  const ring = (a0, a1, r, z) => Array.from({ length: 41 }, (_, i) => { const a = deg(a0 + (a1 - a0) * i / 40); return [Math.cos(a) * r, CY + Math.sin(a) * r, z]; });
  cold.push(tube(ring(91, 246, R + 0.75, -0.9), 0.24, 0.1));
  [[-62, -41], [-39, -14], [-12, 9], [11, 33], [35, 58], [60, 89]].forEach(([a, b], i) => hot.push(tube(ring(a, b, R + 0.75 + [0.2, 0.9, 0.3, 1.2, 0.5, 0.2][i], -0.6), 0.24, 0.13 * i)));
  // natrhnuté linky: od okraja rozbitého disku k črepom (nikdy cez LED)
  const at = (i, t) => { const s = tops.R[i]; return [s[0] - 1.1 * ARM * (1 - t) - 0.6, DECK + (s[1] - DECK) * t, s[2] + 1.6]; };
  for (let j = 0; j < 16; j++) {
    const i = [0, 1, 0, 2, 1, 3, 2, 0, 4, 3, 1, 2, 4, 3, 0, 4][j], a = deg(46 - j * 5.6), e = at(i, [0.97, 0.95, 0.8, 0.96, 0.78, 0.95, 0.76, 0.55, 0.93, 0.7, 0.5, 0.52, 0.6, 0.42, 0.3, 0.3][j]);
    const s = [Math.cos(a) * (R + 1.6), CY + Math.sin(a) * (R + 1.6), 0], d = Math.hypot(e[0] - s[0], e[1] - s[1], e[2] - s[2]);
    const mid = (t, sag) => s.map((v, k) => v + (e[k] - v) * t + (k === 1 ? -sag * d : 0));
    hot.push(tube([s, mid(0.3, 0.06 + 0.05 * Rn()), mid(0.65, 0.05 + 0.05 * Rn()), e], 0.2, Rn()));
  }
  g.add(new THREE.Mesh(mergeGeometries(cold), pixMat('#6f98f0', '#dfe8ff', 0.95, 0)));
  g.add(new THREE.Mesh(mergeGeometries(hot), pixMat('#ff2208', '#ff9040', 1.3, 1)));

  // --- MÓLO + B-stage (ako doteraz), predĺžené do stredu V
  const RW = CONFIG.runway, dots = [];
  const runMat = new THREE.MeshStandardMaterial({ color: 0x4a3c44, roughness: 0.8, metalness: 0.05 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1c1a20, roughness: 0.6, metalness: 0.3 });
  const zB = TF.discMapY - RW.bstageY, z0 = 5 * KZ, z1 = zB - RW.bstageR * 0.7, H = DECK - 0.04;
  const run = new THREE.Mesh(new THREE.BoxGeometry(RW.halfWidth * 2, H, z1 - z0 + 0.5), runMat); run.position.set(0, H / 2, (z0 + z1) / 2 - 0.25); g.add(run);
  const bst = new THREE.Mesh(new THREE.CylinderGeometry(RW.bstageR, RW.bstageR, H, 64), runMat); bst.position.set(0, H / 2 + 0.01, zB); g.add(bst);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(RW.bstageR + 1.1, RW.bstageR + 1.4, 1.4, 64), stepMat); step.position.set(0, 0.7, zB); g.add(step);
  for (let z = z0 + 1; z < z1; z += 3.4) for (const s of [-1, 1]) dots.push({ p: wpos(s * (RW.halfWidth - 0.25), DECK + 0.2, z), c: s < 0 ? '#dfe8ff' : '#ff9a60', k: 3 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; dots.push({ p: wpos(Math.cos(a) * (RW.bstageR - 0.2), DECK + 0.16, zB + Math.sin(a) * (RW.bstageR - 0.2)), c: Math.cos(a) < 0 ? '#dfe8ff' : '#ff9a60', k: 3 }); }
  // predná hrana ramien V
  const E = [[4.5, 5.0], [17.8, 15.2], [21, 15.2]];
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const [a, b] = [E[k], E[k + 1]], L = Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KZ);
    for (let d = 1.6; d < L; d += 2.6) { const t = d / L; dots.push({ p: wpos(s * (a[0] + (b[0] - a[0]) * t) * KX, DECK + 0.25, (a[1] + (b[1] - a[1]) * t) * KZ - 0.3), c: s < 0 ? '#e6eeff' : '#ff5a28', k: 2.4 }); }
  }
  for (const [x, y, z] of tops.L) for (const q of [-2.9, 2.9]) dots.push({ p: wpos(x + q, y + 0.7, z + 2), c: '#ffe9cc', k: 3 });
  for (const [x, y, z] of tops.R) dots.push({ p: wpos(x, y + 0.4, z + 1), c: '#ff7a3a', k: 3 });

  // --- BEAMY: 8 za diskom (zakrýva ich, vychádzajú spoza okraja) + na každom stĺpe a črepe jeden smerom von
  const fixtures = [], geo = new THREE.ConeGeometry(1, 1, 20, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(Math.PI);
  const beam = (x, y, z, c, r, len, ud, op = 1) => { const b = new THREE.Mesh(geo, beamMat(c, CONFIG.beamOpacity * op)); b.position.set(x, y, z); b.scale.set(r, len, r); b.userData = ud; g.add(b); fixtures.push(b); };
  const BZ = 9; // m za diskom
  const behind = (k, n) => { const a = Math.PI * (0.94 - 0.88 * k / (n - 1)); return [Math.cos(a) * (R - 3), CY + Math.sin(a) * (R - 3), BZ]; };
  const lampDots = [], rimDots = [];
  for (let k = 0; k < 8; k++) {
    const [x, y, z] = behind(k * 2, 16);
    lampDots.push({ p: wpos(x, y, -z), c: '#000000', k: 0 });
    beam(x, y, -z, k < 4 ? ['#ffffff', P.cool][k % 2] : ['#ff7a3a', '#ff3a1a'][k % 2], 2.2, 140, { x: -x / R * 0.55 + uni(Rn, -0.1, 0.1), z: uni(Rn, -0.2, 0.05), ph: uni(Rn, 0, 6.28), sp: uni(Rn, 0.12, 0.3) });
  }
  for (const s of ['L', 'R']) tops[s].forEach(([x, y, z], i) => beam(x, y + 0.6, z, s === 'L' ? '#dfe9ff' : '#ff4a20', 1.7, 85 - i * 6,
    { x: (s === 'L' ? 1 : -1) * (0.3 + i * 0.11), z: 0.05, ph: i * 0.8, sp: 0.35, low: true }, s === 'L' ? 1 : 1.3));
  // 22 lámp po hrane disku
  const rim = Array.from({ length: 22 }, (_, i) => { const a = Math.PI * (1.02 - 1.04 * i / 21); return { a, p: [Math.cos(a) * (R + 3.3), CY + Math.sin(a) * (R + 3.3), 2.2] }; });
  for (const r of rim) rimDots.push({ p: wpos(r.p[0], r.p[1], -r.p[2]), c: r.p[0] < 0 ? '#dfe8ff' : '#ff8a4a', k: 2.6 });

  // --- skutočné svetlá (rovnaký počet ako pôvodný stage: 3 na dav, mólo, DJ)
  const wash = [['#bcd0ff', -60], [P.acc, 0], ['#ff3a1c', 60]].map(([c, x]) => {
    const s = new THREE.SpotLight(c, 0.28e5, 280, 0.55, 0.8, 2);
    s.position.set(x, 55, -CONFIG.mainStageFrontY - 10); s.target.position.set(x * 4 / 3, 0, -CONFIG.mainStageFrontY + 150);
    scene.add(s, s.target); return s;
  });
  const spot = (c, i, p, q, a) => { const s = new THREE.SpotLight(c, i, 0, a, 0.7, 2); s.position.set(...p); s.target.position.set(...q); g.add(s, s.target); return s; };
  const runLight = spot('#ffe0c8', 9000, [0, 54, 58], [0, DECK, 68], 0.5);
  const djLight = spot('#fff0e0', 1500, [0, 44, 44], [0, 13, 2], 0.33);

  scene.add(g, glowPoints(dots, 1.2));
  const lamps = glowPoints([...lampDots, ...rimDots], 1.5);
  scene.add(lamps);

  const base = wash.map((l) => l.intensity);
  return {
    group: g, wallPanels, fixtures, lamps, wash: [...wash, runLight, djLight],
    // polohy pre svetelný pult (lightshow.js); [x, výška, hĺbka od publika]
    show: {
      k: 1.6,
      beams: Array.from({ length: 8 }, (_, i) => behind(i * 2 + 1, 16)),
      truss: rim.map((r) => ({ p: r.p, base: Math.PI / 2 - r.a })),
      laser: (s, j) => [s * 17 + j * 0.5, CY + 26, BZ],
      blind: [...tops.L, ...tops.R, [-22, DECK + 1, 6], [22, DECK + 1, 6]].map(([x, y, z]) => [x, y + 0.8, -z - 1.5]),
    },
    update(t) {
      time.value = t;
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * (u.low ? 0.08 : 0.12);
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.7 + u.ph * 1.3) * (u.low ? 0.1 : 0.22);
      }
      // stage berie farbu svetla na dav, takže ho pult prefarbí tiež
      [up.L, up.C, up.R].forEach((u, i) => u.value.copy(wash[i].color).multiplyScalar((i === 1 ? 0.4 : 1) * Math.min(1.3, wash[i].intensity / base[i])));
    },
  };
}
