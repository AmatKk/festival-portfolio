// STRÁNKA PROJEKTU – otvorí sa, keď kamera dorazí k LED s prácou (udalosť festival:focus).
// Prvá obrazovka je priehľadná (vidno LED na festivale), scrollom sa vysunie panel s informáciami (vstup maskou).
// Odchod: horná lišta, šípky, Esc alebo „Späť na hlavný stage“ na konci. Obsah: content.js -> works.
import { CONTENT } from './content.js';
import { t, onLang } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
const ICON_HOME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 12 4l9 8M6 10v10h12V10"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1.2v9.6L10.4 6z"/></svg>';

export function createProjectPage(rig) {
  const root = document.getElementById('project');
  const scroller = root.querySelector('.pj-scroll');
  const hero = root.querySelector('.pj-hero');
  const body = root.querySelector('.pj-body');
  const lb = createLightbox();
  let openId = null;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { root: scroller, threshold: 0.12 });

  function render(id) {
    const w = CONTENT.works[id];
    if (!w) return false;
    // názov je už na LED – na prvej obrazovke len výzva na scroll
    hero.innerHTML = `<button class="pj-more" type="button">${esc(t('more'))} ${ICON_DOWN}</button>`;
    hero.querySelector('.pj-more').addEventListener('click', () => body.scrollIntoView({ behavior: 'smooth' }));
    const meta = (w.meta ?? []).map(([k, v]) => [t(k), t(v)]).filter(([, v]) => v);
    const imgs = [[w.image, t(w.title)], ...(w.gallery ?? []).map(([s, c]) => [s, t(c)])].filter(([src]) => src);
    body.innerHTML = `
      <header class="rv"><h2>${esc(t(w.title))}</h2><p class="pj-sub">${esc(t(w.sub))}</p></header>
      ${meta.length ? `<dl class="pj-meta rv">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      <div class="pj-text rv">${(w.text ?? []).map((p) => `<p>${esc(t(p))}</p>`).join('')}</div>
      ${w.video ? `<p class="rv"><a class="pj-video" href="${esc(w.video)}" target="_blank" rel="noopener">${ICON_PLAY}${esc(t('watch'))}</a></p>` : ''}
      ${imgs.length ? `<div class="pj-gallery">${imgs.map(([src, cap], i) => `<figure class="rv"><button type="button" data-i="${i}" aria-label="${esc(t('zoom'))} ${i + 1}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></button>${cap && i ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      <p class="pj-end"><button class="pj-back" type="button">${ICON_HOME}${esc(t('back'))}</button></p>`;
    body.querySelectorAll('.pj-gallery button').forEach((b) => b.addEventListener('click', () => lb.open(imgs, +b.dataset.i)));
    body.querySelector('.pj-back').addEventListener('click', () => rig.go('home'));
    body.querySelectorAll('.rv').forEach((el) => io.observe(el));
    return true;
  }

  function show(id) {
    if (!render(id)) return;
    openId = id;
    scroller.scrollTop = 0;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('on'));
  }
  function hide() {
    if (!openId) return;
    openId = null;
    lb.close();
    root.classList.remove('on');
    setTimeout(() => { if (!openId) root.hidden = true; }, 400);
  }

  window.addEventListener('festival:focus', (e) => show(e.detail.id));
  window.addEventListener('festival:unfocus', hide);
  onLang(() => { if (openId) { const y = scroller.scrollTop; render(openId); body.querySelectorAll('.rv').forEach((el) => el.classList.add('in')); scroller.scrollTop = y; } });
  return { show, hide };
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
