"""Build annual totals of reported, quantified sulfur oxide emissions."""
import argparse
import json
import re
from collections import defaultdict
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from .indicators import OUTPUT, fetch, write_snapshot

PACKAGE = 'https://data.gov.il/api/3/action/package_show?id=918670ba-39c6-4b5c-b93e-3e79fb84dbe0'
RESOURCE = '87c88ab8-3076-4422-a8fb-27bc57ce4b76'
REPORT = 'https://www.gov.il/BlobFolder/reports/prtr_report/he/prtr_prtr-2025.pdf'
LICENSE = 'http://www.opendefinition.org/licenses/cc-by'
FILE = 'reported-sulfur-oxides.json'
YEARS = range(2012, 2026)
FIELDS = ('ShnatDivuach', 'SugPlita', 'MisparAtarSvivati', 'KodMezahem', 'KamutPlita')
URL = 'https://data.gov.il/api/3/action/datastore_search?' + urlencode({
    'resource_id': RESOURCE, 'fields': ','.join(FIELDS),
    'filters': json.dumps({'KodMezahem': '095', 'SugPlita': 'אוויר'}), 'limit': 10000})
BELOW = 'פליטה נמוכה מכמות הסף'


def result(raw):
    p = json.loads(raw)
    if p['success'] is not True:
        raise ValueError('Data.gov.il did not return a successful response')
    return p['result']


def parse(raw):
    data = result(raw)
    records = data['records']
    if (data['resource_id'] != RESOURCE or data['total'] != len(records)
            or not 0 < len(records) < 10000 or data.get('total_was_estimated')):
        raise ValueError('Expected a complete count of source rows')
    sums = defaultdict(Decimal)
    seen = set()
    for row in records:
        if set(row) != set(FIELDS) or (row['KodMezahem'], row['SugPlita']) != ('095', 'אוויר'):
            raise ValueError('Unexpected fields, substance, or receiving medium')
        year = int(row['ShnatDivuach'])
        if year not in YEARS:
            continue
        key = year, row['MisparAtarSvivati']
        if row['MisparAtarSvivati'] in ('', None, '(חסר)') or key in seen:
            raise ValueError('Missing site key or repeated site-year within the selected substance')
        seen.add(key)
        quantity = row['KamutPlita']
        if quantity == BELOW:
            continue
        if not isinstance(quantity, str) or not re.fullmatch(r'(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?', quantity):
            raise ValueError('Unrecognized quantity or threshold flag')
        sums[year] += Decimal(quantity.replace(',', ''))
    if set(sums) != set(YEARS) or any(v <= 0 for v in sums.values()):
        raise ValueError('Year coverage changed or quantified emissions are absent')
    # Report figure 9 shows 3,944 + 2,626 t of 2025 PRTR SOx, each independently rounded.
    if abs(sums[2025] / 1000 - Decimal(6570)) >= 1:
        raise ValueError('2025 data no longer align with the pinned annual report')
    reduction = (1 - sums[2025] / sums[2024]) * 100
    if reduction.quantize(Decimal('1'), rounding=ROUND_HALF_UP) != 58:
        raise ValueError('The 2024–25 change no longer aligns with the pinned annual report')
    return [[str(y), float((sums[y]/1_000_000).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))] for y in YEARS]


def snapshot(fetcher=fetch):
    p = result(fetcher(PACKAGE))
    if (p['organization']['title'] != 'המשרד להגנת הסביבה' or p['license_title'] != 'Creative Commons Attribution'
            or p['license_url'] != LICENSE or not any(r['id'] == RESOURCE for r in p['resources'])):
        raise ValueError('Review source or license changes')
    rows = parse(fetcher(URL))
    return {'schema': 1, 'source': PACKAGE, 'license': LICENSE, 'report': REPORT,
            'resourceId': RESOURCE, 'last': rows[-1][0],
            'retrievedOn': datetime.now(ZoneInfo('Asia/Jerusalem')).date().isoformat(), 'rows': rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    target = OUTPUT / FILE
    current = snapshot()
    if args.check:
        previous = json.loads(target.read_text())
        if any(previous[k] != current[k] for k in ('source','license','report','resourceId','last','rows')):
            parser.exit(1, 'Source differs; review before replacing the snapshot\n')
    else:
        write_snapshot(target, current)
    print(f'{len(current["rows"])} annual totals for reportable SOx in air')


if __name__ == '__main__':
    main()
