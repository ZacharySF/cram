// Serves the share service's real share page (share/src/pages.ts) for the demo course, MATH 251 as the web
// fixture shares it, so the README's share page screenshot needs no Worker, R2 or real course:
//   bun docs/screenshots/share-page.ts      →  http://127.0.0.1:5291/s/h7q2w9xk3m
import { sharePage } from '../../share/src/pages.ts';

const DAY = 86_400_000;
const PORT = 5291;
const ID = 'h7q2w9xk3m';
const origin = 'https://cram.songseeker.cc';
const publicDir = new URL('../../share/public/', import.meta.url);
const today = new Date();
today.setHours(0, 0, 0, 0);

const meta = {
	revision: 2,
	updatedAt: Date.now() - 3 * DAY - 4 * 3_600_000,
	tokenHash: '',
	bytes: 52_224,
	exam: { label: 'Final exam', at: today.getTime() + 11 * DAY + 8 * 3_600_000 },
	manifest: {
		format: 'cram-course' as const,
		version: 2 as const,
		revision: 2,
		title: 'MATH 251',
		subject: 'Calculus III, Engineering Mathematics',
		author: 'Michael',
		note: 'Chapters 12–16 for the Fall 26 final, the way Prof. Lee teaches them.',
		createdAt: Date.now() - 22 * DAY,
		counts: { units: 13, cards: 15, quizzes: 0, sources: 0, chats: 0 },
		includes: { quizzes: true, sources: false, chats: false, examDate: true },
		modules: ['Vectors and space', 'Vector functions', 'Partial derivatives', 'Multiple integrals', 'Vector calculus']
	}
};

Bun.serve({
	port: PORT,
	hostname: '127.0.0.1',
	async fetch(req) {
		const path = new URL(req.url).pathname;
		if (path === `/s/${ID}`) return sharePage(origin, ID, meta as Parameters<typeof sharePage>[2]);
		const file = Bun.file(new URL(`.${path}`, publicDir));
		return (await file.exists()) ? new Response(file) : new Response('Not here', { status: 404 });
	}
});
console.log(`http://127.0.0.1:${PORT}/s/${ID}`);
