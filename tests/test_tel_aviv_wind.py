import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from unittest.mock import patch

from scripts.ingest import tel_aviv_wind as wind


def payload(months):
    days, values = [], []
    for month in months:
        year, number = int(month[:4]), int(month[5:])
        end = (date(year + number // 12, number % 12 + 1, 1) - __import__('datetime').timedelta(days=1)).day
        for day in range(1, end + 1):
            days.append(f'{month}-{day:02d}')
            values.append(20.0)
    return json.dumps({'latitude': 32.09, 'longitude': 34.78, 'elevation': 17.0,
                       'daily_units': {'wind_speed_10m_max': 'km/h'},
                       'daily': {'time': days, 'wind_speed_10m_max': values}}).encode()


class WindTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.output = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def test_keeps_complete_months_only_and_drops_the_current_one(self):
        raw = payload(['2025-10', '2025-11', '2025-12', '2026-01'])
        with patch.object(wind, 'FIRST_MONTH', '2025-10'):
            rows, _ = wind.parse(raw, date(2026, 1, 20))
        self.assertEqual([row[0] for row in rows], ['2025-10', '2025-11', '2025-12'])
        self.assertEqual(rows[-1][1], 20.0)

    def test_rejects_units_gaps_and_bad_values(self):
        with self.assertRaisesRegex(ValueError, 'shape'):
            wind.parse(json.dumps({'daily_units': {'wind_speed_10m_max': 'm/s'}, 'daily': {}}).encode(), date(2026, 1, 20))
        with patch.object(wind, 'FIRST_MONTH', '2025-11'):
            with self.assertRaisesRegex(ValueError, 'Invalid wind speed'):
                broken = json.loads(payload(['2025-11']))
                broken['daily']['wind_speed_10m_max'][3] = -5
                wind.parse(json.dumps(broken).encode(), date(2026, 1, 20))
            partial = json.loads(payload(['2025-11']))
            del partial['daily']['time'][5]
            del partial['daily']['wind_speed_10m_max'][5]
            with self.assertRaisesRegex(ValueError, 'Incomplete or missing month'):
                wind.parse(json.dumps(partial).encode(), date(2026, 1, 20))

    def test_refresh_writes_snapshot_and_stays_idempotent(self):
        raw = payload(['2025-11', '2025-12'])
        fetcher = lambda url: raw
        patcher = patch.object(wind, 'FIRST_MONTH', '2025-11')
        patcher.start()
        self.addCleanup(patcher.stop)
        message = wind.refresh(today=date(2026, 1, 20), fetcher=fetcher, output=self.output)
        self.assertIn('2 months through 2025-12', message)
        snapshot = json.loads((self.output / wind.FILE).read_text())
        self.assertEqual((snapshot['first'], snapshot['last'], snapshot['license']), ('2025-11', '2025-12', wind.LICENSE))
        self.assertIn('unchanged through 2025-12',
                      wind.refresh(today=date(2026, 1, 20), fetcher=fetcher, output=self.output))
