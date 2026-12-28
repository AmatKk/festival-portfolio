// JAZYK – angličtina je predvolená, slovenčina cez vlajky vľavo hore (?lang=sk sa dá aj poslať).
// Texty v content.js môžu byť reťazec (rovnaký v oboch jazykoch) alebo { en, sk }.
const KEY = 'festival-lang';
const q = new URLSearchParams(location.search).get('lang');
let lang = q === 'sk' || q === 'en' ? q : (localStorage.getItem(KEY) === 'sk' ? 'sk' : 'en');

export const UI = {
  title: { en: 'Valentko x Zvolenský – portfolio', sk: 'Valentko x Zvolenský – portfólio' },
  introTitle: { en: '<span class="h1-name">Valentko <span class="nx">x</span> Zvolenský</span><br><span class="h1-2">portfolio</span>', sk: '<span class="h1-name">Valentko <span class="nx">x</span> Zvolenský</span><br><span class="h1-2">portfólio</span>' },
  enter: { en: 'Enter', sk: 'Vstúpiť' },
  orSwipe: { en: 'or swipe up', sk: 'alebo potiahni nahor' },
  orScroll: { en: 'or scroll', sk: 'alebo scrolluj' },
  loading: { en: 'loading the festival…', sk: 'načítavam festival…' },
  home: { en: 'Main stage', sk: 'Hlavný stage' },
  martin: { en: 'Martin', sk: 'Martin' },
  adam: { en: 'Adam', sk: 'Adam' },
  joint: { en: 'Together', sk: 'Spolu' },
  toMato: { en: 'Martin’s work', sk: 'Martinove práce' },
  toAdam: { en: 'Adam’s work', sk: 'Adamove práce' },
  toJoint: { en: 'Joint work', sk: 'Spoločné práce' },
  open: { en: 'click to open', sk: 'klikni pre otvorenie' },
  more: { en: 'About the project', sk: 'O projekte' },
  demo: { en: 'Open the live demo', sk: 'Spustiť demo' },
  back: { en: 'Back to the main stage', sk: 'Späť na hlavný stage' },
  watch: { en: 'Watch the video', sk: 'Pozrieť video' },
  zoom: { en: 'Enlarge image', sk: 'Zväčšiť obrázok' },
  scan3d: { en: '3D scan on Sketchfab', sk: '3D sken na Sketchfabe' },
  close: { en: 'Close', sk: 'Zavrieť' },
  prev: { en: 'Previous', sk: 'Predchádzajúci' },
  next: { en: 'Next', sk: 'Ďalší' },
  works: { en: 'Works', sk: 'Práce' },
  // popisky údajov o práci (content.js -> meta)
  type: { en: 'Type', sk: 'Typ' },
  year: { en: 'Year', sk: 'Rok' },
  role: { en: 'Role', sk: 'Rola' },
  tools: { en: 'Tools', sk: 'Nástroje' },
  where: { en: 'Where', sk: 'Kde' },
  when: { en: 'When', sk: 'Kedy' },
  client: { en: 'Client', sk: 'Klient' },
};

export const getLang = () => lang;
// preklad: reťazec ostáva, { en, sk } -> aktuálny jazyk, kľúč z UI -> preklad
export function t(v) {
  if (v == null) return '';
  if (typeof v === 'string') return UI[v] ? UI[v][lang] : v;
  return v[lang] ?? v.en ?? '';
}

const listeners = new Set();
export const onLang = (fn) => listeners.add(fn);
export function setLang(l) {
  if (l === lang || (l !== 'en' && l !== 'sk')) return;
  lang = l;
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  for (const fn of listeners) fn(l);
}
document.documentElement.lang = lang;
