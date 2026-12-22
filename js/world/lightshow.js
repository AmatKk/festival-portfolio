// SVETELNÁ SHOW HLAVNÉHO STAGEU ovládaná divákom z pultu (js/desk.js, tlačidlo „Mini game“).
// Kým je pult zavretý (k = 0), nič sa nemení: beamy hýbe mainStage.js ako vždy. Po otvorení sa svetlá za ~0,8 s
// prelejú z automatickej show do show diváka a po zavretí späť.
// Pravidlo Maťa: ŽIADNE SVETLO CEZ LED -> všetky zdroje sú nad LED (y >= 22) alebo mimo nej a mieria len nahor.
// Blikanie celej plochy je najviac ~2,2× za sekundu (bezpečné pre fotosenzitívnych); „iskrenie“ strieda jednotlivé svetlá.
import * as THREE from 'three';
import { beamMat } from '../util.js';
import { glowPoints } from './glow.js';

export const GROUPS = ['beams', 'sides', 'truss', 'laser', 'wash'];
export const COLORS = [
  ['white', '#ffffff'], ['warm', '#ffc98a'], ['amber', '#ff9a1f'], ['orange', '#ff5a14'], ['red', '#ff1a1a'], ['pink', '#ff4a94'],
  ['magenta', '#ff1fd0'], ['violet', '#7a35ff'], ['blue', '#1f4dff'], ['cyan', '#19c8ff'], ['green', '#1fff5a'], ['rainbow', null],
];
// pozície: u = -1..1 poloha svetla v skupine, i = poradie -> [náklon do strany (+ = doprava), náklon k publiku]
export const POSITIONS = {
  up: () => [0, 0.05],
  fan: (u) => [u * 0.95, 0.12],
  cross: (u) => [-u * 0.9, 0.12],
  zig: (u, i) => [i % 2 ? 0.55 : -0.55, 0.1],
  left: () => [-0.75, 0.1],
  right: () => [0.75, 0.1],
  wings: (u) => [Math.sign(u) * (1.05 - 0.75 * Math.abs(u)), 0.1],
  crowd: (u) => [u * 0.4, 0.95],
};
export const MOVES = ['still', 'wave', 'circle', 'sweep'];
export const PULSES = ['steady', 'chase', 'pulse', 'sparkle'];
export const BPM = [30, 130];

const g = (dim, col, pos = 'up', move = 'still', pulse = 'steady') => ({ dim, col, pos, move, pulse, pan: 0, tilt: 0 });
export const LOOKS = [
  { id: 'sunset', bpm: 50, size: 0.5, beams: g(0.85, 'orange', 'fan', 'wave'), sides: g(0.7, 'pink', 'fan', 'wave'), truss: g(0.6, 'amber'), laser: g(0, 'red', 'fan'), wash: g(0.6, 'orange') },
  { id: 'blue', bpm: 44, size: 0.6, beams: g(0.85, 'blue', 'cross', 'circle'), sides: g(0.8, 'cyan', 'fan'), truss: g(0.5, 'cyan', 'up', 'still', 'chase'), laser: g(0, 'cyan', 'fan'), wash: g(0.6, 'blue') },
  { id: 'build', bpm: 118, size: 0.4, beams: g(0.9, 'white', 'zig', 'still', 'chase'), sides: g(0.8, 'red', 'fan'), truss: g(0.9, 'red', 'up', 'still', 'chase'), laser: g(0, 'red', 'fan'), wash: g(0.5, 'red', 'up', 'still', 'pulse') },
  { id: 'drop', bpm: 126, size: 0.8, beams: g(1, 'magenta', 'fan', 'sweep'), sides: g(1, 'violet', 'fan', 'circle'), truss: g(1, 'white', 'up', 'still', 'sparkle'), laser: g(0.9, 'green', 'fan', 'wave'), wash: g(1, 'violet', 'up', 'still', 'pulse') },
  { id: 'rainbow', bpm: 80, size: 0.6, beams: g(1, 'rainbow', 'fan', 'circle'), sides: g(0.9, 'rainbow', 'fan'), truss: g(0.9, 'rainbow', 'up', 'still', 'chase'), laser: g(0.7, 'rainbow', 'fan', 'sweep'), wash: g(0.8, 'rainbow') },
  { id: 'finale', bpm: 110, size: 0.7, beams: g(1, 'white', 'crowd', 'wave'), sides: g(1, 'amber', 'fan', 'wave'), truss: g(1, 'amber', 'up', 'still', 'sparkle'), laser: g(1, 'cyan', 'cross', 'wave'), wash: g(1, 'warm') },
];

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const BEAM_K = 0.2; // jas lúča na plný fader (automatická show má CONFIG.beamOpacity)
const lin = Object.fromEntries(COLORS.filter((c) => c[1]).map(([n, h]) => [n, new THREE.Color(h)]));

export function createLightShow(main) {
  const extra = new THREE.Group(); extra.name = 'lightshow'; extra.visible = false; main.group.add(extra);
  const geo = main.fixtures[0].geometry;
  const mk = (x, y, z, r, len) => {
    const m = new THREE.Mesh(geo, beamMat('#ffffff', 0));
    m.position.set(x, y, -z); m.scale.set(r, len, r); extra.add(m); return m;
  };
  const fx = []; // { grp, i, n, u, mesh?, auto?, lamp?, … } – plynulé hodnoty: r g b, dim, lean, tilt
  const add = (grp, o) => fx.push({ grp, r: 1, g: 1, b: 1, dim: 0, lean: 0, tilt: 0, ...o });

  // hlavné beamy: 8 pôvodných + 8 medzi nimi (tie sú vidieť len pri pulte)
  const up8 = main.fixtures.filter((b) => !b.userData.low), low4 = main.fixtures.filter((b) => b.userData.low);
  const beams = up8.map((m, i) => ({ mesh: m, auto: true, x: m.position.x, lamp: [main.lamps, i] }));
  // polohy svetiel pultu dáva stage (twoFace.js -> show), inak pôvodná rampa
  const SH = main.show ?? {
    k: 1, ambient() {},
    beams: up8.map((m, i) => [m.position.x + (i < 7 ? 6 : -78), up8[0].position.y, 58]), // posledný doplní ľavú stranu
    truss: Array.from({ length: 22 }, (_, i) => ({ p: [-47 + i * 94 / 21, 23.9, 50] })),
    laser: (s, j) => [s * 21 + j * 0.3, 22.6, 57.4],
    blind: Array.from({ length: 12 }, (_, i) => [-46 + i * 92 / 11, 25.2, 49.4]),
  }, K = SH.k;
  SH.beams.forEach(([x, y, z], i) => beams.push({ mesh: mk(x, y, z, 1.4 * K, 90 * K), x, len: i })); // len = čočka nového beamu
  const put = (grp, list) => {
    list.sort((a, b) => a.x - b.x);
    const m = Math.max(...list.map((o) => Math.abs(o.x)));
    list.forEach((o, i) => add(grp, { ...o, i, n: list.length, u: o.x / m }));
  };
  put('beams', beams);
  put('sides', low4.map((m) => ({ mesh: m, auto: true, x: m.position.x, side: Math.sign(m.position.x) })));
  // rampa: 22 lámp, z každej krátky lúč nahor
  // base = základný náklon (Two-Face: lampy po hrane disku svietia od neho von)
  put('truss', SH.truss.map(({ p: [x, y, z], base }, i) => ({ mesh: mk(x, y, z, 0.7 * K, 34 * K), x, lamp: [main.lamps, 8 + i], k: 1.1, base })));
  // lasery: dva zväzky tenkých lúčov zo strechy
  put('laser', Array.from({ length: 18 }, (_, i) => { const s = i < 9 ? -1 : 1, j = (i % 9) / 4 - 1; const [x, y, z] = SH.laser(s, j); return { mesh: mk(x, y, z, 0.16 * K, 95 * K), x, fan: j, k: 7 }; }));
  // svetlo na dav, mólo a nástroje (skutočné svetlá scény)
  main.wash.forEach((l, i) => add('wash', { light: l, i, n: main.wash.length, u: i < 3 ? i - 1 : 0, col0: l.color.clone(), int0: l.intensity }));

  for (const f of fx) if (f.auto) { f.col0 = f.mesh.material.uniforms.uColor.value.clone(); f.op0 = f.mesh.material.uniforms.uOpacity.value; }
  const lampCol = main.lamps.geometry.attributes.color, lamp0 = lampCol.array.slice(), size0 = main.lamps.material.size;
  const wpos = (x, y, z) => main.group.localToWorld(new THREE.Vector3(x, y, -z)).toArray();
  main.group.updateMatrixWorld(true);
  // Points žijú v metroch sveta -> do scény (nie do zväčšenej skupiny)
  const scene = main.group.parent;
  const lensPts = glowPoints(SH.beams.map((p) => ({ p: wpos(...p), c: '#000' })), 2.4);
  const blindPts = glowPoints(SH.blind.map((p) => ({ p: wpos(...p), c: '#000' })), 11);
  for (const p of [lensPts, blindPts]) { p.visible = false; scene.add(p); }

  const S = { master: 1, bpm: 60, size: 0.5, blackout: false, bump: {}, blind: false, look: 0 };
  for (const n of GROUPS) S[n] = { ...LOOKS[0][n] };
  const amp = {}; // plynulé zapínanie efektov po skupinách
  for (const n of GROUPS) amp[n] = Object.fromEntries([...MOVES, ...PULSES].map((m) => [m, 0]));
  const levels = Object.fromEntries(GROUPS.map((n) => [n, { v: 0, r: 0, g: 0, b: 0 }])); // živý výstup pre ukazovatele na pulte
  let active = false, k = 0, ph = 0, hue = 0, master = 1, blind = 0;
  const c = new THREE.Color(), warm = new THREE.Color('#ffd9a8');

  function restore() {
    SH.ambient(1);
    extra.visible = lensPts.visible = blindPts.visible = false;
    for (const f of fx) {
      if (f.auto) { f.mesh.material.uniforms.uColor.value.copy(f.col0); f.mesh.material.uniforms.uOpacity.value = f.op0; }
      if (f.light) { f.light.color.copy(f.col0); f.light.intensity = f.int0; }
    }
    lampCol.array.set(lamp0); lampCol.needsUpdate = true; main.lamps.material.size = size0;
  }

  return {
    state: S, levels,
    get k() { return k; },
    setActive(on) { active = on; if (!on) { S.bump = {}; S.blind = false; } },
    applyLook(i) {
      S.look = (i + LOOKS.length) % LOOKS.length;
      const L = LOOKS[S.look];
      S.bpm = L.bpm; S.size = L.size;
      for (const n of GROUPS) S[n] = { ...L[n] };
    },
    // volá sa po mainStage.update (ten nastaví automatický pohyb), tu sa primieša show diváka
    update(dt) {
      if (!active && k === 0) return;
      k = clamp(k + (active ? dt : -dt) / 0.8, 0, 1);
      if (k === 0) { restore(); return; }
      const e = k * k * (3 - 2 * k);
      extra.visible = lensPts.visible = true;
      SH.ambient(1 - e); // vlastné lasery stageu ustúpia pultu
      ph += dt * Math.PI * 2 * S.bpm / 60; hue += dt * S.bpm / 900;
      const near = (r) => 1 - Math.exp(-dt * r);
      master += ((S.blackout ? 0 : S.master) - master) * near(16);
      blind += ((S.blind ? 1 : 0) - blind) * near(S.blind ? 22 : 4);
      blindPts.visible = blind > 0.004;
      for (const n of GROUPS) {
        for (const m of MOVES) amp[n][m] += ((S[n].move === m ? 1 : 0) - amp[n][m]) * near(5);
        for (const m of PULSES) amp[n][m] += ((S[n].pulse === m ? 1 : 0) - amp[n][m]) * near(9);
        levels[n].v = levels[n].r = levels[n].g = levels[n].b = 0;
      }
      const m = ph * 0.25;
      for (const f of fx) {
        const s = S[f.grp], a = amp[f.grp], bump = S.bump[f.grp];
        if (s.col === 'rainbow') c.setHSL((((f.n > 1 ? f.i / f.n : 0) + hue) % 1 + 1) % 1, 1, 0.5); else c.copy(lin[s.col]);
        const kc = near(9);
        f.r += (c.r - f.r) * kc; f.g += (c.g - f.g) * kc; f.b += (c.b - f.b) * kc;
        f.dim += ((bump ? 1 : s.dim) - f.dim) * near(bump ? 40 : 14);
        // stmievacie efekty
        const chase = Math.pow(0.5 + 0.5 * Math.cos(ph - f.i / f.n * Math.PI * 4), 4);
        const pulse = 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.cos(ph), 2);
        const slot = ph / Math.PI * 2, spark = hash(f.i + 1, Math.floor(slot)) > 0.6 ? 1 - 0.7 * (slot % 1) : 0.05;
        let v = a.steady + a.chase * chase + a.pulse * pulse + a.sparkle * spark;
        if (bump) v = 1;
        const out = f.dim * clamp(v, 0, 1) * master;
        const L = levels[f.grp]; L.v += out / f.n; L.r += f.r / f.n; L.g += f.g / f.n; L.b += f.b / f.n;

        if (f.mesh) {
          let [lean, tilt] = POSITIONS[s.pos](f.u, f.i);
          if (f.fan !== undefined) { // laser: vejár okolo smeru svojho zväzku
            const [l0, t0] = POSITIONS[s.pos](f.x < 0 ? -0.35 : 0.35, f.x < 0 ? 0 : 1);
            lean = l0 + f.fan * (s.pos === 'up' ? 0.25 : 0.75); tilt = t0 * 0.8;
          }
          lean += s.pan * 0.9; tilt += s.tilt * 0.9;
          const q = 0.25 + S.size;
          lean += q * (a.circle * 0.4 * Math.cos(m * 2 + f.i * 0.4) + a.sweep * 0.8 * Math.sin(m * 1.3 + hash(f.i, 3) * 6.28) + a.wave * 0.12 * Math.sin(m + f.i * 0.5));
          tilt += q * (a.wave * 0.5 * Math.sin(m * 2 + f.i * 0.55) + a.circle * 0.4 * Math.sin(m * 2 + f.i * 0.4) + a.sweep * 0.35 * Math.sin(m * 1.7 + hash(f.i, 7) * 6.28));
          if (f.side) lean = f.side * clamp(f.side * lean, 0.14, 1.2); // rohové beamy len smerom von od LED
          if (main.show && f.grp === 'beams') { const d = Math.sign(f.x); lean = d * Math.max(d * lean, -0.6); } // krídla V sú pred diskom: dovnútra len tak, aby lúč prešiel nad LED
          if (f.base !== undefined) { lean = f.base + clamp(lean, -1, 1) * 0.25; tilt = clamp(tilt * 0.4, -0.3, 0.3); }
          else { lean = clamp(lean, -1.25, 1.25); tilt = clamp(tilt, -0.45, 1.2); }
          f.lean += (lean - f.lean) * near(5); f.tilt += (tilt - f.tilt) * near(5);
          const r = f.mesh.rotation, U = f.mesh.material.uniforms, op = BEAM_K * (f.k ?? 1) * out;
          if (f.auto) {
            r.x = lerp(r.x, f.tilt, e); r.z = lerp(r.z, -f.lean, e);
            U.uColor.value.setRGB(lerp(f.col0.r, f.r, e), lerp(f.col0.g, f.g, e), lerp(f.col0.b, f.b, e));
            U.uOpacity.value = lerp(f.op0, op, e);
          } else {
            r.set(f.tilt, 0, -f.lean); U.uColor.value.setRGB(f.r, f.g, f.b); U.uOpacity.value = op * e;
            f.mesh.visible = op * e > 0.0005;
          }
        }
        const kl = 0.03 + 3.4 * out;
        if (f.lamp) { const j = f.lamp[1] * 3, A = lampCol.array; A[j] = lerp(lamp0[j], f.r * kl, e); A[j + 1] = lerp(lamp0[j + 1], f.g * kl, e); A[j + 2] = lerp(lamp0[j + 2], f.b * kl, e); }
        if (f.len !== undefined) lensPts.geometry.attributes.color.setXYZ(f.len, f.r * kl * e, f.g * kl * e, f.b * kl * e);
        if (f.light) {
          const b = blind * (f.i < 3 ? 1 : 0.4);
          f.light.color.setRGB(lerp(f.col0.r, lerp(f.r, warm.r, b), e), lerp(f.col0.g, lerp(f.g, warm.g, b), e), lerp(f.col0.b, lerp(f.b, warm.b, b), e));
          f.light.intensity = f.int0 * lerp(1, out * 2.2 + b * 5, e);
        }
      }
      lampCol.needsUpdate = lensPts.geometry.attributes.color.needsUpdate = true;
      main.lamps.material.size = lerp(size0, 2.4, e);
      const bc = blindPts.geometry.attributes.color;
      for (let i = 0; i < bc.count; i++) bc.setXYZ(i, warm.r * blind * 2.6 * e, warm.g * blind * 2.6 * e, warm.b * blind * 2.6 * e);
      bc.needsUpdate = true;
    },
  };
}
