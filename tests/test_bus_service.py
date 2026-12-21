import json
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.ingest import bus_service as bus

DAY = date(2019, 4, 15)
RESOURCE = 'aa9a1ac4-f3df-4515-bf33-6130cea6185c'


def envelope(data):
    return json.dumps({'success': True, 'result': data}).encode()


def package(stamp='2019-02-23', license_id='other-open'):
    return envelope({'id': bus.PACKAGE, 'organization': {'name': 'ministry_of_transport'},
                     'license_id': license_id, 'isopen': True, 'resources': [
                         {'id': RESOURCE, 'name': 'מאגר תכנון וביצוע אוטובוסים 2019',
                          'format': 'CSV', 'datastore_active': True, 'size': 50, 'last_modified': stamp}]})


def records(rows=None, **extra):
    if rows is None:
        rows = [[1, 2019, 1, 3], [2, 2019, 1, 5], [3, 2019, 2, 7]]
    return envelope({'resource_id': RESOURCE, 'fields': [{'id': k} for k in bus.FIELDS],
                     'total': len(rows), 'records': [dict(zip(bus.FIELDS, r)) for r in rows], **extra})


class BusServiceTests(unittest.TestCase):
    def test_sums_records_by_calendar_month_and_rejects_incomplete_or_invalid_data(self):
        kw = dict(year=2019, resource_id=RESOURCE, today=DAY)
        self.assertEqual(bus.aggregate(records(), **kw), ([['2019-01', 8], ['2019-02', 7]], 3))
        for raw in (records(total_was_estimated=True), records([[1, 2019, 1, 5], [3, 2019, 2, 7]]),
                    records([[1, 2019, 1, 5], [2, 2019, 3, 7]]), records([[1, 2019, 1, None]]),
                    records([[1, 2019, 1, -1]]), records([[1, 2019, 4, 1]])):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                bus.aggregate(raw, **kw)

    def test_checks_metadata_and_keeps_last_good_if_upstream_changes_mid_read(self):
        with TemporaryDirectory() as directory:
            target = Path(directory)
            def fetch(url):
                return package() if url == bus.METADATA else records()
            self.assertIn('updated', bus.refresh(output=target, today=DAY, fetcher=fetch))
            original = (target / bus.FILE).read_bytes()
            calls = []
            def cached(url):
                calls.append(url)
                return fetch(url)
            self.assertIn('unchanged', bus.refresh(output=target, today=DAY, fetcher=cached))
            self.assertEqual(calls, [bus.METADATA])
            responses = iter((package('2019-03-01'), records(), package('2019-03-02')))
            with self.assertRaises(ValueError):
                bus.refresh(output=target, today=DAY, fetcher=lambda _: next(responses))
            with self.assertRaises(ValueError):
                bus.refresh(output=target, today=DAY, fetcher=lambda _: package(license_id='closed'))
            self.assertEqual((target / bus.FILE).read_bytes(), original)

    def test_published_values_and_provenance_match_verified_examples(self):
        x = json.loads((bus.OUTPUT / bus.FILE).read_text())
        months = dict(x['rows'])
        self.assertEqual(x['source'], bus.METADATA)
        self.assertEqual(len(months), len(x['rows']))
        self.assertEqual(x['last'], x['rows'][-1][0])
        self.assertGreaterEqual(x['last'], '2026-02')
        self.assertTrue(all(r[1] > 0 for r in x['rows']))
        self.assertTrue(all(r['recordCount'] > 0 and len(r['sha256']) == 64 for r in x['resources'].values()))
        # These sums were independently matched against the official cached resources.
        if x['resources']['2026']['modified'].startswith('2026-06-16'):
            self.assertEqual((months['2026-01'], months['2026-02']), (2786149, 2568424))
