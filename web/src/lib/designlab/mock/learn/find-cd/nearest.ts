/* q46 D's live type label: the named types ranked by how close their dials sit to yours (plain distance over the
   six dials), so the label at the top is computed from the sliders, not written in by hand. */
import { TYPES, type DialId, type LearningType } from '../learn.ts';

export function ranked(dials: Record<DialId, number>): LearningType[] {
	const d = (t: LearningType) => (Object.keys(dials) as DialId[]).reduce((s, k) => s + (t.dials[k] - dials[k]) ** 2, 0);
	return [...TYPES].sort((a, b) => d(a) - d(b));
}
