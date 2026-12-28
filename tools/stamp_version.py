"""Verziovanie súborov proti vyrovnávacej pamäti prehliadača (GitHub Pages: max-age 600, moduly ešte dlhšie).

Spusti pred každým commitom/pushom:  python tools/stamp_version.py
Do index.html zapíše ku každému JS modulu, CSS a dátam krátky hash obsahu (?v=...).
Zmenený súbor tak dostane novú adresu a prehliadač si ho stiahne znova; nezmenené ostanú v cache.
- JS moduly: cez import mapu (URL kľúče "./js/x.js" -> "./js/x.js?v=hash"), main.js priamo v <script>.
- JSON a sken MMB: window.__V {cesta: hash}, číta to util.js -> ver().
"""
import hashlib, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
h = lambda p: hashlib.sha1((ROOT / p).read_bytes()).hexdigest()[:8]
rel = lambda p: p.relative_to(ROOT).as_posix()

js = sorted(rel(p) for p in (ROOT / 'js').rglob('*.js'))
data = sorted(rel(p) for p in (ROOT / 'js').glob('*.json')) + ['assets/models/mmb_scan.glb', 'assets/models/unity.glb', 'assets/models/two_face.glb', 'assets/proj/mmb_mapping.mp4', 'assets/proj/mmb_mapping.webm', 'assets/proj/fireworks_plate.mp4', 'assets/proj/fireworks_plate.webm']

idx = ROOT / 'index.html'
s = idx.read_text(encoding='utf-8')

imap = {"three": "./vendor/three/build/three.module.js", "three/addons/": "./vendor/three/examples/jsm/"}
imap.update({f"./{p}": f"./{p}?v={h(p)}" for p in js if p != 'js/main.js'})
block = '<script type="importmap">\n' + json.dumps({"imports": imap}, indent=1) + '\n</script>'
s, n = re.subn(r'<script type="importmap">.*?</script>', lambda m: block, s, flags=re.S)
assert n == 1, 'importmap sa nenašla'

vmap = '<script>window.__V = ' + json.dumps({p: h(p) for p in data}) + ';</script>'
if '<script>window.__V' in s:
    s = re.sub(r'<script>window\.__V = .*?;</script>', lambda m: vmap, s)
else:
    s = s.replace('<script type="importmap">', vmap + '\n<script type="importmap">', 1)

s, n = re.subn(r'href="css/style\.css(\?v=\w+)?"', f'href="css/style.css?v={h("css/style.css")}"', s); assert n == 1
s, n = re.subn(r'src="js/main\.js(\?v=\w+)?"', f'src="js/main.js?v={h("js/main.js")}"', s); assert n == 1
idx.write_text(s, encoding='utf-8')
# demo UNITY: vlastné stránky so skriptami bez importmapy
for page in ('unity/index.html', 'unity/m/index.html'):
    f = ROOT / page
    f.write_text(re.sub(r'(<script src=")([^"?]+)(?:\?v=\w+)?"', lambda m: f'{m[1]}{m[2]}?v={h((f.parent / m[2]).resolve().relative_to(ROOT))}"', f.read_text(encoding='utf-8')), encoding='utf-8')
print(f'index.html: {len(js)} modulov, {len(data)} dát, css + main.js zverziované')
