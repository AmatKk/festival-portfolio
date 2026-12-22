// Ohňostroj za hlavným stageom – 2D plate (video vyrendrované v Blenderi, _build/fireworks_blend_v2.py -> fireworks_v4.blend,
// render _build/fireworks_plate_render.py -> gen/fireworks/plate_v4, kódovanie _build/fireworks_plate_encode.py).
// Plate = presný obraz na rovine y mapy 430 (za zadnou stenou stageu y≈412), x -150..150 m, výška 20..230 m,
// snímaný z home kamery (0, 269, 14.7). Z home pohľadu sedí na pixel; pri pohybe kamery je paralaxa približne správna
// (ohňostroj je v hĺbke ~414–440). Video je na čiernom -> AdditiveBlending (čierna = priehľadná), stage ho prirodzene zakryje.
//
// Správanie na webe (main.js): video sa začne sťahovať až po úvode (festival:revealed), show (12 s, plate v4) beží, keď je
// kamera pri hlavnom stageu, a to LEN RAZ (Maťo 2026-12-22: „keď už raz vybuchnú, nech to nejde znovu“). Mimo záberu
// (Drone view, bočné zastávky) plate zhasne a video stojí – po návrate pokračuje, kým show nedobehne.
// Reduced motion = jeden statický snímok. Stránka projektu/galéria zakryje 3D -> idle() = pauza.
import * as THREE from 'three';
import { W } from '../config.js';
import { ver } from '../util.js';

export const PLATE = { y: 430, xMin: -150, xMax: 150, hMin: 20, hMax: 230, dur: 12, fps: 25 };
const STILL_T = 6.2;      // snímok pre reduced motion (gule vo výbuchu)
// kde je plate vidieť: |x| kamery a výška (z home pohľadu sedí, z boku/zhora by bolo vidieť, že je plochý)
const FADE_X = [60, 110], FADE_H = [60, 160];

export function buildFireworks(scene, { scrub = false } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const video = Object.assign(document.createElement('video'), { muted: true, loop: false, playsInline: true, preload: 'auto' });
  // náhľad na githacku presmeruje video na inú doménu; bez CORS by ho WebGL odmietlo ako textúru
  video.crossOrigin = 'anonymous';
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"');
  // scrub verzia má každý snímok kľúčový -> plynulé posúvanie scrollom (väčší súbor)
  const name = scrub ? 'fireworks_plate_scrub' : 'fireworks_plate';
  const src = ver(`assets/proj/${name}.${mp4 ? 'mp4' : 'webm'}`);

  const tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const w = PLATE.xMax - PLATE.xMin, h = PLATE.hMax - PLATE.hMin;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  // PlaneGeometry je otočená k +z = ku kamere (kamera má väčšie z, pozerá do -z); ľavý okraj obrazu = x -150
  mesh.position.set(...W((PLATE.xMin + PLATE.xMax) / 2, PLATE.y, (PLATE.hMin + PLATE.hMax) / 2));
  mesh.name = 'FireworksPlate';
  mesh.renderOrder = -1;          // kreslí sa pred priehľadnými kryštálmi -> cez sklo presvitá
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  let loaded = false, ready = false, started = false, done = false, fade = 0, lastT = 0;
  const load = () => {
    if (loaded) return; loaded = true;
    video.addEventListener('loadeddata', () => {
      ready = true;
      if (reduce) video.currentTime = STILL_T;
    }, { once: true });
    video.src = src;
  };
  video.addEventListener('ended', () => { done = true; });   // show len raz, potom plate zhasne natrvalo
  const pause = () => { if (!video.paused) video.pause(); };
  const start = () => { video.currentTime = 0; video.play().catch(() => {}); };

  return {
    mesh, video, load,
    // volá sa každý snímok z main.js (camera = aktuálna kamera)
    update(t, camera) {
      if (!camera) return;
      const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      const p = camera.position;
      const kx = 1 - THREE.MathUtils.smoothstep(Math.abs(p.x), FADE_X[0], FADE_X[1]);
      const kh = 1 - THREE.MathUtils.smoothstep(p.y, FADE_H[0], FADE_H[1]);
      const target = ready && !done ? kx * kh : 0;
      fade += (target - fade) * (1 - Math.exp(-dt * 4)); // ~0,6 s nábeh/dobeh nezávisle od FPS
      if (target === 0 && fade < 0.004) fade = 0;
      mesh.visible = fade > 0;
      mat.color.setScalar(fade);
      if (!ready || reduce || done) return;
      if (target <= 0) { pause(); return; }
      if (!started) { started = true; start(); return; }
      if (video.paused && !video.ended) video.play().catch(() => {});
    },
    // 3D je zakryté (stránka projektu, galéria) -> nedekódovať zbytočne
    idle: pause,
    play() { load(); done = false; started = true; start(); },
    // t v sekundách (0..12) – napr. podľa scrollu; mimo rozsahu sa plate skryje
    setTime(t) {
      mesh.visible = t > 0 && t < PLATE.dur;
      if (mesh.visible && Math.abs(video.currentTime - t) > 0.5 / PLATE.fps) video.currentTime = t;
    },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); tex.dispose(); video.removeAttribute('src'); video.load(); },
  };
}
