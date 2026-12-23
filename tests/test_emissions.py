import json
import unittest

from scripts.ingest import emissions


class EmissionsTest(unittest.TestCase):
    def fixture(self):
        return [dict(zip(emissions.FIELDS, (str(y), 'אוויר', 'site', '095', q)))
                for y in emissions.YEARS for q in [{2024:'15,625,715', 2025:'6,570,521'}.get(y, '80,000,000')]]

    def packet(self, rows):
        return json.dumps({'success': True, 'result': {'resource_id': emissions.RESOURCE,
            'total': len(rows), 'records': rows}}).encode()

    def test_threshold_and_units(self):
        rows = self.fixture()
        included = emissions.parse(self.packet(rows + [dict(rows[-1], MisparAtarSvivati='other', KamutPlita=emissions.BELOW)]))
        self.assertEqual(included[0], ['2012', 80.0]); self.assertEqual(included[-1], ['2025', 6.57])

    def test_rejects_duplicate_unknown_missing_or_report_difference(self):
        rows = self.fixture()
        for r in [rows+rows[:1], rows[:-1], rows[:-1]+[dict(rows[-1],KamutPlita='unk')], rows[:-1]+[dict(rows[-1],KamutPlita='999')]]:
            with self.assertRaises(ValueError):
                emissions.parse(self.packet(r))

    def test_committed_annual_series(self):
        data = json.loads((emissions.OUTPUT / emissions.FILE).read_text())
        self.assertEqual(len(data['rows']), 14)
        self.assertEqual(data['rows'][0], ['2012', 117.72]); self.assertEqual(data['rows'][-1], ['2025', 6.57])


if __name__ == '__main__':
    unittest.main()
