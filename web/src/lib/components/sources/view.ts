import type { Card, Source, Unit } from '../../api/bindings.ts';

/** How the reader shows a source: PDF pages, plain text, a picture, a web page's card, or a file to open. */
export type View = 'pdf' | 'text' | 'image' | 'link' | 'file';

const TEXT = /\.(md|markdown|txt|text|tex|csv|tsv|json|ya?ml|toml|c|cc|cpp|cxx|h|hh|hpp|hxx|rs|py|js|ts|java|go|rb|sh|sql)$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;

export function viewOf(s: Pick<Source, 'name' | 'kind'>): View {
	if (s.kind === 'link') return 'link';
	if (/\.pdf$/i.test(s.name)) return 'pdf';
	if (IMAGE.test(s.name)) return 'image';
	return TEXT.test(s.name) ? 'text' : 'file';
}

export type Feed = { unit: Unit; cards: Card[] };
/** A passage to highlight: a card (`key`) and its quote, on `page` (null: wherever it is found), in its unit's tone. */
export type Mark = { key: string; quote: string; page: number | null; tone: string };

export type Cited = Feed & { locator: string };

/**
 * What the reader lists beside `page` of source `sourceId` (`page` null: a source without pages, all of it):
 * - `here`: units whose cards came from that page, each with those cards, in map order. A passage without a page
 *   counts on the page its quote was found on (`found`, card id → page).
 * - `cited`: units that cite the source (their refs) with the cards that have no passage: listed, never highlighted.
 * - `pages`: every page of the source a card came from, ascending.
 */
export function feeds(units: readonly Unit[], cards: readonly Card[], sourceId: string, page: number | null, found: ReadonlyMap<string, number>) {
	const fromHere = cards.filter((c) => c.provenance?.sourceId === sourceId);
	const pageOf = (c: Card) => c.provenance?.page ?? found.get(c.id) ?? null;
	const onPage = page === null ? fromHere : fromHere.filter((c) => pageOf(c) === page);
	const here: Feed[] = [];
	const cited: Cited[] = [];
	for (const unit of units) {
		const mine = onPage.filter((c) => c.unitId === unit.id);
		if (mine.length) here.push({ unit, cards: mine });
		const ref = unit.sourceRefs.find((r) => r.sourceId === sourceId);
		if (!ref) continue;
		const own = cards.filter((c) => c.unitId === unit.id);
		const loose = own.filter((c) => !c.provenance);
		if (loose.length || !own.length) cited.push({ unit, locator: ref.locator, cards: loose });
	}
	const pages = [...new Set(fromHere.map(pageOf).filter((p): p is number => p !== null))].sort((a, b) => a - b);
	return { here, cited, pages };
}
