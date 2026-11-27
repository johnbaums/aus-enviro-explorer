import L from 'leaflet';
import {
  AUSTRALIA_VIEW,
  BASEMAPS,
  COLLECTIONS,
  DATASETS,
  DEFAULT_DATASET_ID,
  GROUPS,
  getCollection,
  getDataset,
  getGroup,
  type BasemapId,
} from './registry';
import {
  formatCoordinate,
  identifyAtPoint,
  type IdentifyResult,
} from './identify';
import { getWmsLegendUrl, loadImageServerLegendHtml } from './legend';
import type { DatasetDefinition } from './types';

const DEFAULT_OPACITY = 0.75;

export class MapApp {
  private readonly map: L.Map;
  private readonly basemapLayers: Record<BasemapId, L.TileLayer>;
  private activeBasemap: BasemapId = 'osm';
  private activeDataset: DatasetDefinition;
  private overlay: L.TileLayer.WMS | null = null;
  private opacity = DEFAULT_OPACITY;
  private requestSeq = 0;
  private abortController: AbortController | null = null;
  private legendAbort: AbortController | null = null;
  private popup: L.Popup;
  private readonly statusEl: HTMLElement;
  private readonly datasetSelect: HTMLSelectElement;
  private readonly basemapSelect: HTMLSelectElement;
  private readonly opacityInput: HTMLInputElement;
  private readonly opacityValue: HTMLElement;
  private readonly legendBody: HTMLElement;
  private readonly datasetInfo: HTMLElement;
  private readonly creditEl: HTMLElement;

  constructor(root: HTMLElement) {
    const initial = getDataset(DEFAULT_DATASET_ID) ?? DATASETS[0];
    if (!initial) throw new Error('No datasets registered');
    this.activeDataset = initial;

    root.innerHTML = this.buildShell();

    const mapEl = root.querySelector<HTMLElement>('#map');
    if (!mapEl) throw new Error('Map container missing');

    this.statusEl = root.querySelector('#active-status')!;
    this.datasetSelect = root.querySelector('#dataset-select')!;
    this.basemapSelect = root.querySelector('#basemap-select')!;
    this.opacityInput = root.querySelector('#opacity-input')!;
    this.opacityValue = root.querySelector('#opacity-value')!;
    this.legendBody = root.querySelector('#legend-body')!;
    this.datasetInfo = root.querySelector('#dataset-info')!;
    this.creditEl = root.querySelector('#credit')!;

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
    this.popup = L.popup({ maxWidth: 360, className: 'explorer-popup' });

    this.setOverlay(this.activeDataset);
    this.bindUi();
    this.updateStatus();
    this.updateDatasetInfo();
  }

  private buildShell(): string {
    const datasetOptions = this.buildDatasetOptions();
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
            <h1>Australian Vegetation &amp; Land Use Explorer</h1>
            <p class="tagline">NVIS · CLUM · streamed from official government services</p>
          </div>
          <div id="active-status" class="active-status" aria-live="polite"></div>
        </header>

        <aside class="control-panel" aria-label="Map controls">
          <label class="field">
            <span>Dataset</span>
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

          <p class="hint">Click the map to query the active raster cell.</p>

          <details id="info-panel" class="info-details" open>
            <summary>About this dataset</summary>
            <div id="dataset-info" class="dataset-info"></div>
          </details>

          <details id="legend-panel" class="legend-details">
            <summary>Legend</summary>
            <div id="legend-body" class="legend-body"></div>
          </details>

          <p id="credit" class="credit"></p>
        </aside>

        <div id="map" role="application" aria-label="Australian vegetation and land use map"></div>
      </div>
    `;
  }

  private buildDatasetOptions(): string {
    return COLLECTIONS.map((collection) => {
      const groups = GROUPS.filter((group) => group.collectionId === collection.id);
      return groups
        .map((group) => {
          const options = DATASETS.filter((dataset) => dataset.groupId === group.id)
            .map((dataset) => {
              // Native <select> cannot style part of an option as muted, so the
              // product/collection version is appended with a light separator.
              const text = `${dataset.label} · ${dataset.version}`;
              return `<option value="${dataset.id}" ${dataset.id === DEFAULT_DATASET_ID ? 'selected' : ''}>${text}</option>`;
            })
            .join('');
          return `<optgroup label="${collection.label} — ${group.label}">${options}</optgroup>`;
        })
        .join('');
    }).join('');
  }

  private bindUi(): void {
    this.datasetSelect.addEventListener('change', () => {
      const next = getDataset(this.datasetSelect.value);
      if (!next) return;
      this.activeDataset = next;
      this.setOverlay(next);
      this.updateStatus();
      this.updateDatasetInfo();
      this.map.closePopup();
    });

    this.basemapSelect.addEventListener('change', () => {
      const next = this.basemapSelect.value as BasemapId;
      if (!(next in this.basemapLayers)) return;
      this.map.removeLayer(this.basemapLayers[this.activeBasemap]);
      this.activeBasemap = next;
      this.basemapLayers[next].addTo(this.map);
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

  private setOverlay(dataset: DatasetDefinition): void {
    if (this.overlay) {
      this.map.removeLayer(this.overlay);
      this.overlay = null;
    }

    this.overlay = L.tileLayer.wms(dataset.wmsUrl, {
      layers: dataset.wmsLayerName,
      format: 'image/png',
      transparent: true,
      version: '1.3.0',
      opacity: this.opacity,
      attribution: dataset.attribution,
      className: `thematic-overlay overlay-${dataset.id}`,
    });

    this.overlay.addTo(this.map);
    void this.loadLegend(dataset);
  }

  private async loadLegend(dataset: DatasetDefinition): Promise<void> {
    this.legendAbort?.abort();
    this.legendAbort = new AbortController();
    const signal = this.legendAbort.signal;

    this.legendBody.innerHTML = '<p class="legend-empty">Loading legend…</p>';

    try {
      if (dataset.legend.type === 'wms') {
        const url = getWmsLegendUrl(dataset);
        this.legendBody.innerHTML = `<img src="${url}" alt="Legend for ${escapeHtml(dataset.label)}" />`;
        return;
      }

      const html = await loadImageServerLegendHtml(dataset, signal);
      if (!signal.aborted) {
        this.legendBody.innerHTML = html;
      }
    } catch {
      if (!signal.aborted) {
        this.legendBody.innerHTML =
          '<p class="legend-empty">Legend unavailable for this dataset.</p>';
      }
    }
  }

  private updateStatus(): void {
    const collection = getCollection(this.activeDataset.collectionId);
    this.statusEl.innerHTML = `
      <span class="status-pill ${this.activeDataset.statusPill.className}">${escapeHtml(this.activeDataset.statusPill.text)}</span>
      <strong>${escapeHtml(this.activeDataset.label)}</strong>
      <span class="status-muted">${escapeHtml(this.activeDataset.version)}${collection ? ` · ${escapeHtml(collection.label)}` : ''}</span>
    `;
  }

  private updateDatasetInfo(): void {
    const dataset = this.activeDataset;
    const group = getGroup(dataset.groupId);
    const collection = getCollection(dataset.collectionId);

    const limitations = dataset.limitations
      ? `<p class="info-note"><strong>Limitations:</strong> ${escapeHtml(dataset.limitations)}</p>`
      : '';
    const citation = dataset.citation
      ? `<p class="info-cite">${escapeHtml(dataset.citation)}</p>`
      : '';
    const metaLink = dataset.metadataUrl
      ? `<p><a href="${escapeHtml(dataset.metadataUrl)}" target="_blank" rel="noopener noreferrer">Official dataset information</a></p>`
      : '';

    this.datasetInfo.innerHTML = `
      <p class="info-kicker">${escapeHtml(collection?.label ?? '')}${group ? ` · ${escapeHtml(group.label)}` : ''}</p>
      <p>${escapeHtml(dataset.description)}</p>
      <dl class="info-meta">
        <div><dt>Source</dt><dd>${escapeHtml(dataset.organisation)}</dd></div>
        <div><dt>Version</dt><dd>${escapeHtml(dataset.version)}</dd></div>
        <div><dt>Service</dt><dd>${escapeHtml(dataset.serviceType === 'mapServer' ? 'ArcGIS MapServer' : 'ArcGIS ImageServer')}</dd></div>
      </dl>
      ${limitations}
      ${citation}
      ${metaLink}
    `;

    this.creditEl.innerHTML = `
      ${escapeHtml(dataset.attribution)}
      ${
        dataset.metadataUrl
          ? ` · <a href="${escapeHtml(dataset.metadataUrl)}" target="_blank" rel="noopener noreferrer">About data</a>`
          : ''
      }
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
        <p class="popup-kicker">Querying ${escapeHtml(this.activeDataset.shortLabel)}</p>
        <p class="popup-loading">Retrieving raster classification…</p>
        <p class="popup-coords">${formatCoordinate(latlng.lat)}°, ${formatCoordinate(latlng.lng)}°</p>
      </div>
    `;
  }

  private renderResultPopup(result: IdentifyResult): string {
    const coords = `${formatCoordinate(result.lat)}°, ${formatCoordinate(result.lng)}°`;
    const kicker = `${result.dataset.version} · ${result.dataset.shortLabel}`;

    if (result.status === 'error') {
      if (result.message === 'Request cancelled') {
        return `<div class="popup-card"><p class="popup-muted">Cancelled</p></div>`;
      }
      return `
        <div class="popup-card">
          <p class="popup-kicker">${escapeHtml(kicker)}</p>
          <h2 class="popup-title error">Query failed</h2>
          <p>${escapeHtml(result.message)}</p>
          <p class="popup-coords">${coords}</p>
        </div>
      `;
    }

    if (result.status === 'empty') {
      return `
        <div class="popup-card">
          <p class="popup-kicker">${escapeHtml(kicker)}</p>
          <h2 class="popup-title">No data at this location</h2>
          <p class="popup-muted">${escapeHtml(result.dataset.emptyMessage)}</p>
          <dl class="popup-fields">
            <div><dt>Dataset</dt><dd>${escapeHtml(result.dataset.label)}</dd></div>
            <div><dt>Coordinates</dt><dd>${coords}</dd></div>
          </dl>
        </div>
      `;
    }

    const fieldRows = result.fields
      .map(
        (field) =>
          `<div><dt>${escapeHtml(field.label)}</dt><dd>${escapeHtml(field.value)}</dd></div>`,
      )
      .join('');

    return `
      <div class="popup-card">
        <p class="popup-kicker">${escapeHtml(kicker)}</p>
        <h2 class="popup-title">${escapeHtml(result.title ?? 'Classification')}</h2>
        <dl class="popup-fields">
          ${fieldRows}
          <div><dt>Dataset</dt><dd>${escapeHtml(result.dataset.label)} (${escapeHtml(result.dataset.version)})</dd></div>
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
