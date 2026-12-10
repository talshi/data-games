"""Versioned Natural Earth exports for games that do not read Parquet."""
import json
import math
import re

import duckdb

CITY_BUDGET = 60_000
COUNTRY_BUDGET = 500_000
NEAR_ISRAEL = {'IL', 'PS', 'EG', 'JO', 'LB', 'SY'}
NON_CITIES = {'Historic place', 'Scientific station'}


def country_code(code):
    return code if isinstance(code, str) and re.fullmatch('[A-Z]{2}', code) else None


def write_json(path, data, budget):
    payload = (json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf-8')
    if len(payload) > budget:
        raise ValueError(f'{path.name} exceeds its {budget}-byte size budget')
    path.write_bytes(payload)


def export_cities(path, places_path, attributes, source_version):
    """Read the explorer's actual rows; enrich them by stable Natural Earth ID."""
    with duckdb.connect() as db:
        places = db.execute('SELECT * FROM read_parquet(?) ORDER BY id', [str(places_path)]).fetchall()
    if {row[0] for row in places} != attributes.keys():
        raise ValueError('Places and export attributes no longer share the same Natural Earth IDs')
    cities = []
    for ident, name, name_he, country, lat, lon in places:
        rank, capital, code, feature = attributes[ident]
        if type(rank) is not int or not 0 <= rank <= 10 or capital not in (0, 1):
            raise ValueError('Invalid Natural Earth place rank or capital flag')
        if not name_he or feature in NON_CITIES or (not capital and rank > 2 and code not in NEAR_ISRAEL):
            continue
        cities.append(dict(id=ident, name=name, nameHe=name_he, country=country, countryCode=country_code(code),
                           lat=round(lat, 5), lon=round(lon, 5), rank=rank, capital=bool(capital)))
    if len(cities) < 200:
        raise ValueError('Unexpectedly few places for the geography snapshot')
    cities.sort(key=lambda city: (not city['capital'], city['rank'], city['id']))
    write_json(path, {'schemaVersion': 1, 'source': 'Natural Earth', 'sourceVersion': source_version,
                      'cities': cities}, CITY_BUDGET)
    return len(cities)


def geojson_ring(ring, ident, exterior):
    if len(ring) < 4 or ring[0] != ring[-1] or any(
        not (math.isfinite(lon) and math.isfinite(lat) and abs(lon) <= 180 + 1e-9 and abs(lat) <= 90 + 1e-9)
        for lon, lat in ring
    ):
        raise ValueError(f'Invalid GeoJSON ring for {ident}')
    # Snap only floating-point overflow at the antimeridian/poles. Shapefile
    # and RFC 7946 orientations are opposite; use signed area to check.
    ring = [(max(-180, min(180, lon)), max(-90, min(90, lat))) for lon, lat in ring]
    area = math.fsum(a[0]*b[1] - b[0]*a[1] for a, b in zip(ring, ring[1:]))
    if not area:
        raise ValueError(f'Degenerate GeoJSON ring for {ident}')
    return ring if (area > 0) == exterior else list(reversed(ring))


def export_countries(path, countries):
    features = []
    for sr in countries.iterShapeRecords():
        row = sr.record.as_dict()
        geometry = sr.shape.__geo_interface__
        ident = row['ADM0_A3']
        if not re.fullmatch('[A-Z0-9]{3}', ident) or not row['NAME'] or not row['NAME_HE']:
            raise ValueError('Invalid country identity')
        if geometry['type'] == 'Polygon':
            polygons = (geometry['coordinates'],)
        elif geometry['type'] == 'MultiPolygon':
            polygons = geometry['coordinates']
        else:
            raise ValueError('Expected Polygon or MultiPolygon')
        if not polygons or any(not polygon for polygon in polygons):
            raise ValueError('Empty country geometry')
        polygons = [[geojson_ring(ring, ident, i == 0) for i, ring in enumerate(polygon)] for polygon in polygons]
        geometry = {'type': geometry['type'], 'coordinates': polygons[0] if geometry['type'] == 'Polygon' else polygons}
        features.append({'type': 'Feature', 'id': ident, 'properties': {
            'name': row['NAME'], 'nameHe': row['NAME_HE'], 'countryCode': country_code(row['ISO_A2_EH']),
            'type': row['TYPE'], 'continent': row['CONTINENT'],
        }, 'geometry': geometry})
    if len(features) < 150 or len({feature['id'] for feature in features}) != len(features):
        raise ValueError('Too few country polygons or duplicate IDs')
    features.sort(key=lambda feature: feature['id'])
    write_json(path, {'type': 'FeatureCollection', 'features': features}, COUNTRY_BUDGET)
    return len(features)
