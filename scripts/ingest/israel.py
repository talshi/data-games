"""Build the pinned Israel snapshots from downloaded publisher inputs. No network writes."""
import argparse
import hashlib
import json
import re
import tempfile
from pathlib import Path

from openpyxl import load_workbook

GROUPS = ('בנות יהודיות', 'בנים יהודים', 'בנות מוסלמיות', 'בנים מוסלמים',
          'בנות נוצריות-ערביות', 'בנים נוצרים-ערבים', 'בנות דרוזיות', 'בנים דרוזים')
YEARS = tuple(range(1949, 2025))
RESOURCE = 'b6ca0817-187e-470f-be34-4561c2e404b2'


def count(cell):
    if cell == '..':
        return None
    if type(cell) is int and cell >= 0:
        return cell
    if isinstance(cell, str) and re.fullmatch(r'[0-9]{1,3}(?:,[0-9]{3})+', cell):
        return int(cell.replace(',', ''))
    raise ValueError(f'Unexpected workbook count: {cell!r}')


def names(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        if tuple(workbook.sheetnames) != GROUPS:
            raise ValueError('Unexpected groups')
        for sheet in workbook:
            rows = iter(sheet.values)
            next(rows)
            if next(rows)[0] != sheet.title or tuple(next(rows)[2:]) != YEARS:
                raise ValueError('Unexpected years or sheet heading')
            series = {}
            for name, _total, *annual in rows:
                if not isinstance(name, str) or not name.strip() or len(annual) != len(YEARS):
                    raise ValueError('Unexpected names row')
                name = name.strip()
                if name in series:
                    raise ValueError(f'Duplicate name in {sheet.title}: {name!r}')
                series[name] = [count(cell) for cell in annual]
            if not series:
                raise ValueError('Empty group')
            yield series
    finally:
        workbook.close()


def localities(path):
    payload = json.loads(path.read_text(encoding='utf-8'))
    result = payload['result']
    if payload['success'] is not True or result['resource_id'] != RESOURCE:
        raise ValueError('Not the expected data.gov.il resource')
    records = result['records']
    if result['total'] != len(records) or len(records) != 1017:
        raise ValueError('Incomplete or changed snapshot; review before replacing')
    rows, ids = [], set()
    for item in records:
        key, name, district = item['CityKey'], item['CityName'], item['DistrictName']
        if type(key) is not int or key in ids or not isinstance(name, str) or not name.strip() or not isinstance(district, str):
            raise ValueError(f'Unexpected locality record: {key!r}')
        ids.add(key)
        rows.append({'id': key, 'name': name.strip(), 'district': district.strip()})
    return sorted(rows, key=lambda row: row['id'])


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--workbook', type=Path, required=True)
    p.add_argument('--localities', type=Path, required=True, help='Complete official CKAN datastore_search JSON response, sorted by _id')
    p.add_argument('--retrieved-on', required=True, help='YYYY-MM-DD, used for credit')
    p.add_argument('--out', type=Path, default=Path('data/israel'))
    args = p.parse_args()
    from datetime import date
    if date.fromisoformat(args.retrieved_on).isoformat() != args.retrieved_on:
        p.error('Use YYYY-MM-DD for --retrieved-on')
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.stage-', dir=args.out.parent) as temp:
        stage = Path(temp)

        def write(file, value):
            (stage / file).write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')

        local = localities(args.localities)
        write('localities.json', local)
        groups = []
        for i, series in enumerate(names(args.workbook)):
            file = f'names-{i}.json'
            write(file, series)
            groups.append({'id': str(i), 'label': GROUPS[i], 'file': file, 'names': len(series)})
        files = sorted(stage.iterdir())
        write('meta.json', {
            'retrievedOn': args.retrieved_on, 'workbookSha256': sha(args.workbook),
            'localitiesInputSha256': sha(args.localities), 'localitiesCount': len(local),
            'firstYear': YEARS[0], 'lastYear': YEARS[-1], 'groups': groups,
            'files': {file.name: sha(file) for file in files},
        })
        for path in files + [stage / 'meta.json']:
            path.replace(args.out / path.name)


if __name__ == '__main__':
    main()
