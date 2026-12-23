from datetime import date
from io import BytesIO
import unittest
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from scripts.ingest import museum_visits as m


def packet(*, mismatch=False, wrong_scope=False):
    root = ET.Element('root')
    periods = [(2019+i//12, i%12) for i in range(93)]
    month = [f'{m.MONTHS[n]} {y}' for y,n in periods]
    quarter = [f'{m.MONTHS[n]} - {m.MONTHS[n+2]} {y} (Q{(n//3-1)%4+1})' for y,n in periods[::3]]
    quarter[6] += ' [r]'

    def row(sheet, cells):
        node = ET.SubElement(sheet, m.TABLE+'table-row')
        for v in cells:
            c = ET.SubElement(node, m.TABLE+'table-cell', {m.OFFICE+'value-type': 'float' if type(v)==int else 'string'})
            if type(v)==int:
                c.set(m.OFFICE+'value', str(v))
            else:
                ET.SubElement(c, m.TEXT+'p').text = v

    for name, periods, values in [('Table_1a', month, [12550, 0, 540]*31),
                                  ('Table_1b', quarter, [13090 + int(mismatch)]*31)]:
        tab = ET.SubElement(root, m.TABLE+'table', {m.TABLE+'name':name})
        row(tab, ['Museum Name','Museum Group','Coverage',*periods,'Notes'])
        for i, (_, label) in enumerate(m.GROUPS):
            row(tab, [label,label,'Museum site' if i==0 and wrong_scope else 'Museum group',*values,''])
    raw = BytesIO()
    with ZipFile(raw, mode='w') as z:
        z.writestr('content.xml', ET.tostring(root))
    return raw.getvalue()


class MuseumVisitsTest(unittest.TestCase):
    def test_group_series_are_rounded_and_published_zeros_preserved(self):
        snapshot = m.parse(packet(), date(2026,12,23))
        self.assertEqual(len(snapshot['groups']),4)
        self.assertEqual(len(snapshot['groups'][0][2]),93)
        self.assertEqual(snapshot['groups'][0][2][:3],[['2019-01',13],['2019-02',0],['2019-03',1]])
        self.assertEqual(snapshot['groups'][0][2][-1][0], '2026-09')

    def test_mismatched_counts_and_scope_rejected(self):
        for data in (packet(mismatch=True),packet(wrong_scope=True)):
            with self.assertRaises(ValueError):
                m.parse(data, date(2026,12,23))
        with self.assertRaises(ValueError):
            m.rounded_thousands(499)
