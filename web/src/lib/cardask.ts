// "Change this card": what a rewrite changed, field by field, so the new card can mark it.
import type { CardDraft } from './api/bindings.ts';

/** A part of a card a rewrite can change; `why` is the explanation, as the card shows it. */
export type CardPart = 'kind' | 'front' | 'back' | 'why' | 'hint';

const PARTS: [CardPart, keyof CardDraft][] = [
	['kind', 'kind'],
	['front', 'front'],
	['back', 'back'],
	['why', 'explanation'],
	['hint', 'hint']
];

/** The parts whose words differ, in card order; spacing and line breaks alone don't count. */
export function cardChanges(before: CardDraft, after: CardDraft): CardPart[] {
	const words = (s: string) => s.split(/\s+/).filter(Boolean).join(' ');
	return PARTS.filter(([, k]) => words(before[k]) !== words(after[k])).map(([p]) => p);
}

/** "omp changed the back and the why". */
export function changedSay(parts: CardPart[]): string {
	if (!parts.length) return 'nothing changed';
	const named = parts.map((p) => `the ${p}`);
	const list = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
	return `CRAM changed ${list}`;
}
