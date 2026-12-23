import json
import unittest

from scripts.ingest import customs


class CustomsTest(unittest.TestCase):
    def setUp(self):
        self.rows = [dict(zip(customs.FIELDS, [int(p[:4]), int(p[5:]), o,
            'יבוא מסחרי', 'מסחרי', 0, 1000, 0, 62, 400])) for p in customs.PERIODS for o in customs.OFFICES]

    def packet(self, rows, count=None):
        return json.dumps({'success': True, 'result': {'resource_id': customs.RESOURCE,
            'total': len(rows) if count is None else count, 'records': rows}}).encode()

    def test_filters_category_and_converts_exact_units(self):
        distractor = dict(self.rows[0]); distractor['האם אוטונומיה'] = 1
        actual = customs.parse(self.packet(self.rows + [distractor]))
        self.assertEqual(len(actual), 47)
        self.assertEqual(actual[0], ['2023-01', 1.0, 1.0, 1.0])
        self.assertEqual(actual[-1][0], '2026-11')

    def test_rejects_duplicate_or_missing_points(self):
        for rows, count in [(self.rows[:-1], None), (self.rows + self.rows[:1], None), (self.rows, 600)]:
            with self.subTest(count=count, length=len(rows)), self.assertRaises(ValueError):
                customs.parse(self.packet(rows, count))

    def test_snapshot_anchor(self):
        rows = json.loads(customs.OUTPUT.read_text())['groups'][0][2]
        self.assertEqual(rows[-1], ['2026-11', 128.7, 88.5, 38.9])


if __name__ == '__main__':
    unittest.main()
