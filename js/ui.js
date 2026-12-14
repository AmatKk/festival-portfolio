// UI nad 3D scénou: horná lišta (Martinove práce | Hlavný stage | Adamove práce, pod tým spoločné),
// šípky na presun, prepínač jazyka (lineart vlajky), stlmenie okolia pri práci.
// Zvýraznenie v lište sa pri zmene natiahne k ďalšej položke a cvakne na miesto.
import { CONTENT } from './content.js';
import { t, getLang, setLang, onLang, UI } from './i18n.js';
import { neighbors, GROUP_OF } from './rig.js';

UI.about = { en: 'About us', sk: 'O nás' };

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const titleOf = (id) => (id === 'home' ? t('home') : id === 'about' ? t('about') : t(CONTENT.works[id]?.title));

export function createUI(rig) {
  const nav = $('#nav');
  const ind = $('.nav-ind', nav);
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
    $('.nav-home', nav).textContent = t('home');
    for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
    renderArrows(current);
    requestAnimationFrame(() => highlight(current, false));
  }

  // --- zvýraznenie aktuálnej zastávky
  let indRect = null;
  const rel = (el) => {
    const a = el.getBoundingClientRect(), n = nav.getBoundingClientRect();
    return { x: a.left - n.left, y: a.top - n.top, w: a.width, h: a.height };
  };
  const place = (r) => { ind.style.transform = `translate(${r.x}px, ${r.y}px)`; ind.style.width = r.w + 'px'; ind.style.height = r.h + 'px'; };
  let snapTimer = 0;
  function highlight(id, animate = true) {
    if (!id) return;
    const key = id === 'about' ? 'home' : id;
    for (const b of nav.querySelectorAll('[data-id]')) {
      const on = b.dataset.id === key;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    }
    const el = nav.querySelector(`[data-id="${key}"]`);
    if (!el || nav.hidden) return;
    const r = rel(el);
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
      else if (id === 'home' || id === 'about') lab = t(ARROW_LAB[GROUP_OF[to]]);
      else lab = titleOf(to);
      $('.arrow-lab', a).textContent = lab;
      a.setAttribute('aria-label', lab || d);
    }
  }

  // --- udalosti z kamery
  window.addEventListener('festival:depart', (e) => {
    current = e.detail.id;
    nav.hidden = false;
    document.body.dataset.focus = CONTENT.works[current] ? '1' : '';
    highlight(current);
    renderArrows(current);
  });
  window.addEventListener('festival:arrive', (e) => { current = e.detail.id; renderArrows(current); });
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
  addEventListener('resize', () => highlight(current, false));
  renderTexts();
  return { renderTexts };
}
