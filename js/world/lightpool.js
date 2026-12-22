// SVETLÁ PODĽA ZÁBERU – výkon bez zmeny obrazu.
// three.js počíta v každom pixeli každého osvetleného materiálu VŠETKY svetlá scény (35 spot/point), aj keď svetlo
// dosiahne len 60 m a kamera sa pozerá inam. Tu má každé svetlo guľu dosahu (distance + kužeľ); svetlo, ktorého guľa
// nezasahuje do záberu kamery, nemôže rozsvietiť žiadny viditeľný pixel -> vypne sa (obraz je identický).
// Počet svetiel v shaderi sa nesmie meniť (každá zmena = iné shadery = zaseknutie počas letu), preto ich je vždy presne
// SLOTS: najsilnejšie zo záberu a zvyšok doplnia „prázdne“ svetlá s intenzitou 0. Projektor MMB (tieň + video mapa) svieti stále.
import * as THREE from 'three';
import { calm } from '../util.js';

const SLOTS = { spot: 10, point: 6 };
// slabý stroj (quality.js)
const LITE = { spot: 5, point: 4 };
const GROUND = -1.5; // najnižší povrch areálu (rezerva pod terénom)
// svetlá bez dosahu (distance 0) dostanú dosah, kde už ich príspevok nie je vidieť (I/d² pod týmto prahom);
// okno three.js (1-(d/D)^4)^2 je pri ich cieli ~1.0, takže osvetlenie scény sa nezmení
const INF_EPS = 0.03;

const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere();
const _p = new THREE.Vector3(), _t = new THREE.Vector3();

export function createLightPool(scene) {
  const managed = [];   // { light, sphere, kind }
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o.isSpotLight || o.isPointLight) || o.userData.pool === false) return;
    if (o.castShadow || o.map) return; // projektor MMB: mení počty tieňov/máp -> stále zapnutý
    if (!o.visible) return;
    o.userData.origDistance = o.distance;
    if (!o.distance) o.distance = Math.sqrt(o.intensity / INF_EPS);
    managed.push({ light: o, kind: o.isSpotLight ? 'spot' : 'point', sphere: new THREE.Sphere() });
  });
  // prázdne svetlá (intenzita 0, ďaleko, dosah 1 m) – držia stály počet svetiel v režime pool
  const dummies = { spot: [], point: [] };
  for (const kind of ['spot', 'point']) {
    for (let i = 0; i < SLOTS[kind]; i++) {
      const l = kind === 'spot' ? new THREE.SpotLight(0x000000, 0, 1, 0.1, 0, 2) : new THREE.PointLight(0x000000, 0, 1, 2);
      l.position.set(0, -5000, 0); l.userData.pool = false; l.visible = false;
      if (l.target) { l.target.position.set(0, -5001, 0); scene.add(l.target); }
      scene.add(l); dummies[kind].push(l);
    }
  }

  // guľa dosahu vo svetových súradniciach (svetlá sa nehýbu, ale počítame každý snímok – je ich pár desiatok)
  function updateSphere(m) {
    const l = m.light;
    let R = l.distance;
    l.getWorldPosition(_p);
    if (m.kind === 'point') { m.sphere.set(_p, R); return; }
    l.target.getWorldPosition(_t);
    const dir = _t.sub(_p).normalize();
    const a = Math.min(l.angle, Math.PI / 2 - 1e-3);
    // kužeľ mieriaci dole: každý jeho lúč klesá aspoň pod uhlom (e − a), takže zem (y = GROUND) pretne najneskôr
    // po (výška / sin(e − a)) – za tým už nie je nič, čo by mohol osvetliť
    const e = Math.asin(Math.min(1, -dir.y));
    const h = _p.y - GROUND;
    if (e - a > 0.02 && h > 0) R = Math.min(R, h / Math.sin(e - a));
    // obaľujúca guľa kužeľa dĺžky R: stred v R/2 na osi; najďalej je vrchol (R/2) alebo okraj čiapočky
    const c = R / 2;
    const r = Math.max(c, Math.sqrt(R * R - 2 * R * c * Math.cos(a) + c * c));
    m.sphere.center.copy(_p).addScaledVector(dir, c); m.sphere.radius = r * 1.02;
  }

  let lite = false, wantLite = false;
  const slots = (v) => (v ? LITE : SLOTS);
  // rozsvieti najsilnejšie svetlá z want (intenzita / vzdialenosť² od kamery) a doplní prázdne do pevného počtu
  function apply(want, n, cam) {
    const score = (m) => m.light.intensity / (m.sphere.center.distanceToSquared(cam) + 400);
    for (const m of managed) m.light.visible = false;
    for (const kind of ['spot', 'point']) {
      let on = want.filter((m) => m.kind === kind);
      if (on.length > n[kind]) on = on.sort((a, b) => score(b) - score(a)).slice(0, n[kind]);
      for (const m of on) m.light.visible = true;
      dummies[kind].forEach((d, i) => { d.visible = i < n[kind] - on.length; });
    }
  }

  return {
    managed,
    update(camera) {
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(pv);
      const want = managed.filter((m) => { updateSphere(m); return frustum.intersectsSphere(sph.copy(m.sphere)); });
      apply(want, slots(lite), camera.position);
    },
    // za behu sa najprv pripravia shadery pre nový počet svetiel, až potom sa prepne (bez zaseknutia)
    async setLite(v, compile) {
      if (v === wantLite) return;
      wantLite = v;
      try { await compile?.(); } catch (e) { console.warn('precompile', e); }
      if (wantLite === v) lite = v; // medzitým sa stupeň mohol zmeniť
    },
    // Pripraví shadery vopred. Samotná kompilácia nestačí: grafika dokončí shader a nahrá textúry až pri prvom kreslení
    // (inak zaseknutie uprostred letu), preto sa všetko raz nakreslí do maličkého obrázka – aj skryté veci (LOD, Drone view…).
    // target = render target composeru (rovnaký formát, shadery sa podľa neho líšia); root = časť scény, napr. nový model
    async prepare(renderer, camera, target, root = scene) {
      const n = slots(wantLite), small = target.clone(); small.setSize(16, 16);
      const cam = camera.clone(); cam.layers.set(1); // vrstva 1 = len root a svetlá
      const all = (fn) => { // synchrónne: medzitým sa nekreslí, takže zmenu nevidno
        const undo = [], prev = renderer.getRenderTarget();
        scene.traverse((o) => { if (o.isLight) o.layers.enable(1); });
        root.traverse((o) => { if (o.isLight) return; undo.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; o.layers.enable(1); });
        apply([], n, camera.position);
        renderer.setRenderTarget(small);
        try { return fn(); } finally {
          renderer.setRenderTarget(prev);
          for (const [o, v, f] of undo) { o.visible = v; o.frustumCulled = f; }
        }
      };
      await all(() => renderer.compileAsync(root, cam, scene));
      await calm();
      all(() => renderer.render(scene, cam));
      small.dispose();
    },
  };
}
