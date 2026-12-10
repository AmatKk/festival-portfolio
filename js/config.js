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
  crowdDensity: 0.55, // ľudí na m² v aréne a uličke (vyššie = ťažšie pre grafiku)
  crowdMax: 60000,

  // kamera
  camera: {
    fov: 50,
    introHeight: 560, // výška kolmého pohľadu zhora
    introCenterY: 234, // stred záberu zhora (y na mape)
    flyDuration: 8.0, // sekundy preletu zhora k mólu
    // cesta pri scrollovaní: [x, výška, y na mape] – 0 = koniec móla, 1 = koniec uličky
    scrollPath: [
      [0, 9.9, 328.8],
      [0, 11, 290],
      [0, 12, 200],
      [0, 13, 110],
      [0, 14, 30],
      [0, 16, -15],
    ],
    lookAt: [0, 21.6, 404], // stred hlavnej LED
    maxYaw: 52, // stupne – koľko sa dá myšou otočiť k bočným stageom (stage sú pod 45°)
    maxPitch: 5,
    mouseDeadZone: 0.12, // stred obrazovky, kde sa myš neotáča (0..1)
    turnSmooth: 2.2, // nižšie = pomalšie, plynulejšie otáčanie
    scrollSpeed: 0.0006,
  },
};

// mapa -> svet
export const W = (x, y, h = 0) => [x, h, -y];
