import type { Source, SourceKind } from '../../api/bindings.ts';
import { dayKey } from '../../format.ts';
import { SOURCE_KINDS, sourceKindLabel } from '../../model.ts';
import { viewOf } from './view.ts';

/** What a source is as a file: a PDF, a picture, text, a video (a file or a video site's page), a web page, or another file. */
export type FileType = 'pdf' | 'image' | 'text' | 'video' | 'link' | 'file';

/** The file types in the order Sources lists and offers them. */
export const FILE_TYPES: readonly { value: FileType; label: string }[] = [
	{ value: 'pdf', label: 'PDF' },
	{ value: 'image', label: 'Image' },
	{ value: 'text', label: 'Text' },
	{ value: 'video', label: 'Video' },
	{ value: 'link', label: 'Link' },
	{ value: 'file', label: 'Other file' }
];

const VIDEO_FILE = /\.(mp4|m4v|mov|webm|mkv|avi)$/i;
const VIDEO_HOST = /^(?:[a-z0-9-]+\.)*(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|twitch\.tv)$/i;

export function fileType(s: Pick<Source, 'name' | 'kind' | 'path'>): FileType {
	if (s.kind === 'link') {
		const host = s.path.replace(/^https?:\/\//i, '').split(/[/?#:]/)[0];
		return VIDEO_HOST.test(host) ? 'video' : 'link';
	}
	if (VIDEO_FILE.test(s.name)) return 'video';
	const v = viewOf(s);
	return v === 'link' ? 'link' : v;
}

/** How Sources orders the list; a priority stays on top in each. */
export type SortOrder = 'newest' | 'oldest' | 'name' | 'size' | 'type';
export const SORTS: readonly { value: SortOrder; label: string }[] = [
	{ value: 'newest', label: 'Newest' },
	{ value: 'oldest', label: 'Oldest' },
	{ value: 'name', label: 'Name' },
	{ value: 'size', label: 'Size' },
	{ value: 'type', label: 'Type' }
];

/** Which sources Sources shows: all, one file type, or one label (the source's kind: Syllabus, Past exam…). */
export type Filter = 'all' | `type:${FileType}` | `label:${SourceKind}`;

const LABELS: readonly SourceKind[] = [...SOURCE_KINDS.map((k) => k.value), 'link'];
const collator = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: 'base'
});
const typeRank = (s: Source) => FILE_TYPES.findIndex((t) => t.value === fileType(s));

/**
 * A sorted copy of `list`. Ties: the same moment or size goes by name, the same name newest first; by type, a type's
 * sources go in label order (Syllabus first, as the label menu lists them), then newest first.
 */
export function sortSources(list: readonly Source[], order: SortOrder): Source[] {
	const byName = (a: Source, b: Source) => collator.compare(a.name, b.name) || b.addedAt - a.addedAt || a.id.localeCompare(b.id);
	const cmp: Record<SortOrder, (a: Source, b: Source) => number> = {
		newest: (a, b) => b.addedAt - a.addedAt || byName(a, b),
		oldest: (a, b) => a.addedAt - b.addedAt || byName(a, b),
		name: byName,
		size: (a, b) => b.bytes - a.bytes || byName(a, b),
		type: (a, b) => typeRank(a) - typeRank(b) || LABELS.indexOf(a.kind) - LABELS.indexOf(b.kind) || b.addedAt - a.addedAt || byName(a, b)
	};
	return [...list].sort((a, b) => Number(b.priority ?? false) - Number(a.priority ?? false) || cmp[order](a, b));
}

function matches(s: Source, f: Filter): boolean {
	if (f === 'all') return true;
	return f.startsWith('type:') ? fileType(s) === f.slice(5) : s.kind === f.slice(6);
}

/** The sources `f` lets through; all of them when it lets none through (a filter whose last match was removed). */
export function filterSources(list: readonly Source[], f: Filter): Source[] {
	const out = list.filter((s) => matches(s, f));
	return out.length ? out : [...list];
}

/** The filter menu: all, then each file type and each label present in `list`, with how many it shows. */
export function filterOptions(list: readonly Source[]): { value: Filter; label: string; group?: string; count: number }[] {
	const out: { value: Filter; label: string; group?: string; count: number }[] = [{ value: 'all', label: 'All', count: list.length }];
	for (const t of FILE_TYPES) {
		const count = list.filter((s) => fileType(s) === t.value).length;
		if (count)
			out.push({
				value: `type:${t.value}`,
				label: t.label,
				group: 'Type',
				count
			});
	}
	for (const k of LABELS) {
		const count = list.filter((s) => s.kind === k).length;
		if (count)
			out.push({
				value: `label:${k}`,
				label: sourceKindLabel(k),
				group: 'Label',
				count
			});
	}
	return out;
}

export type Arrangement = { sort: SortOrder; filter: Filter };

/** A saved arrangement (localStorage, per course), each part falling back on its own to newest first and all. */
export function parseArrangement(raw: string | null): Arrangement {
	let v: unknown = null;
	try {
		v = JSON.parse(raw ?? 'null');
	} catch {
		// unreadable: the defaults
	}
	const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
	const sort = SORTS.some((s) => s.value === o.sort) ? (o.sort as SortOrder) : 'newest';
	const f = typeof o.filter === 'string' ? o.filter : '';
	const known = f === 'all' || FILE_TYPES.some((t) => f === `type:${t.value}`) || LABELS.some((k) => f === `label:${k}`);
	return { sort, filter: known ? (f as Filter) : 'all' };
}

/** `selected` with `id` flipped. */
export function toggled(selected: ReadonlySet<string>, id: string): Set<string> {
	const out = new Set(selected);
	if (!out.delete(id)) out.add(id);
	return out;
}

/** `selected` with the batch `ids` added, or taken out when it is already all selected (a second click undoes the first). */
export function withAll(selected: ReadonlySet<string>, ids: readonly string[]): Set<string> {
	const out = new Set(selected);
	const all = ids.length > 0 && ids.every((id) => out.has(id));
	for (const id of ids) {
		if (all) out.delete(id);
		else out.add(id);
	}
	return out;
}

/**
 * A shift-click on `target`: every id from `anchor` (the last click) to `target` in the shown `order` takes the state
 * `target` is flipped to; the rest stay. Without an anchor in `order`, just `target` flips.
 */
export function rangeSelect(order: readonly string[], selected: ReadonlySet<string>, anchor: string | null, target: string): Set<string> {
	const from = anchor === null ? -1 : order.indexOf(anchor);
	const to = order.indexOf(target);
	if (from < 0 || to < 0) return toggled(selected, target);
	const on = !selected.has(target);
	const out = new Set(selected);
	for (const id of order.slice(Math.min(from, to), Math.max(from, to) + 1)) {
		if (on) out.add(id);
		else out.delete(id);
	}
	return out;
}

/** The ids of the sources added on, before or after the local day `day` (`YYYY-MM-DD`; before and after leave it out). */
export function addedOn(list: readonly Source[], when: 'on' | 'before' | 'after', day: string): string[] {
	if (!day) return [];
	return list
		.filter((s) => {
			const d = dayKey(s.addedAt);
			return when === 'on' ? d === day : when === 'before' ? d < day : d > day;
		})
		.map((s) => s.id);
}
