// Page peek (docs/notes.md § Forms): a citation's page, its quote marked where it sits on that page's text.
import { findQuote, splitMarks, type Piece } from '../../sources/quote.ts';

/** A notes citation's link (`/c/<course>/sources/<id>?page=N`, as `linkCitations` makes it): its source and PDF page. */
export function peekTarget(href: string): { sourceId: string; page: number } | null {
	let url: URL;
	try {
		url = new URL(href, 'http://cram.invalid');
	} catch {
		return null;
	}
	const m = /^\/c\/[^/]+\/sources\/([^/]+)$/.exec(url.pathname);
	const page = Number(url.searchParams.get('page'));
	if (!m || !Number.isInteger(page) || page < 1) return null;
	return { sourceId: decodeURIComponent(m[1]), page };
}

/** The page's text in pieces, the quote's piece marked (`keys: ['quote']`); `found` is false when it isn't there. */
export function peekPieces(text: string, quote: string): { found: boolean; pieces: Piece[] } {
	const at = findQuote([text], quote);
	if (!at?.length) return { found: false, pieces: [{ text, keys: [] }] };
	return { found: true, pieces: splitMarks(text, [{ start: at[0].start, end: at[0].end, key: 'quote' }]) };
}
