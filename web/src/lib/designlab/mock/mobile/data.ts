/* The phone mocks' content: MATH 251 from ../data.ts, cut to what a phone shows. */

import type { Chat } from '#lib/api/bindings.ts';
import { ink } from '#lib/dx/theme.svelte.ts';
import { CHATS, COURSE, UNITS, type UnitStatus } from '../data.ts';

/** What today asks for, in order; minutes add up to COURSE.todayMin. */
export const DUE_TODAY = [
	{ id: 'review', what: `Review ${COURSE.due} cards`, about: 'Across 6 units', minutes: 25 },
	{ id: 'learn', what: 'Learn Chain rule', about: 'With the tutor', minutes: 15 },
	{ id: 'quiz', what: 'Quick quiz', about: 'Partial derivatives', minutes: 5 }
] as const;

/** A unit status as a dot tone and a plain word (PkUnitMap's). */
export const STATUS: Record<UnitStatus, { word: string; tone: string }> = {
	mastered: { word: 'Mastered', tone: 'var(--dx-accent)' },
	learning: { word: 'Learning', tone: 'var(--dx-a3)' },
	due: { word: 'Due', tone: 'var(--dx-a2)' },
	new: { word: 'Ready', tone: 'var(--dx-ink-2)' },
	locked: { word: 'Locked', tone: 'var(--dx-ink-3)' }
};

/** UNITS grouped by module, modules in course order. */
export const MODULES = [...new Set(UNITS.map((u) => u.module))].map((module) => {
	const units = UNITS.filter((u) => u.module === module).sort((a, b) => a.col - b.col || a.row - b.row);
	return { module, units, mastered: units.filter((u) => u.status === 'mastered').length };
});

/** The dock's chat tree as real Chat rows (TodayShell's). */
export const DOCK_CHATS: Chat[] = CHATS.map((c, i) => ({
	id: c.id,
	courseId: COURSE.id,
	title: c.title,
	role: c.unit ? 'tutor' : 'guide',
	unitIds: [],
	parentId: null,
	excerpt: '',
	branchMessageId: null,
	thinking: 'normal',
	status: 'idle',
	error: '',
	createdAt: CHATS.length - i,
	updatedAt: CHATS.length - i
}));

/** The tutor chat on the phone: CHAT carried one turn further, with the replies a tap could send. */
export const TUTOR = [
	{ who: 'you', text: 'Why does the chain rule for f(x(t), y(t)) have two terms?' },
	{
		who: 'tutor',
		text: 'Because f changes through both x and y. Each path adds its own rate: ∂f/∂x · dx/dt plus ∂f/∂y · dy/dt.',
		replies: ['Show an example', 'Check me', 'Got it']
	},
	{ who: 'you', text: 'Check me' },
	{
		who: 'tutor',
		text: 'f = x²y with x = t and y = 3t. Which is df/dt?',
		replies: ['9t²', '6t', '3t²', 'Not sure']
	}
] as const;

/** The 1–10 confidence value on the phone slider. */
export const SURE = 8;

/** A 1–10 value's place along the slider, 0–1. */
export const at10 = (v: number) => (v - 1) / 9;

/** The theme's sweep (ink.sweep) as a left-to-right CSS gradient. */
export const sweepGradient = () => `linear-gradient(to right in oklab, ${ink.sweep.join(', ')})`;

/** The sweep's colour at `t` (0–1), mixed in oklab along the same path as the gradient. */
export function sweepAt(t: number): string {
	const [a, b, c] = ink.sweep;
	const u = Math.min(1, Math.max(0, t));
	const mix = (x: string, y: string, s: number) => `color-mix(in oklab, ${x} ${Math.round((1 - s) * 1000) / 10}%, ${y})`;
	return u <= 0.5 ? mix(a, b, u * 2) : mix(b, c, (u - 0.5) * 2);
}
