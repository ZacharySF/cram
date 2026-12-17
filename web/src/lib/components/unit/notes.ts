// A unit's notes (docs/notes.md): the block grammar the notes writer writes in, read the same way the server reads it
// (crates/cram-core/src/notes.rs), citations into the reader, and what each form shows.
import type { NotesCheck } from '../../api/bindings.ts';

/** Detailed: everything. Summary: the short version. Interactive: Detailed with worked examples revealed a step at a time. */
export type Form = 'detailed' | 'summary' | 'interactive';
/** One step of a worked example: `1. <work> — <why>`, the why optional. */
export type Step = { work: string; why: string };
export type Block =
	/** Markdown + KaTeX prose. */
	| { kind: 'text'; text: string }
	/** `:::example <problem>`, numbered steps, `:::`. */
	| { kind: 'example'; problem: string; steps: Step[] }
	/** A ```figure block's spec. */
	| { kind: 'figure'; src: string }
	/** `:::predict [lang]`, a fenced code block, `:::output`, what it prints, optionally `:::why`, `:::`. */
	| { kind: 'predict'; lang: string; code: string; output: string; why: string }
	/** `:::order <method>`, its steps numbered in the right order, `:::`. */
	| { kind: 'order'; title: string; steps: string[] }
	/** `:::explain <prompt>`, the key points an answer needs as a `-` list, `:::`. */
	| { kind: 'explain'; prompt: string; points: string[] };
/** `## Title {goals 1, 2}` and its blocks; `goals` are 1-based numbers of the unit's goals. */
export type Part = { title: string; goals: number[]; blocks: Block[] };
export type Notes = { lead: string; parts: Part[] };
/** `[p. 209](source:<sourceId>?page=241 "words on that page")`: the printed page, the source, the PDF page, a quote. */
export type Cite = { label: string; sourceId: string; page: number | null; quote: string };

type Kind = 'example' | 'order' | 'predict' | 'explain';
const KINDS: readonly string[] = ['example', 'order', 'predict', 'explain'];

type Open = {
	kind: Kind;
	at: number;
	head: string;
	pre: string[];
	items: string[];
	section: 'code' | 'output' | 'why';
	code: string | null;
	output: string[];
	why: string[];
	hasOutput: boolean;
};

type Fence = { c: string; n: number; at: number; into: 'text' | 'figure' | 'block' | 'code'; body: string[] };

class NotesError extends Error {}

function fence(line: string): { c: string; n: number; info: string } | null {
	const m = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
	return m ? { c: m[1][0], n: m[1].length, info: m[2].trim() } : null;
}

function numbered(line: string): string | null {
	const m = /^\s*\d+[.)] (.*)$/.exec(line);
	return m ? m[1].trim() : null;
}

function bullet(line: string): string | null {
	const m = /^\s*[-*] (.*)$/.exec(line);
	return m ? m[1].trim() : null;
}

function heading(at: number, rest: string): { title: string; goals: number[] } {
	const t = rest.trim();
	const m = /^(.*?)\s*\{(goals?[^{}]*)\}$/.exec(t);
	if (!m) return { title: t, goals: [] };
	const bad = () => new NotesError(`Line ${at}: write a part's goals as \`{goals 1, 2}\` (the numbers of the unit's goals).`);
	const goals: number[] = [];
	for (const n of m[2].replace(/^goals?/, '').split(/[, ]/).filter(Boolean)) {
		if (!/^\d+$/.test(n) || Number(n) < 1) throw bad();
		goals.push(Number(n));
	}
	if (!goals.length) throw bad();
	return { title: m[1].trim(), goals };
}

function joined(lines: string[]): string {
	const text = lines.join('\n').trim();
	const inner = text.split('\n');
	if (inner.length >= 2 && fence(inner[0]) && fence(inner[inner.length - 1])) return inner.slice(1, -1).join('\n');
	return text;
}

function close(o: Open): Block {
	const at = o.at;
	const head = o.pre.length ? `${o.head}\n${o.pre.join('\n')}`.trim() : o.head;
	switch (o.kind) {
		case 'example': {
			if (!head) throw new NotesError(`Line ${at}: a worked example needs its problem: \`:::example <the problem>\`.`);
			if (!o.items.length) throw new NotesError(`Line ${at}: a worked example needs numbered steps (\`1. work — why\`).`);
			const steps = o.items.map((s): Step => {
				const i = s.indexOf(' — ');
				const why = i >= 0 ? s.slice(i + 3) : '';
				return i >= 0 && !why.includes('\n') ? { work: s.slice(0, i).trim(), why: why.trim() } : { work: s, why: '' };
			});
			return { kind: 'example', problem: head, steps };
		}
		case 'order':
			if (o.items.length < 2) throw new NotesError(`Line ${at}: steps in order need two steps or more, numbered in the right order.`);
			return { kind: 'order', title: head, steps: o.items };
		case 'explain':
			if (!head) throw new NotesError(`Line ${at}: an explain-it-back needs its prompt: \`:::explain <the prompt>\`.`);
			if (!o.items.length) throw new NotesError(`Line ${at}: an explain-it-back needs the key points an answer has, as a \`-\` list.`);
			return { kind: 'explain', prompt: head, points: o.items };
		case 'predict':
			if (!o.code?.trim()) throw new NotesError(`Line ${at}: a predict-the-output needs its code, in a fenced code block.`);
			if (!o.hasOutput) throw new NotesError(`Line ${at}: a predict-the-output needs \`:::output\` and what the code prints.`);
			return { kind: 'predict', lang: head, code: o.code, output: joined(o.output), why: joined(o.why) };
	}
}

/** Parses notes, or says what to fix (with the line), word for word as the server does. */
export function parseNotes(body: string): { ok: true; notes: Notes } | { ok: false; error: string } {
	const notes: Notes = { lead: '', parts: [] };
	let part: Part | null = null;
	let text: string[] = [];
	let fenced: Fence | null = null;
	let open: Open | null = null;

	const flush = () => {
		const t = text.join('\n').trim();
		text = [];
		if (!t) return;
		if (part) part.blocks.push({ kind: 'text', text: t });
		else notes.lead = notes.lead ? `${notes.lead}\n\n${t}` : t;
	};
	const push = (at: number, b: Block) => {
		if (!part) throw new NotesError(`Line ${at}: a block sits before the first part; start a part with \`## Title {goals 1}\` first.`);
		part.blocks.push(b);
	};
	const blockLine = (raw: string) => {
		const o = open;
		if (!o) return;
		if (o.kind === 'predict') {
			if (o.section === 'code') {
				if (raw.trim()) o.code = o.code ? `${o.code}\n${raw}` : raw;
			} else (o.section === 'output' ? o.output : o.why).push(raw);
			return;
		}
		const item = o.kind === 'explain' ? bullet(raw) : numbered(raw);
		if (item !== null) o.items.push(item);
		else if (!raw.trim()) return;
		else if (o.items.length) o.items[o.items.length - 1] += `\n${raw.trim()}`;
		else o.pre.push(raw.trim());
	};
	const marker = (at: number, name: string, rest: string) => {
		const kind = KINDS.includes(name) ? (name as Kind) : null;
		if (!open) {
			if (!kind && !name) throw new NotesError(`Line ${at}: a \`:::\` closes no block.`);
			if (!kind) throw new NotesError(`Line ${at}: \`:::${name}\` isn't a block; use \`:::example\`, \`:::order\`, \`:::predict\` or \`:::explain\`.`);
			flush();
			open = { kind, at, head: rest.trim(), pre: [], items: [], section: 'code', code: null, output: [], why: [], hasOutput: false };
			return;
		}
		if (!name) {
			const o: Open = open;
			open = null;
			push(at, close(o));
		} else if (!kind && name === 'output' && open.kind === 'predict') {
			open.section = 'output';
			open.hasOutput = true;
		} else if (!kind && name === 'why' && open.kind === 'predict') open.section = 'why';
		else throw new NotesError(`Line ${at}: \`:::${name}\` opens inside another block; close that one with \`:::\` first.`);
	};

	try {
		citations(body, true);
		body.split('\n').forEach((raw, i) => {
			const at = i + 1;
			if (fenced) {
				const f: Fence = fenced;
				const c = fence(raw);
				const closes = !!c && c.c === f.c && c.n >= f.n && !c.info;
				if (!closes || f.into === 'text' || f.into === 'block') {
					if (f.into === 'text') text.push(raw);
					else if (f.into === 'block') blockLine(raw);
					else f.body.push(raw);
				}
				if (!closes) return;
				fenced = null;
				if (f.into === 'code' && open) open.code = f.body.join('\n');
				if (f.into === 'figure') push(f.at, { kind: 'figure', src: f.body.join('\n') });
				return;
			}
			const f = fence(raw);
			if (f) {
				const o = open as Open | null;
				const into: Fence['into'] = o ? (o.kind === 'predict' && o.section === 'code' ? 'code' : 'block') : f.info === 'figure' ? 'figure' : 'text';
				if (into === 'text') text.push(raw);
				else if (into === 'block') blockLine(raw);
				else if (into === 'figure') flush();
				else if (o && !o.head) o.head = f.info;
				fenced = { c: f.c, n: f.n, at, into, body: [] };
				return;
			}
			const t = raw.trim();
			if (t.startsWith(':::')) {
				const m = /^(\S*)\s*([\s\S]*)$/.exec(t.slice(3)) ?? ['', '', ''];
				marker(at, m[1], m[2]);
			} else if (open) blockLine(raw);
			else if (raw.startsWith('## ')) {
				flush();
				const h = heading(at, raw.slice(3));
				if (part) notes.parts.push(part);
				part = { title: h.title, goals: h.goals, blocks: [] };
			} else text.push(raw);
		});
		const f = fenced as Fence | null;
		if (f) throw new NotesError(`Line ${f.at}: a code block is never closed with ${f.c.repeat(f.n)}.`);
		const o = open as Open | null;
		if (o) throw new NotesError(`Line ${o.at}: the \`:::${o.kind}\` block is never closed with \`:::\`.`);
		flush();
		if (part) notes.parts.push(part);
		if (!notes.parts.length) throw new NotesError('The notes have no parts: start each with `## Title {goals 1, 2}`.');
		return { ok: true, notes };
	} catch (e) {
		if (e instanceof NotesError) return { ok: false, error: e.message };
		throw e;
	}
}

const CITE = '](source:';

/** Every citation in some markdown, in order; with `strict` a malformed one throws, else it is skipped. */
export function citations(md: string, strict = false): Cite[] {
	const out: Cite[] = [];
	let rest = md;
	const fail = (m: string): null => {
		if (strict) throw new NotesError(m);
		return null;
	};
	for (let at = rest.indexOf(CITE); at >= 0; at = rest.indexOf(CITE)) {
		const open = rest.lastIndexOf('[', at);
		const label = open >= 0 ? rest.slice(open + 1, at).trim() : '';
		const after = rest.slice(at + CITE.length);
		rest = after;
		const m = /^([^?\s)"]*)(?:\?([^\s)]*))?\s*(?:"((?:[^"]|"(?!\s*\)))*)")?\s*\)/.exec(after);
		if (!m) {
			fail('A citation link `(source:…` is never closed with `)`.');
			continue;
		}
		const [whole, id, query, quote] = m;
		rest = after.slice(whole.length);
		if (!id) {
			fail('A citation `(source:…)` names no source id.');
			continue;
		}
		let page: number | null = null;
		if (query !== undefined) {
			if (!query.startsWith('page=')) {
				fail(`The citation \`source:${id}?${query}\` should be \`source:<id>\` or \`source:<id>?page=N\`.`);
				continue;
			}
			const n = query.slice(5);
			if (!/^\d+$/.test(n) || Number(n) < 1) {
				fail(`The citation \`source:${id}?${query}\` has a page that isn't a PDF page number from 1 up.`);
				continue;
			}
			page = Number(n);
		}
		out.push({ label, sourceId: id, page, quote: (quote ?? '').trim() });
	}
	return out;
}

/** Citations as links into the course's reader, at the cited page; the quote stays as the link's title. */
export function linkCitations(md: string, courseId: string): string {
	return md.replace(/\]\(source:([^?\s)"]+)/g, (_, id: string) => `](/c/${encodeURIComponent(courseId)}/sources/${encodeURIComponent(id)}`);
}

/** How many of a worked example's steps show: all of them, or in Interactive notes as many as revealed (one at first). */
export function shownSteps(form: Form, revealed: number | undefined, total: number): number {
	if (form !== 'interactive') return total;
	return Math.min(Math.max(revealed ?? 1, 1), total);
}

/** A part's anchor on the unit page: `notes-2-tangent-lines`. */
export function partAnchor(i: number, title: string): string {
	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	return `notes-${i + 1}${slug ? `-${slug}` : ''}`;
}

/** "Covers 3/3 goals": the goals the notes have a part for, of the unit's goals when they were written. */
export function coverage(check: NotesCheck): { covered: number; total: number; line: string } {
	const total = check.goals.length;
	const covered = check.covered.filter((g) => g >= 1 && g <= total).length;
	return { covered, total, line: `Covers ${covered}/${total} goal${total === 1 ? '' : 's'}` };
}
