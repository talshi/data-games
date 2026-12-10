"""Fetch safe, pinned Natural Earth files and 90 UTC daily Wikimedia buckets."""
import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
import time
from datetime import date, datetime, timedelta, timezone
from itertools import chain
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

import duckdb
import shapefile

if __package__:
    from .geography import export_cities, export_countries
else:
    from geography import export_cities, export_countries

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'data'
PLACES = ('https://naturalearth.s3.amazonaws.com/50m_cultural/ne_50m_populated_places.zip', '5.1.2', '9022c3be867be79c44bd6fc6ff4dcc210e85ffee13b033bf4d1d87d83c9ee6b4')
LAND = ('https://naturalearth.s3.amazonaws.com/110m_physical/ne_110m_land.zip', '4.1.0', '1926c621afd6ac67c3f36639bb1236134a48d82226dc675d3e3df53d02d2a3de')
BORDERS = ('https://naturalearth.s3.amazonaws.com/110m_cultural/ne_110m_admin_0_boundary_lines_land.zip', '5.1.0', 'bb2954981570498a4b4344f8e83fa54caa5858e15e800094112407d2bd2f940d')
COUNTRIES = ('https://naturalearth.s3.amazonaws.com/110m_cultural/ne_110m_admin_0_countries.zip', '5.1.1', '0f243aeac8ac6cf26f0417285b0bd33ac47f1b5bdb719fd3e0df37d03ea37110')
CITIES_FILE = 'panda-cities-v1.json'
COUNTRIES_FILE = 'countries-110m-v1.geojson'
WM = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/he.wikipedia.org/all-access/user'
TIME_LIMIT = 28

def fetch(url, agent, limit):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': agent}), timeout=TIME_LIMIT) as res:
                if res.status != 200:
                    raise RuntimeError(f'Unexpected HTTP {res.status}')
                raw = res.read(limit + 1)
                if len(raw) > limit:
                    raise ValueError('Response exceeds size limit')
                return raw
        except HTTPError as exc:
            if exc.code not in [408, 429, 500, 502, 503, 504] or attempt == 2:
                raise
            # Respect a longer Retry-After by leaving the last snapshot intact.
            after = exc.headers.get('Retry-After')
            if after and (not after.isdecimal() or int(after) > 30):
                raise
            time.sleep(max(2 ** attempt, int(after or '0')))
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def stage_zip(spec, dest, agent):
    raw = fetch(spec[0], agent, 2_000_000)
    if hashlib.sha256(raw).hexdigest() != spec[2]:
        raise ValueError('Natural Earth archive hash changed. Review version before updating pin.')
    dest.write_bytes(raw)
    return shapefile.Reader(str(dest))

def write_parquet(path, table_def, rows, query):
    with duckdb.connect() as db:
        db.execute(f'CREATE TABLE records ({table_def})')
        db.executemany('INSERT INTO records VALUES (' + ','.join('?' for _ in rows[0]) + ')', rows)
        db.execute(f"COPY ({query}) TO '{path.as_posix()}' (FORMAT PARQUET, COMPRESSION SNAPPY)")
        count = db.execute('SELECT count(*) FROM read_parquet(?)', [str(path)]).fetchone()[0]
        if len(rows) != count or path.stat().st_size > 500_000:
            raise ValueError('Invalid Parquet row count or file size')

def natural(staging, agent):
    points = stage_zip(PLACES, staging / 'places.zip', agent)
    records, attributes = [], {}
    for sr in points.iterShapeRecords():
        d = sr.record.as_dict()
        lng, lat = sr.shape.points[0]
        row = (int(d['NE_ID']), d['NAME'].strip(), (d['NAME_HE'] or '').strip(), d['ADM0NAME'].strip(), lat, lng)
        if row[0] < 1 or not all(row[i] for i in (1, 3)) or not (-90 <= lat <= 90 and -180 <= lng <= 180):
            raise ValueError('Invalid place record')
        records.append(row)
        attributes[row[0]] = (d['SCALERANK'], d['ADM0CAP'], d['ISO_A2'], d['FEATURECLA'])
    if len(records) < 1_000 or len({r[0] for r in records}) != len(records):
        raise ValueError('Too few places or duplicate IDs')
    write_parquet(staging / 'places.parquet', 'id BIGINT, name VARCHAR, name_he VARCHAR, country VARCHAR, lat DOUBLE, lon DOUBLE', records, 'SELECT * FROM records ORDER BY id')
    land = stage_zip(LAND, staging / 'land.zip', agent)
    features = [{'type':'Feature','properties':{},'geometry':sr.__geo_interface__} for sr in land.shapes()]
    if len(features) < 100 or any(f['geometry']['type'] not in ['Polygon', 'MultiPolygon'] for f in features):
        raise ValueError('Invalid map land layer')
    path = staging / 'land.geojson'
    path.write_text(json.dumps({'type':'FeatureCollection','features':features}, separators=(',', ':'), allow_nan=False))
    if path.stat().st_size > 450_000:
        raise ValueError('Land layer exceeds size budget')
    borders = stage_zip(BORDERS, staging / 'borders.zip', agent)
    lines = [{'type':'Feature','properties':{'uncertain':sr.record.as_dict()['FEATURECLA']!='International boundary (verify)'},'geometry':sr.shape.__geo_interface__} for sr in borders.iterShapeRecords()]
    border_path = staging / 'borders.geojson'
    border_path.write_text(json.dumps({'type':'FeatureCollection','features':lines}, separators=(',', ':'), allow_nan=False))
    if len(lines) < 100 or any(f['geometry']['type'] not in ('LineString','MultiLineString') for f in lines) or border_path.stat().st_size > 450_000:
        raise ValueError('Invalid border layer')
    city_path = staging / CITIES_FILE
    city_count = export_cities(city_path, staging / 'places.parquet', attributes, PLACES[1])
    country_path = staging / COUNTRIES_FILE
    with stage_zip(COUNTRIES, staging / 'countries.zip', agent) as countries:
        country_count = export_countries(country_path, countries)
    return {'version':PLACES[1], 'landVersion':LAND[1], 'bordersVersion':BORDERS[1], 'rowCount':len(records),
            'sha256':{'places':sha(staging/'places.parquet'), 'land':sha(path), 'borders':sha(border_path)},
            'exports':{'cities':{'file':CITIES_FILE, 'rowCount':city_count, 'sha256':sha(city_path)},
                       'countries':{'file':COUNTRIES_FILE, 'version':COUNTRIES[1], 'featureCount':country_count,
                                    'sha256':sha(country_path)}}}

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def wiki(staging, agent, end):
    articles = json.loads((ROOT / 'src/catalog/articles.json').read_text())
    if not 1 <= len(articles) <= 12 or len({a['id'] for a in articles}) != len(articles):
        raise ValueError('Invalid article catalog')
    start = end - timedelta(days=89)
    full = [start + timedelta(days=i) for i in range(90)]
    all_rows, last_days, observed = [], [], 0
    for art in articles:
        title = art['title'].replace(' ', '_')
        url = f"{WM}/{quote(title, safe='')}/daily/{start:%Y%m%d}/{end:%Y%m%d}"
        items = json.loads(fetch(url, agent, 150_000))['items']
        fetched = {}
        for item in items:
            stamp = item['timestamp']
            if not re.fullmatch(r'\d{8}00', stamp):
                raise ValueError('Invalid daily UTC timestamp')
            day = date.fromisoformat(f'{stamp[:4]}-{stamp[4:6]}-{stamp[6:8]}')
            v = item['views']
            if (item['project'] not in ('he.wikipedia', 'he.wikipedia.org') or item['agent'] != 'user'
                or item['article'].replace(' ', '_') != title or item['access'] != 'all-access' or item['granularity'] != 'daily'
                or not start <= day <= end or day in fetched or type(v) is not int or not 0 <= v < 2**53):
                raise ValueError('Unexpected, duplicate or invalid Wikimedia data')
            fetched[day] = v
        if not fetched or max(fetched) < end - timedelta(days=5):
            raise ValueError(f'No recent valid Wikimedia data for {art["id"]}')
        last_days.append(max(fetched))
        observed += len(fetched)
        all_rows.extend((art['id'], 'he', d, fetched.get(d)) for d in full)
        time.sleep(0.20)
    write_parquet(staging / 'pageviews.parquet', 'article_id VARCHAR, lang VARCHAR, day DATE, views BIGINT', all_rows, 'SELECT * FROM records ORDER BY day, article_id')
    return {'start':str(start), 'end':str(end), 'latest':str(max(last_days)), 'latestCommon':str(min(last_days)), 'rowCount':len(all_rows), 'missing':len(all_rows)-observed, 'sha256':sha(staging/'pageviews.parquet')}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source', choices=['all', 'natural', 'wiki'])
    ap.add_argument('--end', type=date.fromisoformat, help='UTC through date; defaults to two days ago')
    a = ap.parse_args()
    agent = os.getenv('WIKIMEDIA_USER_AGENT', '').strip()
    if a.source != 'natural' and not agent:
        raise ValueError('Set WIKIMEDIA_USER_AGENT to identify this client with a project contact.')
    today = datetime.now(timezone.utc).date()
    end = a.end or (today - timedelta(days=2))
    if not date(2015, 9, 28) <= end < today:
        raise ValueError('Use a completed UTC day and a window within available coverage.')
    OUT.mkdir(exist_ok=True)
    path = OUT / 'manifest.json'
    old = json.loads(path.read_text()) if path.exists() else {'schema':1}
    new = dict(old)
    with tempfile.TemporaryDirectory(dir=OUT, prefix='.stage-') as temp:
        temp = Path(temp)
        files = []
        if a.source in ('all', 'natural'):
            new['natural'] = natural(temp, agent or 'DataGamesPreview/0.1')
            files.extend(('places.parquet', 'land.geojson', 'borders.geojson', CITIES_FILE, COUNTRIES_FILE))
        if a.source in ('all', 'wiki'):
            new['wiki'] = wiki(temp, agent, end)
            if old.get('wiki', {}).get('latestCommon', '') > new['wiki']['latestCommon']:
                raise ValueError('Refusing to replace newer data with an older snapshot.')
            files.append('pageviews.parquet')
        if new != old:
            manifest = temp / 'manifest.json'
            manifest.write_text(json.dumps(new, ensure_ascii=False, indent=2) + '\n')
            for name in chain(files, ['manifest.json']):
                (temp / name).replace(OUT / name)
    print(json.dumps(new, ensure_ascii=False))

if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        sys.exit(f'Refresh did not complete: {exc}')
