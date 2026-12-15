// NÁDVORIE MMB – celý reálny 3D sken bez orezania (aj s vežou), export `_build/mmb3d/export_mmb_raw.py`
// + projekcia na štít presne z balkóna, odkiaľ sa reálne premietalo (kamera "Camera_Main" uložená v GLB).
// Projektor = SpotLight s textúrou. Zastávka MMB = pohľad z balkóna (vracia sa ako `balcony`).
// Svetlo je mäkké a neviditeľné (žiadne svietiace gule): teplé rozptýlené svetlo zhora + slabé pri štíte.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG, W } from '../config.js';
import { rng, uni, ver } from '../util.js';
import { makePeople } from './crowd.js';

const deg = THREE.MathUtils.degToRad;

// three.js svieti mimo obrázka projektora (časť kužeľa mimo jeho frustum) čistou bielou -> na stene vznikal biely kotúč.
// Projektor mimo obrazu nesvieti vôbec (map má len tento jeden SpotLight).
const OUT = 'inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color';
if (THREE.ShaderChunk.lights_fragment_begin.includes(OUT))
  // svetlé miesta obrazu sa mäkko stlačia podľa jasu (c / (1 + 5·max): biela 1 -> 0.17, farby ostanú sýte), aby biela projekcia
  // nezlievala fasádu do bielej machule a farebný obsah ostal sýty
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(OUT, 'inSpotLightMap ? directLight.color * ( spotColor.rgb / ( 1.0 + 5.0 * max( max( spotColor.r, spotColor.g ), spotColor.b ) ) ) : vec3( 0.0 )');

// PROJ.down: o koľko (v podiele výšky pôvodného záberu) väčšie je frustum projektora smerom dole.
// PROJ.height: výška obrazu (od vrcholu štítu) – 0.92 = okná projekcie sedia na oknách skenu (Maťo 2026-12-15, červená vs. modrá).
// PROJ.width: doladenie šírky.
// PROJ.outline: obrys prednej steny štítu v zábere projektora (px v 540×960), zľava dole cez vrchol doprava dole
const PROJ = {
  size: 768, down: 0.2, width: 1, height: 0.92,
  outline: [[34, 960], [34, 340], [44, 331], [48, 248], [275, 27], [504, 248], [508, 331], [518, 340], [518, 960]],
};

export async function buildMMB(scene, L, info, onProgress, camera) {
  // GitHub Pages posiela GLB gzipnutý: e.total = komprimovaná veľkosť, e.loaded = rozbalené bajty.
  // Preto delíme väčšou z (total, skutočná veľkosť súboru z mmb_info.json) a orežeme na 0..1.
  const size = Math.max(info.glb_bytes || 0, 1);
  const gltf = await new GLTFLoader().loadAsync(ver('assets/models/mmb_scan.glb'), (e) =>
    onProgress?.(Math.min(1, e.loaded / Math.max(e.total || 0, size))));
  // --- obsah projekcie: skutočné rendre mappingu (Rendre/Final: AH, D, TTDMT) ako slučka videa.
  // Video sa kreslí do štvorcového plátna na miesto štítu (od vrcholu po vrch dverí), zvyšok plátna je čierny.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PROJ.size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, PROJ.size, PROJ.size);
  const projTex = new THREE.CanvasTexture(canvas);
  projTex.colorSpace = THREE.SRGBColorSpace;
  const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
  const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"');
  video.src = ver(mp4 ? 'assets/proj/mmb_mapping.mp4' : 'assets/proj/mmb_mapping.webm');
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  const play = () => video.play().catch(() => {});
  play();
  addEventListener('pointerdown', play, { once: true }); // keď prehliadač nedovolí autoplay, spustí sa po prvom kliku

  const n = info.facade_normal, f = info.facade_point;
  const nh = new THREE.Vector2(n[0], n[2]).normalize();
  // stred nádvoria (9 m pred štítom) -> pozícia MMB v mape; štít otočený k uličke (smer -45°)
  const pivot = new THREE.Vector3(f[0] + nh.x * 9, info.ground_y, f[2] + nh.y * 9);
  const outer = new THREE.Group(); outer.name = 'MMB';
  outer.userData.video = video;
  // Natočenie a poloha podľa balkóna (Camera_Main): kamera na balkóne sa pozerá presne ako kamery v rade stageov
  // (smer k hlavnému stageu = mapa +y) a stojí na ich priamke (config.js -> camera.row), v x na mieste MMB.
  // Prechod k MMB je tak čistý posun do strany.
  const cf = info.camera_main.forward, cp = info.camera_main.pos;
  const th = Math.PI - Math.atan2(cf[0], cf[2]);
  outer.rotation.y = th;
  const vx = cp[0] - pivot.x, vz = cp[2] - pivot.z;
  const rx = vx * Math.cos(th) + vz * Math.sin(th), rz = -vx * Math.sin(th) + vz * Math.cos(th);
  const [mx, , ] = W(L.meta.mmb[0], 0);
  outer.position.set(mx - rx, 0, -CONFIG.camera.row.eyeY - rz);
  CONFIG.camera.row.eyeH = cp[1] - info.ground_y; // výška balkóna nad nádvorím = výška kamier celého radu
  const inner = new THREE.Group(); inner.position.copy(pivot).negate();
  outer.add(inner);
  inner.add(gltf.scene);

  let cam = null;
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      m.vertexColors = false; // farba je v textúre skenu (denná) -> stmavená na noc
      m.color.setScalar(0.46);
      m.roughness = 0.9; m.metalness = 0;
      m.side = THREE.DoubleSide;
      m.needsUpdate = true;
    }
    if (o.isCamera) cam = o;
  });
  scene.add(outer);
  outer.updateMatrixWorld(true);

  // ZADNÉ KRÍDLO PREČ (aj s balkónom a stĺpmi): všetko do 1,4 m pred kamerou sa zo skenu vyreže
  // (podlaha balkóna končí ~1 m pred kamerou). Kamera tak príde z radu stageov bokom a nič neprechádza stenou.
  const CUT = 1.4;
  {
    const fh = new THREE.Vector2(cf[0], cf[2]).normalize();
    const inv = new THREE.Matrix4().copy(inner.matrixWorld).invert(), a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3();
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry.index) return;
      const g = o.geometry, pa = g.attributes.position, idx = g.index, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const keep = [];
      for (let t = 0; t < idx.count; t += 3) {
        a.fromBufferAttribute(pa, idx.getX(t)).applyMatrix4(mw);
        b.fromBufferAttribute(pa, idx.getX(t + 1)).applyMatrix4(mw);
        c3.fromBufferAttribute(pa, idx.getX(t + 2)).applyMatrix4(mw);
        const mx2 = (a.x + b.x + c3.x) / 3 - cp[0], mz2 = (a.z + b.z + c3.z) / 3 - cp[2];
        if (mx2 * fh.x + mz2 * fh.y >= CUT) keep.push(idx.getX(t), idx.getX(t + 1), idx.getX(t + 2));
      }
      g.setIndex(keep);
    });
  }

  // --- projektor
  const vfov = cam ? cam.fov : 37.8; // vertikálne FOV kamery projektora (obraz 9:16)
  // frustum projektora je o PROJ.down väčší, aby sa obraz zmestil až po vrch dverí; kužeľ pokryje celý štvorec
  const tanF = (1 + PROJ.down) * Math.tan(deg(vfov / 2));
  const cone = Math.min(1.5, Math.atan(tanF * Math.SQRT2));
  const proj = new THREE.SpotLight(0xffffff, 40, 48, cone, 0, 0);
  proj.map = projTex;
  proj.castShadow = true;
  proj.shadow.mapSize.set(2048, 2048);
  proj.shadow.bias = -0.0004;
  proj.shadow.normalBias = 0.04;
  proj.shadow.camera.near = 1; proj.shadow.camera.far = 45;
  proj.shadow.focus = Math.atan(tanF) / cone;
  // obdĺžnik obrazu v plátne: šírka štítu ostáva, výška ide od vrcholu (v = 1) po vrch dverí (v = −1 − down)
  const k = 1 + PROJ.down, N = PROJ.size;
  const rect = { w: 0.5625 / k * N * PROJ.width, y: N / 2 * (1 - 1 / k) };
  rect.x = (N - rect.w) / 2; rect.h = (N - rect.y) * PROJ.height;
  // MASKA: obraz len na prednej stene štítu (nie na bočné steny ani strechy vzadu).
  // Obrys štítu v zábere Camera_Main (540×960 px, ako v _build/mmb3d/proj_img.py); spodok ide až na okraj plátna.
  const camPx = (px, py) => [N / 2 + (px / 540 * 2 - 1) * 0.5625 / k * N / 2, N / 2 + (py / 960 * 2 - 1) / k * N / 2];
  const mask = new Path2D();
  PROJ.outline.forEach(([px, py], i) => { const [x, y] = camPx(px, py); i ? mask.lineTo(x, y) : mask.moveTo(x, y); });
  { const [xr] = camPx(PROJ.outline.at(-1)[0], 0), [xl] = camPx(PROJ.outline[0][0], 0); mask.lineTo(xr, N); mask.lineTo(xl, N); mask.closePath(); }
  const test = new URLSearchParams(location.search).has('projtest'); // ladenie: celá maska svieti na bielo
  if (cam) {
    const p = cam.getWorldPosition(new THREE.Vector3());
    const q = cam.getWorldQuaternion(new THREE.Quaternion());
    proj.position.copy(p);
    proj.target.position.copy(p).add(new THREE.Vector3(0, 0, -1).applyQuaternion(q).multiplyScalar(30));
    proj.shadow.camera.up.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(q)); // natočenie (roll) projektora
  }
  scene.add(proj, proj.target);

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
  // okolie nádvoria: mäkké svetlo zhora na strechy a horné poschodia (ako mesačné svetlo + odraz mesta)
  fill('#c9d4ff', 170, 70, f[0] + nh.x * 9, f[2] + nh.y * 9, 34);
  fill('#ffd9b0', 80, 40, f[0] + nh.x * 14, f[2] + nh.y * 14, 6);

  // VEŽA: nájde sa v skene (najvyššie body) a nasvieti sa zdola teplým architektonickým svetlom, ako v noci v meste
  const tb = new THREE.Box3(), vtx = new THREE.Vector3(), inv = new THREE.Matrix4().copy(inner.matrixWorld).invert();
  let top = -Infinity;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const pa = o.geometry.attributes.position, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pa.count; i += 3) { vtx.fromBufferAttribute(pa, i).applyMatrix4(mw); top = Math.max(top, vtx.y); }
  });
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const pa = o.geometry.attributes.position, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pa.count; i += 3) { vtx.fromBufferAttribute(pa, i).applyMatrix4(mw); if (vtx.y > top - 14) tb.expandByPoint(vtx); }
  });
  if (!tb.isEmpty()) {
    const c = tb.getCenter(new THREE.Vector3()), sz = tb.getSize(new THREE.Vector3());
    // spodok veže v skene chýba (visela by vo vzduchu): doplní sa omietnutá šachta s pôdorysom veže až po zem
    let low = Infinity;
    const shaft = new THREE.Box3();
    const inFoot = (v, m) => v.x > tb.min.x + sz.x * m && v.x < tb.max.x - sz.x * m && v.z > tb.min.z + sz.z * m && v.z < tb.max.z - sz.z * m;
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry.index) return;
      const pa = o.geometry.attributes.position, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < pa.count; i += 2) { vtx.fromBufferAttribute(pa, i).applyMatrix4(mw); if (inFoot(vtx, 0.15)) low = Math.min(low, vtx.y); }
    });
    if (low > info.ground_y + 3 && low < Infinity) {
      gltf.scene.traverse((o) => {
        if (!o.isMesh || !o.geometry.index) return;
        const pa = o.geometry.attributes.position, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < pa.count; i += 2) { vtx.fromBufferAttribute(pa, i).applyMatrix4(mw); if (vtx.y > low - 0.5 && vtx.y < low + 4 && inFoot(vtx, -0.1)) shaft.expandByPoint(vtx); }
      });
      if (!shaft.isEmpty()) {
        // šachta končí tesne POD najnižším bodom skenu veže a je o kus užšia -> nikde nezakryje skutočný model
        const w = shaft.max.x - shaft.min.x - 1.2, d = shaft.max.z - shaft.min.z - 1.2, h = low - 0.25 - info.ground_y;
        const plaster = new THREE.MeshStandardMaterial({ color: new THREE.Color('#cdb894').multiplyScalar(0.46), roughness: 0.92, emissive: new THREE.Color('#2a2218') });
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plaster);
        box.position.set((shaft.min.x + shaft.max.x) / 2, info.ground_y + h / 2, (shaft.min.z + shaft.max.z) / 2);
        box.castShadow = box.receiveShadow = true;
        inner.add(box);
      }
    }
    const towerW = inner.localToWorld(c.clone());
    const base = inner.localToWorld(new THREE.Vector3(c.x, info.ground_y + 1, c.z).add(new THREE.Vector3(nh.x, 0, nh.y).multiplyScalar(14)));
    const up = new THREE.SpotLight('#ffcf98', 2600, 90, 0.42, 0.6, 2);
    up.position.copy(base); up.target.position.copy(towerW);
    scene.add(up, up.target);
    const glow = new THREE.PointLight('#ffd7a8', 90, 26, 2);
    glow.position.copy(inner.localToWorld(c.clone().add(new THREE.Vector3(nh.x * 6, -sz.y * 0.2, nh.y * 6))));
    scene.add(glow);
  }

  // pohľad z balkóna: presne miesto projektora (Camera_Main); širší objektív (fov v main.js) ukáže aj boky nádvoria
  let balcony = null;
  if (cam) {
    const p = cam.getWorldPosition(new THREE.Vector3());
    // presne miesto projektora; pohľad smerom projektora (s jeho sklonom), takže obraz na štíte je v strede záberu
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    balcony = { pos: p.clone(), look: p.clone().addScaledVector(dir, 20) };
  }
  // video do plátna len keď je kamera blízko (inak zbytočné nahrávanie textúry do GPU)
  let lastT = -1;
  const near = new THREE.Vector3();
  outer.getWorldPosition(near);
  return {
    group: outer, projector: proj, facadeMap: [fx, fy], balcony,
    update() {
      if (!camera || camera.position.distanceTo(near) > 260 || video.readyState < 2 || video.currentTime === lastT) return;
      lastT = video.currentTime;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, N, N);
      ctx.save(); ctx.clip(mask);
      if (test) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, N, N); } else ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      projTex.needsUpdate = true;
    },
  };
}
