// Logo Valentko & Zvolenský – generované z _build/logo/build_marks.py (neupravovať ručne).
// markSVG(id, {color, beam}) vráti <svg> monogramu, viewBox výška 100.
export const MARKS = {
 "a": {
  "name": "Spoj",
  "w": 152.0,
  "d": "M70.0,0.0 L69.5,0.0 L69.5,1.52 L45.0,75.75 L20.0,0.0 L-0.0,0.0 L33.0,100.0 L57.0,100.0 L83.73,19.0 L117.24,19.0 L80.69,81.0 L69.5,81.0 L69.5,100.0 L93.06,100.0 L152.0,100.0 L152.0,81.0 L104.25,81.0 L140.8,19.0 L152.0,19.0 L152.0,0.0 L128.44,0.0 L90.0,0.0Z"
 },
 "b": {
  "name": "Lúč",
  "w": 179.0,
  "cone": "M-0.0,0.0 L90.0,0.0 L45.0,100.0Z",
  "d": "M179.0,0.0 L155.44,0.0 L97.0,0.0 L97.0,19.0 L144.34,19.0 L108.11,81.0 L97.0,81.0 L97.0,100.0 L120.56,100.0 L179.0,100.0 L179.0,81.0 L131.67,81.0 L167.9,19.0 L179.0,19.0Z"
 },
 "c": {
  "name": "Prerez",
  "w": 179.0,
  "d": "M53.1,51.2 L74.31,47.56 L90.0,0.0 L70.0,0.0ZM45.0,75.75 L39.54,59.21 L20.61,62.45 L33.0,100.0 L57.0,100.0 L72.32,53.59 L51.11,57.22ZM20.0,0.0 L-0.0,0.0 L18.83,57.07 L37.77,53.83ZM97.0,0.0 L97.0,19.0 L144.34,19.0 L133.59,37.4 L159.77,32.91 L167.9,19.0 L179.0,19.0 L179.0,0.0 L155.44,0.0ZM108.11,81.0 L97.0,81.0 L97.0,100.0 L120.56,100.0 L179.0,100.0 L179.0,81.0 L131.67,81.0 L156.08,39.23 L129.9,43.72Z"
 },
 "d": {
  "name": "Laser",
  "w": 152.0,
  "line": "10,4 45,96 78.68,4 148.0,4 74.0,96 148.0,96",
  "end": [
   148.0,
   96
  ]
 }
};
export const DEFAULT_MARK = 'a';

export function markSVG(id = DEFAULT_MARK, { color = 'currentColor', title = 'Valentko & Zvolenský', cls = 'vz-mark' } = {}) {
  const m = MARKS[id] || MARKS[DEFAULT_MARK];
  const u = 'vz' + id + Math.random().toString(36).slice(2, 7);
  let inner = '';
  if (m.cone) inner += `<defs><linearGradient id="${u}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${color}"/><stop offset=".95" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path class="vz-cone" d="${m.cone}" fill="url(#${u})"/>`;
  if (m.d) inner += `<path class="vz-solid" d="${m.d}" fill="${color}"/>`;
  if (m.line) inner += `<polyline class="vz-line" points="${m.line}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`
    + `<circle class="vz-dot" cx="${m.end[0]}" cy="${m.end[1]}" r="6.5" fill="${color}"/><circle class="vz-glow" cx="${m.end[0]}" cy="${m.end[1]}" r="17" fill="${color}" opacity=".18"/>`;
  return `<svg class="${cls}" data-mark="${id}" viewBox="0 0 ${m.w} 100" overflow="visible" role="img" aria-label="${title}"><title>${title}</title>${inner}</svg>`;
}
