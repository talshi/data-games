"""Build a historical public-library listing from the Ministry's 2019 directory."""
import argparse
import json
from datetime import datetime
from pathlib import Path
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from .indicators import fetch, write_snapshot

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=42b3cbb4-df7d-4de8-854d-0ee74a320809'
RESOURCE = 'daea8017-f845-49db-ac7b-7823bf9a4135'
LICENSE = 'http://www.opendefinition.org/licenses/cc-by'
EDITION = '2019-11-10'
FIELDS = ('שם היישוב', 'כתובת הספרייה')
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'fields': ','.join(FIELDS), 'limit': 500})
OUTPUT = Path('data/survey/historical-public-libraries.json')


def result(raw):
    packet = json.loads(raw)
    if packet['success'] is not True:
        raise ValueError('CKAN did not return a successful response')
    return packet['result']


def parse(raw):
    data = result(raw)
    records = data['records']
    if (data['resource_id'] != RESOURCE or len(records) != 222 or data['total'] != len(records)
            or data.get('total_was_estimated')):
        raise ValueError('Unrecognized historical edition or incomplete response')
    rows = []
    for r in records:
        if set(r) != set(FIELDS) or any(type(r[k]) is not str or not r[k].strip() for k in FIELDS):
            raise ValueError('Unexpected fields or blank directory text')
        rows.append(tuple(' '.join(r[k].split()) for k in FIELDS))
    if len(set(rows)) != len(rows):
        raise ValueError('Duplicate locality and address')
    return [list(r) for r in sorted(rows)]


def snapshot(fetcher=fetch):
    p = result(fetcher(PACKAGE))
    if (p['organization']['title'] != 'משרד התרבות והספורט' or p['license_title'] != 'Creative Commons Attribution'
            or p['license_url'] != LICENSE or not any(r['id'] == RESOURCE and r['last_modified'][:10] == EDITION
                                                       for r in p['resources'])):
        raise ValueError('Review edition, publisher or licensing change')
    return {'schema': 1, 'source': PACKAGE, 'license': LICENSE, 'resourceId': RESOURCE, 'edition': EDITION,
            'retrievedOn': datetime.now(ZoneInfo('Asia/Jerusalem')).date().isoformat(), 'rows': parse(fetcher(URL))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    value = snapshot()
    if args.check:
        prior = json.loads(OUTPUT.read_text())
        if any(prior[k] != value[k] for k in ('source','license','resourceId','edition','rows')):
            parser.exit(1, 'Historical edition changed; review before replacing the snapshot\n')
    else:
        write_snapshot(OUTPUT, value)
    print(f'{len(value["rows"])} historical public-library listings')


if __name__ == '__main__':
    main()
