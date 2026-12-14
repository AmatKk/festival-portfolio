// ==========================================================================
//  NASTAVENIA SCÉNY – tu sa dá ladiť bez zásahu do zvyšku kódu
//  Jednotky: metre. Súradnice z mapy (layout.json): x = doprava, y = smerom k hlavnému stageu.
//  Vo svete three.js platí: X = x, Z = -y, Y = výška.
// ==========================================================================

export const CONFIG = {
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

  // MÓLO a B-stage (metre sveta) – podľa referenčnej fotky v3_main_V3
  runway: { halfWidth: 6.0, bstageY: 318, bstageR: 5.8 },

  // STAGE PRE PRÁCE (mapa: x doprava, y k hlavnému stageu). rot = natočenie v radiánoch:
  // 0.785 = ľavá strana (predok k uličke), -0.785 = pravá strana, ~3.14 = otočené k hlavnému stageu (spoločné dole).
  // Ktorá práca kde: content.js -> order (mato = ľavé sloty, adam = pravé, joint = dolné). MMB má vlastné miesto (layout meta.mmb).
  slots: {
    mato: [[-56, 190, 0.785, [255, 255, 255]], 'mmb', [-56, 50, 0.785, [255, 90, 120]], [-56, -20, 0.785, [255, 170, 60]]],
    adam: [[56, 175, -0.785, [60, 210, 255]], [56, 105, -0.785, [255, 170, 60]], [56, 35, -0.785, [140, 110, 255]]],
    joint: [[-32, -64, 2.79, [255, 140, 60]], [32, -64, -2.79, [110, 170, 255]]],
  },

  // kamera
  camera: {
    fov: 50, // vertikálne pri 16:9; užšie okná dostanú širší uhol, aby sa stage zmestil na šírku
    introHeight: 560, // výška kolmého pohľadu zhora
    introCenterY: 234, // stred záberu zhora (y na mape)
    flyDuration: 7.0, // sekundy preletu zhora na hlavný stage
    // HLAVNÝ STAGE – záber 1:1 s referenciou: [x, výška, y] kamery a bodu, kam sa pozerá
    home: { pos: [0, 14.7, 269], look: [0, 13.6, 404] },
    // detail LED (klik na stredovú LED) a príchod k práci: koľko výšky/šírky obrazovky zaberie LED
    focusFill: 0.64,
    // PRESUN medzi stageami: švih s prekmitom a zatrasením na konci
    travel: {
      minDur: 1.15, maxDur: 2.3, // s – podľa vzdialenosti
      overshoot: 0.045, // koľko z dráhy prekmitne (strop overshootMax metrov)
      overshootMax: 4.5,
      turnOvershoot: 3.2, // stupne – prekmit otočenia
      lift: 0.16, liftMax: 34, // oblúk nad davom (podiel dráhy, strop v m)
      bank: 7, // stupne – náklon do zákruty
      fovKick: 6, // stupne – rozšírenie záberu uprostred švihu
    },
  },
};

// mapa -> svet
export const W = (x, y, h = 0) => [x, h, -y];
