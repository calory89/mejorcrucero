#!/usr/bin/env python3
"""Construye src/data/gallery.json a partir de las descargas de Wikimedia Commons y Flickr (vía Openverse).

Entrada: un directorio con c/<slug>.json.gz (Commons: categoría del barco + búsqueda) y o/<slug>.json.gz (Openverse/Flickr).
Solo se guardan fotos con licencia libre (CC BY, CC BY-SA, CC0, dominio público), con autor y enlace a la original.
Formato por foto: [thumb, grande, w, h, zona, título, autor, licencia, página de origen, url de la licencia]
Uso: python3 tools/gallery_build.py /tmp/galdl
"""
import gzip, html, json, os, re, sys, unicodedata, urllib.parse
from collections import Counter, defaultdict

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/galdl'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ships = json.load(open(os.path.join(ROOT, 'dist/data/ships.json')))
photos = json.load(open(os.path.join(ROOT, 'src/data/photos.json')))

def fold(t): return ''.join(c for c in unicodedata.normalize('NFD', t or '') if unicodedata.category(c) != 'Mn').lower()
def norm(s): return re.sub(r'[^a-z0-9]+', ' ', fold(s)).strip()

ZONES = [
    ('gimnasio', r'\b(gym|gymnasium|fitness|gimnasio|fitnessstudio|fitness ?center|fitness ?centre|workout|treadmill)'),
    ('spa', r'\b(spa|sauna|thermal suite|thalasso|massage|wellness|hammam|relaxation room)\b'),
    ('restaurante', r'(restaurant|ristorante|dining|dinning|dinner|buffet|windjammer caf|steakhouse|steak house|sushi|pizzeria|galley|speisesaal|trattoria|bistro|brasserie|\bgrill\b|marktrestaurant|food hall|eatery|teppanyaki|comedor|\bmdr\b)'),
    ('bar', r'(\bbar\b(?! harbou?r)|\bbars\b|lounge|\bpub\b|\bcafe\b|cafe\b|coffee|starbucks|cocktail|brewery|tavern|central perk)'),
    ('piscina', r'(\bpool|piscina|jacuzzi|whirlpool|hot ?tub|aqua ?park|water ?park|waterslide|water ?slide|splash|\blido\b|solarium|beach club|swimming|infinity pool)'),
    ('camarote', r'(cabin|stateroom|\bsuite|kabine|camarote|cabina|balcony room|inside room|bedroom|bathroom|veranda)'),
    ('teatro', r'(theat|teatro|showroom|show lounge|auditorium|\bstage\b|aqua ?show|cinema|movie)'),
    ('ocio', r'(casino|nightclub|night club|\bdisco\b|arcade|kids ?club|kids\' club|youth club|bowling|laser tag|escape room|karaoke|bumper car|go.?kart)'),
    ('deporte', r'(climbing wall|rock wall|rock climbing|flowrider|surf sim|zip ?line|ropes course|mini ?golf|basketball|sports? court|jogging|running track|ice rink|ice skating|ifly|north star|ripcord|sky ?pad|water ?coaster|bionic bar|race ?track)'),
    ('zonas comunes', r'(atrium|atrio|lobby|promenade|central park|boardwalk|staircase|stairway|grand stair|library|biblioteca|\bshops?\b|boutique|piazza|galleria|corridor|hallway|interior|innenraum|inside|reception|observation lounge|conservatory|art gallery|\bart\b|chapel|elevator)'),
    ('puente', r'(\bbridge\b|wheelhouse|navigation bridge|kommandobr)'),
    ('cubierta', r'(\bdeck\b|sun ?deck|top ?deck|sundeck|open deck|upper deck|funnel|lifeboat|helideck|\bstern\b)'),
]
ZR = [(z, re.compile(r, re.I)) for z, r in ZONES]
BAD = re.compile(r'(\bmodel\b|modell|maqueta|\blogo\b|postcard|postkarte|ticket|\bmap\b|deck ?plan|\bplan\b|diagram|drawing|\bcoin\b|stamp|brochure|screenshot|\bpatch\b|badge|uniform|\bmenu\b|selfie|people|portrait|wedding|\bme\b|\bus\b|family|wife|husband|kids\b|baby|girl|boy)', re.I)
FREE = re.compile(r'^(cc[ -]?by(?!.*\bnc\b)(?!.*\bnd\b)|cc0|public domain|pd\b|pd-)', re.I)
CAPS = {'exterior': 5, 'cubierta': 3, 'puente': 1, 'zonas comunes': 5}
MAXN = 24
GENERIC_EXTRA = {'star-princess', 'sun-princess', 'legend-of-the-seas', 'rotterdam', 'queen-elizabeth', 'royal-princess', 'island-princess', 'coral-princess', 'sky-princess', 'regal-princess', 'crown-princess', 'grand-princess', 'queen-anne', 'queen-victoria', 'star-pride', 'norwegian-star', 'norwegian-sun', 'norwegian-spirit', 'viking-star', 'viking-sky', 'wind-star', 'silver-cloud', 'star-flyer', 'sea-cloud-ii', 'paul-gauguin', 'richard-with', 'kong-harald', 'pride-of-america', 'disney-magic', 'spirit-of-discovery', 'spirit-of-adventure', 'crystal-symphony', 'world-navigator', 'explorer-of-the-seas', 'star-legend', 'star-breeze', 'wind-spirit', 'silver-wind', 'europa-2', 'sky'}

def generic(s): return ' ' not in s['name'].strip() or s['slug'] in GENERIC_EXTRA
OTHERS_ALL = sorted({norm(x['name']) for x in ships}, key=len, reverse=True)
PLACEY = re.compile(r'\b(opposite|harbou?r|port of|anchored|moored|departing|arriving|leaving|gondol|tramway|cable car|aerial|panoramio|chantiers|shipyard|werft|construction)\b', re.I)
def zone_of(text):
    if PLACEY.search(text): return 'exterior'
    for z, r in ZR:
        if r.search(text): return z
    return 'exterior'
def name_in(nn, text):
    return re.search(r'(^| )' + re.escape(nn) + r'( |$)', norm(text)) is not None
def clean_title(t, name):
    t = re.sub(r'\.(jpe?g|png|webp|tiff?)$', '', t, flags=re.I).replace('_', ' ')
    t = re.sub(r'\s+', ' ', re.sub(r'\b(IMG|DSC|DSCN|P\d{6,}|\d{6,})\S*', '', t)).strip(' -_,.')
    t = re.sub(r'\s*[\u2014\u2013]\s*', ' - ', t)
    t = re.sub(r'\s*[(\[]\s*$', '', t).strip(' -_,.')
    if t.count('(') > t.count(')'): t = t.rsplit('(', 1)[0].strip(' -_,.')
    return t[:90]
def big(th, w):
    m = re.search(r'/(\d+)px-', th or '')
    if not m: return th
    cur = int(m.group(1))
    for sz in (1280,):
        if (w or 0) > sz and sz > cur: return th.replace('/%dpx-' % cur, '/%dpx-' % sz)
    return th
LIC_FL = {'by': 'CC BY', 'by-sa': 'CC BY-SA', 'cc0': 'CC0', 'pdm': 'Dominio público'}

def load(kind, slug):
    f = os.path.join(SRC, kind, slug + '.json.gz')
    if not os.path.exists(f): return None
    with gzip.open(f, 'rt') as fh: return json.load(fh)

def commons(s):
    d = load('c', s['slug']) or {}
    cat = d.get('cat'); files = d.get('files') or {}
    nn = norm(s['name']); gen = generic(s); catname = cat[9:] if cat else None
    out = []
    for t, v in files.items():
        if not v.get('th') or v.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'): continue
        if not FREE.match(v.get('lic') or ''): continue
        if (v.get('w') or 0) < 800 or (v.get('h') or 0) < 450: continue
        cats = v.get('cats') or []
        title = t[5:]
        if BAD.search(title + ' ' + ' '.join(cats)): continue
        incat = bool(catname) and any(catname in c for c in cats)
        other_ship = any(re.match(r'Category:.+\(ship, \d{4}\)', c) and norm(re.sub(r' \(ship.*', '', c[9:])) == nn and not (catname and catname in c) for c in cats)
        if incat: ok = True
        elif gen: ok = False
        else: ok = name_in(nn, title) and not other_ship and bool(SHIPW.search(fold(title + ' ' + ' '.join(c for c in cats if nn in norm(c)))))
        if not ok: continue
        dy = re.search(r'(1[89]\d\d|20\d\d)', v.get('date') or '')
        if dy and s.get('year') and int(dy.group(1)) < s['year'] - 3 and not incat: continue  # foto anterior al barco: es otro con el mismo nombre
        # zona: el título manda; de las categorías solo valen las de barcos/cruceros (p. ej. "Swimming pools on cruise ships"), nunca las de lugares
        ccat = ' '.join(re.sub(r'(?i)exterior and interior views of|views of', ' ', c[9:]) for c in cats if '(ship,' not in c and re.search(r'(?i)\b(ships?|cruise|aboard|on board)\b', c) and not re.search(r'(?i)windjammer|parade|sail ?\d|regatta|\bin\b [A-Z]', c))
        txt = norm(title)
        if zone_of(txt) == 'exterior': txt = norm(title + ' ' + ccat)
        for o in OTHERS_ALL:
            if o in txt: txt = txt.replace(o, ' ')
        z = zone_of(txt)
        if z in ('cubierta', 'puente') and not name_in(nn, title): continue  # popa o chimenea de otro barco del mismo puerto
        if v.get('page') == (photos.get(s['slug']) or {}).get('page'): continue
        out.append(dict(th=re.sub(r'/960px-', '/500px-', v['th']), lg=big(v['th'], v.get('w')), w=v.get('tw') or 640, h=v.get('thh') or 427, z=z, t=clean_title(title, s['name']), a=re.sub(r'\s*[\u2014\u2013]\s*', ' - ', (v.get('art') or '').strip())[:80], lic=v.get('lic'), page=v.get('page'), licu=v.get('licu') or '', q=(v.get('w') or 0) * (v.get('h') or 0), src='c'))
    return out

def flickr(s):
    d = load('o', s['slug']) or []
    nn = norm(s['name']); out = []
    if generic(s): return out
    seen = set()
    for x in d:
        if x.get('id') in seen: continue
        seen.add(x.get('id'))
        if x.get('license') not in LIC_FL: continue
        title = x.get('title') or ''
        if not name_in(nn, title): continue
        # "Mein Schiff 1" no debe coger "Mein Schiff 10"; name_in ya exige límite de palabra
        if BAD.search(title): continue
        u = x.get('url') or ''
        if 'staticflickr.com' not in u: continue
        w, h = x.get('width') or 1024, x.get('height') or 683
        if w < 800 and h < 800: continue
        th = re.sub(r'_[a-z]\.jpg$', '_z.jpg', u) if re.search(r'_[a-z]\.jpg$', u) else u
        z = zone_of(fold(title))  # solo el título: las etiquetas de Flickr se repiten en todo un álbum
        if z in ('exterior', 'cubierta', 'puente'): continue  # de Flickr solo cogemos interiores; el exterior ya viene de Commons
        lic = LIC_FL[x['license']] + ((' ' + x['license_version']) if x.get('license_version') and x['license'] not in ('cc0', 'pdm') else '')
        out.append(dict(th=th, lg=u, w=640, h=round(640 * h / w), z=z, t=clean_title(title, s['name']), a=(x.get('creator') or '')[:80], lic=lic, page=x.get('foreign_landing_url'), licu=x.get('license_url') or '', q=w * h * 0.8, src='f'))
    return out

SHIPW = re.compile(r'(ship|cruise|vessel|schiff|\bnave\b|crociera|crucero|barco|paquebot|kreuzfahrt|liner|\bms\b|\bmv\b|\bm/s\b)')

OTHERS = sorted({norm(x['name']) for x in ships if ' ' in x['name'].strip()}, key=len, reverse=True)
def names_other(nn, title):
    t = norm(title)
    if nn in t: return False
    return any(re.search(r'(^| )' + re.escape(o) + r'( |$)', t) for o in OTHERS if o != nn)

ORDER = ['exterior', 'piscina', 'restaurante', 'bar', 'camarote', 'teatro', 'zonas comunes', 'ocio', 'deporte', 'gimnasio', 'spa', 'cubierta', 'puente']
res, stats = {}, Counter()
for s in ships:
    nn0 = norm(s['name'])
    cand = [c for c in commons(s) + flickr(s) if not names_other(nn0, c['t'])]
    hp = (photos.get(s['slug']) or {}).get('page', '')
    hero_key = re.sub(r'[\d\W]+', ' ', fold(urllib.parse.unquote(hp.rsplit('File:', 1)[-1]).replace('_', ' ').rsplit('.', 1)[0]).replace('cropped', '')).strip() if hp else None
    by = defaultdict(list)
    for c in sorted(cand, key=lambda c: -c['q']): by[c['z']].append(c)
    pick = []
    for z in ORDER:
        seen_t = Counter(); n = 0
        for c in by.get(z, []):
            key = re.sub(r'[\d\W]+', ' ', fold(c['t']).replace('cropped', '')).strip()
            if key and key == hero_key: continue
            if seen_t[key] >= 1: continue
            seen_t[key] += 1; pick.append(c); n += 1
            if n >= CAPS.get(z, 4): break
    # recorte: si hay más de MAXN, se quitan primero exteriores/cubiertas sobrantes
    while len(pick) > MAXN:
        for z in ('cubierta', 'exterior', 'zonas comunes', 'bar', 'piscina', 'restaurante', 'teatro', 'ocio', 'camarote'):
            zz = [i for i, c in enumerate(pick) if c['z'] == z]
            if len(zz) > 1: pick.pop(zz[-1]); break
        else: pick = pick[:MAXN]
    if pick:
        U = lambda t: re.sub(r'\s+', ' ', html.unescape(html.unescape(t or ''))).strip()
        res[s['slug']] = [[c['th'], c['lg'], c['w'], c['h'], c['z'], U(c['t']), U(c['a']), U(c['lic']), c['page'], c['licu']] for c in pick]
        for c in pick: stats[c['z']] += 1

json.dump(res, open(os.path.join(ROOT, 'src/data/gallery.json'), 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
inside = sum(1 for v in res.values() if any(x[4] not in ('exterior', 'cubierta', 'puente') for x in v))
print('barcos con galería:', len(res), 'de', len(ships), '| con fotos de dentro:', inside, '| fotos:', sum(len(v) for v in res.values()))
print(dict(stats))
print('sin galería:', [s['slug'] for s in ships if s['slug'] not in res])
