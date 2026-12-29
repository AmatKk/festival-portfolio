// PROJEKT – keď kamera dorazí k LED s prácou (festival:focus), vľavo dole sa objaví „About the project“.
// Klik ho rozvinie do panelu (rastie z tlačidla, krivka drawer), obsah sa scrolluje vo vnútri panelu.
// Mimo panelu ostáva 3D: koliesko zoomuje stage, myš ním otáča. Zavretie: ✕, Esc (najprv panel), odchod z práce.
import { CONTENT } from './content.js';
import { t, onLang } from './i18n.js';
import { createDetail } from './detail.js';
import { demoLink, qrCard, drawQr } from './demo.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON_HOME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 12 4l9 8M6 10v10h12V10"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1.2v9.6L10.4 6z"/></svg>';

export function createProjectPage(rig) {
  const root = document.getElementById('project');
  const more = root.querySelector('.pj-more');
  const demo = root.querySelector('.pj-demo'); // odkaz na živé demo, len pri práci, ktorá ho má
  const sim = root.querySelector('.pj-sim'); // simulácia mobilov (za heslom)
  const qr = root.querySelector('.pj-qr'); // QR kód k demu v rohu, len na veľkej obrazovke
  const sheet = root.querySelector('.pj-sheet');
  const scroller = root.querySelector('.pj-scroll');
  const body = root.querySelector('.pj-body');
  const lb = createLightbox();
  const detail = createDetail(rig, lb); // stránka projektu pod 3D (shrinking hero)
  let openId = null, expanded = false;
  // obsah panelu sa odhalí maskou postupne (60 ms rozostup), keď sa panel otvorí
  const reveal = () => body.querySelectorAll('.rv').forEach((el, i) => {
    el.style.transitionDelay = `${120 + Math.min(i, 6) * 60}ms`;
    el.classList.add('in');
  });

  // „O nás“ pri detaile hlavnej LED: obaja vedľa seba – fotka, rola, text, skilly, ďalšie fotky
  function renderAbout() {
    more.querySelector('span').textContent = t('about');
    const person = (p) => `
      <section class="pj-person rv">
        ${p.photo ? `<img class="pj-face" src="${esc(p.photo)}" alt="${esc(p.name)}">` : '<div class="pj-face pj-face-empty" aria-hidden="true"></div>'}
        <h3>${esc(p.name)}</h3><p class="pj-sub">${esc(t(p.role))}</p>
        <div class="pj-text"><p>${esc(t(p.bio))}</p></div>
        <p class="pj-skills-t">${esc(t(p.skills.title))}</p>
        <ul class="pj-skills">${p.skills.items.map((i) => `<li>${esc(t(i))}</li>`).join('')}</ul>
      </section>`;
    const P = CONTENT.people;
    const imgs = [P.mato, P.adam].flatMap((p) => (p.photos ?? []).filter(Boolean).map((src) => [src, p.name]));
    body.innerHTML = `
      <header class="rv"><h2>VALENTKO <span class="nx">x</span> ZVOLENSKÝ</h2><p class="pj-sub">${esc(t(CONTENT.school))}</p></header>
      ${person(P.mato)}${person(P.adam)}
      ${imgs.length ? `<div class="pj-gallery">${imgs.map(([src, cap], i) => `<figure class="rv"><button type="button" data-i="${i}" aria-label="${esc(t('zoom'))} ${i + 1}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></button></figure>`).join('')}</div>` : ''}
      <p class="pj-end"><button class="pj-back" type="button">${ICON_HOME}${esc(t('back'))}</button></p>`;
    body.querySelectorAll('.pj-gallery button').forEach((b) => b.addEventListener('click', () => lb.open(imgs, +b.dataset.i)));
    body.querySelector('.pj-back').addEventListener('click', () => rig.go('home'));
    return true;
  }

  function render(id) {
    const w = CONTENT.works[id];
    demo.hidden = sim.hidden = qr.hidden = !w?.demo;
    if (w?.demo) { demo.href = demoLink(w); demo.textContent = t('demo'); sim.textContent = t('sim'); qr.innerHTML = qrCard(); drawQr(qr); }
    if (id === 'about') return renderAbout();
    if (!w) return false;
    more.querySelector('span').textContent = t('more');
    const meta = (w.meta ?? []).map(([k, v]) => [t(k), t(v)]).filter(([, v]) => v);
    const imgs = [[w.image, t(w.title)], ...(w.gallery ?? []).map(([s, c]) => [s, t(c)])].filter(([src]) => src);
    body.innerHTML = `
      <header class="rv"><h2>${esc(t(w.title))}</h2><p class="pj-sub">${esc(t(w.sub))}</p></header>
      ${meta.length ? `<dl class="pj-meta rv">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      <div class="pj-text rv">${(w.text ?? []).map((p) => (p.h ? `<h3>${esc(t(p))}</h3>` : `<p>${esc(t(p))}</p>`)).join('')}</div>
      ${w.video || w.scan ? `<p class="rv pj-links">${w.video ? `<a class="pj-video" href="${esc(w.video)}" target="_blank" rel="noopener">${ICON_PLAY}${esc(t('watch'))}</a>` : ''}${w.scan ? `<a class="pj-video pj-alt" href="${esc(w.scan)}" target="_blank" rel="noopener">${esc(t('scan3d'))}</a>` : ''}</p>` : ''}
      ${imgs.length ? `<div class="pj-gallery">${imgs.map(([src, cap], i) => `<figure class="rv"><button type="button" data-i="${i}" aria-label="${esc(t('zoom'))} ${i + 1}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></button>${cap && i ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      <p class="pj-end"><button class="pj-back" type="button">${ICON_HOME}${esc(t('back'))}</button></p>`;
    body.querySelectorAll('.pj-gallery button').forEach((b) => b.addEventListener('click', () => lb.open(imgs, +b.dataset.i)));
    body.querySelector('.pj-back').addEventListener('click', () => rig.go('home'));
    return true;
  }

  function expand(on) {
    if (!openId || on === expanded) return;
    expanded = on;
    root.classList.toggle('open', on);
    document.body.dataset.drawer = on ? '1' : '';
    more.setAttribute('aria-expanded', String(on));
    sheet.inert = !on;
    if (on) { scroller.scrollTop = 0; reveal(); requestAnimationFrame(() => sheet.querySelector('.pj-x').focus({ preventScroll: true })); }
    else { body.querySelectorAll('.rv').forEach((el) => { el.style.transitionDelay = ''; el.classList.remove('in'); }); more.focus({ preventScroll: true }); }
  }

  function show(id) {
    if (id === openId && expanded) return; // otočenie telefónu pri otvorenom paneli: nechať, ako je
    if (!render(id)) return;
    openId = id;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('on'));
  }
  function hide() {
    if (!openId) return;
    expand(false);
    openId = null;
    lb.close();
    root.classList.remove('on');
    setTimeout(() => { if (!openId) root.hidden = true; }, 400);
  }

  // práca -> stránka projektu pod 3D; detail hlavnej LED (O nás) -> panel
  more.addEventListener('click', () => (openId === 'about' ? expand(true) : detail.open(openId)));
  sheet.querySelector('.pj-x').addEventListener('click', () => expand(false));
  // Esc zavrie najprv panel (capture – skôr než kamera odíde na hlavný stage)
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !expanded) return;
    expand(false); e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  window.addEventListener('festival:focus', (e) => show(e.detail.id));
  // scroll nahor po plnom priblížení: tlačidlo sa plní (--dive) a potom sa otvorí stránka projektu
  window.addEventListener('festival:overscroll', (e) => more.style.setProperty('--dive', e.detail.v.toFixed(3)));
  window.addEventListener('festival:dive', (e) => { if (openId === e.detail.id && !detail.isOpen()) detail.open(e.detail.id); });
  // klik na dlaždicu v galérii (js/gallery.js) -> stránka projektu
  // scroll nadol pod prácou -> stránka projektu sa otvorí a scroll v nej rovno pokračuje
  window.addEventListener('festival:pagescroll', (e) => {
    if (detail.isOpen()) detail.scrollBy(e.detail.px);
    else if (openId === e.detail.id) detail.open(e.detail.id, { scroll: e.detail.px });
  });
  window.addEventListener('festival:open-detail', (e) => { if (!detail.isOpen()) detail.open(e.detail.id); });
  window.addEventListener('festival:arrive', (e) => { if (e.detail.id === 'about') show('about'); });
  window.addEventListener('festival:depart', () => { if (openId === 'about') hide(); });
  window.addEventListener('festival:unfocus', hide);
  onLang(() => { if (openId) { const y = scroller.scrollTop; render(openId); if (expanded) body.querySelectorAll('.rv').forEach((el) => el.classList.add('in')); scroller.scrollTop = y; } });
  return { show, hide, expand };
}

// veľký náhľad: šípky ←/→, ✕, popis n/N, klávesy a swipe
function createLightbox() {
  const el = document.getElementById('lightbox');
  const img = el.querySelector('img');
  const cap = el.querySelector('.lb-cap');
  let list = [], i = 0;
  const draw = () => {
    const [src, c] = list[i];
    img.src = src; img.alt = c ?? '';
    cap.textContent = `${c ? c + ' · ' : ''}${i + 1} / ${list.length}`;
    el.querySelector('.lb-prev').hidden = el.querySelector('.lb-next').hidden = list.length < 2;
  };
  const go = (d) => { i = (i + d + list.length) % list.length; draw(); };
  const close = () => { el.hidden = true; };
  el.querySelector('.lb-prev').addEventListener('click', (e) => { e.stopPropagation(); go(-1); });
  el.querySelector('.lb-next').addEventListener('click', (e) => { e.stopPropagation(); go(1); });
  el.querySelector('.lb-x').addEventListener('click', close);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  // capture: Esc zavrie najprv náhľad, nie celý projekt
  window.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
    else return;
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  let sx = null;
  el.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40 && list.length > 1) go(dx < 0 ? 1 : -1);
  });
  return {
    open(items, start = 0) { list = items; i = start; draw(); el.hidden = false; el.querySelector('.lb-x').focus(); },
    close,
  };
}
