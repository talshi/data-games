from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest

from scripts.ingest.indicators import SOURCES, cpi, refresh, temperature

TODAY = date(2010, 4, 20)


def cbs(records=None):
    if records is None:
        records = [dict(year=2010, month=m, percentYear=1.4, percent=change)
                   for m, change in [(3, -0.2), (2, 0.0), (1, 1.5)]]
    return json.dumps({'month': [{'code': 120010, 'name': 'מדד המחירים לצרכן - כללי', 'date': records}],
                       'paging': {'current_page': 1, 'last_page': 1, 'next_url': None, 'total_items': len(records)}}).encode()


class IndicatorTests(unittest.TestCase):
    def test_cbs_preserves_negative_zero_and_annual_values(self):
        self.assertEqual(cpi(cbs(), TODAY), [['2010-01', 1.4, 1.5], ['2010-02', 1.4, 0.0], ['2010-03', 1.4, -0.2]])

    def test_cbs_rejects_errors_and_gaps(self):
        records = json.loads(cbs())['month'][0]['date']
        for rows in ([records[0], records[2]], records + [records[1]],
                     records + [dict(records[0], month=4)], [dict(records[0], percentYear=None), *records[1:]]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                cpi(cbs(rows), TODAY)
        paged = json.loads(cbs())
        paged['paging']['last_page'] = 2
        with self.assertRaises(ValueError):
            cpi(json.dumps(paged).encode(), TODAY)

    def test_nasa_keeps_only_complete_years_and_preserves_values(self):
        header = 'Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON\n'
        observations = ',.10' * 12
        tail = ',***' * 5
        raw = f'{header}1880{observations},-.17{tail}\n1881{observations},***{tail}\n'.encode()
        current = date(1881, 9, 25)
        self.assertEqual(temperature(raw, current), [['1880', -0.17]])
        for invalid in (raw.replace(b'1881', b'1882'), raw.replace(b'-.17', b'***'), raw.replace(b'J-D', b'D-J')):
            with self.assertRaises(ValueError):
                temperature(invalid, current)

    def test_refresh_leaves_old_snapshot_when_publisher_fails_or_unchanged(self):
        with TemporaryDirectory() as directory:
            target = Path(directory)
            self.assertIn('updated', refresh('cpi', today=TODAY, output=target, fetcher=lambda _: cbs()))
            path = target / 'cpi.json'
            saved = path.read_bytes()
            self.assertIn('unchanged', refresh('cpi', today=date(2010, 4, 29), output=target, fetcher=lambda _: cbs()))
            self.assertEqual(path.read_bytes(), saved)
            records = json.loads(cbs())['month'][0]['date']
            for raw in (b'{', cbs(records[1:])):
                with self.assertRaises(ValueError):
                    refresh('cpi', today=TODAY, output=target, fetcher=lambda _, payload=raw: payload)
                self.assertEqual(path.read_bytes(), saved)

    def test_committed_files_are_small_and_match_registry(self):
        for key, (url, _) in SOURCES.items():
            path = Path(f'data/indicators/{key}.json')
            x = json.loads(path.read_text())
            self.assertLess(path.stat().st_size, 25_000)
            self.assertEqual(x['source'], url)
            self.assertEqual(x['last'], x['rows'][-1][0])
            self.assertRegex(x['inputSha256'], r'^[a-f0-9]{64}$')
