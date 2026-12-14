// ==========================================================================
//  OBSAH – texty na LED a práce. Toto je súbor na bežné úpravy.
//  Každý text môže byť reťazec (rovnaký v oboch jazykoch) alebo { en: '…', sk: '…' }.
//  Angličtina je predvolená, slovenčina sa zapne vlajkou vľavo hore.
//  Text na LED sa vždy vykreslí vnútri jedného panelu a sám sa zmenší, ak je dlhý.
// ==========================================================================

const LOREM = {
  en: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
  sk: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
};

export const CONTENT = {
  // HLAVNÁ LED je rozdelená: ľavá polovica = Martin, pravá = Adam.
  // Ľavé skilly a pás = Martin, pravé = Adam.
  people: {
    mato: {
      name: 'MARTIN VALENTKO',
      photo: 'assets/people/mato.jpg',
      role: { en: 'light · video · VFX', sk: 'svetlo · video · VFX' },
      bio: LOREM, // TODO(Maťo): krátke info o sebe (2–3 vety)
      photos: [null, null, null], // TODO(Maťo): ďalšie fotky, napr. 'assets/people/mato_2.jpg'
      skills: {
        title: { en: 'LIGHT & VIDEO', sk: 'SVETLO & VIDEO' },
        items: ['Avolites', 'grandMA3', 'Resolume Arena', 'TouchDesigner', 'MADRIX', 'Beyond · QuickShow', 'Blender · Unreal', 'Nuke · After Effects'],
      },
      strip: { en: 'WHITE NIGHT  2023 – 2025', sk: 'BIELA NOC  2023 – 2025' },
    },
    adam: {
      name: 'ADAM ZVOLENSKÝ',
      photo: null, // TODO(Adam): fotka do assets/people/ a cesta sem
      role: { en: 'lorem · ipsum · dolor', sk: 'lorem · ipsum · dolor' },
      bio: LOREM, // TODO(Adam)
      photos: [null, null, null], // TODO(Adam)
      skills: {
        title: { en: 'TECH & SYSTEMS', sk: 'TECH & SYSTÉMY' },
        items: ['Depence R4 · Capture', 'Art-Net · sACN', 'NDI · Spout', 'Ubiquiti · MikroTik', 'Python · Lua', 'Lorem ipsum', 'Lorem ipsum', 'Lorem ipsum'],
      },
      strip: { en: 'LOREM IPSUM · DOLOR', sk: 'LOREM IPSUM · DOLOR' }, // TODO(Adam)
    },
  },
  school: { en: 'VFX students · VŠMU Bratislava', sk: 'študenti VFX · VŠMU Bratislava' },

  // PRÁCE. owner: mato = vľavo, adam = vpravo, joint = dole (spoločné).
  //   title, sub   – názov a podnadpis (aj na LED)
  //   image        – obrázok na LED a prvý obrázok galérie (null = zástupný obraz)
  //   meta         – riadky [kľúč, hodnota]; kľúče: type, year, role, tools, where, when, client – prázdne sa nezobrazia
  //   text         – odseky popisu
  //   gallery      – ďalšie obrázky [cesta, popis] (otvárajú sa vo veľkom so šípkami)
  //   video        – odkaz na video (YouTube/Vimeo…), zobrazí sa ako tlačidlo
  // TODO(Maťo/Adam): skontrolujte a doplňte texty, roky, role – sú to len návrhy a lorem ipsum.
  works: {
    unity: {
      owner: 'joint', title: 'UNITY',
      sub: { en: 'video mapping · White Night 2027', sk: 'videomapping · Biela noc 2027' },
      image: 'assets/works/unity.jpg',
      meta: [['type', { en: 'video mapping · installation', sk: 'videomapping · inštalácia' }], ['where', { en: 'Mirbach Palace courtyard, Bratislava', sk: 'nádvorie Mirbachovho paláca, Bratislava' }], ['when', { en: 'White Night 2027 (in preparation)', sk: 'Biela noc 2027 (pripravuje sa)' }], ['role', '']],
      text: [{
        en: 'Master’s project for White Night 2027. The courtyard of the Mirbach Palace comes alive with light: mapping on the fountain, pixel LED hoses and music playing from the visitors’ own phones.',
        sk: 'Magisterský projekt pre Bielu noc 2027. Nádvorie Mirbachovho paláca ožije svetlom: mapping na fontáne, pixelové LED hadice a hudba, ktorá hrá z mobilov samotných návštevníkov.',
      }],
      gallery: [], video: '',
    },
    // zdroj: avfx.sk/02-projekty/bakalarsky-projekt-0 (bakalársky projekt, AVFX FTF VŠMU)
    mmb: {
      owner: 'mato', title: { en: 'OLD TOWN HALL', sk: 'STARÁ RADNICA' },
      sub: { en: 'projection mapping · bachelor’s project', sk: 'projekcia · bakalársky projekt' },
      image: 'assets/works/mmb/_DSC9002.jpg',
      meta: [
        ['type', { en: 'projection mapping · live concert', sk: 'projekcia · živý koncert' }],
        ['where', { en: 'Old Town Hall courtyard, Bratislava City Museum', sk: 'nádvorie Starej radnice, Múzeum mesta Bratislavy' }],
        ['when', { en: '5 June 2026', sk: '5. jún 2026' }],
        ['role', { en: 'author, production, projection', sk: 'autor, produkcia, projekcia' }],
        ['client', { en: 'Bachelor’s project · AVFX, FTF VŠMU · VŠMU × TIGH × HAMU', sk: 'Bakalársky projekt · AVFX, FTF VŠMU · VŠMU × TIGH × HAMU' }],
      ],
      text: [
        { en: 'Many people see only the final result and never what it took to get there. This project is about both: a Friday evening in the centre of Bratislava with live worship, dance and projection mapping on the gable of the Old Town Hall.',
          sk: 'Veľa ľudí vidí len finálny výsledok a nevie, čo všetko sa za ním skrýva. Tento projekt je o oboch: piatkový večer v centre Bratislavy so živými chválami, tancom a projekčným mappingom na štíte Starej radnice.' },
        { en: 'For a year of preparation it often looked like the event would not happen at all. The original venues were cancelled, the final location was confirmed only a month before, the equipment started failing a week ahead and on the day everything broke down a few hours before the start. It was all back up 30 minutes before the concert.',
          sk: 'Počas celého roka príprav to často vyzeralo, že sa akcia vôbec neuskutoční. Pôvodné miesta konania boli zrušené, finálna lokalita sa potvrdila až mesiac vopred, týždeň pred akciou sa začala kaziť technika a na mieste sa niekoľko hodín pred začiatkom všetko zrútilo. Nahodiť sa to podarilo až 30 minút pred koncertom.' },
        { en: 'Behind it was demanding production communication, financing and logistics, and people who joined along the way and helped make it real. In the end dozens of people could praise the living God together in the heart of the capital, and this work is a testimony that Jesus is the King of kings and Lord of lords.',
          sk: 'Stála za tým náročná produkčná komunikácia, financie a logistika aj ľudia, ktorí sa postupne pridávali a pomáhali s realizáciou. Napokon mohli desiatky ľudí v centre hlavného mesta spolu chváliť živého Boha a táto práca je svedectvom, že Ježiš je Kráľ kráľov a Pán pánov.' },
        { en: 'Here in the festival the courtyard is a real 3D scan and the projection comes from the exact spot on the balcony where the projector stood. Photos: Rony Vozárová (@photo.verite) and Steiger Slovakia (@steiger_slovakia).',
          sk: 'Tu na festivale je nádvorie skutočný 3D sken a projekcia ide presne z miesta na balkóne, kde stál projektor. Fotografie: Rony Vozárová (@photo.verite) a Steiger Slovakia (@steiger_slovakia).' },
      ],
      gallery: [
        ['assets/works/mmb/PXL_20260605_194300211_0.jpg', { en: 'Projection on the gable of the Old Town Hall', sk: 'Projekcia na štít Starej radnice' }],
        ['assets/works/mmb/PXL_20260605_193008379_0.jpg', { en: 'The mapping during the concert', sk: 'Mapping počas koncertu' }],
        ['assets/works/mmb/_DSC9052.jpg', { en: 'Projection and the crowd in the courtyard · photo: Rony Vozárová (@photo.verite)', sk: 'Projekcia a ľudia na nádvorí · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC9109.jpg', { en: 'Line mapping on the facade · photo: Rony Vozárová (@photo.verite)', sk: 'Linkový mapping na fasáde · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC9152.jpg', { en: 'Live band with dancers · photo: Rony Vozárová (@photo.verite)', sk: 'Živá kapela s tanečníkmi · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC9209.jpg', { en: 'Dancers in front of the projection · photo: Rony Vozárová (@photo.verite)', sk: 'Tanečníci pred projekciou · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC8959.jpg', { en: 'Worship in the courtyard · photo: Rony Vozárová (@photo.verite)', sk: 'Chvály na nádvorí · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC8540.jpg', { en: 'Soundcheck before the evening · photo: Rony Vozárová (@photo.verite)', sk: 'Zvuková skúška pred večerom · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC8601.jpg', { en: 'The band · photo: Rony Vozárová (@photo.verite)', sk: 'Kapela · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC8826.jpg', { en: 'Dance during the evening · photo: Rony Vozárová (@photo.verite)', sk: 'Tanec počas večera · foto: Rony Vozárová (@photo.verite)' }],
        ['assets/works/mmb/_DSC9277.jpg', { en: 'The team after the event · photo: Rony Vozárová (@photo.verite)', sk: 'Tím po akcii · foto: Rony Vozárová (@photo.verite)' }],
      ],
      video: 'https://www.youtube.com/watch?v=bkBp3KpB1Ug',
      scan: 'https://sketchfab.com/3d-models/museum-of-the-city-bratislava-valentko-f6e0e7ffa08f446eae8168d54ac87ba6',
    },
    rozpravka: {
      owner: 'mato', title: { en: 'FAIRY TALE', sk: 'ROZPRÁVKA' },
      sub: { en: 'animated film · Blender', sk: 'animovaný film · Blender' },
      image: 'assets/works/rozpravka.jpg',
      meta: [['type', { en: 'animated film', sk: 'animovaný film' }], ['year', ''], ['role', ''], ['tools', 'Blender · EEVEE']],
      text: [{
        en: 'Finishing an animated film in Blender: animation, lighting and a consistent look for the little characters.',
        sk: 'Dokončenie animovaného filmu v Blenderi: animácia, svetlo a jednotný vzhľad postavičiek – tiktakov.',
      }],
      gallery: [], video: '',
    },
    eros: {
      owner: 'mato', title: 'EROS',
      sub: { en: '3D ad 1:1 · Blender', sk: '3D reklama 1:1 · Blender' },
      image: 'assets/works/eros.jpg',
      meta: [['type', { en: '3D ad · school assignment, VŠMU', sk: '3D reklama · školské zadanie, VŠMU' }], ['year', ''], ['role', ''], ['tools', 'Blender']],
      text: [{
        en: 'An advertising poster rebuilt 1:1 in 3D. The bottle, the satin and the whole studio are modelled and lit in Blender to match the original.',
        sk: 'Reklamný plagát prerobený 1:1 v 3D. Flakón, satén aj celé štúdio sú vymodelované a nasvietené v Blenderi tak, aby výsledok sedel s predlohou.',
      }],
      gallery: [], video: '',
    },
    adam1: {
      owner: 'adam', title: { en: 'PROJECT 01', sk: 'PROJEKT 01' }, sub: 'lorem ipsum · dolor', image: null,
      meta: [['type', 'lorem ipsum'], ['year', ''], ['role', ''], ['tools', '']], text: [LOREM], gallery: [], video: '',
    },
    adam2: {
      owner: 'adam', title: { en: 'PROJECT 02', sk: 'PROJEKT 02' }, sub: 'lorem ipsum · dolor', image: null,
      meta: [['type', 'lorem ipsum'], ['year', ''], ['role', ''], ['tools', '']], text: [LOREM], gallery: [], video: '',
    },
    adam3: {
      owner: 'adam', title: { en: 'PROJECT 03', sk: 'PROJEKT 03' }, sub: 'lorem ipsum · dolor', image: null,
      meta: [['type', 'lorem ipsum'], ['year', ''], ['role', ''], ['tools', '']], text: [LOREM], gallery: [], video: '',
    },
    krizovatka: {
      owner: 'mato', title: { en: 'CROSSROADS', sk: 'KRIŽOVATKA' },
      sub: { en: 'short film', sk: 'krátky film' }, image: 'assets/works/krizovatka.jpg',
      meta: [['type', { en: 'short film', sk: 'krátky film' }], ['year', ''], ['role', ''], ['tools', '']],
      text: [LOREM], gallery: [], video: '',
    },
    chatrc: {
      owner: 'mato', title: { en: 'THE SHACK', sk: 'CHATRČ' },
      sub: { en: '3D render', sk: '3D render' }, image: 'assets/works/chatrc.jpg',
      meta: [['type', { en: '3D render', sk: '3D render' }], ['year', ''], ['role', ''], ['tools', '']],
      text: [LOREM], gallery: [], video: '',
    },
    joint2: {
      owner: 'joint', title: { en: 'JOINT 02', sk: 'SPOLOČNÝ 02' }, sub: 'lorem ipsum · dolor', image: null,
      meta: [['type', 'lorem ipsum'], ['year', ''], ['role', ''], ['tools', '']], text: [LOREM], gallery: [], video: '',
    },
    joint3: {
      owner: 'joint', title: { en: 'JOINT 03', sk: 'SPOLOČNÝ 03' }, sub: 'lorem ipsum · dolor', image: null,
      meta: [['type', 'lorem ipsum'], ['year', ''], ['role', ''], ['tools', '']], text: [LOREM], gallery: [], video: '',
    },
  },

  // PORADIE prác: vľavo (Martin) od hlavného stageu ďalej, vpravo (Adam), dole (spoločné)
  order: {
    mato: ['mmb', 'rozpravka', 'eros', 'krizovatka', 'chatrc'],
    adam: ['adam1', 'adam2', 'adam3'],
    joint: ['unity', 'joint2', 'joint3'], // zľava doprava, ako ich vidíš od spoločných stageov
  },
};
