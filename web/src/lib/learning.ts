/*
 * How you learn, the pure parts: the rules list (trimmed, never blank, at most the catalog's limit), the strictness
 * steps the style chip shows, the style a chat teaches in, the deck's index and the one line You shows folded. The
 * recipes, styles and comfort settings live in crates/cram-core/src/learning.rs (GET /api/learning/catalog); nothing
 * here hard-codes them.
 */
import type { ChatStyle, Comfort, LearningCatalog, LearningProfile, Tweaks } from './api/bindings.ts';

/** What a recipe card's back lets the learner flip, in its order. */
export const TWEAKS: readonly { key: keyof Tweaks; label: string }[] = [
	{ key: 'notes', label: 'Notes first' },
	{ key: 'cards', label: 'Flashcards' },
	{ key: 'chat', label: 'Tutor chat' }
];

/** Each comfort tile's mark, in pixel type. */
export const COMFORT_MARK: Record<Comfort, string> = {
	readAloud: '((·))',
	biggerText: 'A+',
	shortBursts: '10m',
	calm: '~',
	simplerEnglish: 'abc',
	typedAnswers: '_|',
	noTimers: '∞',
	focus: '[ ]'
};

/** How strict a tutor chat is, as the chip's three steps over 0–100. */
export const STRICT = [
	{ label: 'Gentle', value: 25 },
	{ label: 'Firm', value: 55 },
	{ label: 'Strict', value: 85 }
] as const;

export type StrictStep = (typeof STRICT)[number];

export function strictLevel(v: number): StrictStep {
	return v < 40 ? STRICT[0] : v < 70 ? STRICT[1] : STRICT[2];
}

export type RuleLimits = { max: number; chars: number };
export type RuleEdit = { ok: true; rules: string[] } | { ok: false; error: string };

function tooLong(text: string, l: RuleLimits): string | null {
	return [...text].length > l.chars ? `A rule is at most ${l.chars} characters.` : null;
}

/** `rules` with `text` added at the end. */
export function addRule(rules: readonly string[], text: string, l: RuleLimits): RuleEdit {
	const t = text.trim();
	if (!t) return { ok: false, error: 'Write the rule first.' };
	if (rules.length >= l.max) return { ok: false, error: `Keep it to ${l.max} rules.` };
	const long = tooLong(t, l);
	return long ? { ok: false, error: long } : { ok: true, rules: [...rules, t] };
}

/** `rules` with rule `i` rewritten in place; rewritten blank, it goes. */
export function editRule(rules: readonly string[], i: number, text: string, l: RuleLimits): RuleEdit {
	const t = text.trim();
	if (!t) return { ok: true, rules: removeRule(rules, i) };
	const long = tooLong(t, l);
	return long ? { ok: false, error: long } : { ok: true, rules: rules.map((r, j) => (j === i ? t : r)) };
}

export function removeRule(rules: readonly string[], i: number): string[] {
	return rules.filter((_, j) => j !== i);
}

/** `list` with `x` added, or taken away when it is there. */
export function toggle<T>(list: readonly T[], x: T): T[] {
	return list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
}

/** The style a tutor chat teaches in: its own, else its recipe's, else Teach. */
export function chatStyle(own: ChatStyle | null | undefined, profile: LearningProfile | null, catalog: LearningCatalog): ChatStyle {
	return own ?? catalog.recipes.find((r) => r.id === profile?.recipe)?.style ?? 'teach';
}

/** "Deep notes · 2 rules · Bigger text, Calm mode": what the folded How you learn says. */
export function summary(profile: LearningProfile | null, catalog: LearningCatalog): string {
	if (!profile) return 'No recipe yet';
	const parts = [catalog.recipes.find((r) => r.id === profile.recipe)?.name ?? profile.recipe];
	const n = profile.rules.length;
	if (n) parts.push(`${n} rule${n === 1 ? '' : 's'}`);
	const comfort = profile.comfort.map((c) => catalog.comfort.find((x) => x.id === c)?.name ?? c);
	if (comfort.length) parts.push(comfort.join(', '));
	return parts.join(' · ');
}

/** The deck's card after moving `d` from `at` among `n`, stopping at both ends. */
export function deckMove(at: number, d: number, n: number): number {
	return Math.max(0, Math.min(n - 1, at + d));
}
