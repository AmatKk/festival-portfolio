// UI nad 3D scénou: horná lišta (Martinove práce | MAIN STAGE | Adamove práce, pod tým spoločné),
// šípky na presun, vľavo hore „Up“ (pohľad zhora), vpravo hore jazyk (lineart vlajky), stlmenie okolia pri práci.
// MAIN STAGE je v lište pevne v strede; práce sú v posuvných pruhoch, ktoré sa odrolujú k aktuálnej práci.
import { CONTENT } from './content.js';
import { t, getLang, setLang, onLang, UI } from './i18n.js';
import { neighbors, GROUP_OF } from './rig.js';

UI.about = { en: 'About us', sk: 'O nás' };
UI.up = { en: 'Drone view', sk: 'Pohľad z dronu' };
UI.upTitle = { en: 'Top view of the festival', sk: 'Pohľad zhora na festival' };
UI.zoomHint = { en: 'Scroll up to zoom in · scroll down to open the project · move the mouse to look around', sk: 'Scrolluj nahor – priblížiš · nadol – otvorí sa projekt · myšou sa rozhliadneš' };
UI.aboutHint = { en: 'Hold the left mouse button and drag to move across the screens · scroll to zoom in', sk: 'Podrž ľavé tlačidlo myši a ťahaj – posúvaš sa po ledkách · kolieskom priblížiš' };
UI.aboutHintTouch = { en: 'Drag to move across the screens · pinch to zoom in', sk: 'Ťahaj prstom po ledkách · roztiahnutím prstov priblížiš' };
UI.zoomHintTouch = { en: 'Pinch to zoom in · drag to look around', sk: 'Roztiahni prsty na priblíženie · ťahaj na rozhliadnutie' };

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const titleOf = (id) => (id === 'home' ? t('home') : id === 'about' ? t('about') : t(CONTENT.works[id]?.title));

export function createUI(rig) {
  const nav = $('#nav');
  const up = $('.up-btn');
  const hint = $('.zoom-hint');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lists = { mato: $('[data-group="mato"]', nav), adam: $('[data-group="adam"]', nav), joint: $('[data-group="joint"]', nav) };
  const arrows = [...document.querySelectorAll('.arrow')];
  let current = null;
  if (coarse) $('#intro .hint').dataset.i18n = 'orSwipe';

  // --- texty (pri zmene jazyka sa prekreslia)
  function renderTexts() {
    document.title = t('title');
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
    for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
    for (const [g, ol] of Object.entries(lists)) {
      const ids = g === 'mato' ? [...CONTENT.order.mato].reverse() : CONTENT.order[g]; // Martin: najbližšia práca pri Home
      ol.innerHTML = ids.map((id) => `<li><button type="button" data-id="${id}">${esc(titleOf(id))}</button></li>`).join('');
    }
    $('.nav-home span', nav).textContent = t('home');
    hint.textContent = current === 'about' ? t(coarse ? 'aboutHintTouch' : 'aboutHint') : t(coarse ? 'zoomHintTouch' : 'zoomHint');
    for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
    renderArrows(current);
    requestAnimationFrame(() => highlight(current, false));
  }

  // --- zvýraznenie aktuálnej zastávky + odrolovanie pruhov
  // MAIN STAGE stojí pevne v strede. Vedľa neho sú tri samostatné posuvné pruhy (Martin vľavo, Adam vpravo,
  // spoločné o riadok nižšie). Keď stojíš na práci ďalej od Main stage, jej pruh sa odroluje tak, aby bola hneď pri
  // Main stage – práce medzi nimi zajdú „pod“ Main stage. Spoločné sa centrujú pod Main stage.
  const vps = [...nav.querySelectorAll('.nav-vp')];
  const vpOf = (g) => nav.querySelector(`.nav-vp[data-vp="${g}"]`);
  const PAD = 6;
  function target(vp, el) {
    const g = vp.dataset.vp, max = vp.scrollWidth - vp.clientWidth;
    if (max <= 0) return 0;
    if (!el) return g === 'mato' ? max : g === 'adam' ? 0 : max / 2; // pokoj: najbližšie práce pri Main stage, spoločné v strede
    const x = el.offsetLeft, w = el.offsetWidth;
    const left = g === 'mato' ? x + w - vp.clientWidth + PAD : g === 'adam' ? x - PAD : x + w / 2 - vp.clientWidth / 2;
    return Math.max(0, Math.min(max, left));
  }
  function syncLists(id, animate) {
    const smooth = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const vp of vps) {
      const el = GROUP_OF[id] === vp.dataset.vp ? vp.querySelector(`[data-id="${id}"]`)?.parentElement : null;
      vp.scrollTo({ left: target(vp, el), behavior: smooth ? 'smooth' : 'auto' });
    }
  }
  function highlight(id, animate = true) {
    if (!id) return;
    const key = id === 'about' ? 'home' : id;
    for (const b of nav.querySelectorAll('[data-id]')) {
      const on = b.dataset.id === key;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    }
    if (!nav.hidden) syncLists(key, animate);
  }

  // --- pruhy sa dajú posúvať aj ručne: koliesko, ťahanie myšou; okraje sa stmievajú
  const fades = () => vps.forEach((vp) => {
    const max = vp.scrollWidth - vp.clientWidth;
    vp.classList.toggle('fl', vp.scrollLeft > 2);
    vp.classList.toggle('fr', vp.scrollLeft < max - 2);
  });
  let drag = null;
  for (const vp of vps) {
    vp.addEventListener('scroll', fades, { passive: true });
    vp.addEventListener('wheel', (e) => {
      if (vp.scrollWidth <= vp.clientWidth) return;
      e.preventDefault();
      vp.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    }, { passive: false });
    vp.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || vp.scrollWidth <= vp.clientWidth) return;
      drag = { vp, x: e.clientX, left: vp.scrollLeft, moved: false };
    });
  }
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; drag.vp.classList.add('drag'); }
    if (drag.moved) drag.vp.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved; drag.vp.classList.remove('drag'); drag = null;
    if (moved) addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true });
  });

  // --- šípky
  const ARROW_LAB = { mato: 'toMato', adam: 'toAdam', joint: 'toJoint' };
  function renderArrows(id) {
    const n = id ? neighbors(id) : {};
    for (const a of arrows) {
      const d = a.dataset.dir, to = n[d];
      a.hidden = !to;
      a.classList.toggle('edge', to === 'edge');
      if (!to) continue;
      let lab = '';
      if (to === 'edge') lab = '';
      else if (id === 'home' || id === 'about' || (GROUP_OF[to] !== GROUP_OF[id] && to !== 'home')) lab = t(ARROW_LAB[GROUP_OF[to]]);
      else lab = titleOf(to);
      $('.arrow-lab', a).textContent = lab;
      a.setAttribute('aria-label', lab || d);
    }
  }

  // --- udalosti z kamery
  let hintUsed = false, panUsed = false, hintTimer = 0;
  const hideHint = () => { clearTimeout(hintTimer); hint.classList.remove('on'); };
  window.addEventListener('festival:depart', (e) => {
    current = e.detail.id;
    nav.hidden = false;
    up.hidden = false;
    up.setAttribute('aria-pressed', String(current === 'top'));
    document.body.dataset.focus = CONTENT.works[current] ? '1' : '';
    requestAnimationFrame(() => { highlight(current); fades(); });
    renderArrows(current);
    hideHint();
    fades();
  });
  window.addEventListener('festival:arrive', (e) => {
    current = e.detail.id; renderArrows(current);
    // pri práci jemná rada, že sa dá priblížiť a rozhliadnuť (kým to človek raz neskúsi)
    const about = current === 'about';
    if (about ? !panUsed : CONTENT.works[current] && !hintUsed) {
      hint.textContent = about ? t(coarse ? 'aboutHintTouch' : 'aboutHint') : t(coarse ? 'zoomHintTouch' : 'zoomHint');
      hint.hidden = false;
      requestAnimationFrame(() => hint.classList.add('on'));
      hintTimer = setTimeout(hideHint, about ? 9000 : 6000);
    }
  });
  window.addEventListener('festival:zoom', () => { if (!hintUsed && current !== 'about') { hintUsed = true; hideHint(); } });
  window.addEventListener('festival:pan', () => { if (!panUsed) { panUsed = true; hideHint(); } });
  up.addEventListener('click', () => rig.goTop());
  window.addEventListener('festival:edge', () => {
    nav.classList.remove('bump'); nav.offsetWidth; nav.classList.add('bump');
  });

  // --- ovládanie
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (b) rig.go(b.dataset.id);
  });
  for (const a of arrows) a.addEventListener('click', () => rig.step(a.dataset.dir));

  // jazyk: rozmazaný prechod textov, potom prekreslenie (aj LED)
  for (const b of document.querySelectorAll('.lang button')) b.addEventListener('click', () => {
    if (b.dataset.lang === getLang()) return;
    document.body.classList.add('lang-swap');
    setTimeout(() => {
      setLang(b.dataset.lang);
      requestAnimationFrame(() => document.body.classList.remove('lang-swap'));
    }, 170);
  });
  onLang(renderTexts);

  rig.setTipText((id) => `<b>${esc(titleOf(id))}</b> · ${esc(t('open'))}`);
  addEventListener('resize', () => { highlight(current, false); fades(); });
  renderTexts();
  return { renderTexts };
}
