"""Build the Mediterranean-only view of the reviewed Survey of Israel archive."""
import argparse
import hashlib
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from .indicators import write_snapshot

ARCHIVE_HASH = 'ff8f4aa7ace2e86ef4df03b3758ca19bc27857915fd05d943b62f6ef61c7b819'
SOURCE = 'https://data.gov.il/he/datasets/israel_mapping_center/kavi-hof'
RESOURCE = 'https://data.gov.il/dataset/bc832488-453f-4b2d-b087-79f9b61b7a00/resource/8af0972e-c8f8-47b4-a13f-2f6d78da340e/download/-.gdb.zip'
OUTPUT = Path(__file__).resolve().parents[2] / 'data' / 'coast' / 'mediterranean.json'
LAYER_NAMES = {'reference': 'קו_חוף_075', '100m': 'קו_100_מטרים', '300m': 'קו_300_מטרים'}
COUNTS = {'reference': 7, '100m': 1, '300m': 3}
REGIONS = {'mediterranean': (34.45, 31.55, 35.18, 33.13),
           'red-sea': (34.87, 29.45, 35.03, 29.60), 'kinneret': (35.48, 32.67, 35.70, 32.93)}


def region_for(bounds):
    x0, y0, x1, y1 = bounds
    matches = [name for name, (w, s, e, n) in REGIONS.items() if w <= x0 <= x1 <= e and s <= y0 <= y1 <= n]
    if len(matches) != 1:
        raise ValueError('Unexpected geographic extent in coastal archive')
    return matches[0]


def build(archive, retrieved_on):
    import fiona
    from pyproj import Transformer
    from shapely.geometry import shape
    from shapely.ops import transform

    if hashlib.sha256(archive.read_bytes()).hexdigest() != ARCHIVE_HASH:
        raise ValueError('Archive checksum differs from the reviewed Survey of Israel file')
    project = Transformer.from_crs(2039, 4326, always_xy=True).transform
    features = []
    with TemporaryDirectory(prefix='data-games-coast-') as stage, ZipFile(archive) as z:
        z.extractall(stage)  # Only the exact, checksum-pinned, reviewed archive is accepted.
        gdb, = Path(stage).glob('*.gdb')
        if set(fiona.listlayers(gdb)) != set(LAYER_NAMES.values()) | {'כנרת_80_208_סטטוטורי'}:
            raise ValueError('Unexpected layers in the coastal geodatabase')
        for key, label in LAYER_NAMES.items():
            n = 0
            with fiona.open(gdb, layer=label) as source:
                if source.crs.to_epsg() != 2039:
                    raise ValueError('Unexpected coordinate reference system')
                for record in source:
                    geom = shape(record.geometry)
                    if geom.geom_type != 'MultiLineString' or geom.is_empty or not geom.is_valid:
                        raise ValueError('Invalid source coastline')
                    if region_for(transform(project, geom).bounds) != 'mediterranean':
                        continue
                    simplified = transform(project, geom.simplify(2, preserve_topology=True))
                    for line in (simplified.geoms if simplified.geom_type == "MultiLineString" else [simplified]):
                        coords = [[round(x, 5), round(y, 5)] for x, y in line.coords]
                        if len(coords) < 2 or len(set(map(tuple, coords))) < 2:
                            raise ValueError('Coastal line collapsed on conversion')
                        n += 1
                        features.append({'type': 'Feature', 'properties': {'layer': key, 'id': f'{key}-{n}'},
                                         'geometry': {'type': 'LineString', 'coordinates': coords}})
            if n != COUNTS[key]:
                raise ValueError('Unexpected number of Mediterranean coastal features')
    return {'schema': 1, 'type': 'FeatureCollection', 'source': SOURCE, 'resource': RESOURCE,
            'sourceDate': '2023-01-11', 'retrievedOn': retrieved_on.isoformat(), 'inputSha256': ARCHIVE_HASH,
            'features': features}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('archive', type=Path)
    cli.add_argument('--retrieved-on', required=True, type=date.fromisoformat)
    args = cli.parse_args()
    snapshot = build(args.archive, args.retrieved_on)
    write_snapshot(OUTPUT, snapshot)
    print(f'coastal-lines: {len(snapshot["features"])} Mediterranean line features')


if __name__ == '__main__':
    main()
