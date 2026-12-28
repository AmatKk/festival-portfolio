# UNITY – demo na klauzúry

Živé: https://amatkk.github.io/festival-portfolio/unity/ (z portfólia: UNITY → „Spustiť demo“)

1. Otvor stránku na počítači pri plátne a klikni **Spustiť hudbu** (prehliadač inak zvuk nepustí). Prepne sa na celú obrazovku.
2. Ľudia naskenujú QR kód. Stačí im hocijaká Wi-Fi alebo dáta.
3. Ťuknutie = krátky tón, držanie = ťahavý tón. Jednoduchá hudba hrá aj vtedy, keď nie je pripojený nikto, a s ľuďmi pribúdajú vrstvy.

Skúška bez mobilu: klávesy **1–8** (ťuknúť alebo držať). Lokálne: `python -m http.server 8000` v koreni webu, potom `http://localhost:8000/unity/`.

| Súbor | Čo robí |
|---|---|
| `index.html`, `platno.js` | plátno: QR, počet ľudí, obraz v pixeloch, výstup pre Astery (`?live=1`) |
| `zvuk.js` | hudba a tóny; tu sa mení, od koľkých ľudí sa pridá ktorá vrstva |
| `m/` | mobil |
| `spojenie.js` | spojenie mobil ↔ plátno, zatiaľ cez verejný MQTT server (HiveMQ, záloha EMQX) |
| `qrcode.js` | qrcode-generator 2.0.4, Kazuhiko Arase, licencia MIT |
| `hudba/` | dočasná AI hudba, len na klauzúry |
| `font/` | Barlow, licencia OFL (`font/LICENSE`) |

Verejný server je len na skúšky: nemá záruku a kto pozná kód z QR, môže do miestnosti posielať. Neposiela sa nič osobné, len náhodné číslo telefónu a „stlačil / pustil“. Na klauzúrach ho má nahradiť Adamov relay, mení sa len `spojenie.js`.
