# Australian Vegetation & Land Use Explorer

Standalone browser map for exploring Australian Government vegetation and land-use rasters:

- **NVIS 7.0** — National Vegetation Information System (DCCEEW)
- **CLUM 2023 v2** — Catchment Scale Land Use of Australia (ABARES / DAFF)

Imagery and classifications are streamed live from official ArcGIS services. No backend, database, API key, or local raster copy is required.

Live site: [https://johnbaums.github.io/aus-enviro-explorer/](https://johnbaums.github.io/aus-enviro-explorer/)

## Architecture

| Piece | Role |
| --- | --- |
| Vite + TypeScript | Static frontend toolchain |
| Leaflet | Map rendering, pan/zoom, popups |
| Dataset registry (`src/registry.ts`) | Declarative catalogue of collections and layers |
| WMS overlays | Server-rendered thematic imagery |
| Identify adapters | MapServer (NVIS) and ImageServer (CLUM) click-to-query |

The built site is a static bundle under `dist/` and can be hosted on GitHub Pages or any static file host.

### Dataset registry

Datasets are declared in `src/registry.ts`. Each entry includes identity, collection/group, service URLs, service type, legend strategy, attribution, and popup field mappings.

Adding another compatible raster is primarily a registry change plus any Identify/legend quirks for that service type.

### Rendering vs identification

- **Rendering** uses WMS (`L.tileLayer.wms`) for both MapServer and ImageServer sources.
- **Identification** uses a shared `identifyAtPoint()` interface with adapters:
  - **MapServer Identify** — returns raster attributes directly (NVIS).
  - **ImageServer Identify** — returns a pixel value; the app then resolves classification names via the service **raster attribute table** (CLUM).

## Available datasets

### Vegetation — NVIS 7.0

Base: `https://gis.environment.gov.au/gispubmap/`

| Dataset | MapServer | WMS layer |
| --- | --- | --- |
| Extant MVG | `ogc_services/NVIS_ext_mvg/MapServer` | `NVIS_ext_mvg` |
| Extant MVS | `ogc_services/NVIS_ext_mvs/MapServer` | `NVIS_ext_mvs` |
| Pre-1750 MVG | `ogc_services/NVIS_pre_mvg/MapServer` | `NVIS_pre_mvg` |
| Pre-1750 MVS | `ogc_services/NVIS_pre_mvs/MapServer` | `NVIS_pre_mvs` |

### Land use — CLUM 2023 v2

Base: `https://di-daa.img.arcgis.com/arcgis/`

| Dataset | ImageServer | WMS layer |
| --- | --- | --- |
| Secondary classification | `Land_and_vegetation/Catchment_Scale_Land_Use_Secondary/ImageServer` | `Catchment_Scale_Land_Use_Secondary` |

This app exposes the official **Secondary** CLUM theme. Click-to-query still returns related ALUM Primary / Tertiary attributes from the raster attribute table where available.

CLUM uses the Australian Land Use and Management (ALUM) Classification Version 8 at a nominal 50 m resolution.

Official information: [CLUM 2023 update](https://www.agriculture.gov.au/abares/aclump/land-use/catchment-scale-land-use-and-commodities-update-2023) · [ABARES web mapping services](https://www.agriculture.gov.au/abares/data/web-mapping-services)

## How map rendering works

1. A basemap (OpenStreetMap or Esri World Imagery) is shown underneath.
2. The active dataset is requested as a transparent WMS PNG overlay.
3. Only the current viewport is fetched as map images.
4. Overlay opacity is adjustable; switching datasets replaces the WMS layer.

## How click-to-query works

On map click the app queries the active dataset at that location:

1. Project the click and map extent to **EPSG:3857**.
2. Call the appropriate Identify adapter.
3. For CLUM, look up the returned pixel value in the ImageServer raster attribute table (cached per service).
4. Render a dataset-specific popup from configured field mappings.
5. Empty / NoData results, timeouts, network errors and stale responses are handled explicitly.

WMS GetFeatureInfo is available on several of these services; REST Identify was preferred for consistent Web Mercator requests from Leaflet.

## Legends

- **NVIS** — WMS `GetLegendGraphic`.
- **CLUM** — ArcGIS ImageServer `/legend` unique-value swatches (WMS legend requests on these services are unreliable).

## CORS

Both DCCEEW and Digital Atlas ImageServer endpoints return usable CORS headers for browser origins (verified from localhost). No proxy is required for the current static architecture.

## Run locally

```bash
npm install
npm run dev
```

## Build and deploy

```bash
npm run build
npm run preview
```

### GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds and publishes `dist/` on every push to `main`.

One-time setup: repo **Settings → Pages → Source → GitHub Actions**.

Site URL: `https://johnbaums.github.io/aus-enviro-explorer/`

Vite `base` is `./` so assets work from that project subdirectory.

## Adding a new dataset

1. Confirm WMS GetCapabilities (layer name, CRS) and REST metadata (`?f=pjson`).
2. Confirm Identify behaviour (MapServer attributes vs ImageServer pixel + RAT).
3. Add a `DatasetDefinition` in `src/registry.ts` under the right collection/group.
4. Set `titleKeys`, `popupFields`, attribution, limitations and legend strategy.
5. Smoke-test rendering, click-to-query, NoData and legend loading.

Do not assume commodities / vector layers fit this raster path — they need their own query approach.

## Known limitations

- Depends on authoritative government services remaining available and CORS-enabled.
- NVIS is a 100 m national summary compiled from jurisdiction inputs of varying date and scale.
- CLUM is a mosaic of source datasets (roughly 2008–2023; scales roughly 1:5,000–1:250,000). It represents dominant land use and is **not** recommended for national land-use statistics or change analysis.
- CLUM 2023 is a mosaic of source datasets from different years and scales, not a uniform 2023 observation.
- MVS services do not expose a common-description field.

## Licence and attribution

### Application code

Source code is released under the [MIT Licence](./LICENSE).

### NVIS data

NVIS Version 7.0 data © Commonwealth of Australia (Department of Climate Change, Energy, the Environment and Water), available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

### CLUM data

ABARES 2024, Catchment Scale Land Use of Australia – Update December 2023 version 2, Australian Bureau of Agricultural and Resource Economics and Sciences, Canberra, June. CC BY 4.0. DOI: [10.25814/2w2p-ph98](https://doi.org/10.25814/2w2p-ph98).

### Basemaps and libraries

- OpenStreetMap tiles © OpenStreetMap contributors ([ODbL](https://www.openstreetmap.org/copyright)).
- Satellite basemap tiles © Esri and its data partners (Esri World Imagery).
- [Leaflet](https://leafletjs.com/) is used under its BSD-2-Clause licence.

This project is an independent viewer and is **not** affiliated with or endorsed by DCCEEW, ABARES or DAFF.
