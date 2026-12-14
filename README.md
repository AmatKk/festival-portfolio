# Festival portfólio – Martin Valentko & Adam Zvolenský

Spoločné portfólio ako nočný 3D festival v prehliadači (three.js, bez build kroku).

- **Úvod:** kolmý pohľad zhora (90°). „Enter“ alebo scroll spustí prelet nad davom na hlavný stage.
- **Hlavný stage „Kryštál“** je postavený 1:1 podľa referencie `site/img/v3_main_V3.jpg`. Kryštály a hroty sú v `js/world/mainStage.js` zadané v pixeloch fotky a prepočítané cez kameru hlavného záberu (`config.js` → `camera.home`). Hlavná LED je rozdelená: vľavo Martin, vpravo Adam. Klik na ňu ju priblíži („O nás“).
- **Pohyb:** voľný pohyb scrollom a myšou už nie je. Kamera stojí na zastávkach:
  - z hlavného stageu vedú šípky **vľavo** na Martinove práce, **vpravo** na Adamove a **dole** na spoločné;
  - v rade sa pokračuje rovnakým smerom, späť sa ide opačnou šípkou;
  - na konci radu sa kamera len pruží.
  - Ovládanie: šípky na obrazovke aj na klávesnici, potiahnutie na mobile, klik na LED. Esc alebo Home vráti kameru na hlavný stage.
- **Presun:** švih s oblúkom nad davom, náklonom do zákruty a rozšírením záberu. Na konci kamera prekmitne, trochu sa vráti a dosadne. Ladí sa v `config.js` → `camera.travel`. Pri `prefers-reduced-motion` ide len krátky plynulý presun.
- **Horná lišta:**
  - v strede je Hlavný stage;
  - naľavo sú Martinove práce, napravo Adamove a pod tým spoločné;
  - aktuálna zastávka je zvýraznená a zvýraznenie sa pri zmene natiahne a cvakne;
  - klik na položku presunie kameru priamo tam.
- **Jazyk:** predvolená je angličtina, slovenčina sa zapína lineart vlajkou vľavo hore. Voľba sa pamätá, dá sa zadať aj cez `?lang=sk`. Texty sú v `content.js` ako `{ en, sk }`, texty rozhrania v `js/i18n.js`.
- **Stránka projektu:** keď kamera dorazí k práci, okolie sa stlmí a vľavo dole je „About the project“. Scrollom sa vysunú texty, údaje a galéria (`js/project.js`). Každá zastávka má vlastnú adresu `?w=<id>` a funguje aj tlačidlo Späť v prehliadači.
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
| Texty na LED (aj EN/SK), mená, skilly, práce, kto ich robil (`owner`) a poradie (`order`) | `js/content.js` |
| Miesta stageov pre práce (sloty vľavo/vpravo/dole) | `js/config.js` → `slots` |
| Texty rozhrania (lišta, šípky, tlačidlá) | `js/i18n.js` |
| Horná lišta, šípky, prepínač jazyka | `js/ui.js` |
| Obrázky prác a fotky | `assets/works/`, `assets/people/` (cestu zapíš do `content.js`) |
| Farby, sila svetiel/bloomu, hustota davu, trasa a citlivosť kamery | `js/config.js` |
| Rozmiestnenie areálu (stromy, stany, bary, bočné stage, MMB…) | `js/layout.json` |
| Tvar hlavného stageu | `js/world/mainStage.js` |
| Bočné stage | `js/world/sideStages.js` |
| Nádvorie MMB (sken, projektor, kapela) | `js/world/mmb.js` + `assets/models/`, `assets/proj/` (pri výmene `mmb_scan.glb` prepíš `glb_bytes` v `js/mmb_info.json` na novú veľkosť súboru, inak bude zle ukazovať načítavací pás) |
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

Stránka beží na GitHub Pages z vetvy `main` (root). Každý push na `main` sa do minúty prejaví na webe a nič netreba buildovať.

## Plánované

- [ ] Ohňostroj za hlavným stageom (simulácia z Blenderu, Maťo). Scroll už nehýbe kamerou, preto väzbu treba vymyslieť nanovo, napríklad pri príchode na hlavný stage.
- [ ] Reálne modely stageov a svetiel (Maťo).
- [ ] Popisy prác, Adamove práce (teraz Project 01–03 s lorem ipsum), info a fotky na hlavnej LED.
- [ ] Fotka Adama: `TODO(Adam)` v `js/content.js`.
- [ ] Doladiť pohľad zhora priamo v 3D.

## Licencie a kredity

- three.js (MIT), `vendor/three/LICENSE`.
- Fotky z akcií a projekcie na MMB patria autorom. Pred zverejnením doplniť kredity.
