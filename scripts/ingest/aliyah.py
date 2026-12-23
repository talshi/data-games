"""Build a 2015–2025 national monthly count, without retaining source rows."""
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo

from .indicators import OUTPUT, write_snapshot

API = 'https://data.gov.il/api/3/action/'
PACKAGE_ID = '7ac97f91-54c7-48dc-ac61-2fdb687cd371'
PACKAGE = API + 'package_show?id=' + PACKAGE_ID
TERMS = 'https://www.data.gov.il/he/terms-of-use'
REPORT = 'https://www.gov.il/BlobFolder/reports/moia-data-2025/he/moia-data-2025.pdf'
FILE = 'aliyah-monthly.json'
YEARS = range(2015, 2026)
LIMIT = 100_000


def fetch(url):
    max_bytes = 6_000_000
    with urlopen(url, timeout=25) as response:
        raw = response.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise ValueError('Source exceeded its response size limit')
    return raw


def result(raw):
    packet = json.loads(raw)
    if packet['success'] is not True:
        raise ValueError('Data.gov.il did not return a successful response')
    return packet['result']


def resources(raw):
    package = result(raw)
    if (package['id'] != PACKAGE_ID or package['license_title'] != 'Other (Open)'
            or package.get('license_url') or package['organization']['title'] != 'משרד העלייה והקליטה'):
        raise ValueError('Source, publisher or terms have changed; review before reuse')
    ids = {}
    for resource in package['resources']:
        match = re.fullmatch(r'עולים חדשים - (\d{4})', resource['name'])
        if not match or int(match[1]) not in YEARS:
            continue
        year = int(match[1])
        rid = resource['id']
        if year in ids or not re.fullmatch(r'[a-f0-9-]{36}', rid) or not resource['datastore_active']:
            raise ValueError('Unexpected yearly resource')
        ids[year] = rid
    if set(ids) != set(YEARS) or len(set(ids.values())) != len(YEARS):
        raise ValueError('Incomplete or repeated annual resources')
    return ids


def integer(value):
    if type(value) is int or (type(value) is str and re.fullmatch(r'[0-9]+', value)):
        return int(value)
    raise ValueError('Expected an integer year or month')


def monthly(year, rid, fetcher):
    y, m = ('שנת עלייה', 'חודש עלייה') if year == 2024 else ('year_aliya', 'month_aliya')
    query = urlencode({'resource_id': rid, 'fields': f'{y},{m}', 'limit': LIMIT})
    packet = result(fetcher(API + 'datastore_search?' + query))
    records = packet['records']
    if (packet['resource_id'] != rid or not 0 < len(records) < LIMIT
            or packet.get('total_was_estimated') or packet['total'] != len(records)):
        raise ValueError('Expected a complete, exact annual response')
    counts = Counter()
    for row in records:
        if set(row) != {y, m} or integer(row[y]) != year:
            raise ValueError('Unexpected fields or aliyah year')
        counts[integer(row[m])] += 1
    if set(counts) != set(range(1, 13)):
        raise ValueError('Expected exactly twelve covered calendar months')
    return [[f'{year}-{month:02}', counts[month]] for month in range(1, 13)]


def snapshot(fetcher=fetch, today=None):
    ids = resources(fetcher(PACKAGE))
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = [row for year_rows in pool.map(lambda year: monthly(year, ids[year], fetcher), YEARS)
                for row in year_rows]
    today = today or datetime.now(ZoneInfo('Asia/Jerusalem')).date()
    return {'schema': 1, 'source': PACKAGE, 'license': TERMS, 'annualReport': REPORT,
            'retrievedOn': today.isoformat(), 'last': rows[-1][0], 'resourceIds': ids,
            'recordCount': sum(value for _, value in rows), 'rows': rows}


def main():
    import argparse
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true', help='Compare live counts without writing')
    args = p.parse_args()
    target = OUTPUT / FILE
    current = snapshot()
    if args.check:
        previous = json.loads(target.read_text())
        for field in ('source', 'license', 'annualReport', 'resourceIds', 'last', 'recordCount', 'rows'):
            if json.dumps(previous[field], sort_keys=True) != json.dumps(current[field], sort_keys=True):
                p.exit(1, f'Live snapshot differs in {field}; review source changes before updating\n')
    else:
        write_snapshot(target, current)
    print(f'{len(current["rows"])} months, {current["recordCount"]:,} published records')


if __name__ == '__main__':
    main()
