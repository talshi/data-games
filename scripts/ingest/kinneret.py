"""Refresh monthly Lake Kinneret observations from the Water Authority datastore."""
import argparse
import calendar
import hashlib
import json
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .indicators import OUTPUT, USER_AGENT, write_snapshot

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=2706952a-a86d-4887-a6a6-6e42d91cba6c'
RESOURCE = '2de7b543-e13d-4e7e-b4c8-56071bc4d3c8'
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'limit': 20000, 'fields': '_id,Survey_Date,Kinneret_Level', 'sort': '_id asc',
})
FILE = 'kinneret-level.json'
FIRST_DAY = date(1966, 9, 1)


def fetch(url):
    max_size = 2_500_000
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=20) as response:
        raw = response.read(max_size + 1)
    if len(raw) > max_size:
        raise ValueError('Unexpected Water Authority response size')
    return raw


def parse(raw, today):
    payload = json.loads(raw, parse_float=Decimal)
    if payload['success'] is not True:
        raise ValueError('Water Authority datastore returned an error')
    result = payload['result']
    records = result['records']
    if (result['resource_id'] != RESOURCE or len(records) != result['total'] or not records
            or result.get('total_was_estimated')):
        raise ValueError('Expected a complete, exact Water Authority snapshot')
    values = {}
    for i, row in enumerate(records, 1):
        if row['_id'] != i:
            raise ValueError('Water Authority record IDs are not contiguous')
        stamp = row['Survey_Date']
        day = date.fromisoformat(stamp.partition('T')[0])
        if not FIRST_DAY <= day <= today or day in values:
            raise ValueError('Duplicate or out-of-window measurement date')
        level = row['Kinneret_Level']
        if type(level) not in (int, Decimal) or not -220 <= level <= -205:
            raise ValueError('Invalid water level in metres')
        values[day] = Decimal(level)
    last = max(values)
    if min(values) != FIRST_DAY or last < today - timedelta(days=45):
        raise ValueError('Historical coverage changed or snapshot is stale')
    grouped = defaultdict(list)
    for day, level in sorted(values.items()):
        grouped[day.strftime('%Y-%m')].append(level)
    def rounded(value):
        return float(value.quantize(Decimal('0.001'), rounding=ROUND_HALF_UP))
    rows = []
    for i in range(FIRST_DAY.year*12+FIRST_DAY.month-1, last.year*12+last.month):
        month = f'{i//12:04}-{i%12+1:02}'
        levels = grouped.get(month)
        rows.append([month, rounded(sum(levels)/len(levels)), rounded(min(levels)), rounded(max(levels)), len(levels)]
                    if levels else [month, None, None, None, 0])
    return {'schema': 1, 'source': PACKAGE, 'resourceId': RESOURCE, 'retrievedOn': today.isoformat(),
            'inputSha256': hashlib.sha256(raw).hexdigest(), 'last': rows[-1][0], 'lastObserved': last.isoformat(),
            'lastMonthPartial': last.day < calendar.monthrange(last.year, last.month)[1],
            'measurementCount': len(values), 'rows': rows}


def refresh(output=OUTPUT, today=None, fetcher=fetch):
    today = today or datetime.now(timezone.utc).date()
    result = parse(fetcher(URL), today)
    dest = output / FILE
    if dest.is_file():
        previous = json.loads(dest.read_text())
        if result['lastObserved'] < previous['lastObserved'] or result['measurementCount'] < previous['measurementCount']:
            raise ValueError('Refusing to replace a newer or fuller snapshot')
        if all(previous.get(k) == result[k] for k in ('rows', 'lastObserved', 'lastMonthPartial', 'source', 'resourceId')):
            return f'Kinneret: unchanged through {result["lastObserved"]}'
    write_snapshot(dest, result)
    return f'Kinneret: {result["measurementCount"]} readings aggregated into {len(result["rows"])} months through {result["lastObserved"]}'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=type(OUTPUT), default=OUTPUT)
    args = parser.parse_args()
    try:
        print(refresh(args.output))
    except (ValueError, KeyError, TypeError, OSError, ArithmeticError) as error:
        print(f'Kinneret: refresh failed, kept previous snapshot ({type(error).__name__})', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
