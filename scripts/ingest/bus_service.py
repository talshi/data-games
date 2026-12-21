"""Refresh published monthly totals of approved bus trips from the MOT datastore."""
import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .indicators import OUTPUT, USER_AGENT, write_snapshot

PACKAGE = 'e4a5e2d7-6668-42d0-b6c8-4a64f246242a'
API = 'https://data.gov.il/api/3/action/'
METADATA = f'{API}package_show?id={PACKAGE}'
FIRST_YEAR = 2019
ROW_LIMIT = 50_000
FIELDS = ('_id', 'trip_year', 'trip_month', 'rishui')
FILE = 'planned-bus-trips.json'


def fetch(url):
    size_limit = 5_000_000
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=25) as response:
        raw = response.read(size_limit + 1)
    if len(raw) > size_limit:
        raise ValueError('Source response exceeds size limit')
    return raw


def payload(raw):
    document = json.loads(raw)
    if document['success'] is not True:
        raise ValueError('MOT datastore returned an error')
    return document['result']


def resources(raw, today):
    package = payload(raw)
    if (package['id'] != PACKAGE or package['organization']['name'] != 'ministry_of_transport'
            or package['isopen'] is not True or package['license_id'] != 'other-open' or package.get('license_url')):
        raise ValueError('MOT publisher or license changed')
    by_year = {}
    for r in package['resources']:
        match = re.fullmatch(r'מאגר תכנון וביצוע אוטובוסים (\d{4})', r['name'])
        if not match:
            continue
        y = int(match[1]); rid = r['id']; stamp = r['last_modified']; size = r['size']
        if (y in by_year or not FIRST_YEAR <= y <= today.year or r['format'] != 'CSV'
                or r['datastore_active'] is not True or not re.fullmatch(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}', rid)
                or type(size) is not int or size <= 0 or not stamp):
            raise ValueError('MOT yearly resource metadata is invalid')
        by_year[y] = {'id': rid, 'modified': datetime.fromisoformat(stamp).isoformat(), 'size': size}
    if not by_year or sorted(by_year) != list(range(FIRST_YEAR, max(by_year) + 1)):
        raise ValueError('Missing MOT year')
    return dict(sorted(by_year.items()))


def data_url(resource_id):
    return f'{API}datastore_search?' + urlencode({'resource_id': resource_id, 'limit': ROW_LIMIT,
                                                  'sort': '_id asc', 'fields': ','.join(FIELDS)})


def aggregate(raw, *, year, resource_id, today):
    data = payload(raw)
    total = data['total']; records = data['records']
    if (data['resource_id'] != resource_id or [f['id'] for f in data['fields']] != list(FIELDS)
            or type(total) is not int or not 0 < total < ROW_LIMIT or len(records) != total or data.get('total_was_estimated', False)):
        raise ValueError('Datastore did not return one complete result')
    by_month = {}
    for i, r in enumerate(records, 1):
        row_id, y, month, count = (r[k] for k in FIELDS)
        if (any(type(v) is not int for v in (row_id, y, month, count)) or row_id != i or y != year
                or not 1 <= month <= 12 or (y, month) >= (today.year, today.month) or count < 0):
            raise ValueError('Invalid or missing MOT trip record')
        by_month[month] = by_month.get(month, 0) + count
    months = sorted(by_month)
    if months != list(range(1, months[-1] + 1)) or any(n <= 0 for n in by_month.values()):
        raise ValueError('MOT monthly coverage is invalid')
    return [[f'{year:04}-{month:02}', by_month[month]] for month in months], total


def refresh(*, output=OUTPUT, today=None, fetcher=fetch, force=False):
    today = today or datetime.now(timezone.utc).date()
    path = output / FILE
    old = json.loads(path.read_text()) if path.exists() else None
    if old and (old['schema'] != 1 or old['source'] != METADATA):
        raise ValueError('Unrecognized previous MOT snapshot')
    metadata = resources(fetcher(METADATA), today)
    old_parts = old['resources'] if old else {}
    if set(old_parts) - {str(year) for year in metadata}:
        raise ValueError('Refusing to drop a previously published year')
    rows = []; parts = {}; fetched = False
    for year, record in metadata.items():
        prev = old_parts.get(str(year), {})
        if not force and all(prev.get(key) == value for key, value in record.items()):
            new_rows = [r for r in old['rows'] if r[0].startswith(f'{year}-')]
            parts[str(year)] = prev
        else:
            fetched = True
            raw = fetcher(data_url(record['id']))
            new_rows, count = aggregate(raw, year=year, resource_id=record['id'], today=today)
            parts[str(year)] = {**record, 'recordCount': count, 'sha256': hashlib.sha256(raw).hexdigest()}
        expected = [f'{year:04}-{m:02}' for m in range(1, (len(new_rows) if year == max(metadata) else 12) + 1)]
        if not new_rows or len(new_rows) > 12 or [r[0] for r in new_rows] != expected:
            raise ValueError('MOT monthly coverage has a gap')
        rows.extend(new_rows)
    if fetched and resources(fetcher(METADATA), today) != metadata:
        raise ValueError('MOT resources changed during refresh')
    if old and rows[-1][0] < old['last']:
        raise ValueError('Refusing to overwrite a newer snapshot')
    if old and rows == old['rows'] and parts == old_parts:
        return f'planned-bus-trips: unchanged through {old["last"]}'
    snapshot = {'schema': 1, 'source': METADATA, 'retrievedOn': today.isoformat(), 'last': rows[-1][0],
                'resources': parts, 'rows': rows}
    write_snapshot(path, snapshot)
    return f'planned-bus-trips: updated through {snapshot["last"]} ({len(rows)} months)'


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--force', action='store_true', help='Verify all resource contents even if metadata is unchanged')
    args = cli.parse_args()
    try:
        print(refresh(force=args.force))
        return 0
    except (ValueError, KeyError, TypeError, OSError) as exc:
        warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
        print(f'{warning}planned-bus-trips: refresh failed, kept the previous snapshot ({type(exc).__name__})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
