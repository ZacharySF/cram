/* The design lab's sections, questions and lettered options: CRAM today against looks taken from
   Rika (rika!, /home/xelo/projects/kitty!/web). Each option is drawn by its section's mock under the
   same letter; never add, merge, drop or reorder an option here without its mock. */

/** `fresh`: added in round 2, after the first picks. */
export type Option = { k: string; text: string; fresh?: boolean };
/** `picked`: the letter(s) (or 'today') chosen so far; `answer`: what was said about it, in plain words. */
export type Question = { id: string; title: string; about: string; today: string; options: Option[]; picked?: string | string[]; answer?: string };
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
				picked: 'today',
				answer: 'Keep the colours and surfaces as they are.',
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
				picked: 'D',
				answer: 'D for now, but show more type that is less like Rika and not what CRAM has today. E–H are drawn on today’s colours, which stay.',
				options: [
					{ k: 'A', text: 'Rika Black: Helvetica (TeX Gyre Heros) everywhere, sentence-case 600 labels, no monospace in the interface.' },
					{ k: 'B', text: 'Inter for the interface, Fraunces for page titles (Rika’s “Cozy” preset), JetBrains Mono only for figures.' },
					{ k: 'C', text: 'Helvetica interface, but Geist Pixel stays for the CRAM wordmark and big numbers (due count, recall).' },
					{ k: 'D', text: 'Inter interface with a Fredoka “cram!” wordmark like rika!, big light figures in Inter 300.' },
					{ k: 'E', fresh: true, text: 'Engineering notebook: IBM Plex Sans interface, IBM Plex Mono for figures and tags, Plex Sans 600 page titles.' },
					{ k: 'F', fresh: true, text: 'Study-friendly: Atkinson Hyperlegible body and labels, Space Grotesk titles and big numbers.' },
					{ k: 'G', fresh: true, text: 'Editorial: Instrument Serif page titles and big numbers, Geist Sans interface, no mono.' },
					{ k: 'H', fresh: true, text: 'Playful: Bricolage Grotesque titles and numbers, DM Sans interface, a Bricolage “cram” wordmark.' }
				]
			},
			{
				id: 'q3',
				title: 'Buttons, fields and chips',
				about: 'The control row of the course top bar: Begin, Share, a search field and status chips.',
				today: 'Square mono buttons; primary is inverted ink with a dither that rises on hover; square mono chips.',
				picked: 'D',
				answer: 'B mixed with A.',
				options: [
					{ k: 'A', text: 'Rika pills: 28px pill buttons, primary white on black, 8px-corner fields, pill chips with a 7px status dot.' },
					{ k: 'B', text: 'Rika pills, but the primary keeps CRAM’s accent dither rising on hover.' },
					{ k: 'C', text: 'Soft rectangles: 8px corners on buttons, fields and chips; no pills.' },
					{ k: 'D', fresh: true, text: 'B with A: A’s pills, 8px fields and dotted pill chips, with B’s accent dither inside the primary pill; on today’s colours.' }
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
				picked: 'A',
				answer: 'A (read as A: “A, E, for course shell do B” could also mean B here; A fits full-screen pages best).',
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
				picked: 'E',
				answer: 'Likes where the tutor sits in the new options: full screen, splitting into two half-width chats when a highlighted bit starts a new one.',
				options: [
					{ k: 'A', text: 'Rika home column: the tutor on the left (clamp 340–460px), “Ask the tutor…” field with Rika’s ring mark at its foot.' },
					{ k: 'B', text: 'Rika dock: a floating panel on the right under the top bar, rounded and raised, that narrows the page when pinned.' },
					{ k: 'C', text: 'No column: one “Ask the tutor…” field pinned to the page foot; the conversation opens above it as a sheet.' },
					{ k: 'D', fresh: true, text: 'The tutor full screen: one chat fills the page under the top bar. Text is highlighted in an answer and a “New chat from this” bubble sits over it.' },
					{ k: 'E', fresh: true, text: 'After “New chat from this”: two chats on the topic, each half the screen with its own tab, the quoted text at the top of the new one.' }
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
				picked: 'B',
				answer: 'B (round 2 said E, C with today’s boxes; round 3 said “b for 6”).',
				options: [
					{ k: 'A', text: 'StandBy tiles: 26px-corner tiles, one tile colour per course, a big mono due count, recall as a thin ring.' },
					{ k: 'B', text: 'Hairline widgets: each course a section under a top hairline, a 22px heading, a big light figure and a quiet line.' },
					{ k: 'C', text: 'Chat first: “What are we studying today?” as a large title, one big field, three prompt chips, course tiles below.' },
					{ k: 'D', text: 'Rika home: the tutor column on the left, course tiles on the right.' },
					{ k: 'E', fresh: true, text: 'C in today’s look: the question, the big field and prompts on the dithered field, then today’s square course panes (pixel titles, chips, recall meter).' }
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
				picked: 'D',
				answer: 'Today’s, but much bigger, taking up the whole page.',
				options: [
					{ k: 'A', text: 'A centred Rika panel (14px corners) on black, pill rating buttons, confidence as a three-pill segment.' },
					{ k: 'B', text: 'No card: the question as a Fraunces title on black, a hairline, the answer below, pill buttons at the foot.' },
					{ k: 'C', text: 'A centred panel as in A with a StandBy tile strip under it: due left, streak and recall as tiles.' },
					{ k: 'D', fresh: true, text: 'Today’s screen grown to fill the page: the card spans the width, the question at title size, the answer and why below, the rating keys a full-width row.' }
				]
			},
			{
				id: 'q8',
				title: 'Command palette',
				about: 'Ctrl K over the course map.',
				today: 'A square raised pane over a dithered scrim, mono kind tags, up to 9 results.',
				picked: 'C',
				answer: 'A mix of today and A.',
				options: [
					{ k: 'A', text: 'Rika spotlight: 560px, 22px corners, frosted, a 22px query line, a bigger “Top hit” first row, accent-washed selection.' },
					{ k: 'B', text: 'Spotlight as in A, results grouped under sentence-case labels (Courses, Units, Commands) with key hints on the right.' },
					{ k: 'C', fresh: true, text: 'Today with A: today’s square pane, dithered scrim and mono kind tags, with A’s 22px query line, bigger “Top hit” row and right-hand hints.' }
				]
			}
		]
	},
	{
		id: 'create',
		title: 'Make a course',
		questions: [
			{
				id: 'q9',
				title: 'The new course flow',
				about: 'Going from nothing to a course omp builds for you, on a computer. Every option is drawn in the round-1 picks (today’s colours, pills).',
				today: 'Today’s New course: one screen, embedded on first run or in a sheet.',
				picked: 'B',
				answer: 'B (read from “for course shell do B”; one question per screen).',
				options: [
					{ k: 'A', fresh: true, text: 'One calm page, three numbered blocks: 1 What is it (name, exam date), 2 Your material (drop files, photos, links), 3 How you study (videos, minutes a day). A summary on the right and one “Build with omp” button.' },
					{ k: 'B', fresh: true, text: 'One question per screen, big type, progress dots at the top, Back / Next: name → material → exam → videos and pace → check and build. Shown on step 2, material.' },
					{ k: 'C', fresh: true, text: 'Tell it: one big field “What are you studying?” that also takes dropped files; omp answers with a proposed course card (units, exam, videos, minutes) where every chip can be changed, then Build.' }
				]
			},
			{
				id: 'q10',
				title: 'Adding your material',
				about: 'Documents, photos of notes or slides, and links, in one place.',
				today: 'Today’s way of adding sources to a new course.',
				picked: 'A',
				answer: 'A for adding material.',
				options: [
					{ k: 'A', fresh: true, text: 'One big drop zone with three doors under it: Documents, Photos, Links. Added items list below with a status each (reading, ready, failed) and a remove button.' },
					{ k: 'B', fresh: true, text: 'Tabs: Files · Photos · Links · Paste text. The Links tab shown: a URL field that previews the page title, plus the list of what is added so far.' },
					{ k: 'C', fresh: true, text: 'A with a “Add from your phone” panel: a QR code that opens the camera on your phone and drops photos straight into this course.' }
				]
			},
			{
				id: 'q11',
				title: 'Videos and settings',
				about: 'Choosing whether omp finds videos, how long a day, and how hard it pushes.',
				today: 'Today’s course settings at creation (exam date, daily minutes).',
				picked: 'A',
				answer: 'A.',
				options: [
					{ k: 'A', fresh: true, text: 'A short settings list: Videos (on, short ones), Minutes a day (slider), Exam date, Quiz mix (chips), each with a one-line hint.' },
					{ k: 'B', fresh: true, text: 'Three preset cards: Cram for an exam, Steady learning, Just review. Picking one fills everything; “Change details” opens the list from A.' },
					{ k: 'C', fresh: true, text: 'Plain sentences with tappable blanks: “I have [45 minutes] a day. My exam is [Dec 20]. Show me [short videos] and quiz me [every day].”' }
				]
			},
			{
				id: 'q12',
				title: 'While omp builds it',
				about: 'What you see between pressing Build and the course being ready.',
				today: 'Today’s build progress for a new course.',
				picked: 'B',
				answer: 'B.',
				options: [
					{ k: 'A', fresh: true, text: 'A checklist that ticks itself: Reading 7 files → Finding units → Making cards → Picking videos, with the unit map growing beside it.' },
					{ k: 'B', fresh: true, text: 'Full screen, quiet: today’s dithered field gently moving, one status line and a time estimate, “we’ll let you know” so you can leave.' },
					{ k: 'C', fresh: true, text: 'The map fills in live as units appear, and the tutor talks you through what it found in a column beside it.' }
				]
			},
			{
				id: 'q13',
				title: 'On your phone',
				about: 'Making a course, or feeding one, from a phone. Drawn as phone screens.',
				today: 'Today’s New course on a narrow screen.',
				options: [
					{ k: 'A', fresh: true, text: 'The whole flow on the phone, one question per screen, the Next button within thumb reach; three steps shown side by side.' },
					{ k: 'B', fresh: true, text: 'Phone as camera: scan the QR from the computer, snap pages, each photo lands in the course with a tick; the computer shows them arriving.' },
					{ k: 'C', fresh: true, text: 'Share to cram: from any app (Files, Photos, Safari) use the share sheet, pick a course or “New course”, done.' }
				]
			},
			{
				id: 'q21',
				title: 'Probing what you already know',
				about: 'Before teaching, the tutor probes your edge so the course starts where you are. It should take seconds and feel easy. Used for new courses and shared ones.',
				today: 'Probing happens inside a unit chat (the tutor’s probe → explain → check), or as a pretest quiz you start yourself.',
				options: [
					{ k: 'A', fresh: true, text: 'Quick sort: one unit at a time as a big card, three big answers “I know this · Sort of · New to me” (keys 1 2 3), about 30 seconds for the whole course.' },
					{ k: 'B', fresh: true, text: 'Short probe: 5–8 real questions, each with Guess / Unsure / Sure, “Skip” always there, progress dots; the map beside it lights units as you answer.' },
					{ k: 'C', fresh: true, text: 'Tutor probe chat: one question at a time with tap-to-answer chips and a field for your own words; “That’s enough for now” always visible.' },
					{ k: 'D', fresh: true, text: 'Tap the map: the unit map with “Tap what you already know”; a tapped unit asks one check question to confirm it, then turns mastered.' }
				]
			},
			{
				id: 'q22',
				title: 'One probe question: flag it, answer, then say how sure',
				about: 'The “Find what you know” question. Flagging a bad question must be one easy click. You answer first; only after Enter does it ask how confident you were, on a 1–10 slider whose track is a sweep of the theme’s own colours.',
				today: '“Find what you know” panel: the question, numbered choices, then Guess / Unsure / Sure before you answer, Answer (Enter), and “I haven’t learned this yet”. No flag.',
				picked: 'E',
				answer: 'Feedback and confidence together, but on the next slide: question → feedback and confidence. Flag at the top right.',
				options: [
					{ k: 'A', fresh: true, text: 'Flag at the top right. Answer first; after Enter the choices lock (yours marked) and “How sure were you?” rises under them: a 1–10 slider on the theme sweep, then Next.' },
					{ k: 'B', fresh: true, text: 'Flag at the top left, beside “From <unit>”, opening a tiny reason menu (wrong answer · unclear · not in my course). After Enter the confidence step replaces the answer row; slider with ticks 1–10, “Guessing” and “Certain” at the ends, keys 1–0.' },
					{ k: 'C', fresh: true, text: 'Two frames: answering (flag top right, already flagged state shown), then the confidence step: your choice shown small, a big 1–10 slider, the chosen number large in the colour under the thumb.' },
					{ k: 'D', fresh: true, text: 'Feedback and confidence together: after Enter, one section under the question shows right or wrong with the short why, and in the same section “How confident were you?” with the 1–10 slider, then Next.' },
					{ k: 'E', fresh: true, text: 'Two slides: slide 1 is the question alone with Flag at the top right and Answer (Enter); slide 2 is the feedback (right or wrong, the answer, the short why) with “How confident were you?” and the 1–10 slider in the same section, then Next.' }
				]
			},
			{
				id: 'q23',
				title: 'Talk it out: a spoken brain dump',
				about: 'Making a course by just talking: what the class is, when the exam is, what you are worried about. Speech becomes text, and omp pulls the course out of it.',
				today: 'No voice: the new course flow is typing only.',
				picked: ['A', 'C'],
				answer: 'A, and the phone one (C).',
				options: [
					{ k: 'A', fresh: true, text: 'A big mic button as the first step, “Tell omp about this course”: tap to talk, the words appear live, and omp lifts out chips (course name, exam date, topics, worries) you can tick or fix.' },
					{ k: 'B', fresh: true, text: 'A “Brain dump” pill beside the flow’s fields opens a full-screen listening view: a dithered wave that moves with your voice, the transcript, Done; what it heard fills the form.' },
					{ k: 'C', fresh: true, text: 'On the phone: a hold-to-talk button under the thumb, what you said as bubbles, the extracted chips below, “Build with omp” when it looks right.' }
				]
			}
		]
	},
	{
		id: 'people',
		title: 'Accounts and people',
		questions: [
			{
				id: 'q14',
				title: 'Sign in, the first page',
				about: 'Accounts come first: signing in with Google.',
				today: 'No accounts: CRAM opens straight on your courses.',
				options: [
					{ k: 'A', fresh: true, text: 'A centred panel on the dithered field: cram! wordmark, one line on what it is, “Continue with Google” as the primary, email as a quiet link, a privacy line.' },
					{ k: 'B', fresh: true, text: 'Split: left, a big title and three short lines about CRAM over a moving dot band; right, the sign-in panel.' },
					{ k: 'C', fresh: true, text: 'Bare: wordmark and one Google button, nothing else; then one quick “Your name, your school” step (both frames shown).' }
				]
			},
			{
				id: 'q15',
				title: 'Your profile',
				about: 'What you and your friends see on a profile.',
				today: 'No profiles.',
				picked: ['A', 'B', 'C'],
				answer: 'Likes all the profile options.',
				options: [
					{ k: 'A', fresh: true, text: 'A header (photo, name, school, friends count, Edit) over a grid of your courses; private ones show a lock and only you see them.' },
					{ k: 'B', fresh: true, text: 'A profile card on the left; tabs on the right: Courses, Friends, Activity (streaks, what was studied this week).' },
					{ k: 'C', fresh: true, text: 'Someone else’s profile: their courses with “Similar to your MATH 251” badges first, then the rest, each with “Add to my courses”.' }
				]
			},
			{
				id: 'q16',
				title: 'Friends',
				about: 'Adding friends and seeing what they study.',
				today: 'No friends.',
				picked: ['A', 'B', 'C'],
				answer: 'Likes all the friends options.',
				options: [
					{ k: 'A', fresh: true, text: 'A Friends page: add by email or invite link at the top, requests waiting, then a list of friends with what each is studying now.' },
					{ k: 'B', fresh: true, text: 'Friends as a row of faces on home; tap one to open their profile; “Add friend” at the end of the row.' },
					{ k: 'C', fresh: true, text: 'Friends inside a course: an “Also studying MATH 251” panel with friends’ progress and “Share with a friend”.' }
				]
			},
			{
				id: 'q17',
				title: 'Sharing a course with someone',
				about: 'Sending one of your courses to a friend.',
				today: 'Today’s Share sheet: a .cram file or a public link.',
				options: [
					{ k: 'A', fresh: true, text: 'The Share sheet gains a friends list on top (tick faces, Send), with the link and .cram file kept below.' },
					{ k: 'B', fresh: true, text: 'Share from a friend’s profile: a “Send a course” button opens your courses to pick from.' },
					{ k: 'C', fresh: true, text: 'In person: your phone shows a big QR code for the course; your friend scans it with their camera and gets the course preview on their phone.' },
					{ k: 'D', fresh: true, text: 'Share for someone without AI: a “Pre-bake for no AI” switch in the Share sheet; omp writes the probe questions, answers and checks into the course first, so the person receiving it needs no omp or Claude at all.' }
				]
			},
			{
				id: 'q18',
				title: 'When a course is shared with you',
				about: 'Someone sends you a course. You still get probed yourself, so it is tailored to you, not a copy of their progress.',
				today: 'Today’s import: a preview card of the shared course, then Add.',
				options: [
					{ k: 'A', fresh: true, text: 'The preview card, then “Make it yours”: a 30-second probe of what you already know, your exam date and minutes a day, before it is added.' },
					{ k: 'B', fresh: true, text: 'Added, then a short probe first: “a few questions to see where you are”; the map marks units from your answers.' },
					{ k: 'C', fresh: true, text: 'The tutor probes you in a chat: what class, what you know, what feels shaky; your units, pace and first review are set from that.' },
					{ k: 'D', fresh: true, text: 'Two clear buttons on the preview: “Take the whole course” adds it exactly as sent, no AI needed (it uses the pre-baked probe questions and checks when the sender included them), so it works without omp or Claude; “Edit it for me” has omp probe you and tailor units, pace and first review.' }
				]
			},
			{
				id: 'q19',
				title: 'Keeping a course private',
				about: 'Choosing whether a course shows on your profile.',
				today: 'No profiles, so every course is private.',
				options: [
					{ k: 'A', fresh: true, text: 'One toggle in the new course flow, “Show on my profile”, off by default; a lock on private courses everywhere.' },
					{ k: 'B', fresh: true, text: 'Three choices, at creation and in course settings: Only me · Friends · Everyone.' },
					{ k: 'C', fresh: true, text: 'Private by default; a “Publish to profile” button on the course home when you want it seen.' }
				]
			}
		]
	},
	{
		id: 'map',
		title: 'The map',
		questions: [
			{
				id: 'q20',
				title: 'Reading the dependency map',
				about: 'A real course (MATH 151, about 30 units) at the zoom it opens at. Today it is very dark and hard to read.',
				today: 'Fit-to-screen zoom makes 9px text; locked units are dark grey on black; module bands and edges barely show; the only colour is the two Ready units.',
				answer: 'The map is very dark and hard to read.',
				options: [
					{ k: 'A', fresh: true, text: 'Same layout, readable: never zoom below 13px text (scroll to see the rest), locked units at full-contrast text with a dashed edge instead of dimming, edges and module bands twice as visible.' },
					{ k: 'B', fresh: true, text: 'Modules as columns: each module a titled column of unit cards in order (left to right is the course), arrows only between neighbouring columns; reads like a syllabus.' },
					{ k: 'C', fresh: true, text: 'Focus on what is next: the units you can study now and their next steps drawn large and bright in the middle; everything else smaller around them; status colour fills each card.' },
					{ k: 'D', fresh: true, text: 'A with the round-1 look: Inter text, status as a coloured dot chip on every card, the module name as a pill above its group, hovered unit lights its prerequisites.' }
				]
			}
		]
	},
	{
		id: 'study',
		title: 'Plan and quizzes',
		questions: [
			{
				id: 'q24',
				title: 'The plan to the exam',
				about: 'How the days between now and the exam are laid out.',
				today: 'Days from today to the exam as columns, each with its minutes and what is planned; per-day minute overrides.',
				options: [
					{ k: 'A', fresh: true, text: 'A month calendar: each day a square with a minutes bar and a dot per unit planned, the exam day ringed, today outlined.' },
					{ k: 'B', fresh: true, text: 'A vertical timeline: Today, Tomorrow, This week, Before the exam; each a short list of what to do with minutes, ticks as you go.' },
					{ k: 'C', fresh: true, text: 'Just this week: seven big day pills across the top, today’s list below it, and a countdown ring to the exam on the right.' }
				]
			},
			{
				id: 'q25',
				title: 'The quizzes list',
				about: 'All quizzes for a course: made, taken, and waiting.',
				today: 'A list of quizzes with scope and state, and New quiz.',
				options: [
					{ k: 'A', fresh: true, text: 'Cards in a grid, one per quiz, each with a score ring, its units as chips and when it was taken.' },
					{ k: 'B', fresh: true, text: 'A compact table with filters (Waiting · Taken · All), score, units, date; New quiz at the top right.' },
					{ k: 'C', fresh: true, text: 'One “Up next” quiz as a big card with Start, then the history below as quiet rows.' }
				]
			},
			{
				id: 'q26',
				title: 'Quiz results',
				about: 'What you see right after finishing a quiz.',
				today: 'Today’s quiz results screen.',
				options: [
					{ k: 'A', fresh: true, text: 'A big score, then every question as a row you can open: your answer, the right one, the why.' },
					{ k: 'B', fresh: true, text: 'How well you know what you know: a confidence-vs-correct chart (1–10 against right/wrong), and the units to work on.' },
					{ k: 'C', fresh: true, text: 'The tutor sums it up in three sentences, then one button: “Review these 3 now”.' }
				]
			}
		]
	},
	{
		id: 'insight',
		title: 'Progress and motivation',
		questions: [
			{
				id: 'q27',
				title: 'Insights',
				about: 'Memory, calibration and mistakes for a course.',
				today: 'Memory forecast chart, confidence calibration, recurring mistakes, 30-day activity squares.',
				options: [
					{ k: 'A', fresh: true, text: 'Three big number tiles (recall, cards due this week, calibration) over one forecast chart to the exam.' },
					{ k: 'B', fresh: true, text: '“Your week” as a short story: what went well, what slipped, one thing to do next, with small charts inline.' },
					{ k: 'C', fresh: true, text: 'A heat grid: units down the side, weeks across, each square how well you remember it.' }
				]
			},
			{
				id: 'q28',
				title: 'Streaks and motivation',
				about: 'What keeps you coming back.',
				today: 'No streaks; 30-day activity squares on Insights.',
				options: [
					{ k: 'A', fresh: true, text: 'A streak number with a small flame in the top bar; this week’s seven dots under it on home.' },
					{ k: 'B', fresh: true, text: 'This week with friends: a small board of minutes studied, you highlighted, no shaming of zero.' },
					{ k: 'C', fresh: true, text: 'Gentle: no streaks; one weekly minutes goal as a ring that fills, “3 of 5 hours this week”.' }
				]
			},
			{
				id: 'q29',
				title: 'Exam countdown',
				about: 'How close the exam feels as it gets near.',
				today: 'The exam label and days left in the course top bar.',
				options: [
					{ k: 'A', fresh: true, text: 'A countdown chip in the top bar that warms through the theme’s colours as the day nears (12 days cool, 2 days hot).' },
					{ k: 'B', fresh: true, text: 'Two days out, a full-width banner: “Exam on Thursday. Take a mock exam now”, with the button.' },
					{ k: 'C', fresh: true, text: 'On home, a big countdown ring per course with the days and how ready you are.' }
				]
			}
		]
	},
	{
		id: 'course',
		title: 'Inside a course',
		questions: [
			{
				id: 'q30',
				title: 'Sources',
				about: 'The material a course was built from.',
				today: 'A list of sources with open, add, remove and rebuild the map.',
				options: [
					{ k: 'A', fresh: true, text: 'A grid of source cards with a thumbnail (page, photo, site), kind and how many units it feeds.' },
					{ k: 'B', fresh: true, text: 'Grouped by kind (Documents, Photos, Links) as rows with “used in 4 units” and a quick remove.' },
					{ k: 'C', fresh: true, text: 'Reader: the source open on the left, the units it feeds on the right, passages highlighted where cards came from.' }
				]
			},
			{
				id: 'q31',
				title: 'A unit’s details',
				about: 'What opens when you click a unit on the map.',
				today: 'A drawer over the map with the unit’s details, editable.',
				options: [
					{ k: 'A', fresh: true, text: 'A full page for the unit: what it covers, your recall, its cards, sources, and Learn / Review buttons.' },
					{ k: 'B', fresh: true, text: 'A wider right drawer with tabs: Learn · Cards · Sources · Notes.' },
					{ k: 'C', fresh: true, text: 'A small card that pops up on the map next to the unit: status, recall, Learn, Review, “More”.' }
				]
			},
			{
				id: 'q32',
				title: 'Course settings',
				about: 'Exam, pace, look, privacy and delete.',
				today: 'Course settings in plain words: exam, pace, app look, delete.',
				options: [
					{ k: 'A', fresh: true, text: 'Grouped sections with headings (Exam, Pace, Who can see it, Look, Danger), each setting one line with a hint.' },
					{ k: 'B', fresh: true, text: 'A single column list like phone settings: rows with a value on the right that open a small sheet.' },
					{ k: 'C', fresh: true, text: 'Settings as a sheet from the course name in the top bar, the most used three first.' }
				]
			},
			{
				id: 'q33',
				title: 'Editing a card',
				about: 'Changing a flash card’s front, back and why.',
				today: 'CardEditor: kind, front and back with a live KaTeX preview, why, hint.',
				options: [
					{ k: 'A', fresh: true, text: 'Side by side: plain fields on the left, the card exactly as you will see it on the right.' },
					{ k: 'B', fresh: true, text: 'Edit in place: click the text on the card itself to change it, math renders as you type.' },
					{ k: 'C', fresh: true, text: 'Ask for it: “make this easier” / “add a worked example” chips and a field; omp rewrites the card and shows before and after.' }
				]
			}
		]
	},
	{
		id: 'moments',
		title: 'Moments',
		questions: [
			{
				id: 'q34',
				title: 'Reminders',
				about: 'How CRAM nudges you to study.',
				today: 'No reminders.',
				options: [
					{ k: 'A', fresh: true, text: 'A bell in the top bar with a short inbox: due cards, a friend shared a course, exam in 2 days.' },
					{ k: 'B', fresh: true, text: 'A phone notification at your chosen time (“38 cards, about 20 minutes”) and a weekly email digest.' },
					{ k: 'C', fresh: true, text: 'Quiet: one small “today” badge on the course; nothing pushes you.' }
				]
			},
			{
				id: 'q35',
				title: 'Empty states',
				about: 'What a screen shows when there is nothing yet: no courses, no quizzes, no friends.',
				today: 'Plain empty messages and the first-run intro on home.',
				options: [
					{ k: 'A', fresh: true, text: 'A small dithered illustration, one friendly line and one button.' },
					{ k: 'B', fresh: true, text: 'Just words and a button, centred, no art.' },
					{ k: 'C', fresh: true, text: 'A sample to try: “Try a demo course” opens a ready-made course you can poke at.' }
				]
			},
			{
				id: 'q36',
				title: 'When omp is not connected',
				about: 'AI is off or unreachable. What still works must be clear.',
				today: 'AgentBanner: a calm notice that omp is unavailable.',
				options: [
					{ k: 'A', fresh: true, text: 'A calm banner: “omp isn’t connected. Review, quizzes and pre-baked probes still work.” with Reconnect.' },
					{ k: 'B', fresh: true, text: 'A status dot in the top bar (green, amber, grey) with a popover listing what works right now.' },
					{ k: 'C', fresh: true, text: 'AI-only buttons stay visible but greyed with a lock and “Needs omp”; everything else is normal.' }
				]
			},
			{
				id: 'q37',
				title: 'The first-run tour',
				about: 'Right after you sign in for the first time.',
				today: 'A first-run intro on home with New course embedded.',
				options: [
					{ k: 'A', fresh: true, text: 'Three coach marks over the real screen: “Make a course”, “Your map”, “Begin” — Next / Skip.' },
					{ k: 'B', fresh: true, text: 'Three full-screen slides with big words and a dither picture each, then “Make your first course”.' },
					{ k: 'C', fresh: true, text: 'No tour: one big “Make your first course” and a quieter “Look around a demo course”.' }
				]
			}
		]
	},
	{
		id: 'together',
		title: 'Studying together',
		questions: [
			{
				id: 'q38',
				title: 'Studying with friends live',
				about: 'When a friend is studying the same course right now.',
				today: 'No live presence.',
				options: [
					{ k: 'A', fresh: true, text: 'Faces on the map: a friend’s avatar sits on the unit they are studying now.' },
					{ k: 'B', fresh: true, text: 'A study room: join a friend, a shared 25-minute timer, both your progress bars, a chat strip.' },
					{ k: 'C', fresh: true, text: 'A quiz duel: the same five questions, two scores side by side, a rematch button.' }
				]
			},
			{
				id: 'q39',
				title: 'Finding courses others made',
				about: 'Public courses from friends and your school.',
				today: 'Only share links and .cram files.',
				options: [
					{ k: 'A', fresh: true, text: 'A library grid filtered by school and class: “MATH 251 at TAMUG”, cards with maker, units, how many took it.' },
					{ k: 'B', fresh: true, text: 'Search first: one field, results as rows with maker, similarity to your courses and “Preview”.' },
					{ k: 'C', fresh: true, text: '“Popular in your classes” on home: a row of courses from your school matching what you study.' }
				]
			}
		]
	},
	{
		id: 'mobile',
		title: 'On the phone',
		questions: [
			{
				id: 'q40',
				title: 'A course on the phone',
				about: 'Opening a course on a phone.',
				today: 'The course shell at phone width: top bar, the screen, the nav as a bottom tab bar.',
				options: [
					{ k: 'A', fresh: true, text: 'One thing: what is due today and a huge Begin button; everything else under a “More” sheet.' },
					{ k: 'B', fresh: true, text: 'A bottom tab bar (Today · Map · Tutor · Me) with today’s list on the first tab.' },
					{ k: 'C', fresh: true, text: 'The map as a list: modules you scroll through, units as rows with status dots.' }
				]
			},
			{
				id: 'q41',
				title: 'Review on the phone',
				about: 'A card in your hand.',
				today: 'Today’s review screen at phone width.',
				options: [
					{ k: 'A', fresh: true, text: 'Full screen card; tap to show the answer; swipe left Again, right Good.' },
					{ k: 'B', fresh: true, text: 'The card on top, Again / Good as two big buttons at the bottom within thumb reach.' },
					{ k: 'C', fresh: true, text: 'After the answer, the 1–10 confidence slider under the thumb, then the card slides away.' }
				]
			},
			{
				id: 'q42',
				title: 'The tutor on the phone',
				about: 'Chatting with the tutor on a phone.',
				today: 'The dock as a full-screen layer on phone.',
				options: [
					{ k: 'A', fresh: true, text: 'Full-screen chat with a big hold-to-talk button beside the field.' },
					{ k: 'B', fresh: true, text: 'A sheet over the map you pull up halfway or all the way.' },
					{ k: 'C', fresh: true, text: 'Bubbles with quick reply chips under each tutor message, so you rarely type.' }
				]
			}
		]
	},
	{
		id: 'look',
		title: 'Brand and feel',
		questions: [
			{
				id: 'q43',
				title: 'The logo',
				about: 'The CRAM mark in the top bar and on the sign-in page.',
				today: 'CRAM in Geist Pixel.',
				options: [
					{ k: 'A', fresh: true, text: '“cram!” in Fredoka with the ! in the accent, like rika!.' },
					{ k: 'B', fresh: true, text: 'Keep the pixel CRAM, add a small dithered square mark before it.' },
					{ k: 'C', fresh: true, text: 'A monogram: a rounded square filled with the theme dither and a white “c”.' },
					{ k: 'D', fresh: true, text: 'Lowercase “cram” in Inter 700, the dot of a stylised “!” as a dithered circle.' }
				]
			},
			{
				id: 'q44',
				title: 'Themes',
				about: 'Dusk, Ember and Tide today, dark only.',
				today: 'Three dark palettes (Dusk, Ember, Tide) chosen in settings.',
				options: [
					{ k: 'A', fresh: true, text: 'A light version of today’s look: paper ground, ink panes, the dither in the accent.' },
					{ k: 'B', fresh: true, text: 'A theme picker with big live previews of each palette, more palettes added.' },
					{ k: 'C', fresh: true, text: 'A colour per course: each course tints its own accent and dither.' }
				]
			},
			{
				id: 'q45',
				title: 'Icons',
				about: 'The icon style across the app.',
				today: 'Lucide icons with square line caps at 1.6 stroke.',
				options: [
					{ k: 'A', fresh: true, text: 'Keep today’s line icons.' },
					{ k: 'B', fresh: true, text: 'Softer: rounded line icons at 1.75 stroke, filled when active.' },
					{ k: 'C', fresh: true, text: 'Pixel icons drawn on a 16-pixel grid to match the dither.' }
				]
			}
		]
	},
	{
		id: 'learn',
		title: 'Learning type lab',
		questions: [
			{
				id: 'q46',
				title: 'How the lab finds your learning type',
				about: 'A short onboarding (about three minutes) before your first tutor chat, and from You any time. It tunes six dials the tutor follows: worked example or question first, picture or words leading, why or how first, chunk size, how strict, and explain-back or drill. Not “visual / auditory” matching, which has no evidence; every dial picks between methods that work, and the right pick depends on you.',
				today: 'There is no learning profile: the tutor teaches everyone the same way, set only by the course’s question types and effort.',
				options: [
					{ k: 'A', fresh: true, text: 'Taste test: the chain rule taught four ways side by side (a question first, one worked example, a picture, an analogy). You pick what clicked, then one check question shows what actually stuck, since liking and learning differ.' },
					{ k: 'B', fresh: true, text: 'Would you rather: eight quick pairs as two big cards (“Watch one solved” or “Get a problem first”), keys ← →, the six dials settling live beside them.' },
					{ k: 'C', fresh: true, text: 'Tutor interview: the tutor teaches one tiny idea, changes its style mid-way, and asks “better or worse?” after each change, with reply chips.' },
					{ k: 'D', fresh: true, text: 'Dials lab: the six dials as big sliders, and a tutor message beside them that rewrites itself as you drag.' }
				]
			},
			{
				id: 'q47',
				title: 'Your learning type, revealed',
				about: 'The last screen of the lab: your type, what the tutor will do differently, and how sure the lab is. One of six types (Sparring Partner, Apprentice, Cartographer, Storyteller, Tinkerer, Sprinter), usually with a second one mixed in.',
				today: 'Nothing: there is no result to show.',
				options: [
					{ k: 'A', fresh: true, text: 'A type card: the name and motto big over a dithered emblem, the six dials as bars, “Your tutor will…” with three promises, and Start learning.' },
					{ k: 'B', fresh: true, text: 'A constellation: the six dials as a radar in the theme’s dither, your point among the six types, the nearest two named, and what the taste test measured.' },
					{ k: 'C', fresh: true, text: 'A letter from your tutor: “Here’s how I’ll teach you”, each promise a line you can strike out or change in place.' }
				]
			},
			{
				id: 'q48',
				title: 'Living with your learning type',
				about: 'After the lab: where your type shows, how you change it, and how it keeps itself right.',
				today: 'The tutor dock with no sign of how it teaches you.',
				options: [
					{ k: 'A', fresh: true, text: 'On You: a “How you learn” section with your type card, the six dials to nudge, and Retake the lab.' },
					{ k: 'B', fresh: true, text: 'In the dock: a tutor-mode chip in each chat’s header (“Sparring · strict”), switchable per chat, plus a “Just tell me” escape on any question.' },
					{ k: 'C', fresh: true, text: 'Self-tuning: after a session the tutor asks one question (“Too many questions before the answer?”), and the dial it moves is shown, with Undo.' }
				]
			}
		]
	}
];
