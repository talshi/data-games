"""Normalize reviewed annual public-government locality table captures.

Input: one local JSON capture per year, with year and rows; rows start with
headers and retain locality, code, counts by severity, rates, and deaths.
A dash or blank is kept as reported and is never converted to zero.
"""
import argparse
import json
from pathlib import Path
import re

EXPECTED = {2020: 201, 2021: 201, 2022: 202, 2023: 193, 2024: 192}
HEADERS = [
    'שם יישוב', 'סמל היישוב', 'תאונות דרכים עם נפגעים סה"כ',
    *('תאונות דרכים עם נפגעים לפי חומרה ' + x for x in ('קטלנית', 'קשה', 'קלה')),
    'תאונות דרכים עם נפגעים שיעור ל-1,000 תושבים',
    'תאונות דרכים עם נפגעים שיעור ל-1,000 כלי רכב', 'הרוגים',
]


def cell(value, rate=False):
    if value == '':
        return None
    if value == '-':
        return '—'
    pattern = r'(?:\d+|\d{1,3}(?:,\d{3})+)' + (r'\.\d{2}' if rate else '')
    if not re.fullmatch(pattern, value, re.ASCII):
        raise ValueError(f'Unexpected published cell: {value!r}')
    return value if rate else int(value.replace(',', ''))


def snapshot(directory, retrieved):
    results = []
    for year, expected in EXPECTED.items():
        year_str = str(year)
        packet = json.loads((directory / f'{year}.json').read_text(encoding='utf-8'))
        rows = packet['rows']
        if packet['year'] != year_str or rows[0] != HEADERS or len(rows) != expected + 1:
            raise ValueError(f'Check {year} heading, columns and row count')
        codes = set()
        for name, code, total, fatal, serious, slight, rate_people, rate_cars, deaths in rows[1:]:
            if not name.strip() or not re.fullmatch(r'[1-9][0-9]{0,3}', code) or code in codes:
                raise ValueError(f'Check {year} locality and unique code')
            codes.add(code)
            results.append([name, year_str, *(cell(x) for x in (total, fatal, serious, slight, deaths)),
                            cell(rate_people, True), cell(rate_cars, True), code])
    results.sort(key=lambda r: (r[0], -int(r[1]), int(r[-1])))
    return {'schema': 1, 'retrievedOn': retrieved, 'rows': results}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument('inputs', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--retrieved-on', required=True)
    args = parser.parse_args()
    output = snapshot(args.inputs, args.retrieved_on)
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
