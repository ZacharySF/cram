/**
 * The share sheet's "Works without AI": how far the course's ready-made Find what you know questions cover what is
 * being shared (docs/sharing.md).
 */
import type { ProbeBank } from './api/bindings.ts';

export type ProbesState =
	| { kind: 'off' }
	| { kind: 'none' | 'some' | 'all' | 'writing'; covered: number; total: number };

/**
 * `include`: the switch; `bank`: the course's questions (`null` while loading); `inScope`: the units being shared.
 * Off when switched off, still loading, or nothing is picked.
 */
export function probesState(include: boolean, bank: ProbeBank | null, inScope: string[]): ProbesState {
	if (!include || !bank || !inScope.length) return { kind: 'off' };
	const have = new Set(bank.unitIds);
	const covered = inScope.filter((id) => have.has(id)).length;
	const total = inScope.length;
	const kind = bank.writing ? 'writing' : covered === 0 ? 'none' : covered < total ? 'some' : 'all';
	return { kind, covered, total };
}
