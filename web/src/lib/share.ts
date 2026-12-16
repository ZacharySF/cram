/**
 * Sharing helpers the share and import screens have in common: the remembered author name, saving a downloaded
 * `.cram`, recognising one, a publish's upload progress, and what an update did or would do, in words
 * (docs/sharing.md).
 */
import type { Download } from './api/client.ts';
import type { MergeReport } from './api/bindings.ts';

const AUTHOR_KEY = 'cram.author';

export function savedAuthor(): string {
	try {
		return localStorage.getItem(AUTHOR_KEY) ?? '';
	} catch {
		return '';
	}
}

export function saveAuthor(name: string): void {
	try {
		if (name) localStorage.setItem(AUTHOR_KEY, name);
		else localStorage.removeItem(AUTHOR_KEY);
	} catch {
		// not remembered; the field still holds it for this sheet
	}
}

/** Hands a downloaded file to the browser's save, under the server's name. */
export function saveFile({ blob, filename }: Download): void {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.rel = 'noopener';
	document.body.append(a);
	a.click();
	a.remove();
	// the save has started by now; the URL only has to outlive the click
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const isCram = (f: File) => /\.cram$/i.test(f.name);

/** The most a course goes up in one request (the server's `MAX_PART_BYTES`); bigger ones go in parts. */
export const ONE_REQUEST_BYTES = 50 * 1024 * 1024;

/** How far a publish got (`shareProgress` events): bytes up so far, of the course's size. */
export type ShareProgress = { sent: number; total: number };

/** The upload worth showing: a course too big for one request takes a while; a smaller one is up at once. */
export function uploadShown(p: ShareProgress | null): (ShareProgress & { fraction: number }) | null {
	if (!p || p.total <= ONE_REQUEST_BYTES) return null;
	return { fraction: Math.min(1, Math.max(0, p.sent / p.total)), sent: p.sent, total: p.total };
}

/** Whether a drag carries files (so Home can offer to take a `.cram`). */
export const dragsFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * "2 new units, 14 changed cards": every nonzero change, units first. Prerequisites only count when nothing else
 * changed (new and removed units usually explain them). Empty when nothing changes.
 */
export function changeWords(r: MergeReport): string {
	const prereqs = r.prereqsAdded + r.prereqsRemoved;
	const parts = [
		r.unitsAdded.length && count(r.unitsAdded.length, 'new unit'),
		r.unitsUpdated.length && count(r.unitsUpdated.length, 'changed unit'),
		r.unitsRemoved.length && count(r.unitsRemoved.length, 'removed unit'),
		r.cardsAdded && count(r.cardsAdded, 'new card'),
		r.cardsUpdated && count(r.cardsUpdated, 'changed card'),
		r.cardsRemoved && count(r.cardsRemoved, 'removed card'),
		r.quizzesAdded && count(r.quizzesAdded, 'new quiz', 'new quizzes'),
		r.chatsAdded && count(r.chatsAdded, 'new chat'),
		r.sourcesAdded && count(r.sourcesAdded, 'new source')
	].filter(Boolean);
	if (!parts.length && prereqs) parts.push(count(prereqs, 'changed prerequisite'));
	return parts.join(', ');
}

const list = (xs: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(xs);

/** What an applied update kept of yours, in sentences. Always says progress is untouched. */
export function keptWords(r: MergeReport, author: string): string[] {
	const out: string[] = [];
	const k = r.unitsKept;
	if (k.length === 1) out.push(`Kept ${k[0]}: ${author} removed it, but you’d started or edited it.`);
	else if (k.length > 1) out.push(`Kept ${k.length} units ${author} removed, because you’d started or edited them: ${list(k)}.`);
	if (r.keptLocalEdits === 1) out.push(`One unit or card you’d edited was changed by ${author} too; your version stayed.`);
	else if (r.keptLocalEdits > 1) out.push(`${r.keptLocalEdits} units or cards you’d edited were changed by ${author} too; your versions stayed.`);
	out.push('Your progress is as it was.');
	return out;
}
