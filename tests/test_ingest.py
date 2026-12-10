import hashlib
import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import duckdb
from scripts.ingest import refresh

class Snapshots(unittest.TestCase):
    def test_bundled_snapshot_matches_manifest(self):
        folder=refresh.OUT
        manifest=json.loads((folder/'manifest.json').read_text())
        files={'places.parquet':manifest['natural']['sha256']['places'],'land.geojson':manifest['natural']['sha256']['land'],'borders.geojson':manifest['natural']['sha256']['borders'],'pageviews.parquet':manifest['wiki']['sha256']}
        for name,checksum in files.items():
            self.assertEqual(hashlib.sha256((folder/name).read_bytes()).hexdigest(),checksum)
        cat=json.loads((refresh.ROOT/'src/catalog/articles.json').read_text())
        with duckdb.connect() as db:
            stats=db.execute('SELECT count(*), count(DISTINCT article_id), count(DISTINCT day), count(*) FILTER(WHERE views IS NULL), max(day) FILTER(WHERE views IS NOT NULL) FROM read_parquet(?)',[str(folder/'pageviews.parquet')]).fetchone()
        self.assertEqual(stats, (manifest['wiki']['rowCount'],len(cat),90,manifest['wiki']['missing'],date.fromisoformat(manifest['wiki']['latest'])))
    def test_missing_day_does_not_become_zero(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(refresh,'fetch') as fetch, patch.object(refresh.time,'sleep'):
            def fake(url,*_):
                from urllib.parse import unquote
                title=unquote(url.split('/')[-4])
                return json.dumps({'items':[{'article':title,'project':'he.wikipedia','agent':'user','access':'all-access','granularity':'daily','timestamp':'2026120800','views':0}]}).encode()
            fetch.side_effect=fake
            path=Path(temp)
            result=refresh.wiki(path, 'test', date(2026,12,8))
            self.assertEqual(result['missing'],712)
            with duckdb.connect() as db:
                self.assertEqual(db.execute('SELECT count(*) FILTER (WHERE views=0), count(*) FILTER (WHERE views IS NULL) FROM read_parquet(?)',[str(path/'pageviews.parquet')]).fetchone(),(8,712))
    def test_failure_preserves_previous_files(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=Path(temp)
            before={'manifest.json':'{"schema":1}', 'pageviews.parquet':'previous snapshot'}
            for f,s in before.items(): (folder/f).write_text(s)
            def broken(staging,*_):
                (staging/'pageviews.parquet').write_text('not a valid replacement')
                raise RuntimeError('simulated upstream failure')
            with patch.object(refresh,'OUT',folder),patch.object(refresh,'wiki',side_effect=broken),patch.object(refresh.sys,'argv',['refresh','wiki']),patch.dict(os.environ,{'WIKIMEDIA_USER_AGENT':'test'}):
                with self.assertRaisesRegex(RuntimeError,'simulated upstream failure'): refresh.main()
            self.assertEqual({p.name:p.read_text() for p in folder.iterdir()},before)
