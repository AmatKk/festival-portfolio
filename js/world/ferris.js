// RUSKÉ KOLESO – pomaly sa točí, kabínky ostávajú zvislo, LED na venci.
import * as THREE from 'three';
import { W } from '../config.js';
import { glowPoints } from './glow.js';

export function buildFerris(scene, L) {
  const wheels = [];
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8b8c0, metalness: 0.8, roughness: 0.35 });
  for (const f of L.ferris_wheels) {
    const R = f.diam / 2, hub = R + 3;
    const root = new THREE.Group(); root.position.set(...W(f.p[0], f.p[1])); root.rotation.y = -f.a;
    // A-nohy
    for (const z of [-2.4, 2.4]) for (const s of [-1, 1]) {
      const len = Math.hypot(hub, R * 0.55);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, len, 6), steel);
      leg.position.set(s * R * 0.275, hub / 2, z); leg.rotation.z = s * Math.atan2(R * 0.55, hub);
      root.add(leg);
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 5.6, 12), steel); axle.rotation.x = Math.PI / 2; axle.position.y = hub; root.add(axle);
    const wheel = new THREE.Group(); wheel.position.y = hub; root.add(wheel);
    for (const z of [-1.6, 1.6]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.25, 6, 96), steel); rim.position.z = z; wheel.add(rim);
      for (let k = 0; k < 30; k++) {
        const an = k / 30 * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, R, 4), steel);
        sp.position.set(Math.cos(an) * R / 2, Math.sin(an) * R / 2, z); sp.rotation.z = an - Math.PI / 2;
        wheel.add(sp);
      }
    }
    const leds = [];
    for (let k = 0; k < 120; k++) {
      const an = k / 120 * Math.PI * 2;
      for (const z of [-1.6, 1.6]) leds.push({ p: [Math.cos(an) * R, Math.sin(an) * R, z], c: k % 2 ? '#ffd28c' : '#ff9ad2', k: 2.4 });
    }
    wheel.add(glowPoints(leds, 0.9));
    // kabínky
    const gondolas = [];
    const gMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.5, emissive: 0xffc890, emissiveIntensity: 0.35 });
    for (let k = 0; k < 30; k++) {
      const gd = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.6), gMat);
      root.add(gd); gondolas.push({ m: gd, an: k / 30 * Math.PI * 2 });
    }
    scene.add(root);
    wheels.push({ wheel, gondolas, R, hub });
  }
  return {
    update(t) {
      for (const w of wheels) {
        const rot = t * 0.035;
        w.wheel.rotation.z = rot;
        for (const g of w.gondolas) {
          const an = g.an + rot;
          g.m.position.set(Math.cos(an) * w.R, w.hub + Math.sin(an) * w.R - 1.6, 0);
        }
      }
    },
  };
}
