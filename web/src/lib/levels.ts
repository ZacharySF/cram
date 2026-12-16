/**
 * Levels on screen (docs/levels.md): the five step names, what a unit's next step still waits on, and which units a
 * quiz touched. The rule itself is the server's (`cram_core::levels`); this only reads `UnitLevel`.
 */
import type { Quiz, UnitLevel } from './api/bindings.ts';

/** The five steps, as the server names them. */
export const STEPS = ['Know it', 'Do it', 'Twist it', 'Combine it', 'Exam it'] as const;

/** How many first tries the rule looks at, and how many of them must be right. */
const WINDOW = 4;
const NEED = 3;

/** The fewest more right first tries until `NEED` of the last `WINDOW` are right. */
export function rightsToGo(window: boolean[]): number {
	for (let k = 0; k < NEED; k++) {
		const last = [...window, ...Array<boolean>(k).fill(true)].slice(-WINDOW);
		if (last.filter(Boolean).length >= NEED) return k;
	}
	return NEED;
}

/** What the next step waits on. */
export type Need = {
	/** Past the last step: nothing to climb. */
	top: boolean;
	/** The rule is met (a held unit waits for Move up). */
	ready: boolean;
	/** More right first tries needed. */
	rights: number;
	/** Still needs one right from memory (a later day than the last lesson, or a review). */
	memory: boolean;
	/** Misses still waiting for a right twin; of their twins, ready now, being made, and coming a day later. */
	fix: number;
	fixable: number;
	making: number;
	later: number;
};

export function needs(l: UnitLevel): Need {
	return {
		top: l.level >= STEPS.length,
		ready: l.ready,
		rights: rightsToGo(l.window),
		memory: !l.fromMemory,
		fix: l.toFix,
		fixable: l.fixable,
		making: l.making,
		later: l.later
	};
}

/** The units a quiz's questions are on, each once, in question order. */
export function touched(quiz: Quiz): string[] {
	return [...new Set(quiz.questions.map((q) => q.unitId))];
}
