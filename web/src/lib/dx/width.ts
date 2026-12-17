/**
 * How wide a unit page reads on this device: `wide` fills the room beside the sidebar and the dock (the default),
 * `narrow` keeps it to a centred column of readable line length. Saved with the look; anything else saved reads as wide.
 */
export type PageWidth = 'wide' | 'narrow';

export function pageWidth(saved: unknown): PageWidth {
	return saved === 'narrow' ? 'narrow' : 'wide';
}
