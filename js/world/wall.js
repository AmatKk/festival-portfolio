// NEKONEČNÁ STENA PROJEKTOV na krajných LED hlavného stageu (podľa „Infinite gallery“ z reelu 15.12.).
// Jedna periodická textúra (mriežka dlaždíc s prácami a fotkami, stĺpce posunuté o pol dlaždice) sa na GPU
// opakuje (RepeatWrapping) a posúva cez texture.offset – pomaly sama a za kurzorom pri ťahaní, so zotrvačnosťou.
// Klik (bez ťahania) = vstup do galérie: kamera vletí do LED a otvorí sa nekonečná stena prác cez celú obrazovku (js/gallery.js).
// Obidva panely zdieľajú jeden obrázok (jedno nahratie do GPU).
import * as THREE from 'three';
import { CONTENT } from '../content.js';
import { t, onLang } from '../i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const COLS = 6, ROWS = 4, TW = 340, TH = 340, GAP = 12;
export const PW = COLS * TW, PH = ROWS * TH; // perióda 2040 × 1360 px
const SHOW_COLS = 3; // aj galéria (js/gallery.js) začína presne s týmto záberom // koľko stĺpcov vidno na paneli naraz
const FONT = '"Goldman", "Bahnschrift", "Arial Narrow", Arial, sans-serif';
const GROUP_COL = { mato: '#ff8a3c', adam: '#6eaaff', joint: '#ff5a96' };

const imgs = new Map();
const load = (src) => {
  if (!src) return Promise.resolve(null);
  if (!imgs.has(src)) imgs.set(src, new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
  return imgs.get(src);
};

// dlaždice: všetky práce + fotky z galérií, premiešané tak, aby susedné neboli z jednej práce
function tiles() {
  const works = [...CONTENT.order.mato, ...CONTENT.order.joint, ...CONTENT.order.adam];
  const photos = [];
  for (const id of works) for (const [src] of CONTENT.works[id]?.gallery ?? []) photos.push({ id, src, photo: true });
  const list = [];
  let w = 0, p = 0;
  for (let i = 0; i < COLS * ROWS; i++) {
    // každá tretia dlaždica fotka z galérie (ak sú), inak ďalšia práca dokola
    if (photos.length && i % 3 === 2) list.push(photos[p++ % photos.length]);
    else { const id = works[w++ % works.length]; list.push({ id, src: CONTENT.works[id]?.image, photo: false }); }
  }
  // poradie po stĺpcoch s posunom, nech sa rovnaká práca neopakuje vedľa seba
  return list.map((_, i) => list[(i * 7) % list.length]);
}

function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

// scale: väčší obraz toho istého (galéria cez celú obrazovku), grid: jemná mriežka pixelov LED
async function paint(cv, list, { scale = 1, grid = true } = {}) {
  const ctx = cv.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#060609'; ctx.fillRect(0, 0, PW, PH);
  const ims = await Promise.all(list.map((it) => load(it.src)));
  for (let c = 0; c < COLS; c++) {
    const oy = (c % 2) * TH / 2;
    for (let r = 0; r < ROWS; r++) {
      const it = list[c * ROWS + r], im = ims[c * ROWS + r];
      const x = c * TW + GAP / 2, w = TW - GAP, h = TH - GAP;
      for (const y of [r * TH + oy + GAP / 2, r * TH + oy + GAP / 2 - PH]) { // pretečenie cez spodok -> aj hore (perióda)
        if (y > PH || y + h < 0) continue;
        ctx.save();
        ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
        const wk = CONTENT.works[it.id], owner = wk?.owner ?? 'joint';
        if (im) cover(ctx, im, x, y, w, h);
        else { // práca bez obrázka: farebný podklad autora
          const g = ctx.createLinearGradient(x, y, x + w, y + h);
          g.addColorStop(0, '#15151f'); g.addColorStop(1, GROUP_COL[owner] + '55');
          ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        }
        // popis dole (len pri práci, fotky z galérie sú čisté)
        if (!it.photo) {
          const sh = ctx.createLinearGradient(0, y + h - 110, 0, y + h);
          sh.addColorStop(0, 'rgba(6,6,9,0)'); sh.addColorStop(1, 'rgba(6,6,9,0.85)');
          ctx.fillStyle = sh; ctx.fillRect(x, y + h - 110, w, 110);
          ctx.fillStyle = GROUP_COL[owner]; ctx.fillRect(x + 18, y + h - 52, 6, 30);
          ctx.fillStyle = '#f2efe8'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          const title = t(wk?.title ?? '');
          let size = 30; ctx.font = `700 ${size}px ${FONT}`;
          while (ctx.measureText(title).width > w - 52 && size > 14) ctx.font = `700 ${--size}px ${FONT}`;
          ctx.fillText(title, x + 34, y + h - 37);
        }
        ctx.restore();
      }
    }
  }
  // jemná mriežka pixelov LED
  if (grid) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = 0; x < PW; x += 5) ctx.fillRect(x, 0, 1, PH);
    for (let y = 0; y < PH; y += 5) ctx.fillRect(0, y, PW, 1);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// panely: [{ mesh, w, h }] (rozmery panelu v metroch kvôli pomeru strán)
export async function buildWall(panels) {
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  let list = tiles();
  await paint(cv, list);
  const base = new THREE.CanvasTexture(cv);
  base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
  base.wrapS = base.wrapT = THREE.RepeatWrapping;
  const walls = panels.map(({ mesh, w, h }, i) => {
    const tex = i === 0 ? base : base.clone(); // klon zdieľa obrázok, má vlastný offset
    const rx = SHOW_COLS / COLS, ry = (rx * PW) / (w / h) / PH;
    tex.repeat.set(rx, ry);
    tex.offset.set(i * 0.37, i * 0.21);
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.8, 0.8, 0.8), side: THREE.DoubleSide, toneMapped: false, fog: false });
    mesh.userData.wall = true;
    return { mesh, tex, rx, ry, zoom: 1, vx: (i ? -1 : 1) * 0.012, vy: (i ? 1 : -1) * 0.006, drag: false };
  });
  onLang(async () => { await paint(cv, list); for (const w of walls) w.tex.needsUpdate = true; });

  // uv na paneli -> práca na dlaždici
  function idAt(wall, uv) {
    const u = ((uv.x * wall.tex.repeat.x + wall.tex.offset.x) % 1 + 1) % 1;
    const v = ((uv.y * wall.tex.repeat.y + wall.tex.offset.y) % 1 + 1) % 1;
    const x = u * PW, y = (1 - v) * PH, c = Math.floor(x / TW);
    const yy = ((y - (c % 2) * TH / 2) % PH + PH) % PH, r = Math.floor(yy / TH);
    return list[c * ROWS + r]?.id ?? null;
  }
  let last = 0;
  // dlaždica v súradniciach periódy (px plátna, y nadol, nezabalené) -> práca; rovnaké rozloženie ako na LED
  function idAtPx(x, y) {
    const c = ((Math.floor(x / TW) % COLS) + COLS) % COLS;
    const yy = ((y - (c % 2) * TH / 2) % PH + PH) % PH, r = Math.floor(yy / TH);
    return list[c * ROWS + r]?.id ?? null;
  }
  // zmenšenie obsahu LED (f = 1.5 -> o tretinu menšie dlaždice), stred panelu ostáva na mieste – pri vstupe do galérie
  function setZoom(w, f) {
    const tex = w.tex, cx = 0.5 * tex.repeat.x + tex.offset.x, cy = 0.5 * tex.repeat.y + tex.offset.y;
    tex.repeat.set(w.rx * f, w.ry * f);
    tex.offset.set(cx - 0.5 * tex.repeat.x, cy - 0.5 * tex.repeat.y);
    w.zoom = f;
  }
  return {
    walls, idAt, idAtPx, setZoom,
    paint: (canvas, opts) => paint(canvas, list, opts),
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      for (const w of walls) {
        if (w.drag) continue;
        w.tex.offset.x += w.vx * dt; w.tex.offset.y += w.vy * dt;
        // po pustení zotrvačnosť doznie na pokojný drift
        const k = Math.min(1, dt * 1.5);
        w.vx += ((Math.sign(w.vx) || 1) * 0.012 - w.vx) * k;
        w.vy += ((Math.sign(w.vy) || 1) * 0.006 - w.vy) * k;
      }
    },
  };
}

// ovládanie: ťahanie po stene ju posúva (pred ovládaním kamery v rig.js), klik bez ťahania = vstup do galérie (onEnter)
export function wallInput(wall, rig, camera, dom, onEnter) {
  const tip = document.getElementById('tip');
  let tipOn = false;
  const showTip = (on, x, y) => {
    if (!tip || on === tipOn && !on) return;
    tipOn = on; tip.hidden = !on;
    if (!on) return;
    tip.innerHTML = `<b>${esc(t('galTitle'))}</b> · ${esc(t('galEnter'))}`;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    tip.style.transform = x > innerWidth - 300 ? 'translate(calc(-100% - 14px), 14px)' : '';
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = wall.walls.map((w) => w.mesh);
  const hit = (x, y) => {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(meshes, false)[0] ?? null;
  };
  const active = () => rig.state.mode === 'stop' && rig.state.at !== 'top' && !document.body.dataset.desk; // počas minihry galéria nie
  let g = null, eat = false;
  addEventListener('pointerdown', (e) => {
    if (e.target !== dom || !active() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const h = hit(e.clientX, e.clientY);
    if (!h) return;
    e.stopPropagation(); // stena má prednosť pred posunom kamery
    const w = wall.walls.find((x) => x.mesh === h.object);
    g = { w, uv: h.uv.clone(), x: e.clientX, y: e.clientY, moved: false, lt: performance.now() };
    w.drag = true;
  }, { capture: true });
  addEventListener('pointermove', (e) => {
    if (!g) {
      if (e.target === dom && active() && e.pointerType === 'mouse') {
        const h = hit(e.clientX, e.clientY);
        if (h) dom.style.cursor = 'pointer';
        showTip(!!h, e.clientX, e.clientY);
      } else if (tipOn) showTip(false);
      return;
    }
    e.stopPropagation();
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 5) { g.moved = true; document.body.classList.add('dragging'); }
    const h = hit(e.clientX, e.clientY);
    if (!h || h.object !== g.w.mesh) return;
    const du = (h.uv.x - g.uv.x) * g.w.tex.repeat.x, dv = (h.uv.y - g.uv.y) * g.w.tex.repeat.y;
    g.w.tex.offset.x -= du; g.w.tex.offset.y -= dv;
    const now = performance.now(), dt = Math.max(1, now - g.lt) / 1000;
    g.w.vx = -du / dt * 0.5 + g.w.vx * 0.5; g.w.vy = -dv / dt * 0.5 + g.w.vy * 0.5;
    g.lt = now;
    dom.style.cursor = 'grabbing';
  }, { capture: true });
  const end = (e) => {
    if (!g) return;
    e.stopPropagation();
    g.w.drag = false;
    document.body.classList.remove('dragging');
    if (!g.moved) { showTip(false); onEnter?.(g.w); }
    else { g.w.vx = Math.max(-0.6, Math.min(0.6, g.w.vx)); g.w.vy = Math.max(-0.6, Math.min(0.6, g.w.vy)); }
    eat = true; g = null;
    setTimeout(() => { eat = false; }, 450); // po dotyku nemusí prísť click
    dom.style.cursor = '';
  };
  addEventListener('pointerup', end, { capture: true });
  addEventListener('pointercancel', end, { capture: true });
  // klik a dotykové gestá po stene nesmú ísť ďalej do rig.js (presun / krok)
  addEventListener('click', (e) => { if (eat) { eat = false; e.stopPropagation(); } }, { capture: true });
  for (const ev of ['touchmove', 'touchend']) addEventListener(ev, (e) => { if (g || eat) e.stopPropagation(); }, { capture: true });
}
