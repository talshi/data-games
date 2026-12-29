"""Publish annual counts of documented Knesset committee sessions from the open OData service."""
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

SOURCE = 'https://data.gov.il/api/3/action/package_show?id=odata'
COUNT = 'https://knesset.gov.il/Odata/ParliamentInfo.svc/KNS_CommitteeSession/$count'
CANCELLED = "StatusDesc eq 'מבוטלת'"
FIRST_YEAR = 1948
FILE = 'knesset-committees.json'
MAX_YEARLY = 4000


def year_filter(start, until):
    return (f"StatusDesc ne 'מבוטלת' and StartDate ge datetime'{start}-01-01T00:00:00' "
            f"and StartDate lt datetime'{until}-01-01T00:00:00'")


def count_url(start, until):
    return COUNT + '?' + urlencode({'$filter': year_filter(start, until)})


def cancelled_url():
    return COUNT + '?' + urlencode({'$filter': CANCELLED})


def fetch(url):
    is_count = url.startswith(COUNT + '?')
    limit = 64 if is_count else 65_536
    headers = {'User-Agent': USER_AGENT, 'Accept': 'text/plain' if is_count else 'application/json'}
    with urlopen(Request(url, headers=headers), timeout=15) as response:
        raw = response.read(limit + 1)
    if len(raw) > limit:
        raise ValueError('Knesset response exceeds size limit')
    return raw


def verify_catalogue(raw):
    doc = json.loads(raw)
    result = doc['result']
    declared = {v.get('url', '').rstrip('/') for v in result['resources']}
    endpoints = {'http://knesset.gov.il/Odata/ParliamentInfo.svc', 'https://knesset.gov.il/Odata/ParliamentInfo.svc'}
    if (doc['success'] is not True or result['name'] != 'odata' or result['organization']['name'] != 'knesset'
            or result['isopen'] is not True or result['license_id'] != 'other-open' or result.get('license_url')
            or not declared.intersection(endpoints)):
        raise ValueError('Knesset package publisher, licence or service changed')


def read_count(raw):
    if not re.fullmatch(rb'[0-9]{1,6}\s*', raw):
        raise ValueError('Invalid Knesset aggregate response')
    return int(raw)


def refresh(*, output=OUTPUT, today=None, fetcher=fetch, force=False):
    today = today or datetime.now(timezone.utc).date()
    # Leave January for final corrections before adding the previous calendar year.
    last = today.year - (2 if today.month == 1 else 1)
    if not FIRST_YEAR < last:
        raise ValueError('Invalid Knesset period')
    path = output / FILE
    old = json.loads(path.read_text()) if path.is_file() else None
    if old and (old['schema'] != 1 or old['source'] != SOURCE or old['last'] > str(last)):
        raise ValueError('Refusing to replace a newer or unrecognized Knesset snapshot')
    if old and not force and old['last'] == str(last):
        return f'knesset-committees: unchanged through {last} (next year not yet due)'
    verify_catalogue(fetcher(SOURCE))
    rows = []
    checks = hashlib.sha256()
    for year in range(FIRST_YEAR, last + 1):
        count = read_count(fetcher(count_url(year, year + 1)))
        if count > MAX_YEARLY:
            raise ValueError('Unexpected yearly committee session count')
        checks.update(f'{year}:{count}\n'.encode())
        rows.append([str(year), count])
    total_url = count_url(FIRST_YEAR, last + 1)
    total = read_count(fetcher(total_url))
    if sum(count for _, count in rows) != total:
        raise ValueError('Yearly counts do not reconcile with the full-period count')
    cancelled = read_count(fetcher(cancelled_url()))
    if old and rows == old['rows'] and old['total'] == total:
        return f'knesset-committees: unchanged through {last}'
    result = {'schema': 1, 'source': SOURCE, 'totalSource': total_url, 'cancelledSource': cancelled_url(),
              'retrievedOn': today.isoformat(), 'first': str(FIRST_YEAR), 'last': str(last),
              'inputSha256': checks.hexdigest(), 'total': total, 'cancelled': cancelled, 'rows': rows}
    write_snapshot(path, result)
    return f'knesset-committees: updated through {last} ({len(rows)} calendar years, {total} sessions)'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--force', action='store_true', help='Recheck published years without waiting for a new year')
    args = parser.parse_args()
    try:
        print(refresh(force=args.force))
        return 0
    except (ValueError, TypeError, KeyError, OSError) as exc:
        warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
        print(f'{warning}knesset-committees: refresh failed, kept the previous snapshot '
              f'({type(exc).__name__}: {exc})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
