"""Refresh derived monthly Dead Sea levels from the Water Authority datastore."""
import argparse
import hashlib
import json
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlencode

from .indicators import OUTPUT, write_snapshot
from .kinneret import fetch

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=ebf0005b-f5fe-4c6c-ab6d-28778167d025'
RESOURCE = '823479b4-4771-43d8-9189-6a2a1dcaaf10'
DATE_COLUMN = 'תאריך מדידה'
LEVEL_COLUMN = 'מפלס'
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'limit': 3000, 'fields': f'_id,{DATE_COLUMN},{LEVEL_COLUMN}', 'sort': '_id asc',
})
FILE = 'dead-sea-level.json'
FIRST_DAY = date(1976, 10, 1)


def parse(raw, today):
    payload = json.loads(raw, parse_float=Decimal)
    if payload['success'] is not True:
        raise ValueError('Water Authority datastore returned an error')
    result = payload['result']
    records = result['records']
    if (result['resource_id'] != RESOURCE or not records or len(records) != result['total']
            or result.get('total_was_estimated')):
        raise ValueError('Expected a complete, exact Water Authority snapshot')
    levels = {}
    for i, row in enumerate(records, 1):
        if row['_id'] != i:
            raise ValueError('Water Authority record IDs are not contiguous')
        day = datetime.strptime(row[DATE_COLUMN], '%d/%m/%Y').date()
        if not FIRST_DAY <= day <= today or day in levels:
            raise ValueError('Duplicate or out-of-window measurement day')
        level = row[LEVEL_COLUMN]
        if type(level) not in (int, Decimal) or not -500 <= level <= -350:
            raise ValueError('Invalid water level in metres')
        levels[day] = Decimal(level)
    last = max(levels)
    if min(levels) != FIRST_DAY or last < today - timedelta(days=95):
        raise ValueError('Historical coverage changed or snapshot is stale')
    grouped = defaultdict(list)
    for day, level in levels.items():
        grouped[day.strftime('%Y-%m')].append(level)

    def rounded(value):
        return float(value.quantize(Decimal('0.001'), rounding=ROUND_HALF_UP))

    rows = []
    for i in range(FIRST_DAY.year*12 + FIRST_DAY.month - 1, last.year*12 + last.month):
        month = f'{i//12:04}-{i%12+1:02}'
        readings = grouped.get(month)
        rows.append([month, rounded(sum(readings)/len(readings)), rounded(min(readings)),
                     rounded(max(readings)), len(readings)] if readings else [month, None, None, None, 0])
    return {'schema': 1, 'source': PACKAGE, 'resourceId': RESOURCE, 'retrievedOn': today.isoformat(),
            'inputSha256': hashlib.sha256(raw).hexdigest(), 'last': rows[-1][0],
            'lastObserved': last.isoformat(), 'measurementCount': len(levels), 'rows': rows}


def refresh(output=OUTPUT, today=None, fetcher=fetch):
    result = parse(fetcher(URL), today or datetime.now(timezone.utc).date())
    target = output / FILE
    if target.is_file():
        previous = json.loads(target.read_text())
        if result['lastObserved'] < previous['lastObserved'] or result['measurementCount'] < previous['measurementCount']:
            raise ValueError('Refusing to replace a newer or fuller snapshot')
        if all(previous.get(k) == result[k] for k in ('rows', 'lastObserved', 'source', 'resourceId')):
            return f'Dead Sea: unchanged through {result["lastObserved"]}'
    write_snapshot(target, result)
    return (f'Dead Sea: {result["measurementCount"]} readings aggregated into '
            f'{len(result["rows"])} calendar months through {result["lastObserved"]}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=type(OUTPUT), default=OUTPUT)
    args = parser.parse_args()
    try:
        print(refresh(args.output))
    except (ValueError, KeyError, TypeError, OSError, ArithmeticError) as error:
        print(f'Dead Sea: refresh failed, kept previous snapshot ({type(error).__name__})', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
