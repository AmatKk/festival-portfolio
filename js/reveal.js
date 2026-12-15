// Úvodné odhalenie (podľa „Expanding hero reveal“): na čiernej sa nakreslí malý znak V&Z, počas načítania pod ním beží
// tenká linka, potom sa vysunie meno, okolo zápisu sa nakreslí rámik, v ňom sa otvorí okno do scény
// a okno sa roztiahne na celú obrazovku. ?logo=a|b|c|d vyberie variant znaku (návrhy, Maťo vyberá).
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
document.body.classList.add('revealing');

// favicon z rovnakého znaku
{
  const m = MARKS[id];
  const pad = 26, w = m.w + pad * 2, h = 100 + pad * 2, s = Math.max(w, h);
  const svg = markSVG(id, { color: '#f2efe8' }).replace(/viewBox="[^"]+"/, `viewBox="${-(s - m.w) / 2} ${-(s - 100) / 2} ${s} ${s}" xmlns="http://www.w3.org/2000/svg"`)
    .replace('<title>', `<rect x="${-(s - m.w) / 2}" y="${-(s - 100) / 2}" width="${s}" height="${s}" rx="${s * 0.22}" fill="#05060a"/><title>`);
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
  const done = () => {
    root.classList.add('done');
    document.body.classList.remove('revealing');
    document.getElementById('intro')?.classList.add('rv-in');
    dispatchEvent(new Event('festival:revealed'));
  };
  if (instant || reduce) { if (!instant) await wait(500); done(); return; }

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

  // roztiahnutie na celú obrazovku
  const W = innerWidth + 4, H = innerHeight + 4;
  const anim = win.animate([
    { width: `${w0}px`, height: `${h0}px`, borderRadius: `${rad0}px` },
    { width: `${W}px`, height: `${H}px`, borderRadius: '0px' },
  ], { duration: 1250, easing: EASE_OPEN, fill: 'forwards' });
  root.classList.add('ld-grow');
  await anim.finished;
  done();
}
