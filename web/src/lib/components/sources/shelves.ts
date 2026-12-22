import type { Source, SourceKind } from '../../api/bindings.ts';
import { fileType } from './arrange.ts';

/** A run of pictures named by consecutive numbers (a phone's photos), drawn as one row with the pictures in it. */
export type Run = { id: string; name: string; items: Source[]; bytes: number; addedAt: number };
/** What a box draws a row for. */
export type Row = Source | Run;
export const isRun = (r: Row): r is Run => 'items' in r;
/** The sources a row stands for: a run's photos, or the source itself. */
export const rowIds = (r: Row): string[] => (isRun(r) ? r.items.map((s) => s.id) : [r.id]);

/** `1000027401.jpeg` → its number, the digits as written and the extension; null for a name that isn't just a number. */
function numbered(name: string): { n: number; digits: string; ext: string } | null {
	const m = /^(\d+)\.([a-z0-9]+)$/i.exec(name);
	return m ? { n: Number(m[1]), digits: m[1], ext: m[2].toLowerCase() } : null;
}

/**
 * The rows for `list`, in its order: every run of two or more pictures named by consecutive numbers with the same
 * extension becomes one row, numbered in order and listed where the first of them is in `list` (so a sort that puts
 * them apart, by size say, still shows one row); everything else as it is.
 */
export function foldPhotos(list: readonly Source[]): Row[] {
	const pics = list.flatMap((s) => {
		const at = fileType(s) === 'image' ? numbered(s.name) : null;
		return at ? [{ s, ...at }] : [];
	});
	pics.sort((a, b) => a.ext.localeCompare(b.ext) || a.n - b.n);
	const runOf = new Map<string, Run>();
	for (let i = 0; i < pics.length; ) {
		let j = i + 1;
		while (j < pics.length && pics[j].ext === pics[i].ext && pics[j].n === pics[j - 1].n + 1) j++;
		if (j - i > 1) {
			const items = pics.slice(i, j).map((p) => p.s);
			const run: Run = {
				id: `run-${items[0].id}`,
				name: `${pics[i].digits}–${pics[j - 1].digits}.${pics[i].ext}`,
				items,
				bytes: items.reduce((t, s) => t + s.bytes, 0),
				addedAt: Math.max(...items.map((s) => s.addedAt))
			};
			for (const s of items) runOf.set(s.id, run);
		}
		i = j;
	}
	const out: Row[] = [];
	const placed = new Set<Run>();
	for (const s of list) {
		const run = runOf.get(s.id);
		if (!run) out.push(s);
		else if (!placed.has(run)) {
			placed.add(run);
			out.push(run);
		}
	}
	return out;
}

/** The boxes in the order Sources shows them: what the course is built on first, the catch-all last. */
export const SHELVES: readonly { kind: SourceKind; label: string }[] = [
	{ kind: 'textbook', label: 'Textbooks' },
	{ kind: 'syllabus', label: 'Syllabus' },
	{ kind: 'slides', label: 'Slides' },
	{ kind: 'notes', label: 'Notes' },
	{ kind: 'pastExam', label: 'Past exams' },
	{ kind: 'link', label: 'Links' },
	{ kind: 'other', label: 'Other' }
];
/** How many rows a box shows before Show all. */
export const PREVIEW = 3;

/** A kind's box: all its rows, the few it previews, how many sources and bytes it holds. */
export type Shelf = { kind: SourceKind; label: string; rows: Row[]; preview: Row[]; sources: number; bytes: number };

const flagged = (r: Row) => (isRun(r) ? r.items.every((s) => s.priority) : !!r.priority);

/**
 * One box per kind that has sources in `list` (already sorted and filtered), in `SHELVES` order. Each previews its
 * `preview` most recently added rows (a priority always among them), shown in the list's order.
 */
export function shelves(list: readonly Source[], preview = PREVIEW): Shelf[] {
	return SHELVES.flatMap(({ kind, label }) => {
		const mine = list.filter((s) => s.kind === kind);
		if (!mine.length) return [];
		const rows = foldPhotos(mine);
		const recent = new Set(
			rows
				.map((r, i) => ({ r, i }))
				.sort((a, b) => Number(flagged(b.r)) - Number(flagged(a.r)) || b.r.addedAt - a.r.addedAt || a.i - b.i)
				.slice(0, preview)
				.map((x) => x.r)
		);
		return [{ kind, label, rows, preview: rows.filter((r) => recent.has(r)), sources: mine.length, bytes: mine.reduce((t, s) => t + s.bytes, 0) }];
	});
}

/** The sources added after the map was built at `builtAt`; null while that time isn't known. */
export function addedSince(list: readonly Source[], builtAt: number | null): Source[] | null {
	return builtAt === null ? null : list.filter((s) => s.addedAt > builtAt);
}

/**
 * What was typed or pasted into the add bar: a web address (one word with a dot in its host, `https://` added when it
 * has no scheme) to add as a link, or anything else as text to keep as a note.
 */
export function readTyped(raw: string): { kind: 'link'; url: string } | { kind: 'text'; text: string } | null {
	const t = raw.trim();
	if (!t) return null;
	if (/^https?:\/\/\S+$/i.test(t)) return { kind: 'link', url: t };
	if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(?:[/?#:]\S*)?$/i.test(t)) return { kind: 'link', url: `https://${t}` };
	return { kind: 'text', text: t };
}

/** The largest text file Sources fetches to draw its little page. */
const TEXT_PAGE_MAX = 64 * 1024;

/**
 * The picture in front of a source: a PDF's first page (from the server), the photo itself, a small text file's
 * first lines drawn as a page, or a tile for its kind (links and videos always: no request ever goes to another site).
 */
export function thumbOf(s: Source): 'pdf' | 'image' | 'text' | 'tile' {
	const t = fileType(s);
	if (t === 'pdf' || t === 'image') return t;
	return t === 'text' && s.bytes <= TEXT_PAGE_MAX ? 'text' : 'tile';
}

/** A kind tile's word: the file's extension, WEB for a page, VIDEO for a video. */
export function tileLabel(s: Source): string {
	const t = fileType(s);
	if (t === 'video') return 'VIDEO';
	if (t === 'link') return 'WEB';
	const ext = /\.([a-z0-9]{1,4})$/i.exec(s.name)?.[1];
	return ext ? ext.toUpperCase() : 'FILE';
}

/** A text's first `n` lines with words, as its little page draws them: Markdown headings marked, their hashes gone. */
export function pageLines(text: string, n: number): { text: string; head: boolean }[] {
	const out: { text: string; head: boolean }[] = [];
	for (const raw of text.split('\n')) {
		if (out.length === n) break;
		const line = raw.trim();
		if (!line) continue;
		const head = /^#{1,6}\s/.test(line);
		out.push({ text: head ? line.replace(/^#+\s+/, '') : line, head });
	}
	return out;
}
