import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch
from scripts.ingest import kinneret


class KinneretTest(unittest.TestCase):
    def packet(self, values, total=None):
        records = [{'_id': i, 'Survey_Date': day + 'T00:00:00', 'Kinneret_Level': lvl}
                   for i, (day,lvl) in enumerate(values, 1)]
        return json.dumps({'success': True, 'result': {'resource_id': kinneret.RESOURCE,
                          'total': total if total is not None else len(records), 'records': records}}).encode()

    def setUp(self):
        self.today = date(2026, 12, 22)
        self.values = [('2026-12-15', -213.620), ('2026-12-10', -213.635), ('2026-11-01', -213.730)]

    @patch.object(kinneret, 'FIRST_DAY', date(2026, 11, 1))
    def test_monthly_summary_uses_only_measured_days_and_flags_partial_month(self):
        s = kinneret.parse(self.packet(self.values), self.today)
        self.assertEqual(s['rows'], [['2026-11', -213.73, -213.73, -213.73, 1],
                                     ['2026-12', -213.628, -213.635, -213.62, 2]])
        self.assertEqual(s['measurementCount'], 3)
        self.assertTrue(s['lastMonthPartial'])
        self.assertEqual(s['lastObserved'], '2026-12-15')

    @patch.object(kinneret, 'FIRST_DAY', date(2026, 10, 1))
    def test_a_month_with_no_readings_gets_a_gap(self):
        s = kinneret.parse(self.packet([('2026-10-01', -214), ('2026-12-01', -213)]), self.today)
        self.assertEqual(s['rows'][1], ['2026-11', None, None, None, 0])

    @patch.object(kinneret, 'FIRST_DAY', date(2026, 11, 1))
    def test_duplicate_dates_and_incomplete_resource_fail(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            kinneret.parse(self.packet(self.values + self.values[:1]), self.today)
        with self.assertRaisesRegex(ValueError, 'complete'):
            kinneret.parse(self.packet(self.values, total=5), self.today)

    @patch.object(kinneret, 'FIRST_DAY', date(2026, 11, 1))
    def test_failed_refresh_keeps_last_good_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            kinneret.refresh(root, self.today, lambda _: self.packet(self.values))
            content = (root / kinneret.FILE).read_bytes()
            with self.assertRaises(ValueError):
                kinneret.refresh(root, self.today, lambda _: self.packet(self.values, total=5))
            self.assertEqual((root / kinneret.FILE).read_bytes(), content)
