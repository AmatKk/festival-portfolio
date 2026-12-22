// ŠTART: renderer, scéna, postprocessing (bloom), načítanie sveta, slučka.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG, W } from './config.js';
import { ver } from './util.js';
import { CONTENT } from './content.js';
import { createRig } from './rig.js';
import { createProjectPage } from './project.js';
import { createUI } from './ui.js';
import { createMap } from './map.js';
import { onLang } from './i18n.js';
import { reveal } from './reveal.js';
import { refreshLEDs } from './world/led.js';
import { buildEnvironment } from './world/environment.js';
import { buildMainStage } from './world/mainStage.js';
import { buildTwoFace } from './world/twoFace.js';
import { buildSideStages } from './world/sideStages.js';
import { buildCrowd, crowdLOD } from './world/crowd.js';
import { buildProps } from './world/props.js';
import { buildFerris } from './world/ferris.js';
import { buildMMB } from './world/mmb.js';
import { buildUnity } from './world/unity.js';
import { buildWall, wallInput } from './world/wall.js';
import { buildFireworks } from './world/fireworks.js';
import { createLightShow } from './world/lightshow.js';
import { createDesk } from './desk.js';
import { createLightPool } from './world/lightpool.js';
import { createQuality } from './world/quality.js';
import { createGallery } from './gallery.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = CONFIG.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, innerWidth / innerHeight, 0.5, 9500);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const B = CONFIG.bloom;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), B.strength, B.radius, B.threshold);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const quality = createQuality(renderer, composer); // rozlíšenie, dav a svetlá podľa výkonu stroja

// telefón môže stránke na pozadí zobrať grafiku; po návrate sa načíta nanovo (zastávka je v adrese)
canvas.addEventListener('webglcontextrestored', () => location.replace(location.href)); // nie reload(): ten zahodí ?w=

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// --- načítanie
const bar = document.querySelector('#loading .bar span');
let loadShown = 0; // ide len dopredu a nikdy nie cez 100 %
const setLoad = (v) => {
  loadShown = Math.max(loadShown, Math.min(1, Math.max(0, v || 0)));
  if (bar) bar.style.width = `${Math.round(loadShown * 100)}%`;
};
const json = (u) => fetch(ver(u)).then((r) => r.json());

// stage pre práce: sloty z config.js podľa poradia v content.js (MMB má vlastné miesto: config.js -> mmb)
function planStages(L) {
  const list = [];
  for (const g of ['mato', 'adam', 'joint']) {
    const SPECIAL = ['mmb', 'unity']; // vlastné miesta (sken MMB, nádvorie UNITY), nie stage
    const slots = CONFIG.slots[g].filter((s) => !SPECIAL.includes(s));
    const works = CONTENT.order[g].filter((id) => !SPECIAL.includes(id));
    works.forEach((id, i) => {
      const s = slots[i];
      if (!s) { console.warn(`Pre prácu ${id} chýba miesto v config.js -> slots.${g}`); return; }
      list.push({ p: [s[0], s[1]], rot: s[2], col: s[3], work: id });
    });
  }
  L.meta.side_stages = list;
  L.meta.mmb = CONFIG.mmb.p;
  L.meta.mmb_rot = CONFIG.mmb.rot;
  L.meta.unity = CONFIG.unity.p;
  // okolie (stany, stromy, kamióny…) nesmie stáť v stageoch ani za Two-Face – uprace sa okolo nich
  const free = [...list.map((s) => [s.p[0], s.p[1], 26]), [CONFIG.mmb.p[0], CONFIG.mmb.p[1] + 8, 34], [CONFIG.unity.p[0], CONFIG.unity.p[1], 22]];
  const clear = (x, y) => !(Math.abs(x) < 96 && y > 370 && y < 440 && CONFIG.mainStage === 'twoface') && !free.some(([fx, fy, r]) => Math.hypot(x - fx, y - fy) < r);
  for (const [k, arr] of Object.entries(L)) {
    if (k === 'meta' || k === 'paths' || !Array.isArray(arr)) continue;
    L[k] = arr.filter((it) => (it.p ? clear(it.p[0], it.p[1]) : it.a && it.b ? clear(it.a[0], it.a[1]) && clear(it.b[0], it.b[1]) : true));
  }
}

const updaters = [];
let fireworks = null, lightPool = null, show = null, desk = null;
const LIGHTS_FULL = new URLSearchParams(location.search).get('lights') === 'full';
async function build() {
  // nadpisy na LED sa kreslia do canvasu písmom Goldman – musí byť načítané skôr (najviac 2,5 s, potom náhradné)
  const fonts = Promise.race([
    Promise.all([document.fonts.load('700 40px "Goldman"'), document.fonts.load('400 40px "Goldman"')]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});
  const [layout, mmbInfo] = await Promise.all([json('js/layout.json'), json('js/mmb_info.json'), fonts]);
  planStages(layout);
  fmap.setLayout(layout);
  setLoad(0.05);
  buildEnvironment(scene, layout);
  setLoad(0.1);
  const main = await (CONFIG.mainStage === 'twoface' ? buildTwoFace(scene) : buildMainStage(scene));
  updaters.push(main);
  // krajné LED hlavného stageu: nekonečná stena projektov (ťahať, klik = vstup do galérie cez celú obrazovku)
  const wall = await buildWall(main.wallPanels);
  updaters.push(wall);
  wallInput(wall, rig, camera, canvas, (entry) => gallery.open(wall, entry));
  setLoad(0.2);
  updaters.push(await buildSideStages(scene, layout));
  updaters.push(buildCrowd(scene, layout));
  setLoad(0.3);
  updaters.push(buildProps(scene, layout));
  updaters.push(buildFerris(scene, layout));
  // ohňostroj za hlavným stageom (video ~10 MB sa sťahuje až po úvode, nebrzdí načítanie)
  fireworks = buildFireworks(scene);
  addEventListener('festival:revealed', () => { if (!quality.lite) fireworks.load(); }, { once: true });
  // svetelný pult (tlačidlo „Mini game“ na hlavnom stagei)
  show = createLightShow(main);
  desk = createDesk(show, { pyro: () => fireworks.play() });
  setLoad(0.8);
  // nádvoria MMB a UNITY: svetlá a zastávky hneď, veľké modely až na pozadí (loadCourtyards), aby stage nečakal
  const mmb = buildMMB(scene, layout, mmbInfo, camera), unity = buildUnity(scene);
  updaters.push(mmb, unity);
  courtyards.push(['mmb', mmb], ['unity', unity]);
  // zastávka MMB: pohľad z balkóna (miesto projektora), širší záber; balkón leží na priamke radu stageov
  rig.addStop('mmb', () => ({ pos: mmb.balcony.pos.clone(), look: mmb.balcony.look.clone(), fov: 64, lane: { axis: new THREE.Vector3(1, 0, 0), dist: 45 } }));
  // zastávka UNITY: zhora od odrezanej prednej steny nádvoria, pohľad na fontánu
  rig.addStop('unity', () => ({ pos: unity.stop.pos.clone(), look: unity.stop.look.clone(), fov: 62 }));
  setLoad(1);
}

const courtyards = []; // [id práce, { load }]
async function loadCourtyard([id, c]) {
  try {
    await c.load((model) => lightPool.prepare(renderer, camera, composer.renderTarget1, model));
    renderer.shadowMap.needsUpdate = true;
    setTargets(); // klik na nádvorie z diaľky
  } catch (e) { console.error(`Model ${id} sa nenačítal`, e); }
}
function setTargets() {
  const leds = [];
  scene.traverse((o) => { if (o.isMesh && (o.userData.work || o.userData.stop)) leds.push(o); });
  rig.setTargets(leds);
}

const rig = createRig(camera, canvas);
const fmap = createMap(rig, camera);
createProjectPage(rig);
const gallery = createGallery(rig, camera);
createUI(rig);
onLang(() => refreshLEDs());
const timer = new THREE.Timer(); timer.connect(document);
const fogNear = 0.0016, fogFar = 0.0006;

function frame() {
  timer.update();
  if (window.__pause3d || window.__galFull) { fireworks?.idle(); quality.pause(); return; } // stránka projektu / galéria celá zakrýva 3D -> nič nekresliť
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  rig.update(dt);
  quality.sharpness(['fly', 'travel', 'portal'].includes(rig.state.mode));
  for (const u of updaters) u.update?.(t);
  show?.update(dt);
  desk?.frame(camera);
  fireworks?.update(t, camera);
  crowdLOD(camera);
  if (lightPool && !LIGHTS_FULL) lightPool.update(camera);
  // vysoko nad areálom menej hmly (pohľad zhora musí byť čistý)
  const k = THREE.MathUtils.smoothstep(camera.position.y, 30, 300);
  scene.fog.density = THREE.MathUtils.lerp(fogNear, fogFar, k);
  composer.render(dt);
  quality.tick(performance.now());
}

build().then(async () => {
  setTargets();
  // tieň vrhá len statický sken MMB (projektor) -> shadow mapa sa vykreslí raz, nie každý snímok (obraz rovnaký)
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // svetlá podľa záberu (js/world/lightpool.js); ?lights=full = pôvodné správanie (porovnanie)
  lightPool = createLightPool(scene);
  const compile = (model) => lightPool.prepare(renderer, camera, composer.renderTarget1, model);
  lightPool.setLite(quality.lite);
  quality.onLite((v) => lightPool.setLite(v, compile));
  try { await compile(); } catch (e) { console.warn('precompile', e); }
  // odkaz priamo na nádvorie počká na jeho model, inak sa sťahujú po jednom až za bežiacou scénou
  const q = new URLSearchParams(location.search), start = q.get('w') ?? q.get('focus');
  courtyards.sort((a, b) => (b[0] === start) - (a[0] === start));
  if (courtyards[0][0] === start) await loadCourtyard(courtyards.shift());
  // dôležité pre testy/screenshoty
  window.__festival = { scene, camera, rig, renderer, composer, bloom, lightPool, show, desk, quality };
  renderer.setAnimationLoop(frame);
  // dva snímky scény, potom úvodné odhalenie z loga (js/reveal.js)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.__ready = true;
    reveal();
    (async () => { for (const c of courtyards) await loadCourtyard(c); window.__courtyards = true; })();
  }));
}).catch((e) => {
  console.error(e);
  document.getElementById('loading')?.classList.add('err');
  const p = document.querySelector('#loading p');
  if (p) p.textContent = 'Chyba pri načítaní: ' + e.message;
});
