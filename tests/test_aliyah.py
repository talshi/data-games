import json
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from scripts.ingest import aliyah


def response(result):
    return json.dumps({'success': True, 'result': result}).encode()


class AliyahTest(unittest.TestCase):
    def test_live_query_projects_only_time_fields_and_exports_national_counts(self):
        ids = {y: f'{y:08d}-0000-0000-0000-000000000000' for y in aliyah.YEARS}

        def fixture(url):
            if url == aliyah.PACKAGE:
                return response({'id': aliyah.PACKAGE_ID, 'license_title': 'Other (Open)',
                    'organization': {'title': 'משרד העלייה והקליטה'}, 'resources': [
                        {'id': rid, 'name': f'עולים חדשים - {y}', 'datastore_active': True}
                        for y, rid in ids.items()]})
            params = parse_qs(urlparse(url).query)
            rid = params['resource_id'][0]
            year = int(rid[:8])
            y, m = ('שנת עלייה', 'חודש עלייה') if year == 2024 else ('year_aliya', 'month_aliya')
            self.assertEqual(params['fields'], [f'{y},{m}'])
            return response({'resource_id': rid, 'total': 13,
                'records': [{y: str(year), m: month} for month in [1, *range(1, 13)]]})

        value = aliyah.snapshot(fixture, date(2026, 12, 23))
        self.assertEqual(value['recordCount'], 143)
        self.assertEqual(len(value['rows']), 132)
        self.assertEqual(value['rows'][0], ['2015-01', 2])
        self.assertEqual(value['rows'][-1], ['2025-12', 1])

    def test_rejects_incomplete_or_inexact_data_and_unrequested_fields(self):
        rows = [{'year_aliya': 2023, 'month_aliya': month} for month in range(1, 13)]
        for records, total, estimated in [(rows[:-1], 12, False), (rows[:-1], 11, False),
                (rows, 12, True), ([dict(row, extra='unexpected') for row in rows], 12, False)]:
            packet = response({'resource_id': 'r', 'total': total, 'records': records,
                'total_was_estimated': estimated})
            with self.assertRaises(ValueError):
                aliyah.monthly(2023, 'r', lambda _: packet)

    def test_snapshot_is_aggregate_only_and_matches_published_file_totals(self):
        value = json.loads((Path('data/indicators') / aliyah.FILE).read_text())
        rows = value['rows']
        self.assertEqual([period for period, _ in rows],
            [f'{year}-{month:02}' for year in aliyah.YEARS for month in range(1, 13)])
        self.assertTrue(all(type(count) is int and count > 0 for _, count in rows))
        self.assertEqual(sum(count for _, count in rows), 384688)
        self.assertEqual(sum(count for period, count in rows if period.startswith('2025-')), 22423)
        self.assertEqual(sum(count for period, count in rows if period.startswith('2024-')), 32678)


if __name__ == '__main__':
    unittest.main()
