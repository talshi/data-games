"""Round and verify selected monthly museum-group visits from the DCMS workbook."""
import argparse
import hashlib
from datetime import date
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from .indicators import USER_AGENT, write_snapshot

PAGE = 'https://www.gov.uk/government/statistical-data-sets/museums-and-galleries-monthly-visits'
URL = 'https://assets.publishing.service.gov.uk/media/6b04511ae676615eab145923/Monthly_and_Quarterly_Visits_to_DCMS-sponsored_Museums_and_Galleries_-_to_September_2026_data_tables.ods'
OUTPUT = Path(__file__).resolve().parents[2] / 'data' / 'survey' / 'uk-museum-visits.json'
TABLE = '{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
OFFICE = '{urn:oasis:names:tc:opendocument:xmlns:office:1.0}'
TEXT = '{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
GROUPS = [('british-museum', 'British Museum'), ('national-gallery', 'National Gallery'),
          ('tate', 'Tate Total'), ('vam', 'V&A Total')]
MONTHS = ('January February March April May June July August September October November December').split()


def table_rows(root, name):
    sheets = [e for e in root.iter(TABLE+'table') if e.get(TABLE+'name') == name]
    if len(sheets) != 1:
        raise ValueError('Missing or repeated workbook sheet')
    for row in sheets[0].iter(TABLE+'table-row'):
        cells = []
        for cell in row:
            if cell.tag in (TABLE+'table-cell', TABLE+'covered-table-cell'):
                remaining = 256 - len(cells)
                cells.extend([cell] * min(remaining, int(cell.get(TABLE+'number-columns-repeated', '1'))))
        yield cells


def cell_text(cell):
    return ' '.join(''.join(p.itertext()) for p in cell.iter(TEXT+'p')).strip()


def whole(cell):
    if cell.get(OFFICE+'value-type') != 'float':
        raise ValueError('Expected a published numeric visit count')
    n = Decimal(cell.get(OFFICE+'value', 'NaN'))
    if not n.is_finite() or n < 0 or n != n.to_integral_value():
        raise ValueError('Invalid or estimated visit count for selected group')
    return int(n)


def rounded_thousands(n):
    # These series have no published counts between 1 and 499. Do not conflate a
    # future small but positive count with a source-published zero.
    if 0 < n < 500:
        raise ValueError('Positive count would round to zero')
    return (n + 500) // 1000


def selected(root, tab, columns):
    rows = list(table_rows(root, tab))
    header = next((r for r in rows if r and cell_text(r[0]) == 'Museum Name'), None)
    if not header or [cell_text(c) for c in header[1:3]] != ['Museum Group', 'Coverage']:
        raise ValueError('Invalid museum workbook header')
    if [cell_text(c).removesuffix(' [r]') for c in header[3:3+len(columns)]] != columns or cell_text(header[3+len(columns)]) != 'Notes':
        raise ValueError('Museum periods changed or are not contiguous')
    groups = {}
    for row in rows:
        if len(row) < 3 or cell_text(row[2]) != 'Museum group':
            continue
        label = cell_text(row[0])
        if label not in dict(GROUPS).values():
            continue
        if label in groups or len(row) < 3 + len(columns):
            raise ValueError('Duplicate or incomplete museum group')
        groups[label] = [whole(c) for c in row[3:3+len(columns)]]
    if set(groups) != set(dict(GROUPS).values()):
        raise ValueError('Expected all four selected museum groups')
    return groups


def parse(raw, today):
    with ZipFile(BytesIO(raw)) as archive:
        info = archive.getinfo('content.xml')
        if info.file_size > 8_000_000:
            raise ValueError('Unexpected workbook size')
        root = ET.fromstring(archive.read(info))
    months = [(2019+i//12, i%12) for i in range(93)]
    monthly = selected(root, 'Table_1a', [f'{MONTHS[m]} {y}' for y, m in months])
    quarterly = selected(root, 'Table_1b', [f'{MONTHS[m]} - {MONTHS[m+2]} {y} (Q{(m//3-1)%4+1})' for y,m in months[::3]])
    groups = []
    for key, label in GROUPS:
        values = monthly[label]
        if [sum(values[i:i+3]) for i in range(0, len(values), 3)] != quarterly[label]:
            raise ValueError('Monthly counts do not match published quarters')
        groups.append([key, label, [[f'{y}-{m+1:02}', rounded_thousands(n)] for (y,m),n in zip(months,values)]])
    return {'schema': 1, 'source': PAGE, 'workbook': URL, 'retrievedOn': today.isoformat(),
            'inputSha256': hashlib.sha256(raw).hexdigest(), 'groups': groups}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    if args.input:
        raw = args.input.read_bytes()
    else:
        with urlopen(Request(URL, headers={'User-Agent': USER_AGENT}), timeout=15) as response:
            raw = response.read(1000001)
    if len(raw) > 1000000:
        raise ValueError('Unexpected workbook download size')
    packet = parse(raw, date.today())
    if args.output.exists():
        import json
        previous = json.loads(args.output.read_text())
        if all(previous.get(k) == packet[k] for k in ('source','workbook','inputSha256','groups')):
            print('Museums: source and derived series unchanged')
            return
    write_snapshot(args.output, packet)
    print(f'Museums: {len(packet["groups"])} groups, {len(packet["groups"][0][2])} months')


if __name__ == '__main__':
    main()
