"""Manually rebuild the public transport stop snapshot from data.gov.il."""
from datetime import date
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / 'data/israel/transit.json'
API = 'https://data.gov.il/api/3/action/'
PACKAGE = '27047419-e1fc-4f1d-bb15-7f5f0805d226'
RESOURCE = 'e873e6a2-66c1-494f-a677-f5e77348edb0'


def query(action, **params):
    with urlopen(API + action + '?' + urlencode(params), timeout=45) as response:
        content = json.load(response)
    if content.get('success') is not True:
        raise ValueError(f'{action} failed')
    return content['result']


def resource_version():
    pkg = query('package_show', id=PACKAGE)
    if 'WGS84' not in pkg['notes']:
        raise ValueError('Missing expected WGS84 documentation')
    resource = next(item for item in pkg['resources'] if item['id'] == RESOURCE)
    return resource['last_modified']


def build_snapshot(records, version, retrieved):
    if not records:
        raise ValueError('Empty station dataset')
    seen = set()
    cities = {}
    modes = {}
    rows = []
    for record in records:
        station = record['StationId']
        city, mode = record['CityName'], record['StationOperatorTypeName']
        lat, lon = record['Lat'], record['Long']
        if type(station) is not int or station <= 0 or station in seen:
            raise ValueError('Invalid or duplicate station ID')
        if not all(isinstance(x, str) and x.strip() and len(x) <= 180 for x in (city, mode)):
            raise ValueError(f'Missing or malformed source category at station {station}')
        # Bounds are a guard against CRS/axis errors and implausible coordinates,
        # not an administrative boundary. Review unexpected source points first.
        if not all(type(x) in (int, float) and math.isfinite(x) for x in (lat, lon)) or not (29 <= lat <= 34 and 34 <= lon <= 36):
            raise ValueError(f'Station {station} outside expected WGS84 extent')
        seen.add(station)
        rows.append([station, cities.setdefault(city, len(cities)), modes.setdefault(mode, len(modes)), lat, lon])
    date.fromisoformat(version[:10])
    rows.sort(key=lambda row: row[0])
    return dict(schema=1, sourceVersion=version, retrievedOn=retrieved, cities=list(cities), modes=list(modes), rows=rows)


def replace_snapshot(snapshot, target=TARGET):
    temporary = None
    try:
        with NamedTemporaryFile(dir=target.parent, suffix='.tmp', mode='w', encoding='utf-8', delete=False) as stream:
            temporary = Path(stream.name)
            json.dump(snapshot, stream, ensure_ascii=False, separators=(',', ':'))
            stream.write('\n')
        temporary.chmod(0o644)
        temporary.replace(target)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main():
    version = resource_version()
    # One response avoids paginating across a changing dataset. If it grows past
    # the endpoint limit, this intentionally fails without touching the snapshot.
    result = query('datastore_search', resource_id=RESOURCE, limit=50_000, sort='_id asc')
    records = result['records']
    if result.get('total_was_estimated') is not False or result.get('total') != len(records):
        raise ValueError('Station dataset is incomplete')
    if resource_version() != version:
        raise ValueError('Source changed during import; retry manually')
    snapshot = build_snapshot(records, version, date.today().isoformat())
    replace_snapshot(snapshot)
    print(f"Saved {len(snapshot['rows']):,} station records dated {version[:10]}")


if __name__ == '__main__':
    main()
