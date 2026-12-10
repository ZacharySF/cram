import type { Effort } from './api/bindings.ts';

/** The effort last picked on a chat, per course: the next new chat in that course starts with it. */
const picked = $state<Record<string, Effort>>({});

export function rememberChatEffort(courseId: string, e: Effort): void {
	picked[courseId] = e;
}

/** `undefined` = the course's setting. */
export function nextChatEffort(courseId: string): Effort | undefined {
	return picked[courseId];
}
