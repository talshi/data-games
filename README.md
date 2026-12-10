# Data Games

Phase 1, version 0.1.2. A Hebrew, static data explorer. There is no remote application server, authentication system, analytics, or external browser-side API. GitHub Actions only handles data refresh and publishing after those features are enabled on a GitHub repository. Current handoff is local only.

## Try the prebuilt preview

Extract the preview archive and run `python3 -m http.server 4173 --bind 127.0.0.1` from the extracted folder. Then open `http://127.0.0.1:4173` in a modern browser. Don't open the HTML as a `file://` URL: the worker and data fetches need normal HTTP. No credentials are needed. The temporary server only serves local files and does not process the data. Browser storage is per origin; use the same address and port to see saved views again.

## Develop and verify

Requires Node 22 and Python 3.11+. Use `npm ci` then `npm run dev`; use `npm run build && npm run preview` for production parity. `npm test` checks filters and dashboard state. Install Python tools with `python -m pip install -r scripts/ingest/requirements.txt`, then run `python -m unittest discover -s tests -p 'test_*.py'`. After building, run `npx playwright install chromium` once and `npm run test:e2e`, or set `CHROME_BIN` to an installed Chromium executable. The browser suite checks both source flows on actual data, stored state, emulated phone layouts, and network failure handling. Inspect chart and table together when reviewing changes that affect counts.

## Data and licenses

- [Natural Earth populated places](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-populated-places/) v5.1.2 and [land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) v4.1.0 and [country boundary lines](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-boundary-lines/) v5.1.0, public domain. Boundary lines follow Natural Earth; disputed or uncertain segments are dashed. Place names, including alternate Hebrew names where provided, and country labels follow the source. The old low-resolution basemap is context, not a current or authoritative border map. Upgrade intentionally by reviewing the archive, version and checksum pins in `scripts/ingest/refresh.py`, then running `python scripts/ingest/refresh.py natural`.
- [Wikimedia page views](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/examples/page-metrics.html) data under [CC0](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/documentation/access-policy.html). Hebrew Wikipedia, all access modes, user agent category, daily UTC buckets. These are uses of article pages, not people. A missing bucket is null; an actual reported zero is zero. The pipeline requests 90 days, ending two days before the current UTC date by default; the interface reports the most recent day observed across all eight articles. The list lives in `src/catalog/articles.json`.
- DuckDB-WASM npm package 1.32.0 includes a 1.4.3 engine. Its separately shipped signed Parquet extension is pinned in `vendor/` (see notes there). Leaflet with its MIT-licensed MarkerCluster plugin and Chart.js provide map and chart rendering; dataset files are queried locally through prepared SQL templates.

## Refresh and publication, disabled by default

The no-network preview uses committed snapshots. To refresh locally, set `WIKIMEDIA_USER_AGENT` to a project identifier with an approved maintainer contact per the Wikimedia docs, then run `python scripts/ingest/refresh.py wiki`. For testing as of a specific date, add `--end YYYY-MM-DD`. A failed fetch or validation leaves the previous snapshot untouched; a gap within valid data is kept as missing and visible. No API secrets are needed. Build again after a successful refresh. The snapshot and manifest should always be committed together.

After explicit approval of GitHub repo visibility and Pages audience, configure a repo variable `WIKIMEDIA_USER_AGENT` and set `ENABLE_DATA_REFRESH=true`. Refresh runs daily at 02:23 UTC, and is also manually dispatchable from Actions. Schedule availability is best-effort. The default branch must allow audited data commits from the chosen automation or the refresh push will fail safely; confirm branch rules before enabling. No unreviewed bypass of a protection rule is required for this local build. The first real workflow run and its permissions are post-approval checks, not tested remotely here.

If GitHub Pages is selected, choose Actions as the publishing source and enable `DEPLOY_GITHUB_PAGES=true` once visibility is approved. The refresh workflow explicitly calls the Pages workflow for the just-pushed commit because a `GITHUB_TOKEN` push won't start an independent Pages build. To roll back a bad accepted snapshot, review a revert that restores the matching manifest and data together and republish that commit. To pause refresh, unset `ENABLE_DATA_REFRESH`; to stop releasing safely, unset the deployment variable and verify the hosted site's visibility/state separately. For Cloudflare Pages, verify host visibility, connect/build permissions and refresh-trigger behavior before enabling a deployment. A private source repo does not mean a private GitHub Pages site.

## Scope

Saved cards retain filters in the current browser. Cards on a dashboard stay independent: no join or derived cross-source dataset. No imports, freeform SQL, logins, personal data, remote storage, or child mode in this version.
