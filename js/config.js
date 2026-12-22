// ==========================================================================
//  NASTAVENIA SCÉNY – tu sa dá ladiť bez zásahu do zvyšku kódu
//  Jednotky: metre. Súradnice z mapy (layout.json): x = doprava, y = smerom k hlavnému stageu.
//  Vo svete three.js platí: X = x, Z = -y, Y = výška.
// ==========================================================================

export const CONFIG = {
  // HLAVNÝ STAGE: 'twoface' = Adamov Two-Face (js/world/twoFace.js), 'kristal' = pôvodný stage (js/world/mainStage.js)
  mainStage: 'twoface',
  twoFace: { // rozmery pôvodného stageu (deck 173 m); miesta stĺpov a LED: twoFace.js -> POSTS, LED
    mapY: 416,     // y roviny disku na mape (konce ramien V sú na mainStageFrontY)
    riser: [4.25, 4.2, 2.95], // zväčšenie Adamovho decku v tvare V: šírka, výška, hĺbka
    discY: 33,     // výška stredu disku (polomer LED: led.js -> DISC_R)
    centre: 2.2,   // socha a DJ pult (nesmú zakryť texty na disku)
    home: { pos: [0, 36, 264], look: [0, 25, 416] }, // hlavný záber
  },

  // hlavný stage: navrhnutý v "lokálnych" metroch a zväčšený týmto faktorom (megalomanský)
  mainStageScale: 1.6,
  mainStageFrontY: 372, // y hrany decku na mape

  // farby Kryštálu (LED + svetlá)
  palette: {
    glow: '#ff8c3c', // teplá
    acc: '#ff5a96',  // ružová
    cool: '#6eaaff', // studená
    ink: '#faf6f0',
  },

  // svetlá – beamy majú polovičnú intenzitu (pravidlo: žiadne svetlo cez LED)
  beamOpacity: 0.06,
  bloom: { strength: 0.85, radius: 0.55, threshold: 0.82 },
  exposure: 1.0,

  // dav
  crowdDensity: 0.75, // ľudí na m² v aréne a uličke (vyššie = ťažšie pre grafiku)
  crowdMax: 75000,

  // MÓLO a B-stage pôvodného stageu Kryštál (Two-Face je DJ stage bez móla) – podľa referenčnej fotky v3_main_V3
  runway: { halfWidth: 6.0, bstageY: 318, bstageR: 5.8 },

  // STAGE PRE PRÁCE (mapa: x doprava, y k hlavnému stageu). [x, y, rot, farba]; rot = natočenie v radiánoch:
  // 0 = čelom k divákom (rad vedľa hlavného stageu), 3.14 = čelom k hlavnému stageu (spoločné na druhej strane davu).
  // Ktorá práca kde: content.js -> order (mato = ľavé sloty, adam = pravé, joint = spoločné). 'mmb' = miesto nádvoria MMB.
  slots: {
    // Martin: MMB hneď vedľa hlavného stageu, ďalej rad stageov; Adam vpravo
    mato: ['mmb', [-192, 380, 0, [255, 90, 120]], [-232, 380, 0, [255, 170, 60]], [-272, 380, 0, [255, 140, 60]], [-312, 380, 0, [110, 170, 255]]],
    adam: [[118, 380, 0, [60, 210, 255]], [158, 380, 0, [255, 170, 60]], [198, 380, 0, [140, 110, 255]]],
    // spoločné: oproti cez dav, čelom k hlavnému stageu; x klesá, lebo odtiaľ sa pozeráš na juh (zľava doprava na obrazovke)
    // 'unity' = nádvorie Mirbachovho paláca (config.js -> unity) na mieste x 40
    joint: ['unity', [0, 192, 3.1416, [255, 140, 60]], [-40, 192, 3.1416, [110, 170, 255]]],
  },
  // nádvorie MMB v rade (stred nádvoria 9 m pred štítom), štít čelom k divákom
  mmb: { p: [-140, 375], rot: 0 },
  // nádvorie UNITY (stred fontány), predok k hlavnému stageu; kamera a cieľ pohľadu v metroch modelu (+z = k hlavnému stageu)
  unity: { p: [40, 186], rot: 3.1416, cam: [0, 5.4, 6.4], look: [0, 1.2, -2.2] },

  // kamera
  camera: {
    fov: 50, // vertikálne pri 16:9; užšie okná dostanú širší uhol, aby sa stage zmestil na šírku
    introHeight: 560, // výška kolmého pohľadu zhora
    introCenterY: 234, // stred záberu zhora (y na mape)
    flyDuration: 7.0, // sekundy preletu zhora na hlavný stage
    // HLAVNÝ STAGE – záber 1:1 s referenciou: [x, výška, y] kamery a bodu, kam sa pozerá
    home: { pos: [0, 14.7, 269], look: [0, 13.6, 404] },
    // detail LED (klik na stredovú LED): koľko výšky/šírky obrazovky zaberie LED
    focusFill: 0.8,
    // zastávka pri práci: koľko obrazovky zaberie celý stage
    stageFill: 0.92,
    // RAD STAGEOV (Martin aj Adam) má kameru na jednej priamke a v jednej výške = výška balkóna na nádvorí MMB.
    // Presun medzi prácami v rade je tak čisto do strany (bez stúpania a bez pohybu dopredu/dozadu).
    // eyeY = hĺbka kamier v mape (LED stageov v rade je na y 387.3), eyeH = výška očí (mmb.js ju spresní podľa skenu)
    row: { eyeY: 362.8, eyeH: 5.4 },
    // PRESUN – ako kľúčovaná kamera: rozbeh, jeden prekmit a plynulé dosadnutie (rig.js -> channel)
    travel: {
      minDur: 1.2, maxDur: 2.6, // s – podľa vzdialenosti a otočenia
      overshoot: 0.02, overshootMin: 0.25, overshootMax: 1.6, // prekmit polohy: podiel dráhy, min a max v metroch
      turnOvershoot: 2.4, // stupne – najväčší prekmit otočenia
      lift: 0.05, liftMax: 7, // oblúk nad davom (podiel dráhy, strop v m)
      lead: 2.2, // stupne – pri presune do strany sa pohľad nadýchne do smeru pohybu
      bank: 3, // stupne – náklon pri otáčaní
    },
    // PRIBLÍŽENIE na zastávke: koliesko / dva prsty; obzeranie myšou
    zoom: {
      max: 0.68, // najbližšie = 32 % pôvodnej vzdialenosti
      minDist: 4, // m
      wheel: 0.0011, // citlivosť kolieska
      orbitYaw: 30, orbitPitch: 12, // stupne pri plnom priblížení
      orbitBase: 0.12, // pri práci sa dá trochu obzerať aj bez priblíženia
      smooth: 0.28, // s – vyhladenie (vyššie = pokojnejšie)
    },
  },
};

if (CONFIG.mainStage === 'twoface') CONFIG.camera.home = CONFIG.twoFace.home;

// mapa -> svet
export const W = (x, y, h = 0) => [x, h, -y];
