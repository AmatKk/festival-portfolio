// DAV – desaťtisíce ľudí ako jeden InstancedMesh (lacné pre grafiku), pár % drží svietiaci mobil.
// Tvar plôch je rovnaký ako na pohľade zhora (variant A): aréna pred hlavným stageom, ulička, kruhy pred bočnými/malými stageami.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, W } from '../config.js';
import { rng, uni, gauss } from '../util.js';

const time = { value: 0 };

// jeden človek: telo + plecia + hlava (≈ 60 trojuholníkov)
function personGeometry() {
  const body = new THREE.CylinderGeometry(0.19, 0.15, 1.3, 6); body.translate(0, 0.65, 0);
  const shoulders = new THREE.CylinderGeometry(0.24, 0.2, 0.2, 6); shoulders.translate(0, 1.32, 0);
  const head = new THREE.IcosahedronGeometry(0.12, 0); head.translate(0, 1.58, 0);
  return mergeGeometries([body, shoulders, head].map((q) => (q.index ? q.toNonIndexed() : q)));
}

function crowdMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.73;
  float jumper = step(0.55, fract(ph * 3.1));
  transformed.y += max(0.0, sin(uTime * 4.2 + ph * 6.0)) * 0.14 * jumper;
#endif`);
  };
  return m;
}

const CLOTHES = ['#1b1b20', '#2a2a30', '#3b3540', '#202838', '#3a2422', '#2f3a2c', '#5a5560', '#6b3a2a', '#283a52', '#4a4a4a'];

// postaví InstancedMesh ľudí z bodov [[x, y], ...] v mape (y = smer k hlavnému stageu)
export function makePeople(points, seed = 7, faceTo = null) {
  const R = rng(seed);
  const mesh = new THREE.InstancedMesh(personGeometry(), crowdMaterial(), points.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  points.forEach(([x, y], i) => {
    o.position.set(...W(x, y));
    const k = uni(R, 0.88, 1.1);
    o.scale.set(k, uni(R, 0.95, 1.12) * k, k);
    // ľudia sa pozerajú zväčša k stageu
    const fx = faceTo ? faceTo[0] - x : 0, fy = faceTo ? faceTo[1] - y : 1;
    o.rotation.y = Math.atan2(fx, fy) + gauss(R) * 0.5;
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    c.set(CLOTHES[Math.floor(R() * CLOTHES.length)]).multiplyScalar(uni(R, 0.6, 1.2));
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

// svietiace mobily – malé body nad hlavami
function phoneDot() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(220,235,255,0.9)'); g.addColorStop(1, 'rgba(160,200,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function makePhones(points, seed = 9, share = 0.06) {
  const R = rng(seed);
  const pos = [];
  for (const [x, y] of points) if (R() < share) pos.push(x + uni(R, -0.3, 0.3), uni(R, 1.9, 2.3), -y + uni(R, -0.3, 0.3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size: 0.55, map: phoneDot(), color: new THREE.Color(2.2, 2.3, 2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  return new THREE.Points(g, m);
}

// ---------------------------------------------------------------- plochy davu z layoutu
function zones(L) {
  const M = L.meta;
  const cy = M.main_stage_front_y;
  const z = [];
  // aréna (polovica elipsy pred stageom) + rozšírenie dozadu
  z.push({ type: 'ell', cx: 0, cy, rx: 188, ry: 165, half: true, k: 1 });
  z.push({ type: 'ell', cx: 0, cy: cy - 90.2, rx: 164.7, ry: 74.5, k: 1 });
  // ulička (vlní sa)
  z.push({ type: 'lane', y0: M.lane.y0, y1: M.lane.y1, hw: M.lane.width / 2, wave: M.lane.wave, k: 0.9 });
  for (const s of M.side_stages) { const [fx, fy] = front(s); z.push({ type: 'ell', cx: s.p[0] + fx * 31, cy: s.p[1] + fy * 31, rx: 33.3, ry: 27.5, k: 0.85 }); }
  for (const [sx, sy] of M.small_stages) z.push({ type: 'ell', cx: sx, cy: sy - 14, rx: 19.6, ry: 14.9, k: 0.6 });
  return z;
}
function inside(zn, x, y) {
  if (zn.type === 'lane') {
    if (y < zn.y0 || y > zn.y1) return false;
    return Math.abs(x - zn.wave * Math.sin(y / 40)) < zn.hw;
  }
  if (zn.half && y > zn.cy) return false;
  const dx = (x - zn.cx) / zn.rx, dy = (y - zn.cy) / zn.ry;
  return dx * dx + dy * dy < 1;
}
function bbox(zn) {
  if (zn.type === 'lane') return [-zn.hw - zn.wave, zn.y0, zn.hw + zn.wave, zn.y1];
  return [zn.cx - zn.rx, zn.cy - zn.ry, zn.cx + zn.rx, zn.half ? zn.cy : zn.cy + zn.ry];
}

// predok stageu v mape (rot = rotation.y)
export const front = (s) => [Math.sin(s.rot), -Math.cos(s.rot)];

// miesta, kde nikto nestojí (mólo, B-stage, FOH, veže, bočné pódiá)
function blocked(L, x, y) {
  const M = L.meta, fy = M.main_stage_front_y, RW = CONFIG.runway;
  if (Math.abs(x) < RW.halfWidth + 1.5 && y > RW.bstageY && y < fy + 1) return true; // mólo
  if (Math.hypot(x, y - RW.bstageY) < RW.bstageR + 1.5) return true; // B-stage
  if (y > fy - 3) return true; // fosa pred stageom
  if (Math.abs(x - M.foh[0]) < 13 && Math.abs(y - M.foh[1]) < 7) return true; // FOH
  for (const t of L.delay_towers) if (Math.hypot(x - t.p[0], y - t.p[1]) < 4) return true;
  for (const t of L.light_towers) if (Math.hypot(x - t.p[0], y - t.p[1]) < 2.5) return true;
  for (const s of M.side_stages) { // pódium 30×15 natočené o rot
    const dx = x - s.p[0], dy = y - s.p[1], c = Math.cos(s.rot), n = Math.sin(s.rot);
    const u = dx * c + dy * n, w = dx * n - dy * c;
    if (Math.abs(u) < 17 && Math.abs(w) < 9.5) return true;
  }
  for (const [sx, sy] of M.small_stages) if (Math.abs(x - sx) < 10 && Math.abs(y - sy) < 6) return true;
  // MMB nádvorie má vlastný dav (mmb.js)
  if (Math.hypot(x - M.mmb[0], y - M.mmb[1]) < 26) return true;
  // UNITY nádvorie má vlastných ľudí (model)
  if (M.unity && Math.abs(x - M.unity[0]) < 15 && Math.abs(y - M.unity[1]) < 12) return true;
  return false;
}

export function buildCrowd(scene, L) {
  const R = rng(11);
  const dens = CONFIG.crowdDensity;
  const pts = [];
  const zs = zones(L);
  zs.forEach((zn, i) => {
    const [x0, y0, x1, y1] = bbox(zn);
    const n = Math.round((x1 - x0) * (y1 - y0) * dens * zn.k);
    for (let k = 0; k < n; k++) {
      const x = uni(R, x0, x1), y = uni(R, y0, y1);
      if (!inside(zn, x, y)) continue;
      let dup = false; // prekryv s predchádzajúcou plochou -> nezdvojovať hustotu
      for (let j = 0; j < i; j++) if (inside(zs[j], x, y)) { dup = true; break; }
      if (dup || blocked(L, x, y)) continue;
      pts.push([x, y]);
    }
  });
  // malé skupinky po celom areáli (bary, stany, inštalácie)
  for (const z of L.people_zones) for (let k = 0; k < z.n; k++) {
    const x = z.p[0] + gauss(R) * z.rx, y = z.p[1] + gauss(R) * z.ry;
    if (!blocked(L, x, y)) pts.push([x, y]);
  }
  const list = pts.length > CONFIG.crowdMax ? pts.slice(0, CONFIG.crowdMax) : pts;
  const people = makePeople(list, 7, [0, L.meta.main_stage_front_y + 40]);
  people.name = 'crowd';
  const phones = makePhones(list);
  scene.add(people, phones);
  return { count: list.length, update(t) { time.value = t; } };
}
