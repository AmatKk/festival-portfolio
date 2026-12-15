// UI nad 3D scénou: horná lišta (Martinove práce | MAIN STAGE | Adamove práce, pod tým spoločné),
// šípky na presun, vľavo hore „Up“ (pohľad zhora), vpravo hore jazyk (lineart vlajky), stlmenie okolia pri práci.
// Lišta sa dá posúvať do strán kolieskom aj ťahaním; aktívna položka sa vždy dorolí do stredu.
// Zvýraznenie v lište sa pri zmene natiahne k ďalšej položke a cvakne na miesto.
import { CONTENT } from './content.js';
import { t, getLang, setLang, onLang, UI } from './i18n.js';
import { neighbors, GROUP_OF } from './rig.js';

UI.about = { en: 'About us', sk: 'O nás' };
UI.up = { en: 'Up', sk: 'Hore' };
UI.upTitle = { en: 'Top view of the festival', sk: 'Pohľad zhora na festival' };
UI.zoomHint = { en: 'Scroll to zoom in · move the mouse to look around', sk: 'Kolieskom priblížiš · myšou sa rozhliadneš' };
UI.aboutHint = { en: 'Hold the left mouse button and drag to move across the screens · scroll to zoom in', sk: 'Podrž ľavé tlačidlo myši a ťahaj – posúvaš sa po ledkách · kolieskom priblížiš' };
UI.aboutHintTouch = { en: 'Drag to move across the screens · pinch to zoom in', sk: 'Ťahaj prstom po ledkách · roztiahnutím prstov priblížiš' };
UI.zoomHintTouch = { en: 'Pinch to zoom in · drag to look around', sk: 'Roztiahni prsty na priblíženie · ťahaj na rozhliadnutie' };

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const titleOf = (id) => (id === 'home' ? t('home') : id === 'about' ? t('about') : t(CONTENT.works[id]?.title));

export function createUI(rig) {
  const nav = $('#nav');
  const sc = $('.nav-scroll', nav), rows = $('.nav-rows', nav);
  const ind = $('.nav-ind', nav);
  const up = $('.up-btn');
  const hint = $('.zoom-hint');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lists = { mato: $('[data-group="mato"]', nav), adam: $('[data-group="adam"]', nav), joint: $('[data-group="joint"]', nav) };
  const arrows = [...document.querySelectorAll('.arrow')];
  let current = null;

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

  // --- zvýraznenie aktuálnej zastávky
  let indRect = null;
  const rel = (el) => {
    const a = el.getBoundingClientRect(), n = rows.getBoundingClientRect(); // voči obsahu lišty -> nezávislé od scrollu
    return { x: a.left - n.left, y: a.top - n.top, w: a.width, h: a.height };
  };
  const place = (r) => { ind.style.transform = `translate(${r.x}px, ${r.y}px)`; ind.style.width = r.w + 'px'; ind.style.height = r.h + 'px'; };
  let snapTimer = 0;
  function highlight(id, animate = true) {
    if (!id) return;
    const key = id === 'about' ? 'home' : id;
    ind.classList.toggle('home', key === 'home');
    ind.classList.toggle('off', key === 'top');
    for (const b of nav.querySelectorAll('[data-id]')) {
      const on = b.dataset.id === key;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    }
    const el = nav.querySelector(`[data-id="${key}"]`);
    if (!el || nav.hidden) return;
    const r = rel(el);
    reveal(el, animate);
    clearTimeout(snapTimer);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || !indRect || reduce) { ind.classList.add('still'); place(r); ind.offsetWidth; ind.classList.remove('still'); indRect = r; return; }
    // 1) natiahne sa cez obe položky  2) cvakne na novú (s malým prekmitom)
    const x0 = Math.min(indRect.x, r.x), y0 = Math.min(indRect.y, r.y);
    const x1 = Math.max(indRect.x + indRect.w, r.x + r.w), y1 = Math.max(indRect.y + indRect.h, r.y + r.h);
    ind.dataset.phase = 'stretch';
    place({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    snapTimer = setTimeout(() => { ind.dataset.phase = 'snap'; place(r); }, 150);
    indRect = r;
  }

  // --- posúvanie lišty do strán: koliesko (zvislé aj vodorovné), ťahanie myšou, okraje sa stmievajú
  const fades = () => {
    const max = sc.scrollWidth - sc.clientWidth;
    sc.classList.toggle('fl', sc.scrollLeft > 2);
    sc.classList.toggle('fr', sc.scrollLeft < max - 2);
  };
  function reveal(el, smooth) {
    const a = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    const left = sc.scrollLeft + (a.left + a.width / 2) - (b.left + b.width / 2);
    sc.scrollTo({ left, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  }
  sc.addEventListener('scroll', fades, { passive: true });
  sc.addEventListener('wheel', (e) => {
    if (sc.scrollWidth <= sc.clientWidth) return;
    e.preventDefault();
    sc.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  }, { passive: false });
  let drag = null;
  sc.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: sc.scrollLeft, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; sc.classList.add('drag'); }
    if (drag.moved) sc.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved; drag = null; sc.classList.remove('drag');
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
    highlight(current);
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
