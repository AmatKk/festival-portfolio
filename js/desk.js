// SVETELNÝ PULT („Mini game“ na hlavnom stagei): konzola sa vysunie zospodu a divák ňou ovláda svetlá stageu.
// Rozloženie ako na veľkých svetelných pultoch: hore displeje (scény, skupiny, farby, pozície, efekty), dole fadre
// s bump tlačidlami, enkodéry a veľké klávesy. Vlastný dizajn v štýle stránky. Svetlá počíta js/world/lightshow.js.
import { Vector3 } from 'three';
import { CONFIG } from './config.js';
import { t, onLang, UI } from './i18n.js';
import { GROUPS, COLORS, POSITIONS, MOVES, PULSES, LOOKS, BPM } from './world/lightshow.js';

Object.assign(UI, {
  dkOpen: { en: 'Mini game', sk: 'Minihra' },
  dkTitle: { en: 'Light desk', sk: 'Svetelný pult' },
  dkClose: { en: 'Leave mini game', sk: 'Ukončiť minihru' },
  dkHint: { en: 'You run the lights now. Press GO+ for the next scene.', sk: 'Svetlá sú tvoje. Stlač GO+ a prepni scénu.' },
  dkKeys: { en: 'Space: GO+ · 1–5: flash · B: blackout · F: blinder', sk: 'Medzerník: GO+ · 1–5: flash · B: tma · F: blinder' },
  dkLooks: { en: 'Scenes', sk: 'Scény' }, dkGroups: { en: 'Groups', sk: 'Skupiny' }, dkColor: { en: 'Color', sk: 'Farba' },
  dkPos: { en: 'Position', sk: 'Pozícia' }, dkFx: { en: 'Effects', sk: 'Efekty' }, dkEnc: { en: 'Encoders', sk: 'Enkodéry' },
  dkAll: { en: 'All', sk: 'Všetko' }, dkMaster: { en: 'Master', sk: 'Master' }, dkFlash: { en: 'Flash', sk: 'Flash' },
  dkBlack: { en: 'Blackout', sk: 'Tma' }, dkBlind: { en: 'Blinder', sk: 'Blinder' }, dkPyro: { en: 'Pyro', sk: 'Pyro' }, dkTap: { en: 'Tap', sk: 'Tap' },
  dkPan: { en: 'Pan', sk: 'Pan' }, dkTilt: { en: 'Tilt', sk: 'Tilt' }, dkSpeed: { en: 'Speed', sk: 'Rýchlosť' }, dkSize: { en: 'Size', sk: 'Veľkosť' },
  'g.beams': { en: 'Beams', sk: 'Beamy' }, 'g.sides': { en: 'Sides', sk: 'Boky' }, 'g.truss': { en: 'Truss', sk: 'Rampa' }, 'g.laser': { en: 'Lasers', sk: 'Lasery' }, 'g.wash': { en: 'Wash', sk: 'Wash' },
  'l.sunset': { en: 'Sunset', sk: 'Západ' }, 'l.blue': { en: 'Blue hour', sk: 'Modrá' }, 'l.build': { en: 'Build-up', sk: 'Gradácia' }, 'l.drop': { en: 'Drop', sk: 'Drop' }, 'l.rainbow': { en: 'Rainbow', sk: 'Dúha' }, 'l.finale': { en: 'Finale', sk: 'Finále' },
  'c.white': { en: 'White', sk: 'Biela' }, 'c.warm': { en: 'Warm white', sk: 'Teplá biela' }, 'c.amber': { en: 'Amber', sk: 'Jantárová' }, 'c.orange': { en: 'Orange', sk: 'Oranžová' }, 'c.red': { en: 'Red', sk: 'Červená' }, 'c.pink': { en: 'Pink', sk: 'Ružová' },
  'c.magenta': { en: 'Magenta', sk: 'Purpurová' }, 'c.violet': { en: 'Violet', sk: 'Fialová' }, 'c.blue': { en: 'Blue', sk: 'Modrá' }, 'c.cyan': { en: 'Cyan', sk: 'Tyrkysová' }, 'c.green': { en: 'Green', sk: 'Zelená' }, 'c.rainbow': { en: 'Rainbow', sk: 'Dúha' },
  'p.up': { en: 'Straight', sk: 'Rovno' }, 'p.fan': { en: 'Fan', sk: 'Vejár' }, 'p.cross': { en: 'Cross', sk: 'Kríž' }, 'p.zig': { en: 'Zigzag', sk: 'Cikcak' }, 'p.left': { en: 'Left', sk: 'Vľavo' }, 'p.right': { en: 'Right', sk: 'Vpravo' }, 'p.wings': { en: 'Wings', sk: 'Krídla' }, 'p.crowd': { en: 'Crowd', sk: 'Na dav' },
  'm.still': { en: 'Still', sk: 'Stoja' }, 'm.wave': { en: 'Wave', sk: 'Vlna' }, 'm.circle': { en: 'Circle', sk: 'Kruh' }, 'm.sweep': { en: 'Sweep', sk: 'Švihy' },
  'd.steady': { en: 'Steady', sk: 'Svieti' }, 'd.chase': { en: 'Chase', sk: 'Chase' }, 'd.pulse': { en: 'Pulse', sk: 'Pulz' }, 'd.sparkle': { en: 'Sparkle', sk: 'Iskry' },
});

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RAINBOW = 'conic-gradient(from 90deg, #ff1a1a, #ff9a1f, #1fff5a, #19c8ff, #1f4dff, #ff1fd0, #ff1a1a)';
const css = Object.fromEntries(COLORS.map(([n, h]) => [n, h ?? RAINBOW]));
const flat = Object.fromEntries(COLORS.map(([n, h]) => [n, h ?? '#ffd24a']));

// ikona pozície = skutočné smery lúčov z lightshow.js
function posIcon(name) {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const u = i / 2.5 - 1, [lean, tilt] = POSITIONS[name](u, i), x = 20 + u * 11, len = 15 * Math.cos(tilt) + 3;
    d += `M${x.toFixed(1)} 21l${(Math.sin(lean) * len).toFixed(1)} ${(-Math.cos(lean) * len).toFixed(1)}`;
  }
  return `<svg viewBox="0 0 40 24" aria-hidden="true"><path d="${d}"/></svg>`;
}
const wave = (f) => 'M' + Array.from({ length: 25 }, (_, i) => `${4 + i * 32 / 24} ${(12 - f(i / 24) * 8).toFixed(1)}`).join('L');
const FXI = {
  still: 'M4 12H36', wave: wave((x) => Math.sin(x * 12.56)), circle: 'M20 4a8 8 0 1 1-.1 0', sweep: 'M7 19 20 5l13 14M20 5v14',
  steady: 'M4 6H36V18H4z', chase: 'M5 18v-4M12 18V8M19 18V5M26 18V8M33 18v-4', pulse: wave((x) => Math.pow(Math.sin(x * 9.42), 2) * 1.8 - 0.9), sparkle: 'M10 5v6M7 8h6M24 9v8M20 13h8M34 4v4M32 6h4',
};
const fxIcon = (n) => `<svg viewBox="0 0 40 24" aria-hidden="true"><path d="${FXI[n]}"/></svg>`;

export function createDesk(show, { pyro }) {
  const S = show.state;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dk-open'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'desk');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16M12 4v16M18 4v16"/><path class="cap" d="M3.5 15h5M9.5 8h5M15.5 12h5"/></svg><span></span>';
  const el = document.createElement('section');
  el.id = 'desk'; el.className = 'desk'; el.tabIndex = -1; el.inert = true; el.dataset.tab = 'looks';
  document.body.append(btn, el);

  let open = false, sel = 'all', started = false;
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];
  const targets = () => (sel === 'all' ? GROUPS : [sel]);
  const lead = () => S[sel === 'all' ? 'beams' : sel];

  // --- ovládacie prvky s hodnotou: fader (zvislý) a enkodér (otočný)
  const bpmN = () => (S.bpm - BPM[0]) / (BPM[1] - BPM[0]);
  const VAL = {
    pan: { min: -1, get: () => lead().pan, set: (v) => targets().forEach((n) => { S[n].pan = v; }), txt: (v) => `${Math.round(v * 100)}` },
    tilt: { min: -1, get: () => lead().tilt, set: (v) => targets().forEach((n) => { S[n].tilt = v; }), txt: (v) => `${Math.round(v * 100)}` },
    speed: { min: 0, get: bpmN, set: (v) => { S.bpm = BPM[0] + v * (BPM[1] - BPM[0]); }, txt: () => `${Math.round(S.bpm)} BPM` },
    size: { min: 0, get: () => S.size, set: (v) => { S.size = v; }, txt: (v) => `${Math.round(v * 100)}%` },
    master: { min: 0, get: () => S.master, set: (v) => { S.master = v; }, txt: (v) => `${Math.round(v * 100)}%` },
  };
  for (const n of GROUPS) VAL[n] = { min: 0, get: () => S[n].dim, set: (v) => { S[n].dim = v; }, txt: (v) => `${Math.round(v * 100)}%` };

  const slider = (key, cls, lab, orient, inner) => `<div class="${cls}" role="slider" tabindex="0" data-val="${key}" aria-label="${lab}" aria-orientation="${orient}" aria-valuemin="${VAL[key].min * 100}" aria-valuemax="100">${inner}</div>`;
  const tile = (act, v, lab, inner = '', extra = '') => `<button type="button" class="dk-tile" data-act="${act}" data-v="${v}" ${extra}>${inner}<span>${lab}</span></button>`;
  const fader = (key, lab, foot) => `<div class="dk-strip" data-strip="${key}"><b>${lab}</b><div class="dk-well"><i class="dk-lvl"></i>${slider(key, 'dk-fader', lab, 'vertical', '<i class="dk-cap"></i>')}</div>${foot}</div>`;
  const knob = (key, lab) => `<div class="dk-enc"><b>${lab}</b>${slider(key, 'dk-knob', lab, 'horizontal', '<i></i>')}<output data-out="${key}"></output></div>`;
  const TABS = [['looks', 'dkLooks'], ['groups', 'dkGroups'], ['color', 'dkColor'], ['pos', 'dkPos'], ['fx', 'dkFx'], ['enc', 'dkEnc']];

  function render() {
    btn.querySelector('span').textContent = t(open ? 'dkClose' : 'dkOpen');
    el.setAttribute('aria-label', t('dkTitle'));
    el.innerHTML = `
      <header class="dk-head"><b>${t('dkTitle')}</b><p class="dk-hint">${t('dkHint')}</p><p class="dk-short">${t('dkKeys')}</p>
        </header>
      <div class="dk-tabs">${TABS.map(([id, k]) => `<button type="button" data-act="tab" data-v="${id}">${t(k)}</button>`).join('')}</div>
      <div class="dk-screens">
        <div class="dk-scr" data-pane="looks"><h3>${t('dkLooks')}</h3><div class="dk-grid c2">${LOOKS.map((l, i) => tile('look', i, t(`l.${l.id}`), `<i class="dk-strip3">${GROUPS.map((n) => `<i style="background:${l[n].dim ? css[l[n].col] : '#1b1c22'}"></i>`).join('')}</i>`)).join('')}</div></div>
        <div class="dk-scr" data-pane="groups"><h3>${t('dkGroups')}</h3><div class="dk-grid c2">${tile('sel', 'all', t('dkAll'))}${GROUPS.map((n) => tile('sel', n, t(`g.${n}`), '<i class="dk-dot"></i>')).join('')}</div></div>
        <div class="dk-scr" data-pane="color"><h3>${t('dkColor')} <em></em></h3><div class="dk-grid c4">${COLORS.map(([n]) => `<button type="button" class="dk-tile dk-sw" data-act="col" data-v="${n}" aria-label="${t(`c.${n}`)}" title="${t(`c.${n}`)}"><i style="background:${css[n]}"></i></button>`).join('')}</div></div>
        <div class="dk-scr" data-pane="pos"><h3>${t('dkPos')} <em></em></h3><div class="dk-grid c4 r2">${Object.keys(POSITIONS).map((n) => tile('pos', n, t(`p.${n}`), posIcon(n))).join('')}</div></div>
        <div class="dk-scr" data-pane="fx"><h3>${t('dkFx')} <em></em></h3><div class="dk-grid c4 r2">${MOVES.map((n) => tile('move', n, t(`m.${n}`), fxIcon(n))).join('')}${PULSES.map((n) => tile('pulse', n, t(`d.${n}`), fxIcon(n))).join('')}</div></div>
      </div>
      <div class="dk-deck">
        <div class="dk-faders">${GROUPS.map((n, i) => fader(n, t(`g.${n}`), `<button type="button" class="dk-key dk-bump" data-hold="${n}" aria-label="${t('dkFlash')} ${t(`g.${n}`)}">${i + 1}</button>`)).join('')}
          ${fader('master', t('dkMaster'), `<button type="button" class="dk-key dk-bump" data-act="full" aria-label="${t('dkMaster')} 100%">Full</button>`)}</div>
        <div class="dk-encs" data-pane="enc">${knob('pan', t('dkPan'))}${knob('tilt', t('dkTilt'))}${knob('speed', t('dkSpeed'))}${knob('size', t('dkSize'))}</div>
        <div class="dk-keys">
          <button type="button" class="dk-key dk-go" data-act="go"><b>GO+</b><small></small></button>
          <button type="button" class="dk-key" data-act="black">${t('dkBlack')}</button>
          <button type="button" class="dk-key" data-hold="blind">${t('dkBlind')}</button>
          <button type="button" class="dk-key" data-act="pyro">${t('dkPyro')}</button>
          <button type="button" class="dk-key" data-act="tap">${t('dkTap')}</button>
        </div>
      </div>`;
    sync();
  }

  // --- stav -> pult (fadre sa pri zmene scény samy posunú, ako motorizované)
  function sync() {
    const L = lead(), all = sel === 'all';
    const on = (act, v) => $$(`[data-act="${act}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
    // pri „Všetko“ svieti voľba len vtedy, keď ju majú všetky skupiny rovnakú
    const same = (k) => (!all || GROUPS.every((n) => S[n][k] === L[k]) ? L[k] : null);
    on('look', S.look); on('sel', sel); on('col', same('col')); on('pos', same('pos')); on('move', same('move')); on('pulse', same('pulse'));
    for (const e of $$('.dk-scr em')) e.textContent = t(all ? 'dkAll' : `g.${sel}`);
    for (const s of $$('[data-val]')) {
      const V = VAL[s.dataset.val], v = V.get(), n = (v - V.min) / (1 - V.min);
      s.style.setProperty('--v', n.toFixed(4)); s.setAttribute('aria-valuenow', Math.round(v * 100)); s.setAttribute('aria-valuetext', V.txt(v));
      const o = $(`[data-out="${s.dataset.val}"]`); if (o) o.textContent = V.txt(v);
    }
    for (const n of GROUPS) {
      const c = flat[S[n].col];
      $(`[data-strip="${n}"]`).style.setProperty('--c', c);
      $(`[data-act="sel"][data-v="${n}"]`).style.setProperty('--c', css[S[n].col]);
    }
    $('[data-act="black"]').setAttribute('aria-pressed', String(S.blackout));
    $('.dk-go small').textContent = t(`l.${LOOKS[(S.look + 1) % LOOKS.length].id}`);
    el.classList.toggle('fresh', !started);
    for (const b of $$('.dk-tabs button')) b.setAttribute('aria-pressed', String(b.dataset.v === el.dataset.tab));
  }

  // --- akcie
  let taps = [];
  const ACT = {
    tab: (v) => { el.dataset.tab = v; },
    look: (v) => { started = true; S.blackout = false; show.applyLook(+v); },
    go: () => ACT.look(S.look + 1),
    sel: (v) => { sel = v; },
    col: (v) => targets().forEach((n) => { S[n].col = v; }),
    pos: (v) => targets().forEach((n) => { S[n].pos = v; S[n].pan = S[n].tilt = 0; }),
    move: (v) => targets().forEach((n) => { S[n].move = v; }),
    pulse: (v) => targets().forEach((n) => { S[n].pulse = v; }),
    full: () => { S.master = 1; S.blackout = false; },
    black: () => { S.blackout = !S.blackout; },
    pyro: () => pyro(),
    tap: () => {
      const now = performance.now();
      if (now - (taps.at(-1) ?? 0) > 2200) taps = [];
      taps = [...taps, now].slice(-5);
      if (taps.length > 1) S.bpm = clamp(60000 * (taps.length - 1) / (now - taps[0]), ...BPM);
    },
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    ACT[b.dataset.act](b.dataset.v); if (open) sync();
  });
  // myš neberie fokus -> medzerník ostáva GO+
  el.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });

  // bump tlačidlá: svietia, kým ich držíš
  const holds = new Map(); // pointerId / kláves -> čo drží
  const setHold = (id, what) => {
    if (what) holds.set(id, what); else holds.delete(id);
    const now = new Set(holds.values());
    for (const n of GROUPS) S.bump[n] = now.has(n);
    S.blind = now.has('blind');
    for (const b of $$('[data-hold]')) b.classList.toggle('down', now.has(b.dataset.hold));
  };
  let grab = null; // ťahaný fader / enkodér
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const h = e.target.closest('[data-hold]');
    if (h) { setHold(e.pointerId, h.dataset.hold); return; }
    const s = e.target.closest('[data-val]'); if (!s) return;
    const V = VAL[s.dataset.val];
    grab = { id: e.pointerId, s, V, x: e.clientX, y: e.clientY, v: V.get(), knob: s.classList.contains('dk-knob') };
    s.setPointerCapture(e.pointerId); s.classList.add('drag');
    if (!grab.knob && !e.target.closest('.dk-cap')) moveTo(e, true);
  });
  function moveTo(e, jump = false) {
    const G = grab, r = G.s.getBoundingClientRect(), range = 1 - G.V.min;
    if (jump) { G.v = clamp(1 - (e.clientY - r.top) / r.height); G.y = e.clientY; }
    const d = G.knob ? ((e.clientX - G.x) + (G.y - e.clientY)) / 170 * range : (G.y - e.clientY) / r.height;
    G.V.set(clamp(G.v + d, G.V.min, 1)); sync();
  }
  el.addEventListener('pointermove', (e) => { if (grab && e.pointerId === grab.id) moveTo(e); });
  const drop = (e) => { if (holds.has(e.pointerId)) setHold(e.pointerId); if (grab && e.pointerId === grab.id) { grab.s.classList.remove('drag'); grab = null; } };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  addEventListener('blur', () => { holds.clear(); setHold(0); });
  el.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold], [data-val]')) e.preventDefault(); });
  el.addEventListener('wheel', (e) => {
    const s = e.target.closest('[data-val]'); if (!s) return;
    e.preventDefault(); const V = VAL[s.dataset.val]; V.set(clamp(V.get() - Math.sign(e.deltaY) * 0.05, V.min, 1)); sync();
  }, { passive: false });

  // --- klávesnica (na document: skôr než skratky kamery na window; kým je pult otvorený, patria klávesy jemu)
  const keyHold = (e) => (/^[1-5]$/.test(e.key) ? GROUPS[e.key - 1] : e.key.toLowerCase() === 'f' ? 'blind' : null);
  document.addEventListener('keydown', (e) => {
    if (!open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') return;
    e.stopPropagation();
    if (e.key === 'Escape') { toggle(false); return; }
    const s = e.target.closest?.('#desk [data-val]');
    if (s) {
      const V = VAL[s.dataset.val], v = V.get();
      const to = { ArrowUp: v + 0.05, ArrowRight: v + 0.05, ArrowDown: v - 0.05, ArrowLeft: v - 0.05, PageUp: v + 0.2, PageDown: v - 0.2, Home: V.min, End: 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); V.set(clamp(to, V.min, 1)); sync(); return; }
    }
    const b = e.target.closest?.('button');
    if (b && (e.key === ' ' || e.key === 'Enter')) {
      if (b.dataset.hold && !e.repeat) { e.preventDefault(); setHold('key' + e.key, b.dataset.hold); }
      return; // ostatné tlačidlá spustí prehliadač sám
    }
    if (e.repeat) return;
    const h = keyHold(e);
    if (h) setHold('key' + e.key.toLowerCase(), h);
    else if (e.key === ' ') { e.preventDefault(); ACT.go(); sync(); } else if (e.key.toLowerCase() === 'b') { ACT.black(); sync(); }
  });
  document.addEventListener('keyup', (e) => { const id = 'key' + (e.key.length === 1 ? e.key.toLowerCase() : e.key); if (holds.has(id)) setHold(id); });

  // --- otvorenie / zatvorenie
  // telefón: tlačidlo „Leave mini game“ sedí v hlavičke pultu
  const place = () => document.body.style.setProperty('--dkh', el.offsetHeight + 'px');
  addEventListener('resize', place);
  function toggle(on) {
    if (on === open) return;
    open = on;
    el.classList.toggle('on', on); el.inert = !on;
    btn.setAttribute('aria-expanded', String(on));
    btn.querySelector('span').textContent = t(on ? 'dkClose' : 'dkOpen');
    document.body.dataset.desk = on ? '1' : '';
    place();
    if (!on) { holds.clear(); setHold(0); grab = null; }
    show.setActive(on);
    if (on) { sync(); el.focus({ preventScroll: true }); } else if (document.body.dataset.at === 'home') btn.focus({ preventScroll: true });
  }
  btn.addEventListener('click', () => toggle(!open)); // počas hry to isté tlačidlo hru ukončí
  addEventListener('festival:depart', (e) => { if (e.detail.id !== 'home') toggle(false); });
  onLang(render);
  render();

  // hrana decku stageu má ostať tesne nad pultom: o koľko okna treba obraz zdvihnúť
  const edge = new Vector3(0, 2, -CONFIG.mainStageFrontY), q = new Vector3();
  function lift(camera) {
    camera.updateMatrixWorld();
    q.copy(edge).applyMatrix4(camera.matrixWorldInverse);
    if (q.z >= -1) return 0;
    const y = 0.5 - 0.5 * q.y / -q.z / Math.tan(camera.fov * Math.PI / 360); // 0 = vrch okna, 1 = spodok
    return clamp(y + 0.015 - (1 - el.offsetHeight / innerHeight), 0, 0.4);
  }
  let shifted = false;
  return {
    toggle,
    // každý snímok: stage sa posunie vyššie, aby ho pult nezakryl; ukazovatele ukazujú skutočný výstup svetiel
    frame(camera) {
      const k = show.k;
      if (k > 0) {
        const e = k * k * (3 - 2 * k), w = innerWidth, h = innerHeight;
        // Two-Face je vyšší než pôvodný stage: obraz sa popri zdvihnutí aj oddiali, aby disk ostal celý
        const z = CONFIG.mainStage === 'twoface' ? 1 + 0.15 * e : 1, T = 1 - el.offsetHeight / h - 0.015;
        camera.setViewOffset(w, h, -(z - 1) * w / 2, h * (lift(camera) * e - T * (z - 1)), w * z, h * z); shifted = true;
      } else if (shifted) { camera.clearViewOffset(); shifted = false; }
      if (!open) return;
      for (const n of GROUPS) $(`[data-strip="${n}"] .dk-lvl`).style.transform = `scaleY(${show.levels[n].v.toFixed(3)})`;
      $('[data-strip="master"] .dk-lvl').style.transform = `scaleY(${S.blackout ? 0 : S.master})`;
    },
  };
}
