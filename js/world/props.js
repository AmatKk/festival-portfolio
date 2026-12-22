// OKOLIE z layout.json (variant A): stromy, stany, pagody, kamióny, food trucky, bary, marquee, dáždniky,
// cirkusové stany, kolotoče, svetelné/delay veže, FOH, svetelné inštalácie, girlandy, malé stage, lampy pri chodníkoch.
// Uhol "a" v layoute je v rovine obrázka zhora -> rotation.y = -a.
import * as THREE from 'three';
import { CONFIG, W } from '../config.js';
import { rng, uni, rgbArr, glowMat } from '../util.js';
import { glowPoints, groundPools } from './glow.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...extra });

// InstancedMesh z položiek; fn(it, o) nastaví pozíciu/rotáciu/mierku a vráti farbu (alebo nič)
function inst(geo, mat, items, fn) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(items.length, 1));
  m.count = items.length;
  const o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    const col = fn(it, o, i);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (col !== undefined) m.setColorAt(i, col instanceof THREE.Color ? col : c.set(col));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}
const at = (o, x, y, h = 0) => o.position.set(...W(x, y, h));
const hex = (a, k = 1) => rgbArr(a, k);

export function buildProps(scene, L) {
  const g = new THREE.Group(); g.name = 'props';
  const R = rng(17);
  const glows = []; // žiariace body
  const pools = []; // kaluže svetla
  const gp = (x, y, h, c, k = 2) => glows.push({ p: W(x, y, h), c, k });
  const pool = (x, y, r, c, a = 0.3) => pools.push({ x, z: -y, r, c, a });

  // ---- stromy
  const canopy = new THREE.IcosahedronGeometry(1, 1);
  g.add(inst(canopy, std(0xffffff, { flatShading: true }), L.trees, (t, o) => {
    const r = t.r * uni(R, 0.85, 1.1); at(o, t.p[0], t.p[1], r * 1.5 + 2); o.scale.set(r, r * 1.25, r); o.rotation.y = R() * 6;
    return new THREE.Color().setHSL(uni(R, 0.22, 0.32), 0.35, uni(R, 0.05, 0.1));
  }));
  g.add(inst(new THREE.CylinderGeometry(0.25, 0.35, 1, 5), std(0x2a1f17), L.trees, (t, o) => {
    at(o, t.p[0], t.p[1], (t.r * 1.5 + 2) / 2); o.scale.set(1, t.r * 1.5 + 2, 1);
  }));

  // ---- kemping: stany (jehlany)
  const tentGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); tentGeo.rotateY(Math.PI / 4); tentGeo.translate(0, 0.5, 0);
  const dark = L.tents.filter((t) => !t.lit), lit = L.tents.filter((t) => t.lit);
  g.add(inst(tentGeo, std(0xffffff), dark, (t, o) => { at(o, t.p[0], t.p[1]); o.rotation.y = -t.a; o.scale.set(t.w, 1.3, t.d); return hex(t.col, 0.8); }));
  g.add(inst(tentGeo, std(0xffffff, { emissive: 0xff9a40, emissiveIntensity: 0.6 }), lit, (t, o) => { at(o, t.p[0], t.p[1]); o.rotation.y = -t.a; o.scale.set(t.w, 1.3, t.d); return hex(t.col); }));
  for (const t of lit) gp(t.p[0], t.p[1], 0.8, '#ffa050', 1.4);

  // ---- pagody (biele stany so špicatou strechou)
  const pagBase = new THREE.BoxGeometry(1, 1, 1); pagBase.translate(0, 0.5, 0);
  const pagRoof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); pagRoof.rotateY(Math.PI / 4); pagRoof.translate(0, 0.5, 0);
  const pagMat = std(0xd8d4cc, { emissive: 0xffd8a0, emissiveIntensity: 0.05 });
  g.add(inst(pagBase, pagMat, L.pagodas, (p, o) => { at(o, p.p[0], p.p[1]); o.rotation.y = -p.a; o.scale.set(p.s, 2.6, p.s); }));
  g.add(inst(pagRoof, pagMat, L.pagodas, (p, o) => { at(o, p.p[0], p.p[1], 2.6); o.rotation.y = -p.a; o.scale.set(p.s * 1.02, p.s * 0.45, p.s * 1.02); }));
  for (const p of L.pagodas) if (p.lit) { gp(p.p[0], p.p[1], 2.2, '#ffd8a8', 1.6); pool(p.p[0], p.p[1], 8, '#ffcc90', 0.25); }

  // ---- kontajnery a kamióny (backstage)
  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  g.add(inst(boxGeo, std(0x6e6e76, { metalness: 0.4 }), L.containers, (c, o) => { at(o, c.p[0], c.p[1]); o.rotation.y = -c.a; o.scale.set(c.w, 2.6, c.d); }));
  g.add(inst(boxGeo, std(0x9a9aa2, { metalness: 0.3, roughness: 0.5 }), L.trucks, (t, o) => { at(o, t.p[0], t.p[1]); o.rotation.y = -t.a; o.scale.set(13.6, 4, 2.55); }));
  g.add(inst(boxGeo, std(0x26262c), L.trucks, (t, o) => {
    at(o, t.p[0] - Math.cos(t.a) * 8.4, t.p[1] + Math.sin(t.a) * 8.4); o.rotation.y = -t.a; o.scale.set(2.6, 3.2, 2.5);
  }));
  for (const t of L.trucks) gp(t.p[0] - 9.6, t.p[1], 1.2, '#fff0d8', 1.8);

  // ---- food trucky
  g.add(inst(boxGeo, std(0xffffff, { roughness: 0.55 }), L.food_trucks, (f, o) => { at(o, f.p[0], f.p[1]); o.rotation.y = -f.a; o.scale.set(6, 2.9, 2.6); return hex(f.col); }));
  g.add(inst(boxGeo, glowMat('#ff9a4a', 1.6), L.food_trucks, (f, o) => {
    at(o, f.p[0] - Math.sin(f.a) * 1.32, f.p[1] - Math.cos(f.a) * 1.32, 1.3); o.rotation.y = -f.a; o.scale.set(4.2, 0.9, 0.08);
  }));
  for (const f of L.food_trucks) pool(f.p[0], f.p[1], 7, '#ff9a4a', 0.22);

  // ---- bary (pult + strecha) a marquee
  for (const b of L.bars) {
    const o = new THREE.Group(); at(o, b.p[0], b.p[1]); o.rotation.y = -b.a;
    const counter = new THREE.Mesh(boxGeo, std(0x3c2c22)); counter.scale.set(b.w, 1.15, b.d * 0.4); o.add(counter);
    const back = new THREE.Mesh(boxGeo, glowMat('#ffb060', 1.3)); back.scale.set(b.w * 0.9, 1.6, 0.2); back.position.set(0, 1.3, b.d * 0.45); o.add(back);
    const roof = new THREE.Mesh(boxGeo, std(0x5a4030)); roof.scale.set(b.w + 2, 0.25, b.d + 2); roof.position.set(0, 3.4, 0.4); o.add(roof);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(boxGeo, std(0x222222)); post.scale.set(0.2, 3.4, 0.2); post.position.set(s * b.w / 2, 0, 0); o.add(post); }
    g.add(o);
    pool(b.p[0], b.p[1], 20, '#ffaa60', 0.35);
    gp(b.p[0], b.p[1], 3.2, '#ffc080', 3);
  }
  const marRoof = new THREE.CylinderGeometry(0, 1, 1, 4, 1); marRoof.rotateY(Math.PI / 4); marRoof.translate(0, 0.5, 0);
  for (const m of L.marquees) {
    const o = new THREE.Group(); at(o, m.p[0], m.p[1]); o.rotation.y = -m.a;
    const col = hex(m.col);
    const walls = new THREE.Mesh(boxGeo, std(0xe6e2da, { emissive: col, emissiveIntensity: 0.55, transparent: true, opacity: 0.92 })); walls.scale.set(m.w, 3, m.d); o.add(walls);
    const roof = new THREE.Mesh(marRoof, std(0xf0ece4, { emissive: col, emissiveIntensity: 0.25 })); roof.scale.set(m.w * 0.72, 2.2, m.d * 0.72); roof.position.y = 3; o.add(roof);
    g.add(o);
    pool(m.p[0], m.p[1], 26, col, 0.35);
  }

  // ---- dáždniky
  for (const u of L.umbrellas) {
    const o = new THREE.Group(); at(o, u.p[0], u.p[1]);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), std(0x333333)); pole.position.y = 1.3; o.add(pole);
    const top = new THREE.Mesh(new THREE.ConeGeometry(2.8, 0.9, 8, 1, true), std(0xe4dccc, { side: THREE.DoubleSide, emissive: 0xffc890, emissiveIntensity: 0.12 })); top.position.y = 2.9; o.add(top);
    g.add(o);
    gp(u.p[0], u.p[1], 2.4, '#ffd0a0', 1.6);
    pool(u.p[0], u.p[1], 6, '#ffc890', 0.25);
  }

  // ---- cirkusové stany (pruhy)
  const stripeCv = document.createElement('canvas'); stripeCv.width = 256; stripeCv.height = 8;
  const sc = stripeCv.getContext('2d');
  for (let i = 0; i < 16; i++) { sc.fillStyle = i % 2 ? '#e8e0d0' : '#a3222c'; sc.fillRect(i * 16, 0, 16, 8); }
  const stripe = new THREE.CanvasTexture(stripeCv); stripe.colorSpace = THREE.SRGBColorSpace;
  for (const c of L.circus_tents) {
    const o = new THREE.Group(); at(o, c.p[0], c.p[1]);
    const mat = std(0xffffff, { map: stripe, emissive: 0xffb070, emissiveIntensity: 0.12, emissiveMap: stripe });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 3.5, 32, 1, true), mat); wall.position.y = 1.75; o.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(c.r * 1.08, c.r * 0.9, 32, 1, true), mat); roof.position.y = 3.5 + c.r * 0.45; o.add(roof);
    g.add(o);
    gp(c.p[0], c.p[1], 3.5 + c.r * 0.9 + 0.5, '#ff6060', 2.5);
    pool(c.p[0], c.p[1], c.r * 2.2, '#ffa060', 0.2);
  }

  // ---- kolotoče
  const carousels = [];
  for (const c of L.carousels) {
    const o = new THREE.Group(); at(o, c.p[0], c.p[1]);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.6, 32), std(0x3a2a40)); base.position.y = 0.3; o.add(base);
    const spin = new THREE.Group(); o.add(spin);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(c.r * 1.05, 2.6, 24), std(0x6a2a50, { emissive: 0xff60a0, emissiveIntensity: 0.25 })); roof.position.y = 5.6; spin.add(roof);
    const bulbs = [];
    for (let k = 0; k < 24; k++) {
      const an = k / 24 * Math.PI * 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.7, 4), std(0xc9a14a, { metalness: 0.8 })); pole.position.set(Math.cos(an) * c.r * 0.8, 2.45, Math.sin(an) * c.r * 0.8); spin.add(pole);
      bulbs.push({ p: [Math.cos(an) * c.r * 1.02, 4.3, Math.sin(an) * c.r * 1.02], c: ['#ff50b4', '#50c8ff', '#ffdc5a'][k % 3], k: 2.6 });
    }
    spin.add(glowPoints(bulbs, 1.0));
    g.add(o);
    carousels.push(spin);
    pool(c.p[0], c.p[1], c.r * 2.4, '#ff80c0', 0.3);
  }

  // ---- svetelné veže pri uličke a delay veže
  const pole = new THREE.CylinderGeometry(0.18, 0.25, 1, 6); pole.translate(0, 0.5, 0);
  g.add(inst(pole, std(0x3a3a40, { metalness: 0.6 }), L.light_towers, (t, o) => { at(o, t.p[0], t.p[1]); o.scale.set(1, 14, 1); }));
  for (const t of L.light_towers) { gp(t.p[0], t.p[1], 14.3, '#dce6ff', 3); pool(t.p[0], t.p[1], 16, '#c8d6ff', 0.32); }
  for (const t of L.delay_towers) {
    const o = new THREE.Group(); at(o, t.p[0], t.p[1]);
    const tr = new THREE.Mesh(boxGeo, std(0x2c2c32, { metalness: 0.5 })); tr.scale.set(1, 18, 1); o.add(tr);
    for (let k = 0; k < 6; k++) { const spk = new THREE.Mesh(boxGeo, std(0x111114)); spk.scale.set(1.3, 0.8, 1); spk.position.set(0, 16 - k * 0.85, -0.6); spk.rotation.x = -k * 0.04; o.add(spk); }
    o.rotation.y = Math.atan2(t.p[0], -(L.meta.main_stage_front_y - t.p[1])) + Math.PI; // reproduktory k davu (od stageu)
    g.add(o);
    gp(t.p[0], t.p[1], 18.4, '#ff3030', 1.6);
  }

  // ---- FOH (zvukár/svetlár v strede arény)
  {
    const [fx, fy] = L.meta.foh;
    const o = new THREE.Group(); at(o, fx, fy);
    const deck = new THREE.Mesh(boxGeo, std(0x26262c)); deck.scale.set(22, 0.8, 10); o.add(deck);
    const desks = new THREE.Mesh(boxGeo, std(0x18181c)); desks.scale.set(16, 1.1, 2); desks.position.set(0, 0.8, -1.5); o.add(desks);
    const screens = new THREE.Mesh(boxGeo, glowMat('#6aa0ff', 1.2)); screens.scale.set(14, 0.5, 0.1); screens.position.set(0, 2.1, -2.4); o.add(screens);
    const roof = new THREE.Mesh(boxGeo, std(0x202024)); roof.scale.set(23, 0.3, 11); roof.position.y = 4.2; o.add(roof);
    for (const sx of [-11, 11]) for (const sz of [-5, 5]) { const p = new THREE.Mesh(boxGeo, std(0x303036)); p.scale.set(0.3, 4.2, 0.3); p.position.set(sx, 0, sz); o.add(p); }
    g.add(o);
    pool(fx, fy, 14, '#6a8cff', 0.25);
  }

  // ---- svetelné inštalácie (kruhy, totemy)
  for (const a of L.art) {
    const col = hex(a.col);
    if (a.type === 'ring') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(a.r, 0.22, 8, 48), glowMat(col.getStyle(), 2.4));
      ring.position.set(...W(a.p[0], a.p[1], a.r + 0.6)); ring.rotation.y = R() * Math.PI;
      g.add(ring);
      pool(a.p[0], a.p[1], a.r * 3.2, col, 0.45);
    } else {
      const h = uni(R, 3.5, 6.5);
      const tot = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6), glowMat(col.getStyle(), 1.9));
      tot.position.set(...W(a.p[0], a.p[1], h / 2)); tot.rotation.y = R();
      g.add(tot);
      pool(a.p[0], a.p[1], 7, col, 0.4);
    }
  }

  // ---- girlandy (previsnuté žiarovky medzi stĺpmi)
  const wire = [];
  for (const f of L.festoons) {
    const [x0, y0] = f.a, [x1, y1] = f.b;
    const n = Math.max(f.n * 2, 12);
    let prev = null;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const h = 4.6 - Math.sin(Math.PI * t) * 1.1;
      const p = W(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, h);
      glows.push({ p, c: hex(f.col), k: 2.2 });
      if (prev) wire.push(...prev, ...p);
      prev = p;
    }
    for (const [x, y] of [[x0, y0], [x1, y1]]) { const p = new THREE.Mesh(pole, std(0x2a2a2a)); p.position.set(...W(x, y)); p.scale.set(0.5, 4.8, 0.5); g.add(p); }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x15130f })));

  // ---- malé stage (deck, LED, strecha, farebné svetlo)
  for (const s of L.small_stages) {
    const o = new THREE.Group(); at(o, s.p[0], s.p[1]); o.rotation.y = -s.a;
    const col = hex(s.col);
    const deck = new THREE.Mesh(boxGeo, std(0x222228)); deck.scale.set(16, 1.4, 8); o.add(deck);
    const led = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.75), toneMapped: false })); led.position.set(0, 4.4, -3.7); o.add(led);
    const roof = new THREE.Mesh(boxGeo, std(0x1a1a1e, { metalness: 0.5 })); roof.scale.set(17, 0.6, 9); roof.position.y = 8.2; o.add(roof);
    for (const sx of [-8.3, 8.3]) { const p = new THREE.Mesh(boxGeo, std(0x2a2a30)); p.scale.set(0.5, 8.2, 0.5); p.position.set(sx, 0, 3.8); o.add(p); }
    g.add(o);
    const fx = s.p[0], fy = s.p[1] - 14;
    pool(fx, fy, 22, col, 0.4);
    gp(s.p[0], s.p[1] - 3.5, 8, col, 2.4);
  }

  // ---- lampy pri chodníkoch
  const lamps = [];
  for (const p of L.paths) {
    let acc = 0;
    for (let i = 1; i < p.pts.length; i++) {
      const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i];
      acc += Math.hypot(bx - ax, by - ay);
      if (acc > 22) { acc = 0; if (!(CONFIG.mainStage === 'twoface' && Math.abs(bx) < 96 && by > CONFIG.mainStageFrontY - 4)) lamps.push([bx + 3.2, by]); } // nie vnútri V
    }
  }
  g.add(inst(pole, std(0x2a2a2e, { metalness: 0.6 }), lamps, (l, o) => { at(o, l[0], l[1]); o.scale.set(0.4, 4.5, 0.4); }));
  for (const [x, y] of lamps) { gp(x, y, 4.6, '#ffcf8a', 2.4); pool(x, y, 6, '#ffcf8a', 0.3); }

  g.add(glowPoints(glows, 1.1));
  g.add(groundPools(pools));
  scene.add(g);
  return {
    group: g,
    update(t) { carousels.forEach((c, i) => { c.rotation.y = t * (0.25 + i * 0.07); }); },
  };
}
