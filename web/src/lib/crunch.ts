/**
 * Time-aware planning on the client (docs/crunch.md): "how long do you have right now" (the choices, until bed, the
 * default from today's plan), the bedtime and wake defaults, and small reads of a cram session. The plan itself is
 * computed by cram-core; nothing here re-plans.
 */
import type { Course, CramBlock, CramSession, Plan } from './api/bindings.ts';
import { HOUR, MIN, startOfToday } from './format.ts';

export const BEDTIME = '23:30';
export const WAKE = '07:30';

/** Minutes after midnight of `HH:MM`. */
export function clock(hm: string | undefined, fallback: string): number {
	const [h, m] = (hm || fallback).split(':').map(Number);
	return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** "11:30 PM" (local style) for an `HH:MM` setting. */
export function hmWords(hm: string): string {
	const at = startOfToday() + clock(hm, '00:00') * MIN;
	return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at);
}

/**
 * Minutes from now until bed (or until 15 minutes before the exam, whichever is first); 0 when it is already past
 * bedtime and before waking.
 */
export function untilBed(course: Course, now = Date.now()): number {
	const bed = clock(course.settings.bedtime, BEDTIME);
	const wake = clock(course.settings.wake, WAKE);
	const day = startOfToday(now);
	const mins = (now - day) / MIN;
	let end: number;
	if (bed > wake) {
		// bed before midnight: awake between wake and bed
		if (mins < wake || mins >= bed) return 0;
		end = day + bed * MIN;
	} else {
		// bed after midnight (e.g. 01:00): awake from wake today until bed tomorrow, or until bed tonight if past midnight
		if (mins >= bed && mins < wake) return 0;
		end = mins < bed ? day + bed * MIN : day + 24 * HOUR + bed * MIN;
	}
	if (course.examAt !== null) end = Math.min(end, course.examAt - 15 * MIN);
	return Math.max(0, Math.floor((end - now) / MIN));
}

export type HowLong = { value: string; label: string; minutes: number };

/** The choices Begin offers; "Until bed" only while there is a bedtime ahead. */
export function howLongChoices(course: Course, now = Date.now()): HowLong[] {
	const out: HowLong[] = [
		{ value: '15', label: '15 min', minutes: 15 },
		{ value: '30', label: '30 min', minutes: 30 },
		{ value: '60', label: '1 h', minutes: 60 },
		{ value: '120', label: '2 h', minutes: 120 }
	];
	const bed = untilBed(course, now);
	if (bed >= 20) out.push({ value: 'bed', label: 'Until bed', minutes: bed });
	return out;
}

/** What today's plan still holds, in minutes. */
export function plannedToday(plan: Plan | undefined): number {
	return plan?.days[0]?.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0) ?? 0;
}

/** The choice closest to today's plan: "Until bed" when the plan fills the evening. */
export function defaultChoice(choices: HowLong[], planned: number): string {
	const bed = choices.find((c) => c.value === 'bed');
	if (bed && planned >= bed.minutes - 10) return 'bed';
	if (planned <= 0) return '30';
	let best = choices[0];
	for (const c of choices) if (c.value !== 'bed' && Math.abs(c.minutes - planned) < Math.abs(best.minutes - planned)) best = c;
	return best.value;
}

/** Still running: not finished and something left to do. */
export const isOpenCram = (s: CramSession | null | undefined): s is CramSession =>
	!!s && s.finishedAt === null && s.blocks.some((b) => b.status === 'pending' || b.status === 'active');

export const activeIndex = (s: CramSession) => s.blocks.findIndex((b) => b.status === 'active');
export const nextIndex = (s: CramSession) => s.blocks.findIndex((b) => b.status === 'pending');

/** Blocks that teach a unit with the tutor. */
export const teaches = (b: CramBlock) => (b.kind === 'learn' || b.kind === 'onceOver') && b.unitId !== null;
