// NÁDVORIE MMB – reálny 3D sken (orezaný, bez 2 nepoužitých stien) + projekcia na štít presne z pozície,
// odkiaľ sa reálne premietalo (kamera "Camera_Main" uložená v GLB). Projektor = SpotLight s textúrou.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { W } from '../config.js';
import { rng, uni } from '../util.js';
import { makePeople } from './crowd.js';
import { glowPoints, groundPools } from './glow.js';

const deg = THREE.MathUtils.degToRad;

// odstráni odtrhnutý kus strechy nad ľavým krídlom (zvyšok skenu trčiaci do neba)
function trimFlap(geo) {
  const p = geo.attributes.position, idx = geo.index;
  if (!idx) return;
  const bad = (i) => p.getY(i) > 16.8 && p.getX(i) < 2;
  const keep = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (!(bad(a) || bad(b) || bad(c))) keep.push(a, b, c);
  }
  geo.setIndex(keep);
}

export async function buildMMB(scene, L, info, onProgress) {
  // GitHub Pages posiela GLB gzipnutý: e.total = komprimovaná veľkosť, e.loaded = rozbalené bajty.
  // Preto delíme väčšou z (total, skutočná veľkosť súboru z mmb_info.json) a orežeme na 0..1.
  const size = Math.max(info.glb_bytes || 0, 1);
  const gltf = await new GLTFLoader().loadAsync('assets/models/mmb_scan.glb', (e) =>
    onProgress?.(Math.min(1, e.loaded / Math.max(e.total || 0, size))));
  const tl = new THREE.TextureLoader();
  const [projTex, bandTex] = await Promise.all([tl.loadAsync('assets/proj/mmb_projection.jpg'), tl.loadAsync('assets/proj/band.jpg')]);
  projTex.colorSpace = bandTex.colorSpace = THREE.SRGBColorSpace;

  const n = info.facade_normal, f = info.facade_point;
  const nh = new THREE.Vector2(n[0], n[2]).normalize();
  // stred nádvoria (9 m pred štítom) -> pozícia MMB v mape; štít otočený k uličke (smer -45°)
  const pivot = new THREE.Vector3(f[0] + nh.x * 9, info.ground_y, f[2] + nh.y * 9);
  const outer = new THREE.Group(); outer.name = 'MMB';
  outer.position.set(...W(L.meta.mmb[0], L.meta.mmb[1]));
  // štít sa pozerá k uličke: MMB vpravo -> smer -45°, MMB vľavo -> +45°
  outer.rotation.y = deg(-45 * Math.sign(L.meta.mmb[0] || 1)) - Math.atan2(nh.x, nh.y);
  const inner = new THREE.Group(); inner.position.copy(pivot).negate();
  outer.add(inner);
  inner.add(gltf.scene);

  let cam = null;
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      m.vertexColors = false; // farba je v textúre skenu (denná) -> stmavená na noc
      m.color.setScalar(0.42);
      m.roughness = 0.9; m.metalness = 0;
      trimFlap(o.geometry);
      m.side = THREE.DoubleSide;
      m.needsUpdate = true;
    }
    if (o.isCamera) cam = o;
  });
  scene.add(outer);
  outer.updateMatrixWorld(true);

  // --- projektor
  const proj = new THREE.SpotLight(0xffffff, 34, 42, deg(22), 0, 0);
  proj.map = projTex;
  proj.castShadow = true;
  proj.shadow.mapSize.set(2048, 2048);
  proj.shadow.bias = -0.0004;
  proj.shadow.normalBias = 0.04;
  proj.shadow.camera.near = 1; proj.shadow.camera.far = 45;
  const vfov = cam ? cam.fov : 37.8; // vertikálne FOV projekcie (obraz 9:16 je vycentrovaný v štvorci)
  proj.shadow.focus = vfov / 2 / 22;
  if (cam) {
    const p = cam.getWorldPosition(new THREE.Vector3());
    const q = cam.getWorldQuaternion(new THREE.Quaternion());
    proj.position.copy(p);
    proj.target.position.copy(p).add(new THREE.Vector3(0, 0, -1).applyQuaternion(q).multiplyScalar(30));
    proj.shadow.camera.up.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(q)); // natočenie (roll) projektora
  }
  scene.add(proj, proj.target);

  // --- kapela pred štítom (billboard z fotky, additívne)
  const bw = info.band_billboard.width, bh = bw * bandTex.image.height / bandTex.image.width;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(0.9, 0.9, 0.9) }));
  const off = info.band_billboard.offset_from_facade;
  band.position.set(f[0] + nh.x * off, info.ground_y + bh / 2 + 0.6, f[2] + nh.y * off);
  band.rotation.y = Math.atan2(nh.x, nh.y);
  inner.add(band);

  // --- ľudia na nádvorí + teplé lampy
  const R = rng(31);
  const tmp = new THREE.Vector3();
  const pts = [], lampsW = [], poolsW = [];
  const toMap = (lx, lz, h = 0) => { tmp.set(lx, info.ground_y + h, lz); inner.localToWorld(tmp); return [tmp.x, -tmp.z, tmp.y]; };
  for (let k = 0; k < 320; k++) {
    const d = uni(R, 4.5, 17), s = uni(R, -8.5, 8.5);
    const [x, y] = toMap(f[0] + nh.x * d - nh.y * s, f[2] + nh.y * d + nh.x * s);
    pts.push([x, y]);
  }
  const [fx, fy] = toMap(f[0], f[2]);
  const people = makePeople(pts, 41, [fx, fy]);
  scene.add(people);
  for (const s of [-9, -3, 3, 9]) {
    const [x, y, h] = toMap(f[0] + nh.x * 18 - nh.y * s, f[2] + nh.y * 18 + nh.x * s, 4);
    lampsW.push({ p: [x, h, -y], c: '#ffcf96', k: 2.6 });
    poolsW.push({ x, z: -y, r: 9, c: '#ffc890', a: 0.3 });
  }
  scene.add(glowPoints(lampsW, 1.2), groundPools(poolsW));
  const warm = new THREE.PointLight('#ffb878', 160, 40, 2);
  { const [x, y, h] = toMap(f[0] + nh.x * 14, f[2] + nh.y * 14, 9); warm.position.set(x, h, -y); }
  scene.add(warm);

  return { group: outer, projector: proj, facadeMap: [fx, fy] };
}
