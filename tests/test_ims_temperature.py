import unittest
from datetime import date, timedelta

from scripts.ingest.ims_temperature import RESOURCE, parse_station


def row(i, day, station='ZEMAH', high='26', low='14'):
    return {'_id': i, 'Station': station, 'Year': str(day.year), 'Month': str(day.month),
            'Day': str(day.day), 'TX(homog)': high, 'TN(homog)': low}


def payload(rows):
    return {'resource_id': RESOURCE, 'records': rows, 'total': len(rows), 'total_was_estimated': False}


class ImsTemperatureTests(unittest.TestCase):
    def test_leap_year_requires_every_date(self):
        first = date(2016, 1, 1)
        rows = [row(i+1, first + timedelta(days=i)) for i in range(366)]
        result, missing, duplicates = parse_station(payload(rows), 'ZEMAH', set())
        self.assertEqual((result[-2], missing, duplicates), (['2016', 26, 14, 366], 0, 0))
        rows[59]['TN(homog)'] = '-99.9'
        another_year = [row(i+367, date(2017, 1, 1) + timedelta(days=i)) for i in range(365)]
        result, missing, _ = parse_station(payload(rows + another_year), 'ZEMAH', set())
        self.assertEqual(result[-2], ['2016', None, None, 365])
        self.assertEqual(missing, 1)

    def test_known_duplicate_uses_only_complete_pair(self):
        first = date(2017, 1, 1)
        rows = [row(i+1, first + timedelta(days=i)) for i in range(365)]
        target = date(2017, 8, 19)
        result, missing, duplicates = parse_station(payload(rows + [row(366, target, low='-99.9')]), 'ZEMAH', set())
        self.assertEqual((result[-1], missing, duplicates), (['2017', 26, 14, 365], 1, 1))
        with self.assertRaisesRegex(ValueError, 'conflicting'):
            parse_station(payload(rows + [row(366, target, low='13')]), 'ZEMAH', set())

    def test_rejects_incomplete_wrong_or_corrupt_results(self):
        day = date(2017, 1, 1)
        with self.assertRaisesRegex(ValueError, 'Incomplete'):
            parse_station({**payload([row(1, day)]), 'total': 2}, 'ZEMAH', set())
        with self.assertRaisesRegex(ValueError, 'Unexpected station'):
            parse_station(payload([row(1, day, 'ELAT')]), 'ZEMAH', set())
        with self.assertRaisesRegex(ValueError, 'Invalid or conflicting'):
            parse_station(payload([row(1, day, high='8')]), 'ZEMAH', set())
        with self.assertRaisesRegex(ValueError, 'Unexpected duplicate'):
            parse_station(payload([row(1, day), row(2, day, low='-99.9')]), 'ZEMAH', set())
