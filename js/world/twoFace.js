// HLAVNÝ STAGE „TWO-FACE“ (návrh Adam): ľavá strana čistá (stĺpy, celý disk), pravá spálená (črepy, rozbitý disk, natrhnuté linky).
// Model: assets/models/two_face.glb (export zo StageCraft projektu, metre, +z k publiku). Pôdorys = V v šírke pôvodného stageu (173 m): DJ vzadu v strede,
// ramená idú dopredu k divákom a dav stojí aj medzi nimi (crowd.js -> inV). Svetelné steny a LED sú natočené s ramenami (WING).
// každý kus modelu má vlastnú mierku a miesto (POSTS, LED). Motív: ĽAVÁ = PORIADOK (rovné rady pixelových tyčí, kružnice),
// PRAVÁ = CHAOS (tie isté tyče polámané, LED roztrieštené, oheň, iskry, láva v decku).
// ŽIADNE SVETLO CEZ LED: beamy sú za stenou alebo na vrchu stĺpov a mieria hore; linky idú nad LED alebo za nimi.
// Prepínač medzi týmto a pôvodným stageom: config.js -> mainStage.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { ledMaterial, quad, DISC_R, ABOUT } from './led.js';
import { rng, uni, glowMat, beamMat, ver } from '../util.js';
import { glowPoints, radialTexture } from './glow.js';

const TF = CONFIG.twoFace;
const FRONT = TF.mapY - CONFIG.mainStageFrontY; // konce ramien V (lokálne z, + k publiku)
const [KX, KY, KZ] = TF.riser;        // mierka Adamovho decku v tvare V
const RISE = 1.2 * KY;                // výška decku; na ňom stoja stĺpy, črepy a DJ
const CY = TF.discY, R = DISC_R, DS = R / 7.45; // disk v modeli má LED polomer 7.45 a stred vo výške 9.1
const LED_Z = -3, WALL_Z = -10;
// čo stojí na jednej strane (x zrkadlovo): stĺpy/črepy [x, výška, číslo modelu] a LED [stred x, šírka, y0, y1]
const POSTS = [[36, 40, 1], [51.5, 32, 1], [69.5, 24.5, 2], [75, 17.5, 3], [80.3, 11, 4]];
const MODEL_H = { 1: 10, 2: 8, 3: 6.1, 4: 4.3 };
const LED = { skills: [46.1, 10.6, 8.4, 29.6], work: [63.6, 15.6, 9.6, 20.4], frieze: [63.6, 15.6, 21.8, 24.4] };
const postZ = (x) => (3.8 + (x / KX - 9.6) * 0.955) * KZ; // stred ramena V
// KRÍDLA: svetelné steny a LED stoja rovnobežne s ramenom V; začínajú pri disku (WX, WZ) a vonkajší koniec ide dopredu
const WX = 31, WZ = -4, TAN = 0.955 * KZ / KX, WING = Math.atan(TAN), COS = Math.cos(WING);
const wingZ = (x) => WZ + Math.max(0, Math.abs(x) - WX) * TAN; // rovina LED v mieste x
// predná hrana V (polovica): stred, ohyb, vnútorný a vonkajší roh ramena
const EDGE = [[0, 5], [4.5, 5], [17.8, 15.2], [21, 11.5]].map(([x, z]) => [x * KX, z * KZ]);
const along = (step, fn) => { for (let k = 0; k < 3; k++) { const [a, b] = [EDGE[k], EDGE[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / step); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; fn(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0]), k); } } };
// obrys svetelnej steny za LED: od disku klesá von; vľavo pravidelné schody, vpravo potrhaný
const slope = (x) => 46 - (x - 30) * 0.56;
const stepTop = (x) => slope(30 + Math.floor((x - 30) / 9.6) * 9.6 + 4);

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

// roztrieštenie obdĺžnika w × h: Voronoi z pár bodov, medzi kusmi čierne praskliny; jedna geometria, UV celého obrazu
function shatter(w, h, n, gap, Rn, spread = 0.05) {
  const seeds = Array.from({ length: n }, () => [uni(Rn, -w / 2, w / 2), uni(Rn, -h / 2, h / 2)]), pos = [], uv = [];
  seeds.forEach((c, i) => {
    let poly = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    seeds.forEach((d, j) => { // orezanie polrovinou bližšou k c, posunutou o pol praskliny
      if (i === j) return;
      const nx = d[0] - c[0], ny = d[1] - c[1], L = Math.hypot(nx, ny), k = (d[0] ** 2 + d[1] ** 2 - c[0] ** 2 - c[1] ** 2) / 2 / L - gap / 2;
      const D = (p) => (p[0] * nx + p[1] * ny) / L - k, out = [];
      poly.forEach((p, a) => { const q = poly[(a + 1) % poly.length], dp = D(p), dq = D(q); if (dp <= 0) out.push(p); if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
      poly = out;
    });
    if (poly.length < 3) return;
    const ox = c[0] * spread, oy = c[1] * spread, a = uni(Rn, -0.02, 0.02); // kusy sa rozleteli od stredu
    const P = poly.map(([x, y]) => { const dx = x - c[0], dy = y - c[1]; return [c[0] + ox + dx - dy * a, c[1] + oy + dy + dx * a]; });
    for (let k = 1; k < poly.length - 1; k++) for (const m of [0, k, k + 1]) { pos.push(P[m][0], P[m][1], 0); uv.push(poly[m][0] / w + 0.5, poly[m][1] / h + 0.5); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

// nasvietenie zospodu bez skutočných svetiel (tie stoja výkon v každom pixeli scény): farba slabne s výškou
const up = { L: { value: new THREE.Color() }, R: { value: new THREE.Color() }, C: { value: new THREE.Color() } };
function uplit(src, col, k, h, y0 = RISE, dark = 0.3, rim = 0) {
  const m = src.clone(); m.color.multiplyScalar(dark); m.roughness = Math.max(m.roughness, 0.8); m.metalness = Math.min(m.metalness, 0.15); // tmavá konštrukcia, tvar kreslí svetlo zospodu
  m.onBeforeCompile = (s) => {
    s.uniforms.uUp = col; s.uniforms.uUpK = { value: new THREE.Vector3(k / dark, y0, h) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uUp; uniform vec3 uUpK;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float fall = exp(-max(vWp.y - uUpK.y, 0.0) / uUpK.z);
        totalEmissiveRadiance += diffuseColor.rgb * uUp * uUpK.x * (0.035 + 0.965 * fall) * (0.12 + 0.88 * pow(clamp(wn.z * 0.45 + 0.35 - wn.x * 0.35 - wn.y * 0.3, 0.0, 1.0), 1.6))
          + uUp * ${rim.toFixed(2)} * pow(max(0.0, 1.0 - abs(dot(normalize(vViewPosition), normal))), 2.5);`);
  };
  m.customProgramCacheKey = () => 'tf-uplit' + rim;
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

// OHEŇ: žeravé praskliny (GLSL), spoločné pre disk aj mólo
const FIRE = `
  float tfH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float tfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tfH(i), tfH(i + vec2(1,0)), f.x), mix(tfH(i + vec2(0,1)), tfH(i + vec2(1,1)), f.x), f.y); }
  vec3 tfFire(vec2 p, float t){
    vec2 q = p * 0.13 + vec2(0.0, -t * 0.05);
    q += 1.5 * vec2(tfN(q * 1.1 + vec2(3.0, t * 0.07)), tfN(q * 1.1 + vec2(17.0, -t * 0.06)));
    float a = max(0.0, 1.0 - abs(tfN(q * 1.7) - 0.5) * 2.0), b = max(0.0, 1.0 - abs(tfN(q * 4.1 + 9.0) - 0.5) * 2.0);
    float v = pow(a, 11.0) + 0.45 * pow(b, 14.0) * a, big = 0.35 + 0.65 * tfN(p * 0.07 + vec2(0.0, -t * 0.12));
    v *= 0.5 + big;
    return vec3(0.055, 0.008, 0.004) + vec3(1.0, 0.07, 0.012) * smoothstep(0.02, 0.6, v) * 0.9 + vec3(0.75, 0.34, 0.05) * smoothstep(0.35, 1.1, v) + vec3(0.35, 0.4, 0.25) * smoothstep(0.95, 1.5, v);
  }`;
// pohyblivá grafika disku pod textami: vľavo pokojné kružnice bežia von, vpravo oheň
function discGraphics(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;' + FIRE)
      .replace('#include <map_fragment>', `
        vec4 txt = texture2D(map, vMapUv);
        vec2 dp = (vMapUv - 0.5) * ${(2 * R).toFixed(1)};
        float rr = length(dp), px = fwidth(rr) + 0.02;
        vec3 bg;
        if (dp.x < 0.0) {
          float w = fract((rr - uT * 0.55) / 3.4) - 0.5, wave = 0.5 + 0.5 * sin(rr * 0.33 - uT * 0.8);
          float line = smoothstep(0.075 + px * 0.15, 0.03, abs(w)), soft = exp(-w * w * 26.0);
          float ray = smoothstep(0.96, 1.0, cos(atan(dp.y, dp.x) * 48.0)) * smoothstep(8.0, 26.0, rr);
          bg = vec3(0.006, 0.02, 0.07) + vec3(0.05, 0.2, 0.85) * soft * (0.18 + 0.65 * wave) + vec3(0.55, 0.78, 1.0) * line * (0.18 + 0.85 * wave) + vec3(0.1, 0.25, 0.6) * ray * 0.35;
        } else bg = tfFire(dp, uT) * 1.25;
        bg *= mix(0.1, 1.0, smoothstep(8.0, 19.0, length((dp - vec2(0.0, -17.0)) * vec2(1.0, 0.85)))); // tieň za sochou, nech je čitateľná
        diffuseColor.rgb *= mix(bg, txt.rgb, txt.a > 0.5 ? smoothstep(0.5, 0.86, txt.a) * 0.12 + 0.88 : 0.0);
        diffuseColor.a = 1.0;`);
  };
  mat.customProgramCacheKey = () => 'tf-disc';
  return mat;
}
// deck V: ľavá polovica svetlý mramor so svetelnými pásmi, pravá láva v čiernom kameni
const deckMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: time },
  vertexShader: 'varying vec3 vL; varying vec3 vN; void main(){ vL = (modelMatrix * vec4(position, 1.0)).xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vL, 1.0); }',
  fragmentShader: `varying vec3 vL; varying vec3 vN; uniform float uT; ${FIRE}
    void main(){
      bool top = vN.y > 0.5; vec2 p = top ? vec2(vL.x, vL.z) : vec2(vL.x * 1.1 + vL.z * 0.3, vL.y);
      vec3 c;
      if (vL.x < 0.0) {
        float run = pow(0.5 + 0.5 * sin(vL.x * 0.12 - uT * 0.9), 4.0), l = smoothstep(0.44, 0.49, abs(fract((vL.z - vL.x * 0.6) / 3.4) - 0.5));
        float vein = pow(max(0.0, 1.0 - abs(tfN(p * 0.35 + 3.0 * tfN(p * 0.18)) - 0.5) * 2.0), 7.0);
        c = (top ? vec3(0.05, 0.075, 0.14) : vec3(0.02, 0.035, 0.08)) * (0.7 + 1.2 * vein) + (top ? vec3(0.2, 0.42, 1.0) * l * (0.12 + 0.7 * run) : vec3(0.05, 0.14, 0.5) * smoothstep(0.0, 6.0, vL.y) * (0.25 + run));
      } else c = tfFire(p * 2.4, uT) * (top ? 0.8 : 0.95);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
// iskry nad spálenou stranou, za LED (jeden Points, pohyb v shaderi)
function embers(Rn, n = 520) {
  const p = [], q = [];
  for (let i = 0; i < n; i++) { const x = 22 + Math.pow(Rn(), 0.8) * 60; p.push(x, uni(Rn, 0, 1), wingZ(x) - uni(Rn, 1.8, 4.5)); q.push(Rn(), uni(Rn, 0.5, 1.5)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uT: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aQ; uniform float uT; varying float vA;
      void main(){ float l = fract(position.y + uT * 0.045 * aQ.y); vec3 p = vec3(position.x + sin(uT * 0.7 * aQ.y + aQ.x * 40.0) * (1.0 + 4.0 * l)  + 3.0 * l * l, 5.0 + l * (58.0 - position.x * 0.35), position.z);
        vA = smoothstep(0.0, 0.08, l) * (1.0 - l) * (0.55 + 0.45 * sin(uT * 3.0 + aQ.x * 90.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = max(1.5, 420.0 * (0.5 + aQ.x) / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(2.6, 0.75, 0.14) * vA * pow(max(0.0, 1.0 - d), 1.6), 1.0); }',
  }));
  m.frustumCulled = false; return m;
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
  const black = std(0x0b0b0e, 0.85, 0.2), dark = std(0x17171c, 0.8, 0.3);

  // --- KRÍDLA: za LED tmavá stena, ktorej obrys klesá od disku von (vľavo schody, vpravo potrhaná)
  const wing = {};
  for (const s of [-1, 1]) { const w = wing[s] = new THREE.Group(); w.position.set(s * WX, 0, WZ); w.rotation.y = -s * WING; g.add(w); }
  const LX = (x) => (x - WX) / COS; // x v metroch stageu -> vzdialenosť po krídle
  const wallL = [[0, 0]], wallR = [[0, 0], [0, slope(WX)]];
  for (let x = 30; x < 87; x += 9.6) wallL.push([-LX(Math.max(WX, x)), stepTop(x)], [-LX(Math.min(87.6, x + 9.6)), stepTop(x)]);
  for (let x = 32; x < 87; x += 3.2) wallR.push([LX(x + uni(Rn, -0.8, 0.8)), slope(x) + (Math.round(x / 3.2) % 2 ? uni(Rn, 0, 5) : -uni(Rn, 1, 5))]);
  wallL.push([-LX(87.6), 0]); wallR.push([LX(88), 9], [LX(87), 0]);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.9, side: THREE.DoubleSide });
  [wallL, wallR].forEach((w, i) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(w.map((p) => new THREE.Vector2(...p))), { depth: 1, bevelEnabled: false }), wallMat); m.position.z = -6.5; wing[i ? 1 : -1].add(m); });
  box(WX * 2 + 6, 38, 1, wallMat, 0, 19, WALL_Z - 1);
  // subwoofery na zemi pred hranou V
  along(5.2, (x, z, a, k) => { if (k < 2) for (const s of [-1, 1]) box(5.4, 2.2, 1.6, black, s * x, 1.1, z + 1.4).rotation.y = -s * a; });

  // --- MODEL: materiály podľa strany, každý kus na svoje miesto
  const cache = new Map();
  const side = (m, n) => { // L = čistá, R = spálená, C = stred
    const s = /clean|column|flowing/i.test(n) ? 'L' : /burnt|shard|folded/i.test(n) ? 'R' : 'C';
    const part = /^Deck/.test(n) ? 'd' : /^Disc/.test(n) ? 'o' : /^(Column|Shard)/.test(n) ? 'p' : 'c', key = m.name + s + part;
    if (!cache.has(key)) {
      const glow = { d: 0.3, o: 0.3, p: s === 'L' ? 1.0 : 0.8, c: s === 'L' ? 0.95 : 0.4 }[part], h = { d: 6, o: 16, p: 11, c: 24 }[part];
      let r;
      if (m.name === 'Oxblood') r = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a12').multiplyScalar(part === 'p' ? 1.25 : 0.25), toneMapped: false, side: THREE.DoubleSide });
      else if (s === 'L') r = uplit(m, up.L, glow * 1.15, h, part === 'd' ? 0 : RISE, 0.22, part === 'c' ? 0.5 : part === 'p' ? 0.22 : 0);
      else if (s === 'R') r = uplit(m, up.R, glow * (m.name === 'Burnt copper' ? 1.2 : 2.6), h, part === 'd' ? 0 : RISE, 0.6, part === 'c' ? 0.25 : part === 'p' ? 0.3 : 0);
      else r = uplit(m, up.C, 0.4, h, RISE, 0.4);
      cache.set(key, r);
    }
    return cache.get(key);
  };
  const deckGlow = deckMat(), src = {}, edgeHot = new THREE.LineBasicMaterial({ color: new THREE.Color('#ff8a3a').multiplyScalar(2.2), toneMapped: false });
  for (const o of [...gltf.scene.children]) {
    const n = o.userData.name ?? o.name;
    if (/^LED wall|^Torn line|^Stairs/.test(n)) continue; // LED, linky aj schody sa riešia nižšie
    o.traverse((c) => { if (c.isMesh) c.material = side(c.material, n); });
    const p = o.position, C = TF.centre;
    if (/^(Column|Shard)/.test(n)) { src[n] = o; continue; }
    if (/^Disc/.test(n)) { o.scale.set(DS, DS, DS); p.set(p.x * DS, CY + (p.y - 9.1) * DS, LED_Z + (p.z + 0.9) * DS - (/burnt/.test(n) ? 1.9 : 0.2)); }
    else if (/^Deck/.test(n)) { o.scale.set(KX, KY, KZ); p.set(0, 0, 0); o.traverse((c) => { if (c.isMesh && c.material.name !== 'Oxblood') c.material = deckGlow; }); }
    else { o.scale.setScalar(C); p.set(p.x * C, RISE + (p.y - 1.2) * C, p.z * C + 2.4);
      if (/folded/.test(n)) o.traverse((c) => { // hrany pokrčenej polovice: laserový mapping
        if (!c.isMesh || c.userData.e) return; const e = new THREE.LineSegments(new THREE.EdgesGeometry(c.geometry, 24), edgeHot); e.userData.e = 1; o.add(e); e.position.copy(c === o ? new THREE.Vector3() : c.position);
      }); }
    g.add(o);
  }
  const tops = { L: [], R: [] }, feet = { L: [], R: [] };
  for (const s of ['L', 'R']) for (const [x0, h, mi] of POSTS) {
    const sx = s === 'L' ? -1 : 1, o = src[`${s === 'L' ? 'Column' : 'Shard'} ${mi}`].clone(), z = postZ(x0);
    const w = 2.7 - Math.max(0, x0 - 60) * 0.028, x = x0 - (s === 'R' ? 0.6 : 0); // črepy sa nakláňajú von, preto stoja bližšie k stredu
    o.scale.set(w, h / MODEL_H[mi], w); o.position.set(sx * x, RISE, z); g.add(o);
    tops[s].push([sx * x + (s === 'R' ? 0.9 * w : 0), RISE + h * (s === 'R' ? 1.03 : 1), z]); feet[s].push([sx * x, RISE, z]);
  }

  // --- LED DISK: ľavá polovica celá, pravá z kusov; všetko jeden obraz (led.js -> 'disc')
  const led = new THREE.Group(); led.position.set(0, CY, LED_Z); g.add(led);
  const mat = discGraphics(await ledMaterial('disc'));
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
  const hit = new THREE.Mesh(quad([-aw, at, 2], [aw, at, 2], [aw, ab, 2], [-aw, ab, 2]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  hit.visible = false; hit.name = 'LED_center'; hit.userData.stop = 'about'; hit.userData.pan = { x: 50, y: 6, down: 32 };
  led.add(hit);

  // --- BOČNÉ LED: skilly, stena projektov, vlys. Vľavo rovné, vpravo potlčené a pootočené
  const wallPanels = [], frameL = std(0x8f97a8, 0.5, 0.4), plate = [];
  for (const s of [-1, 1]) for (const [k, [cx, w, y0, y1]] of Object.entries(LED)) {
    const h = y1 - y0, L = s < 0, p = new THREE.Group();
    p.position.set(s * LX(cx), (y0 + y1) / 2, 0); if (!L) p.rotation.z = { skills: -0.012, work: 0.014, frieze: -0.022 }[k];
    wing[s].add(p);
    const q = quad([-w / 2, h / 2, 0], [w / 2, h / 2, 0], [w / 2, -h / 2, 0], [-w / 2, -h / 2, 0]);
    const m = new THREE.Mesh(L ? q : shatter(w, h, { work: 13, skills: 1, frieze: 1 }[k], 0.24, Rn, { work: 0.07, skills: 0, frieze: 0 }[k]), k === 'work' ? new THREE.MeshBasicMaterial({ color: 0x060609 }) : await ledMaterial(k + (L ? 'L' : 'R')));
    m.name = 'LED_' + (k === 'work' ? (L ? 'work0' : 'work1') : k + (L ? 'L' : 'R')); p.add(m);
    if (k === 'work' && !L) { // klik do praskliny medzi kusmi je tiež klik na stenu
      const solid = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.raycast = (ray, out) => { solid.matrixWorld.copy(m.matrixWorld); const hits = []; solid.raycast(ray, hits); for (const h2 of hits) out.push({ ...h2, object: m }); };
    }
    if (k === 'work') wallPanels.push({ mesh: m, w, h });
    if (L || k !== 'work') { const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, h + 0.9, 0.7), L ? frameL : dark); back.position.z = -0.45; p.add(back); }
    if (!L && k !== 'work') { // polámané čierne plechy presahujú okraj LED (nikdy cez text: najviac 0.45 m)
      const per = 2 * (w + h);
      for (let d = 0.5; d < per; d += uni(Rn, 1.4, 3.2)) {
        const [ex, ey, a] = d < w ? [d - w / 2, h / 2, 0] : d < w + h ? [w / 2, h / 2 - (d - w), -Math.PI / 2] : d < 2 * w + h ? [w / 2 - (d - w - h), -h / 2, Math.PI] : [-w / 2, -h / 2 + (d - 2 * w - h), Math.PI / 2];
        const b = uni(Rn, 0.8, 2), sh = new THREE.ShapeGeometry(new THREE.Shape([[-b, uni(Rn, 0.3, 0.8)], [uni(Rn, -0.4, 0.4), uni(Rn, 0.7, 1.7)], [b, uni(Rn, 0.2, 0.7)], [uni(Rn, -0.5, 0.5), -uni(Rn, 0.1, 0.45)]].map((v) => new THREE.Vector2(...v))));
        sh.rotateZ(a); sh.translate(ex, ey, uni(Rn, 0.1, 0.35)); sh.applyMatrix4(new THREE.Matrix4().makeRotationZ(p.rotation.z)); sh.translate(p.position.x, p.position.y, p.position.z);
        plate.push(sh);
      }
    }
  }
  wing[1].add(new THREE.Mesh(mergeGeometries(plate), new THREE.MeshStandardMaterial({ color: 0x1d1210, roughness: 0.75, metalness: 0.5, side: THREE.DoubleSide })));

  // --- PIXELOVÉ LINKY
  const cold = [], hot = [], fins = [], finsR = [];
  const ring = (a0, a1, r, z) => Array.from({ length: 41 }, (_, i) => { const a = deg(a0 + (a1 - a0) * i / 40); return [Math.cos(a) * r, CY + Math.sin(a) * r, z]; });
  cold.push(tube(ring(90.6, 246, R + 1.1, LED_Z + 1.4), 0.34, 0.1), tube(ring(90.6, 244, R + 2.6, LED_Z + 1.2), 0.16, 0.4));
  [[-60, -41], [-38, -16], [-12, 9], [12, 33], [37, 58], [62, 89.4]].forEach(([a, b], i) => { hot.push(tube(ring(a, b, R + [1.2, 2.2, 1.4, 2.8, 1.6, 1.1][i], LED_Z + 1.6), 0.3, 0.13 * i)); });
  // svetelné steny z pixelových tyčí: vľavo dokonalý rad, vpravo tie isté tyče polámané a rozhádzané
  const bar = (a, b, rad, seed) => { const c = new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), L = c.getLength(), q = new THREE.TubeGeometry(c, 1, rad, 4), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L); q.setAttribute('aS', new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(seed), 1)); return q; };
  for (let x = 32; x < 87; x += 1.6) { // v súradniciach krídla
    const l = LX(x), b = -4.8;
    fins.push(bar([-l, 0.5, b], [-l, stepTop(x) + 1.2, b], 0.17, x * 0.012));
    const top = slope(x) + uni(Rn, -5, 7), br = uni(Rn, 0.35, 0.8), lean = uni(Rn, -0.09, 0.16), y1 = RISE - 1 + (top - RISE) * br, dx = lean * (y1 - RISE);
    finsR.push(bar([l, 0.5, b], [l + dx, y1, b + 0.2], 0.13, Rn()));
    if (Rn() < 0.8) { const l2 = lean + uni(Rn, -0.5, 0.65), len = (top - y1) * uni(Rn, 0.6, 1.1); finsR.push(bar([l + dx + uni(Rn, -0.5, 0.9), y1 + 0.5, b + 0.6], [l + dx + Math.sin(l2) * len, y1 + 0.5 + Math.cos(l2) * len, b + 1], 0.13, Rn())); }
  }
  // NATRHNUTÉ LINKY: vytrhnuté z disku. Horný zväzok letí vysoko nad LED k hrotom črepov, spodný ide za LED (nikdy pred text)
  const lz = LED_Z - 1.6, CAM_Z = TF.mapY - TF.home.pos[2], backZ = (x) => (x < WX ? lz : wingZ(x) - 2.2); // koniec linky je z hlavného záberu presne za črepom
  for (let j = 0; j < 20; j++) {
    const i = [0, 1, 0, 2, 1, 3, 0, 2, 4, 1][j % 10], [tx, ty, tz] = tops.R[i], a = deg(66 - j * 2.9), f = 0.99 - 0.09 * Rn();
    const s = [Math.cos(a) * (R - 2 * Rn()), CY + Math.sin(a) * (R - 2 * Rn()), LED_Z + 2.4], e = [tx - 0.4, RISE + (ty - RISE) * f, tz + 1.6], over = 2 + 5 * Rn();
    const mid = (t) => s.map((v, k) => v + (e[k] - v) * t + (k === 1 ? over * Math.sin(Math.PI * t) * (1 - t * 0.6) : 0));
    hot.push(tube([s, mid(0.25), mid(0.5), mid(0.75), e], 0.2 + 0.1 * Rn(), Rn()));
  }
  for (let j = 0; j < 20; j++) {
    const a = deg(6 - j * 3), i = [0, 1, 2, 1, 3, 2, 4, 3][j % 8], [tx, ty, tz] = tops.R[i], f = 0.8 - 0.65 * (j / 20);
    const s = [Math.cos(a) * (R + 0.5), CY + Math.sin(a) * (R + 0.5), lz], q = (tx - 1.2) / (CAM_Z - tz), e = [q * (CAM_Z - WZ + 2.2 + WX * TAN) / (1 + q * TAN), RISE + (ty - RISE) * f];
    const sag = 0.06 + 0.05 * Rn(), mid = (t) => { const x = s[0] + (e[0] - s[0]) * t; return [x, s[1] + (e[1] - s[1]) * t - sag * Math.sin(Math.PI * t) * (e[0] - s[0]), backZ(x)]; };
    hot.push(tube([s, ...[0.15, 0.3, 0.45, 0.6, 0.8, 1].map(mid)], 0.2, Rn()));
  }
  g.add(new THREE.Mesh(mergeGeometries(cold), pixMat('#5f92ff', '#e8f0ff', 1.5, 0)), new THREE.Mesh(mergeGeometries(hot), pixMat('#ff1e06', '#ffa050', 1.5, 1)));
  wing[-1].add(new THREE.Mesh(mergeGeometries(fins), pixMat('#3a72ff', '#dfeaff', 1.1, 0))); wing[1].add(new THREE.Mesh(mergeGeometries(finsR), pixMat('#ff2206', '#ff8a30', 1.3, 1)));
  g.add(embers(Rn));

  // --- OPAR: chladný vľavo, horúci vpravo (za LED, pred stenou)
  g.add(haze(-34, CY + 6, WALL_Z - 2, 190, 150, '#2f66e0', 0.42), haze(36, CY + 6, WALL_Z - 2.1, 190, 150, '#e83a12', 0.46));
  wing[-1].add(haze(-30, 10, -5.2, 100, 46, '#4f86f0', 0.24)); wing[1].add(haze(30, 10, -5.2, 100, 46, '#ff3a12', 0.24));

  // --- HRANA V: svetelná linka a bodky po celej prednej hrane, chladné / horúce
  const dots = [], flares = [];
  for (const s of [-1, 1]) {
    const edgeMat = glowMat(s < 0 ? '#a9c6ff' : '#ff5a20', 1.5);
    for (let k = 0; k < 3; k++) {
      const [a, b] = [EDGE[k], EDGE[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      box(L, 0.28, 0.16, edgeMat, s * (a[0] + b[0]) / 2, RISE - 0.25, (a[1] + b[1]) / 2 + 0.12).rotation.y = -s * Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
    along(2.5, (x, z) => dots.push({ p: wpos(s * x, RISE + 0.2, z - 0.3), c: s < 0 ? '#e6eeff' : '#ff7a3a', k: 2.4 }));
  }
  for (const [x, y, z] of tops.L) for (const q of [-2.3, -1.3, 1.3, 2.3]) flares.push({ p: wpos(x + q, y + 0.9, z + 2.2), c: '#fff0d8', k: 1.3 });
  for (const [x, y, z] of tops.R) for (const q of [[-0.6, 0], [0.6, 0], [-0.6, 1.2], [0.6, 1.2]]) flares.push({ p: wpos(x + q[0], y + q[1], z + 1.6), c: '#ffb070', k: 1.2 });

  // --- LÚČE
  const fixtures = [], geo = new THREE.ConeGeometry(1, 1, 20, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(Math.PI);
  const foot = new THREE.CylinderGeometry(1, 0.45, 1, 20, 1, true); foot.translate(0, 0.5, 0); // mäkké svetlo od reflektora pri zemi
  const cone = (x, y, z, c, r, len, op, G = geo) => { const b = new THREE.Mesh(G, beamMat(c, op)); b.position.set(x, y, z); b.scale.set(r, len, r); g.add(b); return b; };
  // svetlo pri pätách: krátke kužele po stĺpoch a črepoch a po hrane decku (nízko, pod LED)
  for (const s of ['L', 'R']) feet[s].forEach(([x, y, z], i) => { for (const q of [-1.5, 1.5]) cone(x + q, y + 0.2, z + 2.6, s === 'L' ? '#a9c6ff' : '#ff5a1c', 1.1, Math.min(15, POSTS[i][1] * 0.6), 0.1, foot).rotation.z = q * 0.03; });
  along(6, (x, z, a, k) => { if (k === 1) for (const s of [-1, 1]) cone(s * x, RISE, z - 1.2, s < 0 ? '#7fa8ff' : '#ff4a14', 1.4, 4.5, 0.055, foot); });
  const beam = (x, y, z, c, r, len, ud, op = 1) => { const b = cone(x, y, z, c, r, len, CONFIG.beamOpacity * op); b.userData = ud; fixtures.push(b); };
  // 8 beamov za stenou (vychádzajú až nad ňou), 10 z vrchov stĺpov a črepov smerom von
  const lampDots = [], X8 = [-78, -65, -52, -40, 40, 52, 65, 78], edge = (x) => (x < 0 ? stepTop(-x) : slope(x)) + 0.5;
  X8.forEach((x, i) => {
    lampDots.push({ p: wpos(x, edge(x), wingZ(x) - 8), c: '#000000', k: 0 });
    beam(x, edge(x) - 4, wingZ(x) - 8.2, x < 0 ? '#cfe0ff' : '#ffb27a', 2.2, 150, { x: -Math.sign(x) * 0.12 + uni(Rn, -0.3, 0.3), z: uni(Rn, -0.2, 0.05), ph: uni(Rn, 0, 6.28), sp: uni(Rn, 0.12, 0.3) }, 1.1);
  });
  for (const s of ['L', 'R']) tops[s].forEach(([x, y, z], i) => beam(x, y + 0.6, z, s === 'L' ? '#eaf1ff' : '#ffd0a0', s === 'L' ? 3 : 1.9, 130 - i * 8,
    { x: (s === 'L' ? 1 : -1) * (0.08 + i * 0.13), z: 0.05, ph: i * 0.8, sp: 0.35, low: true }, s === 'L' ? 2.3 : 2.1));
  // náladové svetlo, ktoré ustúpi pultu: koruna beamov spoza disku + lasery z vrchov (vľavo azúrové, vpravo fialové)
  const lasers = new THREE.Group(); g.add(lasers);
  const LK = { L: 0.17, R: 0.23, CL: 0.1, CR: 0.12 }, laserMat = { L: beamMat('#19c8ff', LK.L), R: beamMat('#c030ff', LK.R), CL: beamMat('#a9c8ff', LK.CL), CR: beamMat('#ff6a28', LK.CR) }, fans = [], crown = [];
  for (const s of ['L', 'R']) tops[s].forEach(([x, y, z], i) => {
    const f = new THREE.Group(); f.position.set(x, y + 0.5, z - 0.6); lasers.add(f); fans.push({ f, i, d: s === 'L' ? 1 : -1 });
    for (let j = 0; j < 7; j++) { const b = new THREE.Mesh(geo, laserMat[s]); b.scale.set(0.42, 140, 0.42); b.rotation.z = (j / 6 - 0.5) * 1.05; f.add(b); }
  });
  for (let i = 0; i < 14; i++) { // vychádzajú až spoza okraja disku, LED ich zakrýva
    const a = deg(168 - i * 156 / 13), b = new THREE.Mesh(geo, laserMat[i < 7 ? 'CL' : 'CR']);
    b.position.set(Math.cos(a) * (R - 6), CY + Math.sin(a) * (R - 6), LED_Z - 3.4); b.scale.set(2.4, 105, 2.4); b.userData.a = a - Math.PI / 2; lasers.add(b); crown.push(b);
  }

  // 22 lámp: 14 po hrane svetelnej steny, 8 po hornom okraji disku
  const truss = [];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = s * (36 + i * 7.9); truss.push({ p: [x, edge(x), -(wingZ(x) - 5)], base: s * 0.12 }); }
  for (let i = 0; i < 8; i++) { const a = deg(155 - i * 130 / 7); truss.push({ p: [Math.cos(a) * (R + 3.4), CY + Math.sin(a) * (R + 3.4), -LED_Z], base: Math.PI / 2 - a }); }
  const trussDots = truss.map(({ p }) => ({ p: wpos(p[0], p[1], -p[2]), c: p[0] < 0 ? '#dfe8ff' : '#ff9a5a', k: 2.8 }));

  // --- skutočné svetlá (rovnaký počet ako pôvodný stage: 3 na dav, mólo, DJ)
  const wash = [['#4f86ff', -60], ['#c9b0c8', 0], ['#ff2c10', 60]].map(([c, x]) => {
    const s = new THREE.SpotLight(c, (x === 0 ? 0.25e5 : 1.5e5), 280, 0.55, 0.8, 2);
    s.position.set(x, 55, -CONFIG.mainStageFrontY - 10); s.target.position.set(x * 4 / 3, 0, -CONFIG.mainStageFrontY + 150);
    scene.add(s, s.target); return s;
  });
  const spot = (c, i, p, q, a) => { const s = new THREE.SpotLight(c, i, 0, a, 0.7, 2); s.position.set(...p); s.target.position.set(...q); g.add(s, s.target); return s; };
  const runLight = spot('#e8ecff', 14000, [0, 54, FRONT + 4], [0, 0, FRONT + 2], 0.78);
  const djLight = spot('#fff0e0', 1400, [0, 30, 40], [0, RISE + 6, 4], 0.22);

  for (const m of new Set(boxes.map((b) => b.material))) {
    g.add(new THREE.Mesh(mergeGeometries(boxes.filter((b) => b.material === m).map((b) => { b.updateMatrix(); return b.geometry.applyMatrix4(b.matrix); })), m));
  }
  // nulové normály (zdegenerované trojuholníky) dávajú v shaderi NaN a bloom z jedného bodu spraví čierny obraz
  g.traverse((o) => {
    const n = o.geometry?.attributes.normal; if (!n) return;
    for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.01) n.setXYZ(i, 0, 0, 1);
  });
  scene.add(g, glowPoints(dots, 0.95), glowPoints(flares, 3.6));
  const lamps = glowPoints([...lampDots, ...trussDots], 1.2);
  scene.add(lamps);

  const white = new THREE.Color('#dfe9ff');
  const base = wash.map((l) => l.intensity);
  return {
    group: g, wallPanels, fixtures, lamps, wash: [...wash, runLight, djLight],
    // polohy pre svetelný pult (lightshow.js); [x, výška, hĺbka od publika]
    show: {
      k: 1.6,
      beams: [-73, -59, -46, -35, 35, 46, 59, 73].map((x) => [x, edge(x) - 1, -wingZ(x) + 8.2]),
      truss,
      laser: (s, j) => [s * 38 + j * 0.5, edge(38) + 1, -wingZ(38) + 8],
      blind: [...tops.L, ...tops.R, [-34, 46, WALL_Z], [34, 46, WALL_Z]].map(([x, y, z]) => [x, y + 0.8, -z - 1.5]),
      ambient(k) { lasers.visible = k > 0.002; for (const q in LK) laserMat[q].uniforms.uOpacity.value = LK[q] * k; },
    },
    update(t) {
      time.value = t;
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * (u.low ? 0.08 : 0.12);
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.7 + u.ph * 1.3) * (u.low ? 0.08 : 0.22);
      }
      for (const { f, i, d } of fans) { f.rotation.z = d * (0.12 + 0.1 * i) + Math.sin(t * 0.22 + i * 0.9) * 0.16; f.rotation.x = 0.1 + Math.sin(t * 0.17 + i) * 0.12; }
      crown.forEach((b, i) => { b.rotation.z = b.userData.a + Math.sin(t * 0.25 + i * 0.7) * 0.09; b.rotation.x = Math.sin(t * 0.2 + i * 1.1) * 0.08; });
      // stage berie farbu svetla na dav, takže ho pult prefarbí tiež
      [up.L, up.C, up.R].forEach((u, i) => u.value.copy(wash[i].color).lerp(white, i === 0 ? 0.62 : 0).multiplyScalar((i === 1 ? 0.4 : 1) * Math.min(1.3, wash[i].intensity / base[i])));
    },
  };
}
