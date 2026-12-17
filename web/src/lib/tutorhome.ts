/**
 * The Tutor page's shape: the course's tutor sessions by topic. A topic is a unit with sessions, in map order under
 * its section (the unit's module; no headings when the course has only one), plus Whole course for the sessions tied
 * to no unit. Each session knows where its lesson stopped and whether it is finished; the newest comes first. Builder
 * chats are not sessions (they stay in the dock's All chats).
 */
import type { Chat, LessonProgress, Unit } from './api/bindings.ts';

/** The id of the Whole course topic (unit ids are never this). */
export const WHOLE_COURSE = 'course';

type Step = { current: number; steps: number };
export type Session = { chat: Chat; step: Step | null; done: boolean };
export type Topic = { id: string; title: string; unit: Unit | null; sessions: Session[]; last: number };
/** `title` is '' when the course has one module, so there is nothing to head. */
export type Section = { title: string; topics: Topic[] };
/** `course` is null only when a filter hides it. */
export type TutorHome = { course: Topic | null; sections: Section[] };

type Done = Pick<Unit, 'id' | 'masteredAt' | 'testedOut'>;

/**
 * A chat's teaching is over: its lesson plan's steps are all done, or (a Tutor chat) every unit it teaches is
 * mastered or tested out, as a passed checkpoint does. Without the units (the map not loaded yet) only the plan counts.
 */
export function lessonFinished(step: Step | null, c: Pick<Chat, 'role' | 'unitIds'>, units: readonly Done[] | undefined): boolean {
	if (step !== null && step.steps > 0 && step.current >= step.steps) return true;
	if (c.role !== 'tutor' || !c.unitIds.length || !units) return false;
	return c.unitIds.every((id) => {
		const u = units.find((x) => x.id === id);
		return !u || u.masteredAt !== null || u.testedOut;
	});
}

const moduleOf = (u: Pick<Unit, 'module'>) => u.module.trim() || 'No module';

export function tutorHome(units: readonly Unit[], chats: readonly Chat[], progress: readonly LessonProgress[]): TutorHome {
	const steps = new Map(progress.map((p) => [p.chatId, { current: p.current, steps: p.steps }]));
	const byUnit = new Map(units.map((u) => [u.id, u]));
	const sessions = new Map<string, Session[]>();
	const whole: Session[] = [];
	const newest = chats.filter((c) => c.role !== 'builder').sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
	for (const chat of newest) {
		const step = steps.get(chat.id) ?? null;
		const s: Session = { chat, step, done: lessonFinished(step, chat, units) };
		const on = [...new Set(chat.unitIds)].filter((id) => byUnit.has(id));
		if (!on.length) whole.push(s);
		for (const id of on) sessions.set(id, [...(sessions.get(id) ?? []), s]);
	}
	const topic = (id: string, title: string, unit: Unit | null, list: Session[]): Topic => ({ id, title, unit, sessions: list, last: list[0]?.chat.updatedAt ?? 0 });
	const modules = [...new Set(units.map(moduleOf))];
	const sections = modules
		.map((m) => ({
			title: modules.length > 1 ? m : '',
			topics: units.filter((u) => moduleOf(u) === m && sessions.has(u.id)).map((u) => topic(u.id, u.title, u, sessions.get(u.id)!))
		}))
		.filter((s) => s.topics.length);
	return { course: topic(WHOLE_COURSE, 'Whole course', null, whole), sections };
}

/** The topic list is worth showing only once some session is on a unit; whole-course sessions alone need none. */
export function needsTopics(home: TutorHome): boolean {
	return home.sections.length > 0;
}

/**
 * Only what matches every word of `query` (any case): a topic whose section or name matches keeps all its sessions,
 * otherwise just the sessions whose title matches; topics and sections left empty go.
 */
export function filterHome(home: TutorHome, query: string): TutorHome {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (!words.length) return home;
	const hit = (text: string) => {
		const t = text.toLowerCase();
		return words.every((w) => t.includes(w));
	};
	const keep = (t: Topic | null, section: string): Topic | null => {
		if (!t) return null;
		const name = `${section} ${t.title}`;
		if (hit(name)) return t;
		const sessions = t.sessions.filter((s) => hit(`${name} ${s.chat.title}`));
		return sessions.length ? { ...t, sessions } : null;
	};
	return {
		course: keep(home.course, ''),
		sections: home.sections.map((s) => ({ ...s, topics: s.topics.map((t) => keep(t, s.title)).filter((t) => t !== null) })).filter((s) => s.topics.length)
	};
}

const topicsOf = (home: TutorHome): Topic[] => [...(home.course ? [home.course] : []), ...home.sections.flatMap((s) => s.topics)];

/** The newest session of all, for Continue last session. */
export function lastSession(home: TutorHome): Session | undefined {
	return topicsOf(home)
		.map((t) => t.sessions[0])
		.filter((s) => s !== undefined)
		.sort((a, b) => b.chat.updatedAt - a.chat.updatedAt)[0];
}

/** The topic to show: the one asked for (`?topic=`), else the newest session's, else Whole course. */
export function openTopic(home: TutorHome, asked: string | null): Topic | undefined {
	const topics = topicsOf(home);
	const last = lastSession(home);
	return topics.find((t) => t.id === asked) ?? topics.find((t) => last && t.sessions[0] === last) ?? topics[0];
}
