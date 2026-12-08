/**
 * "Find what you know" (docs/priming.md) in the learner's words: the three levels, what a unit's prior means, the
 * live plan line, and the map's colouring during a session (from its beliefs) and after it (from the units' priors).
 */
import type { Familiarity, PrimingSession, Unit } from './api/bindings.ts';
import { dayStart, minutes, shortDate } from './format.ts';

export const LEVELS: readonly { value: Familiarity; label: string }[] = [
	{ value: 'known', label: 'Know it' },
	{ value: 'partial', label: 'Some of it' },
	{ value: 'new', label: 'New' }
];

/** What a level is called on the map and in counts. */
export const LEVEL_WORD: Record<Familiarity, string> = { known: 'Known', partial: 'Some of it', new: 'New' };

/** One unit on the map while priming: its level so far, whether it was inferred, whether it's being asked now. */
export type PrimeCell = { level: Familiarity | null; inferred: boolean; asking: boolean };

/** What the map shows in priming mode: the units in scope coloured by level; a click changes one. */
export type PrimeView = {
	cells: Map<string, PrimeCell>;
	/** Called with the unit and the level the learner picked on the map. */
	onrate: (unitId: string, level: Familiarity) => void;
};

/** A session the learner is still in: being prepared, answering, or stuck on an error they can retry. */
export function isOpen(s: PrimingSession | null | undefined): s is PrimingSession {
	return !!s && (s.status === 'preparing' || s.status === 'ready' || s.status === 'failed');
}

/** The session's beliefs as map cells; the unit being asked about is marked. */
export function sessionCells(s: PrimingSession): Map<string, PrimeCell> {
	const asking = s.current?.unitId ?? null;
	return new Map(
		s.beliefs.filter((b) => s.unitIds.includes(b.unitId)).map((b): [string, PrimeCell] => [b.unitId, { level: b.level, inferred: b.source === 'inferred', asking: b.unitId === asking }])
	);
}

/** After a session: the units' saved priors as map cells. Mastered and tested-out units are known for good. */
export function priorCells(units: readonly Unit[], scope: readonly string[]): Map<string, PrimeCell> {
	const inScope = new Set(scope);
	return new Map(
		units
			.filter((u) => inScope.has(u.id))
			.map((u): [string, PrimeCell] => {
				const proven = u.testedOut || u.masteredAt !== null;
				return [u.id, { level: proven ? 'known' : (u.prior?.level ?? 'new'), inferred: !proven && u.prior?.source === 'inferred', asking: false }];
			})
	);
}

/** "Plan: 14 h → 8 h 40 min so far", or the settled version once the session is over. */
export function planLine(before: number, now: number, settled = false): string {
	if (before === now) return `Plan: ${minutes(before)}${settled ? ', unchanged' : ', nothing taken off yet'}`;
	return `Plan: ${minutes(before)} → ${minutes(now)}${settled ? '' : ' so far'}`;
}

/** "Ready by Dec 15 instead of Dec 18", when the exam gives the plan an end. */
export function readyLine(before: string | null, after: string | null): string | null {
	if (!after) return null;
	const day = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? shortDate(dayStart(d)) : d);
	if (!before || before === after) return `Ready by ${day(after)}.`;
	return `Ready by ${day(after)} instead of ${day(before)}.`;
}

/** What a unit's prior means, in one sentence, plus the objectives a refresher teaches. */
export function priorWords(u: Unit): { text: string; objectives: string[] } | null {
	const p = u.prior;
	if (!p) return null;
	switch (p.level) {
		case 'known':
			if (u.testedOut || p.source === 'proven') return { text: 'You proved you know this. No lesson needed.', objectives: [] };
			if (p.source === 'inferred') return { text: 'You likely know this: you knew what builds on it. A short Prove it check confirms it.', objectives: [] };
			return { text: 'You knew this. No lesson; a short Prove it check confirms it.', objectives: [] };
		case 'partial':
			return p.missedObjectives.length
				? { text: 'You knew most of this; the refresher covers:', objectives: p.missedObjectives }
				: { text: 'You knew some of this, so the refresher is shorter than the full lesson.', objectives: [] };
		case 'new':
			if (p.source === 'unreached') return { text: 'Not reached when you checked, so it’s planned as new.', objectives: [] };
			if (p.source === 'inferred') return { text: 'New to you: it builds on something you haven’t learned yet.', objectives: [] };
			return { text: 'New to you. The full lesson is planned.', objectives: [] };
	}
}
