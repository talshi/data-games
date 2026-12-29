"""Publish law counts per completed Knesset term from the open Knesset OData service."""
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
LICENSE = 'https://www.data.gov.il/he/terms-of-use'
COUNT = 'https://knesset.gov.il/Odata/ParliamentInfo.svc/KNS_Bill/$count'
SERIES = "PublicationSeriesDesc eq 'ספר החוקים' and PublicationDate ne null"
FILE = 'knesset-laws-by-knesset.json'
MAX_KNESSET = 40
MAX_TERM_LAWS = 1200


def term_url(number):
    return COUNT + '?' + urlencode({'$filter': f'{SERIES} and KnessetNum eq {number}'})


def total_url():
    return COUNT + '?' + urlencode({'$filter': SERIES})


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
    path = output / FILE
    old = json.loads(path.read_text()) if path.is_file() else None
    if old and (old['schema'] != 1 or old['source'] != SOURCE):
        raise ValueError('Refusing to replace an unrecognized Knesset snapshot')
    verify_catalogue(fetcher(SOURCE))
    counts = []
    checks = hashlib.sha256()
    for number in range(1, MAX_KNESSET + 1):
        count = read_count(fetcher(term_url(number)))
        if count > MAX_TERM_LAWS:
            raise ValueError('Unexpected law count for a Knesset term')
        checks.update(f'{number}:{count}\n'.encode())
        counts.append((number, count))
    published = [number for number, count in counts if count]
    if not published:
        raise ValueError('No Knesset terms found')
    current = max(published)
    rows = [[number, count] for number, count in counts if number < current]
    if [number for number, _ in rows] != list(range(1, current)):
        raise ValueError('Knesset term numbering is not contiguous')
    total = read_count(fetcher(total_url()))
    if sum(count for _, count in counts) != total:
        raise ValueError('Term counts do not reconcile with the full-period count')
    rows_total = sum(count for _, count in rows)
    if old and not force and rows == old['rows'] and old['total'] == rows_total:
        return f'knesset-laws-by-knesset: unchanged through Knesset {current - 1}'
    result = {'schema': 1, 'source': SOURCE, 'license': LICENSE, 'totalSource': total_url(), 'retrievedOn': today.isoformat(),
              'first': 1, 'last': current - 1, 'currentTerm': current, 'inputSha256': checks.hexdigest(),
              'total': rows_total, 'rows': rows}
    write_snapshot(path, result)
    return (f'knesset-laws-by-knesset: {len(rows)} completed terms, {result["total"]} laws, '
            f'current Knesset {current} excluded')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--force', action='store_true', help='Recheck the published terms')
    args = parser.parse_args()
    try:
        print(refresh(force=args.force))
        return 0
    except (ValueError, TypeError, KeyError, OSError) as exc:
        warning = '::warning::' if os.getenv('GITHUB_ACTIONS') else ''
        print(f'{warning}knesset-laws-by-knesset: refresh failed, kept the previous snapshot '
              f'({type(exc).__name__}: {exc})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
