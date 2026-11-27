import L from 'leaflet';
import {
  AUSTRALIA_VIEW,
  BASEMAPS,
  DEFAULT_DATASET_ID,
  NVIS_ATTRIBUTION,
  NVIS_DATASETS,
  getLegendUrl,
  getWmsUrl,
  type BasemapId,
  type NvisDataset,
} from './config';
import {
  formatCoordinate,
  identifyAtPoint,
  type IdentifyResult,
} from './identify';

const DEFAULT_OPACITY = 0.75;

export class NvisMapApp {
  private readonly map: L.Map;
  private readonly basemapLayers: Record<BasemapId, L.TileLayer>;
  private activeBasemap: BasemapId = 'osm';
  private activeDataset: NvisDataset;
  private overlay: L.TileLayer.WMS | null = null;
  private opacity = DEFAULT_OPACITY;
  private requestSeq = 0;
  private abortController: AbortController | null = null;
  private popup: L.Popup;
  private readonly statusEl: HTMLElement;
  private readonly datasetSelect: HTMLSelectElement;
  private readonly basemapSelect: HTMLSelectElement;
  private readonly opacityInput: HTMLInputElement;
  private readonly opacityValue: HTMLElement;
  private readonly legendImg: HTMLImageElement;

  constructor(root: HTMLElement) {
    this.activeDataset =
      NVIS_DATASETS.find((d) => d.id === DEFAULT_DATASET_ID) ?? NVIS_DATASETS[0];

    root.innerHTML = this.buildShell();

    const mapEl = root.querySelector<HTMLElement>('#map');
    if (!mapEl) throw new Error('Map container missing');

    this.statusEl = root.querySelector('#active-status')!;
    this.datasetSelect = root.querySelector('#dataset-select')!;
    this.basemapSelect = root.querySelector('#basemap-select')!;
    this.opacityInput = root.querySelector('#opacity-input')!;
    this.opacityValue = root.querySelector('#opacity-value')!;
    this.legendImg = root.querySelector('#legend-img')!;

    this.map = L.map(mapEl, {
      zoomControl: false,
      attributionControl: true,
    }).setView(AUSTRALIA_VIEW.centre, AUSTRALIA_VIEW.zoom);

    L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    this.basemapLayers = {
      osm: L.tileLayer(BASEMAPS.osm.url, {
        attribution: BASEMAPS.osm.attribution,
        maxZoom: BASEMAPS.osm.maxZoom,
      }),
      satellite: L.tileLayer(BASEMAPS.satellite.url, {
        attribution: BASEMAPS.satellite.attribution,
        maxZoom: BASEMAPS.satellite.maxZoom,
      }),
    };

    this.basemapLayers[this.activeBasemap].addTo(this.map);
    this.popup = L.popup({ maxWidth: 340, className: 'nvis-popup' });

    this.setOverlay(this.activeDataset);
    this.bindUi();
    this.updateStatus();
  }

  private buildShell(): string {
    const datasetOptions = NVIS_DATASETS.map(
      (d) =>
        `<option value="${d.id}" ${d.id === DEFAULT_DATASET_ID ? 'selected' : ''}>${d.label}</option>`,
    ).join('');

    const basemapOptions = (Object.keys(BASEMAPS) as BasemapId[])
      .map(
        (id) =>
          `<option value="${id}" ${id === 'osm' ? 'selected' : ''}>${BASEMAPS[id].label}</option>`,
      )
      .join('');

    return `
      <div class="app-shell">
        <header class="top-bar">
          <div class="brand">
            <h1>NVIS 7.0</h1>
            <p class="tagline">National Vegetation Information System</p>
          </div>
          <div id="active-status" class="active-status" aria-live="polite"></div>
        </header>

        <aside class="control-panel" aria-label="Map controls">
          <label class="field">
            <span>Vegetation dataset</span>
            <select id="dataset-select">${datasetOptions}</select>
          </label>

          <label class="field">
            <span>Basemap</span>
            <select id="basemap-select">${basemapOptions}</select>
          </label>

          <label class="field">
            <span>Overlay opacity <em id="opacity-value">${Math.round(DEFAULT_OPACITY * 100)}%</em></span>
            <input id="opacity-input" type="range" min="10" max="100" value="${Math.round(DEFAULT_OPACITY * 100)}" />
          </label>

          <p class="hint">Click the map to query the active NVIS raster cell.</p>

          <details id="legend-panel" class="legend-details">
            <summary>Legend</summary>
            <div class="legend-body">
              <img id="legend-img" alt="NVIS legend" />
            </div>
          </details>

          <p class="credit">
            Data: Australian Government DCCEEW · NVIS Version 7.0 ·
            <a href="https://www.dcceew.gov.au/environment/land/native-vegetation/national-vegetation-information-system" target="_blank" rel="noopener noreferrer">About NVIS</a>
          </p>
        </aside>

        <div id="map" role="application" aria-label="NVIS vegetation map"></div>
      </div>
    `;
  }

  private bindUi(): void {
    this.datasetSelect.addEventListener('change', () => {
      const next = NVIS_DATASETS.find((d) => d.id === this.datasetSelect.value);
      if (!next) return;
      this.activeDataset = next;
      this.setOverlay(next);
      this.updateStatus();
      this.map.closePopup();
    });

    this.basemapSelect.addEventListener('change', () => {
      const next = this.basemapSelect.value as BasemapId;
      if (!(next in this.basemapLayers)) return;
      this.map.removeLayer(this.basemapLayers[this.activeBasemap]);
      this.activeBasemap = next;
      this.basemapLayers[next].addTo(this.map);
      // Keep overlay above the basemap.
      this.overlay?.bringToFront();
    });

    this.opacityInput.addEventListener('input', () => {
      this.opacity = Number(this.opacityInput.value) / 100;
      this.opacityValue.textContent = `${Math.round(this.opacity * 100)}%`;
      this.overlay?.setOpacity(this.opacity);
    });

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      void this.handleMapClick(event.latlng);
    });
  }

  private setOverlay(dataset: NvisDataset): void {
    if (this.overlay) {
      this.map.removeLayer(this.overlay);
      this.overlay = null;
    }

    this.overlay = L.tileLayer.wms(getWmsUrl(dataset), {
      layers: dataset.wmsLayerName,
      format: 'image/png',
      transparent: true,
      version: '1.3.0',
      opacity: this.opacity,
      attribution: NVIS_ATTRIBUTION,
      // Avoid caching stale tiles when switching datasets that share a host.
      className: `nvis-overlay nvis-${dataset.id}`,
    });

    this.overlay.addTo(this.map);
    this.legendImg.src = getLegendUrl(dataset);
    this.legendImg.alt = `Legend for ${dataset.label}`;
  }

  private updateStatus(): void {
    const temporal =
      this.activeDataset.temporal === 'extant'
        ? 'Extant (present-day)'
        : 'Pre-1750 (pre-European)';

    this.statusEl.innerHTML = `
      <span class="status-pill ${this.activeDataset.temporal}">${temporal}</span>
      <strong>${this.activeDataset.classificationLabel}</strong>
      <span class="status-muted">${this.activeDataset.shortLabel}</span>
    `;
  }

  private async handleMapClick(latlng: L.LatLng): Promise<void> {
    this.abortController?.abort();
    this.abortController = new AbortController();
    const seq = ++this.requestSeq;

    this.popup
      .setLatLng(latlng)
      .setContent(this.renderLoadingPopup(latlng))
      .openOn(this.map);

    const result = await identifyAtPoint(
      this.map,
      latlng,
      this.activeDataset,
      this.abortController.signal,
    );

    if (seq !== this.requestSeq) return;
    this.popup.setContent(this.renderResultPopup(result));
  }

  private renderLoadingPopup(latlng: L.LatLng): string {
    return `
      <div class="popup-card">
        <p class="popup-kicker">Querying ${this.activeDataset.shortLabel}</p>
        <p class="popup-loading">Retrieving raster classification…</p>
        <p class="popup-coords">${formatCoordinate(latlng.lat)}°, ${formatCoordinate(latlng.lng)}°</p>
      </div>
    `;
  }

  private renderResultPopup(result: IdentifyResult): string {
    const coords = `${formatCoordinate(result.lat)}°, ${formatCoordinate(result.lng)}°`;
    const temporal =
      result.dataset.temporal === 'extant' ? 'Extant' : 'Pre-1750';

    if (result.status === 'error') {
      if (result.message === 'Request cancelled') {
        return `<div class="popup-card"><p class="popup-muted">Cancelled</p></div>`;
      }
      return `
        <div class="popup-card">
          <p class="popup-kicker">${result.dataset.shortLabel}</p>
          <h2 class="popup-title error">Query failed</h2>
          <p>${escapeHtml(result.message)}</p>
          <p class="popup-coords">${coords}</p>
        </div>
      `;
    }

    if (result.status === 'empty') {
      return `
        <div class="popup-card">
          <p class="popup-kicker">${temporal} · ${result.dataset.classification}</p>
          <h2 class="popup-title">No classified vegetation</h2>
          <p class="popup-muted">No NVIS classification at this location (outside extent or NoData).</p>
          <dl class="popup-fields">
            <div><dt>Dataset</dt><dd>${escapeHtml(result.dataset.label)}</dd></div>
            <div><dt>Coordinates</dt><dd>${coords}</dd></div>
          </dl>
        </div>
      `;
    }

    const descriptionRow = result.description
      ? `<div><dt>Description</dt><dd>${escapeHtml(result.description)}</dd></div>`
      : '';

    return `
      <div class="popup-card">
        <p class="popup-kicker">${temporal} · ${result.dataset.classification}</p>
        <h2 class="popup-title">${escapeHtml(result.classificationName ?? 'Unknown classification')}</h2>
        <dl class="popup-fields">
          <div><dt>${escapeHtml(result.dataset.classificationLabel)}</dt><dd>${escapeHtml(result.classificationName ?? '—')}</dd></div>
          ${descriptionRow}
          <div><dt>Raster value</dt><dd>${escapeHtml(result.pixelValue ?? '—')}</dd></div>
          <div><dt>Dataset</dt><dd>${escapeHtml(result.dataset.label)}</dd></div>
          <div><dt>Coordinates</dt><dd>${coords}</dd></div>
        </dl>
      </div>
    `;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
