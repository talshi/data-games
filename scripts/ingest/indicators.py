"""Refresh public aggregate indicators as validated, independent JSON snapshots."""
import argparse
import csv
import hashlib
import io
import json
import math
import os
import re
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUTPUT = Path(__file__).resolve().parents[2] / 'data' / 'indicators'
CBS = 'https://api.cbs.gov.il/index/data/price?id=120010&format=json&download=false&lang=he&startPeriod=01-2010&pagesize=1000'
NASA = 'https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv'
USER_AGENT = 'DataGames/1.0 (+https://github.com/talshi/data-games)'
LIMIT = 750_000


def numeric(value, lo, hi):
    if type(value) not in (int, float) or not math.isfinite(value) or not lo <= value <= hi:
        raise ValueError('Invalid numeric observation')
    return value


def cpi(raw, today):
    document = json.loads(raw)
    paging = document['paging']
    if paging['current_page'] != 1 or paging['last_page'] != 1 or paging['next_url'] is not None:
        raise ValueError('Expected all CBS records on a single page')
    series, = document['month']
    records = series['date']
    if series['code'] != 120010 or series['name'] != 'מדד המחירים לצרכן - כללי' or len(records) != paging['total_items']:
        raise ValueError('Unexpected CBS series or record count')
    by_month = {}
    for r in records:
        year, month = r['year'], r['month']
        if type(year) is not int or type(month) is not int or not 2010 <= year <= today.year or not 1 <= month <= 12:
            raise ValueError('Invalid CBS month')
        period = year * 12 + month - 1
        if period in by_month:
            raise ValueError('Duplicate CBS month')
        by_month[period] = [f'{year:04}-{month:02}', numeric(r['percentYear'], -100, 100), numeric(r['percent'], -100, 100)]
    periods = sorted(by_month)
    now = today.year * 12 + today.month - 1
    if not periods or not now - 3 <= periods[-1] < now or periods != list(range(2010 * 12, periods[-1] + 1)):
        raise ValueError('CBS monthly coverage is stale, incomplete or in the future')
    return [by_month[period] for period in periods]


def temperature(raw, today):
    stream = csv.reader(io.StringIO(raw.decode('utf-8-sig')))
    if next(stream) != ['Land-Ocean: Global Means']:
        raise ValueError('Unexpected GISTEMP table')
    header = 'Year,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON'.split(',')
    if next(stream) != header:
        raise ValueError('Unexpected GISTEMP columns')
    data = []
    year = 1879
    for row in stream:
        year += 1
        if len(row) != len(header) or row[0] != str(year) or year > today.year:
            raise ValueError('Invalid GISTEMP year or width')
        if year == today.year or row[13] == '***':
            if year < today.year - 1 or (year < today.year and today.month > 2):
                raise ValueError('Missing GISTEMP annual mean')
            continue
        if not re.fullmatch(r'-?\d*\.\d{2}', row[13]):
            raise ValueError('Invalid GISTEMP annual mean format')
        data.append([str(year), numeric(float(row[13]), -10, 10)])
    if not data or int(data[-1][0]) < today.year - (2 if today.month <= 2 else 1):
        raise ValueError('GISTEMP annual coverage is stale')
    return data


SOURCES = {'cpi': (CBS, cpi), 'global-temperature': (NASA, temperature)}


def fetch(url):
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=25) as response:
        raw = response.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError('Source exceeds size limit')
    return raw


def refresh(key, *, output=OUTPUT, today=None, fetcher=fetch):
    today = today or datetime.now(timezone.utc).date()
    url, parse = SOURCES[key]
    raw = fetcher(url)
    rows = parse(raw, today)
    path = output / f'{key}.json'
    old = json.loads(path.read_text()) if path.is_file() else None
    if old and (old['schema'] != 1 or old['last'] > rows[-1][0]):
        raise ValueError('Refusing to overwrite a newer snapshot or unknown schema')
    if old and old['rows'] == rows:
        return f'{key}: unchanged through {rows[-1][0]}'
    result = {'schema': 1, 'source': url, 'retrievedOn': today.isoformat(), 'last': rows[-1][0],
              'inputSha256': hashlib.sha256(raw).hexdigest(), 'rows': rows}
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.indicator-', dir=output) as stage:
        staged = Path(stage) / path.name
        staged.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False) + '\n')
        staged.replace(path)
    return f'{key}: updated through {rows[-1][0]} ({len(rows)} rows)'


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', choices=['all', *SOURCES], default='all', nargs='?')
    cli.add_argument('--keep-going', action='store_true', help='Attempt the remaining sources and keep each failed snapshot; exit nonzero if any failed')
    args = cli.parse_args()
    fail = False
    for key in SOURCES if args.source == 'all' else [args.source]:
        try:
            print(refresh(key))
        except (ValueError, KeyError, TypeError, OSError, StopIteration, csv.Error) as exc:
            fail = True
            warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
            print(f'{warning}{key}: refresh failed, kept the previous snapshot ({type(exc).__name__})', file=sys.stderr)
            if not args.keep_going:
                break
    return int(fail)


if __name__ == '__main__':
    sys.exit(main())
