/**
 * The Exam prep page's plan arithmetic: the road's stops (every plan day, after a stop for what was missed or done
 * early) and how they wind, each day's steps by kind, what is left to do today, and the one status line. Counts only,
 * never hours or minutes: the plan has no time budget and spreads what is left over the days left by itself
 * (cram-core::plan).
 */
import type { Plan, PlanDay, PlanItemKind } from './api/bindings.ts';
import { daysUntil, shortDate } from './format.ts';

/** Steps still open on a day (rest days hold none). */
export const left = (d: PlanDay | undefined): number => d?.items.filter((i) => !i.done && i.kind !== 'rest').length ?? 0;

export type Count = { kind: PlanItemKind; n: number; done: number };

/** A day's steps by kind, in the order they first come, and how many of each are done; rest is no step. */
export function counts(d: PlanDay): Count[] {
	const out: Count[] = [];
	for (const it of d.items) {
		if (it.kind === 'rest') continue;
		let c = out.find((x) => x.kind === it.kind);
		if (!c) out.push((c = { kind: it.kind, n: 0, done: 0 }));
		c.n++;
		if (it.done) c.done++;
	}
	return out;
}

/**
 * A stop on the road: a plan day (`index` 0 is today), or what the plan just absorbed, standing before today: units
 * missed (already rolled into the days left) or done early (the rest moved up).
 */
export type Stop = { kind: 'day'; day: PlanDay; index: number } | { kind: 'pace'; pace: 'behind' | 'ahead'; units: number };

export function stops(p: Plan): Stop[] {
	const days: Stop[] = p.days.map((day, index) => ({ kind: 'day', day, index }));
	const pace = p.pace;
	if (!days.length || !pace || (pace.kind !== 'behind' && pace.kind !== 'ahead')) return days;
	return [{ kind: 'pace', pace: pace.kind, units: pace.units }, ...days];
}

/** Where each of `n` stops sits on a road of rows `per` stops wide, every other row running back the other way. */
export function snake(n: number, per: number): { row: number; col: number }[] {
	return Array.from({ length: n }, (_, i) => {
		const row = Math.floor(i / per);
		const c = i % per;
		return { row, col: row % 2 ? per - 1 - c : c };
	});
}

const things = (n: number) => (n === 0 ? 'nothing left today' : n === 1 ? '1 thing today' : `${n} things today`);
const units = (n: number) => (n === 1 ? '1 unit' : `${n} units`);

/** The plan's one status line; `null` in the time-aware modes, which have their own view. */
export function status(p: Plan, examPassed: boolean, calm = false): { tone: 'ok' | 'ahead' | 'behind' | 'done'; text: string } | null {
	if (!p.pace) return null;
	const today = things(left(p.days[0]));
	switch (p.pace.kind) {
		case 'onTrack':
			return { tone: 'ok', text: `On track · ${today}` };
		case 'ahead':
			return { tone: 'ahead', text: `Ahead by ${units(p.pace.units)}, the rest moved up · ${today}` };
		case 'behind':
			// Calm mode: the same fact, neither scolding nor in the warning colour
			return calm
				? { tone: 'ok', text: `${units(p.pace.units)} carried into the days left · ${today}` }
				: { tone: 'behind', text: `Behind by ${units(p.pace.units)}, already moved into the days left · ${today}` };
		case 'done':
			return { tone: 'done', text: examPassed ? 'The exam is over · reviews keep it fresh' : `Everything is learned · ${today}` };
	}
}

/** "Final exam on Feb 1, in 47 days", "No exam date"; in Calm mode no countdown: "Final exam on Feb 1". */
export function examLine(at: number | null, label: string, now = Date.now(), calm = false): string {
	if (at === null) return 'No exam date';
	const d = daysUntil(at, now);
	if (d < 0) return `${label} was ${shortDate(at)}`;
	if (d === 0) return `${label} on ${shortDate(at)}, today`;
	return calm ? `${label} on ${shortDate(at)}` : `${label} on ${shortDate(at)}, ${d === 1 ? 'tomorrow' : `in ${d} days`}`;
}
