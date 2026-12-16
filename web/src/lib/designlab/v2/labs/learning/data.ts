// Fake but realistic data shared by the "How you learn" mocks: the study recipes and bits of his real courses.

export type Recipe = { id: string; name: string; tag: string; steps: string[]; note: string; minutes: number };

/** The research's eight recipes; every one keeps some retrieval and spacing. */
export const RECIPES: Recipe[] = [
	{ id: 'deep', name: 'Deep notes', tag: 'read deep, prove it', steps: ['In-depth notes', 'Quiz', 'Fix mistakes', 'Level up'], note: 'No flashcards: misses come back as quiz questions.', minutes: 45 },
	{ id: 'quiz', name: 'Quiz first', tag: 'test, then teach', steps: ['Quiz', 'Learn the misses', 'Re-quiz, new angle'], note: 'Only teaches what you got wrong.', minutes: 25 },
	{ id: 'show', name: 'Show me, then let me', tag: 'watch, then do', steps: ['Solved example', 'Half-solved', 'Your turn', 'Checkpoint'], note: 'The default.', minutes: 30 },
	{ id: 'socratic', name: 'Socratic sparring', tag: 'questions only', steps: ['Check-in', 'One question at a time', 'Surprise review', 'Mixed test'], note: 'The Jane Street loop.', minutes: 35 },
	{ id: 'cards', name: 'Flashcard heavy', tag: 'little and often', steps: ['Short lesson', 'Cards', 'Daily review', 'Weekly quiz'], note: 'Cards from everything.', minutes: 15 },
	{ id: 'cram', name: 'Last-minute cram', tag: 'exam is close', steps: ['High-yield once-over', 'Mock exam', 'Sure-but-wrong first'], note: 'For the last few days.', minutes: 60 },
	{ id: 'solo', name: 'Solo, no chat', tag: 'just the material', steps: ['Notes', 'Quiz', 'Review'], note: 'The tutor only when you press Ask.', minutes: 30 },
	{ id: 'ladder', name: 'Problem ladder', tag: 'step by step up', steps: ['Easy problem', 'Harder', 'Harder', 'Exam-level'], note: 'Hints on tap.', minutes: 30 }
];

export const recipe = (id: string): Recipe => RECIPES.find((r) => r.id === id) ?? RECIPES[0];

export const UNIT = { course: 'MATH 151', unit: 'Implicit differentiation' };

export const RULES = ['Always show a picture first', 'Define every term the first time', 'Use C++17', 'Blunt feedback, no flattery'];

export const COMFORT = ['Read it to me', 'Bigger text', 'Short bursts', 'Calm mode', 'Simpler English'];

/** A pager label list, etam style: 01 Exam · 02 · 03 … */
export const pad = (n: number) => String(n + 1).padStart(2, '0');

export const CAT = { yes: ' /\\_/\\\n( ^.^ )\n > ^ <', no: ' /\\_/\\\n( -.- )\n > ^ <', think: ' /\\_/\\\n( o.o )\n > ^ <', sleep: '  /\\_/\\\n ( -.- )  z\n  > ^ <  z\n /     \\' };
