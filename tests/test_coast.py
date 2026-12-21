import json
import unittest

from scripts.ingest import coast


class CoastTests(unittest.TestCase):
    def test_snapshot_contains_only_mediterranean_features_and_expected_license_provenance(self):
        data = json.loads(coast.OUTPUT.read_text())
        self.assertEqual((data['schema'], data['type']), (1, 'FeatureCollection'))
        self.assertEqual((data['inputSha256'], data['source'], data['resource']),
                         (coast.ARCHIVE_HASH, coast.SOURCE, coast.RESOURCE))
        self.assertLess(coast.OUTPUT.stat().st_size, 230_000)
        self.assertEqual(len({f['properties']['id'] for f in data['features']}), 11)
        counts = dict.fromkeys(coast.COUNTS, 0)
        for f in data['features']:
            self.assertEqual(f['geometry']['type'], 'LineString')
            counts[f['properties']['layer']] += 1
            xs, ys = zip(*f['geometry']['coordinates'])
            self.assertEqual(coast.region_for((min(xs), min(ys), max(xs), max(ys))), 'mediterranean')
        self.assertEqual(counts, coast.COUNTS)

    def test_rejects_mixed_geographies(self):
        self.assertEqual(coast.region_for((35.51, 32.70, 35.65, 32.89)), 'kinneret')
        self.assertEqual(coast.region_for((34.90, 29.49, 34.98, 29.55)), 'red-sea')
        with self.assertRaises(ValueError):
            coast.region_for((34.90, 29.49, 35.65, 32.89))
