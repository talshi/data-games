import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import unquote_plus

from scripts.ingest import knesset_laws as laws


class FakeFetcher:
    def __init__(self, counts, total=None, early=0, catalogue=None):
        self.counts, self.total, self.early = counts, total, early
        self.catalogue, self.urls = catalogue, []

    def __call__(self, url):
        self.urls.append(url)
        url = unquote_plus(url)
        if url == laws.SOURCE:
            return self.catalogue or json.dumps({
                'success': True,
                'result': {'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': True,
                           'license_id': 'other-open',
                           'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        if 'PublicationDate ne null' in url:
            return f'{self.early}\n'.encode()
        if f"datetime'{laws.FIRST_YEAR}-01-01" in url and '2026-01-01' in url:
            return f'{self.total if self.total is not None else sum(self.counts.values())}\n'.encode()
        for year, count in self.counts.items():
            if f"datetime'{year}-01-01" in url and f"datetime'{year + 1}-01-01" in url:
                return f'{count}\n'.encode()
        raise AssertionError(url)


class KnessetLawsTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.output = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def counts(self):
        return {year: 50 + year % 7 for year in range(1949, 2026)}

    def test_writes_complete_years_and_reconciles(self):
        message = laws.refresh(today=date(2026, 12, 28), fetcher=FakeFetcher(self.counts()), output=self.output)
        self.assertIn('77 calendar years', message)
        snapshot = json.loads((self.output / laws.FILE).read_text())
        self.assertEqual((snapshot['first'], snapshot['last'], len(snapshot['rows'])), ('1949', '2025', 77))
        self.assertEqual(snapshot['rows'][0], ['1949', 50 + 1949 % 7])
        self.assertEqual(snapshot['total'], sum(self.counts().values()))

    def test_rejects_mismatched_totals_early_records_and_changed_licence(self):
        with self.assertRaisesRegex(ValueError, 'do not reconcile'):
            laws.refresh(today=date(2026, 12, 28), fetcher=FakeFetcher(self.counts(), total=1), output=self.output)
        with self.assertRaisesRegex(ValueError, 'before the reviewed period'):
            laws.refresh(today=date(2026, 12, 28), fetcher=FakeFetcher(self.counts(), early=3), output=self.output)
        catalogue = json.dumps({'success': True, 'result': {
            'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': True, 'license_id': 'cc-by',
            'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        with self.assertRaisesRegex(ValueError, 'publisher, licence or service changed'):
            laws.refresh(today=date(2026, 12, 28), fetcher=FakeFetcher(self.counts(), catalogue=catalogue),
                         output=self.output)

    def test_january_holds_previous_year_and_identical_rerun_keeps_snapshot(self):
        laws.refresh(today=date(2026, 12, 28), fetcher=FakeFetcher(self.counts()), output=self.output)
        before = (self.output / laws.FILE).read_text()
        self.assertIn('unchanged through 2025', laws.refresh(today=date(2026, 12, 28),
                                                                  fetcher=FakeFetcher(self.counts()), output=self.output))
        self.assertEqual((self.output / laws.FILE).read_text(), before)
        laws.refresh(today=date(2027, 1, 5), fetcher=FakeFetcher({year: 1 for year in range(1949, 2026)}),
                     output=self.output)
        self.assertEqual(json.loads((self.output / laws.FILE).read_text())['last'], '2025')
