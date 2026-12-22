// UNITY (spoločná práca) – nádvorie Mirbachovho paláca s fontánou, hadicami, ľuďmi a LED stromami.
// Model: assets/models/unity.glb (z _build/unity3d/build_unity_glb.py – zlúčené podľa materiálu, kvantované).
// Stojí na mieste UNITY v rade spoločných prác (config.js -> unity), predná stena smerom k hlavnému stageu je
// odrezaná, aby kamera videla dovnútra. LED vetvy pulzujú od koreňov po konce (atribút _tree = strom, úroveň).
import * as THREE from 'three';
import { CONFIG, W } from '../config.js';
import { loadGLB, calm } from '../util.js';

const CUT_Z = 5.2;   // m – všetko stavebné bližšie ku kamere (lokálne +z) sa odreže (predná stena s oknami)
const DIM = 0.45;    // noc: farby modelu stlmené
const FACADE = ['wall', 'trim', 'glass', 'black', 'warm', 'steel', 'stone'];

// trojuholníky s ťažiskom za CUT_Z (lokálne z) vyhodí
function cutFront(mesh) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  if (!idx) return;
  mesh.updateMatrix();
  const m = mesh.matrix, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const keep = [];
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(m);
    b.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(m);
    c.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(m);
    if ((a.z + b.z + c.z) / 3 < CUT_Z) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  }
  g.setIndex(keep);
}

// svetlá a zastávka sú hneď; model (load) sa sťahuje na pozadí. warm = skompiluje shadery modelu skôr, než sa ukáže
export function buildUnity(scene) {
  const U = CONFIG.unity;
  const root = new THREE.Group(); root.name = 'UNITY';
  root.position.set(...W(U.p[0], U.p[1]));
  root.rotation.y = U.rot; // lokálne +z (predok, kde stojí kamera) -> k hlavnému stageu

  const uTime = { value: 0 };
  async function load(warm) {
    const model = (await loadGLB('assets/models/unity.glb')).scene;
    await calm();
    let click = null;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = true;
      if (o.name === 'led') {
        // LED vetvy: neosvetlené, pulz putuje od koreňov (úroveň 4) cez kmeň (0) až po konce (3)
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide });
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uTime = uTime;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 _tree;\nuniform float uTime;\nvarying float vGlow;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              float lvl = _tree.y > 3.5 ? -1.0 : _tree.y;
              float ph = uTime * 1.3 - lvl * 0.9 + _tree.x * 1.7;
              vGlow = 0.12 + 0.88 * pow(0.5 + 0.5 * sin(ph), 4.0);`);
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vGlow;')
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.55, 0.7, 1.0), vec3(1.25, 1.2, 1.1), vGlow) * vGlow * 0.85;');
        };
        o.material = mat;
        return;
      }
      const m = o.material;
      if (m.color) m.color.multiplyScalar(o.name === 'people' ? 1 : DIM);
      if (o.name === 'people') { m.vertexColors = true; m.color.setScalar(0.8); }
      if (o.name === 'water') Object.assign(m, { roughness: 0.15, metalness: 0.3, emissive: new THREE.Color('#0d2233') });
      if (FACADE.includes(o.name)) cutFront(o);
      if (o.name === 'wall') click = o;
    });
    if (click) click.userData.work = 'unity'; // klik na nádvorie z diaľky -> presun sem
    model.visible = false; root.add(model); // ukáže sa až hotový
    await warm(model);
    model.visible = true;
  }

  // svetlo: chladná žiara LED stromov nad nádvorím + teplé prisvietenie fasád (noc)
  const L = (light, x, y, z) => { light.position.set(x, y, z); root.add(light); return light; };
  L(new THREE.PointLight('#bcd2ff', 150, 26, 2), 0, 6, 0);
  L(new THREE.PointLight('#ffcf9c', 120, 22, 2), -8, 3, -6);
  L(new THREE.PointLight('#ffcf9c', 120, 22, 2), 8, 3, -6);
  L(new THREE.PointLight('#9fb4e6', 70, 18, 2), 0, 2.5, 4);
  scene.add(root);
  root.updateMatrixWorld(true);

  // zastávka: zhora od odrezanej prednej steny, pohľad na fontánu so sochou
  const pos = root.localToWorld(new THREE.Vector3(...U.cam));
  const look = root.localToWorld(new THREE.Vector3(...U.look));
  return {
    group: root, stop: { pos, look }, load,
    update(t) { uTime.value = t; },
  };
}
