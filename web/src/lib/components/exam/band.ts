import type { ReadinessBand } from '#lib/api/bindings.ts';
import { levelTile } from '#lib/dx/dither.ts';

export const BAND_LABEL: Record<ReadinessBand, string> = { strong: 'Strong', shaky: 'Shaky', notStarted: 'Not started' };

/**
 * The dither a band wears, as a CSS `mask` over the accent: dense for strong, sparse for shaky. Not started wears none
 * (an outline), and neither does an objective nothing has asked yet.
 */
export function bandMask(band: ReadinessBand | null): string | undefined {
	if (band === null || band === 'notStarted') return undefined;
	const t = levelTile(band === 'strong' ? 44 : 14);
	return `url(${t.url}) 0 0 / ${t.css}px ${t.css}px repeat`;
}
