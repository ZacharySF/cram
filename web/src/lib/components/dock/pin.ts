type Card = { id: string; widget: { reply: unknown } | null; lesson?: unknown };

/**
 * The message whose question waits pinned just above a chat's box, else null: the newest card, while it is a
 * question not yet answered. Lesson steps stay in the transcript, and a newer card (a question or a lesson step)
 * supersedes an older open question.
 */
export function pinnedCard(log: readonly Card[]): string | null {
	const last = log.findLast((m) => m.widget || m.lesson);
	return last?.widget && !last.widget.reply ? last.id : null;
}
