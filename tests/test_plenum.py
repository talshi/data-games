import hashlib
import json
import unittest
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory

from scripts.ingest import plenum


def fake_meta(licence='other-open'):
    return json.dumps({'success': True, 'result': {'name': 'odata', 'organization': {'name': 'knesset'},
        'isopen': True, 'license_id': licence, 'resources': [{'url': 'http://knesset.gov.il/Odata/ParliamentInfo.svc/'}]}}).encode()


class PlenumTests(unittest.TestCase):
    def test_rejects_bad_counts_and_reconciles_every_accepted_year(self):
        for value in (b'{}', b'', b'-1', b'1.0', b'100000'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                plenum.read_count(value)
        with TemporaryDirectory() as directory:
            target = Path(directory)
            day = date(2006, 2, 10)
            data = {plenum.SOURCE: fake_meta(), plenum.count_url(2004, 2005): b'112',
                    plenum.count_url(2005, 2006): b'103', plenum.count_url(2004, 2006): b'215'}
            self.assertIn('updated through 2005', plenum.refresh(output=target, today=day, fetcher=data.__getitem__))
            path = target / plenum.FILE
            old = path.read_bytes()
            self.assertIn('unchanged through 2005', plenum.refresh(output=target, today=day, fetcher={ }.__getitem__))
            data[plenum.count_url(2004, 2006)] = b'211'
            with self.assertRaises(ValueError):
                plenum.refresh(output=target, today=day, fetcher=data.__getitem__, force=True)
            data[plenum.SOURCE] = fake_meta('closed')
            with self.assertRaises(ValueError):
                plenum.refresh(output=target, today=day, fetcher=data.__getitem__, force=True)
            self.assertEqual(path.read_bytes(), old)

    def test_committed_aggregate_is_compact_and_matches_source_provenance(self):
        path = plenum.OUTPUT / plenum.FILE
        snapshot = json.loads(path.read_text())
        self.assertLess(path.stat().st_size, 4096)
        self.assertEqual(snapshot['source'], plenum.SOURCE)
        self.assertEqual(snapshot['totalSource'], plenum.count_url(2004, int(snapshot['last']) + 1))
        self.assertEqual(snapshot['total'], sum(n for _, n in snapshot['rows']))
        self.assertEqual(snapshot['rows'], [[str(yr), n] for yr, (_, n) in enumerate(snapshot['rows'], 2004)])
        response = ''.join(f'{y}:{n}\n' for y, n in snapshot['rows']).encode()
        self.assertEqual(snapshot['inputSha256'], hashlib.sha256(response).hexdigest())
