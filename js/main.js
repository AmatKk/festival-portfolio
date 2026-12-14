// ŠTART: renderer, scéna, postprocessing (bloom), načítanie sveta, slučka.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG, W } from './config.js';
import { CONTENT } from './content.js';
import { createRig } from './rig.js';
import { createProjectPage } from './project.js';
import { createUI } from './ui.js';
import { onLang } from './i18n.js';
import { refreshLEDs } from './world/led.js';
import { buildEnvironment } from './world/environment.js';
import { buildMainStage } from './world/mainStage.js';
import { buildSideStages } from './world/sideStages.js';
import { buildCrowd } from './world/crowd.js';
import { buildProps } from './world/props.js';
import { buildFerris } from './world/ferris.js';
import { buildMMB } from './world/mmb.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
const json = (u) => fetch(u).then((r) => r.json());

// stage pre práce: sloty z config.js podľa poradia v content.js (MMB má vlastné miesto)
function planStages(L) {
  const list = [];
  for (const g of ['mato', 'adam', 'joint']) {
    const slots = CONFIG.slots[g].filter((s) => s !== 'mmb');
    const works = CONTENT.order[g].filter((id) => id !== 'mmb');
    works.forEach((id, i) => {
      const s = slots[i];
      if (!s) { console.warn(`Pre prácu ${id} chýba miesto v config.js -> slots.${g}`); return; }
      list.push({ p: [s[0], s[1]], rot: s[2], col: s[3], work: id });
    });
  }
  L.meta.side_stages = list;
}

const updaters = [];
async function build() {
  const [layout, mmbInfo] = await Promise.all([json('js/layout.json'), json('js/mmb_info.json')]);
  planStages(layout);
  setLoad(0.05);
  buildEnvironment(scene, layout);
  setLoad(0.1);
  updaters.push(await buildMainStage(scene));
  setLoad(0.2);
  updaters.push(await buildSideStages(scene, layout));
  updaters.push(buildCrowd(scene, layout));
  setLoad(0.3);
  updaters.push(buildProps(scene, layout));
  updaters.push(buildFerris(scene, layout));
  setLoad(0.35);
  try {
    const mmb = await buildMMB(scene, layout, mmbInfo, (v) => setLoad(0.35 + v * 0.6));
    updaters.push(mmb);
    // zastávka MMB: pred štítom, štít sa pozerá k uličke (vľavo +45°)
    const [fx, fy] = mmb.facadeMap, sg = Math.sign(layout.meta.mmb[0] || 1);
    const f = [-sg * Math.SQRT1_2, -Math.SQRT1_2];
    rig.addStop('mmb', () => ({ pos: new THREE.Vector3(...W(fx + f[0] * 23, fy + f[1] * 23, 6)), look: new THREE.Vector3(...W(fx, fy, 8.5)) }));
  } catch (e) {
    console.error('MMB sken sa nenačítal', e);
  }
  setLoad(1);
}

const rig = createRig(camera, canvas);
createProjectPage(rig);
createUI(rig);
onLang(() => refreshLEDs());
const timer = new THREE.Timer(); timer.connect(document);
const fogNear = 0.0016, fogFar = 0.0006;

function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  rig.update(dt);
  for (const u of updaters) u.update?.(t);
  // vysoko nad areálom menej hmly (pohľad zhora musí byť čistý)
  const k = THREE.MathUtils.smoothstep(camera.position.y, 30, 300);
  scene.fog.density = THREE.MathUtils.lerp(fogNear, fogFar, k);
  composer.render(dt);
}

build().then(() => {
  // dôležité pre testy/screenshoty
  window.__festival = { scene, camera, rig, renderer };
  const leds = [];
  scene.traverse((o) => { if (o.isMesh && (o.userData.work || o.userData.stop)) leds.push(o); });
  rig.setTargets(leds);
  renderer.setAnimationLoop(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.getElementById('loading')?.classList.add('done');
    window.__ready = true;
  }));
}).catch((e) => {
  console.error(e);
  const p = document.querySelector('#loading p');
  if (p) p.textContent = 'Chyba pri načítaní: ' + e.message;
});
