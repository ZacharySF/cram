import type { Chat, ChatMessage, CourseGraph } from '../../api/bindings.ts';

/** Where a build stands, from its chat (status and tool lines) and the map it is growing. */
export type BuildState = {
	phase: 'starting' | 'working' | 'ready' | 'asking' | 'error' | 'stopped';
	/** The one status line. */
	line: string;
	/** Minutes left, a rough estimate; null when it can't be said ("almost there", or done). */
	left: number | null;
	units: number;
	cards: number;
};

/** The tool line the server writes when the learner stops a chat (`chat::stop`): kept, so a stop survives a reload. */
export const STOP_NOTE = 'stop';

/** The learner stopped this chat and has not written to it since (lines the agent flushed after the stop don't count). */
export function stoppedByLearner(messages: readonly ChatMessage[]): boolean {
	const stop = messages.findLastIndex((m) => m.tool?.name === STOP_NOTE);
	return stop >= 0 && stop > messages.findLastIndex((m) => m.author === 'learner');
}

/** Minutes a build takes, roughly: three to start, about one a file, half one a link, three more to find videos. */
export function estimate(files: number, links: number, videos: boolean): number {
	return Math.round(3 + files + links / 2 + (videos ? 3 : 0));
}

/**
 * The status line and time estimate. The estimate starts from the material (`estimate`) and, once cards are being
 * written, follows how fast the units fill. A build the learner stopped, and that has not been told to go on since,
 * is `stopped`, not a finished map.
 */
export function buildState(chat: Chat | undefined, graph: CourseGraph | undefined, messages: ChatMessage[], now: number): BuildState {
	const units = graph?.units.length ?? 0;
	const states = graph?.states ?? [];
	const cards = states.reduce((n, s) => n + s.cardsTotal, 0);
	const notes = messages.filter((m) => m.tool).map((m) => m.tool!);
	const asked = messages.find((m) => m.author === 'learner')?.text ?? '';
	const videos = /^Videos:/m.test(asked);
	const files = graph?.sources.filter((s) => s.kind !== 'link').length ?? 0;
	const links = graph?.sources.filter((s) => s.kind === 'link').length ?? 0;
	const status = chat?.status;
	if (status === 'error') return { phase: 'error', line: chat?.error || 'The build stopped before the map was done.', left: null, units, cards };
	if (status === 'asking') return { phase: 'asking', line: 'CRAM has a question for you.', left: null, units, cards };
	if (chat && status !== 'working' && stoppedByLearner(messages)) {
		const so = units ? `: ${units} units${cards ? `, ${cards} cards` : ''} so far` : '';
		return { phase: 'stopped', line: `You stopped the build${so}.`, left: null, units, cards };
	}
	const ran = notes.length > 0 || units > 0 || messages.some((m) => m.author === 'agent');
	if (chat && status !== 'working' && ran) {
		return { phase: 'ready', line: units ? `Your map is ready: ${units} units, ${cards} cards.` : 'The build is done.', left: null, units, cards };
	}
	const last = notes.at(-1);
	const reads = notes.filter((n) => n.name === 'read').length;
	let line = 'CRAM is getting ready to read your material';
	if (last) {
		if (last.name === 'read' && units) line = `CRAM is laying out the map: ${units} units`;
		else if (last.name === 'read') line = files > 1 ? `CRAM is reading your files, ${Math.min(reads, files)} of ${files}` : `CRAM is reading: ${last.summary.replace(/^Read /, '')}`;
		else if (last.name === 'web_search') line = videos ? `CRAM is looking for videos: ${last.summary.replace(/^Searched the web for /, '')}` : last.summary;
		else if (last.name === 'add_link') line = last.summary;
		else if (last.name === 'add_cards' || last.name === 'update_card') line = `CRAM is writing cards: ${cards} so far`;
		else if (last.name === 'create_units' || last.name === 'update_unit' || last.name === 'link_prereqs') line = `CRAM is laying out the map: ${units} units`;
		else line = last.summary;
	} else if (files || links) line = `CRAM is reading your material`;
	const elapsed = (now - (chat?.createdAt ?? now)) / 60_000;
	let left: number | null = Math.ceil(estimate(files, links, videos) - elapsed);
	const filled = states.filter((s) => s.cardsTotal > 0).length;
	if (units && filled) {
		const firstUnit = Math.min(...(graph?.units.map((u) => u.createdAt) ?? [now]));
		const since = (now - firstUnit) / 60_000;
		left = Math.ceil((since * (units - filled)) / filled + (videos ? 1 : 0));
	}
	if (left !== null && left < 1) left = null;
	return { phase: chat ? 'working' : 'starting', line, left, units, cards };
}
