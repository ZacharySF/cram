// A sample section (hidden once a real one exists): visual options, one pick and a mix-several question.
import type { LabSection } from '../../types.ts';
import Accent from './Accent.svelte';
import DueCard from './DueCard.svelte';

const section: LabSection = {
	id: '_sample-visual',
	title: 'Sample: looks',
	blurb: 'Two visual questions to try the lab with.',
	order: 900,
	questions: [
		{
			id: 'due-card',
			title: 'Due card',
			ask: 'Which card makes you start?',
			options: [
				{ id: 'A', name: 'Plain line', why: 'Course first, the count small.', preview: DueCard, props: { look: 'plain' } },
				{ id: 'B', name: 'Big number', why: 'The count is the headline.', preview: DueCard, props: { look: 'big' }, recommended: true }
			]
		},
		{
			id: 'accent',
			title: 'Accent colour',
			ask: 'Pick the colours you like; several means mix them.',
			multi: true,
			layout: 'grid',
			canvas: { width: 800, height: 500 },
			options: [
				{ id: 'A', name: 'Teal', preview: Accent, props: { hue: 190 } },
				{ id: 'B', name: 'Violet', preview: Accent, props: { hue: 300 } },
				{ id: 'C', name: 'Amber', preview: Accent, props: { hue: 70 } }
			]
		}
	]
};

export default section;
