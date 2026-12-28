"""Publish annual counts of laws published in the Law Book from the open Knesset OData service."""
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
COUNT = 'https://knesset.gov.il/Odata/ParliamentInfo.svc/KNS_Bill/$count'
SERIES = "PublicationSeriesDesc eq 'ספר החוקים'"
FIRST_YEAR = 1949
FILE = 'knesset-laws.json'
MAX_YEARLY = 500


def period_filter(start, until):
    return (f"{SERIES} and PublicationDate ge datetime'{start}-01-01T00:00:00' "
            f"and PublicationDate lt datetime'{until}-01-01T00:00:00'")


def count_url(start, until):
    return COUNT + '?' + urlencode({'$filter': period_filter(start, until)})


def early_url():
    return COUNT + '?' + urlencode({'$filter': f"{SERIES} and PublicationDate ne null "
                                               f"and PublicationDate lt datetime'{FIRST_YEAR}-01-01T00:00:00'"})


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
    if not re.fullmatch(rb'[0-9]{1,4}\s*', raw):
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
        return f'knesset-laws: unchanged through {last} (next year not yet due)'
    verify_catalogue(fetcher(SOURCE))
    rows = []
    checks = hashlib.sha256()
    for year in range(FIRST_YEAR, last + 1):
        count = read_count(fetcher(count_url(year, year + 1)))
        if count > MAX_YEARLY:
            raise ValueError('Unexpected yearly law count')
        checks.update(f'{year}:{count}\n'.encode())
        rows.append([str(year), count])
    total_url = count_url(FIRST_YEAR, last + 1)
    total = read_count(fetcher(total_url))
    early = read_count(fetcher(early_url()))
    if sum(count for _, count in rows) != total:
        raise ValueError('Yearly counts do not reconcile with the full-period count')
    if early:
        raise ValueError('Published laws exist before the reviewed period')
    if old and rows == old['rows'] and old['total'] == total:
        return f'knesset-laws: unchanged through {last}'
    result = {'schema': 1, 'source': SOURCE, 'totalSource': total_url, 'earlySource': early_url(),
              'retrievedOn': today.isoformat(), 'first': str(FIRST_YEAR), 'last': str(last),
              'inputSha256': checks.hexdigest(), 'total': total, 'rows': rows}
    write_snapshot(path, result)
    return f'knesset-laws: updated through {last} ({len(rows)} calendar years, {total} laws)'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--force', action='store_true', help='Recheck published years without waiting for a new year')
    args = parser.parse_args()
    try:
        print(refresh(force=args.force))
        return 0
    except (ValueError, TypeError, KeyError, OSError) as exc:
        warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
        print(f'{warning}knesset-laws: refresh failed, kept the previous snapshot '
              f'({type(exc).__name__}: {exc})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
