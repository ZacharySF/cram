/* What the build and phone mocks draw: the seven files omp reads for MATH 251 and how far the build has got. */

export const FILES = [
	{ name: 'MATH 251 syllabus.pdf', kind: 'Syllabus', size: '220 KB' },
	{ name: 'Stewart ch. 12–16.pdf', kind: 'Textbook', size: '18.4 MB' },
	{ name: 'Slides weeks 1–5.pdf', kind: 'Slides', size: '6.1 MB' },
	{ name: 'Slides weeks 6–9.pdf', kind: 'Slides', size: '5.3 MB' },
	{ name: 'Exam 1, fall 2025.pdf', kind: 'Past exam', size: '640 KB' },
	{ name: 'Notes page 1.jpg', kind: 'Notes', size: '2.2 MB' },
	{ name: 'Notes page 2.jpg', kind: 'Notes', size: '2.0 MB' }
] as const;

/** Units found so far, in the order omp found them; the last one just appeared. */
export const FOUND = ['u1', 'u2', 'u3', 'u4', 'u6', 'u7'];
export const JUST = ['u7'];
/** The slot omp is filling next. */
export const NEXT = 'u8';
