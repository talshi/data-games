"""Build the static IMS 1950–2017 annual temperature snapshot via Data.gov.il."""
import argparse
import calendar
import hashlib
import json
import sys
from collections import defaultdict
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .indicators import OUTPUT, USER_AGENT, write_snapshot

SOURCE = 'https://data.gov.il/api/3/action/package_show?id=5e325710-b00f-42cb-ad8c-807eb7d8daec'
RESOURCE = '08259129-e1ec-45f2-be1e-f60c2878ddf3'
LICENSE = 'https://www.data.gov.il/he/terms-of-use'
METHOD = ('https://data.gov.il/dataset/5e325710-b00f-42cb-ad8c-807eb7d8daec/'
          'resource/12b62ada-23b2-43bb-9deb-c7b7f53dd5e7/download/-data-gov-.pdf')
API = 'https://data.gov.il/api/3/action/datastore_search'
STATIONS = tuple(json.loads((OUTPUT / 'ims-stations.json').read_text(encoding='utf-8')))
FIRST, LAST, INPUT_ROWS = 1950, 2017, 844092
TARGET = 'ims-station-temperature.json'
MISSING = Decimal('-99.9')


def acquire(station):
    params = {'resource_id': RESOURCE, 'filters': json.dumps({'Station': station}),
              'sort': '_id asc', 'limit': 26000}
    with urlopen(Request(f'{API}?{urlencode(params)}', headers={'User-Agent': USER_AGENT}), timeout=30) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError('Unexpected IMS response size')
    payload = json.loads(raw)
    if payload['success'] is not True:
        raise ValueError('IMS datastore reported failure')
    return payload['result']


def parse_station(result, station, seen_ids):
    records = result['records']
    if (result['resource_id'] != RESOURCE or not records or result['total'] != len(records)
            or result['total_was_estimated'] is not False):
        raise ValueError(f'Incomplete result for {station}')
    grouped = defaultdict(list)
    complete_days = set()
    observed_days = set()
    duplicate_days = set()
    missing = 0
    for row in records:
        row_id = row['_id']
        day = date(*(int(row[key]) for key in ('Year', 'Month', 'Day')))
        if (row['Station'] != station or type(row_id) is not int or not 1 <= row_id <= INPUT_ROWS
                or row_id in seen_ids or not FIRST <= day.year <= LAST):
            raise ValueError(f'Unexpected station, source ID or date for {station}')
        seen_ids.add(row_id)
        if day in observed_days:
            if day in duplicate_days or (station, day) != ('ZEMAH', date(2017, 8, 19)):
                raise ValueError(f'Unexpected duplicate day for {station}')
            duplicate_days.add(day)
        observed_days.add(day)
        high, low = (Decimal(row[k]) for k in ('TX(homog)', 'TN(homog)'))
        if MISSING in (high, low):
            if any(not v.is_finite() or (v != MISSING and not -20 <= v <= 60) for v in (high, low)):
                raise ValueError(f'Unexpected unpaired temperature for {station}')
            missing += 1
            continue
        if day in complete_days or not all(v.is_finite() for v in (high, low)) or not -20 <= low <= high <= 60:
            raise ValueError(f'Invalid or conflicting daily temperatures for {station}')
        complete_days.add(day)
        grouped[day.year].append((high, low))
    if duplicate_days - complete_days:
        raise ValueError(f'Duplicate day has no usable pair for {station}')
    rows = []
    for year in range(FIRST, LAST + 1):
        daily = grouped[year]
        if len(daily) != 365 + calendar.isleap(year):
            rows.append([str(year), None, None, len(daily)])
            continue
        means = [float((sum(values) / len(daily)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))
                 for values in zip(*daily)]
        rows.append([str(year), *means, len(daily)])
    if not any(row[1] is not None for row in rows):
        raise ValueError(f'No complete calendar years for {station}')
    return rows, missing, len(duplicate_days)


def build(retrieved_on, fetcher=acquire):
    if len(STATIONS) != 34 or len(set(STATIONS)) != 34:
        raise ValueError('Station catalogue does not match the reviewed edition')
    seen_ids, stations, digest = set(), {}, hashlib.sha256()
    missing = duplicates = 0
    for station in STATIONS:
        result = fetcher(station)
        # Stable across response formatting and across live/offline invocations.
        for row in sorted(result['records'], key=lambda entry: entry['_id']):
            digest.update((json.dumps(row, sort_keys=True, separators=(',', ':')) + '\n').encode())
        rows, station_missing, station_duplicates = parse_station(result, station, seen_ids)
        missing += station_missing
        duplicates += station_duplicates
        stations[station] = rows
    if len(seen_ids) != INPUT_ROWS or duplicates != 1:
        raise ValueError('IMS edition changed: source rows or known duplicate no longer match')
    return {'schema': 1, 'source': SOURCE, 'license': LICENSE, 'methodology': METHOD,
            'resourceId': RESOURCE, 'retrievedOn': retrieved_on.isoformat(), 'first': FIRST,
            'last': LAST, 'inputSha256': digest.hexdigest(), 'sourceRows': len(seen_ids),
            'unpairedRows': missing, 'duplicateDates': duplicates, 'stations': stations}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--from-directory', type=Path, help='Read previously captured DataStore results')
    parser.add_argument('--retrieved-on', type=date.fromisoformat, help='Original retrieval date when replaying saved results')
    args = parser.parse_args()
    if bool(args.from_directory) != bool(args.retrieved_on):
        parser.error('--from-directory and --retrieved-on must be supplied together')
    fetcher = acquire if args.from_directory is None else (
        lambda station: json.loads((args.from_directory / f'{station}.json').read_text(encoding='utf-8')))
    try:
        result = build(args.retrieved_on or datetime.now(timezone.utc).date(), fetcher)
        target = args.output / TARGET
        if target.exists():
            previous = json.loads(target.read_text(encoding='utf-8'))
            if previous.get('schema') != result['schema']:
                raise ValueError('Refusing to replace an unknown snapshot schema')
            if previous == {**result, 'retrievedOn': previous.get('retrievedOn')}:
                print('IMS temperatures: reviewed edition unchanged')
                return 0
        write_snapshot(target, result)
        print(f'IMS temperatures: {len(result["stations"])} stations, '
              f'{sum(row[1] is not None for rows in result["stations"].values() for row in rows)} complete station-years')
    except (ValueError, KeyError, TypeError, OSError, ArithmeticError) as error:
        print(f'IMS temperatures: snapshot not replaced: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
