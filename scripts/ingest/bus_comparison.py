"""Check the fixed-cohort comparison against the two public Ministry datastores.

Only the monthly comparison snapshot is written. No source rows are saved.
Run from the repository root: python -m scripts.ingest.bus_comparison --check
"""
import argparse
import calendar
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API = 'https://data.gov.il/api/3/action/datastore_search'
RESOURCES = {
    2023: ('5dcbd34b-8103-4207-b7c9-571ec51846de', '5e12f212-bf32-4ea6-bcec-aa15adb9d12d'),
    2024: ('86eceab6-44ac-4301-a6a7-9a4a92dae48b', 'a948204a-2b04-4698-916e-80cdda430e7c'),
    2025: ('588dfec1-b95c-495b-a1f4-e1ca4278be5d', 'e72b10f3-4458-42c1-ba34-9b232feb8bc7'),
}
COHORT = (3, 4, 5, 6, 7, 8, 10, 14, 15, 16, 18, 23, 24, 25, 31, 32, 34, 35, 37, 38)
OUTPUT = Path(__file__).resolve().parents[2] / 'data/derived/bus-comparison.json'
DAYS = tuple(f'D{i}' for i in range(1, 32))
PAGE = 80_000


def integer(value):
    if isinstance(value, bool) or (not isinstance(value, (int, str))):
        raise ValueError(f'Expected integer count, got {value!r}')
    result = int(value)
    if result < 0:
        raise ValueError('Unexpected negative count')
    return result


def rows(resource, fields):
    offset, previous_id = 0, 0
    while True:
        params = {'resource_id': resource, 'limit': PAGE, 'offset': offset, 'sort': '_id asc',
                  'fields': ','.join(fields), 'records_format': 'lists',
                  'filters': json.dumps({'OperatorId': COHORT}, separators=(',', ':'))}
        url = f'{API}?{urlencode(params)}'
        with urlopen(Request(url, headers={'User-Agent': 'Data Games monthly source verification'}), timeout=45) as response:
            raw = response.read(24_000_001)
        if len(raw) > 24_000_000:
            raise ValueError('Unexpected response size from Ministry API')
        document = json.loads(raw)
        if document['success'] is not True:
            raise ValueError('Ministry API returned an error')
        result = document['result']
        page = result['records']
        if tuple(f['id'] for f in result['fields']) != fields or result['resource_id'] != resource:
            raise ValueError('Unexpected Ministry schema')
        for row in page:
            rowid, operator = row[:2]
            if rowid <= previous_id or operator not in COHORT:
                raise ValueError('Duplicate/unsorted source ID or a row outside the cohort')
            previous_id = rowid
            yield row
        offset += len(page)
        if len(page) < PAGE:
            if not result.get('total_was_estimated') and offset != result['total']:
                raise ValueError('Ministry paging did not reach reported total')
            break


def summarize(year):
    planned, clearing = RESOURCES[year]
    p, v = Counter(), Counter()
    december = Counter()
    for _, operator, source_year, month, count in rows(planned, ('_id', 'OperatorId', 'trip_year', 'trip_month', 'rishui')):
        if source_year != year or not 1 <= month <= 12:
            raise ValueError('Planning row outside its expected period')
        p[operator, month] += integer(count)
    for _, operator, source_year, month, *raw_counts in rows(clearing, ('_id', 'OperatorId', 'year_key', 'month_key', *DAYS)):
        if source_year != year or not 1 <= month <= 12:
            raise ValueError('Clearing row outside its expected period')
        counts = [0 if value in (None, '') else integer(value) for value in raw_counts]
        if any(counts[calendar.monthrange(year, month)[1]:]):
            raise ValueError('Clearing counts outside the calendar month')
        if year == 2023 and month == 12:
            for i, count in enumerate(counts, 1):
                december[i] += count
        v[operator, month] += sum(counts)
    if year == 2023 and any(december[i] for i in (29, 30, 31)):
        raise ValueError('December 2023 gap changed in the source; review chart and note before updating')
    for month in range(1, 13):
        if any(p[o, month] <= 0 or v[o, month] <= 0 for o in COHORT):
            raise ValueError('Published coverage no longer matches the fixed cohort')
    return [{'date': f'{year}-{m:02d}', 'p': sum(p[o, m] for o in COHORT),
             'v': None if (year, m) == (2023, 12) else sum(v[o, m] for o in COHORT)} for m in range(1, 13)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare with the existing snapshot without writing')
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=3) as threads:
        compared = [row for year in threads.map(summarize, RESOURCES) for row in year]
    result = {'operatorIds': list(COHORT), 'baseMonth': '2023-01', 'from': '2023-01', 'to': '2025-12',
              'checkedOn': date.today().isoformat(), 'rows': compared}
    if args.check:
        existing = json.loads(OUTPUT.read_bytes())
        result['checkedOn'] = existing['checkedOn']
        if existing != result:
            raise SystemExit('Source and comparison snapshot differ; inspect before updating')
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(f'Verified {len(compared)} months and {len(COHORT)} operators')


if __name__ == '__main__':
    main()
