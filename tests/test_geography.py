import json
import tempfile
import unittest
from pathlib import Path

import duckdb

from scripts.ingest import geography, refresh


class GeographyExports(unittest.TestCase):
    def read_export(self, kind, budget):
        manifest = json.loads((refresh.OUT / 'manifest.json').read_text(encoding='utf-8'))['natural']
        spec = manifest['exports'][kind]
        path = refresh.OUT / spec['file']
        self.assertEqual(refresh.sha(path), spec['sha256'])
        self.assertLessEqual(path.stat().st_size, budget)
        return json.loads(path.read_text(encoding='utf-8')), spec, manifest

    def test_cities_are_versioned_and_grounded_in_parquet(self):
        data, spec, manifest = self.read_export('cities', geography.CITY_BUDGET)
        self.assertEqual(data['schemaVersion'], 1)
        self.assertEqual(data['sourceVersion'], manifest['version'])
        cities = data['cities']
        self.assertEqual(len(cities), spec['rowCount'])
        self.assertEqual(len(cities), len({c['id'] for c in cities}))
        self.assertEqual(cities, sorted(cities, key=lambda c: (not c['capital'], c['rank'], c['id'])))
        with duckdb.connect() as db:
            rows = db.execute('SELECT * FROM read_parquet(?)', [str(refresh.OUT / 'places.parquet')]).fetchall()
        original = {row[0]: row[1:] for row in rows}
        for c in cities:
            self.assertRegex(c['nameHe'], r'[\u05d0-\u05ea]')
            self.assertTrue(0 <= c['rank'] <= 10)
            self.assertIs(type(c['capital']), bool)
            self.assertTrue(c['capital'] or c['rank'] <= 2 or c['countryCode'] in geography.NEAR_ISRAEL)
            self.assertTrue(c['countryCode'] is None or geography.country_code(c['countryCode']))
            name, hebrew, country, lat, lon = original[c['id']]
            self.assertEqual((c['name'], c['nameHe'], c['country']), (name, hebrew, country))
            self.assertEqual((c['lat'], c['lon']), (round(lat, 5), round(lon, 5)))
        for country in geography.NEAR_ISRAEL:
            self.assertTrue(any(c['countryCode'] == country for c in cities))
        jerusalem = next(c for c in cities if c['name'] == 'Jerusalem')
        self.assertEqual((jerusalem['nameHe'], jerusalem['countryCode'], jerusalem['capital']), ('ירושלים', 'IL', True))

    def test_country_polygons_and_multipolygons_are_geojson(self):
        data, spec, _ = self.read_export('countries', geography.COUNTRY_BUDGET)
        self.assertEqual(data['type'], 'FeatureCollection')
        self.assertEqual(spec['version'], refresh.COUNTRIES[1])
        features = data['features']
        self.assertEqual(len(features), spec['featureCount'])
        self.assertEqual(len(features), len({f['id'] for f in features}))
        self.assertEqual({f['geometry']['type'] for f in features}, {'Polygon', 'MultiPolygon'})
        self.assertIn('ISR', {f['id'] for f in features})
        for feature in features:
            self.assertEqual(feature['type'], 'Feature')
            self.assertTrue(feature['properties']['nameHe'])
            geom = feature['geometry']
            polygons = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
            self.assertTrue(polygons)
            for polygon in polygons:
                self.assertTrue(polygon)
                for i, ring in enumerate(polygon):
                    self.assertEqual([tuple(pos) for pos in ring], geography.geojson_ring(ring, feature['id'], i == 0))
                    self.assertTrue(all(-180 <= lon <= 180 and -90 <= lat <= 90 for lon, lat in ring))

    def test_export_budget_counts_utf8_bytes(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'cities.json'
            with self.assertRaisesRegex(ValueError, 'byte size budget'):
                geography.write_json(path, 'ירושלים', 10)
            self.assertFalse(path.exists())
