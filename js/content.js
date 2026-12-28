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
      photo: 'assets/people/adam.jpg',
      role: { en: 'tech · light · signal', sk: 'technika · svetlo · signál' },
      bio: {
        en: 'Martin makes it look good. Adam makes it turn on. Speaks Art-Net and a bit of human. When it works, nobody asks who did it. When it doesn’t, blame the cable.',
        sk: 'Martin robí, aby to vyzeralo. Adam, aby sa to zaplo. Hovorí Art-Netom a trochu aj ľudsky. Keď to ide, nikto sa nepýta, kto to robil. Keď nejde, môže za to kábel.',
      },
      photos: [null, null, null], // TODO(Adam)
      skills: {
        title: { en: 'TECH & SYSTEMS', sk: 'TECH & SYSTÉMY' },
        items: ['Depence R4 · Capture', 'Art-Net · sACN', 'NDI · Spout', 'Ubiquiti · MikroTik', 'Python · Lua', 'Stage design', 'Pixel LED · Lasers', 'StageCraft · MVR'],
      },
      strip: { en: 'DID YOU CHECK THE CABLE?', sk: 'SKONTROLOVAL SI KÁBEL?' },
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
    // zdroj: technický rider UNITY v0.1 (skrátený) a UNITY_prehlad.md, D:/VSMU/Magisterka/Unity (stav 9. 12. 2026, pracovná verzia)
    unity: {
      owner: 'joint', title: 'UNITY',
      sub: { en: 'interactive light & sound installation · White Night 2027', sk: 'interaktívna svetelná a hudobná inštalácia · Biela noc 2027' },
      image: 'assets/works/unity/u_wide.jpg',
      demo: 'unity/', // podstránka: plátno s QR kódom, mobily hrajú tóny (unity/README.md)
      meta: [
        ['type', { en: 'interactive light & sound installation', sk: 'interaktívna svetelná a hudobná inštalácia' }],
        ['where', { en: 'Mirbach Palace courtyard, Bratislava (preferred)', sk: 'nádvorie Mirbachovho paláca, Bratislava (preferované)' }],
        ['when', { en: 'White Night 2027 (in preparation)', sk: 'Biela noc 2027 (pripravuje sa)' }],
        ['role', { en: 'Martin: concept, 3D, mapping · Adam: technology, light, signal path', sk: 'Martin: koncept, 3D, mapping · Adam: technika, svetlo, signálová cesta' }],
        ['tools', 'TouchDesigner · Resolume · Art-Net · web app'],
      ],
      text: [
        { h: 1, en: 'You are a tone. Together we are music.', sk: 'Sám si tón. Spolu sme hudba.' },
        { en: 'Unity is an interactive light and music installation for a city courtyard at White Night 2027 and our master’s project at VŠMU. Visitors play it with their own phones: they scan a QR code, a web app opens and each of them controls one voice of a shared piece. Up to 30 people play at once and nobody can drown out the others. The music drives pixel light hoses above the visitors’ heads and a video mapping on the statue in the middle of the courtyard. The more people play together, the richer the music, the light and the image.',
          sk: 'Unity je interaktívna svetelná a hudobná inštalácia pre mestské nádvorie na Bielej noci 2027 a naša magisterská práca na VŠMU. Diváci ju hrajú vlastnými telefónmi: načítajú QR kód, otvorí sa im webová appka a každý ovláda jeden hlas spoločnej skladby. Naraz hrá najviac 30 ľudí a nikto nemôže prehlušiť ostatných. Hudba riadi pixelové svetelné hadice nad hlavami divákov a mapping na sochu v strede nádvoria. Čím viac ľudí hrá spolu, tým bohatšia je skladba, svetlo aj obraz.' },
        { en: 'In a crowd today everyone is alone with their phone. Unity uses the same object the other way round: the phone only makes sense when the others play too, so strangers have to listen to each other for the music to happen. The fountain’s Triton once calmed a stormy sea by blowing into his conch – Unity tries the same with the noise of the city.',
          sk: 'V dave je dnes každý sám so svojím telefónom. Unity ten istý predmet používa opačne: telefón má zmysel len vtedy, keď hrajú aj ostatní, takže cudzí ľudia sa musia počúvať, aby vznikla hudba. Triton na fontáne v mýte fúkol do mušle a upokojil rozbúrené more – Unity skúša to isté s hlukom mesta.' },
        { h: 1, en: 'The place', sk: 'Miesto' },
        { en: 'The preferred venue is the courtyard of the Mirbach Palace (Bratislava City Gallery) with the fountain Triton and Nymph by Viktor Tilgner: about 17 × 13 m, room for 140 standing visitors, balconies above the courtyard. The palace is a national cultural monument with a freshly restored facade, so nothing is drilled into the walls or the paving. The venue is not confirmed yet and the piece can be adapted to another enclosed courtyard.',
          sk: 'Preferované miesto je nádvorie Mirbachovho paláca (Galéria mesta Bratislavy) s fontánou Tritón a Nymfa od Viktora Tilgnera: cca 17 × 13 m, priestor pre 140 stojacich divákov, balkóny nad nádvorím. Palác je národná kultúrna pamiatka s čerstvo zreštaurovanou fasádou, preto do muriva ani do dlažby nevŕtame. Miesto zatiaľ nie je potvrdené a dielo sa dá prispôsobiť inému uzavretému nádvoriu.' },
        { h: 1, en: 'Light hoses', sk: 'Svetelné hadice' },
        { en: '12 pixel hoses, 10 m each (120 m, 4,800 pixels): a flexible 22 mm silicone tube with an LED strip that glows all around. Every 2.5 cm is controlled separately, so colours and waves of light can run along it with the music. Steel cables lead from the balcony railing and the windows to a central ring above the fountain; each hose runs about 6 m above the visitors and then drops about 4 m towards the fountain in four bundles of three, leaving gaps so the projectors can see the statue. Control: Art-Net to 4 controllers, 24 V, about 2.2 kW. If the cables can’t hang from the railing, a free-standing aluminium truss frame (11 × 9 m at 6 m height) holds everything without touching the building.',
          sk: '12 pixelových hadíc po 10 m (120 m, 4 800 pixelov): ohybná silikónová trubica s priemerom 22 mm, v ktorej je LED pás a svieti po celom obvode. Každých 2,5 cm sa ovláda zvlášť, preto po nej môžu behať farby a vlny svetla podľa hudby. Oceľové lanká vedú zo zábradlia balkóna a z okien do stredového kruhu nad fontánou; každá hadica vedie cca 6 m ponad divákov a potom padá cca 4 m dole nad fontánu v 4 zväzkoch po 3, aby projektory videli na sochu. Ovládanie Art-Net do 4 ovládačov, 24 V, cca 2,2 kW. Ak lanká nebude možné zavesiť na zábradlie, všetko unesie samostatná hliníková konštrukcia (rám 11 × 9 m vo výške 6 m) bez dotyku s budovou.' },
        { h: 1, en: 'Mapping on the statue', sk: 'Mapping na sochu' },
        { en: 'Four laser projectors (at least 6,000 lm, one type) on the balcony and in the windows at about 5.5 m, 5.6–8.7 m from the statue, map the fountain from all sides. We project only light – nothing is glued or hung on the statue. Before the event we need two hours for a 3D scan of the statue and one rehearsal after dark. Optionally, a facade of the courtyard can be mapped with two more projectors.',
          sk: 'Štyri laserové projektory (aspoň 6 000 lm, jeden typ) na balkóne a v oknách vo výške cca 5,5 m, 5,6 – 8,7 m od sochy, mapujú fontánu zo všetkých strán. Premietame len svetlo – na sochu nič nelepíme ani nevešiame. Pred podujatím potrebujeme 2 hodiny na 3D sken sochy a jednu skúšku po zotmení. Voliteľne sa dá mapovať aj jedna fasáda nádvoria s dvoma projektormi navyše.' },
        { h: 1, en: 'Sound, network and phones', sk: 'Zvuk, sieť a telefóny' },
        { en: 'Four speakers in the corners and two subwoofers on four separate channels put the visitor in the middle of the piece; the music should feel pleasant even during a conversation. A local Wi-Fi without internet (2 access points, 160+ connections) serves the web app – it collects no names or contacts. Light, image and sound are always controlled by cable, separate from the visitors’ Wi-Fi, and if the Wi-Fi fails the show keeps running in automatic mode.',
          sk: 'Štyri reproduktory v rohoch a dva subwoofery na 4 samostatných kanáloch postavia diváka doprostred skladby; hudba má znieť príjemne aj pri rozhovore. Lokálna Wi-Fi bez internetu (2 prístupové body, 160+ pripojení) slúži appke – nezbiera mená ani kontakty. Svetlo, obraz a zvuk idú vždy káblom, oddelene od Wi-Fi divákov, a ak Wi-Fi vypadne, show beží ďalej v automatickom režime.' },
        { h: 1, en: 'Team', sk: 'Tím' },
        { en: 'Martin Valentko – concept, visual design, 3D and mapping · Adam Zvolenský – technology, light, signal path · Andrej Filo and Matej Filo – sound · Viktória Mikulášiková – production. Original music in collaboration with the Faculty of Music and Dance, VŠMU (planned). This is a working version of the technical rider; all dimensions are estimates until the courtyard is surveyed.',
          sk: 'Martin Valentko – kreatíva, vizuálny koncept, 3D a mapping · Adam Zvolenský – technika, svetlo, signálová cesta · Andrej Filo a Matej Filo – zvuk · Viktória Mikulášiková – produkcia. Autorská hudba v spolupráci s Hudobnou a tanečnou fakultou VŠMU (plánujeme). Je to pracovná verzia technického ridera; všetky rozmery sú odhad, kým nádvorie nezameriame.' },
      ],
      gallery: [
        ['assets/works/unity/u_wide.jpg', { en: 'Visualisation: light hoses above the visitors and mapping on the statue', sk: 'Vizualizácia: svetelné hadice nad divákmi a mapping na sochu' }],
        ['assets/works/unity/u_sb1.jpg', { en: 'Storyboard: 1 player – a single tone and a thin line of light', sk: 'Storyboard: 1 hráč – jeden tón a tenká linka svetla' }],
        ['assets/works/unity/u_sb2.jpg', { en: 'Storyboard: 8 players', sk: 'Storyboard: 8 hráčov' }],
        ['assets/works/unity/u_sb3.jpg', { en: 'Storyboard: 15 players', sk: 'Storyboard: 15 hráčov' }],
        ['assets/works/unity/u_sb4.jpg', { en: 'Storyboard: 30 players – the whole courtyard plays', sk: 'Storyboard: 30 hráčov – hrá celé nádvorie' }],
        ['assets/works/unity/u_iso.jpg', { en: 'Courtyard model: cables from the balcony to the central ring', sk: 'Model nádvoria: lanká z balkóna do stredového kruhu' }],
        ['assets/works/unity/u_iso_popis.jpg', { en: 'What goes where (labels in Slovak)', sk: 'Čo je kde' }],
        ['assets/works/unity/u_plan.jpg', { en: 'Plan: 12 hoses, 4 projectors (P), 4 speakers (R)', sk: 'Pôdorys: 12 hadíc, 4 projektory (P), 4 reproduktory (R)' }],
        ['assets/works/unity/u_flow.jpg', { en: 'Signal flow: phones → Wi-Fi → app → music → sound, hoses, statue', sk: 'Signálová cesta: telefóny → Wi-Fi → appka → hudba → zvuk, hadice, socha' }],
      ],
      video: '',
    },
    // zdroj: avfx.sk/02-projekty/bakalarsky-projekt-0 (bakalársky projekt, AVFX FTF VŠMU)
    mmb: {
      owner: 'mato', title: 'TIGH x VŠMU',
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
