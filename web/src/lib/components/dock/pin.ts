type Card = { id: string; widget: { reply: unknown } | null; lesson?: { response: unknown } | null };

/**
 * The message whose card waits pinned just above a chat's box, else null: the newest card, while it is open. A
 * question is open until answered; a lesson step until a choice is made, and only while the tutor listens for it
 * (not while it works, nor with a question still open before it). An older open card is superseded by a newer one.
 */
export function pinnedCard(log: readonly Card[], working: boolean): string | null {
	const last = log.findLast((m) => m.widget || m.lesson);
	if (!last) return null;
	if (last.widget) return last.widget.reply ? null : last.id;
	const listens = !working && !last.lesson?.response && !log.some((m) => m.widget && !m.widget.reply);
	return listens ? last.id : null;
}
