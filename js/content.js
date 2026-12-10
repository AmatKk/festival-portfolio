// ==========================================================================
//  OBSAH – texty na LED a práce na bočných stageoch. Toto je súbor na bežné úpravy.
//  Text sa vždy vykreslí vnútri jedného LED panelu a sám sa zmenší, ak je dlhý.
// ==========================================================================

export const CONTENT = {
  people: [
    { name: 'MARTIN VALENTKO', photo: 'assets/people/mato.jpg' },
    { name: 'ADAM ZVOLENSKÝ', photo: null }, // TODO(Adam): doplň fotku do assets/people/ a cestu sem
  ],
  tagline: 'svetlo · video · VFX pre živé akcie',
  school: 'študenti VFX · VŠMU Bratislava',

  skillsLeft: {
    title: 'SVETLO & VIDEO',
    items: ['Avolites', 'grandMA3', 'Resolume Arena', 'TouchDesigner', 'MADRIX', 'Beyond · QuickShow', 'NovaLCT', 'MIDI · audioreaktivita'],
  },
  skillsRight: {
    title: 'VFX & TECH',
    items: ['Blender · Unreal', 'Nuke · After Effects', 'DaVinci Resolve', 'RealityCapture', 'Depence R4 · Capture', 'Art-Net · sACN · NDI', 'Ubiquiti · MikroTik', 'Python · Lua'],
  },
  stripLeft: 'BIELA NOC  2023 – 2025',
  stripRight: 'MARKÍZA · KVANT · BLUEFACES',

  // PRÁCE (id sa používa nižšie). Klik na LED otvorí stránku projektu:
  //   title, sub   – názov a podnadpis (aj na LED)
  //   image        – obrázok na LED a prvý obrázok galérie
  //   meta         – riadky [nadpis, hodnota], napr. ['Rok', '2025'] – prázdne sa nezobrazia
  //   text         – odseky popisu
  //   gallery      – ďalšie obrázky [cesta, popis] (otvárajú sa vo veľkom so šípkami)
  //   video        – odkaz na video (YouTube/Vimeo…), zobrazí sa ako tlačidlo
  // TODO(Maťo/Adam): skontrolujte a doplňte texty, roky, role a autorov – sú to len návrhy.
  works: {
    krizovatka: {
      title: 'KRIŽOVATKA', sub: 'krátky film', image: 'assets/works/krizovatka.jpg',
      meta: [['Typ', 'krátky film'], ['Rok', ''], ['Rola', ''], ['Nástroje', '']],
      text: ['Popis projektu doplníme.'],
      gallery: [], video: '',
    },
    chatrc: {
      title: 'CHATRČ', sub: '3D render', image: 'assets/works/chatrc.jpg',
      meta: [['Typ', '3D render'], ['Rok', ''], ['Rola', ''], ['Nástroje', '']],
      text: ['Popis projektu doplníme.'],
      gallery: [], video: '',
    },
    rozpravka: {
      title: 'ROZPRÁVKA', sub: 'animovaný film · Blender', image: 'assets/works/rozpravka.jpg',
      meta: [['Typ', 'animovaný film'], ['Rok', ''], ['Rola', ''], ['Nástroje', 'Blender · EEVEE']],
      text: ['Dokončenie animovaného filmu v Blenderi: animácia, svetlo a jednotný vzhľad postavičiek – tiktakov.'],
      gallery: [], video: '',
    },
    eros: {
      title: 'EROS', sub: '3D reklama 1:1 · Blender', image: 'assets/works/eros.jpg',
      meta: [['Typ', '3D reklama · školské zadanie, VŠMU'], ['Rok', ''], ['Rola', ''], ['Nástroje', 'Blender']],
      text: ['Reklamný plagát prerobený 1:1 v 3D. Flakón, satén aj celé štúdio sú vymodelované a nasvietené v Blenderi tak, aby výsledok sedel s predlohou.'],
      gallery: [], video: '',
    },
    unity: {
      title: 'UNITY', sub: 'videomapping · Biela noc 2027', image: 'assets/works/unity.jpg',
      meta: [['Typ', 'videomapping · inštalácia'], ['Kde', 'nádvorie Mirbachovho paláca, Bratislava'], ['Kedy', 'Biela noc 2027 (pripravuje sa)'], ['Rola', '']],
      text: ['Magisterský projekt pre Bielu noc 2027. Nádvorie Mirbachovho paláca ožije svetlom: mapping na fontáne, pixelové LED hadice a hudba, ktorá hrá z mobilov samotných návštevníkov.'],
      gallery: [], video: '',
    },
  },

  // krajné panely hlavného stageu
  mainStageWorks: ['krizovatka', 'chatrc'],

  // bočné stage v poradí z layout.json (meta.side_stages): 3 vľavo, 2 vpravo; 3. vpravo je nádvorie MMB
  sideStageWorks: ['unity', 'rozpravka', 'eros', 'krizovatka', 'chatrc'],
};
