// DEMO UNITY: QR kód pre mobily pri práci. Kód miestnosti vznikne tu a demo ho dostane v adrese (?s=),
// takže QR kód na portfóliu aj na plátne pripájajú do tej istej miestnosti.
import { t, UI } from './i18n.js';

UI.qrTitle = { en: 'Play with your phone', sk: 'Hraj mobilom' };
UI.qrText = { en: 'Open the demo here and scan the code.', sk: 'Spusti tu demo a naskenuj kód.' };
UI.qrAlt = { en: 'QR code: join the demo with your phone', sk: 'QR kód: pripojenie mobilu k demu' };
UI.sim = { en: 'Phone simulation', sk: 'Simulácia mobilov' };

const MOBIL = 'https://atoz-coder.github.io/unity-play/demo/m/?s=';
const ZNAKY = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // tie isté ako v deme (spojenie.js), prvý znak 0 = prvý server
let kod = '';
try { kod = sessionStorage.getItem('unity-demo-kod') || ''; } catch { /* ide aj bez */ }
if (!/^0[A-Z2-9]{5}$/.test(kod)) {
  kod = '0' + Array.from(crypto.getRandomValues(new Uint32Array(5)), (x) => ZNAKY[x % ZNAKY.length]).join('');
  try { sessionStorage.setItem('unity-demo-kod', kod); } catch { /* ide aj bez */ }
}
export const demoLink = (w) => `${w.demo}?s=${kod}`;

let kniznica = null;
const nacitaj = () => kniznica ??= new Promise((ok, zle) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = () => { kniznica = null; zle(); }; document.head.append(s); });

export const qrCard = () => `<div class="qr-card"><div class="qr-img" role="img" aria-label="${t('qrAlt')}"></div><div><strong>${t('qrTitle')}</strong><p>${t('qrText')}</p><a href="unity/simulacia/">${t('sim')}</a></div></div>`;
export function drawQr(root) {
  const el = root.querySelector('.qr-img'); if (!el) return;
  nacitaj().then(() => { const q = window.qrcode(0, 'M'); q.addData(MOBIL + kod); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); }, () => { el.hidden = true; });
}
