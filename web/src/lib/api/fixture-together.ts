/**
 * The demo's study room: the same routes as the server's `/api/together/*`, with Marcus on the other end. Start a
 * room and he joins a moment later, reviews alongside you and answers in the chat now and then; join with any
 * well-formed invite and you're in his room. Duels take five multiple-choice questions from a quiz (or your cards)
 * and Marcus answers them at his own pace, about four in five right. Grading, like the server's, is by choice index.
 */
import type { Api } from './client.ts';
import type { Card, Course, DuelView, Event, Question, Quiz, RoomMember, RoomView, TogetherState } from './bindings.ts';

type Together = Pick<
	Api,
	'together' | 'roomAddresses' | 'hostRoom' | 'joinRoom' | 'leaveRoom' | 'roomProgress' | 'roomSay' | 'roomTimer' | 'startDuel' | 'rematch' | 'duelAnswer'
>;

type Item = { kind: Question['kind']; prompt: string; choices: string[]; answer: number };

const ME = 'm_me';
const MARCUS: RoomMember = { id: 'm_marcus', name: 'Marcus Webb', picture: '', host: false, online: true, done: 0, total: 0, course: '' };
const CODE = 'K7QM4XPA';
const MINUTE = 60_000;
const REPLIES = ['same, this one keeps getting me', 'ok 5 more then break?', 'nice', 'how many do you have left?', 'haha yes'];

const shuffle = <T>(v: T[]): T[] => {
	for (let i = v.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[v[i], v[j]] = [v[j], v[i]];
	}
	return v;
};

/** A quiz's multiple-choice questions, or cards turned into four-choice ones (as the server builds them). */
function pool(quiz: Quiz | undefined, cards: Card[]): Item[] {
	if (quiz)
		return quiz.questions
			.filter((q) => (q.kind === 'mcq' || q.kind === 'trueFalse') && /^\s*\d+\s*$/.test(q.answer) && Number(q.answer) < q.choices.length)
			.map((q) => ({ kind: q.kind, prompt: q.prompt, choices: q.choices, answer: Number(q.answer) }));
	const seen = new Set<string>();
	const usable = cards.filter((c) => c.kind === 'basic' && !c.suspended && c.back.trim() && c.back.length <= 160 && !seen.has(c.back.trim().toLowerCase()) && seen.add(c.back.trim().toLowerCase()));
	if (usable.length < 5) return [];
	return usable.map((c) => {
		const others = shuffle(usable.filter((o) => o.id !== c.id)).sort((a, b) => Number(a.unitId !== c.unitId) - Number(b.unitId !== c.unitId));
		return { kind: 'mcq' as const, prompt: c.front, choices: [c.back, ...others.slice(0, 3).map((o) => o.back)], answer: 0 };
	});
}

/** `cardsOf` lists a course's cards; `home` is the course Marcus's room is about when you join his. */
export function createTogether(emit: (e: Event) => void, course: (id: string) => Course, quizzes: () => Quiz[], cardsOf: (courseId: string) => Card[], home: () => Course): Together {
	let state: TogetherState = { role: 'none', room: null, invite: null, notice: '' };
	let duel: { round: number; title: string; pool: Item[]; questions: Item[]; picks: Record<string, (number | null)[]> } | null = null;
	const timers: number[] = [];
	const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
	const stopAll = () => timers.splice(0).forEach((t) => clearTimeout(t));

	const view = (): RoomView => state.room!;
	const duelView = (): DuelView | null => {
		if (!duel) return null;
		const d = duel;
		const finished = Object.values(d.picks).every((p) => p.every((x) => x !== null));
		return {
			round: d.round,
			title: d.title,
			finished,
			questions: d.questions.map((q) => ({ kind: q.kind, prompt: q.prompt, choices: q.choices, answer: finished ? q.answer : null })),
			players: view().members.map((m) => {
				const picks = d.picks[m.id] ?? [];
				const marks = picks.map((p, i) => p === d.questions[i].answer);
				return {
					member: m.id,
					name: m.name,
					answered: picks.filter((p) => p !== null).length,
					picks: finished || m.id === ME ? picks : [],
					marks: finished ? marks : [],
					score: finished ? marks.filter(Boolean).length : null
				};
			})
		};
	};
	const changed = () => {
		if (state.room) state.room = { ...state.room, duel: duelView(), at: Date.now() };
		emit({ type: 'togetherChanged', together: structuredClone(state) });
	};
	const member = (id: string) => view().members.find((m) => m.id === id)!;
	const say = (from: string, text: string) => {
		const r = view();
		r.chat = [...r.chat, { id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, from, name: member(from).name, text, at: Date.now() }].slice(-50);
	};
	// Marcus reviews his own cards: one more every few seconds
	const marcusReviews = () => {
		const m = member(MARCUS.id);
		if (!m) return;
		m.total ||= 30;
		m.course ||= view().courseTitle;
		if (m.done < m.total) m.done++;
		changed();
		later(6000, marcusReviews);
	};
	const deal = (title: string, items: Item[]) => {
		const questions = shuffle([...items])
			.slice(0, 5)
			.map((q) => {
				if (q.kind !== 'mcq') return q;
				const order = shuffle(q.choices.map((_, i) => i));
				return { ...q, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer) };
			});
		duel = { round: (duel?.round ?? 0) + 1, title, pool: items, questions, picks: Object.fromEntries(view().members.map((m) => [m.id, Array(5).fill(null)])) };
		const round = duel.round;
		// Marcus answers one every couple of seconds, about four in five right
		questions.forEach((q, i) =>
			later(1800 * (i + 1), () => {
				if (!duel || duel.round !== round) return;
				duel.picks[MARCUS.id][i] = Math.random() < 0.8 ? q.answer : (q.answer + 1) % q.choices.length;
				changed();
			})
		);
	};
	const fresh = (courseId: string, courseTitle: string, members: RoomMember[]): RoomView => ({
		courseId,
		courseTitle,
		me: ME,
		members,
		timer: { minutes: 25, leftMs: 25 * MINUTE, runningSince: null },
		chat: [],
		duel: null,
		ended: false,
		at: Date.now()
	});
	const live = () => {
		if (!state.room || state.room.ended) throw new Error('You’re not in a room.');
	};
	const hostOnly = () => {
		live();
		if (state.role !== 'host') throw new Error('Only the person who started the room can do that.');
	};

	return {
		async together() {
			return structuredClone(state);
		},
		async roomAddresses() {
			return [
				{ ip: '100.101.102.103', kind: 'tailscale' },
				{ ip: '192.168.1.23', kind: 'lan' }
			];
		},
		async hostRoom(b) {
			if (state.room && !state.room.ended) throw new Error('You’re already in a room. Leave it first.');
			if (!b.addresses.length) throw new Error('Pick at least one address for your friend to reach the room on.');
			const c = course(b.courseId);
			const me: RoomMember = { id: ME, name: 'You', picture: '', host: true, online: true, done: 0, total: 0, course: '' };
			state = {
				role: 'host',
				room: fresh(c.id, c.title, [me]),
				invite: {
					code: CODE,
					port: 7400,
					links: b.addresses.map((ip) => ({ kind: ip.startsWith('100.') ? 'tailscale' : 'lan', addr: `${ip}:7400`, url: `cram-room://${ip}:7400/${CODE}` }))
				},
				notice: ''
			};
			later(1500, () => {
				view().members.push({ ...MARCUS });
				view().timer = { minutes: 25, leftMs: 25 * MINUTE, runningSince: Date.now() };
				say(MARCUS.id, 'hey! ready when you are');
				changed();
				later(4000, marcusReviews);
			});
			return structuredClone(state);
		},
		async joinRoom(b) {
			if (state.room && !state.room.ended) throw new Error('You’re already in a room. Leave it first.');
			if (!/^\s*(cram-room:\/\/\S+:\d+\/[A-Z0-9-]{8,9}\/?|\S+:\d+\s+[A-Z0-9 -]{8,10})\s*$/i.test(b.invite))
				throw new Error('Paste the whole invite: cram-room://address:port/CODE, or the address and the code.');
			const c = home();
			state = {
				role: 'guest',
				room: fresh(c.id, c.title, [
					{ ...MARCUS, host: true },
					{ id: ME, name: 'You', picture: '', host: false, online: true, done: 0, total: 0, course: '' }
				]),
				invite: null,
				notice: ''
			};
			view().timer.runningSince = Date.now() - 6 * MINUTE;
			later(3000, marcusReviews);
			changed();
			return structuredClone(state);
		},
		async leaveRoom() {
			stopAll();
			duel = null;
			state = { role: 'none', room: null, invite: null, notice: '' };
			changed();
			return structuredClone(state);
		},
		async roomProgress(b) {
			live();
			Object.assign(member(ME), { done: Math.min(b.done, b.total), total: b.total, course: b.course });
			changed();
		},
		async roomSay(b) {
			live();
			const text = b.text.trim();
			if (!text) throw new Error('Say something first.');
			if (text.length > 280) throw new Error('Keep it under 280 characters.');
			say(ME, text);
			changed();
			if (member(MARCUS.id))
				later(2200, () => {
					if (!state.room || state.room.ended) return;
					say(MARCUS.id, REPLIES[Math.floor(Math.random() * REPLIES.length)]);
					changed();
				});
		},
		async roomTimer(b) {
			hostOnly();
			const t = view().timer;
			const left = t.runningSince === null ? t.leftMs : Math.max(0, t.leftMs - (Date.now() - t.runningSince));
			if (b.action === 'pause') view().timer = { ...t, leftMs: left, runningSince: null };
			else if (b.action === 'start') view().timer = { ...t, leftMs: left || t.minutes * MINUTE, runningSince: Date.now() };
			else {
				const minutes = Math.min(180, Math.max(1, b.minutes ?? t.minutes));
				view().timer = { minutes, leftMs: minutes * MINUTE, runningSince: Date.now() };
			}
			changed();
			return structuredClone(state);
		},
		async startDuel(b) {
			hostOnly();
			if (view().members.length < 2) throw new Error('A duel needs a friend in the room. Share the invite first.');
			const quiz = b.quizId ? quizzes().find((q) => q.id === b.quizId && q.courseId === b.courseId) : undefined;
			if (b.quizId && !quiz) throw new Error('Quiz not found');
			const items = pool(quiz, cardsOf(b.courseId));
			if (items.length < 5)
				throw new Error(
					quiz
						? `“${quiz.title}” has ${items.length || 'no'} multiple-choice question${items.length === 1 ? '' : 's'}; a duel needs 5. Pick another quiz, or five from your cards.`
						: 'Your cards here don’t make five multiple-choice questions yet: it takes five question-and-answer cards with short, different answers. Pick a quiz instead.'
				);
			deal(quiz?.title ?? 'Five from my cards', items);
			changed();
			return structuredClone(state);
		},
		async rematch() {
			hostOnly();
			if (!duel) throw new Error('There’s no duel to play again.');
			deal(duel.title, duel.pool);
			changed();
			return structuredClone(state);
		},
		async duelAnswer(b) {
			live();
			if (!duel || duel.round !== b.round) throw new Error('That duel is over; a new one has started.');
			const picks = duel.picks[ME];
			if (!picks || b.index >= 5 || b.choice >= duel.questions[b.index].choices.length) throw new Error('There’s no such question.');
			if (picks[b.index] !== null && picks[b.index] !== b.choice) throw new Error('You already answered that one.');
			picks[b.index] = b.choice;
			changed();
		}
	};
}
