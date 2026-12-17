/**
 * The bell's inbox, built from what CRAM already knows: cards ready to review per course, newer revisions of courses
 * that came from a share link, courses friends shared, incoming friend requests, and exams in the next three days.
 * Each item has an id that says when it is new again: a course's cards to review once a day, an update once per
 * revision, an exam when its date moves, a share or a request once. What has been read is a map of item id to when,
 * kept in localStorage by the bell; marks older than `READ_KEEP_MS` are dropped so it never grows. Study words, never
 * "due" and no card counts (PRODUCT.md): this is studying, not homework; about how long it takes is what helps.
 */
import type { FriendRequest, InboxItem } from '../../api/bindings.ts';
import { DAY, ago, dateTime, dayKey, daysUntil, minutes, weekday } from '../../format.ts';

/** About how long a card takes to review; cram-core's review queue counts 15 s for one (session.rs). */
const REVIEW_SECONDS = 15;
/** How far ahead an exam shows. */
const EXAM_DAYS = 3;
/** How long a read mark is kept: longer than any item stays the same. */
export const READ_KEEP_MS = 60 * DAY;

export type BellCourse = {
	id: string;
	title: string;
	examAt: number | null;
	examLabel: string;
	/** Cards ready to review. */
	due: number;
	/** The newer revision its share link has (and who shared it), when there is one. */
	update: { latest: number; from: string } | null;
};

type Base = { id: string; title: string; detail: string };
export type BellItem =
	| (Base & { kind: 'due'; courseId: string })
	| (Base & { kind: 'update'; courseId: string })
	| (Base & { kind: 'share'; courseId?: undefined; share: InboxItem })
	| (Base & { kind: 'friend'; courseId?: undefined; request: FriendRequest })
	| (Base & { kind: 'exam'; courseId: string });

export type ReadMarks = Record<string, number>;

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** The inbox in its order: to review (most first), updates, shares (newest first), friend requests, exams (soonest first). */
/** `calm` (Calm mode): exam reminders name the day instead of counting down to it. */
export function buildInbox({
	courses,
	shares,
	requests,
	now,
	calm = false
}: {
	courses: readonly BellCourse[];
	shares: readonly InboxItem[];
	requests: readonly FriendRequest[];
	now: number;
	calm?: boolean;
}): BellItem[] {
	const today = dayKey(now);
	const due: BellItem[] = courses
		.filter((c) => c.due > 0)
		.sort((a, b) => b.due - a.due)
		.map((c) => ({
			id: `due:${c.id}:${today}`,
			kind: 'due',
			courseId: c.id,
			title: `Review ready in ${c.title}`,
			detail: `About ${minutes(Math.ceil((c.due * REVIEW_SECONDS) / 60))}`
		}));
	const updates: BellItem[] = courses
		.filter((c): c is BellCourse & { update: NonNullable<BellCourse['update']> } => c.update !== null)
		.map((c) => ({
			id: `update:${c.id}:${c.update.latest}`,
			kind: 'update',
			courseId: c.id,
			title: `${c.title} has an update`,
			detail: c.update.from ? `Revision ${c.update.latest} from ${firstName(c.update.from)}` : `Revision ${c.update.latest}`
		}));
	const shared: BellItem[] = [...shares]
		.sort((a, b) => b.at - a.at)
		.map((s) => ({
			id: `share:${s.id}`,
			kind: 'share',
			share: s,
			title: `${firstName(s.from.name)} shared ${s.code || s.title} with you`,
			detail: s.code ? `${s.title} · ${ago(s.at, now)}` : ago(s.at, now)
		}));
	const friends: BellItem[] = [...requests]
		.sort((a, b) => b.at - a.at)
		.map((r) => ({ id: `friend:${r.id}`, kind: 'friend', request: r, title: `${r.person.name} wants to be friends`, detail: `Friend request · ${ago(r.at, now)}` }));
	const exams: BellItem[] = courses
		.filter((c): c is BellCourse & { examAt: number } => c.examAt !== null && c.examAt > now && daysUntil(c.examAt, now) <= EXAM_DAYS)
		.sort((a, b) => a.examAt - b.examAt)
		.map((c) => {
			const days = daysUntil(c.examAt, now);
			const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : calm ? `on ${weekday(c.examAt)}` : `in ${days} days`;
			return {
				id: `exam:${c.id}:${c.examAt}`,
				kind: 'exam',
				courseId: c.id,
				title: `${c.title} ${c.examLabel || 'exam'} ${when}`,
				detail: `${c.examLabel || 'Exam'} · ${dateTime(c.examAt)}`
			};
		});
	return [...due, ...updates, ...shared, ...friends, ...exams];
}

export function unreadCount(items: readonly BellItem[], read: ReadMarks): number {
	return items.filter((i) => !(i.id in read)).length;
}

/** Every item read as of `now`, the earlier marks kept. */
export function markRead(read: ReadMarks, items: readonly BellItem[], now: number): ReadMarks {
	const out = { ...read };
	for (const i of items) out[i.id] ??= now;
	return out;
}

export function pruneRead(read: ReadMarks, now: number): ReadMarks {
	return Object.fromEntries(Object.entries(read).filter(([, at]) => now - at <= READ_KEEP_MS));
}
