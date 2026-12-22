// NÁDVORIE MMB – celý reálny 3D sken bez orezania (aj s vežou), export `_build/mmb3d/export_mmb_raw.py`
// + projekcia na štít presne z balkóna, odkiaľ sa reálne premietalo (kamera "Camera_Main" uložená v GLB).
// Projektor = SpotLight s textúrou. Zastávka MMB = pohľad z balkóna (vracia sa ako `balcony`).
// Svetlo je mäkké a neviditeľné (žiadne svietiace gule): teplé rozptýlené svetlo zhora + slabé pri štíte.
import * as THREE from 'three';
import { CONFIG, W } from '../config.js';
import { rng, uni, ver, loadGLB, calm, PHONE } from '../util.js';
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

// --- OBRAZ PROJEKTORA v shaderi (výkon). Predtým sa každý snímok videa kreslil do 2D plátna PROJ.size² (čierne
// pozadie, video v obdĺžniku RECT, orezané obrysom štítu) a plátno sa nahrávalo do GPU – na notebooku s dvoma GPU to
// zhodilo celý web na ~25 fps. Teraz je mapa projektora priamo VideoTexture a to isté (obdĺžnik + maska s 1 px
// vyhladením ako canvas clip) počíta shader v súradniciach toho istého plátna. Obraz je rovnaký.
const PK = 1 + PROJ.down, PN = PROJ.size;
const RECT = { w: 0.5625 / PK * PN * PROJ.width, y: PN / 2 * (1 - 1 / PK) };
RECT.x = (PN - RECT.w) / 2; RECT.h = (PN - RECT.y) * PROJ.height;
// obrys štítu v zábere Camera_Main (540×960 px, ako v _build/mmb3d/proj_img.py) -> px plátna; spodok ide až na okraj
const camPx = (px, py) => [PN / 2 + (px / 540 * 2 - 1) * 0.5625 / PK * PN / 2, PN / 2 + (py / 960 * 2 - 1) / PK * PN / 2];
const POLY = [...PROJ.outline.map(([px, py]) => camPx(px, py)), [camPx(PROJ.outline.at(-1)[0], 0)[0], PN], [camPx(PROJ.outline[0][0], 0)[0], PN]];
const PROJ_TEST = new URLSearchParams(location.search).has('projtest'); // ladenie: celá maska svieti na bielo
{
  const f = (v) => v.toFixed(4);
  const glsl = `
#if NUM_SPOT_LIGHT_MAPS > 0
const int MMB_PN = ${POLY.length};
const vec2 MMB_POLY[MMB_PN] = vec2[MMB_PN](${POLY.map(([x, y]) => `vec2(${f(x)}, ${f(y)})`).join(', ')});
float mmbSdPoly( vec2 p ) {
	float d = dot( p - MMB_POLY[0], p - MMB_POLY[0] ); float s = 1.0;
	for ( int i = 0, j = MMB_PN - 1; i < MMB_PN; j = i, i ++ ) {
		vec2 e = MMB_POLY[j] - MMB_POLY[i]; vec2 w = p - MMB_POLY[i];
		vec2 b = w - e * clamp( dot( w, e ) / dot( e, e ), 0.0, 1.0 );
		d = min( d, dot( b, b ) );
		bvec3 c = bvec3( p.y >= MMB_POLY[i].y, p.y < MMB_POLY[j].y, e.x * w.y > e.y * w.x );
		if ( all( c ) || all( not( c ) ) ) s *= -1.0;
	}
	return s * sqrt( d );
}
vec4 mmbProj( sampler2D map, vec2 uv ) {
	vec2 X = vec2( uv.x, 1.0 - uv.y ) * ${f(PN)};            // px plátna (y dole), ako pri canvas
	float a = clamp( 0.5 - mmbSdPoly( X ), 0.0, 1.0 );        // maska štítu, 1 px vyhladenie
	${PROJ_TEST ? 'return vec4( vec3( a ), 1.0 );' : ''}
	vec2 rc = vec2( ${f(RECT.x + RECT.w / 2)}, ${f(RECT.y + RECT.h / 2)} ), rh = vec2( ${f(RECT.w / 2)}, ${f(RECT.h / 2)} );
	vec2 q = abs( X - rc ) - rh;
	float ar = clamp( 0.5 - ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ), 0.0, 1.0 );
	vec2 r = ( X - ( rc - rh ) ) / ( 2.0 * rh );
	return vec4( texture2D( map, vec2( r.x, 1.0 - r.y ) ).rgb * a * ar, 1.0 );
}
#endif
`;
  const DECL = 'uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];\n#endif';
  const SAMPLE = 'spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );';
  if (THREE.ShaderChunk.shadowmap_pars_fragment.includes(DECL) && THREE.ShaderChunk.lights_fragment_begin.includes(SAMPLE)) {
    THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(DECL, DECL + glsl);
    THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(SAMPLE,
      'spotColor = inSpotLightMap ? mmbProj( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy ) : vec4( 0.0 );');
  } else console.warn('mmb: three.js shader chunk sa zmenil – projekcia bez masky');
}

// Svetlá, projektor a zastávka sú hneď (počet svetiel sa potom nemení = žiadne prekompilovanie); sken (load) a video
// projekcie sa sťahujú na pozadí. warm = skompiluje shadery skenu skôr, než sa ukáže
// textúra skenu 4096 px zaberie v grafike 85 MB, 2048 px len 21 MB (Safari na telefóne inak stránku zavrie)
function shrink(tex, max) {
  const img = tex.image, k = max / Math.max(img.width, img.height);
  if (k >= 1) return;
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  img.close?.();
  tex.image = cv; tex.needsUpdate = true;
}

export function buildMMB(scene, L, info, camera) {
  // --- obsah projekcie: skutočné rendre mappingu (Rendre/Final: AH, D, TTDMT) ako slučka videa.
  // Video je priamo mapa projektora; umiestnenie na štít (od vrcholu po vrch dverí) a masku robí shader (mmbProj).
  const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none' });
  // náhľad na githacku presmeruje video na inú doménu; bez CORS by ho WebGL odmietlo ako textúru
  video.crossOrigin = 'anonymous';
  const projTex = new THREE.VideoTexture(video);
  projTex.colorSpace = THREE.SRGBColorSpace;
  projTex.minFilter = THREE.LinearFilter; projTex.generateMipmaps = false;
  const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"');
  video.src = ver(mp4 ? 'assets/proj/mmb_mapping.mp4' : 'assets/proj/mmb_mapping.webm');
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  // telefón: video (6 MB) sa sťahuje, až keď sa ide na MMB
  let wanted = !PHONE;
  const play = () => { if (wanted) video.play().catch(() => {}); };
  addEventListener('festival:depart', (e) => { if (e.detail.id === 'mmb' && !wanted) { wanted = true; video.preload = 'auto'; play(); } });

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
  scene.add(outer);
  outer.updateMatrixWorld(true);

  // --- projektor
  // kamera projektora (Camera_Main) z mmb_info.json; vfov = vertikálne FOV (obraz 9:16)
  const vfov = 2 * Math.atan(info.camera_main.sensor_height / 2 / info.camera_main.lens) * 180 / Math.PI;
  const camPos = inner.localToWorld(new THREE.Vector3(...cp));
  const camDir = new THREE.Vector3(...cf).transformDirection(inner.matrixWorld), camUp = new THREE.Vector3(...info.camera_main.up).transformDirection(inner.matrixWorld);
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
  // obdĺžnik obrazu (RECT) a maska štítu (POLY) sú hore v shaderi (mmbProj): obraz len na prednej stene štítu
  proj.position.copy(camPos);
  proj.target.position.copy(camPos).addScaledVector(camDir, 30);
  proj.shadow.camera.up.copy(camUp); // natočenie (roll) projektora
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
  people.visible = false; // až so skenom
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

  // svetlá veže: zasvietia, keď sa nájde v skene
  const up = new THREE.SpotLight('#ffcf98', 0, 90, 0.42, 0.6, 2), glow = new THREE.PointLight('#ffd7a8', 0, 26, 2);
  scene.add(up, up.target, glow);
  let bound = null;

  async function load(warm) {
    if (wanted) video.preload = 'auto'; // prehrávanie spustí update()
    const gltf = await loadGLB('assets/models/mmb_scan.glb');
    await calm();
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        o.geometry.computeVertexNormals(); // v súbore nie sú; potrebuje ich normalBias tieňa projektora (sken sa svieti plocho)
        const m = o.material;
        if (PHONE && m.map) shrink(m.map, 2048);
        m.vertexColors = false; // farba je v textúre skenu (denná) -> stmavená na noc
        m.color.setScalar(0.46);
        m.roughness = 0.9; m.metalness = 0;
        m.side = THREE.DoubleSide;
        m.needsUpdate = true;
      }
    });
    outer.visible = false; // ukáže sa až hotové
    inner.add(gltf.scene);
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
      up.position.copy(base); up.target.position.copy(towerW); up.intensity = 2600;
      glow.intensity = 90;
      glow.position.copy(inner.localToWorld(c.clone().add(new THREE.Vector3(nh.x * 6, -sz.y * 0.2, nh.y * 6))));
    }

    await warm(outer);
    outer.visible = people.visible = true;
    bound = new THREE.Box3().setFromObject(outer).getBoundingSphere(new THREE.Sphere());
  }

  // pohľad z balkóna: presne miesto projektora (Camera_Main); širší objektív (fov v main.js) ukáže aj boky nádvoria
  // pohľad smerom projektora (s jeho sklonom), takže obraz na štíte je v strede záberu
  const balcony = { pos: camPos, look: camPos.clone().addScaledVector(camDir, 20) };
  // Video beží (dekóduje sa a nahráva do GPU) len keď je MMB v zábere a kamera blízko. Mimo záberu stojí – projekcia
  // aj tak nie je vidieť a je to slučka, takže pauza sa nedá postrehnúť (doma to bolo 36 vs 262 fps na RTX).
  const near = new THREE.Vector3();
  outer.getWorldPosition(near);
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  const inView = () => {
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return frustum.setFromProjectionMatrix(pv).intersectsSphere(bound);
  };
  let wantPlay = false;
  // keď prehliadač nedovolí autoplay, spustí ho klik; touchend: na iOS je povolením prehrávania až koniec dotyku, nie pointerdown
  for (const ev of ['pointerdown', 'touchend']) addEventListener(ev, () => { if (wantPlay) play(); });
  return {
    group: outer, projector: proj, facadeMap: [fx, fy], balcony, load,
    update() {
      if (!bound) return; // sken sa ešte sťahuje
      wantPlay = camera.position.distanceTo(near) <= 260 && inView();
      if (!wantPlay) { if (!video.paused) video.pause(); return; }
      if (video.paused) play();
    },
  };
}
