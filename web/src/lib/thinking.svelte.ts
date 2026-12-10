import type { Thinking } from './api/bindings.ts';

/** The thinking level last picked on a chat's chip, per course: the next new chat in that course starts with it. */
const picked = $state<Record<string, Thinking>>({});

export function rememberChatThinking(courseId: string, t: Thinking): void {
	picked[courseId] = t;
}

/** `undefined` = the course's setting. */
export function nextChatThinking(courseId: string): Thinking | undefined {
	return picked[courseId];
}
