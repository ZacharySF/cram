// A sample section (hidden once a real one exists): one system-design question explained in plain words.
import type { LabSection } from '../../types.ts';
import Flow from './Flow.svelte';

const section: LabSection = {
	id: '_sample-system',
	title: 'Sample: system',
	blurb: 'One system-design question to try the lab with.',
	order: 901,
	questions: [
		{
			id: 'save',
			title: 'When answers save',
			ask: 'Which way should the lab keep your picks?',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Every click',
					why: 'Nothing to remember.',
					recommended: true,
					diagram: Flow,
					props: { steps: ['click', 'server', 'file'] },
					explain: {
						how: ['You click an option.', 'The page sends all answers to CRAM.', 'CRAM writes them to one file.'],
						good: ['Never lose a pick.', 'The agent can read it any time.'],
						bad: ['Many small writes.'],
						cost: 'A tiny request per click.'
					}
				},
				{
					id: 'B',
					name: 'A Save button',
					why: 'You decide when.',
					diagram: Flow,
					props: { steps: ['clicks', 'Save', 'server', 'file'] },
					explain: {
						how: ['You click options.', 'You press Save.', 'CRAM writes the file.'],
						good: ['One write.'],
						bad: ['Forget it and the picks are gone.'],
						cost: 'One more thing to press.'
					}
				}
			]
		}
	]
};

export default section;
