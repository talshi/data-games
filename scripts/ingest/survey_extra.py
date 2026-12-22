"""Create separate dated snapshots for the second survey batch, from primary inputs."""
import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
import re
from survey import OUTPUT


def read(root, key):
    return json.loads((root / key).read_bytes())


def rainfall(root):
    keys = ('136739', '244731', '251691', '251692')
    meta = {str(r['stn_num']): r['stn_name_heb'] for r in read(root, 'station-api')['result']['records']}
    groups = []
    for k in keys:
        raw = read(root, 'ims-' + k)['result']
        assert raw['total'] == len(raw['records']) and raw['total'] >= 48
        rows = []
        for r in raw['records']:
            assert str(r['stn_num']) == k and r['time_obs'] == f'{r["year"]}-{r["month"]:02}'
            assert r['rain_ttl'] is None or 0 <= r['rain_ttl'] < 1000
            rows.append([r['time_obs'], r['rain_ttl'] if r['rain_code'] == 0 else None])
        assert len({row[0] for row in rows}) == len(rows)
        label = meta[k] + ' (' + k + ')'
        groups.append([k, label, sorted(rows)])
    return {'groups': groups}, ['station-api', *['ims-' + k for k in keys]]


def road(root):
    raw = read(root, 'road-full')['result']
    assert raw['total'] == len(raw['records']) == 1174
    edition = {r['YEARMONTH'] for r in raw['records']}
    assert len(edition) == 1 and 202000 < next(iter(edition)) < 203000
    rows = []
    codes = set()
    for r in raw['records']:
        if r['MUNICIPAL'] != r['CITY'] or r['MUNICODE'] != r['CITYCODE'] or r['MUNITYPE'] not in ('עירייה', 'מועצה מקומית', 'מועצה מקומית תעשייתית'):
            continue
        assert r['MUNICODE'] not in codes and r['MUNICIPAL'] and r['DISTRICT']
        codes.add(r['MUNICODE'])
        vals = [r[k] for k in ('SUMACCIDEN', 'DEAD', 'SEVER_INJ')]
        assert all(isinstance(v, int) and v >= 0 for v in vals)
        rows.append([r['MUNICIPAL'], r['DISTRICT'], *vals])
    assert len(rows) == 186
    return {'rows': sorted(rows)}, ['road-full']


def planets(root):
    lookup = defaultdict(Counter)
    seen = set()
    for r in csv.DictReader((root / 'exoplanets').open(encoding='utf-8')):
        if not all(r[k] for k in ('pl_name', 'disc_year', 'discoverymethod')):
            continue
        year = int(r['disc_year'])
        assert r['pl_name'] not in seen and 1900 < year < 2100
        seen.add(r['pl_name'])
        if year <= 2025:
            lookup[r['discoverymethod']][year] += 1
    assert len(lookup) >= 4 and 4000 < len(seen) < 9000
    groups = [[method, method, [[str(year), items[year]] for year in range(min(items), 2026)]] for method, items in sorted(lookup.items())]
    return {'groups': groups}, ['exoplanets']


def biodiversity(root):
    groups = []
    for key, label in ((1, 'בעלי חיים'), (6, 'צמחים')):
        raw = read(root, f'wildlife-{key}')
        counts = {int(x['name']): x['count'] for x in raw['facets'][0]['counts']}
        assert set(counts) == set(range(1, 13)) and min(counts.values()) > 100 and sum(counts.values()) <= raw['count']
        groups.append([str(key), label, [[str(month).zfill(2), counts[month]] for month in range(1, 13)]])
    return {'groups': groups}, ['wildlife-1', 'wildlife-6']


def food(root):
    raw = read(root, 'food-search-net')
    products = set()
    rows = []
    for p in raw['products']:
        code = p.get('code', '')
        n = p.get('nutriments', {})
        v = n.get('sugars_100g')
        if not (isinstance(v, (int, float)) and 0 <= v <= 100 and re.fullmatch(r'\d{8,14}', code) and p.get('product_name') and p.get('nutrition_data_per') == '100g' and n.get('sugars_unit') == 'g' and 'en:breakfast-cereals' in p.get('categories_tags', [])):
            continue
        if code in products:
            continue
        products.add(code)
        rows.append([p['product_name'], round(v, 2), code])
    assert 20 <= len(rows) <= 40 and raw['count'] > len(rows)
    limits = [(0, 5), (5, 10), (10, 15), (15, 20), (20, 25), (25, 30), (30, 101)]
    hist = [[f'{lo}–<{hi}' if hi < 101 else '30+', sum(lo <= r[1] < hi for r in rows)] for lo, hi in limits]
    assert sum(v for _, v in hist) == len(rows)
    return {'groups': [['all', 'מדגם דגני הבוקר', hist]]}, ['food-search-net']


def osm(root):
    raw = read(root, 'osm-map')
    assert raw['version'] == '0.6' or raw['version'] == 0.6
    nodes = {v['id']: v for v in raw['elements'] if v['type'] == 'node'}
    rows = []
    for v in raw['elements']:
        if v.get('tags', {}).get('leisure') != 'playground' or v['type'] not in ('node', 'way'):
            continue
        if v['type'] == 'node':
            lat, lon = v['lat'], v['lon']
        else:
            ns = [nodes[n] for n in dict.fromkeys(v['nodes'])]
            lat = sum(n['lat'] for n in ns) / len(ns)
            lon = sum(n['lon'] for n in ns) / len(ns)
        if not (32.073 <= lat <= 32.091 and 34.772 <= lon <= 34.793):
            continue
        typ = 'שטח ממופה' if v['type'] == 'way' else 'נקודה ממופה'
        rows.append([v['tags'].get('name', 'ללא שם במקור'), typ, v['type'], str(v['id']), round(lat, 6), round(lon, 6)])
    assert 10 <= len(rows) <= 80 and len({(x[2], x[3]) for x in rows}) == len(rows)
    context = []
    allowed = {'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'pedestrian'}
    for way in raw['elements']:
        if way['type'] != 'way' or way.get('tags', {}).get('highway') not in allowed:
            continue
        run = []
        for nid in way['nodes']:
            n = nodes[nid]
            if 32.070 <= n['lat'] <= 32.094 and 34.769 <= n['lon'] <= 34.796:
                run.append([round(n['lat'], 6), round(n['lon'], 6)])
            else:
                if len(run) > 1:
                    context.append(run)
                run = []
        if len(run) > 1:
            context.append(run)
    return {'rows': rows, 'context': context, 'bbox': [[32.073, 34.772], [32.091, 34.793]]}, ['osm-map']


def smithsonian(root):
    # Reviewed CC0 thumbnails from one Cooper Hewitt design-collection shard.
    selected = {181779, 51456, 30637, 16053, 43709, 13793, 20361, 12653, 20823, 18137, 51351, 53541}
    items = []
    for line in (root / 'si00').read_text(encoding='utf-8').splitlines():
        item = json.loads(line)
        values = item['content']
        meta = values['descriptiveNonRepeating']
        record = meta.get('record_link', '')
        match = re.fullmatch(r'https://collection\.cooperhewitt\.org/view/objects/asitem/id/(\d+)', record)
        if not match or int(match[1]) not in selected:
            continue
        assert meta.get('metadata_usage', {}).get('access') == 'CC0'
        media = [m for m in meta['online_media']['media'] if m.get('usage', {}).get('access') == 'CC0' and m['type'] == 'Images']
        assert len(media) > 0 and media[0]['content'].startswith('https://ids.si.edu/ids/deliveryService?id=')
        text = values['freetext']
        date_label = text['date'][0]['content']
        material = (text.get('physicalDescription') or [{}])[0].get('content', '')
        typ = (values.get('indexedStructured', {}).get('object_type') or [''])[0]
        items.append({'id': match[1], 'title': item['title'], 'date': date_label, 'material': material, 'type': typ, 'url': media[0]['content'], 'image': f'{match[1]}.webp', 'rights': 'CC0'})
    assert len(items) == len(selected) == len({x['id'] for x in items})
    return {'items': sorted(items, key=lambda x: int(re.search(r'\d{4}', x['date'])[0]))}, ['si00']


def history(_):
    # Item pages explicitly say public domain in Israel; factual metadata and links only.
    items = [
        {'title': 'Ordnance Survey of Jerusalem', 'date': '1876', 'material': 'מפה טופוגרפית, מהדורה מעודכנת', 'type': 'ירושלים', 'url': 'https://www.nli.org.il/en/maps/NNL_MAPS_JER990023682160205171/NLI', 'rights': 'נחלת הכלל בישראל לפי עמוד הפריט'},
        {'title': 'Modern Jerusalem', 'date': '1895', 'material': 'מפת ירושלים בשלהי המאה ה־19', 'type': 'ירושלים', 'url': 'https://www.nli.org.il/en/maps/NNL_ALEPH990038927530205171/NLI', 'rights': 'נחלת הכלל בישראל לפי עמוד הפריט'},
        {'title': 'Plan of Jerusalem', 'date': '1900', 'material': 'מפה, אוקטובר 1900', 'type': 'ירושלים', 'url': 'https://www.nli.org.il/en/maps/NNL_ALEPH990023669900205171/NLI', 'rights': 'נחלת הכלל בישראל לפי עמוד הפריט'},
    ]
    return {'items': items}, []


SOURCES = {'station-rainfall': rainfall, 'road-accidents': road, 'exoplanets': planets, 'wildlife-observations': biodiversity, 'food-labels': food, 'osm-playgrounds': osm, 'smithsonian': smithsonian, 'historical-maps': history}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('inputs', type=Path)
    ap.add_argument('--retrieved-on', required=True, type=date.fromisoformat)
    p = ap.parse_args()
    results = {}
    for key, fn in SOURCES.items():
        payload, paths = fn(p.inputs)
        results[key] = {'schema': 1, 'retrievedOn': p.retrieved_on.isoformat(), 'inputs': {name: hashlib.sha256((p.inputs / name).read_bytes()).hexdigest() for name in paths}, **payload}
    for key, snap in results.items():
        output = OUTPUT / f'{key}.json'
        tmp = output.with_suffix('.tmp')
        tmp.write_text(json.dumps(snap, ensure_ascii=False, separators=(',', ':')) + '\n')
        tmp.replace(output)


if __name__ == '__main__':
    main()
