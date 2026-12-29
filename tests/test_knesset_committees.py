import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import unquote_plus

from scripts.ingest import knesset_committees as sessions


class FakeFetcher:
    def __init__(self, counts, total=None, cancelled=7, catalogue=None):
        self.counts, self.total, self.cancelled = counts, total, cancelled
        self.catalogue, self.urls = catalogue, []

    def __call__(self, url):
        self.urls.append(url)
        decoded = unquote_plus(url)
        if url == sessions.SOURCE:
            return self.catalogue or json.dumps({
                'success': True,
                'result': {'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': True,
                           'license_id': 'other-open',
                           'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        if "StatusDesc eq 'מבוטלת'" in decoded and 'StartDate' not in decoded:
            return f'{self.cancelled}\n'.encode()
        if f"datetime'{sessions.FIRST_YEAR}-01-01" in decoded and '2026-01-01' in decoded:
            return f'{self.total if self.total is not None else sum(self.counts.values())}\n'.encode()
        for year, count in self.counts.items():
            if f"datetime'{year}-01-01" in decoded and f"datetime'{year + 1}-01-01" in decoded:
                return f'{count}\n'.encode()
        raise AssertionError(url)


class KnessetCommitteeTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.output = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def counts(self):
        return {year: 100 + year % 11 for year in range(1948, 2026)}

    def test_writes_complete_years_and_reconciles(self):
        message = sessions.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts()), output=self.output)
        self.assertIn('78 calendar years', message)
        snapshot = json.loads((self.output / sessions.FILE).read_text())
        self.assertEqual((snapshot['first'], snapshot['last'], len(snapshot['rows'])), ('1948', '2025', 78))
        self.assertEqual(snapshot['rows'][0], ['1948', 100 + 1948 % 11])
        self.assertEqual(snapshot['cancelled'], 7)
        self.assertEqual(snapshot['total'], sum(self.counts().values()))

    def test_rejects_mismatch_and_changed_licence(self):
        with self.assertRaisesRegex(ValueError, 'do not reconcile'):
            sessions.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts(), total=5), output=self.output)
        catalogue = json.dumps({'success': True, 'result': {
            'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': False, 'license_id': 'other-open',
            'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        with self.assertRaisesRegex(ValueError, 'publisher, licence or service changed'):
            sessions.refresh(today=date(2026, 12, 29),
                            fetcher=FakeFetcher(self.counts(), catalogue=catalogue), output=self.output)

    def test_identical_rerun_keeps_snapshot_and_january_holds_previous_year(self):
        sessions.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts()), output=self.output)
        before = (self.output / sessions.FILE).read_text()
        self.assertIn('unchanged through 2025', sessions.refresh(today=date(2026, 12, 29),
                                                                    fetcher=FakeFetcher(self.counts()), output=self.output))
        self.assertEqual((self.output / sessions.FILE).read_text(), before)
        sessions.refresh(today=date(2027, 1, 9), fetcher=FakeFetcher({year: 3 for year in range(1948, 2026)}),
                         output=self.output)
        self.assertEqual(json.loads((self.output / sessions.FILE).read_text())['last'], '2025')
