import json
import unittest
from collections import Counter

from scripts.ingest import road_zones


class RoadZonesTest(unittest.TestCase):
    def test_selected_rows(self):
        data = json.loads((road_zones.OUTPUT / road_zones.FILE).read_text())
        counts = Counter(row[0] for row in data['rows'])
        self.assertEqual(len(data['rows']),2637)
        self.assertEqual(len(counts),826)
        self.assertEqual(counts['גבעת זאב'],6)
        self.assertEqual(len([row for row in data['rows'] if 'גבעת זאב' in row[0]]),8)
        self.assertEqual(len({row[1] for row in data['rows']}),2637)
        self.assertTrue(all(len(row)==5 for row in data['rows']))
        self.assertEqual(data['edition'],'202609')

    def test_short_or_wrong_resource_fails(self):
        for packet in [{'success':False}, {'success':True,'result':{'resource_id':road_zones.RESOURCE,'total':0,'records':[]}}]:
            with self.assertRaises(ValueError):
                road_zones.parse(json.dumps(packet))


if __name__ == '__main__':
    unittest.main()
