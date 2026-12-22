# TODO Adam

Všetko sa upravuje v `js/content.js`, obrázky idú do `assets/`. Keď niečo dokončíš, prepíš `[ ]` na `[x]`.

## Hotové

- [x] Bio (EN/SK)
- [x] Rola: „technika · svetlo · signál“
- [x] Profilová fotka

## O tebe (`people` → `adam`)

- [ ] **3 ďalšie fotky** (`photos`): ulož ich do `assets/people/` a namiesto `null` napíš cestu, napr. `'assets/people/adam_2.jpg'`.
- [x] **3 zručnosti** (`skills.items`): QTAKE · DIT, Wireless video, VFX supervision.
- [ ] Skontrolovať ostatných päť zručností, či sedia.
- [ ] **Text na páse** (`strip`, EN/SK): teraz „LOREM IPSUM · DOLOR“. Martin tam má „BIELA NOC 2023 – 2025“.

## Tvoje práce (`works` → `adam1`, `adam2`, `adam3`)

Teraz sú to Project 01 – 03 s výplňovým textom.

- [ ] Project 01
- [ ] Project 02
- [ ] Project 03

Ku každej práci treba:

- názov a podnadpis (`title`, `sub`), EN aj SK
- hlavný obrázok na LED (`image`), najlepšie na šírku, uložený v `assets/works/`
- typ, rok, rola a nástroje (`meta`); prázdne riadky sa na webe nezobrazia
- popis (`text`), EN aj SK
- voliteľne galéria (`gallery`) a odkaz na video (`video`)

Ako vzor vyplnenej práce si pozri `unity` v tom istom súbore.

## Spolu s Martinom

- [ ] UNITY: skontrolovať texty, hlavne časť o technike, svetle a signálovej ceste
- [ ] Spoločný 02 a Spoločný 03: vybrať práce a doplniť ich

## Pred pushom

1. `git pull`
2. `python tools/stamp_version.py`, inak môžu návštevníci vidieť starú verziu z cache
3. commit a `git push`; zmena ide z vetvy `main` rovno na živý web
