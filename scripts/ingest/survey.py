"""Build dated public-source snapshots from separately downloaded primary files.

Usage: python scripts/ingest/survey.py INPUT_DIR --retrieved-on YYYY-MM-DD
See README for download URLs, definitions and license terms.
"""
import argparse
import csv
from datetime import datetime, timezone, date
import hashlib
import io
import json
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[2] / 'data' / 'survey'
FUELS = {'Solar': 'solar', 'Gas': 'gas', 'Coal': 'coal', 'Wind': 'wind', 'Nuclear': 'nuclear'}


def electricity(p):
    groups = defaultdict(dict)
    names = {}
    for r in csv.DictReader((p / 'ember-direct').open()):
        area, year, fuel = r['ISO 3 code'], int(r['Year']), r['Electricity source']
        value = r['Share of generation (%)']
        if r['Area type'] != 'Country or economy' or len(area) != 3 or fuel not in FUELS or not value:
            continue
        v = float(value)
        assert 0 <= v <= 100 and r['Is aggregated source'] == 'False'
        names[area] = r['Area']
        key = (year, FUELS[fuel])
        assert key not in groups[area]
        groups[area][key] = v
    assert 70 < len(groups) < 300 and groups['ISR'][2025, 'solar'] > 0
    return {'groups': [[k, names[k], [[str(y), *[values.get((y, m)) for m in FUELS.values()]] for y in sorted({y for y, _ in values})]] for k, values in sorted(groups.items())]}


def population(p):
    with ZipFile(p / 'popzip') as z:
        raw = z.read(next(n for n in z.namelist() if n.startswith('API_SP.POP.TOTL'))).decode('utf-8-sig')
    countries = {r['id']: r['name'] for r in json.loads((p / 'wb-countries').read_bytes())[1] if r['region']['value'] != 'Aggregates'}
    groups = []
    for row in csv.DictReader(io.StringIO('\n'.join(raw.splitlines()[4:]))):
        code = row['Country Code']
        if code not in countries:
            continue
        assert row['Indicator Code'] == 'SP.POP.TOTL'
        years = [[str(y), int(row[str(y)])] for y in range(1960, 2051) if row.get(str(y))]
        assert all(v > 0 for _, v in years)
        if years:
            groups.append([code, countries[code], years])
    assert 190 < len(groups) < 250 and len(groups) == len({k for k, *_ in groups})
    assert next(rows for k, _, rows in groups if k == 'ISR')[-1][0] == '2025'
    return {'groups': groups}


def earthquakes(p):
    raw = json.loads((p / 'quakes').read_bytes())
    rows = []
    assert raw['metadata']['count'] == len(raw['features'])
    ids = set()
    for f in raw['features']:
        q = f['properties']
        lon, lat, dep = f['geometry']['coordinates']
        day = datetime.fromtimestamp(q['time'] / 1000, timezone.utc).date().isoformat()
        assert q['mag'] >= 4 and 29 <= lat <= 35 and 32 <= lon <= 37
        assert '2000-01-01' <= day < '2026-01-01' and f['id'] not in ids and 'us' in q['sources'].split(',')
        ids.add(f['id'])
        rows.append([day, q['place'] or 'בלי שם מקום', q['mag'], dep, lat, lon])
    assert 80 < len(rows) < 300
    return {'rows': sorted(rows, reverse=True)}


def co2(p):
    with (p / 'co2').open() as f:
        raw = csv.DictReader(line for line in f if not line.startswith('#'))
        clean = lambda v: float(v) if float(v) > 0 else None
        rows = [[f'{r["year"]}-{int(r["month"]):02}', clean(r['average']), clean(r['deseasonalized'])] for r in raw]
    assert rows[0][0] == '1958-03' and len(rows) > 800
    assert all(v is None or (math.isfinite(v) and 250 < v < 700) for row in rows for v in row[1:])
    assert len({r[0] for r in rows}) == len(rows)
    return {'groups': [['mlo', 'מאונה לואה', rows]]}


def validations(p):
    from openpyxl import load_workbook
    with (p / 'bus_t2').open('rb') as raw:
        workbook = load_workbook(raw, data_only=True, read_only=True)
        try:
            selected = list(workbook.active.iter_rows(min_row=7, max_row=19, max_col=7, values_only=True))
        finally:
            workbook.close()
    labels, *cells = selected
    assert labels == ('חודש', 2020, 2021, 2022, 2023, 2024, 2025)
    assert [r[0] for r in cells] == 'I II III IV V VI VII VIII IX X XI XII'.split()
    assert len(cells) == 12 and all(isinstance(v, (float, int)) and 0 < v < 100 for r in cells for v in r[1:])
    return {'matrix': {'columns': list(labels), 'rows': cells}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('inputs', type=Path)
    ap.add_argument('--retrieved-on', required=True, type=date.fromisoformat)
    p = ap.parse_args()
    specs = {'electricity-mix': (electricity, ['ember-direct']), 'country-population': (population, ['popzip', 'wb-countries']), 'earthquakes': (earthquakes, ['quakes']), 'mauna-loa-co2': (co2, ['co2']), 'bus-validations': (validations, ['bus_t2'])}
    ready = {}
    for ident, (fn, paths) in specs.items():
        out = fn(p.inputs)
        ready[ident] = {'schema': 1, 'retrievedOn': p.retrieved_on.isoformat(), 'inputs': {name: hashlib.sha256((p.inputs / name).read_bytes()).hexdigest() for name in paths}, **out}
    for ident, snap in ready.items():
        target = OUTPUT / f'{ident}.json'
        temporary = target.with_suffix('.tmp')
        temporary.write_text(json.dumps(snap, ensure_ascii=False, separators=(',', ':')) + '\n')
        temporary.replace(target)


if __name__ == '__main__':
    main()
