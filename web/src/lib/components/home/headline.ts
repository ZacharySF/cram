/**
 * What a course pane on Home leads with: the exam while it is still ahead; once it has passed (or with no exam
 * date), the next thing the plan has coming up; with nothing coming up, the last quiz and its score. A date that has
 * gone by is never the headline. `value` is `null` while what it needs is still loading.
 */
import type { Course, Plan, PlanItemKind, Quiz } from '../../api/bindings.ts';
import { dayKey, dayStart, daysUntil, pct, shortDate, time } from '../../format.ts';

export type HeadlineCourse = Pick<Course, 'examAt' | 'examLabel' | 'quick' | 'createdAt'>;

export type Headline = {
	kind: 'quick' | 'exam' | 'next' | 'last' | 'none';
	label: string;
	value: string | null;
	/** The plan item or quiz in full, for a tooltip. */
	title?: string;
};

/** A plan item in one or two words; rest and breaks are never "up next". */
const KIND_WORD: Partial<Record<PlanItemKind, string>> = {
	learn: 'Learn',
	review: 'Review',
	checkpoint: 'Checkpoint',
	mock: 'Mock exam',
	consolidate: 'Review',
	prime: 'Find what you know',
	proveIt: 'Prove it',
	onceOver: 'Once-over',
	recap: 'Recap',
	lastLook: 'Last look',
	warmup: 'Warm-up',
	miniMock: 'Mini mock'
};

function dayWords(day: string, now: number): string {
	const at = dayStart(day);
	const d = daysUntil(at, now);
	return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : shortDate(at);
}

/**
 * The pane's "Today": how many study steps today's plan still has ("2 things"), never a time; rest and breaks don't
 * count. `null` while the plan loads.
 */
export function todayLeft(plan: Plan | undefined, now: number): string | null {
	if (!plan) return null;
	const today = plan.days.find((d) => d.day === dayKey(now));
	const left = today ? today.items.filter((i) => !i.done && KIND_WORD[i.kind]).length : 0;
	return left === 0 ? 'Done for today' : `${left} ${left === 1 ? 'thing' : 'things'}`;
}

/** `calm` (Calm mode): the exam's date without the count of days. */
export function headline({
	course,
	plan,
	quizzes,
	now,
	calm = false
}: {
	course: HeadlineCourse;
	plan: Plan | undefined;
	quizzes: readonly Quiz[] | undefined;
	now: number;
	calm?: boolean;
}): Headline {
	if (course.quick) return { kind: 'quick', label: 'Quick cram', value: `Started ${shortDate(course.createdAt)}` };
	if (course.examAt !== null && course.examAt > now) {
		const days = daysUntil(course.examAt, now);
		const value = days === 0 ? `Today at ${time(course.examAt)}` : days === 1 ? `Tomorrow at ${time(course.examAt)}` : calm ? shortDate(course.examAt) : `${shortDate(course.examAt)} · ${days} days`;
		return { kind: 'exam', label: course.examLabel || 'Exam', value };
	}

	if (!plan) return { kind: 'next', label: 'Up next', value: null };
	const today = dayKey(now);
	for (const d of plan.days) {
		if (d.day < today) continue;
		const it = d.items.find((i) => !i.done && KIND_WORD[i.kind]);
		if (it) return { kind: 'next', label: 'Up next', value: `${KIND_WORD[it.kind]} · ${dayWords(d.day, now)}`, title: it.title };
	}

	if (!quizzes) return { kind: 'last', label: 'Last quiz', value: null };
	type Finished = Quiz & { score: number; finishedAt: number };
	const finished = quizzes.filter((q): q is Finished => q.status === 'done' && q.score !== null && q.finishedAt !== null);
	const last = finished.reduce<Finished | null>((a, q) => (!a || q.finishedAt > a.finishedAt ? q : a), null);
	if (last) return { kind: 'last', label: 'Last quiz', value: `${pct(last.score)} · ${shortDate(last.finishedAt)}`, title: last.title };

	return course.examAt === null ? { kind: 'none', label: 'Exam', value: 'No exam date' } : { kind: 'none', label: 'Up next', value: 'Nothing planned' };
}
