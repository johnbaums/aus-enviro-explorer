# NVIS 7.0 Vegetation Web Map

Standalone browser map for exploring Australia's **National Vegetation Information System (NVIS) Version 7.0**. Vegetation imagery and classifications are streamed live from Australian Government ArcGIS services — no backend, database, API key, or local raster copy is required.

## Architecture

| Piece | Role |
| --- | --- |
| Vite + TypeScript | Static frontend toolchain |
| Leaflet | Map rendering, pan/zoom, popups |
| Leaflet WMS (`L.tileLayer.wms`) | Server-rendered NVIS overlays |
| ArcGIS REST `identify` | Click-to-query of the underlying raster cell |

The built site is a static bundle under `dist/` and can be hosted on GitHub Pages, GitLab Pages, or any static file host.

## Data sources

Base REST path:

`https://gis.environment.gov.au/gispubmap/rest/services/ogc_services/`

| Dataset | MapServer | WMS layer name |
| --- | --- | --- |
| Extant MVG | `NVIS_ext_mvg/MapServer` | `NVIS_ext_mvg` |
| Extant MVS | `NVIS_ext_mvs/MapServer` | `NVIS_ext_mvs` |
| Pre-1750 MVG | `NVIS_pre_mvg/MapServer` | `NVIS_pre_mvg` |
| Pre-1750 MVS | `NVIS_pre_mvs/MapServer` | `NVIS_pre_mvs` |

Patterns:

- REST metadata: `{MapServer}?f=pjson`
- Layer schema: `{MapServer}/0?f=pjson`
- WMS: `https://gis.environment.gov.au/gispubmap/services/ogc_services/{service}/MapServer/WMSServer`
- Identify: `{MapServer}/identify`

Confirmed from live services (November 2026):

- Each service exposes a single raster layer with **ID `0`**.
- Map spatial reference is **EPSG:3857 / WKID 102100**.
- WMS supports **EPSG:3857**, **EPSG:4326**, **CRS:84**, and **GetFeatureInfo**.
- MVG attribute fields include `VALUE`, `MVG_NAME`, `MVG_COMMON_DESC`.
- MVS attribute fields include `VALUE`, `MVS_NAME` (no common description field).

## How map rendering works

1. A basemap tile layer (OpenStreetMap or Esri World Imagery) is shown underneath.
2. The active NVIS dataset is requested as a transparent WMS PNG overlay.
3. Only the current viewport is fetched as map images — the national raster is never downloaded into the browser.
4. Overlay opacity is adjustable; switching datasets replaces the WMS layer.

## How click-to-query works

On map click the app calls the ArcGIS REST **Identify** operation for the active dataset:

- Click location and current map extent are projected to **EPSG:3857** (matching the service and Leaflet).
- `imageDisplay` uses the current map pixel size.
- `tolerance` is `0` so the query targets the raster cell under the cursor.
- Results expose raster attributes such as `UniqueValue.Pixel Value`, `Raster.MVG_NAME` / `Raster.MVS_NAME`, and (for MVG) `Raster.MVG_COMMON_DESC`.
- Empty Identify results (or NoData-like values) are reported as unclassified / outside extent.
- Concurrent clicks cancel the previous request; a sequence number prevents stale responses from overwriting newer ones.
- Requests time out after 15 seconds.

WMS **GetFeatureInfo** was also verified against these services and returns equivalent attributes. Identify was preferred because extent, image size, and Web Mercator coordinates map cleanly from Leaflet's current view.

## CORS

The DCCEEW GIS endpoints return `Access-Control-Allow-Origin` for browser origins (verified from `localhost`). Identify and WMS image requests therefore work from a static site without a proxy. If that policy changes, a thin same-origin proxy would be required; the app itself remains static.

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`).

## Build and deploy

```bash
npm run build
```

Static output is written to `dist/`. Preview locally with:

```bash
npm run preview
```

### GitHub Pages

This repo includes a GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) that builds the site and deploys `dist/` on every push to `main`.

One-time setup in the GitHub UI:

1. Open the repo → **Settings** → **Pages**.
2. Under **Build and deployment** → **Source**, choose **GitHub Actions**.
3. Push the workflow (or run it via **Actions** → **Deploy GitHub Pages** → **Run workflow**).

The live site will be at:

`https://johnbaums.github.io/nvis7-mapper/`

Vite `base` is `./`, so asset paths work from that project subdirectory.

## Known limitations

- Classification depends on the authoritative NVIS services being available; slow or unavailable government endpoints will delay tiles or Identify responses.
- NVIS is a 100 m national summary product compiled from jurisdiction inputs of varying date and scale — it is not a substitute for fine-scale local vegetation mapping.
- Non-vegetation / non-native classes (e.g. cleared land, buildings) are included for cartographic completeness and should not be treated as native vegetation analyses.
- MVS services do not expose a common-description field; popups show the subgroup name and raster value only.
- Legend graphics are loaded from the WMS `GetLegendGraphic` operation and may be tall for MVS classes.
- Basemap satellite tiles are Esri World Imagery (separate attribution); OSM tiles are from OpenStreetMap.

## Licence and attribution

### Application code

This repository’s source code is released under the [MIT Licence](./LICENSE).

### NVIS data

This application does **not** redistribute NVIS raster datasets. Vegetation imagery and attributes are streamed at runtime from Australian Government ArcGIS services.

NVIS Version 7.0 data © Commonwealth of Australia (Department of Climate Change, Energy, the Environment and Water), available under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Original vegetation data were contributed by Australian state and territory agencies. See the service metadata for the full acknowledgements list.

This project is an independent viewer and is **not** affiliated with or endorsed by DCCEEW.

Further information: [National Vegetation Information System](https://www.dcceew.gov.au/environment/land/native-vegetation/national-vegetation-information-system).

### Basemaps and libraries

- OpenStreetMap tiles © OpenStreetMap contributors ([ODbL](https://www.openstreetmap.org/copyright)).
- Satellite basemap tiles © Esri and its data partners (Esri World Imagery); attribution is shown on the map.
- [Leaflet](https://leafletjs.com/) is used under its BSD-2-Clause licence.
