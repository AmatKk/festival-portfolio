// STAGE PRE PRÁCE – každý ukazuje jednu prácu na LED. Miesta: config.js -> slots, poradie: content.js -> order.
// Zoznam pripraví main.js do L.meta.side_stages ({ p, rot, col, work }).
// Svetlá svietia len hore a na dav – nikdy cez LED.
import * as THREE from 'three';
import { W } from '../config.js';
import { ledMaterial } from './led.js';
import { rng, uni, rgbArr, glowMat, beamMat } from '../util.js';
import { glowPoints } from './glow.js';

export async function buildSideStages(scene, L) {
  const R = rng(23);
  const all = [];
  const fixtures = [];
  const box = new THREE.BoxGeometry(1, 1, 1);
  const std = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.3, ...e });
  const beamGeo = new THREE.ConeGeometry(1, 1, 16, 1, true); beamGeo.translate(0, -0.5, 0); beamGeo.rotateX(Math.PI);

  for (let i = 0; i < L.meta.side_stages.length; i++) {
    const s = L.meta.side_stages[i];
    const id = s.work;
    const col = rgbArr(s.col);
    const g = new THREE.Group(); g.name = 'side_' + id;
    g.position.set(...W(s.p[0], s.p[1]));
    g.rotation.y = s.rot; // predok (+Z lokálne) smeruje k uličke / k divákom
    const add = (mesh, x, y, z, sx, sy, sz) => { mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); g.add(mesh); return mesh; };

    add(new THREE.Mesh(box, std(0x1e1e24)), 0, 0.9, 0, 30, 1.8, 15); // deck
    add(new THREE.Mesh(box, std(0x0e0e12)), 0, 8, -7.6, 32, 16, 0.4); // zadná stena
    // LED s prácou
    const led = new THREE.Mesh(new THREE.PlaneGeometry(16, 11), await ledMaterial('work:' + id));
    led.position.set(0, 8.2, -7.3); g.add(led);
    led.name = 'LED_work_' + id;
    led.userData.work = id; // klikateľné -> presun k práci (rig.js)
    led.userData.front = new THREE.Vector3(Math.sin(s.rot), 0, Math.cos(s.rot));
    led.userData.frameW = 34; led.userData.frameH = 21; // zastávka ukáže celý stage
    led.userData.row = Math.abs(s.rot) < 0.01; // stage v rade s hlavným stageom (kamera na spoločnej priamke)
    // rám, veže, strecha
    for (const x of [-15.5, 15.5]) add(new THREE.Mesh(box, std(0x34343c)), x, 9, 6.8, 0.6, 18, 0.6);
    for (const x of [-15.5, 15.5]) add(new THREE.Mesh(box, std(0x34343c)), x, 9, -6.8, 0.6, 18, 0.6);
    add(new THREE.Mesh(box, std(0x22222a)), 0, 18, 0, 32, 0.8, 15); // strecha
    for (const x of [-14, 14]) for (let k = 0; k < 5; k++) add(new THREE.Mesh(box, std(0x101012)), x, 16 - k * 1, 6.2, 1.4, 0.9, 1); // PA
    add(new THREE.Mesh(box, glowMat(col.getStyle(), 2)), 0, 1.75, 7.52, 30, 0.08, 0.06); // svetelná hrana decku

    // beamy z hrany strechy nahor (pred LED je strecha – nič neprechádza cez obraz)
    const bulbs = [];
    for (let k = 0; k < 8; k++) {
      const x = -13 + k * 26 / 7;
      const b = new THREE.Mesh(beamGeo, beamMat(k % 2 ? col : new THREE.Color('#ffffff'), 0.05));
      b.position.set(x, 18.4, 6.8); b.scale.set(1.6, 60, 1.6);
      b.userData = { x: uni(R, -0.5, 0.5), z: uni(R, 0.05, 0.45), ph: uni(R, 0, 6.28), sp: uni(R, 0.2, 0.5) };
      g.add(b); fixtures.push(b);
      bulbs.push({ p: [x, 18.0, 6.9], c: '#fff2e0', k: 2.6 });
    }
    g.add(glowPoints(bulbs, 0.9));

    // farebné svetlo na dav pred stageom
    const spot = new THREE.SpotLight(col, 2.2e4, 62, 0.5, 0.7, 2); // krátky dosah: nesmie svietiť na susedný stage ani na MMB
    spot.position.set(0, 16, 8); spot.target.position.set(0, 0, 32);
    g.add(spot, spot.target);
    // teplé svetlo na deck
    const warm = new THREE.SpotLight('#ffcc99', 1.2e3, 0, 0.8, 0.8, 2);
    warm.position.set(0, 17, 5); warm.target.position.set(0, 1.8, -2);
    g.add(warm, warm.target);

    scene.add(g);
    all.push(g);
  }
  return {
    groups: all,
    update(t) {
      for (const b of fixtures) {
        const u = b.userData;
        b.rotation.x = u.z + Math.sin(t * u.sp + u.ph) * 0.15;
        b.rotation.z = u.x + Math.sin(t * u.sp * 0.8 + u.ph) * 0.35;
      }
    },
  };
}
