// GALÉRIA – „Infinite gallery“ z reelu 15.12. (garcy studio): klik na krajnú LED hlavného stageu -> kamera vletí do LED
// a LED sa bez strihu zmení na galériu cez celú obrazovku. Galéria je TÁ ISTÁ stena ako na LED (rovnaké dlaždice, rovnaké
// rozloženie so stĺpcami posunutými o pol dlaždice, rovnaké miesto, kam bola stena práve posunutá): v cieľovej polohe kamery
// sa zmeria, kde presne LED na obrazovke leží, a galéria začne presne tým istým obrazom (aj s mriežkou pixelov LED).
// Potom sa plynulo „vojde dnu“: dlaždice sa zväčšia, mriežka LED zmizne, stena sa prehne dovnútra (vypuklá k nám,
// akoby sme stáli vnútri valca), okolie sa stlmí a dlaždica pod kurzorom sa rozsvieti.
// Ovládanie: ťahanie do všetkých strán so zotrvačnosťou, koliesko / trackpad, šípky. Klik na dlaždicu = stránka projektu.
// ✕ / Esc = opačná cesta: galéria sa vráti do podoby LED (stena na LED sa posunie tam, kde sme v galérii skončili)
// a kamera vycúva. Kým je galéria otvorená, 3D scéna sa nekreslí (window.__galFull, js/main.js).
import * as THREE from 'three';
import { t, onLang, UI } from './i18n.js';
import { PW, PH, TW, TH, GAP } from './world/wall.js';

UI.galTitle = { en: 'All work', sk: 'Všetky práce' };
UI.galHint = { en: 'Drag in any direction · click a project to open it', sk: 'Ťahaj do ľubovoľnej strany · klikni na projekt a otvorí sa' };
UI.galBack = { en: 'Back to the festival', sk: 'Späť na festival' };
UI.galEnter = { en: 'enter the gallery', sk: 'vstúpiť do galérie' };

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const LED_BRIGHT = Math.pow(0.8, 1 / 2.2); // LED má farbu 0.8 v lineárnom priestore -> v sRGB ~0.9
const BEND = 0.06;
const GROW = 1.5; // v galérii o tretinu menšie dlaždice ako na LED zo stageu: LED sa počas preletu plynulo „oddiali“ // prehnutie dovnútra (pincushion): okraje sú bližšie a väčšie, akoby sme stáli vnútri
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// G = súradnice periódy steny v px plátna (y nadol, nezabalené); obrazovka -> G: posun + mierka + prehnutie
const FRAG = /* glsl */`
precision highp float;
uniform sampler2D map;
uniform vec2 res, off, hA, hB, tile, period;
uniform float scl, k, aA, aB, dim, hot, grid, gap, vig, grain, time;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float on(vec2 c, vec2 h) { return 1.0 - step(0.5, length(c - h)); }
void main() {
  vec2 p = (vec2(vUv.x, 1.0 - vUv.y) - 0.5) * res;
  vec2 n = p / (0.5 * res.y);
  float f = max(0.45, 1.0 - k * dot(n, n));
  vec2 G = off + p * f * scl;
  vec3 col = texture2D(map, vec2(G.x / period.x, 1.0 - G.y / period.y)).rgb;
  // dlaždica (stĺpce posunuté o pol dlaždice ako na LED) a jej vnútro bez medzery
  float c = floor(G.x / tile.x);
  float yy = G.y - mod(c, 2.0) * tile.y * 0.5;
  float r = floor(yy / tile.y);
  vec2 l = vec2(G.x - c * tile.x, yy - r * tile.y) - 0.5 * tile;
  vec2 q = abs(l) - (0.5 * tile - 0.5 * gap - 10.0);
  float inside = 1.0 - step(0.0, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 10.0);
  float h = (aA * on(vec2(c, r), hA) + aB * on(vec2(c, r), hB)) * inside;
  col *= mix(dim, hot, h);
  // mriežka pixelov LED (len na začiatku, kým je to ešte ledka)
  vec2 gp = mod(G, 5.0);
  col *= 1.0 - 0.22 * grid * max(step(gp.x, 1.0), step(gp.y, 1.0));
  col *= 1.0 - vig * smoothstep(0.5, 1.7, length(n * vec2(0.8, 1.0)));
  col += (hash(vUv * res + fract(time) * 61.0) - 0.5) * 0.035 * grain;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createGallery(rig, camera) {
  const root = document.createElement('div');
  root.id = 'gal'; root.className = 'gal'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = `
    <canvas class="gal-cv"></canvas>
    <div class="gal-head"><span class="gal-brand">VALENTKO <span class="nx">x</span> ZVOLENSKÝ</span><span class="gal-title"></span></div>
    <button type="button" class="gal-x"><span class="gal-x-l"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <p class="gal-hint"></p>`;
  document.body.appendChild(root);
  const cv = root.querySelector('.gal-cv');
  const xBtn = root.querySelector('.gal-x');
  const hint = root.querySelector('.gal-hint');

  let renderer = null, mat = null, scene = null, cam = null, atlas = null, atlasCv = null, wall = null, entry = null;
  let open = false, busy = false, raf = 0, last = 0, hintTimer = 0;
  const off = new THREE.Vector2(), offT = new THREE.Vector2(), vel = new THREE.Vector2();
  // m: 0 = presne ako LED, 1 = galéria; tw = prechod m
  const S = { m: 0, tw: null, sclLed: 1, fit: null, hover: null, ptr: null };

  function texts() {
    root.setAttribute('aria-label', t('galTitle'));
    root.querySelector('.gal-title').textContent = t('galTitle');
    root.querySelector('.gal-x-l').textContent = t('galBack');
    xBtn.setAttribute('aria-label', t('galBack'));
    hint.textContent = t('galHint');
  }
  texts();

  let painted = null;
  function init(w) {
    if (painted) return painted;
    wall = w;
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // obrázky idú do shadera bez prevodu (sú už v sRGB)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    // tá istá perióda ako na LED, len 2× ostrejšia a bez mriežky (mriežku kreslí shader, kým je to ešte ledka)
    const sc = Math.min(2, renderer.capabilities.maxTextureSize / PW);
    atlasCv = document.createElement('canvas');
    atlasCv.width = Math.round(PW * sc); atlasCv.height = Math.round(PH * sc);
    atlas = new THREE.CanvasTexture(atlasCv);
    atlas.colorSpace = THREE.NoColorSpace;
    atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping;
    atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.anisotropy = 4;
    mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        map: { value: atlas }, res: { value: new THREE.Vector2() }, off: { value: off },
        tile: { value: new THREE.Vector2(TW, TH) }, period: { value: new THREE.Vector2(PW, PH) }, gap: { value: GAP },
        scl: { value: 1 }, k: { value: 0 }, dim: { value: LED_BRIGHT }, hot: { value: LED_BRIGHT }, grid: { value: 1 },
        vig: { value: 0 }, grain: { value: 0 }, time: { value: 0 },
        hA: { value: new THREE.Vector2(1e6, 1e6) }, hB: { value: new THREE.Vector2(1e6, 1e6) }, aA: { value: 0 }, aB: { value: 0 },
      },
    });
    scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    cam = new THREE.Camera();
    painted = wall.paint(atlasCv, { scale: sc, grid: false }).then(() => { atlas.needsUpdate = true; });
    return painted;
  }

  // mierka galérie: o kúsok väčšie dlaždice ako na LED (pohyb kamery „dnu“ plynulo dobehne), na mobile aspoň 1,7 stĺpca
  const sclGal = () => Math.min(S.sclLed * 0.92, innerWidth > 820 ? Infinity : TW / (innerWidth / 1.7));

  // kde presne leží LED na obrazovke pri aktuálnej kamere: obrazovka (CSS px) -> uv panelu (afinne, kamera stojí kolmo na LED)
  function fitPanel(mesh) {
    camera.updateMatrixWorld();
    const pa = mesh.geometry.attributes.position, ua = mesh.geometry.attributes.uv;
    const pts = [];
    for (let i = 0; i < pa.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld).project(camera);
      pts.push({ sx: (v.x + 1) / 2 * innerWidth, sy: (1 - v.y) / 2 * innerHeight, u: ua.getX(i), v: ua.getY(i) });
    }
    const lsq = (xs, ys) => { // ys = a + b * xs
      const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
      let sxy = 0, sxx = 0;
      for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
      const b = sxy / sxx; return { a: my - b * mx, b };
    };
    const X = lsq(pts.map((p) => p.u), pts.map((p) => p.sx)), Yf = lsq(pts.map((p) => p.v), pts.map((p) => p.sy));
    return { a: X.a, b: X.b, c: Yf.a, d: Yf.b };
  }
  // stred obrazovky na LED -> súradnice periódy (podľa aktuálneho posunu textúry steny)
  function ledCenter(fit, tex) {
    const u = (innerWidth / 2 - fit.a) / fit.b, v = (innerHeight / 2 - fit.c) / fit.d;
    return new THREE.Vector2((u * tex.repeat.x + tex.offset.x) * PW, (1 - (v * tex.repeat.y + tex.offset.y)) * PH);
  }

  function resize() {
    if (!renderer) return;
    renderer.setSize(innerWidth, innerHeight, false);
    mat.uniforms.res.value.set(innerWidth, innerHeight);
  }

  // obrazovka (CSS px) -> súradnice periódy (rovnaké prehnutie ako v shaderi)
  function toG(x, y) {
    const px = x - innerWidth / 2, py = y - innerHeight / 2;
    const nx = px / (innerHeight / 2), ny = py / (innerHeight / 2);
    const f = Math.max(0.45, 1 - mat.uniforms.k.value * (nx * nx + ny * ny)), s = mat.uniforms.scl.value;
    return { x: off.x + px * f * s, y: off.y + py * f * s };
  }
  function cellAt(x, y) {
    const G = toG(x, y);
    const c = Math.floor(G.x / TW), yy = G.y - (((c % 2) + 2) % 2) * TH / 2, r = Math.floor(yy / TH);
    const lx = G.x - (c + 0.5) * TW, ly = yy - (r + 0.5) * TH, e = TW / 2 - GAP / 2;
    if (Math.abs(lx) > e || Math.abs(ly) > e) return null; // medzera medzi dlaždicami
    return { c, r, id: wall.idAtPx(G.x, G.y) };
  }
  function setHover(cell) {
    const U = mat.uniforms;
    if ((cell && S.hover && cell.c === S.hover.c && cell.r === S.hover.r) || (!cell && !S.hover)) return;
    U.hB.value.copy(U.hA.value); U.aB.value = U.aA.value;
    if (cell) U.hA.value.set(cell.c, cell.r); else U.hA.value.set(1e6, 1e6);
    U.aA.value = 0;
    S.hover = cell;
    cv.style.cursor = drag?.moved ? 'grabbing' : cell ? 'pointer' : 'grab';
  }

  // vzhľad podľa m (0 = LED, 1 = galéria)
  function applyLook() {
    const U = mat.uniforms, e = S.m;
    U.scl.value = S.sclLed + (sclGal() - S.sclLed) * e;
    U.k.value = BEND * e;
    U.dim.value = LED_BRIGHT + (0.5 - LED_BRIGHT) * e;
    U.hot.value = LED_BRIGHT + (1 - LED_BRIGHT) * e;
    U.grid.value = 1 - Math.min(1, e * 1.6);
    U.vig.value = 0.6 * e;
    U.grain.value = e;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (S.tw) {
      const w = S.tw;
      w.s = Math.min(1, w.s + dt / w.dur);
      S.m = w.from + (w.to - w.from) * w.ease(w.s);
      if (w.s >= 1) { S.tw = null; w.done?.(); }
    }
    // zotrvačnosť po pustení, potom plynulé dobiehanie k cieľu
    if (!drag) {
      offT.addScaledVector(vel, dt);
      vel.multiplyScalar(Math.exp(-dt * 3.2));
      if (vel.lengthSq() < 4) vel.set(0, 0);
    }
    off.lerp(offT, 1 - Math.exp(-dt * (reduced.matches ? 60 : 14)));
    applyLook();
    const U = mat.uniforms;
    U.aA.value = Math.min(1, U.aA.value + dt * 7);
    U.aB.value = Math.max(0, U.aB.value - dt * 5);
    U.time.value = now / 1000;
    if (S.ptr && !drag && open) setHover(cellAt(S.ptr.x, S.ptr.y));
    renderer.render(scene, cam);
  }
  function loop(now) { raf = requestAnimationFrame(loop); frame(now); }

  // --- ovládanie: ťahanie (myš aj prst), koliesko / trackpad, šípky, klik = projekt
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!open || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cv.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: false };
    vel.set(0, 0);
  });
  cv.addEventListener('pointermove', (e) => {
    S.ptr = { x: e.clientX, y: e.clientY };
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.moved = true; cv.style.cursor = 'grabbing'; setHover(null); dismissHint(); }
    if (!drag.moved) return;
    const s = mat.uniforms.scl.value;
    const dx = (e.clientX - drag.lx) * s, dy = (e.clientY - drag.ly) * s, now = performance.now(), dts = Math.max(0.008, (now - drag.lt) / 1000);
    offT.x -= dx; offT.y -= dy;
    vel.set(-dx / dts, -dy / dts).multiplyScalar(0.6).add(vel.clone().multiplyScalar(0.4));
    drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
  });
  const up = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (performance.now() - d.lt > 90) vel.set(0, 0); // pustené po zastavení – bez dobehu
    vel.clampLength(0, 3000);
    if (!d.moved && e.type === 'pointerup' && open) { const c = cellAt(e.clientX, e.clientY); if (c?.id) openProject(c.id); }
    cv.style.cursor = S.hover ? 'pointer' : 'grab';
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { S.ptr = null; if (!drag && mat) setHover(null); });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!open) return;
    const m = (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1) * mat.uniforms.scl.value;
    if (e.shiftKey && !e.deltaX) offT.x += e.deltaY * m; else { offT.x += e.deltaX * m; offT.y += e.deltaY * m; }
    dismissHint();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { offT.x += d[0] * TW; offT.y += d[1] * TH; e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  xBtn.addEventListener('click', () => close());
  addEventListener('resize', () => { if (open) resize(); });
  onLang(async () => { texts(); if (painted) { await painted; const sc = atlasCv.width / PW; await wall.paint(atlasCv, { scale: sc, grid: false }); atlas.needsUpdate = true; } });

  function dismissHint() { clearTimeout(hintTimer); hint.classList.remove('on'); }

  // --- vstup: kamera dorazí k LED, galéria sa na tom istom snímku nasadí presne na LED a potom sa vojde dnu
  async function show(w, ent) {
    if (open || busy) return;
    const flight = rig.portalIn(ent.mesh, 1);
    if (!flight) return;
    busy = true; entry = ent; wall = w;
    document.body.dataset.gal = '1';
    zoomWall(ent, ent.zoom, GROW, reduced.matches ? 0.3 : 1.0, (s) => s * s * (1.6 - 0.6 * s)); // v rytme preletu
    await Promise.all([init(w), flight]);
    cancelAnimationFrame(zoomRaf); wall.setZoom(ent, GROW);
    resize();
    S.fit = fitPanel(ent.mesh);
    S.sclLed = ent.tex.repeat.x * PW / S.fit.b; // px periódy na px obrazovky
    off.copy(ledCenter(S.fit, ent.tex)); offT.copy(off); vel.set(0, 0);
    S.m = 0; S.hover = null; mat.uniforms.aA.value = mat.uniforms.aB.value = 0;
    last = 0;
    if (window.__galDebug) await window.__galDebug('led'); // testy: posledný snímok 3D
    frame(performance.now()); // prvý snímok galérie = presne obraz LED
    root.hidden = false;
    if (window.__galDebug) await window.__galDebug('gal');
    window.__galFull = true; // 3D sa prestane kresliť – galéria ho celé zakrýva
    open = true;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    S.tw = { s: 0, from: 0, to: 1, dur: reduced.matches ? 0.01 : 1.1, ease: easeOut, done: () => { busy = false; } };
    root.classList.add('ui');
    hint.classList.add('on');
    hintTimer = setTimeout(dismissHint, 6500);
    xBtn.focus({ preventScroll: true });
  }

  // --- odchod: galéria sa vráti do podoby LED, stena na LED sa posunie tam, kde sme v galérii boli, kamera vycúva
  function close() {
    if (!open || S.closing) return;
    S.closing = true;
    dismissHint();
    root.classList.remove('ui');
    vel.set(0, 0); offT.copy(off);
    S.tw = { s: 0, from: S.m, to: 0, dur: reduced.matches ? 0.01 : 0.75, ease: easeInOut, done: () => {
      // LED ukáže presne to, čo je v galérii v strede obrazovky
      const tex = entry.tex, u = (innerWidth / 2 - S.fit.a) / S.fit.b, v = (innerHeight / 2 - S.fit.c) / S.fit.d;
      tex.offset.set(off.x / PW - u * tex.repeat.x, 1 - off.y / PH - v * tex.repeat.y);
      tex.offset.x -= Math.floor(tex.offset.x); tex.offset.y -= Math.floor(tex.offset.y);
      finish(false);
    } };
  }
  // obsah LED sa zmenšuje/zväčšuje súbežne s pohybom kamery
  let zoomRaf = 0;
  function zoomWall(ent, from, to, dur, ease) {
    cancelAnimationFrame(zoomRaf);
    const t0 = performance.now();
    const step = (now) => {
      const s = Math.min(1, (now - t0) / 1000 / dur);
      wall.setZoom(ent, from + (to - from) * ease(s));
      if (s < 1) zoomRaf = requestAnimationFrame(step);
    };
    zoomRaf = requestAnimationFrame(step);
  }
  function finish(toProject) {
    open = false; busy = false; S.closing = false; S.tw = null;
    window.__galFull = false;
    delete document.body.dataset.gal;
    root.classList.remove('ui');
    rig.portalOut(toProject); // do projektu bez cúvania, inak kamera plynulo vycúva z LED
    if (toProject) { cancelAnimationFrame(zoomRaf); wall.setZoom(entry, 1); }
    else zoomWall(entry, entry.zoom, 1, reduced.matches ? 0.3 : 1.1, (s) => 1 - Math.pow(1 - s, 3));
    // galéria zmizne až keď 3D nakreslí nový snímok (inak by na okamih preblikol starý obraz)
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!open) { root.hidden = true; cancelAnimationFrame(raf); setHover(null); } }));
  }
  function openProject(id) {
    finish(true);
    window.dispatchEvent(new CustomEvent('festival:open-detail', { detail: { id } }));
  }

  return { open: show, close, isOpen: () => open };
}
