// HLAVNÝ STAGE „TWO-FACE“ (návrh Adam): ľavá strana čistá (stĺpy, celý disk), pravá spálená (črepy, rozbitý disk, pixelové linky).
// Model: assets/models/two_face.glb (export zo StageCraft projektu, metre, +z k publiku).
// ROZMERY = PÔVODNÝ STAGE (mainStage.js): deck 173 × 38 m, rampa vo výške 35 m, LED rovnako veľké a na podobných miestach.
// Model sa preto nezväčšuje ako celok: každý kus má vlastnú mierku a miesto (SIDE nižšie), aby stĺpy a črepy rámovali LED.
// V disku sme my dvaja, vedľa skilly, potom stena projektov s vlysom (pás) nad ňou.
// ŽIADNE SVETLO CEZ LED: beamy sú za stenou alebo na vrchu stĺpov a mieria hore; pixelové linky idú za LED.
// Prepínač medzi týmto a pôvodným stageom: config.js -> mainStage.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { ledMaterial, quad, DISC_R, ABOUT } from './led.js';
import { rng, uni, glowMat, beamMat, ver } from '../util.js';
import { glowPoints, radialTexture } from './glow.js';

const TF = CONFIG.twoFace;
const DECK = 3.52, HALF = 86.4;       // výška a polovica šírky decku = pôvodný stage
const FRONT = TF.mapY - CONFIG.mainStageFrontY; // predná hrana decku (lokálne z, + k publiku)
const [KX, KY, KZ] = TF.riser;        // Adamov deck v tvare V ako druhý stupeň na veľkom decku
const RISE = DECK + 1.2 * KY;         // na ňom stoja stĺpy, črepy a DJ
const CY = TF.discY, R = DISC_R, DS = R / 7.45; // disk v modeli má LED polomer 7.45 a stred vo výške 9.1
const LED_Z = -3, WALL_Z = -10, TRUSS_Y = 35;
// čo stojí na jednej strane (x zrkadlovo): stĺpy/črepy [x, výška, číslo modelu] a LED [x0, x1, y0, y1]
const POSTS = [[29.2, 33.5, 1], [45, 28.5, 1], [66, 21.5, 2], [73, 15.5, 3], [79.5, 10, 4]];
const MODEL_H = { 1: 10, 2: 8, 3: 6.1, 4: 4.3 };
const LED = { skills: [33.8, 45, 8.8, 31.2], work: [53.2, 75.4, 9.4, 23.9], frieze: [53.2, 75.4, 25.6, 28.8] };
const postZ = (x) => (3.8 + (x / KX - 9.6) * 0.955) * KZ; // stred ramena V

// kusy rozbitej polovice (metre od stredu disku); praskliny idú OKOLO bloku s Adamom (led.js -> ABOUT)
const deg = THREE.MathUtils.degToRad;
function jag(a, b, Rn, step = 2.2, amp = 0.28) { // zubatá prasklina a -> b (bez koncov)
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / step)), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  return Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n, o = uni(Rn, -amp, amp); return [a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]; });
}
function pieces(Rn) {
  const rim = (a, r = R) => [Math.cos(deg(a)) * r, Math.sin(deg(a)) * r];
  const arc = (a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => rim(a0 + (a1 - a0) * i / n, R - (i === 0 || i === n ? 0 : Rn() * 1.1)));
  const line = (...p) => p.flatMap((q, i) => (i < p.length - 1 ? [q, ...jag(q, p[i + 1], Rn)] : [q]));
  const T = ABOUT.top + 0.45, B = ABOUT.top - ABOUT.h - 0.45, X = ABOUT.w + 0.35;
  const at = Math.asin(T / R) * 180 / Math.PI, ax = Math.acos(X / R) * 180 / Math.PI;
  return [
    { z: 0.3, r: [0, 0, 0], p: [[0.3, B], ...line([X, B], [X, T]).slice(0), [0.3, T]] },                       // Adam (rovný, text sa neláme)
    { z: 0.9, r: [0.03, 0, 0.012], p: [...line([0.3, T + 0.5], [9, T + 0.4], rim(66)), ...arc(66, 90).slice(1, -1), [0.3, R - 0.1]] },
    { z: 0.2, r: [0.02, -0.03, -0.02], p: [...line([9.6, T + 0.4], rim(at + 1.5)), ...arc(at + 1.5, 64.5).slice(1)] },
    { z: 1.0, r: [0, -0.06, 0.015], p: [...line([X + 0.5, 4], rim(8)), ...arc(8, ax - 3).slice(1)] },
    { z: 0.3, r: [0, 0.05, -0.02], p: [...line([X + 0.5, 3.3], [X + 0.5, B + 0.4], rim(-25)), ...arc(-25, 6).slice(1)] },
    { z: 0.8, r: [-0.03, 0, -0.01], p: [...line([10.5, B - 0.5], [12, -15], rim(-52)), ...arc(-52, -30).slice(1), [X, B - 0.5]] },
    { z: 0.1, r: [0, 0, 0], p: [...line([0.3, -R + 0.1], [0.3, B - 0.5]).slice(0, 1), [0.3, B - 0.5], ...line([9.9, B - 0.5], [11.4, -15], rim(-54)), ...arc(-54, -89).slice(1)] },
  ];
}
// LED plocha z obrysu, UV podľa polohy na disku -> všetky kusy zdieľajú jeden obraz
function face(pts) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))));
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, p.getY(i) / (2 * R) + 0.5);
  return g;
}

// nasvietenie zospodu bez skutočných svetiel (tie stoja výkon v každom pixeli scény): farba slabne s výškou
const up = { L: { value: new THREE.Color() }, R: { value: new THREE.Color() }, C: { value: new THREE.Color() } };
function uplit(src, col, k, h, y0 = RISE, dark = 0.3) {
  const m = src.clone(); m.color.multiplyScalar(dark); m.roughness = Math.max(m.roughness, 0.8); m.metalness = Math.min(m.metalness, 0.15); // tmavá konštrukcia, tvar kreslí svetlo zospodu
  m.onBeforeCompile = (s) => {
    s.uniforms.uUp = col; s.uniforms.uUpK = { value: new THREE.Vector3(k / dark, y0, h) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uUp; uniform vec3 uUpK;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float fall = exp(-max(vWp.y - uUpK.y, 0.0) / uUpK.z);
        totalEmissiveRadiance += diffuseColor.rgb * uUp * uUpK.x * (0.035 + 0.965 * fall) * (0.25 + 0.75 * clamp(wn.z * 0.6 + 0.4 - wn.x * 0.25, 0.0, 1.0));`);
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

// veľká mäkká žiara v opare (jedna plocha, bez skutočného svetla)
function haze(x, y, z, w, h, c, a) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: radialTexture(), color: new THREE.Color(c).multiplyScalar(a), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  m.position.set(x, y, z); return m;
}

export async function buildTwoFace(scene) {
  const P = CONFIG.palette, Rn = rng(12);
  const g = new THREE.Group(); g.name = 'mainStage';
  g.position.set(0, 0, -TF.mapY);
  const wpos = (x, y, z) => [x, y, z - TF.mapY];
  const gltf = await new GLTFLoader().loadAsync(ver('assets/models/two_face.glb'));
  const boxes = []; // pevná konštrukcia: na konci sa zlúči podľa materiálu (málo kreslení)
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); boxes.push(m); return m; };
  const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const black = std(0x0b0b0e, 0.85, 0.2), dark = std(0x17171c, 0.8, 0.3), deckMat = std(0x1c1a20, 0.6, 0.3), steel = std(0x34343c, 0.5, 0.7);

  // --- ZÁKLAD ako pôvodný stage: deck, čierna stena, rampa so svetlami, veže
  box(HALF * 2, DECK, FRONT - WALL_Z, deckMat, 0, DECK / 2, (FRONT + WALL_Z) / 2);
  box(HALF * 2 + 4, 33.5, 1, black, 0, 16.75, WALL_Z - 1);
  for (const s of [-1, 1]) {
    for (const dy of [-0.8, 0.8]) box(HALF - 18, 0.5, 0.5, steel, s * (HALF + 18) / 2, TRUSS_Y + dy, WALL_Z + 1.5);
    for (let x = 18; x < HALF; x += 2.2) box(0.18, 2.2, 0.18, steel, s * (x + 1.1), TRUSS_Y, WALL_Z + 1.5).rotation.z = Math.round(x / 2.2) % 2 ? 0.8 : -0.8;
    for (const x of [48.2, HALF - 0.8]) for (const [dx, dz] of [[-0.8, 0], [0.8, 0]]) box(0.4, TRUSS_Y, 0.4, steel, s * x + dx, TRUSS_Y / 2, WALL_Z + 1.5 + dz);
    // PA: zavesené basy a výšky (mierka: jeden box má 2 m)
    for (let k = 0; k < 12; k++) box(3, 1.35, 2, black, s * 82.2, 31 - k * 1.45, 6 + k * k * 0.018).rotation.x = k * 0.03;
    box(0.5, 32, 0.5, steel, s * 82.2, 16, 3.5); box(0.5, 0.5, 6, steel, s * 82.2, 32.2, 5);
    // subwoofery pod hranou decku
    for (let x = 10; x < HALF - 2; x += 5.2) box(4.6, 2.4, 1.6, black, s * x, 1.2, FRONT + 1);
  }

  // --- MODEL: materiály podľa strany, každý kus na svoje miesto
  const cache = new Map();
  const side = (m, n) => { // L = čistá, R = spálená, C = stred
    const s = /clean|column|flowing/i.test(n) ? 'L' : /burnt|shard|folded/i.test(n) ? 'R' : 'C';
    const part = /^Deck/.test(n) ? 'd' : /^Disc/.test(n) ? 'o' : /^(Column|Shard)/.test(n) ? 'p' : 'c', key = m.name + s + part;
    if (!cache.has(key)) {
      const glow = { d: 0.3, o: 0.3, p: 1, c: s === 'L' ? 0.6 : 0.95 }[part], h = { d: 6, o: 16, p: 8.5, c: 9 }[part];
      let r;
      if (m.name === 'Oxblood') r = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a12').multiplyScalar(part === 'p' ? 1.25 : 0.25), toneMapped: false, side: THREE.DoubleSide });
      else if (s === 'L') r = uplit(m, up.L, glow * 1.15, h, part === 'd' ? DECK : RISE, 0.22);
      else if (s === 'R') r = uplit(m, up.R, glow * (m.name === 'Burnt copper' ? 1.2 : 2.6), h, part === 'd' ? DECK : RISE, 0.6);
      else r = uplit(m, up.C, 0.4, h, RISE, 0.4);
      cache.set(key, r);
    }
    return cache.get(key);
  };
  const src = {};
  for (const o of [...gltf.scene.children]) {
    const n = o.userData.name ?? o.name;
    if (/^LED wall|^Torn line|^Stairs/.test(n)) continue; // LED, linky aj schody sa riešia nižšie
    o.traverse((c) => { if (c.isMesh) c.material = side(c.material, n); });
    const p = o.position, C = TF.centre;
    if (/^(Column|Shard)/.test(n)) { src[n] = o; continue; }
    if (/^Disc/.test(n)) { o.scale.set(DS, DS, DS); p.set(p.x * DS, CY + (p.y - 9.1) * DS, LED_Z + (p.z + 0.9) * DS - (/burnt/.test(n) ? 1.9 : 0.2)); }
    else if (/^Deck/.test(n)) { o.scale.set(KX, KY, KZ); p.set(0, DECK - 0.02, 0); }
    else { o.scale.setScalar(C); p.set(p.x * C, RISE + (p.y - 1.2) * C, p.z * C + 1.6); }
    g.add(o);
  }
  const tops = { L: [], R: [] }, feet = { L: [], R: [] };
  for (const s of ['L', 'R']) for (const [x0, h, mi] of POSTS) {
    const sx = s === 'L' ? -1 : 1, o = src[`${s === 'L' ? 'Column' : 'Shard'} ${mi}`].clone(), z = postZ(x0);
    const w = s === 'L' ? 2.15 : 1.9, x = x0 - (s === 'R' ? 0.9 : 0); // črepy sa nakláňajú von, preto stoja bližšie k stredu
    o.scale.set(w, h / MODEL_H[mi], w); o.position.set(sx * x, RISE, z); g.add(o);
    tops[s].push([sx * x + (s === 'R' ? 0.9 * w : 0), RISE + h * (s === 'R' ? 1.03 : 1), z]); feet[s].push([sx * x, RISE, z]);
  }

  // --- LED DISK: ľavá polovica celá, pravá z kusov; všetko jeden obraz (led.js -> 'disc')
  const led = new THREE.Group(); led.position.set(0, CY, LED_Z); g.add(led);
  const mat = await ledMaterial('disc');
  const clean = new THREE.Mesh(face([[-0.15, -R], [-0.15, R], ...Array.from({ length: 63 }, (_, i) => { const a = Math.PI / 2 + (i + 0.5) / 63 * Math.PI; return [Math.cos(a) * R, Math.sin(a) * R]; }).filter((q) => q[0] < -0.15)]), mat);
  clean.name = 'LED_disc_clean'; led.add(clean);
  pieces(Rn).forEach((q, i) => {
    const geo = face(q.p); geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, 0);
    const m = new THREE.Mesh(geo, mat); m.position.set(c.x, c.y, q.z); m.rotation.set(...q.r); m.name = 'LED_disc_burnt' + i;
    led.add(m);
  });
  // neviditeľný terč: klik na nás dvoch = detail „About us“; ťahaním sa ide na skilly a steny vedľa
  const [aw, at, ab] = [ABOUT.w, ABOUT.top, ABOUT.top - ABOUT.h];
  const hit = new THREE.Mesh(quad([-aw, at, 1.6], [aw, at, 1.6], [aw, ab, 1.6], [-aw, ab, 1.6]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  hit.visible = false; hit.name = 'LED_center'; hit.userData.stop = 'about'; hit.userData.pan = { x: 52, y: 9, down: 9 };
  led.add(hit);

  // --- BOČNÉ LED: skilly, stena projektov, vlys. Vľavo rovné, vpravo potlčené a pootočené
  const wallPanels = [], frameL = std(0x8f97a8, 0.5, 0.4), plate = [];
  for (const s of [-1, 1]) for (const [k, [x0, x1, y0, y1]] of Object.entries(LED)) {
    const w = x1 - x0, h = y1 - y0, L = s < 0, p = new THREE.Group();
    p.position.set(s * (x0 + x1) / 2, (y0 + y1) / 2, LED_Z); if (!L) p.rotation.z = { skills: -0.012, work: 0.014, frieze: -0.022 }[k];
    g.add(p);
    const q = quad([-w / 2, h / 2, 0], [w / 2, h / 2, 0], [w / 2, -h / 2, 0], [-w / 2, -h / 2, 0]);
    const m = new THREE.Mesh(q, k === 'work' ? new THREE.MeshBasicMaterial({ color: 0x060609 }) : await ledMaterial(k + (L ? 'L' : 'R')));
    m.name = 'LED_' + (k === 'work' ? (L ? 'work0' : 'work1') : k + (L ? 'L' : 'R')); p.add(m);
    if (k === 'work') wallPanels.push({ mesh: m, w, h });
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, h + 0.9, 0.7), L ? frameL : dark); back.position.z = -0.45; p.add(back);
    if (!L) { // polámané čierne plechy presahujú okraj LED (nikdy cez text: najviac 0.45 m)
      const per = 2 * (w + h);
      for (let d = 0.5; d < per; d += uni(Rn, 1.4, 3.2)) {
        const [ex, ey, a] = d < w ? [d - w / 2, h / 2, 0] : d < w + h ? [w / 2, h / 2 - (d - w), -Math.PI / 2] : d < 2 * w + h ? [w / 2 - (d - w - h), -h / 2, Math.PI] : [-w / 2, -h / 2 + (d - 2 * w - h), Math.PI / 2];
        const b = uni(Rn, 0.8, 2), sh = new THREE.ShapeGeometry(new THREE.Shape([[-b, uni(Rn, 0.3, 0.8)], [uni(Rn, -0.4, 0.4), uni(Rn, 0.7, 1.7)], [b, uni(Rn, 0.2, 0.7)], [uni(Rn, -0.5, 0.5), -uni(Rn, 0.1, 0.45)]].map((v) => new THREE.Vector2(...v))));
        sh.rotateZ(a); sh.translate(ex, ey, uni(Rn, 0.1, 0.35)); sh.applyMatrix4(new THREE.Matrix4().makeRotationZ(p.rotation.z)); sh.translate(p.position.x, p.position.y, p.position.z);
        plate.push(sh);
      }
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(plate), new THREE.MeshStandardMaterial({ color: 0x1d1210, roughness: 0.75, metalness: 0.5, side: THREE.DoubleSide })));

  // --- PIXELOVÉ LINKY
  const cold = [], hot = [];
  const ring = (a0, a1, r, z) => Array.from({ length: 41 }, (_, i) => { const a = deg(a0 + (a1 - a0) * i / 40); return [Math.cos(a) * r, CY + Math.sin(a) * r, z]; });
  cold.push(tube(ring(91, 250, R + 0.9, LED_Z + 1.1), 0.17, 0.1));
  [[-62, -41], [-39, -14], [-12, 9], [11, 33], [35, 58], [60, 89]].forEach(([a, b], i) => hot.push(tube(ring(a, b, R + 0.9 + [0.2, 0.6, 0.2, 0.8, 0.4, 0.1][i], LED_Z + 1.3), 0.17, 0.13 * i)));
  // natrhnuté linky: od rozbitého okraja disku k črepom, VŽDY za LED (medzi stenou a LED)
  const lz = LED_Z - 1.6, CAM_Z = TF.mapY - TF.home.pos[2]; // koniec linky je z hlavného záberu presne za črepom
  for (let j = 0; j < 22; j++) {
    const a = deg(52 - j * 4.6), i = [0, 1, 1, 2, 1, 2, 3, 2, 3, 4, 3][j % 11], [tx, ty, tz] = tops.R[i], f = 0.97 - 0.8 * (j / 22) - 0.05 * Rn();
    const s = [Math.cos(a) * (R + 1.2), CY + Math.sin(a) * (R + 1.2), lz], e = [(tx - 1.2) * (CAM_Z - lz) / (CAM_Z - tz), RISE + (ty - RISE) * f];
    const mid = (t, sag) => [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t - sag * (e[0] - s[0]), lz];
    hot.push(tube([s, mid(0.3, 0.05 + 0.04 * Rn()), mid(0.62, 0.05 + 0.04 * Rn()), mid(0.88, 0.02), [e[0], e[1], lz]], 0.15, Rn()));
  }
  g.add(new THREE.Mesh(mergeGeometries(cold), pixMat('#6f98f0', '#dfe8ff', 1.0, 0)));
  g.add(new THREE.Mesh(mergeGeometries(hot), pixMat('#ff2208', '#ff9040', 1.15, 1)));

  // --- OPAR: chladný vľavo, horúci vpravo (za LED, pred stenou)
  g.add(haze(-22, CY + 4, WALL_Z + 0.6, 110, 92, '#3f74d8', 0.34), haze(24, CY + 4, WALL_Z + 0.7, 110, 92, '#e0401a', 0.34));
  g.add(haze(-62, 9, WALL_Z + 0.8, 90, 40, '#5f8fe8', 0.26), haze(62, 9, WALL_Z + 0.9, 90, 40, '#ff3a12', 0.28));

  // --- MÓLO + B-stage (ako pôvodne)
  const RW = CONFIG.runway, dots = [];
  const runMat = std(0x4a3c44, 0.8, 0.05);
  const zB = TF.mapY - RW.bstageY, z0 = FRONT, z1 = zB - RW.bstageR * 0.7, H = DECK - 0.04;
  box(RW.halfWidth * 2, H, z1 - z0 + 0.5, runMat, 0, H / 2, (z0 + z1) / 2 - 0.25);
  const bst = new THREE.Mesh(new THREE.CylinderGeometry(RW.bstageR, RW.bstageR, H, 64), runMat); bst.position.set(0, H / 2 + 0.01, zB); g.add(bst);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(RW.bstageR + 1.1, RW.bstageR + 1.4, 1.4, 64), deckMat); step.position.set(0, 0.7, zB); g.add(step);
  for (let z = z0 + 1; z < z1; z += 3.4) for (const s of [-1, 1]) dots.push({ p: wpos(s * (RW.halfWidth - 0.25), DECK + 0.2, z), c: s < 0 ? '#dfe8ff' : '#ff9a60', k: 3 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; dots.push({ p: wpos(Math.cos(a) * (RW.bstageR - 0.2), DECK + 0.16, zB + Math.sin(a) * (RW.bstageR - 0.2)), c: Math.cos(a) < 0 ? '#dfe8ff' : '#ff9a60', k: 3 }); }
  // predná hrana decku: svetelná linka a bodky, chladné / horúce
  for (const s of [-1, 1]) {
    const c = s < 0 ? '#9dbcff' : '#ff5a20';
    box(HALF - RW.halfWidth, 0.1, 0.12, glowMat(c, 1.2), s * (HALF + RW.halfWidth) / 2, DECK - 0.7, FRONT + 0.05);
    for (let x = RW.halfWidth + 1; x < HALF; x += 2.6) dots.push({ p: wpos(s * x, DECK - 0.2, FRONT + 0.15), c, k: 1.5 });
    // hrana V: svetielka po celej dĺžke ramena
    for (let x = 5.2; x < 20.6; x += 0.62) dots.push({ p: wpos(s * x * KX, RISE + 0.12, Math.min(15.2, 5 + (x - 4.5) * 0.767) * KZ - 0.2), c: s < 0 ? '#e6eeff' : '#ff6a30', k: 1.6 });
  }
  for (const [x, y, z] of tops.L) for (const q of [-1.7, 1.7]) dots.push({ p: wpos(x + q, y + 1.1, z + 1.4), c: '#ffe9cc', k: 3.4 });
  for (const [x, y, z] of tops.R) for (const q of [-0.5, 0.5]) dots.push({ p: wpos(x + q, y + 0.4, z + 1), c: '#ffc890', k: 3 });

  // --- LÚČE
  const fixtures = [], geo = new THREE.ConeGeometry(1, 1, 20, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(Math.PI);
  const foot = new THREE.CylinderGeometry(1, 0.45, 1, 20, 1, true); foot.translate(0, 0.5, 0); // mäkké svetlo od reflektora pri zemi
  const cone = (x, y, z, c, r, len, op, G = geo) => { const b = new THREE.Mesh(G, beamMat(c, op)); b.position.set(x, y, z); b.scale.set(r, len, r); g.add(b); return b; };
  // svetlo pri pätách: krátke kužele po stĺpoch a črepoch a po hrane decku (nízko, pod LED)
  for (const s of ['L', 'R']) feet[s].forEach(([x, y, z], i) => { for (const q of [-1.5, 1.5]) cone(x + q, y + 0.2, z + 2.6, s === 'L' ? '#a9c6ff' : '#ff5a1c', 1.1, Math.min(15, POSTS[i][1] * 0.6), 0.1, foot).rotation.z = q * 0.03; });
  for (const s of [-1, 1]) for (let x = 12; x < HALF - 2; x += 5.6) cone(s * x, DECK, FRONT - 0.8, s < 0 ? '#7fa8ff' : '#ff4a14', 1.5, 5, 0.055, foot);
  const beam = (x, y, z, c, r, len, ud, op = 1) => { const b = cone(x, y, z, c, r, len, CONFIG.beamOpacity * op); b.userData = ud; fixtures.push(b); };
  // 8 beamov za stenou (vychádzajú až nad ňou), 10 z vrchov stĺpov a črepov smerom von
  const lampDots = [], X8 = [-74, -60, -46, -32, 32, 46, 60, 74];
  X8.forEach((x) => {
    lampDots.push({ p: wpos(x, TRUSS_Y + 1, WALL_Z - 2), c: '#000000', k: 0 });
    beam(x, TRUSS_Y - 1.5, WALL_Z - 2.2, x < 0 ? '#cfe0ff' : '#ffb27a', 2, 135, { x: uni(Rn, -0.35, 0.35), z: uni(Rn, -0.2, 0.05), ph: uni(Rn, 0, 6.28), sp: uni(Rn, 0.12, 0.3) }, 0.8);
  });
  for (const s of ['L', 'R']) tops[s].forEach(([x, y, z], i) => beam(x, y + 0.6, z, s === 'L' ? '#eaf1ff' : '#ff6a3a', s === 'L' ? 2.1 : 1.5, 110 - i * 8,
    { x: (s === 'L' ? 1 : -1) * (0.1 + i * 0.13), z: 0.05, ph: i * 0.8, sp: 0.35, low: true }, s === 'L' ? 1.9 : 1.6));
  // lasery z vrchov: vľavo azúrové, vpravo fialové vejáre; pri otvorenom pulte zhasnú (ten má vlastné)
  const lasers = new THREE.Group(); g.add(lasers);
  const LK = { L: 0.17, R: 0.22 }, laserMat = { L: beamMat('#19c8ff', LK.L), R: beamMat('#c030ff', LK.R) }, fans = [];
  for (const s of ['L', 'R']) tops[s].forEach(([x, y, z], i) => {
    const f = new THREE.Group(); f.position.set(x, y + 0.5, z - 0.6); lasers.add(f); fans.push({ f, i, d: s === 'L' ? 1 : -1 });
    for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(geo, laserMat[s]); b.scale.set(0.42, 125, 0.42); b.rotation.z = (j / 4 - 0.5) * 0.85; f.add(b); }
  });

  // 22 lámp: 14 na rampe, 8 po hornom okraji disku
  const truss = [];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) truss.push({ p: [s * (30 + i * 8.8), TRUSS_Y - 1.4, -(WALL_Z + 2.4)], base: 0 });
  for (let i = 0; i < 8; i++) { const a = deg(155 - i * 130 / 7); truss.push({ p: [Math.cos(a) * (R + 2.2), CY + Math.sin(a) * (R + 2.2), -LED_Z], base: Math.PI / 2 - a }); }
  const trussDots = truss.map(({ p }) => ({ p: wpos(p[0], p[1], -p[2]), c: p[0] < 0 ? '#dfe8ff' : '#ff9a5a', k: 2.8 }));
  for (const { p } of truss.slice(0, 14)) box(1.2, 1.3, 1.1, black, p[0], p[1] + 0.5, -p[2]);

  // --- skutočné svetlá (rovnaký počet ako pôvodný stage: 3 na dav, mólo, DJ)
  const wash = [['#9fbcff', -60], ['#ff9a70', 0], ['#ff3a1c', 60]].map(([c, x]) => {
    const s = new THREE.SpotLight(c, 0.28e5, 280, 0.55, 0.8, 2);
    s.position.set(x, 55, -CONFIG.mainStageFrontY - 10); s.target.position.set(x * 4 / 3, 0, -CONFIG.mainStageFrontY + 150);
    scene.add(s, s.target); return s;
  });
  const spot = (c, i, p, q, a) => { const s = new THREE.SpotLight(c, i, 0, a, 0.7, 2); s.position.set(...p); s.target.position.set(...q); g.add(s, s.target); return s; };
  const runLight = spot('#ffe0c8', 9000, [0, 54, FRONT + 15], [0, DECK, FRONT + 26], 0.5);
  const djLight = spot('#fff0e0', 900, [0, 34, 34], [0, RISE + 3, 4], 0.24);

  for (const m of new Set(boxes.map((b) => b.material))) {
    g.add(new THREE.Mesh(mergeGeometries(boxes.filter((b) => b.material === m).map((b) => { b.updateMatrix(); return b.geometry.applyMatrix4(b.matrix); })), m));
  }
  scene.add(g, glowPoints(dots, 0.95));
  const lamps = glowPoints([...lampDots, ...trussDots], 1.2);
  scene.add(lamps);

  const base = wash.map((l) => l.intensity);
  return {
    group: g, wallPanels, fixtures, lamps, wash: [...wash, runLight, djLight],
    // polohy pre svetelný pult (lightshow.js); [x, výška, hĺbka od publika]
    show: {
      k: 1.6,
      beams: [-67, -53, -39, -27, 27, 39, 53, 67].map((x) => [x, TRUSS_Y - 0.5, -WALL_Z + 2.2]),
      truss,
      laser: (s, j) => [s * 34 + j * 0.5, TRUSS_Y + 1, -WALL_Z + 1],
      blind: [...tops.L, ...tops.R, [-30, TRUSS_Y + 2, WALL_Z], [30, TRUSS_Y + 2, WALL_Z]].map(([x, y, z]) => [x, y + 0.8, -z - 1.5]),
      ambient(k) { lasers.visible = k > 0.002; laserMat.L.uniforms.uOpacity.value = LK.L * k; laserMat.R.uniforms.uOpacity.value = LK.R * k; },
    },
    update(t) {
      time.value = t;
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * (u.low ? 0.08 : 0.12);
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.7 + u.ph * 1.3) * (u.low ? 0.08 : 0.22);
      }
      for (const { f, i, d } of fans) { f.rotation.z = d * (0.12 + 0.1 * i) + Math.sin(t * 0.22 + i * 0.9) * 0.16; f.rotation.x = 0.1 + Math.sin(t * 0.17 + i) * 0.12; }
      // stage berie farbu svetla na dav, takže ho pult prefarbí tiež
      [up.L, up.C, up.R].forEach((u, i) => u.value.copy(wash[i].color).multiplyScalar((i === 1 ? 0.4 : 1) * Math.min(1.3, wash[i].intensity / base[i])));
    },
  };
}
