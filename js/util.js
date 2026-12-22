import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// telefón (nie tablet ani notebook s dotykom): menej dát a pamäte, slabší štart (quality.js, mmb.js)
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

// deterministický náhodný generátor (rovnaký výsledok pri každom načítaní)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const uni = (r, a, b) => a + (b - a) * r();
export const gauss = (r) => {
  let u = 0, v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// emisívny "žiarivý" materiál – hodnoty nad 1 chytí bloom
export const glowMat = (hex, k = 2.5, extra = {}) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false, ...extra });

// additívny lúč: kužeľ so špičkou v počiatku a dĺžkou 1 v +Y (geometria), slabne s dĺžkou aj k okrajom -> pôsobí ako lúč v opare
export const beamMat = (hex, opacity) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(hex) }, uOpacity: { value: opacity } },
  vertexShader: `varying float vFade; varying float vEdge;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec3 n = normalize(normalMatrix * normal);
      vEdge = abs(dot(n, normalize(-mv.xyz)));
      vFade = pow(1.0 - clamp(position.y, 0.0, 1.0), 1.6);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vFade; varying float vEdge;
    // clamp: na hrane tenkého lúča vyjdú vFade a vEdge ďaleko mimo 0..1 (aj NaN z pow) a bloom z jedného bodu spraví
    // biely alebo čierny záblesk cez celú obrazovku (pri lete ponad stage)
    void main(){ gl_FragColor = vec4(uColor * uOpacity * clamp(vFade, 0.0, 1.0) * pow(clamp(vEdge, 0.0, 1.0), 1.4) * 2.2, 1.0); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

// InstancedMesh z poľa matíc + farieb
export function instanced(geo, mat, items, fn) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    const col = fn(it, o, i);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (col) m.setColorAt(i, c.set(col));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}

export const rgbArr = (a, k = 1) => new THREE.Color().setRGB(a[0] / 255 * k, a[1] / 255 * k, a[2] / 255 * k, THREE.SRGBColorSpace);

// adresa s verziou obsahu (window.__V z tools/stamp_version.py) – prehliadač nevezme starú kópiu z cache
export const ver = (u) => (window.__V?.[u] ? `${u}?v=${window.__V[u]}` : u);

// počká, kým kamera doletí (rig.js -> data-mode): ťažká práca na pozadí by let zasekla
export const calm = async () => { while (['fly', 'travel', 'portal'].includes(document.body.dataset.mode)) await new Promise((r) => setTimeout(r, 100)); };

// modely sú zbalené cez tools/pack_glb.mjs (meshopt)
// výpadok siete (mobil): skúsi sa ešte dvakrát, inak by nádvorie ostalo prázdne
export async function loadGLB(u) {
  for (let i = 1; ; i++) {
    try { return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ver(u)); } catch (e) {
      if (i === 3) throw e;
      await new Promise((r) => setTimeout(r, i * 2000));
    }
  }
}
