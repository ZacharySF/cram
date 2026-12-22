// His MATH 151 sources as his screenshots of the Sources page showed them on Dec 17, and the two ways the mocks
// organise them: grouped (by type or by the day added) and a run of numbered photos folded into one row.
import { bytes } from '../../../../format.ts';

export type Kind = 'textbook' | 'syllabus' | 'pastExam' | 'other';
export type Ext = 'pdf' | 'jpeg';

export type Src = {
	id: string;
	name: string;
	ext: Ext;
	bytes: number;
	/** the size as the page writes it */
	size: string;
	/** the day added, as the page writes it, and a key that sorts by it */
	added: string;
	day: number;
	kind: Kind;
	/** a book that can lend the course its voice */
	voice?: boolean;
	priority?: boolean;
};

/** a run of numbered photos drawn as one row */
export type Stack = Src & { items: Src[] };
/** what a list draws a row for */
export type Row = Src | Stack;

export const KIND_LABEL: Record<Kind, string> = { textbook: 'Textbook', syllabus: 'Syllabus', pastExam: 'Past exam', other: 'Other' };
const GROUP_LABEL: Record<Kind, string> = { textbook: 'Textbook', syllabus: 'Syllabus', pastExam: 'Past exams', other: 'Other' };
/** the order type groups come in: what the course is built on first */
const KIND_ORDER: Kind[] = ['textbook', 'syllabus', 'pastExam', 'other'];

const KB = 1024;
const MB = 1024 * 1024;
const src = (id: string, name: string, n: number, added: string, day: number, kind: Kind, more: Partial<Src> = {}): Src => ({
	id,
	name,
	ext: name.endsWith('.pdf') ? 'pdf' : 'jpeg',
	bytes: n,
	size: bytes(n),
	added,
	day,
	kind,
	...more
});

/** newest first, as his page sorts them */
export const SOURCES: Src[] = [
	src('kang', 'kang final.pdf', 30 * KB, 'Fri, Dec 11', 1211, 'pastExam', { priority: true }),
	src('p401', '1000027401.jpeg', 450 * KB, 'Fri, Dec 11', 1211, 'other'),
	src('p402', '1000027402.jpeg', 540 * KB, 'Fri, Dec 11', 1211, 'other'),
	src('p403', '1000027403.jpeg', 499 * KB, 'Fri, Dec 11', 1211, 'other'),
	src('p404', '1000027404.jpeg', 407 * KB, 'Fri, Dec 11', 1211, 'other'),
	src('stewart', 'Stewart-Calculus-Early-Transcendentals.pdf', Math.round(44.7 * MB), 'Tue, Dec 8', 1208, 'textbook', { voice: true }),
	src('syllabus', 'Syllabus.pdf', Math.round(3.4 * MB), 'Tue, Dec 8', 1208, 'syllabus')
];

/** all of them together, as the page writes a size */
export const TOTAL = bytes(SOURCES.reduce((t, s) => t + s.bytes, 0));

export const COURSE = { code: 'MATH 151', name: 'Calculus 1' };
/** when the map was last built, and the sources added since */
export const BUILT = { on: 'Tue, Dec 8', day: 1208 };
export const FRESH = SOURCES.filter((s) => s.day > BUILT.day);

/** `1000027401.jpeg` → its number and extension; null for a name that isn't just a number */
function numbered(name: string): { n: number; digits: string; ext: string } | null {
	const m = /^(\d+)\.([a-z0-9]+)$/i.exec(name);
	return m ? { n: Number(m[1]), digits: m[1], ext: m[2] } : null;
}

/**
 * The rows a list draws: each run of two or more files named by consecutive numbers with the same extension (a
 * phone's photos) becomes one row named by its first and last number, where the first one was; the rest as they are.
 */
export function stackRuns(list: Src[]): Row[] {
	const out: Row[] = [];
	for (let i = 0; i < list.length; ) {
		const first = numbered(list[i].name);
		let j = i + 1;
		while (first && j < list.length) {
			const at = numbered(list[j].name);
			if (!at || at.ext !== first.ext || at.n !== first.n + (j - i)) break;
			j++;
		}
		if (j - i < 2) {
			out.push(list[i++]);
			continue;
		}
		const items = list.slice(i, j);
		const total = items.reduce((t, s) => t + s.bytes, 0);
		const last = numbered(items[items.length - 1].name)!;
		out.push({ ...items[0], id: `stack-${items[0].id}`, name: `${first!.digits}–${last.digits}.${first!.ext}`, bytes: total, size: bytes(total), items });
		i = j;
	}
	return out;
}

export type Group = { key: string; label: string; items: Src[] };

/** The sources under a heading each: by type (in KIND_ORDER) or by the day added (newest first), in list order inside. */
export function groupBy(list: Src[], by: 'type' | 'day'): Group[] {
	if (by === 'type')
		return KIND_ORDER.map((k) => ({ key: k, label: GROUP_LABEL[k], items: list.filter((s) => s.kind === k) })).filter((g) => g.items.length);
	const days = [...new Set(list.map((s) => s.day))].sort((a, b) => b - a);
	return days.map((d) => {
		const items = list.filter((s) => s.day === d);
		return { key: String(d), label: items[0].added, items };
	});
}
