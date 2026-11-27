import type { DatasetDefinition } from './types';

export function getWmsLegendUrl(dataset: DatasetDefinition): string {
  return `${dataset.wmsUrl}?request=GetLegendGraphic&version=1.3.0&format=image/png&layer=${encodeURIComponent(dataset.wmsLayerName)}`;
}

interface ImageServerLegendResponse {
  layers?: Array<{
    legend?: Array<{
      label: string;
      imageData: string;
      contentType?: string;
    }>;
  }>;
}

/**
 * Load an ImageServer unique-value legend as HTML swatches.
 * Used for CLUM because WMS GetLegendGraphic is unreliable on these services.
 */
export async function loadImageServerLegendHtml(
  dataset: DatasetDefinition,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch(`${dataset.restUrl}/legend?f=pjson`, {
    signal,
    credentials: 'omit',
  });
  if (!response.ok) {
    throw new Error(`Legend request failed (${response.status})`);
  }

  const data = (await response.json()) as ImageServerLegendResponse;
  const items = data.layers?.[0]?.legend ?? [];
  if (items.length === 0) {
    return '<p class="legend-empty">No legend available for this dataset.</p>';
  }

  const rows = items
    .map((item) => {
      const mime = item.contentType || 'image/png';
      const label = escapeHtml(item.label || 'Unnamed');
      return `<div class="legend-row"><img src="data:${mime};base64,${item.imageData}" alt="" /><span>${label}</span></div>`;
    })
    .join('');

  return `<div class="legend-swatches">${rows}</div>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
