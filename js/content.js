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

  // práce (id sa používa nižšie)
  works: {
    krizovatka: { title: 'KRIŽOVATKA', sub: 'krátky film', image: 'assets/works/krizovatka.jpg' },
    chatrc: { title: 'CHATRČ', sub: '3D render', image: 'assets/works/chatrc.jpg' },
    rozpravka: { title: 'ROZPRÁVKA', sub: 'animovaný film · Blender', image: 'assets/works/rozpravka.jpg' },
    eros: { title: 'EROS', sub: '3D reklama 1:1 · Blender', image: 'assets/works/eros.jpg' },
    unity: { title: 'UNITY', sub: 'videomapping · Biela noc 2027', image: 'assets/works/unity.jpg' },
  },

  // krajné panely hlavného stageu
  mainStageWorks: ['krizovatka', 'chatrc'],

  // bočné stage v poradí z layout.json (meta.side_stages): 3 vľavo, 2 vpravo; 3. vpravo je nádvorie MMB
  sideStageWorks: ['unity', 'rozpravka', 'eros', 'krizovatka', 'chatrc'],
};
