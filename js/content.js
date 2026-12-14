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
      owner: 'mato', title: 'UNITY',
      sub: { en: 'video mapping · White Night 2027', sk: 'videomapping · Biela noc 2027' },
      image: 'assets/works/unity.jpg',
      meta: [['type', { en: 'video mapping · installation', sk: 'videomapping · inštalácia' }], ['where', { en: 'Mirbach Palace courtyard, Bratislava', sk: 'nádvorie Mirbachovho paláca, Bratislava' }], ['when', { en: 'White Night 2027 (in preparation)', sk: 'Biela noc 2027 (pripravuje sa)' }], ['role', '']],
      text: [{
        en: 'Master’s project for White Night 2027. The courtyard of the Mirbach Palace comes alive with light: mapping on the fountain, pixel LED hoses and music playing from the visitors’ own phones.',
        sk: 'Magisterský projekt pre Bielu noc 2027. Nádvorie Mirbachovho paláca ožije svetlom: mapping na fontáne, pixelové LED hadice a hudba, ktorá hrá z mobilov samotných návštevníkov.',
      }],
      gallery: [], video: '',
    },
    mmb: {
      owner: 'mato', title: { en: 'OLD TOWN HALL', sk: 'STARÁ RADNICA' },
      sub: { en: 'projection mapping · bachelor’s project', sk: 'projekcia · bakalárska práca' },
      image: 'assets/proj/mmb_projection.jpg',
      meta: [['type', { en: 'projection mapping · live band', sk: 'projekcia · živá kapela' }], ['where', { en: 'Bratislava City Museum courtyard', sk: 'nádvorie Múzea mesta Bratislavy' }], ['year', ''], ['role', '']],
      text: [{
        en: 'Projection on the gable of the Old Town Hall courtyard with a live band. The courtyard here is a real 3D scan and the projection comes from the exact spot where the projector stood.',
        sk: 'Projekcia na štít nádvoria Starej radnice so živou kapelou. Nádvorie je tu skutočný 3D sken a projekcia ide presne z miesta, kde stál projektor.',
      }],
      gallery: [], video: '',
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
      owner: 'joint', title: { en: 'CROSSROADS', sk: 'KRIŽOVATKA' },
      sub: { en: 'short film', sk: 'krátky film' }, image: 'assets/works/krizovatka.jpg',
      meta: [['type', { en: 'short film', sk: 'krátky film' }], ['year', ''], ['role', ''], ['tools', '']],
      text: [LOREM], gallery: [], video: '',
    },
    chatrc: {
      owner: 'joint', title: { en: 'THE SHACK', sk: 'CHATRČ' },
      sub: { en: '3D render', sk: '3D render' }, image: 'assets/works/chatrc.jpg',
      meta: [['type', { en: '3D render', sk: '3D render' }], ['year', ''], ['role', ''], ['tools', '']],
      text: [LOREM], gallery: [], video: '',
    },
  },

  // PORADIE prác: vľavo (Martin) od hlavného stageu ďalej, vpravo (Adam), dole (spoločné)
  order: {
    mato: ['unity', 'mmb', 'rozpravka', 'eros'],
    adam: ['adam1', 'adam2', 'adam3'],
    joint: ['krizovatka', 'chatrc'],
  },
};
