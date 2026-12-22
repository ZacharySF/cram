// Black hole glow: he wants the hole's glow "to be kinda from the background, not look like it's on top". Every
// preview is the real hole on its patch of his sky (his 1568 × 958 window, the look in use), at 1:1 and magnified 3×,
// with the stars drifting and the disk swirling; each option draws the glow one way (glow.ts). He picked C at the
// strong level, and the real sky draws it now: option C is the real hole (lib/dx/blackhole.ts).
import type { LabOption, LabSection } from '../../types.ts';
import Mock from './Mock.svelte';
import type { Treatment } from './glow.ts';

const way = (id: string, name: string, kind: Treatment, why: string, extra: Partial<LabOption> = {}): LabOption => ({ id, name, why, preview: Mock, props: { kind }, ...extra });

const section: LabSection = {
	id: 'hole',
	title: 'Black hole glow',
	blurb: 'How the black hole’s glow sits in the sky.',
	order: 0,
	questions: [
		{
			id: 'glow',
			title: 'Where the glow comes from',
			ask: 'Pick the glow that looks like part of the sky.',
			layout: 'wide',
			canvas: { width: 1240, height: 440 },
			options: [
				way('A', 'Before', 'today', 'Bright dots drawn over the stars, as it was.'),
				way('B', 'Lensed starlight', 'lensed', 'The hole bends the stars and dust behind it into its glow.'),
				way('C', 'Nebula haze', 'haze', 'The disk bleeds into a faint haze that fades into the stars.', { recommended: true }),
				way('D', 'Behind the stars', 'behind', 'Fainter, with the Milky Way and drifting stars in front.'),
				way('E', 'Dust lane', 'lane', 'A dark lane of the Milky Way hides part of it.'),
				way('F', 'Same grain', 'grain', 'The disk drawn in the stars’ own single dots and colours.')
			]
		},
		{
			id: 'haze',
			title: 'How much haze',
			ask: 'If the haze wins, pick how far it spreads.',
			layout: 'wide',
			canvas: { width: 1240, height: 440 },
			options: [
				{ id: 'A', name: 'Faint', why: 'A whisper round the disk.', preview: Mock, props: { kind: 'haze', strength: 0.55 } },
				{ id: 'B', name: 'Medium', why: 'As in the first question.', preview: Mock, props: { kind: 'haze', strength: 1 }, recommended: true },
				{ id: 'C', name: 'Strong', why: 'A small nebula the hole sits in.', preview: Mock, props: { kind: 'haze', strength: 1.8 } }
			]
		}
	]
};

export default section;
