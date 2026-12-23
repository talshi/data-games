"""Pin selected counts from the Ministry's traffic-zone CSV without geometry."""
import argparse
import json
from datetime import datetime
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from .indicators import fetch, write_snapshot
from .survey import OUTPUT

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=09cbcff5-64fc-429b-96e5-881cbcab96af'
RESOURCE = '57c5aef9-70f9-4b71-82fa-52304cfbd031'
TERMS = 'https://www.data.gov.il/he/terms-of-use'
FILE = 'road-accident-traffic-zones.json'
EDITION = 202609
FIELDS = ('_id', 'city', 'SUMACCIDEN', 'DEAD', 'SEVER_INJ', 'YEARMONTH', 'CITYCODE')
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'fields': ','.join(FIELDS), 'limit': 4000, 'sort': '_id asc'})


def result(raw):
    packet = json.loads(raw)
    if packet['success'] is not True:
        raise ValueError('Upstream returned no data')
    return packet['result']


def parse(raw):
    packet = result(raw)
    records = packet['records']
    if (packet['resource_id'] != RESOURCE or packet['total'] != len(records)
            or len(records) != 2637 or packet.get('total_was_estimated')):
        raise ValueError('Review release size and paging')
    ids = set()
    rows = []
    for raw_row in records:
        if set(raw_row) != set(FIELDS) or raw_row['YEARMONTH'] != EDITION:
            raise ValueError('Review upstream fields and edition')
        number = raw_row['_id']
        label = raw_row['city']
        counts = [raw_row[k] for k in ('SUMACCIDEN','DEAD','SEVER_INJ')]
        if (type(number) is not int or number < 1 or number in ids
                or not isinstance(label,str) or not label.strip()
                or any(type(v) is not int or v < 0 for v in counts)):
            raise ValueError('Invalid source row or count')
        ids.add(number)
        rows.append([label, number, *counts])
    ze_ev = [r for r in records if r['city'] == 'גבעת זאב']
    if len(ze_ev) != 6 or any(r['CITYCODE'] != 0 for r in ze_ev):
        raise ValueError('Review the locality/zone edge case if source changes')
    return sorted(rows, key=lambda row: (row[0], row[1]))


def snapshot(fetcher=fetch):
    package = result(fetcher(PACKAGE))
    if (package['organization']['title'] != 'משרד התחבורה והבטיחות בדרכים'
            or package['license_title'] != 'Other (Open)' or package.get('license_url') is not None
            or not any(r['id'] == RESOURCE and r['name'] == 'ACCIDENTS_TAZ_CSV' for r in package['resources'])):
        raise ValueError('Review source/license metadata change')
    return {'schema': 1, 'source': PACKAGE, 'terms': TERMS, 'resourceId': RESOURCE,
            'edition': str(EDITION), 'retrievedOn': datetime.now(ZoneInfo('Asia/Jerusalem')).date().isoformat(),
            'rows': parse(fetcher(URL))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = snapshot()
    target = OUTPUT / FILE
    if args.check:
        before = json.loads(target.read_text())
        if any(before[k] != data[k] for k in ('schema','source','terms','resourceId','edition','rows')):
            parser.exit(1, 'Source changed; review before replacing snapshot\n')
    else:
        write_snapshot(target, data)
    print(f'{len(data["rows"])} traffic-zone source rows; no geometry and no totals')


if __name__ == '__main__':
    main()
