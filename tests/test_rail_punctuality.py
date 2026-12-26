import json
import unittest
from unittest.mock import patch

from scripts.ingest import rail_punctuality as rail


def response(rows):
    result = {'resource_id': rail.RESOURCE, 'records': rows, 'total': len(rows), 'total_was_estimated': False}
    return json.dumps({'success': True, 'result': result}).encode()


def serial():
    months = [(y, m) for y in (2015, 2016, 2017, 2018, 2019, 2023, 2024, 2025, 2026) for m in range(1, 13)]
    return [{'_id': i, 'shana': y, 'hodesh': m, 'train_station_nm': 'השלום',
             'station_status_nm': rail.COUNTS[0], 'status_count': 0 if i == 1 else 4}
            for i, (y, m) in enumerate(months, 1)]


class RailPunctualityTests(unittest.TestCase):
    @patch.multiple(rail, INPUT_ROWS=108, STATIONS=1, EXCLUDED_ROWS=1)
    def test_cutoff_missing_and_published_zero_stay_distinct(self):
        snapshot = rail.parse(response(serial()))
        self.assertEqual(snapshot['excludedCurrentMonthRows'], 1)
        rows = snapshot['stations']['השלום']
        self.assertEqual(len(rows), 107)
        self.assertEqual(rows[0], ['2015-01', 0, None, None])
        self.assertEqual(rows[60][0], '2023-01')
        self.assertEqual(rows[-1], ['2026-11', 4, None, None])

    @patch.multiple(rail, INPUT_ROWS=108, STATIONS=1, EXCLUDED_ROWS=1)
    def test_rejects_truncation_duplicate_and_category_change(self):
        rows = serial()
        with self.assertRaisesRegex(ValueError, 'complete, exact'):
            rail.parse(response(rows[:-1]))
        rows[1]['hodesh'] = 1
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            rail.parse(response(rows))
        rows[1]['hodesh'] = 2
        rows[-2]['station_status_nm'] = rail.COUNTS[2]
        with self.assertRaisesRegex(ValueError, 'coverage'):
            rail.parse(response(rows))
