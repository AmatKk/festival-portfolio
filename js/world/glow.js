// Lacné "svetlá": žiariace body (žiarovky, lampy) a svetelné kaluže na zemi.
// Skutočné THREE svetlá sú drahé, preto okolie svieti len takto (bloom ich rozžiari).
import * as THREE from 'three';

let _tex = null;
export function radialTexture() {
  if (_tex) return _tex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  _tex = new THREE.CanvasTexture(cv); _tex.colorSpace = THREE.SRGBColorSpace;
  return _tex;
}

// body: [{p:[x,h,z] (svet), c:'#hex'|Color, k: jas}], size v metroch
export function glowPoints(items, size = 1.2, k = 2) {
  const pos = [], col = [];
  const c = new THREE.Color();
  for (const it of items) {
    pos.push(...it.p);
    c.set(it.c).multiplyScalar(it.k ?? k);
    col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, map: radialTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
}

// svetelné kaluže na zemi: [{x, z, r, c, a}] v svete
export function groundPools(items) {
  const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, fog: false });
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => {
    o.position.set(it.x, 0.35, it.z); o.scale.set(it.r, 1, it.r); o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(it.c).multiplyScalar((it.a ?? 0.35) * 2.2));
  });
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}
