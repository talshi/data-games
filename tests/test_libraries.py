import json
import unittest

from scripts.ingest import libraries


class LibrariesTest(unittest.TestCase):
    def fixture(self, rows, total=222):
        a = {'resource_id': libraries.RESOURCE, 'total': total, 'records': rows}
        return json.dumps({'success': True, 'result': a}).encode()

    def test_directory_validation_and_whitespace(self):
        t, a = libraries.FIELDS
        rows = [{t: 'יישוב', a: f'  רחוב   {i}  '} for i in range(222)]
        self.assertIn(['יישוב', 'רחוב 5'], libraries.parse(self.fixture(rows)))
        for bad in [rows[:-1], rows[:-1] + rows[:1], [dict(rows[0], phone='bad')] + rows[1:]]:
            with self.assertRaises(ValueError):
                libraries.parse(self.fixture(bad))

    def test_committed_snapshot_excludes_contact_fields(self):
        value = json.loads(libraries.OUTPUT.read_text()); rows = value['rows']
        self.assertEqual(value['edition'], '2019-11-10')
        self.assertEqual(len(rows), 222)
        self.assertTrue(all(len(row) == 2 and all(row) for row in rows))


if __name__ == '__main__':
    unittest.main()
