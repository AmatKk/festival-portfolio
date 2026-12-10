// STRÁNKA PROJEKTU – otvorí sa po prílete kamery k LED s prácou.
// Prvá obrazovka je priehľadná (vidno LED na festivale), scrollom sa vysunie panel s informáciami.
// Hore vpravo „Späť na festival“, funguje aj Esc a tlačidlo Späť v prehliadači. Obsah: content.js -> works.
import { CONTENT } from './content.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createProjectPage(rig) {
  const root = document.getElementById('project');
  const scroller = root.querySelector('.pj-scroll');
  const hero = root.querySelector('.pj-hero');
  const body = root.querySelector('.pj-body');
  const exitBtn = root.querySelector('.pj-exit');
  const lb = createLightbox();
  let openId = null;

  function render(id) {
    const w = CONTENT.works[id];
    if (!w) return false;
    // názov je už na LED – na prvej obrazovke len výzva na scroll
    hero.innerHTML = `<button class="pj-more" type="button">viac o projekte ↓</button>`;
    hero.querySelector('.pj-more').addEventListener('click', () => body.scrollIntoView({ behavior: 'smooth' }));
    const meta = (w.meta ?? []).filter(([, v]) => v);
    const imgs = [[w.image, w.title], ...(w.gallery ?? [])].filter(([src]) => src);
    body.innerHTML = `
      <header><h2>${esc(w.title)}</h2><p class="pj-sub">${esc(w.sub)}</p></header>
      ${meta.length ? `<dl class="pj-meta">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      <div class="pj-text">${(w.text ?? []).map((t) => `<p>${esc(t)}</p>`).join('')}</div>
      ${w.video ? `<p><a class="pj-video" href="${esc(w.video)}" target="_blank" rel="noopener">▶ Pozrieť video</a></p>` : ''}
      ${imgs.length ? `<div class="pj-gallery">${imgs.map(([src, cap], i) => `<figure><button type="button" data-i="${i}" aria-label="Zväčšiť obrázok ${i + 1}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></button>${cap && i ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      <p class="pj-end"><button class="pj-exit2" type="button">✕ Späť na festival</button></p>`;
    body.querySelectorAll('.pj-gallery button').forEach((b) => b.addEventListener('click', () => lb.open(imgs, +b.dataset.i)));
    body.querySelector('.pj-exit2').addEventListener('click', exit);
    return true;
  }

  function show(id) {
    if (!render(id)) return;
    openId = id;
    scroller.scrollTop = 0;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('on'));
    exitBtn.focus({ preventScroll: true });
    // adresa projektu (dá sa poslať ďalej) + tlačidlo Späť v prehliadači
    if (!history.state?.project) history.pushState({ project: id }, '', `?focus=${id}`);
  }
  function hide() {
    if (!openId) return;
    openId = null;
    lb.close();
    root.classList.remove('on');
    setTimeout(() => { if (!openId) root.hidden = true; }, 400);
  }
  // odchod na festival: krok späť v histórii (ak sme ho pridali), inak len zmaž ?focus z adresy
  function exit() {
    if (history.state?.project) history.back();
    else { history.replaceState(null, '', location.pathname); rig.unfocus(); }
  }

  exitBtn.addEventListener('click', exit);
  window.addEventListener('festival:focus', (e) => show(e.detail.id));
  window.addEventListener('festival:unfocus', () => {
    hide();
    if (history.state?.project) history.back();
    else if (location.search.includes('focus=')) history.replaceState(null, '', location.pathname);
  });
  window.addEventListener('popstate', () => { if (openId) rig.unfocus(); });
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
