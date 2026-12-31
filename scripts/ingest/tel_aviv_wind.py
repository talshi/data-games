"""Publish monthly mean daily maximum wind speed for Tel Aviv from the Open-Meteo archive API."""
import argparse
import hashlib
import json
import os
import re
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .indicators import OUTPUT, USER_AGENT, write_snapshot

API = 'https://archive-api.open-meteo.com/v1/archive'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
ATTRIBUTION = 'https://open-meteo.com/en/license'
LATITUDE, LONGITUDE = 32.0853, 34.7818
FIRST_MONTH = '1990-01'
FILE = 'tel-aviv-wind.json'
# ERA5 reanalysis lags a few days; keep a buffer so the last month is settled data.
LAG_DAYS = 6


def request_url(end):
    return API + '?' + urlencode({
        'latitude': LATITUDE, 'longitude': LONGITUDE, 'start_date': f'{FIRST_MONTH}-01',
        'end_date': end.isoformat(), 'daily': 'wind_speed_10m_max',
        'timezone': 'Asia/Jerusalem', 'wind_speed_unit': 'kmh',
    })


def fetch(url):
    limit = 4_000_000
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=45) as response:
        raw = response.read(limit + 1)
    if len(raw) > limit:
        raise ValueError('Unexpected Open-Meteo response size')
    return raw


def months_of(day):
    return day.strftime('%Y-%m')


def month_end(day):
    return date(day.year + day.month // 12, day.month % 12 + 1, 1) - timedelta(days=1)


def parse(raw, today):
    payload = json.loads(raw, parse_float=Decimal)
    if 'daily' not in payload or payload.get('daily_units', {}).get('wind_speed_10m_max') != 'km/h':
        raise ValueError('Unexpected Open-Meteo response shape')
    daily = payload['daily']
    days, values = daily['time'], daily['wind_speed_10m_max']
    if len(days) != len(values) or not days:
        raise ValueError('Open-Meteo series is inconsistent')
    cutoff = today - timedelta(days=LAG_DAYS)
    grouped = defaultdict(list)
    seen = set()
    for stamp, value in zip(days, values):
        day = date.fromisoformat(stamp)
        if stamp in seen:
            raise ValueError('Duplicate Open-Meteo day')
        seen.add(stamp)
        if day > cutoff:
            continue
        if type(value) not in (int, Decimal) or not 0 <= value <= 200:
            raise ValueError('Invalid wind speed value')
        grouped[months_of(day)].append(Decimal(value))
    grouped = {key: values for key, values in grouped.items()
               if month_end(date(int(key[:4]), int(key[5:]), 1)) <= cutoff}
    if not grouped:
        raise ValueError('Open-Meteo returned no complete months')
    rows = []
    month = date(int(FIRST_MONTH[:4]), int(FIRST_MONTH[5:]), 1)
    last = max(grouped)
    while True:
        key = months_of(month)
        days_in_month = month_end(month).day
        readings = grouped.get(key)
        if readings is None or len(readings) != days_in_month:
            raise ValueError(f'Incomplete or missing month {key}')
        mean = (sum(readings) / len(readings)).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)
        rows.append([key, float(mean)])
        if key == last:
            break
        month = date(month.year + month.month // 12, month.month % 12 + 1, 1)
    if rows[-1][0] == months_of(today):
        raise ValueError('The current month must stay out of the snapshot')
    return rows, payload


def refresh(*, output=OUTPUT, today=None, fetcher=fetch, force=False):
    today = today or datetime.now(timezone.utc).date()
    path = output / FILE
    old = json.loads(path.read_text()) if path.is_file() else None
    if old and (old['schema'] != 1 or old['source'] != API or old.get('license') != LICENSE):
        raise ValueError('Refusing to replace an unrecognized wind snapshot')
    raw = fetcher(request_url(today))
    rows, payload = parse(raw, today)
    if old and (old['last'] > rows[-1][0]):
        raise ValueError('Refusing to replace a newer wind snapshot')
    if old and not force and rows == old['rows']:
        return f'tel-aviv-wind: unchanged through {rows[-1][0]}'
    result = {'schema': 1, 'source': API, 'license': LICENSE, 'attribution': ATTRIBUTION,
              'latitude': float(payload['latitude']), 'longitude': float(payload['longitude']),
              'gridElevation': float(payload['elevation']) if payload.get('elevation') is not None else None, 'first': rows[0][0], 'last': rows[-1][0],
              'retrievedOn': today.isoformat(), 'inputSha256': hashlib.sha256(raw).hexdigest(),
              'rows': rows}
    write_snapshot(path, result)
    return f'tel-aviv-wind: {len(rows)} months through {rows[-1][0]}'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--force', action='store_true', help='Recheck an unchanged series')
    args = parser.parse_args()
    try:
        print(refresh(force=args.force))
        return 0
    except (ValueError, TypeError, KeyError, OSError, ArithmeticError) as exc:
        warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
        print(f'{warning}tel-aviv-wind: refresh failed, kept the previous snapshot '
              f'({type(exc).__name__}: {exc})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
