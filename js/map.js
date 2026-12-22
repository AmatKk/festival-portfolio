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
UI.mapBar = { en: 'Bars', sk: 'Bary' };
UI.mapFoh = { en: 'Sound & light desk', sk: 'Zvuk a svetlá (FOH)' };
UI.mapStages = { en: 'Stages', sk: 'Stage' };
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
const B = { x0: -410, x1: 410, y0: -95, y1: 480 };
// služby na mape: okrúhle ikonky (lineart 24×24 ako zvyšok webu)
const FAC = {
  food: { lab: 'mapFood', d: 'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2.2 1.2-3.4 4-3.4 7.5H17V21' },
  bar: { lab: 'mapBar', d: 'M5 4h14l-1.8 7.5a5.3 5.3 0 0 1-10.4 0zM12 16.5V20M8 20.5h8M6 8h12' },
  camp: { lab: 'mapCamp', d: 'M2.5 20 12 4l9.5 16zM12 4v0M9 20l3-6.5 3 6.5' },
  ride: { lab: 'mapRides', d: 'M12 11m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 4v14M5 11h14M7 16l5-5 5 5M8 21.5 12 11l4 10.5' },
  back: { lab: 'mapBack', d: 'M7 2.5h10v4H7zM5 6.5h14v14H5zM9 12h6M9 16h6' },
  foh: { lab: 'mapFoh', d: 'M6 3v18M12 3v18M18 3v18M3.5 8h5M9.5 15h5M15.5 6h5' },
  gate: { lab: 'mapEntrance', d: 'M3 21V8l9-5 9 5v13M7 21v-9h10v9M12 12v9' },
};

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
      <button type="button" class="fm-x" data-i18n-label="close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="fm-body">
        <div class="fm-view">
          <svg class="fm-svg" xmlns="${SVGNS}" role="img" aria-labelledby="fm-title"></svg>
          <div class="fm-north" aria-hidden="true"><svg viewBox="0 0 26 46"><path d="M7 11 13 4l6 7"/><path d="M6 42V17l14 25V17"/></svg></div>
          <div class="fm-mark"><p class="fm-year">Valentko <span class="nx">x</span> Zvolenský · 2026</p><h2 id="fm-title" data-i18n="map"></h2><p class="fm-hint" data-i18n="mapHint"></p></div>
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
  let layout = null, built = false, stops = [], pins = [], here = null, ribbons = [], icons = [];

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

  // --- kreslenie mapy (raz, z layoutu) – ilustrovaná mapa areálu ako na plagátoch veľkých festivalov, v našich farbách:
  // areál je vyvýšený „ostrov“ s hranou a tieňom na tmavom papieri s vrstevnicami, stage sú malé 3D kocky so svietiacou LED,
  // oblasti majú veľké stuhy (Main stage, Martin, Adam, spoločné, vstup), služby okrúhle ikonky (jedlo, bar, kemp…).
  // Stuhy, ikonky a špendlíky majú na obrazovke stálu veľkosť (apply()).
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
    const sh = (x, y, w, d, a = 0) => rect(x + 1.2, y - 1.8, w, d, a); // tieň objektu (dole vpravo)

    // ostrov areálu: superelipsa s organickým okrajom + jazyk ku vstupu (body v mapových súradniciach)
    const land = (() => {
      const cy = 205, hw = 372, hh = 252, N = 140, pts = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        let x = hw * Math.sign(c) * Math.abs(c) ** 0.34, y = cy + hh * Math.sign(s) * Math.abs(s) ** 0.34;
        const wob = 1 + 0.03 * Math.sin(a * 4 + 1.3) + 0.02 * Math.sin(a * 9 + 0.4) + 0.01 * Math.sin(a * 19 + 2.1);
        x *= wob; y = cy + (y - cy) * wob;
        // dole sa areál zužuje ku vstupu (lievik), hore pri stageoch ostáva široký
        const k = Math.min(1, Math.max(0, (175 - y) / 215));
        x *= 1 - 0.3 * k * k * (3 - 2 * k);
        if (y < 0) y -= 30 * Math.exp(-((x / 52) ** 2)); // jazyk ku vstupu
        pts.push([X(x), Y(y)]);
      }
      // uzavretá Catmull-Rom -> kubické Béziery
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 0; i < N; i++) {
        const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
        d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${p2[1]}`;
      }
      return d + 'Z';
    })();
    // vrstevnice na papieri
    let contours = '';
    for (let k = 0; k < 11; k++) {
      const base = -640 + k * 82, ph = k * 1.7;
      let d = '';
      for (let x = -900; x <= 900; x += 18) d += `${d ? 'L' : 'M'}${x} ${f(base + 16 * Math.sin(x / 130 + ph) + 9 * Math.sin(x / 47 + ph * 2.3))}`;
      contours += d;
    }

    // ušliapaná zem: aréna pred hlavným stageom, ulička od vstupu, plochy pred stageami
    let ground = `M${P(-196, fy)}A196 172 0 0 0 ${P(196, fy)}Z` + ell(0, fy - 90, 170, 80);
    for (const s of M.side_stages ?? []) ground += ell(s.p[0] + Math.sin(s.rot) * 31, s.p[1] - Math.cos(s.rot) * 31, 36, 30);
    for (const [sx, sy] of M.small_stages ?? []) ground += ell(sx, sy - 14, 22, 17);
    let lane = '';
    for (let y = M.lane.y1; y >= M.lane.y0 - 40; y -= 5) lane += `${lane ? 'L' : 'M'}${P(M.lane.wave * Math.sin(y / 40), y)}`;
    const paths = join(L.paths, (p) => 'M' + p.pts.map((q) => P(q[0], q[1])).join('L'));
    let crowd = '';
    for (const z of L.people_zones ?? []) crowd += ell(z.p[0], z.p[1], z.rx, z.ry);
    // zeleň a drobné stavby
    const trees = join(L.trees, (tr) => dot(tr.p[0], tr.p[1], Math.max(2.4, tr.r * 0.6)));
    const treesSh = join(L.trees, (tr) => dot(tr.p[0] + 1.6, tr.p[1] - 2.2, Math.max(2.4, tr.r * 0.6)));
    const tents = join(L.tents?.filter((x) => !x.lit), (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const tentsLit = join(L.tents?.filter((x) => x.lit), (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const trucks = join(L.food_trucks, (x) => rect(x.p[0], x.p[1], 7, 3, x.a));
    const pagodas = join(L.pagodas, (x) => rect(x.p[0], x.p[1], x.s, x.s, x.a));
    const bars = join(L.bars, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const umbrellas = join(L.umbrellas, (x) => dot(x.p[0], x.p[1], 2.2));
    const objSh = join(L.food_trucks, (x) => sh(x.p[0], x.p[1], 7, 3, x.a)) + join(L.pagodas, (x) => sh(x.p[0], x.p[1], x.s, x.s, x.a))
      + join(L.bars, (x) => sh(x.p[0], x.p[1], x.w, x.d, x.a)) + join(L.marquees, (x) => sh(x.p[0], x.p[1], x.w, x.d, x.a))
      + join(L.containers, (x) => sh(x.p[0], x.p[1], x.w, x.d, x.a)) + join(L.trucks, (x) => sh(x.p[0], x.p[1], 16, 3.2, x.a));
    const festoons = join(L.festoons, (x) => `M${P(x.a[0], x.a[1])}L${P(x.b[0], x.b[1])}`);
    const marquees = join(L.marquees, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a));
    const back = join(L.containers, (x) => rect(x.p[0], x.p[1], x.w, x.d, x.a)) + join(L.trucks, (x) => rect(x.p[0], x.p[1], 16, 3.2, x.a));
    const towers = join(L.light_towers, (x) => dot(x.p[0], x.p[1], 1.8)) + join(L.delay_towers, (x) => dot(x.p[0], x.p[1], 1.8));
    const art = join(L.art, (x) => dot(x.p[0], x.p[1], 2.4));

    // --- 3D stage: tieň, predná stena (k divákovi = nadol), vrch, LED stojaca na zadnej hrane (side 1 = sever, -1 = juh)
    const stage3 = (x, y, w, d, h, side, col, sw, sh2, cls = '') => {
      const x0 = f(X(x) - w / 2), yt = f(Y(y) - d / 2), yb = f(Y(y) + d / 2);
      const scrY = side > 0 ? f(yt - sh2) : f(yb - sh2);
      const scr = col ? `<path class="fm3-scr" style="--c:${col}" d="M${f(X(x) - sw / 2)} ${scrY}h${f(sw)}v${f(sh2)}h${f(-sw)}Z"/>` : '';
      return `<g class="fm3 ${cls}">
        <path class="fm3-sh" d="M${f(+x0 + 2)} ${f(+yt + 3)}h${f(w)}v${f(d + h)}h${f(-w)}Z"/>
        ${side > 0 ? scr : ''}
        <path class="fm3-front" d="M${x0} ${yb}h${f(w)}v${f(h)}h${f(-w)}Z"/>
        <path class="fm3-top" d="M${x0} ${yt}h${f(w)}v${f(d)}h${f(-w)}Z"/>
        ${side < 0 ? scr : ''}</g>`;
    };
    // hlavný stage: deck, LED stena v orange, dva svietiace hroty, mólo a B-stage, svetielka na hrane
    const K = CONFIG.mainStageScale, RW = CONFIG.runway;
    const dw = 108 * K, dd = 24 * K, dyc = fy + 19;
    const ledY = Y(dyc) - dd / 2;
    let mainLights = '', vDeck = '';
    const tf = CONFIG.mainStage === 'twoface';
    if (!tf) for (let x = -dw / 2 + 4; x <= dw / 2 - 4; x += 5.2) mainLights += dot(x, fy - 0.5, 0.9);
    const spike = (x, s) => `<path class="fm3-spk" d="M${f(x - 11 * s)} ${f(ledY + 2)}L${f(x)} ${f(ledY - 48)}L${f(x + 11 * s)} ${f(ledY + 2)}Z"/><path class="fm3-spk2" d="M${f(x)} ${f(ledY - 48)}L${f(x + 11 * s)} ${f(ledY + 2)}L${f(x)} ${f(ledY + 2)}Z"/>`;
    const segs = [-62, -38, -14, 14, 38, 62];
    // Two-Face: disk na polovicu (čistá / spálená), stĺpy vľavo, črepy vpravo
    const arm = [0, 1, 2, 3, 4].map((i) => [36 + i * 11.5, 40 - i * 6.5]);
    const twoFace = `
      <path d="M0 ${f(ledY - 60)}a31 31 0 0 0 0 62Z" fill="#2f62b8" stroke="#dfe8ff" stroke-width="2"/>
      <path d="M0 ${f(ledY - 60)}a31 31 0 0 1 0 62Z" fill="#a32a17" stroke="#ff8a4a" stroke-width="2" stroke-dasharray="14 3"/>
      <path d="${arm.map(([x, h]) => `M${f(-x - 3)} ${f(ledY + 4)}v${-h}h6v${h}Z`).join('')}" fill="#e6e3da"/>
      <path d="${arm.map(([x, h]) => `M${f(x - 3.5)} ${f(ledY + 4)}L${f(x + 1.5)} ${f(ledY + 2 - h)}L${f(x + 4)} ${f(ledY + 4)}Z`).join('')}" fill="#d8391c"/>`;
    if (tf) { // DJ stage v tvare V, bez móla
      const [kx, , kz] = CONFIG.twoFace.riser, my = CONFIG.twoFace.mapY;
      const half = [[0, -1.6], [9.5, -1.6], [21, 11.5], [17.8, 15.2], [4.5, 5], [0, 5]].map(([x, z]) => [x * kx, my - z * kz]);
      const path = (s, dy) => 'M' + half.map(([x, y]) => `${f(s * x)} ${f(+Y(y) + dy)}`).join('L') + 'Z';
      vDeck = `<path class="fm3-front" d="${path(-1, 7)}${path(1, 7)}"/><path class="fm3-top" d="${path(-1, 0)}"/><path class="fm3-top" d="${path(1, 0)}" style="fill:#7a2418"/>`;
      for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.09) mainLights += dot(s * (4.5 + 13.3 * t) * kx, my - (5 + 10.2 * t) * kz, 0.9);
    }
    const mainStage = `<g class="fm3 fm3-main">
      <ellipse class="fm3-glow" cx="0" cy="${f(ledY - 4)}" rx="120" ry="42"/>
      <path class="fm3-sh" d="M${f(-dw / 2 + 3)} ${f(Y(dyc) - dd / 2 + 4)}h${f(dw)}v${f(dd + 8)}h${f(-dw)}Z"/>
      ${tf ? twoFace : `<path class="fm3-truss" d="M${f(-70)} ${f(ledY - 31)}H70M-66 ${f(ledY - 31)}V${f(ledY)}M66 ${f(ledY - 31)}V${f(ledY)}"/>
      <path class="fm3-scr main" d="M-62 ${f(ledY - 26)}h124v26h-124Z"/>
      <path class="fm3-seg" d="${segs.slice(1, -1).map((x) => `M${x} ${f(ledY - 26)}V${f(ledY)}`).join('')}"/>
      ${spike(-90, -1)}${spike(90, 1)}`}
      ${tf ? vDeck : `<path class="fm3-front" d="M${f(-dw / 2)} ${f(Y(dyc) + dd / 2)}h${f(dw)}v7h${f(-dw)}Z"/>
      <path class="fm3-top" d="M${f(-dw / 2)} ${f(Y(dyc) - dd / 2)}h${f(dw)}v${f(dd)}h${f(-dw)}Z"/>
      <path class="fm3-front" d="M${f(-RW.halfWidth)} ${Y(RW.bstageY)}h${f(RW.halfWidth * 2)}v5h${f(-RW.halfWidth * 2)}Z"/>
      <path class="fm3-top" d="${rect(0, (fy + RW.bstageY) / 2, RW.halfWidth * 2, fy - RW.bstageY)}"/>
      <ellipse class="fm3-front" cx="0" cy="${f(+Y(RW.bstageY) + 4)}" rx="${RW.bstageR + 2}" ry="${RW.bstageR + 1}"/>
      <ellipse class="fm3-top" cx="0" cy="${Y(RW.bstageY)}" rx="${RW.bstageR + 2}" ry="${RW.bstageR + 1}"/>`}
      <path class="fm3-lights" d="${mainLights}"/>
    </g>`;
    // stage prác: farba LED podľa autora
    const GC = { mato: '#ff8a3c', adam: '#6eaaff', joint: '#ff5a96' };
    let sideStages = '';
    for (const s of M.side_stages ?? []) {
      const side = s.rot > 1.5 ? -1 : 1, g = CONTENT.works[s.work]?.owner ?? 'joint';
      sideStages += stage3(s.p[0], s.p[1] + side * 4, 40, 16, 5, side, GC[g], 34, 13);
    }
    const smallStages = join(M.small_stages, ([sx, sy]) => stage3(sx, sy, 16, 9, 3, 1, '#f2efe8', 12, 6, 'small'));
    // MMB: budova so sedlovou strechou, veža, premietaná fasáda (predná stena)
    const [mx, my] = CONFIG.mmb.p;
    const bx = X(mx), by = Y(my + 22);
    const mmb = `<g class="fm3 fm3-mmb">
      <path class="fm3-sh" d="M${f(bx - 13)} ${f(by - 10)}h30v38h-30Z"/>
      <path class="fm3-proj" d="M${f(bx - 15)} ${f(by + 13)}h30v12h-30Z"/>
      <path class="fm3-roof1" d="M${f(bx - 15)} ${f(by - 13)}h30v13h-30Z"/>
      <path class="fm3-roof2" d="M${f(bx - 15)} ${by}h30v13h-30Z"/>
      <path class="fm3-front" d="M${f(bx - 4.5)} ${f(Y(my + 37) + 4.5)}h9v10h-9Z"/>
      <path class="fm3-top" d="M${f(bx - 4.5)} ${f(Y(my + 37) - 4.5)}h9v9h-9Z"/>
      <path class="fm3-spire" d="M${f(bx - 4.5)} ${f(Y(my + 37) - 4.5)}L${bx} ${f(Y(my + 37) - 18)}L${f(bx + 4.5)} ${f(Y(my + 37) - 4.5)}Z"/>
    </g>`;
    // nádvorie UNITY: múry paláca (predná strana otvorená k hlavnému stageu), fontána v strede
    const [ux, uy] = CONFIG.unity.p;
    const unity = `<g class="fm3 fm3-unity">
      <path class="fm3-wall" d="M${P(ux - 11, uy + 8)}L${P(ux - 11, uy - 8.4)}L${P(ux + 10, uy - 8.4)}L${P(ux + 10, uy + 8)}"/>
      <circle class="fm3-fount" cx="${X(ux)}" cy="${Y(uy)}" r="3.4"/><circle class="fm3-fount2" cx="${X(ux)}" cy="${Y(uy)}" r="1.4"/></g>`;
    // atrakcie: ruské koleso nastojato, kolotoče a cirkus zhora (pruhované kruhy)
    const wheel = join(L.ferris_wheels, (w) => {
      const r = w.diam / 2 * 0.62, cx = X(w.p[0]), cy = f(+Y(w.p[1]) - r - 3);
      let sp = '', gd = '';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; sp += `M${cx} ${cy}L${f(cx + Math.cos(a) * r)} ${f(+cy + Math.sin(a) * r)}`; gd += dot((cx + Math.cos(a) * r), -(+cy + Math.sin(a) * r), 1.5); }
      return `<g class="fm3 fm3-wheel"><path class="fm3-legs" d="M${f(cx - r * 0.55)} ${f(+cy + r + 3)}L${cx} ${cy}L${f(cx + r * 0.55)} ${f(+cy + r + 3)}"/><circle class="fm3-rim" cx="${cx}" cy="${cy}" r="${f(r)}"/><path class="fm3-spokes" d="${sp}"/><path class="fm3-gond" d="${gd}"/></g>`;
    });
    const striped = (x, y, r, cls) => {
      let d1 = '', d2 = '';
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
        const seg = `M${X(x)} ${Y(y)}L${f(X(x) + Math.cos(a0) * r)} ${f(+Y(y) + Math.sin(a0) * r)}A${r} ${r} 0 0 1 ${f(X(x) + Math.cos(a1) * r)} ${f(+Y(y) + Math.sin(a1) * r)}Z`;
        if (i % 2) d1 += seg; else d2 += seg;
      }
      return `<g class="fm3 ${cls}"><circle class="fm3-sh" cx="${f(X(x) + 1.6)}" cy="${f(+Y(y) + 2.4)}" r="${r}"/><path class="s1" d="${d1}"/><path class="s2" d="${d2}"/><circle class="fm3-pole" cx="${X(x)}" cy="${Y(y)}" r="1.2"/></g>`;
    };
    const rides = join(L.carousels, (c) => striped(c.p[0], c.p[1], c.r, 'fm3-car')) + join(L.circus_tents, (c) => striped(c.p[0], c.p[1], c.r, 'fm3-circ'));

    // --- ikonky služieb (zhluky z layoutu)
    const cluster = (items, cell, min, max) => {
      const m = new Map();
      for (const it of items) {
        const k = `${Math.floor(it.p[0] / cell)},${Math.floor(it.p[1] / cell)}`, b = m.get(k) ?? { x: 0, y: 0, n: 0 };
        b.x += it.p[0]; b.y += it.p[1]; b.n++; m.set(k, b);
      }
      return [...m.values()].filter((b) => b.n >= min).sort((a, b) => b.n - a.n).slice(0, max).map((b) => [b.x / b.n, b.y / b.n]);
    };
    const merge = (pts, d) => { const out = []; for (const p of pts) if (!out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d)) out.push(p); return out; };
    const backs = [...(L.containers ?? []), ...(L.trucks ?? [])];
    const side2 = (s) => backs.filter((b) => Math.sign(b.p[0]) === s);
    const mean = (a) => [a.reduce((v, b) => v + b.p[0], 0) / a.length, a.reduce((v, b) => v + b.p[1], 0) / a.length];
    const inLand = ([x, y]) => Math.abs(x) < 335 && y > -20 && y < 440;
    const iconPts = [
      ...cluster([...(L.food_trucks ?? []), ...(L.pagodas ?? [])], 80, 5, 6).map((p) => ['food', p]),
      ...merge((L.bars ?? []).map((b) => b.p), 45).map((p) => ['bar', p]),
      ...cluster(L.tents ?? [], 120, 60, 6).filter(inLand).slice(0, 4).map((p) => ['camp', p]),
      ...[...(L.carousels ?? []), ...(L.circus_tents ?? [])].map((x) => ['ride', [x.p[0] + x.r + 9, x.p[1]]]),
      ...(L.ferris_wheels ?? []).map((w) => ['ride', [w.p[0] + w.diam * 0.4, w.p[1] - 4]]),
      ...[-1, 1].filter((s) => side2(s).length).map((s) => ['back', mean(side2(s)).map((v, i) => (i ? v + 16 : v))]),
      ...(M.foh ? [['foh', [M.foh[0] + 12, M.foh[1]]]] : []),
      ['gate', [0, -34]],
    ].filter(([, p]) => inLand(p) || p[1] < 0);

    svg.innerHTML = `
      <defs>
        <pattern id="fm-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".9" fill="#f2efe8" opacity=".2"/><circle cx="4.5" cy="4.5" r=".9" fill="#ffd0a0" opacity=".12"/></pattern>
        <pattern id="fm-grass" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M1 8l1-3M5 4l.8-2.6M7.5 8.5l.6-2" stroke="#2f4a37" stroke-width=".7" stroke-linecap="round" fill="none"/></pattern>
        <radialGradient id="fm-glow"><stop offset="0" stop-color="#ff8a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient>
        <radialGradient id="fm-vig" cx=".5" cy=".5" r=".78"><stop offset=".62" stop-color="#0a0b10" stop-opacity="0"/><stop offset="1" stop-color="#0a0b10" stop-opacity=".85"/></radialGradient>
        <linearGradient id="fm-led" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb070"/><stop offset=".5" stop-color="#ff8a3c"/><stop offset="1" stop-color="#c2461c"/></linearGradient>
        <linearGradient id="fm-proj" x1="0" x2="1"><stop offset="0" stop-color="#ff5a96"/><stop offset=".45" stop-color="#ffc850"/><stop offset="1" stop-color="#6eaaff"/></linearGradient>
        <filter id="fm-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
        <filter id="fm-shine" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <clipPath id="fm-clip"><path d="${land}"/></clipPath>
      </defs>
      <rect class="fm-bg" x="-1000" y="-900" width="2000" height="1300"/>
      <path class="fm-contour" d="${contours}"/>
      <g class="fm-island">
        <path class="fm-land-shadow" d="${land}" transform="translate(6 22)" filter="url(#fm-blur)"/>
        <path class="fm-land-side" d="${land}" transform="translate(0 11)"/>
        <path class="fm-land-side2" d="${land}" transform="translate(0 5.5)"/>
        <path class="fm-land" d="${land}"/>
        <path class="fm-land-grass" d="${land}"/>
      </g>
      <g class="fm-world" clip-path="url(#fm-clip)">
        <path class="fm-ground" d="${ground}"/>
        <path class="fm-lane" d="${lane}" stroke-width="${M.lane.width + 6}"/>
        <path class="fm-lane-mid" d="${lane}"/>
        <path class="fm-path" d="${paths}"/>
        <path class="fm-path-mid" d="${paths}"/>
        <path class="fm-crowd" d="${crowd}"/>
        <ellipse cx="0" cy="${Y(fy + 10)}" rx="160" ry="120" fill="url(#fm-glow)"/>
        <path class="fm-tree-sh" d="${treesSh}"/>
        <path class="fm-tree" d="${trees}"/>
        <path class="fm-obj-sh" d="${objSh}"/>
        <path class="fm-tent" d="${tents}"/>
        <path class="fm-tent lit" d="${tentsLit}"/>
        <path class="fm-pagoda" d="${pagodas}"/>
        <path class="fm-truck" d="${trucks}"/>
        <path class="fm-bar" d="${bars}"/>
        <path class="fm-umb" d="${umbrellas}"/>
        <path class="fm-festoon" d="${festoons}"/>
        <path class="fm-marquee" d="${marquees}"/>
        <path class="fm-back" d="${back}"/>
        <path class="fm-tower" d="${towers}"/>
        <path class="fm-art" d="${art}"/>
      </g>
      <path class="fm-land-rim" d="${land}"/>
      <g class="fm-objs">${rides}${smallStages}${sideStages}${unity}${mmb}${wheel}${mainStage}</g>
      <rect x="-1000" y="-900" width="2000" height="1300" fill="url(#fm-vig)" pointer-events="none"/>
      <g class="fm-here" style="display:none"><g><path d="M0 0 L-20 -44 A48 48 0 0 1 20 -44Z" class="fm-cone"/><circle r="7" class="fm-me"/><circle r="12" class="fm-me-ring"/></g></g>
      <g class="fm-icons"></g>
      <g class="fm-ribs"></g>
      <g class="fm-pins"></g>`;
    here = svg.querySelector('.fm-here');

    // ikonky
    const ig = svg.querySelector('.fm-icons');
    icons = iconPts.map(([k, p]) => {
      const g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', `fm-ic k-${k}`);
      g.innerHTML = `<title>${esc(t(FAC[k].lab))}</title><circle r="9.5"/><path transform="translate(-6.6 -6.6) scale(.55)" d="${FAC[k].d}"/>`;
      ig.appendChild(g);
      return { g, k, x: X(p[0]), y: Y(p[1]) };
    });
    // stuhy oblastí (tvar sa dopočíta podľa dĺžky textu v shapeRibbons)
    const byG = (g) => stops.filter((s) => s.g === g);
    const rib = (key, cls, p, h, rot) => ({ key, cls, x: X(p[0]), y: Y(p[1]), h, rot });
    const ribList = [rib('home', 'main', [0, fy + 66], 26, -2)];
    for (const [g, key, rot] of [['mato', 'toMato', 3], ['adam', 'toAdam', -3], ['joint', 'toJoint', 2]]) {
      const l = byG(g);
      if (!l.length) continue;
      const cx = l.reduce((a, s) => a + s.p[0], 0) / l.length;
      const yy = g === 'joint' ? Math.min(...l.map((s) => s.p[1])) - 34 : Math.max(...l.map((s) => s.p[1])) + 42;
      ribList.push(rib(key, `g-${g}`, [cx, yy], 18, rot));
    }
    ribList.push(rib('mapEntrance', 'gate', [0, -12], 16, -2));
    const rg = svg.querySelector('.fm-ribs');
    ribbons = ribList.map((r) => {
      const g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', `fm-rib ${r.cls}`);
      g.innerHTML = '<path class="fm-rib-back"/><path class="fm-rib-front"/><text class="fm-rib-t"></text>';
      rg.appendChild(g);
      return { ...r, g };
    });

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
  // stuha: predný pás s textom, za ním tmavší pás s vystrihnutými koncami (ako na plagátových mapách)
  function shapeRibbons() {
    for (const r of ribbons) {
      const tx = r.g.querySelector('text');
      tx.textContent = t(r.key);
      tx.setAttribute('font-size', f(r.h * 0.6));
      const len = tx.getComputedTextLength();
      if (!len) continue;
      const w = len + r.h * 1.1, h = r.h, hw = w / 2, hh = h / 2, tail = h * 0.75, n = h * 0.34, o = h * 0.3;
      r.g.querySelector('.fm-rib-front').setAttribute('d', `M${f(-hw)} ${f(-hh)}H${f(hw)}V${f(hh)}H${f(-hw)}Z`);
      r.g.querySelector('.fm-rib-back').setAttribute('d',
        `M${f(-hw - tail)} ${f(-hh + o)}H${f(-hw + 4)}V${f(hh + o)}H${f(-hw - tail)}L${f(-hw - tail + n)} ${f(o)}Z` +
        `M${f(hw + tail)} ${f(-hh + o)}H${f(hw - 4)}V${f(hh + o)}H${f(hw + tail)}L${f(hw + tail - n)} ${f(o)}Z`);
    }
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
    const ic = (k) => `<li><svg class="fm-ic k-${k}" viewBox="-11 -11 22 22" aria-hidden="true"><circle r="9.5"/><path transform="translate(-6.6 -6.6) scale(.55)" d="${FAC[k].d}"/></svg>${esc(t(FAC[k].lab))}</li>`;
    h += `<section class="fm-fac"><h3>${esc(t('mapFest'))}</h3><ul>${Object.keys(FAC).map(ic).join('')}</ul></section>`;
    leg.innerHTML = h;
    markCurrent();
  }
  function relabel() {
    for (const p of pins) p.g.querySelector('.fm-pin-t').textContent = title(p.s.id);
    for (const ic of icons) ic.g.querySelector('title').textContent = t(FAC[ic.k].lab);
    if (dlg.open) shapeRibbons();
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
    const sc = f(sp * 1000) / 1000;
    for (const p of pins) p.g.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${sc})`);
    for (const p of icons) p.g.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${sc})`);
    for (const r of ribbons) r.g.setAttribute('transform', `translate(${r.x} ${r.y}) scale(${sc}) rotate(${r.rot})`);
    svg.classList.toggle('zoomed', vs.z > 2.6);
    // úzky displej: stuhy skupín by sa bili so špendlíkmi – ukážu sa až po priblížení
    svg.classList.toggle('rib-few', box.w < 560 && vs.z < 2);
    view.classList.toggle('zin', vs.z > 1.2); // pri priblížení nadpis mapy ustúpi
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
    shapeRibbons();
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
