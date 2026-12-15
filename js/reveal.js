// Úvodné odhalenie (podľa „Expanding hero reveal“): na čiernej sa nakreslí malý znak V&Z, počas načítania pod ním beží
// tenká linka, potom sa vysunie meno, okolo zápisu sa nakreslí rámik, v ňom sa otvorí okno do scény
// a okno sa roztiahne na celú obrazovku; meno doletí na nadpis nad Enter, znak do ľavého horného rohu. ?logo=a|b|c|d vyberie variant znaku (návrhy, Maťo vyberá).
import { markSVG, MARKS, DEFAULT_MARK } from './logo.js';

const q = new URLSearchParams(location.search);
const id = MARKS[q.get('logo')] ? q.get('logo') : DEFAULT_MARK;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ladenie: priamy skok do sveta preskočí aj intro
const instant = q.has('skip') || q.has('w') || q.has('focus');

const root = document.getElementById('loading');
const lock = root.querySelector('.ld-lock');
const win = root.querySelector('.ld-win');
root.querySelector('.ld-mark').innerHTML = markSVG(id);
// logo vľavo hore: znak sem pri odhalení doletí a v úvode tu ostane; po Enter sa cez crossfade zmení na Up (CSS podľa data-mode)
const corner = document.querySelector('.corner-logo');
corner?.querySelector('.cl-mark')?.insertAdjacentHTML('beforeend', markSVG(id));
document.body.classList.add('revealing');

// favicon z rovnakého znaku
{
  const m = MARKS[id];
  const x0 = m.x0 || 0, mw = m.w - x0, pad = 26, s = Math.max(mw, 100) + pad * 2;
  const bx = x0 - (s - mw) / 2, by = -(s - 100) / 2;
  const svg = markSVG(id, { color: '#f2efe8' }).replace(/viewBox="[^"]+"/, `viewBox="${bx} ${by} ${s} ${s}" xmlns="http://www.w3.org/2000/svg"`)
    .replace('<title>', `<rect x="${bx}" y="${by}" width="${s}" height="${s}" rx="${s * 0.22}" fill="#05060a"/><title>`);
  const link = document.createElement('link');
  link.rel = 'icon'; link.type = 'image/svg+xml';
  link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  document.head.appendChild(link);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shown = performance.now();
requestAnimationFrame(() => root.classList.add('ld-on')); // znak sa nakreslí (CSS)

const EASE_OPEN = 'cubic-bezier(.76, 0, .24, 1)';

export async function reveal() {
  let markFly = null;
  const done = () => {
    root.classList.add('done');
    // logo v rohu: z letu rovno do pokoja, bez prechodu priehľadnosti; rámik (sklo) sa dokreslí
    if (corner) { corner.style.transition = 'none'; corner.classList.add('landed'); }
    // skutočný nadpis musí naskočiť hneď (bez prechodu priehľadnosti), aby nahradil letiacu kópiu
    const intro = document.getElementById('intro');
    if (intro) { intro.style.transition = 'none'; intro.classList.add('rv-in'); }
    document.body.classList.remove('revealing');
    if (intro) { void intro.offsetWidth; requestAnimationFrame(() => { intro.style.transition = ''; }); }
    if (corner) { void corner.offsetWidth; markFly?.cancel(); requestAnimationFrame(() => { corner.style.transition = ''; }); }
    dispatchEvent(new Event('festival:revealed'));
  };
  if (instant || reduce) { if (!instant) await wait(500); done(); return; }
  await document.fonts?.ready;

  // znak musí byť chvíľu vidieť, aj keď sa všetko načítalo z cache
  await wait(Math.max(0, 1300 - (performance.now() - shown)));
  root.classList.add('ld-loaded');                 // linka zmizne, meno sa vysunie
  await wait(650);

  // rámik okolo zápisu
  const r = lock.getBoundingClientRect();
  const padX = 26, padY = 18;
  const w0 = r.width + padX * 2, h0 = r.height + padY * 2, rad0 = 14;
  Object.assign(win.style, { width: `${w0}px`, height: `${h0}px`, borderRadius: `${rad0}px` });
  root.classList.add('ld-frame');
  await wait(420);

  // okno do scény (vnútro rámika sa otvorí)
  root.classList.add('ld-open');
  await wait(380);

  // roztiahnutie na celú obrazovku + meno odletí dole na miesto nadpisu nad Enter
  const W = innerWidth + 4, H = innerHeight + 4;
  const DUR = 1250;
  const anim = win.animate([
    { width: `${w0}px`, height: `${h0}px`, borderRadius: `${rad0}px` },
    { width: `${W}px`, height: `${H}px`, borderRadius: '0px' },
  ], { duration: DUR, easing: EASE_OPEN, fill: 'forwards' });
  const fly = flyName(DUR);
  const tag = flyTag(DUR); // „Light · Video · VFX“ doletí medzi nadpis a Enter
  markFly = flyMark(DUR);
  root.classList.add('ld-grow');
  await Promise.all([anim.finished, fly.finished, tag.finished, markFly?.finished]);
  done();
  fly.remove(); tag.remove();
}

// Znak z načítavania odletí do ľavého horného rohu: animuje sa samotné logo v rohu (FLIP) zo stredu obrazovky.
function flyMark(dur) {
  const src = root.querySelector('.ld-mark svg'), dst = corner?.querySelector('.cl-mark svg');
  if (!src || !dst) return null;
  const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect(), c = corner.getBoundingClientRect();
  const s = a.height / b.height;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
  corner.style.transformOrigin = `${b.left + b.width / 2 - c.left}px ${b.top + b.height / 2 - c.top}px`;
  root.querySelector('.ld-mark').style.opacity = '0';
  const on = { opacity: 1, filter: 'none', visibility: 'visible' };
  return corner.animate([{ ...on, transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { ...on, transform: 'none' }],
    { duration: dur, easing: EASE_OPEN, fill: 'forwards' });
}

// Podtitul z načítavania (.ld-name i) doletí na svoje miesto v úvode (#intro .intro-tag): kópia cieľa, štart zmenšený na mieste zdroja.
function flyTag(dur) {
  const src = root.querySelector('.ld-name i');
  const dst = document.querySelector('#intro .intro-tag');
  if (!src || !dst) return { finished: Promise.resolve(), remove() {} };
  const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect();
  const cs = getComputedStyle(dst);
  const el = dst.cloneNode(true);
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed', left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, margin: '0', zIndex: '11', pointerEvents: 'none',
    font: cs.font, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform, textAlign: cs.textAlign, color: cs.color, textShadow: cs.textShadow,
    transformOrigin: 'center center',
  });
  const s = a.height / b.height;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
  document.body.appendChild(el);
  src.style.transition = 'none'; src.style.opacity = '0';
  const an = el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], { duration: dur, easing: EASE_OPEN, fill: 'forwards' });
  return { finished: an.finished, remove: () => el.remove() };
}

// Kópia nadpisu presne nad skutočným nadpisom (#intro h1), viditeľný len riadok s menom.
// Štartuje zmenšená na mieste mena v načítavaní a dorastie na svoje miesto; potom ju nahradí skutočný nadpis.
function flyName(dur) {
  const src = root.querySelector('.ld-name b');
  const h1 = document.querySelector('#intro h1');
  const name = h1?.querySelector('.h1-name');
  if (!src || !name) return { finished: Promise.resolve(), remove() {} };
  const a = src.getBoundingClientRect(), hr = h1.getBoundingClientRect(), b = name.getBoundingClientRect();
  const cs = getComputedStyle(h1);
  const el = h1.cloneNode(true);
  el.removeAttribute('data-i18n-html');
  el.setAttribute('aria-hidden', 'true');
  el.querySelector('.h1-2')?.style.setProperty('visibility', 'hidden');
  Object.assign(el.style, {
    position: 'fixed', left: `${hr.left}px`, top: `${hr.top}px`, width: `${hr.width}px`, margin: '0', zIndex: '11', pointerEvents: 'none',
    font: cs.font, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform, textAlign: cs.textAlign,
    textShadow: cs.textShadow, color: cs.color, textWrap: 'balance',
  });
  // stred mena v kópii = stred mena v nadpise; mierka podľa výšky písma
  const ox = b.left + b.width / 2 - hr.left, oy = b.top + b.height / 2 - hr.top;
  el.style.transformOrigin = `${ox}px ${oy}px`;
  const s = a.height / b.height;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
  document.body.appendChild(el);
  src.style.transition = 'none'; src.style.opacity = '0';
  const an = el.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
    { transform: 'none' },
  ], { duration: dur, easing: EASE_OPEN, fill: 'forwards' });
  return { finished: an.finished, remove: () => el.remove() };
}
