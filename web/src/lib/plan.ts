/**
 * The Plan & progress page's arithmetic: today, the next day with something on it, and the rest; what is left to do
 * today; and the one status line. Counts only, never hours or minutes: the plan has no time budget and spreads what is
 * left over the days left by itself (cram-core::plan).
 */
import type { Plan, PlanDay } from './api/bindings.ts';
import { daysUntil, shortDate } from './format.ts';

/** Steps still open on a day (rest days hold none). */
export const left = (d: PlanDay | undefined): number => d?.items.filter((i) => !i.done && i.kind !== 'rest').length ?? 0;

/** Today, the next later day with something on it (or the exam), and every day after that. */
export function sections(days: PlanDay[]): { today: PlanDay | undefined; next: PlanDay | undefined; later: PlanDay[] } {
	const [today, ...rest] = days;
	const i = rest.findIndex((d) => d.items.length > 0 || d.isExamDay);
	return { today, next: i < 0 ? undefined : rest[i], later: i < 0 ? [] : rest.slice(i + 1) };
}

const things = (n: number) => (n === 0 ? 'nothing left today' : n === 1 ? '1 thing today' : `${n} things today`);
const units = (n: number) => (n === 1 ? '1 unit' : `${n} units`);

/** The plan's one status line; `null` in the time-aware modes, which have their own view. */
export function status(p: Plan, examPassed: boolean): { tone: 'ok' | 'ahead' | 'behind' | 'done'; text: string } | null {
	if (!p.pace) return null;
	const today = things(left(p.days[0]));
	switch (p.pace.kind) {
		case 'onTrack':
			return { tone: 'ok', text: `On track · ${today}` };
		case 'ahead':
			return { tone: 'ahead', text: `Ahead by ${units(p.pace.units)}, the rest moved up · ${today}` };
		case 'behind':
			return { tone: 'behind', text: `Behind by ${units(p.pace.units)}, already moved into the days left · ${today}` };
		case 'done':
			return { tone: 'done', text: examPassed ? 'The exam is over · reviews keep it fresh' : `Everything is learned · ${today}` };
	}
}

/** "Final exam on Feb 1, in 47 days", "No exam date". */
export function examLine(at: number | null, label: string, now = Date.now()): string {
	if (at === null) return 'No exam date';
	const d = daysUntil(at, now);
	if (d < 0) return `${label} was ${shortDate(at)}`;
	return `${label} on ${shortDate(at)}, ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}`;
}
