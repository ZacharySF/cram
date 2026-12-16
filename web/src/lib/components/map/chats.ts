/**
 * Where the map shows each chat: docked to the card of the unit it is about (its first unit on the map; a branch with
 * no unit of its own goes with the chat it came from), or, about no unit on the map (the builder, a course-wide
 * guide), in the map's Course chats tray. Each list runs newest activity first.
 */
import type { Chat } from '../../api/bindings.ts';

export type ChatDocks = { byUnit: Map<string, Chat[]>; course: Chat[] };

export function dockChats(chats: readonly Chat[], units: ReadonlySet<string>): ChatDocks {
	const byId = new Map(chats.map((c) => [c.id, c]));
	const homeOf = (c: Chat): string | null => {
		const seen = new Set<string>();
		for (let at: Chat | undefined = c; at && !seen.has(at.id); at = at.parentId ? byId.get(at.parentId) : undefined) {
			seen.add(at.id);
			const u = at.unitIds.find((id) => units.has(id));
			if (u) return u;
		}
		return null;
	};
	const byUnit = new Map<string, Chat[]>();
	const course: Chat[] = [];
	for (const c of [...chats].sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt)) {
		const u = homeOf(c);
		if (u === null) course.push(c);
		else if (byUnit.has(u)) byUnit.get(u)!.push(c);
		else byUnit.set(u, [c]);
	}
	return { byUnit, course };
}
