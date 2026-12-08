/* The design lab's sections, questions and lettered options: CRAM today against looks taken from
   Rika (rika!, /home/xelo/projects/kitty!/web). Each option is drawn by its section's mock under the
   same letter; never add, merge, drop or reorder an option here without its mock. */

export type Option = { k: string; text: string };
export type Question = { id: string; title: string; about: string; today: string; options: Option[] };
export type Section = { id: string; title: string; questions: Question[] };

export const SECTIONS: Section[] = [
	{
		id: 'base',
		title: 'Base look',
		questions: [
			{
				id: 'q1',
				title: 'Colour and surfaces',
				about: 'The ground, the panes and what sits behind them, on the course home.',
				today: 'Dusk: blue-black oklch ground, a dithered field behind everything, square translucent panes with 1px hairlines.',
				options: [
					{ k: 'A', text: 'Rika Black: pure #000 ground, flat opaque #161617 panels, 12px corners, #2c2c2e lines, no field. Colour only in tiles.' },
					{ k: 'B', text: 'Rika Black surfaces, but the dithered field stays behind them at a quarter of today’s strength.' },
					{ k: 'C', text: 'Keep the Dusk, Ember and Tide hues, with Rika’s flat panels, 12px corners and soft top-centre glow instead of the field.' },
					{ k: 'D', text: 'Rika Blossom: plum ground, glass panels (blur, lit top edge), a nebula of soft colour blobs behind.' }
				]
			},
			{
				id: 'q2',
				title: 'Type',
				about: 'Fonts for titles, body, labels and numbers.',
				today: 'Geist Pixel titles, Geist Mono for buttons, labels and chips, Hanken Grotesk body.',
				options: [
					{ k: 'A', text: 'Rika Black: Helvetica (TeX Gyre Heros) everywhere, sentence-case 600 labels, no monospace in the interface.' },
					{ k: 'B', text: 'Inter for the interface, Fraunces for page titles (Rika’s “Cozy” preset), JetBrains Mono only for figures.' },
					{ k: 'C', text: 'Helvetica interface, but Geist Pixel stays for the CRAM wordmark and big numbers (due count, recall).' },
					{ k: 'D', text: 'Inter interface with a Fredoka “cram!” wordmark like rika!, big light figures in Inter 300.' }
				]
			},
			{
				id: 'q3',
				title: 'Buttons, fields and chips',
				about: 'The control row of the course top bar: Begin, Share, a search field and status chips.',
				today: 'Square mono buttons; primary is inverted ink with a dither that rises on hover; square mono chips.',
				options: [
					{ k: 'A', text: 'Rika pills: 28px pill buttons, primary white on black, 8px-corner fields, pill chips with a 7px status dot.' },
					{ k: 'B', text: 'Rika pills, but the primary keeps CRAM’s accent dither rising on hover.' },
					{ k: 'C', text: 'Soft rectangles: 8px corners on buttons, fields and chips; no pills.' }
				]
			}
		]
	},
	{
		id: 'shell',
		title: 'Course shell',
		questions: [
			{
				id: 'q4',
				title: 'Navigation',
				about: 'How you move between Map, Plan, Review, Quizzes, Insights, Sources and Settings.',
				today: 'A top pane with the course switcher and Begin, a 168px left pane of icon links, the chat dock on the right.',
				options: [
					{ k: 'A', text: 'Rika system bar: one 52px top bar, wordmark and course on the left, section names centred like signage, Begin on the right.' },
					{ k: 'B', text: 'A thin top bar plus Rika’s 214px section rail: group labels, quiet rows, the current row washed with a 2px accent edge, counts on the right.' },
					{ k: 'C', text: 'System bar as in A, but the course name is the logo’s dropdown (Rika’s tab switcher) listing every course.' }
				]
			},
			{
				id: 'q5',
				title: 'Where the tutor sits',
				about: 'The chat with the study agent, today the Dock.',
				today: 'A resizable 420px dock column on the right, chat list above, the open chat below.',
				options: [
					{ k: 'A', text: 'Rika home column: the tutor on the left (clamp 340–460px), “Ask the tutor…” field with Rika’s ring mark at its foot.' },
					{ k: 'B', text: 'Rika dock: a floating panel on the right under the top bar, rounded and raised, that narrows the page when pinned.' },
					{ k: 'C', text: 'No column: one “Ask the tutor…” field pinned to the page foot; the conversation opens above it as a sheet.' }
				]
			}
		]
	},
	{
		id: 'home',
		title: 'Home',
		questions: [
			{
				id: 'q6',
				title: 'All courses',
				about: 'The first screen: your courses and what is due.',
				today: 'A CRAM pixel mark, Import and New course, then a grid of square panes with pixel titles, chips and a recall meter.',
				options: [
					{ k: 'A', text: 'StandBy tiles: 26px-corner tiles, one tile colour per course, a big mono due count, recall as a thin ring.' },
					{ k: 'B', text: 'Hairline widgets: each course a section under a top hairline, a 22px heading, a big light figure and a quiet line.' },
					{ k: 'C', text: 'Chat first: “What are we studying today?” as a large title, one big field, three prompt chips, course tiles below.' },
					{ k: 'D', text: 'Rika home: the tutor column on the left, course tiles on the right.' }
				]
			}
		]
	},
	{
		id: 'focus',
		title: 'Focus screens',
		questions: [
			{
				id: 'q7',
				title: 'Review',
				about: 'One card in focus mode, after the answer is shown.',
				today: 'Full page, thin dithered progress line, square card, Again / Good as square mono buttons, the three-stop confidence rail.',
				options: [
					{ k: 'A', text: 'A centred Rika panel (14px corners) on black, pill rating buttons, confidence as a three-pill segment.' },
					{ k: 'B', text: 'No card: the question as a Fraunces title on black, a hairline, the answer below, pill buttons at the foot.' },
					{ k: 'C', text: 'A centred panel as in A with a StandBy tile strip under it: due left, streak and recall as tiles.' }
				]
			},
			{
				id: 'q8',
				title: 'Command palette',
				about: 'Ctrl K over the course map.',
				today: 'A square raised pane over a dithered scrim, mono kind tags, up to 9 results.',
				options: [
					{ k: 'A', text: 'Rika spotlight: 560px, 22px corners, frosted, a 22px query line, a bigger “Top hit” first row, accent-washed selection.' },
					{ k: 'B', text: 'Spotlight as in A, results grouped under sentence-case labels (Courses, Units, Commands) with key hints on the right.' }
				]
			}
		]
	}
];
