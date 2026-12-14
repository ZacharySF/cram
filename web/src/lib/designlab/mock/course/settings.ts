/* MATH 251's settings as the q32 mocks word them: the values, the hints, who can see it. */

import Lock from '@lucide/svelte/icons/lock';
import Users from '@lucide/svelte/icons/users';
import Globe from '@lucide/svelte/icons/globe';
import type { PaletteId } from '#lib/api/bindings.ts';
import { PALETTES } from '#lib/dx/palettes.ts';
import { MY_COURSES, type Visibility } from '../people/people.ts';
import { COURSE } from '../data.ts';

export const WHO: { value: Visibility; label: string; icon: typeof Lock }[] = [
	{ value: 'private', label: 'Only me', icon: Lock },
	{ value: 'friends', label: 'Friends', icon: Users },
	{ value: 'public', label: 'Everyone', icon: Globe }
];
export const WHO_SAYS: Record<Visibility, string> = {
	private: 'Only you see it. It never shows on your profile.',
	friends: 'Your friends see it on your profile and can add their own copy.',
	public: 'Anyone who opens your profile sees it and can add a copy.'
};
export const VISIBLE: Visibility = MY_COURSES.find((c) => c.code === COURSE.code)!.visibility;
export const WHO_WORD = WHO.find((w) => w.value === VISIBLE)!.label;

export const PALETTE: PaletteId = 'dusk';
export const PALETTE_OPTIONS = (Object.entries(PALETTES) as [PaletteId, { name: string }][]).map(([value, p]) => ({ value, label: p.name }));
export const PALETTE_NAME = PALETTES[PALETTE].name;

export const S = {
	exam: 'Exam 2 · Sun, Dec 20, 9:00',
	examShort: 'Sun, Dec 20',
	daily: '45 min',
	dailyDays: 'Mon–Thu 45 · Fri 30 · Sun 60',
	session: '25 min',
	newCards: 20,
	recall: '90%'
};
