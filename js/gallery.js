// GALÉRIA – „Infinite gallery“ z reelu 15.12. (garcy studio): klik na krajnú LED hlavného stageu -> kamera vletí do LED
// a cez celú obrazovku sa otvorí nekonečná stena všetkých prác. Ako v predlohe: tmavé dlaždice v pravidelnej mriežke,
// ťahanie do všetkých strán so zotrvačnosťou (aj koliesko / trackpad / šípky), dlaždica pod kurzorom sa rozsvieti a jemne
// priblíži, názov vľavo dole, drobné tagy vpravo dole, mierne súdkovité skreslenie celej steny, vineta a zrno.
// Klik na dlaždicu = stránka projektu (js/detail.js). ✕ / Esc = kamera vycúva späť z LED.
//
// Kreslí sa jedným shaderom na vlastnom plátne: všetky dlaždice sú v jednom atlase (canvas), mriežka sa opakuje donekonečna.
// Kým je galéria otvorená, 3D scéna sa nekreslí (window.__galFull, js/main.js).
import * as THREE from 'three';
import { CONTENT } from './content.js';
import { t, onLang, UI } from './i18n.js';

UI.galTitle = { en: 'All work', sk: 'Všetky práce' };
UI.galHint = { en: 'Drag in any direction · click a project to open it', sk: 'Ťahaj do ľubovoľnej strany · klikni na projekt a otvorí sa' };
UI.galBack = { en: 'Back to the festival', sk: 'Späť na festival' };
UI.galEnter = { en: 'enter the gallery', sk: 'vstúpiť do galérie' };

const TW = 512, TH = 428, ROWS = 4; // dlaždica v atlase (px) – pomer ako na obrazovke
const PER_WORK = 5; // najviac fotiek z galérie jednej práce (aby stena nebola celá z jednej akcie)
const FONT = '"Goldman", "Bahnschrift", "Arial Narrow", Arial, sans-serif';
const SANS = '"Bahnschrift", "DIN Alternate", "Arial Narrow", system-ui, sans-serif';
const GROUP_COL = { mato: '#ff8a3c', adam: '#6eaaff', joint: '#ff5a96' };
const OWNER = { mato: 'Martin Valentko', adam: 'Adam Zvolenský', joint: 'Valentko x Zvolenský' };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const imgs = new Map();
const load = (src) => {
  if (!src) return Promise.resolve(null);
  if (!imgs.has(src)) imgs.set(src, new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
  return imgs.get(src);
};

// dlaždice: hlavný obrázok každej práce + niekoľko fotiek z jej galérie, rozložené tak, aby susedia neboli z jednej práce
function planTiles() {
  const works = [...CONTENT.order.mato, ...CONTENT.order.joint, ...CONTENT.order.adam].filter((id) => CONTENT.works[id]);
  const pool = works.map((id) => ({ id, src: CONTENT.works[id].image ?? null }));
  for (const id of works) for (const [src] of (CONTENT.works[id].gallery ?? []).slice(0, PER_WORK)) if (src) pool.push({ id, src });
  const cols = Math.max(4, Math.min(8, Math.ceil(pool.length / ROWS)));
  const n = cols * ROWS;
  while (pool.length < n) pool.push({ ...pool[pool.length % works.length] });
  pool.length = n;
  // chamtivé rozloženie po riadkoch: vezmi prvú dlaždicu, ktorá sa nezhoduje so susedom vľavo ani hore (aj cez okraj periódy)
  const grid = new Array(n).fill(null);
  const left = [...pool];
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const bad = new Set([grid[r * cols + ((c + cols - 1) % cols)]?.id, grid[((r + ROWS - 1) % ROWS) * cols + c]?.id]);
    if (c === cols - 1) bad.add(grid[r * cols]?.id);
    if (r === ROWS - 1) bad.add(grid[c]?.id);
    let k = left.findIndex((it) => !bad.has(it.id));
    if (k < 0) k = 0;
    grid[i] = left.splice(k, 1)[0];
  }
  return { cols, list: grid };
}

function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}
const tagsOf = (w) => {
  const get = (k) => t((w.meta ?? []).find(([kk]) => kk === k)?.[1] ?? '');
  return [OWNER[w.owner] ?? '', get('type'), get('tools') || get('year')].filter(Boolean).map((s) => String(s).toUpperCase());
};

async function paint(cv, plan) {
  const { cols, list } = plan;
  const ctx = cv.getContext('2d');
  const sc = cv.width / (cols * TW);
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(0, 0, cols * TW, ROWS * TH);
  const ims = await Promise.all(list.map((it) => load(it.src)));
  list.forEach((it, i) => {
    const x = (i % cols) * TW, y = Math.floor(i / cols) * TH, im = ims[i];
    const w = CONTENT.works[it.id], owner = w?.owner ?? 'joint', title = t(w?.title ?? '');
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, TW, TH); ctx.clip();
    if (im) cover(ctx, im, x, y, TW, TH);
    else { // práca bez obrázka: tmavý podklad s farbou autora a veľkým tlmeným názvom
      const g = ctx.createLinearGradient(x, y, x + TW, y + TH);
      g.addColorStop(0, '#14141c'); g.addColorStop(1, GROUP_COL[owner] + '40');
      ctx.fillStyle = g; ctx.fillRect(x, y, TW, TH);
      ctx.fillStyle = 'rgba(242,239,232,.07)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let s = 120; ctx.font = `700 ${s}px ${FONT}`;
      while (ctx.measureText(title).width > TW - 60 && s > 30) ctx.font = `700 ${(s -= 4)}px ${FONT}`;
      ctx.fillText(title, x + TW / 2, y + TH / 2 - 10);
    }
    // tieň dole pod popisom
    const sh = ctx.createLinearGradient(0, y + TH - 140, 0, y + TH);
    sh.addColorStop(0, 'rgba(5,5,8,0)'); sh.addColorStop(1, 'rgba(5,5,8,.82)');
    ctx.fillStyle = sh; ctx.fillRect(x, y + TH - 140, TW, 140);
    // tagy vpravo dole (drobné, verzálky) – ako v predlohe
    const tags = tagsOf(w ?? {}).slice(0, 3);
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = `400 11px ${SANS}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillStyle = 'rgba(242,239,232,.5)';
    const maxTag = TW * 0.4;
    tags.forEach((s, k) => {
      let txt = s;
      while (ctx.measureText(txt).width > maxTag && txt.length > 4) txt = txt.slice(0, -2) + '…';
      ctx.fillText(txt, x + TW - 20, y + TH - 22 - (tags.length - 1 - k) * 14);
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // názov vľavo dole + malý štvorček vo farbe autora
    ctx.textAlign = 'left';
    let size = 26; ctx.font = `700 ${size}px ${FONT}`;
    while (ctx.measureText(title).width > TW * 0.52 && size > 14) ctx.font = `700 ${--size}px ${FONT}`;
    ctx.fillStyle = GROUP_COL[owner]; ctx.fillRect(x + 20, y + TH - 22 - size * 0.62, 6, 6);
    ctx.fillStyle = '#f2efe8';
    ctx.fillText(title, x + 34, y + TH - 22);
    ctx.restore();
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// súradnice v CSS px, y smeruje nadol; svet = obrazovka (súdkovito skreslená) + posun
const FRAG = /* glsl */`
precision highp float;
uniform sampler2D map;
uniform vec2 res, off, cell, grid, hA, hB;
uniform float gap, rad, k, aA, aB, dim, time, inset;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float on(vec2 c, vec2 h) { return 1.0 - step(0.5, length(c - h)); }
void main() {
  vec2 p = (vec2(vUv.x, 1.0 - vUv.y) - 0.5) * res;
  vec2 n = p / (0.5 * res.y);
  float r2 = dot(n, n);
  vec2 w = p * (1.0 + k * r2) + off;
  vec2 c = floor(w / cell);
  vec2 l = w - c * cell - 0.5 * cell;
  vec2 hs = 0.5 * cell - 0.5 * gap;
  vec2 q = abs(l) - (hs - rad);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float inside = 1.0 - smoothstep(-0.8, 0.8, sd);
  float h = aA * on(c, hA) + aB * on(c, hB);
  vec2 tuv = l / (2.0 * hs) / (1.0 + 0.045 * h) + 0.5;  // dlaždica pod kurzorom sa jemne priblíži
  tuv = clamp(tuv, inset, 1.0 - inset);
  vec2 idx = mod(c, grid);
  vec3 col = texture2D(map, vec2((idx.x + tuv.x) / grid.x, 1.0 - (idx.y + tuv.y) / grid.y)).rgb;
  col *= mix(dim, 1.0, h);
  col = mix(vec3(0.02, 0.02, 0.03), col, inside);
  col *= 1.0 - 0.6 * smoothstep(0.55, 1.6, length(n * vec2(0.85, 1.0)));  // vineta
  col += (hash(vUv * res + fract(time) * 61.0) - 0.5) * 0.035;            // zrno
  gl_FragColor = vec4(col, 1.0);
}`;

export function createGallery(rig) {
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

  let renderer = null, mat = null, scene = null, cam = null, atlas = null, atlasCv = null, plan = null, ready = null;
  let open = false, raf = 0, last = 0, hintTimer = 0;
  const off = new THREE.Vector2(), offT = new THREE.Vector2(), vel = new THREE.Vector2();
  const S = { cw: 1, ch: 1, hover: null, ptr: null };

  function texts() {
    root.setAttribute('aria-label', t('galTitle'));
    root.querySelector('.gal-title').textContent = t('galTitle');
    root.querySelector('.gal-x-l').textContent = t('galBack');
    xBtn.setAttribute('aria-label', t('galBack'));
    hint.textContent = t('galHint');
  }
  texts();

  function init() {
    if (ready) return ready;
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // obrázky idú do shadera bez prevodu (sú už v sRGB)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    plan = planTiles();
    atlasCv = document.createElement('canvas');
    const maxW = Math.min(renderer.capabilities.maxTextureSize, 4096);
    const sc = Math.min(1, maxW / (plan.cols * TW));
    atlasCv.width = Math.round(plan.cols * TW * sc); atlasCv.height = Math.round(ROWS * TH * sc);
    atlas = new THREE.CanvasTexture(atlasCv);
    atlas.colorSpace = THREE.NoColorSpace;
    atlas.generateMipmaps = false; atlas.minFilter = THREE.LinearFilter; atlas.magFilter = THREE.LinearFilter;
    mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        map: { value: atlas }, res: { value: new THREE.Vector2() }, off: { value: off }, cell: { value: new THREE.Vector2() },
        grid: { value: new THREE.Vector2(plan.cols, ROWS) }, gap: { value: 8 }, rad: { value: 6 }, k: { value: 0.055 },
        hA: { value: new THREE.Vector2(1e5, 1e5) }, hB: { value: new THREE.Vector2(1e5, 1e5) }, aA: { value: 0 }, aB: { value: 0 },
        dim: { value: 0.5 }, time: { value: 0 }, inset: { value: 1.5 / TW },
      },
    });
    scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    cam = new THREE.Camera();
    resize();
    ready = paint(atlasCv, plan).then(() => { atlas.needsUpdate = true; });
    return ready;
  }

  // veľkosť dlaždice na obrazovke: na šírku ~2,7 stĺpca ako v predlohe, na mobile ~1,6
  function resize() {
    if (!renderer) return;
    const W = innerWidth, H = innerHeight;
    renderer.setSize(W, H, false);
    const cw = Math.round(W / (W > 820 ? 2.7 : 1.6));
    const ch = Math.round(cw * TH / TW);
    // stred obrazovky ostane na rovnakom mieste steny
    if (S.cw > 1) { off.x *= cw / S.cw; off.y *= ch / S.ch; offT.x *= cw / S.cw; offT.y *= ch / S.ch; }
    S.cw = cw; S.ch = ch;
    mat.uniforms.res.value.set(W, H);
    mat.uniforms.cell.value.set(cw, ch);
    mat.uniforms.gap.value = W > 820 ? 8 : 6;
  }

  // obrazovka (CSS px) -> bunka mriežky (rovnaké skreslenie ako v shaderi)
  function cellAt(x, y) {
    const px = x - innerWidth / 2, py = y - innerHeight / 2;
    const nx = px / (innerHeight / 2), ny = py / (innerHeight / 2);
    const f = 1 + mat.uniforms.k.value * (nx * nx + ny * ny);
    const wx = px * f + off.x, wy = py * f + off.y;
    const c = Math.floor(wx / S.cw), r = Math.floor(wy / S.ch);
    const lx = wx - (c + 0.5) * S.cw, ly = wy - (r + 0.5) * S.ch, g = mat.uniforms.gap.value / 2;
    if (Math.abs(lx) > S.cw / 2 - g || Math.abs(ly) > S.ch / 2 - g) return null; // medzera
    return { c, r };
  }
  const idOf = (cell) => {
    if (!cell) return null;
    const i = ((cell.r % ROWS) + ROWS) % ROWS * plan.cols + ((cell.c % plan.cols) + plan.cols) % plan.cols;
    return plan.list[i]?.id ?? null;
  };
  function setHover(cell) {
    const U = mat.uniforms;
    const same = cell && S.hover && cell.c === S.hover.c && cell.r === S.hover.r;
    if (same || (!cell && !S.hover)) return;
    U.hB.value.copy(U.hA.value); U.aB.value = U.aA.value;
    if (cell) U.hA.value.set(cell.c, cell.r); else U.hA.value.set(1e5, 1e5);
    U.aA.value = 0;
    S.hover = cell;
    cv.style.cursor = drag?.moved ? 'grabbing' : cell ? 'pointer' : 'grab';
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    // zotrvačnosť po pustení, potom plynulé dobiehanie k cieľu
    if (!drag) {
      offT.addScaledVector(vel, dt);
      vel.multiplyScalar(Math.exp(-dt * 3.2));
      if (vel.lengthSq() < 4) vel.set(0, 0);
    }
    off.lerp(offT, 1 - Math.exp(-dt * (reduced.matches ? 60 : 14)));
    const U = mat.uniforms;
    U.aA.value = Math.min(1, U.aA.value + dt * 7);
    U.aB.value = Math.max(0, U.aB.value - dt * 5);
    U.time.value = now / 1000;
    if (S.ptr && !drag) setHover(cellAt(S.ptr.x, S.ptr.y));
    renderer.render(scene, cam);
  }

  // --- ovládanie: ťahanie (myš aj prst), koliesko / trackpad, šípky, klik = projekt
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cv.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: false };
    vel.set(0, 0);
  });
  cv.addEventListener('pointermove', (e) => {
    S.ptr = { x: e.clientX, y: e.clientY };
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.moved = true; cv.style.cursor = 'grabbing'; setHover(null); dismissHint(); }
    if (!drag.moved) return;
    const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly, now = performance.now(), dts = Math.max(0.008, (now - drag.lt) / 1000);
    offT.x -= dx; offT.y -= dy;
    vel.set(-dx / dts, -dy / dts).multiplyScalar(0.6).add(vel.clone().multiplyScalar(0.4));
    drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
  });
  const up = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (performance.now() - d.lt > 90) vel.set(0, 0); // pustené po zastavení – bez dobehu
    vel.clampLength(0, 4200);
    if (!d.moved && e.type === 'pointerup') { const id = idOf(cellAt(e.clientX, e.clientY)); if (id) openProject(id); }
    cv.style.cursor = S.hover ? 'pointer' : 'grab';
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { S.ptr = null; if (!drag) setHover(null); });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    if (e.shiftKey && !e.deltaX) offT.x += e.deltaY * m; else { offT.x += e.deltaX * m; offT.y += e.deltaY * m; }
    dismissHint();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { offT.x += d[0] * S.cw; offT.y += d[1] * S.ch; e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  xBtn.addEventListener('click', () => close());
  addEventListener('resize', () => { if (open) resize(); });
  onLang(async () => { texts(); if (atlasCv) { await paint(atlasCv, plan); atlas.needsUpdate = true; } });

  function dismissHint() { clearTimeout(hintTimer); hint.classList.remove('on'); }

  // --- otvorenie: kamera vletí do LED, galéria sa nad ňou rozostrí do ostra; stred = dlaždica práce, na ktorú sa kliklo
  let busy = false;
  async function show(mesh, id) {
    if (open || busy) return;
    const flight = rig.portalIn(mesh);
    if (!flight) return;
    busy = true;
    document.body.dataset.gal = '1';
    await Promise.all([init(), flight]);
    // stred obrazovky na prvej dlaždici kliknutej práce
    let i = plan.list.findIndex((it) => it.id === id);
    if (i < 0) i = 0;
    const c = i % plan.cols, r = Math.floor(i / plan.cols);
    off.set((c + 0.5) * S.cw, (r + 0.5) * S.ch); offT.copy(off); vel.set(0, 0);
    resize();
    open = true;
    root.hidden = false;
    last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    requestAnimationFrame(() => root.classList.add('on'));
    setTimeout(() => { if (open) window.__galFull = true; busy = false; }, reduced.matches ? 0 : 650);
    hint.classList.add('on');
    hintTimer = setTimeout(dismissHint, 6000);
    xBtn.focus({ preventScroll: true });
  }
  function close(toProject = null) {
    if (!open) return;
    open = false; busy = false;
    window.__galFull = false;
    delete document.body.dataset.gal;
    root.classList.remove('on');
    dismissHint();
    rig.portalOut(!!toProject); // do projektu bez cúvania, inak kamera plynulo vycúva z LED
    setTimeout(() => { if (!open) { root.hidden = true; cancelAnimationFrame(raf); setHover(null); } }, reduced.matches ? 0 : 520);
  }
  function openProject(id) {
    close(id);
    window.dispatchEvent(new CustomEvent('festival:open-detail', { detail: { id } }));
  }

  return { open: show, close, isOpen: () => open };
}
