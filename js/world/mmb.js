// NÁDVORIE MMB – celý reálny 3D sken (aj západná stena s balkónom a južné krídlo; preč len visiaca veža a úlomky)
// + projekcia na štít presne z balkóna, odkiaľ sa reálne premietalo (kamera "Camera_Main" uložená v GLB).
// Projektor = SpotLight s textúrou. Zastávka MMB = pohľad z balkóna (vracia sa ako `balcony`).
// Svetlo je mäkké a neviditeľné (žiadne svietiace gule): teplé rozptýlené svetlo zhora + slabé od kapely.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { W } from '../config.js';
import { rng, uni, ver } from '../util.js';
import { makePeople } from './crowd.js';

const deg = THREE.MathUtils.degToRad;

// three.js svieti mimo obrázka projektora (časť kužeľa mimo jeho frustum) čistou bielou -> na stene vznikal biely kotúč.
// Projektor mimo obrazu nesvieti vôbec (map má len tento jeden SpotLight).
const OUT = 'inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color';
if (THREE.ShaderChunk.lights_fragment_begin.includes(OUT))
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(OUT, 'inSpotLightMap ? directLight.color * spotColor.rgb : vec3( 0.0 )');

export async function buildMMB(scene, L, info, onProgress) {
  // GitHub Pages posiela GLB gzipnutý: e.total = komprimovaná veľkosť, e.loaded = rozbalené bajty.
  // Preto delíme väčšou z (total, skutočná veľkosť súboru z mmb_info.json) a orežeme na 0..1.
  const size = Math.max(info.glb_bytes || 0, 1);
  const gltf = await new GLTFLoader().loadAsync(ver('assets/models/mmb_scan.glb'), (e) =>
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
  // štít sa pozerá smerom L.meta.mmb_rot (0 = k divákom, ako stage v rade)
  outer.rotation.y = (L.meta.mmb_rot ?? 0) - Math.atan2(nh.x, nh.y);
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
  const band = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(0.62, 0.62, 0.62) }));
  const off = info.band_billboard.offset_from_facade;
  band.position.set(f[0] + nh.x * off, info.ground_y + bh / 2 + 0.6, f[2] + nh.y * off);
  band.rotation.y = Math.atan2(nh.x, nh.y);
  inner.add(band);

  // --- ľudia na nádvorí
  const R = rng(31);
  const tmp = new THREE.Vector3();
  const pts = [];
  const toMap = (lx, lz, h = 0) => { tmp.set(lx, info.ground_y + h, lz); inner.localToWorld(tmp); return [tmp.x, -tmp.z, tmp.y]; };
  for (let k = 0; k < 320; k++) {
    const d = uni(R, 4.5, 17), s = uni(R, -8.5, 8.5);
    const [x, y] = toMap(f[0] + nh.x * d - nh.y * s, f[2] + nh.y * d + nh.x * s);
    pts.push([x, y]);
  }
  const [fx, fy] = toMap(f[0], f[2]);
  const people = makePeople(pts, 41, [fx, fy]);
  scene.add(people);
  // mäkké svetlo bez viditeľných zdrojov: rozptýlené teplé zhora (ako odraz mesta a okien), slabé od kapely pri štíte,
  // studené z neba cez otvorenú strechu nádvoria
  const fill = (col, k, dist, lx, lz, h) => {
    const l = new THREE.PointLight(col, k, dist, 2);
    const [x, y, hh] = toMap(lx, lz, h); l.position.set(x, hh, -y);
    scene.add(l);
  };
  fill('#ffcf9c', 140, 46, f[0] + nh.x * 11, f[2] + nh.y * 11, 15);
  fill('#ffb070', 50, 18, f[0] + nh.x * 3.5, f[2] + nh.y * 3.5, 2.5);
  fill('#9fb4e6', 60, 40, f[0] + nh.x * 18, f[2] + nh.y * 18, 18);

  // pohľad z balkóna: presne miesto projektora (Camera_Main); širší objektív (fov v main.js) ukáže aj boky nádvoria
  let balcony = null;
  if (cam) {
    const p = cam.getWorldPosition(new THREE.Vector3());
    const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    const facadeW = inner.localToWorld(new THREE.Vector3(f[0], f[1], f[2]));
    balcony = { pos: p.clone().addScaledVector(fw, 0.4).add(new THREE.Vector3(0, 0.25, 0)), look: facadeW };
  }
  return { group: outer, projector: proj, facadeMap: [fx, fy], balcony };
}
