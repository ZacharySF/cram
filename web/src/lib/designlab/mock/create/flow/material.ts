/** The new course every create mock (q9–q11) builds, and the material dropped into it. */
export const NEW_COURSE = { code: 'MATH 251', title: 'Engineering Mathematics III', exam: 'Exam 2', examDay: 'Dec 20', examWords: 'Sun, Dec 20 · 12 days', days: 12, minutes: 45 };

export type MaterialKind = 'doc' | 'photo' | 'link';
export type MaterialStatus = 'ready' | 'reading' | 'failed';
export type Material = { name: string; kind: MaterialKind; meta: string; status: MaterialStatus; note?: string };

export const MATERIAL: Material[] = [
	{ name: 'Lecture 7 slides.pdf', kind: 'doc', meta: 'PDF · 38 pages', status: 'ready' },
	{ name: 'Notes p.12.jpg', kind: 'photo', meta: 'Photo · from your phone', status: 'reading' },
	{ name: 'khanacademy.org — Multivariable chain rule', kind: 'link', meta: 'Link · article and video', status: 'ready' },
	{ name: 'Syllabus.docx', kind: 'doc', meta: 'Word · 2 pages', status: 'failed', note: 'Couldn’t open it. Try saving it as a PDF.' }
];

/** Example YouTube results omp would pick for the course; the thumbnails are dithered blocks. */
export const VIDEOS = [
	{ title: 'The multivariable chain rule', length: '6:12', ramp: 'up' as const },
	{ title: 'Partial derivatives, visually', length: '4:48', ramp: 'right' as const },
	{ title: 'Gradient in 5 minutes', length: '5:03', ramp: 'center' as const }
];

/** What the builder proposes in q9 C: the first units it would make. */
export const PROPOSED_UNITS = ['Vectors & the dot product', 'Lines & planes', 'Partial derivatives', 'Chain rule', 'Gradient', 'Lagrange multipliers'];
