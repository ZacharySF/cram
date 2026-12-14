/**
 * Home's "What are we studying today?" field. `routeAsk` reads what was typed: a course named by its title or subject
 * opens that course, a unit named by its title is learnt with the tutor, and anything else becomes a quick cram on the
 * text as typed. `promptChips` builds the chips under the field from the learner's own courses: Continue what they
 * were on, review the course with the most due, a quiz on the weakest unit, and a week's plan before the nearest exam.
 */

export type AskCourse = { id: string; title: string; subject: string; units: { id: string; title: string }[] };
export type AskRoute = { kind: 'course'; courseId: string } | { kind: 'unit'; courseId: string; unitId: string } | { kind: 'quick'; topic: string };

/** Words that lead a request without naming anything ("teach me the …", "open …"). Sets, not records: the keys
 * looked up are the learner's words, and "constructor" must not find `Object.prototype`. */
const LEAD = new Set(['open', 'go', 'to', 'study', 'learn', 'teach', 'me', 'about', 'on', 'the', 'a', 'an', 'let', 'lets', 's', 'do', 'show', 'i', 'want', 'with', 'into', 'over', 'revise', 'help']);
/** Words that never name a course or unit by themselves. */
const QUIET = new Set([...LEAD, 'and', 'or', 'of', 'in', 'for', 'at', 'by', 'is', 'it', 'my', 'part', 'intro', 'introduction']);

/** Lowercase words without accents or punctuation; `+` and `#` stay so "C++" and "C#" are words. */
function words(s: string): string[] {
	return (
		s
			.normalize('NFKD')
			.replace(/\p{M}/gu, '')
			.toLowerCase()
			.match(/[\p{L}\p{N}+#]+/gu) ?? []
	);
}

/** Whether `needle` appears in `hay` as consecutive whole words. */
function within(hay: string[], needle: string[]): boolean {
	if (!needle.length || needle.length > hay.length) return false;
	outer: for (let i = 0; i + needle.length <= hay.length; i++) {
		for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
		return true;
	}
	return false;
}

/**
 * How well the typed words name `name`: 3 the same words, 2 the whole name is in the text, 1 the text is part of the
 * name and has a real word in it (part matches only count when they name one thing), 0 not at all.
 */
function score(text: string[], name: string): number {
	const n = words(name);
	if (!n.length) return 0;
	if (n.length === text.length && within(n, text)) return 3;
	if (within(text, n)) return 2;
	if (within(n, text) && text.some((w) => !QUIET.has(w) && w.length >= 3)) return 1;
	return 0;
}

type Hit = { score: number; courseId: string; unitId?: string; len: number };

function best(hits: Hit[]): Hit[] {
	const top = Math.max(0, ...hits.map((h) => h.score));
	return top ? hits.filter((h) => h.score === top) : [];
}

/** Where Enter/Ask in Home's field goes; `null` for empty text. */
export function routeAsk(text: string, courses: readonly AskCourse[]): AskRoute | null {
	const topic = text.trim().replace(/\s+/g, ' ');
	if (!topic) return null;
	const all = words(topic);
	let lead = 0;
	while (lead < all.length && LEAD.has(all[lead])) lead++;
	const t = all.slice(lead);
	if (!t.length) return { kind: 'quick', topic };

	const courseHits = best(
		courses.map((c) => ({ score: Math.max(score(t, c.title), score(t, c.subject)), courseId: c.id, len: words(c.title).length }))
	);
	const unitHits = best(courses.flatMap((c) => c.units.map((u) => ({ score: score(t, u.title), courseId: c.id, unitId: u.id, len: words(u.title).length }))));

	// a part match must name one thing: one unit, else units all in one course (that course opens)
	const course = courseHits.length === 1 || (courseHits[0]?.score ?? 0) > 1 ? courseHits[0] : undefined;
	let unit: Hit | undefined;
	if (unitHits.length) {
		const inCourse = course ? unitHits.filter((h) => h.courseId === course.courseId) : [];
		const pool = inCourse.length ? inCourse : unitHits;
		const longest = Math.max(...pool.map((h) => h.len));
		const named = pool.filter((h) => h.len === longest);
		if (named.length === 1 && (named[0].score > 1 || pool.length === 1)) unit = named[0];
		else if (!course && new Set(unitHits.map((h) => h.courseId)).size === 1) return { kind: 'course', courseId: unitHits[0].courseId };
	}

	if (unit && (!course || unit.score >= course.score)) return { kind: 'unit', courseId: unit.courseId, unitId: unit.unitId! };
	if (course) return { kind: 'course', courseId: course.courseId };
	return { kind: 'quick', topic };
}

export type ChipCourse = {
	id: string;
	title: string;
	quick: boolean;
	examAt: number | null;
	examLabel: string;
	units: { id: string; title: string }[];
	/** The course's unit states; `null` while its graph loads. */
	states: { unitId: string; recall: number | null; cardsDue: number }[] | null;
};

export type Chip =
	| { kind: 'continue'; courseId: string; label: string }
	| { kind: 'review'; courseId: string; label: string }
	| { kind: 'quiz'; courseId: string; unitId: string; label: string }
	| { kind: 'plan'; courseId: string; label: string };

/** The chips under Home's field, at most one of each, in this order; any without data stay away. */
export function promptChips({ courses, resume, now }: { courses: readonly ChipCourse[]; resume: { courseId: string; label: string } | null; now: number }): Chip[] {
	const chips: Chip[] = [];
	if (resume) chips.push({ kind: 'continue', courseId: resume.courseId, label: `Continue · ${resume.label}` });

	const due = courses
		.map((c) => ({ c, n: (c.states ?? []).reduce((s, x) => s + x.cardsDue, 0) }))
		.filter((x) => x.n > 0)
		.sort((a, b) => b.n - a.n)[0];
	if (due) chips.push({ kind: 'review', courseId: due.c.id, label: `Review ${due.c.title} · ${due.n} due` });

	let weak: { c: ChipCourse; unitId: string; title: string; recall: number } | null = null;
	for (const c of courses)
		for (const s of c.states ?? []) {
			const title = c.units.find((u) => u.id === s.unitId)?.title;
			if (s.recall !== null && title && (!weak || s.recall < weak.recall)) weak = { c, unitId: s.unitId, title, recall: s.recall };
		}
	if (weak) chips.push({ kind: 'quiz', courseId: weak.c.id, unitId: weak.unitId, label: `Quiz me on ${weak.title}` });

	const exam = courses
		.filter((c): c is ChipCourse & { examAt: number } => !c.quick && c.examAt !== null && c.examAt > now)
		.sort((a, b) => a.examAt - b.examAt)[0];
	if (exam) chips.push({ kind: 'plan', courseId: exam.id, label: `Plan my week before ${exam.examLabel ? `${exam.title} ${exam.examLabel}` : `the ${exam.title} exam`}` });
	return chips;
}
