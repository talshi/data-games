import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import unquote_plus

from scripts.ingest import knesset_laws_by_knesset as terms


class FakeFetcher:
    def __init__(self, counts, total=None, catalogue=None):
        self.counts, self.total, self.catalogue = counts, total, catalogue
        self.urls = []

    def __call__(self, url):
        self.urls.append(url)
        decoded = unquote_plus(url)
        if url == terms.SOURCE:
            return self.catalogue or json.dumps({
                'success': True,
                'result': {'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': True,
                           'license_id': 'other-open',
                           'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        if 'KnessetNum' not in decoded:
            return f'{self.total if self.total is not None else sum(self.counts.values())}\n'.encode()
        for number, count in self.counts.items():
            if decoded.rstrip().endswith(f'KnessetNum eq {number}'):
                return f'{count}\n'.encode()
        return b'0\n'


class KnessetTermTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.output = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def counts(self):
        counts = {number: 100 + number for number in range(1, 6)}
        counts[6] = 4
        return counts

    def test_excludes_current_term_and_reconciles(self):
        message = terms.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts()), output=self.output)
        self.assertIn('current Knesset 6 excluded', message)
        snapshot = json.loads((self.output / terms.FILE).read_text())
        self.assertEqual((snapshot['first'], snapshot['last'], snapshot['currentTerm']), (1, 5, 6))
        self.assertEqual(snapshot['rows'][-1], [5, 105])
        self.assertEqual(snapshot['total'], sum(range(101, 106)))

    def test_rejects_mismatch_and_licence_change(self):
        with self.assertRaisesRegex(ValueError, 'do not reconcile'):
            terms.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts(), total=3), output=self.output)
        catalogue = json.dumps({'success': True, 'result': {
            'name': 'odata', 'organization': {'name': 'knesset'}, 'isopen': True, 'license_id': 'cc-by',
            'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()
        with self.assertRaisesRegex(ValueError, 'publisher, licence or service changed'):
            terms.refresh(today=date(2026, 12, 29),
                         fetcher=FakeFetcher(self.counts(), catalogue=catalogue), output=self.output)

    def test_identical_rerun_keeps_snapshot(self):
        terms.refresh(today=date(2026, 12, 29), fetcher=FakeFetcher(self.counts()), output=self.output)
        before = (self.output / terms.FILE).read_text()
        self.assertIn('unchanged through Knesset 5', terms.refresh(today=date(2026, 12, 29),
                                                                     fetcher=FakeFetcher(self.counts()), output=self.output))
        self.assertEqual((self.output / terms.FILE).read_text(), before)
