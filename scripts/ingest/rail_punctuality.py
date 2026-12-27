"""Build the reviewed Transport Ministry rail station status-count edition."""
import argparse
import hashlib
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .indicators import OUTPUT, USER_AGENT, write_snapshot

RESOURCE = '1ebbbb91-1d44-4f41-a85c-4a93a35e32d6'
SOURCE = 'https://data.gov.il/api/3/action/package_show?id=cdffbed6-8388-4b72-8c74-d36403cc5b83'
LICENSE = 'https://www.data.gov.il/he/terms-of-use'
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'limit': 20000, 'sort': '_id asc',
})
TARGET = 'rail-station-punctuality.json'
INDEX = 'rail-station-labels.json'
RETRIEVED = date(2026, 12, 26)
FIRST, LAST, PARTIAL = '2015-01', '2026-11', '2026-12'
COUNTS = ('בזמן', 'איחור', 'הקדמה ביציאה')
INPUT_ROWS, EXCLUDED_ROWS, STATIONS = 16905, 136, 72


def acquire():
    with urlopen(Request(URL, headers={'User-Agent': USER_AGENT}), timeout=25) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError('Unexpected rail datastore response size')
    return raw


def parse(raw):
    payload = json.loads(raw)
    if payload['success'] is not True:
        raise ValueError('Transport Ministry datastore reported an error')
    result = payload['result']
    source = result['records']
    if (result['resource_id'] != RESOURCE or len(source) != INPUT_ROWS
            or result['total'] != INPUT_ROWS or result['total_was_estimated'] is not False):
        raise ValueError('Expected a complete, exact snapshot for the reviewed edition')
    stations = {}
    taken = set()
    periods = set()
    excluded = 0
    for expected_id, row in enumerate(source, 1):
        y, m = row['shana'], row['hodesh']
        if row['_id'] != expected_id or type(y) is not int or type(m) is not int:
            raise ValueError('Invalid row ID or date')
        period = date(y, m, 1).isoformat()[:7]
        label, status, count = (row[k] for k in ('train_station_nm', 'station_status_nm', 'status_count'))
        if (not isinstance(label, str) or not label.strip() or label != label.strip()
                or status not in COUNTS or type(count) is not int or count < 0
                or not FIRST <= period <= PARTIAL or 2020 <= y <= 2022
                or (y >= 2023 and status == COUNTS[2])):
            raise ValueError('Invalid station, status, count or date coverage')
        key = (period, label, status)
        if key in taken:
            raise ValueError('Duplicate station/month/status')
        taken.add(key)
        if period == PARTIAL:
            excluded += 1
            continue
        periods.add(period)
        values = stations.setdefault(label, {}).setdefault(period, [None, None, None])
        values[COUNTS.index(status)] = count
    if len(stations) != STATIONS or len(periods) != 107 or excluded != EXCLUDED_ROWS or max(periods) != LAST:
        raise ValueError('Source coverage differs from the reviewed edition')
    return {'schema': 1, 'source': SOURCE, 'license': LICENSE, 'resourceId': RESOURCE,
            'retrievedOn': RETRIEVED.isoformat(), 'last': LAST, 'first': FIRST,
            'inputSha256': hashlib.sha256(json.dumps(source, sort_keys=True, separators=(',', ':')).encode()).hexdigest(), 'sourceRows': INPUT_ROWS,
            'excludedCurrentMonthRows': excluded, 'statuses': COUNTS,
            'stations': {name: [[month, *values] for month, values in sorted(series.items())]
                         for name, series in sorted(stations.items())}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--from-file', type=Path, help='Previously saved DataStore response for this edition')
    args = parser.parse_args()
    raw = args.from_file.read_bytes() if args.from_file else acquire()
    snapshot = parse(raw)
    target = args.output / TARGET
    if target.exists() and json.loads(target.read_text()) != json.loads(json.dumps(snapshot)):
        parser.error('Snapshot differs from the reviewed edition; inspect before replacing it')
    write_snapshot(target, snapshot)
    write_snapshot(args.output / INDEX, sorted(snapshot['stations']))
    print(f'Rail status counts: {STATIONS} station labels, {INPUT_ROWS - EXCLUDED_ROWS} retained source counts, through {LAST}')


if __name__ == '__main__':
    main()
