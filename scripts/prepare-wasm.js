import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const ROOT = new URL('../',import.meta.url);
const wasm = readFileSync(new URL('node_modules/@duckdb/duckdb-wasm/dist/duckdb-eh.wasm',ROOT));
mkdirSync(new URL('src/generated/',ROOT),{recursive:true});
writeFileSync(new URL('src/generated/duckdb-eh.wasm.pack',ROOT),gzipSync(wasm,{level:8}));

const notices = new URL('public/licenses/',ROOT);
mkdirSync(notices,{recursive:true});
for (const [path,name] of [
  ['vendor/LICENSE.duckdb','DuckDB.txt'],
  ['node_modules/leaflet/LICENSE','Leaflet.txt'],
  ['vendor/LICENSE.leaflet-markercluster','Leaflet-MarkerCluster.txt'],
  ['node_modules/chart.js/LICENSE.md','Chart.js.txt'],
  ['node_modules/lucide/LICENSE','Lucide.txt'],
  ['node_modules/apache-arrow/LICENSE.txt','Apache-Arrow.txt'],
  ['node_modules/apache-arrow/NOTICE.txt','Apache-Arrow-notice.txt'],
  ['node_modules/@swc/helpers/LICENSE','SWC-helpers.txt'],
  ['node_modules/json-bignum/LICENSE','JSON-bignum.txt'],
  ['node_modules/tslib/CopyrightNotice.txt','tslib.txt'],
  ['node_modules/@kurkle/color/LICENSE.md','Kurkle-color.txt'],
  ['node_modules/flatbuffers/LICENSE','FlatBuffers.txt'],
]) copyFileSync(new URL(path,ROOT),new URL(name,notices));
