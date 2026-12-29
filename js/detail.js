// STRÁNKA PROJEKTU („About the project“) – druhá stránka pod 3D.
// Klik na tlačidlo plynulo odroluje 3D hore: obraz sa zmenší do zaobleného rámu a vyjde z obrazovky (shrinking hero),
// spod neho príde stránka projektu. Scroll späť hore, ✕ alebo Esc vráti 3D. Kým je 3D celé schované, nevykresľuje sa.
// Rozloženie podľa inšpirácie „Hiveform – Nectar“ prenesené do našej nočnej estetiky:
//   veľké dvojdielne slovo (názov) za hlavným obrázkom, matné sklo s číslom práce, vľavo zoznam prác a koľajnica s poradím,
//   vpravo karta s údajmi a jazyk, dole „scroll down“ a karta WATCH v rohu. Pod tým text a galéria.
import { CONTENT } from './content.js';
import { t, onLang, getLang, setLang, UI } from './i18n.js';
import { GROUP_OF } from './rig.js';
import { demoLink, qrCard, drawQr } from './demo.js';

UI.scrollDown = { en: 'Scroll down', sk: 'Posuň nižšie' };
UI.watchShort = { en: 'Watch', sk: 'Video' };
UI.galleryShort = { en: 'Gallery', sk: 'Galéria' };
UI.backTo3d = { en: 'Back to the festival', sk: 'Späť na festival' };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON_PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1.2v9.6L10.4 6z"/></svg>';
const ICON_HOME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 12 4l9 8M6 10v10h12V10"/></svg>';
const ICON_SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5z"/></svg>';
const ICON_DOWN = '<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M7 1v13M2 9.5 7 14.5 12 9.5"/></svg>';
const PERSON = { mato: () => CONTENT.people.mato, adam: () => CONTENT.people.adam };

// názov -> dve časti (ako NEC / TAR): pri viacerých slovách v strednej medzere, inak v polovici slova
function split(title) {
  const s = String(title).trim();
  const sp = [...s.matchAll(/ /g)].map((m) => m.index);
  if (sp.length) { const i = sp[Math.floor((sp.length - 1) / 2)]; return [s.slice(0, i), s.slice(i + 1)]; }
  const h = Math.ceil(s.length / 2);
  return [s.slice(0, h), s.slice(h)];
}

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2); // ease-in-out: plynulý rozjazd aj dojazd odrolovania

export function createDetail(rig, lb) {
  const pd = document.getElementById('pd');
  const scroller = pd;
  const hero = pd.querySelector('.pd-hero');
  const stage = pd.querySelector('.pd-stage');
  const html = document.documentElement;
  let openId = null, tween = 0, opening = false;

  // --- mierka plátna 1440×900 (ako v predlohe): na šírku min(W/1440, H/900), na výšku užší pás
  function fit() {
    const W = innerWidth, H = innerHeight;
    const portrait = W / H < 1;
    const s = portrait ? Math.min(W / 800, (H * 0.62) / 900) : Math.min(W / 1440, H / 900);
    pd.style.setProperty('--s', s.toFixed(4));
    pd.classList.toggle('portrait', portrait);
    fitWords();
  }
  // obrie slová sa zmenšia, keď by boli dlhšie ako ich miesto
  function fitWords() {
    const portrait = pd.classList.contains('portrait'); // na výšku je viditeľný pás x 320–1120
    for (const [el, max] of [[pd.querySelector('.pd-w1'), portrait ? 760 : 610], [pd.querySelector('.pd-w2'), portrait ? 760 : 500]]) {
      if (!el) continue;
      el.style.fontSize = '';
      const w = el.offsetWidth;
      if (w > max) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * max / w)}px`;
    }
  }

  function render(id) {
    const w = CONTENT.works[id];
    if (!w) return false;
    const g = GROUP_OF[id] ?? w.owner;
    const list = CONTENT.order[g] ?? [id];
    const idx = list.indexOf(id);
    const title = t(w.title);
    const [w1, w2] = split(title);
    const meta = (w.meta ?? []).map(([k, v]) => [t(k), t(v)]).filter(([, v]) => v);
    const imgs = [[w.image, title], ...(w.gallery ?? []).map(([s, c]) => [s, t(c)])].filter(([src]) => src);
    const when = (w.meta ?? []).find(([k]) => k === 'when' || k === 'year');
    const person = w.owner === 'joint' ? null : PERSON[w.owner]?.();
    const name = person ? person.name : 'VALENTKO X ZVOLENSKÝ';
    const nameHtml = person ? esc(name) : 'VALENTKO <span class="nx">x</span> ZVOLENSKÝ';
    const thumb = imgs[1]?.[0] ?? imgs[0]?.[0] ?? null;
    const pad = (n) => String(n).padStart(3, '0');
    let d = 0; const D = () => `style="--d:${(d += 0.06).toFixed(2)}s"`;

    pd.querySelector('.pd-hero').innerHTML = `
      <div class="pd-stage">
        <span class="pd-w pd-w1 wd" style="--d:.15s">${esc(w1)}</span>
        <span class="pd-w pd-w2 wd" style="--d:.3s">${esc(w2)}</span>
        <figure class="pd-obj wd" style="--d:.1s">${w.image ? `<img src="${esc(w.image)}" alt="${esc(title)}">` : '<div class="pd-ph" aria-hidden="true"></div>'}</figure>
        <div class="pd-tag wd" style="--d:.55s">${String(idx + 1).padStart(2, '0')}</div>
      </div>
      <div class="pd-ui">
        ${when && t(when[1]) ? `<p class="pd-date rv" style="--d:.2s">${esc(t(when[1]))}<span class="pd-spark">${ICON_SPARK}</span></p>` : ''}
        <ul class="pd-menu">${list.map((x, i) => `<li class="rv" style="--d:${(0.3 + i * 0.06).toFixed(2)}s"><button type="button" data-go="${x}" ${x === id ? 'aria-current="page"' : ''}>${esc(t(CONTENT.works[x]?.title))}</button></li>`).join('')}</ul>
        <div class="pd-rail pd-rail-l rv" style="--d:.5s"><span>${pad(idx + 1)}</span><i></i><b></b><i></i><span>${pad(list.length)}</span></div>
        <div class="pd-rail pd-rail-r rv" style="--d:.5s"><i></i><button type="button" class="pd-lang" aria-label="Language">${getLang() === 'sk' ? 'SK' : 'EN'}</button><i></i></div>
        <div class="pd-bio">
          ${person?.photo ? `<div class="pd-face rv" style="--d:.35s;background-image:url('${esc(person.photo)}')" role="img" aria-label="${esc(name)}"></div>` : '<div class="pd-face pd-face-empty rv" style="--d:.35s" aria-hidden="true"></div>'}
          <div class="pd-bio-t">
            <span class="pd-name rv" style="--d:.4s">${nameHtml}</span>
            <span class="pd-role rv" style="--d:.46s">${esc(t(w.sub))}</span>
            <dl class="pd-lines">${meta.filter(([k]) => k !== t('client')).slice(0, 3).map(([k, v]) => `<div class="rv" ${D()}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          </div>
        </div>
        <button type="button" class="pd-scroll rv" style="--d:.7s">${ICON_DOWN}<span>${esc(t('scrollDown'))}</span></button>
        ${w.video
          ? `<a class="pd-watch rv" style="--d:.6s" href="${esc(w.video)}" target="_blank" rel="noopener"><span class="pd-strip">${ICON_PLAY}<em>${esc(t('watchShort'))}</em></span><span class="pd-thumb"${thumb ? ` style="background-image:url('${esc(thumb)}')"` : ''}></span></a>`
          : imgs.length ? `<button type="button" class="pd-watch pd-watch-g rv" style="--d:.6s"><span class="pd-strip"><em>${esc(t('galleryShort'))}</em></span><span class="pd-thumb"${thumb ? ` style="background-image:url('${esc(thumb)}')"` : ''}></span></button>` : ''}
      </div>`;

    pd.querySelector('.pd-body').innerHTML = `
      <div class="pd-text">${(w.text ?? []).map((p) => (p.h ? `<h3>${esc(t(p))}</h3>` : `<p>${esc(t(p))}</p>`)).join('')}</div>
      ${w.video || w.scan || w.demo ? `<p class="pd-links">${w.demo ? `<a class="pj-video" href="${esc(demoLink(w))}">${ICON_PLAY}${esc(t('demo'))}</a><a class="pj-video pj-alt" href="unity/simulacia/">${esc(t('sim'))}</a>` : ''}${w.video ? `<a class="pj-video" href="${esc(w.video)}" target="_blank" rel="noopener">${ICON_PLAY}${esc(t('watch'))}</a>` : ''}${w.scan ? `<a class="pj-video pj-alt" href="${esc(w.scan)}" target="_blank" rel="noopener">${esc(t('scan3d'))}</a>` : ''}</p>` : ''}
      ${w.demo ? qrCard() : ''}
      ${imgs.length ? `<div class="pd-gallery">${imgs.map(([src, cap], i) => `<figure><button type="button" data-i="${i}" aria-label="${esc(t('zoom'))} ${i + 1}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></button>${cap && i ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      <p class="pd-end"><button class="pd-back3d" type="button">${esc(t('backTo3d'))}</button><button class="pj-back" type="button">${ICON_HOME}${esc(t('back'))}</button></p>`;

    drawQr(pd);
    // ovládanie
    pd.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.go !== id) { close(false); rig.go(b.dataset.go); } }));
    pd.querySelector('.pd-lang').addEventListener('click', () => setLang(getLang() === 'sk' ? 'en' : 'sk'));
    pd.querySelector('.pd-scroll').addEventListener('click', () => toY(innerHeight * 2 - 40, 900));
    pd.querySelector('.pd-watch-g')?.addEventListener('click', () => pd.querySelector('.pd-gallery')?.scrollIntoView({ behavior: 'smooth' }));
    pd.querySelectorAll('.pd-gallery button').forEach((b) => b.addEventListener('click', () => lb.open(imgs, +b.dataset.i)));
    pd.querySelector('.pd-back3d').addEventListener('click', () => close(true));
    pd.querySelector('.pj-back').addEventListener('click', () => { close(false); rig.go('home'); });
    requestAnimationFrame(fit);
    return true;
  }

  // --- 3D ako „hero“: pri scrolle sa zmenšuje, zaobľuje a odchádza hore (premenné čítajú #scene a .dim v CSS)
  function onScroll() {
    const y = scroller.scrollTop, H = innerHeight;
    const p = Math.min(1, y / H);
    html.style.setProperty('--hy', `${-y}px`);
    html.style.setProperty('--hs', (1 - 0.08 * Math.min(1, p * 1.6)).toFixed(4));
    html.style.setProperty('--hr', `${Math.round(28 * Math.min(1, p * 4))}px`);
    window.__pause3d = p >= 0.999; // 3D je celé schované -> nekresliť (výkon)
    if (p > 0.45) pd.classList.add('ready');
    if (!opening && !tween && y <= 1 && openId) close(false, true);
  }

  function toY(target, ms, done) {
    cancelAnimationFrame(tween);
    const from = scroller.scrollTop, t0 = performance.now();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      scroller.scrollTop = from + (target - from) * ease(k);
      if (k < 1) tween = requestAnimationFrame(step);
      else { tween = 0; done?.(); }
    };
    tween = requestAnimationFrame(step);
  }

  // scroll: otvorené scrollom pod prácou – žiadne automatické odrolovanie, stránka ide presne za kolieskom/trackpadom
  function open(id, { scroll = 0 } = {}) {
    if (!render(id)) return;
    openId = id;
    pd.hidden = false;
    pd.classList.remove('ready');
    document.body.dataset.detail = '1';
    opening = true; // skôr než onScroll – inak by poloha 0 hneď stránku zavrela
    scroller.scrollTop = 0;
    onScroll();
    if (scroll) {
      scrollBy(scroll);
      setTimeout(() => { opening = false; }, 400);
      return;
    }
    toY(innerHeight, 1100, () => { opening = false; pd.querySelector('.pd-x')?.focus({ preventScroll: true }); });
  }
  function scrollBy(px) {
    cancelAnimationFrame(tween); tween = 0;
    scroller.scrollBy({ top: px, behavior: Math.abs(px) > 40 && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
  }

  // animated: odroluje späť (3D sa vráti); inak hneď
  function close(animated = true, fromScroll = false) {
    if (!openId) return;
    const finish = () => {
      openId = null;
      cancelAnimationFrame(tween); tween = 0;
      pd.hidden = true;
      pd.classList.remove('ready');
      delete document.body.dataset.detail;
      for (const v of ['--hy', '--hs', '--hr']) html.style.removeProperty(v);
      window.__pause3d = false;
      document.querySelector('.pj-more')?.focus({ preventScroll: true });
    };
    if (animated && !fromScroll) { window.__pause3d = false; toY(0, 900, finish); } else finish();
  }

  scroller.addEventListener('scroll', onScroll, { passive: true });
  pd.querySelector('.pd-x').addEventListener('click', () => close(true));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !openId || document.getElementById('lightbox')?.hidden === false) return;
    close(true); e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  window.addEventListener('festival:depart', () => close(false)); // aj stránka otvorená z galérie na hlavnom stagei
  document.getElementById('nav').addEventListener('click', (e) => { if (e.target.closest('[data-id]')) close(true); }); // klik na zastávku, kde už stojíš
  addEventListener('resize', () => { if (openId) { fit(); onScroll(); } });
  onLang(() => { if (openId) { const y = scroller.scrollTop; render(openId); pd.classList.add('ready'); scroller.scrollTop = y; } });
  return { open, close, scrollBy, isOpen: () => !!openId };
}
