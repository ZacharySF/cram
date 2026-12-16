/* What is wrong with a section, in a line each; the lab shows these above everything so a broken section is seen. */
import type { LabSection } from './types.ts';

export function sectionProblems(s: LabSection, folder: string): string[] {
	const out: string[] = [];
	const where = `labs/${folder}`;
	if (s.id !== folder) out.push(`${where}: id “${s.id}” must be the folder name`);
	if (!s.questions.length) out.push(`${where}: no questions`);
	const seen = new Set<string>();
	for (const q of s.questions) {
		const at = `${where} · ${q.id}`;
		if (seen.has(q.id)) out.push(`${at}: question id used twice`);
		seen.add(q.id);
		if (!q.id.trim() || q.id.includes('/')) out.push(`${at}: a question id must be non-empty and have no “/”`);
		if (!q.ask.trim()) out.push(`${at}: say what to pick in \`ask\``);
		if (q.options.length < 2) out.push(`${at}: needs at least two options`);
		const ids = new Set<string>();
		for (const o of q.options) {
			if (!o.id.trim()) out.push(`${at}: an option has no id`);
			else if (ids.has(o.id)) out.push(`${at}: option ${o.id} used twice`);
			ids.add(o.id);
			if (!o.preview && !o.explain && !o.diagram) out.push(`${at} · ${o.id}: give it a preview, an explain or a diagram`);
			if (o.explain && o.explain.how.length > 4) out.push(`${at} · ${o.id}: at most 4 steps in \`how\``);
		}
	}
	return out;
}
