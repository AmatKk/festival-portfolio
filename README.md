# Festival portfólio – Martin Valentko & Adam Zvolenský

Spoločné portfólio ako nočný 3D festival v prehliadači (three.js, bez build kroku).

- **Úvod:** kolmý pohľad zhora (90°). „Vstúpiť“ alebo scroll spustí prelet nad davom až na koniec móla.
- **Prechádzka:** scroll posúva kameru dozadu uličkou, myš otáča pohľad k bočným stageom (±52°). Na mobile vodorovný ťah otáča a zvislý posúva.
- **Priblíženie práce:** klik (ťuk) na LED s prácou (bočné stage aj práce na hlavnom stagei) pomaly priletí pred obrazovku a otvorí stránku projektu (`js/project.js`). Na prvej obrazovke je LED, scrollom sa vysunú informácie (texty, údaje a galéria sú v `content.js` → `works`). Späť: „✕ Späť na festival“ hore vpravo, Esc alebo tlačidlo Späť v prehliadači. Projekt má vlastnú adresu `?focus=<id>`, dá sa poslať ďalej.
- **Pokojná kamera:** otáčanie má strop 16°/s. Pohyb uličkou ide hneď za scrollom (aj rýchlo) a keď prestaneš scrollovať, do ~0,3 s zastane. Veľmi rýchle pohyby myši sa ignorujú, kamera počká, kým myš zastane. Keď je kurzor nad LED s prácou, kamera zastane. Na opačnú stranu sa kamera otočí, až keď kurzor prejde cez stred stránky (`mouseHoldSide`). Všetko sa ladí v `js/config.js` (`maxTurnSpeed`, `mouseFastSpeed`, `mouseSettle`, `moveSmooth`, `maxMoveSpeed`, `focusFill`, `focusDuration`).
- **Hlavný stage „Kryštál“:** na LED paneloch sme my dvaja, skilly a dve práce.
- **Bočné stage:** na každom je jedna práca.
- **Nádvorie MMB:** reálny 3D sken a projekcia presne z miesta, odkiaľ sa reálne premietalo.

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
| Texty na LED, mená, skilly, práce a ich poradie na stageoch | `js/content.js` |
| Obrázky prác a fotky | `assets/works/`, `assets/people/` (cestu zapíš do `content.js`) |
| Farby, sila svetiel/bloomu, hustota davu, trasa a citlivosť kamery | `js/config.js` |
| Rozmiestnenie areálu (stromy, stany, bary, bočné stage, MMB…) | `js/layout.json` |
| Tvar hlavného stageu | `js/world/mainStage.js` |
| Bočné stage | `js/world/sideStages.js` |
| Nádvorie MMB (sken, projektor, kapela) | `js/world/mmb.js` + `assets/models/`, `assets/proj/` (pri výmene `mmb_scan.glb` prepíš `glb_bytes` v `js/mmb_info.json` na novú veľkosť súboru, inak bude zle ukazovať načítavací pás) |
| Okolie (stany, bary, lampy, girlandy…) | `js/world/props.js` |
| Dav | `js/world/crowd.js` |
| Obloha, hmla, zem | `js/world/environment.js` |
| Kamera a ovládanie | `js/rig.js` |

### Súradnice v `layout.json`

- Hodnoty sú v metroch.
- `x` ide doprava, `y` smerom k hlavnému stageu. Hrana decku je na `y = 372`.
- Uhol `a` je natočenie pri pohľade zhora (v radiánoch).
- Layout pochádza z pohľadu zhora „variant A“ a dá sa ďalej upravovať.

### Pravidlá dizajnu (dohodnuté)

- Žiadne svetlo nesmie prekrývať LED. Beamy idú len nahor alebo do davu, nikdy cez obraz.
- Text je vždy vnútri jedného LED panelu. Keď je dlhý, sám sa zmenší (`js/world/led.js`).
- Beamy majú najviac polovičnú intenzitu (`beamOpacity` v `config.js`).

## Ladenie kamery cez URL

| Parameter | Čo urobí |
|---|---|
| `?skip=1` | preskočí úvod |
| `?p=0.5` | pozícia v uličke (0 = koniec móla, 1 = koniec uličky) |
| `?p=0.72&yaw=0.62` | pozícia + otočenie (−1…1, kladné = doprava) |
| `?fly=0.4` | zmrazený prelet |
| `?focus=unity` | hneď priblížená práca (id z `content.js`) |
| `?cam=60,2.5,100&look=88,9,128` | voľná kamera `x,výška,y` → cieľ `x,výška,y` |

Udalosť `festival:progress` (na `window`, `detail.p` = 0…1) sa vysiela pri scrolle. Pripravená je na ohňostroj za hlavným stageom.

## Zverejnenie

Stránka beží na GitHub Pages z vetvy `main` (root). Každý push na `main` sa do minúty prejaví na webe a nič netreba buildovať.

## Plánované

- [ ] Ohňostroj za hlavným stageom naviazaný na scroll (simulácia z Blenderu, Maťo).
- [ ] Reálne modely stageov a svetiel (Maťo).
- [ ] Popisy prác.
- [ ] Fotka Adama: `TODO(Adam)` v `js/content.js`.
- [ ] Doladiť pohľad zhora priamo v 3D.

## Licencie a kredity

- three.js (MIT), `vendor/three/LICENSE`.
- Fotky z akcií a projekcie na MMB patria autorom. Pred zverejnením doplniť kredity.
