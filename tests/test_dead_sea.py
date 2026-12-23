from datetime import date
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scripts.ingest import dead_sea


class DeadSeaTest(unittest.TestCase):
    today = date(2026, 12, 23)
    values = [('01/12/2026', -441.58), ('31/10/2026', -441.55), ('01/10/2026', -441.49)]

    @staticmethod
    def packet(values, total=None, estimated=False):
        rows = [{'_id': i, dead_sea.DATE_COLUMN: d, dead_sea.LEVEL_COLUMN: v}
                for i, (d, v) in enumerate(values, 1)]
        return json.dumps({'success': True, 'result': {'resource_id': dead_sea.RESOURCE,
            'records': rows, 'total': len(rows) if total is None else total,
            'total_was_estimated': estimated}}).encode()

    @patch.object(dead_sea, 'FIRST_DAY', date(2026, 10, 1))
    def test_calendar_grouping_missing_month_and_single_measurement(self):
        s = dead_sea.parse(self.packet(self.values), self.today)
        self.assertEqual(s['rows'], [['2026-10', -441.52, -441.55, -441.49, 2],
                                    ['2026-11', None, None, None, 0],
                                    ['2026-12', -441.58, -441.58, -441.58, 1]])
        self.assertEqual(s['lastObserved'], '2026-12-01')
        self.assertEqual(s['measurementCount'], 3)

    @patch.object(dead_sea, 'FIRST_DAY', date(2026, 10, 1))
    def test_reject_invalid_partial_and_future_input(self):
        requests = [self.packet(self.values, total=8), self.packet(self.values, estimated=True),
                    self.packet(self.values + self.values[:1]),
                    self.packet(self.values + [('24/12/2026', -440)]),
                    self.packet(self.values + [('12/10/2026', None)])]
        for raw in requests:
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                dead_sea.parse(raw, self.today)

    @patch.object(dead_sea, 'FIRST_DAY', date(2026, 10, 1))
    def test_no_write_on_unchanged_invalid_or_truncated_response(self):
        with TemporaryDirectory() as d:
            root = Path(d)
            dead_sea.refresh(root, self.today, lambda _: self.packet(self.values))
            content = (root / dead_sea.FILE).read_bytes()
            self.assertIn('unchanged', dead_sea.refresh(root, date(2026, 12, 24), lambda _: self.packet(self.values)))
            for raw in [self.packet(self.values, total=4), self.packet(self.values[1:]),
                        self.packet([self.values[0], self.values[2]])]:
                with self.assertRaises(ValueError):
                    dead_sea.refresh(root, self.today, lambda _: raw)
                self.assertEqual((root / dead_sea.FILE).read_bytes(), content)
