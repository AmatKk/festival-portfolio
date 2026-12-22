// SVETLÁ PODĽA ZÁBERU – výkon bez zmeny obrazu.
// three.js počíta v každom pixeli každého osvetleného materiálu VŠETKY svetlá scény (35 spot/point), aj keď svetlo
// dosiahne len 60 m a kamera sa pozerá inam. Tu má každé svetlo guľu dosahu (distance + kužeľ); svetlo, ktorého guľa
// nezasahuje do záberu kamery, nemôže rozsvietiť žiadny viditeľný pixel -> vypne sa (obraz je identický).
// Počet svetiel v shaderi sa nesmie meniť (inak sa prekompilujú shadery = zaseknutie), preto sú dva pevné režimy:
//   'pool' – SLOTS.spot / SLOTS.point svetiel: zapnuté relevantné + zvyšok doplnia „prázdne“ svetlá s intenzitou 0
//   'full' – všetky skutočné svetlá (ako predtým), keď je relevantných viac, než pool unesie (napr. Drone view)
// Shadery pre oba režimy sa skompilujú pri načítaní (prepare). Projektor MMB (tieň + video mapa) svieti stále.
import * as THREE from 'three';

const SLOTS = { spot: 10, point: 6 };
// slabý stroj (quality.js): len najsilnejšie svetlá záberu, režim 'full' sa nepoužije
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

  let mode = null, lite = false, wantLite = false;
  // najsilnejšie svetlá z pohľadu kamery (intenzita / vzdialenosť²)
  function strongest(want, cam) {
    const score = (m) => m.light.intensity / (m.sphere.center.distanceToSquared(cam) + 400);
    const by = [...want].sort((a, b) => score(b) - score(a));
    return new Set(['spot', 'point'].flatMap((k) => by.filter((m) => m.kind === k).slice(0, LITE[k])));
  }
  const stats = { mode: null, spot: 0, point: 0 };
  function apply(want) {
    // want: Set relevantných svetiel alebo null = full
    const cnt = { spot: 0, point: 0 };
    if (want) for (const m of managed) if (want.has(m)) cnt[m.kind]++;
    const slots = lite ? LITE : SLOTS;
    const full = !want || cnt.spot > SLOTS.spot || cnt.point > SLOTS.point;
    for (const m of managed) m.light.visible = full || want.has(m);
    for (const kind of ['spot', 'point']) dummies[kind].forEach((d, i) => { d.visible = !full && i < slots[kind] - cnt[kind]; });
    mode = full ? 'full' : 'pool';
    stats.mode = mode; stats.spot = cnt.spot; stats.point = cnt.point;
  }

  return {
    stats, managed,
    update(camera) {
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(pv);
      const want = new Set();
      for (const m of managed) { updateSphere(m); if (frustum.intersectsSphere(sph.copy(m.sphere))) want.add(m); }
      apply(lite ? strongest(want, camera.position) : want);
    },
    // za behu sa najprv na pozadí skompilujú shadery pre nový počet svetiel, až potom sa prepne (bez zaseknutia)
    async setLite(v, compile) {
      if (v === wantLite) return;
      wantLite = v;
      if (compile) {
        const was = lite; lite = v; const ready = compile(); lite = was; // zadanie práce je synchrónne
        try { await ready; } catch (e) { console.warn('precompile', e); }
        if (wantLite !== v) return; // medzitým sa stupeň zmenil
      }
      lite = v;
    },
    // pri načítaní: skompiluje shadery pre oba režimy, aby prepnutie počas prechodu nezaseklo obraz
    // compileAsync kompiluje len viditeľné objekty -> dočasne sa ukáže všetko (okrem svetiel), aby mali shader pre oba
    // režimy aj objekty, ktoré sa zobrazia neskôr (LOD, Drone view…). Inak by sa kompilovali za behu (8 s zaseknutie).
    // target = render target composeru: scéna sa kreslí do neho (bez tone mappingu), nie na obrazovku – shadery sa líšia
    // root = len časť scény (model, ktorý sa stiahol neskôr a ešte v scéne nie je)
    async prepare(renderer, camera, target = null, root = scene) {
      const hidden = [], jobs = [];
      root.traverse((o) => { if (!o.visible && !o.isLight) { hidden.push(o); o.visible = true; } });
      const prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try {
        // zadanie práce je synchrónne (medzi tým sa nekreslí), čaká sa až na hotové shadery
        apply(new Set());          // pool (len prázdne svetlá)
        jobs.push(renderer.compileAsync(root, camera, scene));
        if (!lite) { apply(null); jobs.push(renderer.compileAsync(root, camera, scene)); } // full
      } finally {
        hidden.forEach((o) => { o.visible = false; });
        renderer.setRenderTarget(prevTarget);
      }
      await Promise.all(jobs);
    },
    get mode() { return mode; },
  };
}
