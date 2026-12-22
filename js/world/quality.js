// KVALITA PODĽA STROJA – na rýchlom počítači sa nič nemení. Keď snímky trvajú dlho, web sám zníži rozlíšenie 3D,
// počet ľudí v dave a svetiel (a vypne rozmazané sklo v UI), kým nebeží plynulo. ?q=0…3 = pevný stupeň (test).
// Nízke rozlíšenie platí len počas pohybu kamery; keď stojí, je obraz ostrý (najslabší stupeň 1:1), aby sa texty na LED dali čítať.
import { crowdShare } from './crowd.js';
import { PHONE } from '../util.js';

const LEVELS = [ // res = podiel rozlíšenia pri pohybe, crowd = podiel davu, lite = menej svetiel, UI bez rozmazania, bez ohňostroja
  { res: 1, crowd: 1 }, { res: 0.8, crowd: 0.7 }, { res: 0.65, crowd: 0.45, lite: true }, { res: 0.5, crowd: 0.25, lite: true },
];
const LAST = LEVELS.length - 1, SLOW = 24; // ms na snímok (pod ~42 fps sa uberá)

// shortcut: slabý stroj sa pri štarte háda z počtu jadier a pamäte, stupeň sa už nezvyšuje; ak to chytí aj rýchle stroje, pridať návrat hore
function guess() {
  const forced = new URLSearchParams(location.search).get('q');
  if (/^[0-3]$/.test(forced)) return { level: +forced, fixed: true };
  return { level: PHONE || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 ? 2 : 0, fixed: false };
}

export function createQuality(renderer, composer) {
  let { level, fixed } = guess(), onLite = null;
  const base = Math.min(devicePixelRatio, PHONE ? 2 : 1.5); // malý displej = málo bodov, ostrejší text na LED
  let ratio = 0, wasMoving = false;
  let last = 0, skip = 0, times = [], slow = 0, from = 0; // slow = ms pred ubratím, from = stupeň pred ubratím
  function apply(n) {
    level = n;
    const L = LEVELS[n];
    crowdShare(L.crowd);
    document.body.classList.toggle('lite', !!L.lite);
    onLite?.(!!L.lite);
    times = []; skip = 10;
  }
  // moving = kamera letí; volá sa pred kreslením (zmena veľkosti vymaže plátno)
  function sharpness(moving) {
    if (moving !== wasMoving) { wasMoving = moving; times = []; skip = 10; } // iné rozlíšenie sa nedá porovnať
    const r = moving ? base * LEVELS[level].res : (level < LAST ? base : Math.min(base, 1));
    if (r === ratio) return;
    ratio = r; renderer.setPixelRatio(r); composer.setPixelRatio(r);
  }
  apply(level); sharpness(false);
  return {
    sharpness,
    get level() { return level; },
    get lite() { return !!LEVELS[level].lite; },
    apply,
    onLite(fn) { onLite = fn; },
    pause() { last = 0; },
    // každý nakreslený snímok; now = performance.now()
    tick(now) {
      const dt = now - last, first = !last; last = now;
      if (fixed || first || dt > 2000 || skip-- > 0) return; // dt > 2 s = skrytá karta
      times.push(dt);
      if (times.length < 40 && !(times.length > 7 && dt * times.length > 1500)) return;
      const ms = times.sort((a, b) => a - b)[times.length >> 1]; times = [];
      if (slow && ms > slow * 0.92) { // ubratie nepomohlo (napr. obrazovka v úspornom režime 30 Hz): skúsi sa ďalší stupeň, po poslednom späť
        if (level < LAST) apply(level + 1); else { apply(from); fixed = true; }
        return;
      }
      slow = 0;
      if (ms > SLOW && level < LAST) { slow = ms; from = level; apply(Math.min(LAST, level + (ms > 60 ? 2 : 1))); }
    },
  };
}
