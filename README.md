# Festival portfólio – Martin Valentko & Adam Zvolenský

Spoločné portfólio ako nočný 3D festival v prehliadači (three.js, bez build kroku).

- **Úvod:** kolmý pohľad zhora (90°). „Enter“ alebo scroll spustí prelet nad davom na hlavný stage.
- **Hlavný stage „Kryštál“** je postavený 1:1 podľa referencie `site/img/v3_main_V3.jpg`. Kryštály a hroty sú v `js/world/mainStage.js` zadané v pixeloch fotky a prepočítané cez kameru hlavného záberu (`config.js` → `camera.home`). Hlavná LED je rozdelená: vľavo Martin, vpravo Adam. Klik na ňu ju priblíži („O nás“).
- **Hlavný stage „Two-Face“ (návrh Adam, `js/world/twoFace.js`)** nahrádza Kryštál. Vľavo čistá strana (Martin), vpravo spálená (Adam). Pôdorys je V: DJ vzadu v strede, ramená idú k publiku, dav stojí vo V, žiadne mólo. Miesta stĺpov a LED: `twoFace.js` → `POSTS`, `LED`; stred a záber: `config.js` → `twoFace`; obsah disku: `led.js` → `drawDisc`. Späť na Kryštál: `config.js` → `mainStage: 'kristal'`. Model `assets/models/two_face.glb` je export zo StageCraftu.
- **Rozloženie:** práce stoja v jednom rade s hlavným stageom, aby kamera nelietala po celom areáli.
  - Martinove práce sú naľavo od hlavného stageu (prvé je nádvorie MMB), Adamove napravo.
  - Spoločné práce sú na druhej strane davu a pozerajú sa čelom na hlavný stage a rad prác. Ich poradie v `content.js` je zľava doprava tak, ako ich vidíš z miesta pred nimi. Šípky aj lišta preto idú rovnakým smerom ako kamera.
  - Miesta sú v `config.js` → `slots`, MMB má vlastné miesto `config.js` → `mmb`.
- **Pohyb:** kamera stojí na zastávkach.
  - Z hlavného stageu vedú šípky **vľavo** na Martinove práce, **vpravo** na Adamove a **dole** na spoločné.
  - V rade sa pokračuje rovnakým smerom, späť sa ide opačnou šípkou. Na konci radu sa kamera len pruží.
  - Ovládanie: šípky na obrazovke aj na klávesnici, potiahnutie na mobile, klik na LED. Esc alebo Home vráti kameru na hlavný stage.
- **Priblíženie pri práci:** koliesko (na mobile roztiahnutie prstov) priblíži stage a pohyb myšou okolo neho otáča pohľad. Klávesy +/− robia to isté. Ladí sa v `config.js` → `camera.zoom`.
- **Presun:** postavený podľa toho, ako animátori kamery robia prekmit v grafe kriviek.
  - Je len jeden malý prekmit (~1 % dráhy, 0,25–1,6 m) a potom dosadnutie s plochnúcou krivkou, bez návratu pod cieľ.
  - Otočenie kamery ide o kúsok za polohou (prekryv kanálov), takže pohyb má váhu.
  - Pri bočnom presune sa pohľad mierne predbieha do smeru pohybu a kamera sa nakloní do zákruty.
  - Nad davom je len nízky oblúk (najviac 7 m).
  - Ladí sa v `config.js` → `camera.travel`. Pri `prefers-reduced-motion` ide len krátky plynulý presun.
- **Horná lišta:**
  - **MAIN STAGE** stojí pevne v strede. Je vždy orámovaný akcentom a keď na ňom stojíš, je plný.
  - Práce sú v troch samostatných posuvných pruhoch: Martin vľavo, Adam vpravo, spoločné o riadok nižšie.
  - Keď stojíš na práci ďalej od Main stage, jej pruh sa odroluje tak, aby bola hneď pri Main stage. Práce medzi nimi zajdú pod Main stage. Spoločné sa centrujú (`syncLists` v `js/ui.js`).
  - Pruhy sa dajú posúvať aj kolieskom alebo ťahaním myšou. Klik na položku presunie kameru priamo tam.
- **Vlajky a Drone view (vľavo hore):** vlajky jazyka sú hore, pod nimi Drone view (v úvode na jeho mieste logo), obe rovnako široké. Drone view vráti pohľad zhora z úvodu. Po obnovení stránky (F5) začne stránka vždy tu; odkazy s `?w=` fungujú ďalej.
- **Mapa festivalu (vpravo hore, `js/map.js`):** pôdorys areálu ako na mapách Pohody či Szigetu, kreslený zo skutočného `layout.json` a `config.js` (stage, chodníky, stánky, kemp, atrakcie). Stage prác sú očíslované a farebne podľa autora, vpravo je legenda. Klik na špendlík alebo položku legendy zavrie mapu a kamera tam preletí (aj priamo z úvodu). Koliesko alebo dva prsty približujú, ťahaním sa posúva. Značka „Tu si“ ukazuje polohu a smer kamery. Kým je mapa otvorená, 3D sa nekreslí.
- **Scroll do projektu:** pri práci scroll nahor najprv približuje. Keď je celkom priblížené a scrolluje sa ďalej, tlačidlo „About the project“ sa zľava naplní a otvorí sa stránka projektu (`rig.js` → `DIVE`, udalosti `festival:overscroll` a `festival:dive`).
- **Šípky na susedné práce** sú v sklenenom rámčeku s oranžovým okrajom, nízko nad davom.
- **Nekonečná stena projektov (`js/world/wall.js`):** krajné LED hlavného stageu ukazujú mriežku dlaždíc so všetkými prácami a fotkami z galérií (podľa „Infinite gallery“). Jedna periodická textúra sa opakuje na GPU a posúva cez `texture.offset`: pomaly sama, za kurzorom pri ťahaní, so zotrvačnosťou. Klik na dlaždicu bez ťahania presunie kameru k tej práci.
- **UNITY nádvorie (`js/world/unity.js`, `assets/models/unity.glb`):** model nádvoria Mirbachovho paláca stojí v rade spoločných prác na mieste x 40 (`config.js` → `unity`). GLB pripravuje `_build/unity3d/build_unity_glb.py` zo zdrojového modelu: zlúči 622 objektov podľa materiálu na 15, vynechá LED_Strip proxy z MVR a kvantuje (KHR_mesh_quantization), z 20,6 na 10,4 MB (po `tools/pack_glb.mjs` 3,6 MB). Predná stena je odrezaná (`CUT_Z`), LED vetvy pulzujú od koreňov po konce. Texty a obrázky na stránke projektu sú z technického ridera (bez rozpočtu a grantov). Text projektu môže mať medzititulky `{ h: 1, en, sk }`.
- **Rýchlosť (`js/world/quality.js`):** pomalý stroj dostane sám nižšie rozlíšenie 3D, redší dav, menej svetiel, UI bez rozmazania a bez automatického ohňostroja. Test: `?q=0` (plná kvalita) až `?q=3` (najslabší stroj). Nádvoria MMB a UNITY sa sťahujú až po otvorení webu (`main.js` → `loadCourtyard`). Telefón (`util.js` → `PHONE`) začína na stupni 2, video projekcie MMB stiahne až cestou na MMB a textúru skenu zmenší na 2048 px.
- **About the project / About us** je v strede dole. Na stránke projektu sa šípkou hore vpravo dole vrátiš na 3D.
- **Detail hlavnej LED (klik na ňu):** ľavým tlačidlom myši (na mobile prstom) sa ťahá po celej stene lediek, kolieskom sa približuje. Vľavo dole je „About us“ s panelom o oboch (fotka, rola, text, skilly z `content.js` → `people`).
- **Jazyk:** predvolená je angličtina, slovenčina sa zapína lineart vlajkou vpravo hore. Voľba sa pamätá, dá sa zadať aj cez `?lang=sk`. Texty sú v `content.js` ako `{ en, sk }`, texty rozhrania v `js/i18n.js` a `js/ui.js`.
- **Projekt:** keď kamera dorazí k práci, okolie sa stlmí a vľavo dole je „About the project“.
  - Klik „odroluje“ 3D ako shrinking hero: obraz sa zmenší do zaobleného rámu a odíde hore, spod neho príde stránka projektu (`js/detail.js`). Scroll späť hore, ✕ alebo Esc vráti 3D. Kým je 3D celé schované, nevykresľuje sa (`window.__pause3d`).
  - Rozloženie podľa inšpirácie „Hiveform – Nectar“ v našej estetike. Scéna 1440×900 (`--s`) obsahuje obrie dvojdielne slovo (názov rozdelený ako NEC/TAR), oblúk s hlavným obrázkom a matné sklo s číslom práce. Rohové UI (`--u`) tvorí zoznam prác v rade, koľajnica 001–00N, karta s menom a 3 údajmi, prepínač jazyka, „scroll down“ a karta WATCH/GALLERY v rohu. Nižšie nasleduje text, odkazy a galéria.
  - Panel „About us“ pri hlavnej LED ostáva vysúvací (`js/project.js`).
- **Nádvorie MMB:** celý reálny 3D sken bez orezania (aj s vežou), pohľad presne z balkóna, odkiaľ sa reálne premietalo, len so širším objektívom.
  - Na štíte beží 99 s slučka (`assets/proj/mmb_mapping.mp4` a `.webm`): skutočné rendre AH a TTDMT, AI klipy pre fasádu (Matro_Ai) a abstraktné farebné úseky (špirála, plazma, fraktál). Skladá ju `_build/mmb3d/build_projection_loop.py`, biely úsek D je vynechaný. Obraz je orezaný maskou len na prednú stenu štítu (`PROJ.outline`, test `?projtest` vysvieti masku na bielo). Obraz siaha od vrcholu štítu po vrch dverí (`PROJ.down` v `js/world/mmb.js`).
  - Veža je nasvietená zdola teplým svetlom a nádvorie má jemné svetlo zhora, aby nebolo úplne tmavé.
  - Balkón leží na tej istej priamke a v tej istej výške ako kamery všetkých stageov v rade (`config.js` → `camera.row`). Presun medzi radnicou a susedmi je preto čisto do strany, bez stúpania a bez pohybu dopredu či dozadu.
  - Celé zadné krídlo aj s balkónom je zo skenu vyrezané (všetko do 1,4 m pred kamerou, `CUT` v `js/world/mmb.js`). Zvonka je tak nádvorie otvorené do festivalu.
  - Veža nemá v skene spodok, preto pod ňou stojí doplnená omietnutá šachta až po zem.
  - Z miesta mimo radu (hlavný stage, spoločné práce) kamera najprv dôjde na priamku vedľa radnice a dovnútra ide bokom (`lane` v `js/rig.js`).
  - Osvetlenie je mäkké a bez viditeľných zdrojov.
  - Projektor mimo obrazu nesvieti (three.js by tam inak svietil bielou).
  - Sken sa exportuje skriptom `_build/mmb3d/export_mmb_raw.py`.
  - Texty a fotky sú z avfx.sk (bakalársky projekt), fotky sú v `assets/works/mmb/`.
- **Hlavný stage:** rampa so svetlami a lišta s beamami sú tesne nad ledkami, nič nevisí vysoko vo vzduchu. Kryštály sú zatiaľ vypnuté (`SHOW_GEMS` v `js/world/mainStage.js`), kým nepríde stage postavený v Depence.

## Spustenie lokálne

Stránka sa musí otvoriť cez lokálny server, nie dvojklikom na `index.html`, pretože prehliadač inak nenačíta moduly.

```bash
# v priečinku repa
python -m http.server 8000
# potom otvor http://localhost:8000
```

Ďalšie možnosti sú `npx serve` alebo rozšírenie **Live Server** vo VS Code (pravý klik na `index.html` → Open with Live Server).

## Čo kde upraviť

| Čo | Súbor |
|---|---|
| Texty na LED (aj EN/SK), mená, skilly, práce, kto ich robil (`owner`) a poradie (`order`) | `js/content.js` |
| Miesta stageov pre práce (rad vľavo/vpravo, spoločné oproti) a MMB | `js/config.js` → `slots`, `mmb` |
| Texty rozhrania (lišta, šípky, tlačidlá) | `js/i18n.js` |
| Horná lišta, šípky, Up, prepínač jazyka, rada k zoomu | `js/ui.js` |
| Obrázky prác a fotky | `assets/works/`, `assets/people/` (cestu zapíš do `content.js`) |
| Farby, sila svetiel/bloomu, hustota davu, trasa a citlivosť kamery | `js/config.js` |
| Rozmiestnenie areálu (stromy, stany, bary, bočné stage, MMB…) | `js/layout.json` |
| Tvar hlavného stageu | `js/world/mainStage.js` |
| Bočné stage | `js/world/sideStages.js` |
| Nádvorie MMB (sken, projektor, kapela) | `js/world/mmb.js` + `assets/models/`, `assets/proj/` (nový export modelu najprv zbaľ cez `tools/pack_glb.mjs`) |
| Okolie (stany, bary, lampy, girlandy…) | `js/world/props.js` |
| Dav | `js/world/crowd.js` |
| Obloha, hmla, zem | `js/world/environment.js` |
| Kamera, zastávky a presuny | `js/rig.js` |

### Súradnice v `layout.json`

- Hodnoty sú v metroch.
- `x` ide doprava, `y` smerom k hlavnému stageu. Hrana decku je na `y = 372`.
- Uhol `a` je natočenie pri pohľade zhora (v radiánoch).
- Layout pochádza z pohľadu zhora „variant A“ a dá sa ďalej upravovať.

### Pravidlá dizajnu (dohodnuté)

- Žiadne svetlo nesmie prekrývať LED. Beamy idú len nahor alebo do davu, nikdy cez obraz.
- Text je vždy vnútri jedného LED panelu. Keď je dlhý, sám sa zmenší (`js/world/led.js`).
- Beamy majú najviac polovičnú intenzitu (`beamOpacity` v `config.js`).

## Ladenie cez URL

| Parameter | Čo urobí |
|---|---|
| `?skip=1` | preskočí úvod a začne na hlavnom stagei |
| `?w=unity` | začne hneď pri práci (id z `content.js`), `?w=about` pri hlavnej LED |
| `?lang=sk` | slovenčina |
| `?fly=0.4` | zmrazený prelet |
| `?cam=60,2.5,100&look=88,9,128` | voľná kamera `x,výška,y` → cieľ `x,výška,y` |

## Zverejnenie

**Pred každým pushom spusti `python tools/stamp_version.py`.** Skript zapíše do `index.html` ku každému JS modulu, CSS, JSON a skenu MMB hash obsahu (`?v=…`). Zmenené súbory tak dostanú novú adresu a návštevník nedostane starú verziu z cache. GitHub Pages necháva súbory v cache 10 minút a moduly prehliadač drží aj dlhšie. Samotný `index.html` sa môže ešte do 10 minút zobrazovať starý.


Stránka beží na GitHub Pages z vetvy `main` (root). Každý push na `main` sa do minúty prejaví na webe a nič netreba buildovať.

## Plánované

- [ ] Ohňostroj za hlavným stageom (simulácia z Blenderu, Maťo). Scroll už nehýbe kamerou, preto väzbu treba vymyslieť nanovo, napríklad pri príchode na hlavný stage.
- [ ] Reálne modely stageov a svetiel (Maťo).
- [ ] Popisy prác, Adamove práce (teraz Project 01–03 s lorem ipsum), info a fotky na hlavnej LED.
- [x] Fotka Adama.
- [ ] Čo ešte chýba od Adama: [TODO_ADAM.md](TODO_ADAM.md).
- [ ] Doladiť pohľad zhora priamo v 3D.

## Licencie a kredity

- three.js (MIT), `vendor/three/LICENSE`.
- Fotky z akcií a projekcie na MMB patria autorom. Pred zverejnením doplniť kredity.
