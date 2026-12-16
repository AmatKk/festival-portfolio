// FESTIVALOVÁ MAPA (vpravo hore) – ako mapy areálu Pohody či Szigetu: pôdorys zhora s očíslovanými stageami.
// Kreslí sa zo skutočného rozloženia scény (layout.json + config.js), takže každý bod sedí s 3D.
// Klik na stage na mape alebo v legende zavrie mapu a kamera tam prejde. Koliesko / dva prsty = priblíženie, ťahanie = posun.
// SVG sa vyrobí až pri prvom otvorení; kým je mapa otvorená, 3D sa nekreslí (window.__pause3d).
import { CONFIG } from './config.js';
import { CONTENT } from './content.js';
import { UI, t, onLang } from './i18n.js';

UI.map = { en: 'Festival map', sk: 'Mapa festivalu' };
UI.mapHint = { en: 'Pick a stage to go there', sk: 'Vyber stage a presunieš sa tam' };
UI.mapHere = { en: 'You are here', sk: 'Tu si' };
UI.mapFest = { en: 'Around the site', sk: 'Na festivale' };
UI.mapFood = { en: 'Food & drinks', sk: 'Jedlo a bary' };
UI.mapCamp = { en: 'Camping', sk: 'Kemp' };
UI.mapRides = { en: 'Rides & circus', sk: 'Atrakcie a cirkus' };
UI.mapBack = { en: 'Backstage', sk: 'Backstage' };
UI.mapEntrance = { en: 'Entrance', sk: 'Vstup' };
UI.mapIn = { en: 'Zoom in', sk: 'Priblížiť' };
UI.mapOut = { en: 'Zoom out', sk: 'Oddialiť' };
UI.mapFit = { en: 'Whole map', sk: 'Celá mapa' };

const SVGNS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = (v) => Math.round(v * 10) / 10;
const GROUPS = [
  { g: 'mato', lab: 'toMato', col: '#ff8a3c' },
  { g: 'adam', lab: 'toAdam', col: '#6eaaff' },
  { g: 'joint', lab: 'toJoint', col: '#ff5a96' },
];
// mapa: x doprava, y k hlavnému stageu -> SVG: x, -y (hlavný stage hore, ako pohľad z dronu)
const B = { x0: -350, x1: 350, y0: -45, y1: 445 };

export function createMap(rig, camera) {
  // --- tlačidlo vpravo hore
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'map-btn';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg><span data-i18n="map"></span>';
  btn.querySelector('span').textContent = t('map');
  btn.setAttribute('aria-label', t('map'));
  document.querySelector('.up-btn')?.after(btn);
  // výška hornej lišty -> --navh (tlačidlo mapy rovnako vysoké, vlajky + Drone view spolu tiež)
  const nav = document.getElementById('nav');
  if (nav && 'ResizeObserver' in window) new ResizeObserver(() => {
    if (nav.offsetHeight) document.documentElement.style.setProperty('--navh', nav.offsetHeight + 'px');
  }).observe(nav);

  // --- okno s mapou
  const dlg = document.createElement('dialog');
  dlg.className = 'fmap';
  dlg.setAttribute('aria-labelledby', 'fm-title');
  dlg.innerHTML = `
    <div class="fm-card">
      <header class="fm-head">
        <div><h2 id="fm-title" data-i18n="map"></h2><p data-i18n="mapHint"></p></div>
        <button type="button" class="fm-x" data-i18n-label="close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </header>
      <div class="fm-body">
        <div class="fm-view">
          <svg class="fm-svg" xmlns="${SVGNS}" role="img" aria-labelledby="fm-title"></svg>
          <div class="fm-zoom">
            <button type="button" data-z="in" data-i18n-label="mapIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>
            <button type="button" data-z="out" data-i18n-label="mapOut"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button>
            <button type="button" data-z="fit" data-i18n-label="mapFit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button>
          </div>
        </div>
        <aside class="fm-leg"></aside>
      </div>
    </div>`;
  document.body.appendChild(dlg);
  for (const el of dlg.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of dlg.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));

  const svg = dlg.querySelector('.fm-svg');
  const view = dlg.querySelector('.fm-view');
  const leg = dlg.querySelector('.fm-leg');
  let layout = null, built = false, stops = [], pins = [], here = null;

  // --- zastávky: hlavný stage + práce podľa poradia v content.js (čísla ako na mapách festivalov)
  function planStops() {
    const fy = CONFIG.mainStageFrontY;
    const byWork = Object.fromEntries((layout.meta.side_stages ?? []).filter((s) => s.work).map((s) => [s.work, s]));
    const list = [{ id: 'home', n: '★', g: 'home', p: [0, fy + 20], col: '#f2efe8' }];
    let n = 1;
    for (const { g } of GROUPS) {
      for (const id of CONTENT.order[g]) {
        const p = id === 'mmb' ? [CONFIG.mmb.p[0], CONFIG.mmb.p[1] + 14] : id === 'unity' ? CONFIG.unity.p : byWork[id]?.p;
        if (!p) continue;
        list.push({ id, n: String(n++), g, p, col: byWork[id]?.col });
      }
    }
    return list;
  }

  // --- kreslenie pôdorysu (raz, z layoutu)
  function build() {
    built = true;
    const L = layout, M = L.meta, fy = M.main_stage_front_y ?? CONFIG.mainStageFrontY;
    const X = (x) => f(x), Y = (y) => f(-y);
    const P = (x, y) => `${X(x)} ${Y(y)}`;
    // otočený obdĺžnik ako časť cesty (uhol 'a' je v rovine obrázka, y dole = ako SVG)
    const rect = (x, y, w, d, a = 0) => {
      const c = Math.cos(a), s = Math.sin(a), sx = X(x), sy = Y(y);
      const pt = (u, v) => `${f(sx + u * c - v * s)} ${f(sy + u * s + v * c)}`;
      return `M${pt(-w / 2, -d / 2)}L${pt(w / 2, -d / 2)}L${pt(w / 2, d / 2)}L${pt(-w / 2, d / 2)}Z`;
    };
    const dot = (x, y, r) => `M${f(X(x) - r)} ${Y(y)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0`;
    const ell = (x, y, rx, ry) => `M${f(X(x) - rx)} ${Y(y)}a${rx} ${ry} 0 1 0 ${f(2 * rx)} 0a${rx} ${ry} 0 1 0 ${f(-2 * rx)} 0`;
    const join = (arr, fn) => (arr ?? []).map(fn).join('');

    // ušliapaná zem: aréna pred hlavným stageom, ulička od vstupu, plochy pred stageami
    let ground = `M${P(-196, fy)}A196 172 0 0 0 ${P(196, fy)}Z` + ell(0, fy - 90, 170, 80);
    for (const s of M.side_stages ?? []) ground += ell(s.p[0] + Math.sin(s.rot) * 31, s.p[1] - Math.cos(s.rot) * 31, 36, 30);
    for (const [sx, sy] of M.small_stages ?? []) ground += ell(sx, sy - 14, 22, 17);
    let lane = '';
    for (let y = M.lane.y1; y >= M.lane.y0 - 10; y -= 5) lane += `${lane ? 'L' : 'M'}${P(M.lane.wave * Math.sin(y / 40), y)}`;
    const paths = join(L.paths, (p) => 'M' + p.pts.map((q) => P(q[0], q[1])).join('L'));
    // dav (riedke bodky v zónach ľudí)
    let crowd = '';
    for (const z of L.people_zones ?? []) crowd += ell(z.p[0], z.p[1], z.rx, z.ry);
    // stromy, stany, stánky, bary…
    const trees = join(L.trees, (tr) => dot(tr.p[0], tr.p[1], Math.max(2.2, tr.r * 0.55)));
    const tents = join(L.tents?.filter((x) => !x.lit), (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const tentsLit = join(L.tents?.filter((x) => x.lit), (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const food = join(L.food_trucks, (x) => rect(x.p[0], x.p[1], 7, 3, x.a)) + join(L.pagodas, (x) => rect(x.p[0], x.p[1], x.s, x.s, x.a))
      + join(L.bars, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a)) + join(L.umbrellas, (x) => dot(x.p[0], x.p[1], 2.2));
    const festoons = join(L.festoons, (x) => `M${P(x.a[0], x.a[1])}L${P(x.b[0], x.b[1])}`);
    const marquees = join(L.marquees, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const rides = join(L.carousels, (x) => dot(x.p[0], x.p[1], x.r)) + join(L.circus_tents, (x) => dot(x.p[0], x.p[1], x.r))
      + join(L.ferris_wheels, (x) => rect(x.p[0], x.p[1], x.diam, 5, x.a));
    const back = join(L.containers, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a)) + join(L.trucks, (x) => rect(x.p[0], x.p[1], 16, 3.2, x.a));
    const towers = join(L.light_towers, (x) => dot(x.p[0], x.p[1], 1.8)) + join(L.delay_towers, (x) => dot(x.p[0], x.p[1], 1.8));
    const art = join(L.art, (x) => dot(x.p[0], x.p[1], 2.4));
    const small = join(M.small_stages, ([sx, sy]) => rect(sx, sy, 16, 9, 0));

    // hlavný stage: deck 173 × 38 m, LED línia, mólo a B-stage
    const K = CONFIG.mainStageScale, RW = CONFIG.runway;
    const deck = rect(0, fy + 19, 108 * K, 24 * K);
    const led = `M${P(-62, fy + 22)}L${P(62, fy + 22)}`;
    const runway = rect(0, (fy + RW.bstageY) / 2, RW.halfWidth * 2, fy - RW.bstageY) + dot(0, RW.bstageY, RW.bstageR);
    // stage prác (deck + LED na zadnej hrane) a budova MMB
    let stages = '', leds = '';
    for (const s of M.side_stages ?? []) {
      const back = s.rot > 1.5 ? -1 : 1;
      stages += rect(s.p[0], s.p[1] + back * 4, 40, 16);
      leds += `M${P(s.p[0] - 17, s.p[1] + back * 7.3)}L${P(s.p[0] + 17, s.p[1] + back * 7.3)}`;
    }
    const [mx, my] = CONFIG.mmb.p;
    const mmb = rect(mx, my + 22, 30, 26) + rect(mx, my + 37, 9, 9);
    const mmbFace = `M${P(mx - 15, my + 9)}L${P(mx + 15, my + 9)}`;
    // nádvorie UNITY: obvod paláca, fontána v strede (predná stena k hlavnému stageu je otvorená)
    const [ux, uy] = CONFIG.unity.p;
    const unity = `M${P(ux - 11, uy + 8)}L${P(ux - 11, uy - 8.4)}L${P(ux + 10, uy - 8.4)}L${P(ux + 10, uy + 8)}` + dot(ux, uy, 2.7);

    const lab = (x, y, key, cls = '') => `<text class="fm-area ${cls}" x="${X(x)}" y="${Y(y)}" data-k="${key}">${esc(t(key))}</text>`;
    svg.innerHTML = `
      <defs>
        <pattern id="fm-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".9" fill="#f2efe8" opacity=".22"/><circle cx="4.5" cy="4.5" r=".9" fill="#f2efe8" opacity=".14"/></pattern>
        <radialGradient id="fm-glow"><stop offset="0" stop-color="#ff8a3c" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient>
        <radialGradient id="fm-vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#05060a" stop-opacity="0"/><stop offset="1" stop-color="#05060a" stop-opacity=".9"/></radialGradient>
      </defs>
      <rect class="fm-bg" x="-600" y="-700" width="1200" height="1000"/>
      <g class="fm-world">
        <path class="fm-trees" d="${trees}"/>
        <path class="fm-ground" d="${ground}"/>
        <path class="fm-lane" d="${lane}" stroke-width="${M.lane.width + 6}"/>
        <path class="fm-path" d="${paths}"/>
        <path class="fm-crowd" d="${crowd}"/>
        <ellipse cx="0" cy="${Y(fy + 10)}" rx="150" ry="110" fill="url(#fm-glow)"/>
        <path class="fm-tent" d="${tents}"/>
        <path class="fm-tent lit" d="${tentsLit}"/>
        <path class="fm-food" d="${food}"/>
        <path class="fm-festoon" d="${festoons}"/>
        <path class="fm-marquee" d="${marquees}"/>
        <path class="fm-ride" d="${rides}"/>
        <path class="fm-back" d="${back}"/>
        <path class="fm-tower" d="${towers}"/>
        <path class="fm-art" d="${art}"/>
        <path class="fm-small" d="${small}"/>
        <path class="fm-deck" d="${deck}${runway}"/>
        <path class="fm-led main" d="${led}"/>
        <path class="fm-stage" d="${stages}"/>
        <path class="fm-led" d="${leds}"/>
        <path class="fm-mmb" d="${mmb}"/>
        <path class="fm-led" d="${mmbFace}"/>
        <path class="fm-unity" d="${unity}"/>
        ${lab(0, fy + 50, 'home', 'big')}
        ${lab(-226, 420, 'toMato')}
        ${lab(158, 420, 'toAdam')}
        ${lab(0, 166, 'toJoint')}
        ${lab(0, -32, 'mapEntrance')}
      </g>
      <rect x="-600" y="-700" width="1200" height="1000" fill="url(#fm-vig)" pointer-events="none"/>
      <g class="fm-here" style="display:none"><g><path d="M0 0 L-20 -44 A48 48 0 0 1 20 -44Z" class="fm-cone"/><circle r="7" class="fm-me"/><circle r="12" class="fm-me-ring"/></g></g>
      <g class="fm-pins"></g>`;
    here = svg.querySelector('.fm-here');

    const pg = svg.querySelector('.fm-pins');
    pins = stops.map((s) => {
      const g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', `fm-pin g-${s.g}`);
      g.dataset.go = s.id;
      g.setAttribute('tabindex', '-1');
      g.innerHTML = `<g class="fm-pin-in"><path class="fm-pin-tail" d="M-6 -15 0 0 6 -15"/><circle class="fm-pin-c" cy="-21" r="13"/><text class="fm-pin-n" y="-16.5">${s.n}</text><text class="fm-pin-t" y="-42"></text></g>`;
      pg.appendChild(g);
      return { s, g, x: X(s.p[0]), y: Y(s.p[1]) };
    });
    relabel();
  }

  // --- legenda (HTML), prekreslí sa pri zmene jazyka
  const title = (id) => (id === 'home' ? t('home') : id === 'about' ? t('about') : t(CONTENT.works[id]?.title));
  function renderLegend() {
    const item = (s) => `<li><button type="button" data-go="${s.id}" class="g-${s.g}"><i>${s.n}</i><span>${esc(title(s.id))}</span><em>${esc(t('mapHere'))}</em></button></li>`;
    const home = stops.find((s) => s.id === 'home');
    let h = `<section><h3>${esc(t('home'))}</h3><ul>${home ? item(home) : ''}${item({ id: 'about', n: 'i', g: 'home' })}</ul></section>`;
    for (const { g, lab } of GROUPS) {
      const list = stops.filter((s) => s.g === g);
      if (list.length) h += `<section><h3 class="g-${g}">${esc(t(lab))}</h3><ul>${list.map(item).join('')}</ul></section>`;
    }
    h += `<section class="fm-fac"><h3>${esc(t('mapFest'))}</h3><ul>
      <li><i class="sw food"></i>${esc(t('mapFood'))}</li><li><i class="sw camp"></i>${esc(t('mapCamp'))}</li>
      <li><i class="sw ride"></i>${esc(t('mapRides'))}</li><li><i class="sw back"></i>${esc(t('mapBack'))}</li></ul></section>`;
    leg.innerHTML = h;
    markCurrent();
  }
  function relabel() {
    for (const p of pins) p.g.querySelector('.fm-pin-t').textContent = title(p.s.id);
    for (const el of svg.querySelectorAll('.fm-area')) el.textContent = t(el.dataset.k);
  }
  function markCurrent() {
    const at = rig.state.mode === 'stop' || rig.state.mode === 'travel' ? rig.state.at : null;
    for (const b of leg.querySelectorAll('[data-go]')) b.classList.toggle('now', b.dataset.go === at);
    for (const p of pins) {
      const on = p.s.id === at || (at === 'about' && p.s.id === 'home');
      p.g.classList.toggle('now', on);
      if (on) p.g.parentNode?.appendChild(p.g);
    }
  }

  // --- pohľad: priblíženie a posun (viewBox), špendlíky ostávajú rovnako veľké
  const base = { w: B.x1 - B.x0, h: B.y1 - B.y0, cx: (B.x0 + B.x1) / 2, cy: -(B.y0 + B.y1) / 2 };
  const vs = { cx: base.cx, cy: base.cy, z: 1 };
  let box = { w: 1, h: 1 }, fitW = base.w, fitH = base.h;
  function measure() {
    const r = view.getBoundingClientRect();
    box = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
    const a = box.w / box.h;
    if (base.w / base.h > a) { fitW = base.w; fitH = base.w / a; } else { fitH = base.h; fitW = base.h * a; }
  }
  function apply() {
    vs.z = Math.min(4, Math.max(1, vs.z));
    const w = fitW / vs.z, h = fitH / vs.z;
    const mx = Math.max(0, (base.w - w) / 2 + 40), my = Math.max(0, (base.h - h) / 2 + 40);
    vs.cx = Math.min(base.cx + mx, Math.max(base.cx - mx, vs.cx));
    vs.cy = Math.min(base.cy + my, Math.max(base.cy - my, vs.cy));
    svg.setAttribute('viewBox', `${f(vs.cx - w / 2)} ${f(vs.cy - h / 2)} ${f(w)} ${f(h)}`);
    const k = w / box.w; // jednotky mapy na pixel
    const sp = Math.min(1.15, 0.72 + vs.z * 0.12) * k;
    for (const p of pins) p.g.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${f(sp * 1000) / 1000})`);
    svg.classList.toggle('zoomed', vs.z > 2.6);
    if (here) here.firstElementChild.setAttribute('transform', `scale(${f(k * 1000) / 1000})`);
  }
  function zoomAt(px, py, factor) {
    const w = fitW / vs.z, h = fitH / vs.z;
    const wx = vs.cx - w / 2 + (px / box.w) * w, wy = vs.cy - h / 2 + (py / box.h) * h;
    const z0 = vs.z; vs.z = Math.min(4, Math.max(1, vs.z * factor));
    const s = z0 / vs.z;
    vs.cx = wx + (vs.cx - wx) * s; vs.cy = wy + (vs.cy - wy) * s;
    apply();
  }
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = view.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0016));
  }, { passive: false });
  const ptrs = new Map();
  let moved = 0, pinch = 0;
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.fm-zoom')) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0; // pointer capture až pri ťahaní – inak by klik na špendlík dostal celý pohľad

    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  view.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), r = view.getBoundingClientRect();
      if (pinch) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch);
      pinch = d;
      return;
    }
    if (moved > 4 && !view.classList.contains('drag')) { view.classList.add('drag'); view.setPointerCapture?.(e.pointerId); }
    const k = fitW / vs.z / box.w;
    vs.cx -= dx * k; vs.cy -= dy * k;
    apply();
  });
  const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; if (!ptrs.size) view.classList.remove('drag'); };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  dlg.querySelector('.fm-zoom').addEventListener('click', (e) => {
    const z = e.target.closest('[data-z]')?.dataset.z;
    if (z === 'fit') { vs.z = 1; vs.cx = base.cx; vs.cy = base.cy; apply(); }
    else if (z) zoomAt(box.w / 2, box.h / 2, z === 'in' ? 1.6 : 1 / 1.6);
  });

  // --- „tu si“: poloha a smer kamery
  function placeHere() {
    if (!here) return;
    const at = rig.state.at;
    const show = rig.state.mode === 'stop' && at && at !== 'top';
    here.style.display = show ? '' : 'none';
    if (!show) return;
    const x = camera.position.x, y = -camera.position.z; // svet -> mapa
    const d = camera.getWorldDirection(camera.position.clone());
    const ang = Math.atan2(d.x, -d.z); // 0 = smer +y mapy (k hlavnému stageu = hore na mape)
    here.setAttribute('transform', `translate(${f(x)} ${f(-y)}) rotate(${f(ang * 180 / Math.PI)})`);
  }

  // --- hover: špendlík ↔ položka v legende
  const hot = (id) => {
    for (const p of pins) {
      const on = p.s.id === id || (id === 'about' && p.s.id === 'home');
      p.g.classList.toggle('hot', on);
      if (on && p.g !== p.g.parentNode.lastChild) p.g.parentNode.appendChild(p.g); // navrch nad susedné špendlíky
    }
    for (const b of leg.querySelectorAll('[data-go]')) b.classList.toggle('hot', b.dataset.go === id);
  };
  dlg.addEventListener('pointerover', (e) => hot(e.target.closest?.('[data-go]')?.dataset.go ?? null));
  dlg.addEventListener('focusin', (e) => hot(e.target.closest?.('[data-go]')?.dataset.go ?? null));

  // --- otvorenie / zatvorenie
  let pausedBefore = false, closing = 0;
  function open() {
    if (!layout || dlg.open) return;
    if (!built) { stops = planStops(); renderLegend(); build(); }
    else markCurrent();
    clearTimeout(closing);
    dlg.showModal();
    measure(); vs.z = 1; vs.cx = base.cx; vs.cy = base.cy; apply();
    placeHere();
    btn.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => dlg.classList.add('on'));
    pausedBefore = !!window.__pause3d;
    closing = setTimeout(() => { if (dlg.open) window.__pause3d = true; }, 260); // po dobehnutí animácie 3D zastaví
  }
  function close(then) {
    if (!dlg.open) { then?.(); return; }
    clearTimeout(closing);
    window.__pause3d = pausedBefore;
    dlg.classList.remove('on');
    btn.setAttribute('aria-expanded', 'false');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    closing = setTimeout(() => { dlg.close(); then?.(); }, reduce ? 0 : 200);
  }
  // klik na prácu: žiadny rámček, len guľôčka cieľa jemne vyskočí a potom sa mapa zavrie
  function goTo(id) {
    const pin = pins.find((p) => p.s.id === id || (id === 'about' && p.s.id === 'home'));
    document.activeElement?.blur?.();
    if (pin && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pin.g.parentNode.appendChild(pin.g);
      pin.g.classList.remove('go'); pin.g.getBBox(); pin.g.classList.add('go');
      setTimeout(() => { pin.g.classList.remove('go'); go(); }, 280);
    } else go();
    function go() { close(() => {
      if (rig.state.mode === 'intro') rig.jump(id);
      else rig.go(id);
    }); }
  }
  btn.addEventListener('click', () => (dlg.open ? close() : open()));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.querySelector('.fm-x').addEventListener('click', () => close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return close();
    const go = e.target.closest('[data-go]');
    if (!go) return;
    if (go.closest('.fm-view') && moved > 4) return; // to bolo ťahanie mapy
    goTo(go.dataset.go);
  });
  addEventListener('resize', () => { if (dlg.open) { measure(); apply(); } });
  onLang(() => {
    btn.setAttribute('aria-label', t('map'));
    if (built) { renderLegend(); relabel(); }
  });

  return {
    setLayout(L) { layout = L; btn.classList.add('ready'); },
    open, close,
  };
}
