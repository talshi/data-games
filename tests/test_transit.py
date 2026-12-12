from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from scripts.ingest import transit


class TransitIngestTests(unittest.TestCase):
    def setUp(self):
        self.row = dict(StationId=2228, CityName='אבו גוש', StationOperatorTypeName='מפעילי אוטובוסים', Lat=31.806622, Long=35.114168)

    def test_validation_and_field_preservation(self):
        snap = transit.build_snapshot([self.row], '2026-12-01', '2026-12-12')
        self.assertEqual(snap['rows'], [[2228, 0, 0, 31.806622, 35.114168]])
        self.assertEqual(snap['cities'], ['אבו גוש'])
        self.assertEqual(snap['modes'], ['מפעילי אוטובוסים'])
        for patch_data in (dict(CityName=''), dict(Lat=None), dict(Lat=35.114168, Long=31.806622), dict(Long=float('nan'))):
            altered = deepcopy(self.row)
            altered.update(patch_data)
            with self.subTest(patch_data=patch_data), self.assertRaises(ValueError):
                transit.build_snapshot([altered], '2026-12-01', '2026-12-12')
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            transit.build_snapshot([self.row, self.row], '2026-12-01', '2026-12-12')

    def test_incomplete_or_changed_source_never_replaces_snapshot(self):
        with patch.object(transit, 'resource_version', return_value='2026-12-01'), patch.object(transit, 'replace_snapshot') as replace:
            with patch.object(transit, 'query', return_value=dict(records=[self.row], total=2, total_was_estimated=False)), self.assertRaisesRegex(ValueError, 'incomplete'):
                transit.main()
            replace.assert_not_called()
        with patch.object(transit, 'resource_version', side_effect=['2026-12-01', '2026-12-02']), patch.object(transit, 'replace_snapshot') as replace:
            with patch.object(transit, 'query', return_value=dict(records=[self.row], total=1, total_was_estimated=False)), self.assertRaisesRegex(ValueError, 'changed'):
                transit.main()
            replace.assert_not_called()

    def test_replacement_preserves_old_bytes_on_write_failure(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'snapshot.json'
            path.write_text('{"old":true}', encoding='utf8')
            with self.assertRaises(TypeError):
                transit.replace_snapshot(dict(invalid=object()), path)
            self.assertEqual(json.loads(path.read_text()), {'old': True})
            self.assertEqual(list(path.parent.iterdir()), [path])
            transit.replace_snapshot(dict(valid=True), path)
            self.assertEqual(json.loads(path.read_text()), {'valid': True})
