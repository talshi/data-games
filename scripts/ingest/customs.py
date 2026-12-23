"""Build monthly average release hours for the same commercial declaration category."""
import argparse
import json
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from .indicators import fetch, write_snapshot

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=965b52b6-7267-45d9-bccd-020416fbcfb5'
RESOURCE = '761c11e2-4047-4956-89a7-c3b3131aff2b'
TERMS = 'https://www.data.gov.il/he/terms-of-use'
OFFICES = ('אשדוד', 'חיפה', 'נתב"ג')
FIELDS = ('שנה', 'חודש', 'בית מכס', 'תהליך להצהרה', 'סוג תהליך', 'האם אוטונומיה',
          'כמות הצהרות', 'זמן מינימלי בדקות', 'זמן ממוצע בדקות', 'זמן מקסימלי בדקות')
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'fields': ','.join(FIELDS), 'limit': 10000,
    'filters': json.dumps({'תהליך להצהרה': 'יבוא מסחרי', 'סוג תהליך': 'מסחרי', 'האם אוטונומיה': 0}),
})
OUTPUT = Path('data/survey/customs-release-times.json')
PERIODS = tuple(f'{y}-{m:02}' for y in range(2023, 2027) for m in range(1, 13) if (y,m) <= (2026,11))


def payload(raw):
    parsed = json.loads(raw)
    if parsed['success'] is not True:
        raise ValueError('CKAN response was not successful')
    return parsed['result']


def parse(raw):
    data = payload(raw)
    records = data['records']
    if (data['resource_id'] != RESOURCE or data['total'] != len(records)
            or not 0 < len(records) < 10000 or data.get('total_was_estimated')):
        raise ValueError('Expected a complete count of source rows')
    seen = {}
    for row in records:
        year, month, office, process, kind, autonomous, count, lo, mean, hi = (row[key] for key in FIELDS)
        if office not in OFFICES or (process, kind, autonomous) != ('יבוא מסחרי', 'מסחרי', 0):
            continue
        if type(year) is not int or type(month) is not int or not 1 <= month <= 12:
            raise ValueError('Invalid source year or month')
        period = f'{year}-{month:02}'
        if period not in PERIODS:
            continue
        if ((period, office) in seen or any(type(x) is not int for x in (count, lo, mean, hi))
                or count < 100 or not 0 <= lo <= mean <= hi):
            raise ValueError('Duplicate or invalid monthly office summary')
        seen[period, office] = float((Decimal(mean) / 60).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP))
    if len(seen) != len(OFFICES) * len(PERIODS):
        raise ValueError('A selected office lacks coverage for the fixed period')
    return [[period, *(seen[period, office] for office in OFFICES)] for period in PERIODS]


def snapshot(fetcher=fetch):
    package = payload(fetcher(PACKAGE))
    if (package['organization']['title'] != 'רשות המסים בישראל' or package['license_title'] != 'Other (Open)'
            or package.get('license_url') or not any(r['id'] == RESOURCE for r in package['resources'])):
        raise ValueError('Review source or licensing changes first')
    rows = parse(fetcher(URL))
    return {'schema': 1, 'source': PACKAGE, 'license': TERMS, 'resourceId': RESOURCE,
            'retrievedOn': datetime.now(ZoneInfo('Asia/Jerusalem')).date().isoformat(),
            'groups': [['all', 'יבוא מסחרי', rows]]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    value = snapshot()
    if args.check:
        prev = json.loads(OUTPUT.read_text())
        if any(prev[k] != value[k] for k in ('source', 'license', 'resourceId', 'groups')):
            parser.exit(1, 'Data changed; review before replacing the snapshot\n')
    else:
        write_snapshot(OUTPUT, value)
    print(f'{len(PERIODS)} months across {len(OFFICES)} customs offices')


if __name__ == '__main__':
    main()
