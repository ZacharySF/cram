/**
 * Text dropped or pasted as material: links when every line is one address-like word (the link check says why one
 * can't be a source), else notes the tutor reads, as a Markdown file.
 */

/** The links in dropped text, one per line (`#` lines skipped); null when it reads as prose, not addresses. */
export function linksIn(text: string): string[] | null {
	const lines = text
		.split('\n')
		.map((s) => s.trim())
		.filter((s) => s && !s.startsWith('#'));
	return lines.length && lines.every((l) => !/\s/.test(l)) ? lines : null;
}

/** The name for the next pasted text beside what's already added: "Pasted notes.md", then "Pasted notes 2.md". */
export function pastedName(names: readonly string[]): string {
	const n = names.filter((f) => f.startsWith('Pasted notes')).length;
	return n ? `Pasted notes ${n + 1}.md` : 'Pasted notes.md';
}
