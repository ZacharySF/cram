/* Every section of the lab: each `labs/<id>/index.ts` default-exports one (README.md). No list to edit. */
import { visibleSections } from './answers.ts';
import { sectionProblems } from './check.ts';
import type { LabSection } from './types.ts';

const found = import.meta.glob<{ default: LabSection }>('./labs/*/index.ts', { eager: true });

const all = Object.entries(found).map(([path, mod]) => ({ folder: path.split('/')[2], section: mod.default }));

/** What to show, in order; the `_` samples only while no real section exists. */
export const SECTIONS: LabSection[] = visibleSections(all.flatMap((f) => (f.section ? [f.section] : [])));

/** Mistakes in any section, a line each, shown at the top of the page. */
export const PROBLEMS: string[] = all.flatMap((f) => (f.section ? sectionProblems(f.section, f.folder) : [`labs/${f.folder}: index.ts has no default export`]));
