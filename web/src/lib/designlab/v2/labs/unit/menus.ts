/*
 * The unit page's Study and Edit menus as they read on "Computing limits" today, with its three big steps, for the
 * real UnitMenu. Every row does nothing here: a mock never starts a quiz or a lesson.
 */
import BadgeCheck from '@lucide/svelte/icons/badge-check';
import Flag from '@lucide/svelte/icons/flag';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import Layers from '@lucide/svelte/icons/layers';
import LifeBuoy from '@lucide/svelte/icons/life-buoy';
import Lightbulb from '@lucide/svelte/icons/lightbulb';
import Pencil from '@lucide/svelte/icons/pencil';
import PencilLine from '@lucide/svelte/icons/pencil-line';
import Plus from '@lucide/svelte/icons/plus';
import Repeat from '@lucide/svelte/icons/repeat';
import Route from '@lucide/svelte/icons/route';
import ScanSearch from '@lucide/svelte/icons/scan-search';
import Trash2 from '@lucide/svelte/icons/trash-2';
import Waypoints from '@lucide/svelte/icons/waypoints';
import type { MenuItem } from '#lib/components/unit/UnitMenu.svelte';

const none = () => {};

export const STUDY: MenuItem[] = [
	{ key: 'path', label: 'Notes → Quiz → Fix → Level', about: 'Work through it one screen at a time.', icon: Route, run: none },
	{ key: 'check', label: 'Check what I still know', about: 'A few quick questions; the map colours in what you know.', icon: ScanSearch, run: none },
	{ key: 'prove', label: 'Prove it', about: 'Already know it? Pass a short quiz and it counts as mastered.', icon: BadgeCheck, run: none },
	{ key: 'checkpoint', label: 'Checkpoint quiz', about: 'Passing masters it and opens what it unlocks.', icon: Flag, run: none },
	{ key: 'practice', label: 'Practice quiz', about: 'Questions on it whenever you like.', icon: PencilLine, run: none },
	{ key: 'pretest', label: 'Pretest', about: 'Before the lesson: shows what to look out for. The score doesn’t count.', icon: Lightbulb, run: none },
	{ key: 'review-all', label: 'Review all its cards', about: 'Its cards, ready or not.', icon: Repeat, run: none, rule: true }
];

export const EDIT: MenuItem[] = [
	{ key: 'details', label: 'Edit details', about: 'Title, summary, objectives, module, time, weight.', icon: Pencil, run: none },
	{ key: 'links', label: 'Needs and unlocks', about: 'Its place on the map.', icon: Waypoints, run: none },
	{ key: 'card', label: 'Add a card', icon: Plus, run: none },
	{ key: 'struggling', label: 'I’m struggling with this', about: 'The plan teaches it earlier, and the tutor starts here.', icon: LifeBuoy, run: none, rule: true },
	{ key: 'delete', label: 'Delete this unit…', icon: Trash2, run: none, warn: true, rule: true }
];

/** the head's three big steps, as menu rows */
export const STEPS: MenuItem[] = [
	{ key: 'review', label: 'Review · ready', about: 'Its 5 cards ready to review.', icon: Layers, run: none },
	{ key: 'learn', label: 'Learn', about: 'A lesson in the dock, at your pace.', icon: GraduationCap, run: none }
];

/** Study and Edit in one list, after the head's steps */
export const ALL: MenuItem[] = [...STEPS, ...STUDY.map((s, i) => (i === 0 ? { ...s, rule: true } : s)), ...EDIT.map((s, i) => (i === 0 ? { ...s, rule: true } : s))];
