/** The chat's activity lines (tool calls), folded: each run of two or more in a row shows as one line until opened. */
type Line = { id: string; author: string; text?: string; lesson?: unknown; widget?: unknown };

/** The quiz a "Made a quiz" line links to (its text is `[title](/c/…/quiz/…)`), shown as a tile with Start. */
export function quizLink(text: string | undefined): { title: string; href: string } | null {
	const m = /^\[(.+)\]\((\/c\/[^)\s]+\/quiz\/[^)\s]+)\)$/.exec(text?.trim() ?? '');
	return m ? { title: m[1], href: m[2] } : null;
}

/** Each folded line's run: the id of its first line (the one that opens it) and how many lines it holds. */
export function activityRuns(log: readonly Line[]): Map<string, { head: string; size: number }> {
	const runs = new Map<string, { head: string; size: number }>();
	let run: Line[] = [];
	const close = () => {
		if (run.length > 1) for (const l of run) runs.set(l.id, { head: run[0].id, size: run.length });
		run = [];
	};
	for (const m of log) {
		if (m.author === 'system' && !m.lesson && !m.widget && !quizLink(m.text)) run.push(m);
		else close();
	}
	close();
	return runs;
}
