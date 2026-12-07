/**
 * The typed client: one method per route of the HTTP API (docs/architecture.md), plus the live event stream. The
 * real implementation talks to `cram` over `/api`; in development `?fixture=1` (or `VITE_FIXTURE=1`) swaps in the
 * in-memory demo course from fixture.ts behind the same interface. Every non-2xx response becomes a thrown `Error`
 * carrying the server's `ApiError.message`.
 */
import type {
	AgentInfo,
	Answer,
	AnswerInput,
	ApiError,
	BranchChat,
	Card,
	CardInput,
	CardPatch,
	Chat,
	ChatMessage,
	ChatPatch,
	CheckRequest,
	CheckResult,
	Course,
	CourseGraph,
	CoursePatch,
	DayOverride,
	Event,
	GradeInput,
	GradeResult,
	Insights,
	NewChat,
	NewCourse,
	Plan,
	Prereq,
	Quiz,
	QuizConfig,
	ReviewQuery,
	ReviewQueue,
	SendMessage,
	Source,
	SourceKind,
	Unit,
	UnitInput,
	UnitPatch,
	WidgetReply
} from './bindings.ts';

export type StreamState = 'connecting' | 'open' | 'retrying';

export type Upload = { file: File; kind: SourceKind };

export interface Api {
	agent(): Promise<AgentInfo>;
	courses(): Promise<Course[]>;
	createCourse(body: NewCourse): Promise<Course>;
	patchCourse(id: string, body: CoursePatch): Promise<Course>;
	deleteCourse(id: string): Promise<void>;
	graph(courseId: string): Promise<CourseGraph>;
	uploadSources(courseId: string, files: Upload[]): Promise<Source[]>;
	sourceUrl(id: string): string;
	deleteSource(id: string): Promise<void>;
	build(courseId: string, instructions: string): Promise<Chat>;
	createUnit(courseId: string, body: UnitInput): Promise<Unit>;
	patchUnit(id: string, body: UnitPatch): Promise<Unit>;
	deleteUnit(id: string): Promise<void>;
	startUnit(id: string): Promise<Unit>;
	addPrereq(body: Prereq): Promise<void>;
	removePrereq(body: Prereq): Promise<void>;
	cards(courseId: string, unitId?: string): Promise<Card[]>;
	createCard(body: CardInput): Promise<Card>;
	patchCard(id: string, body: CardPatch): Promise<Card>;
	deleteCard(id: string): Promise<void>;
	reviewQueue(body: ReviewQuery): Promise<ReviewQueue>;
	grade(body: GradeInput): Promise<GradeResult>;
	check(body: CheckRequest): Promise<CheckResult>;
	quizzes(courseId: string): Promise<Quiz[]>;
	createQuiz(courseId: string, body: QuizConfig): Promise<Quiz>;
	quiz(id: string): Promise<Quiz>;
	startQuiz(id: string): Promise<Quiz>;
	answer(quizId: string, body: AnswerInput): Promise<Answer>;
	finishQuiz(id: string): Promise<Quiz>;
	deleteQuiz(id: string): Promise<void>;
	plan(courseId: string): Promise<Plan>;
	setOverrides(courseId: string, body: DayOverride[]): Promise<Plan>;
	insights(courseId: string): Promise<Insights>;
	chats(courseId: string): Promise<Chat[]>;
	createChat(body: NewChat): Promise<Chat>;
	patchChat(id: string, body: ChatPatch): Promise<Chat>;
	deleteChat(id: string): Promise<void>;
	messages(chatId: string): Promise<ChatMessage[]>;
	send(chatId: string, body: SendMessage): Promise<void>;
	stop(chatId: string): Promise<void>;
	branch(chatId: string, body: BranchChat): Promise<Chat>;
	replyWidget(widgetId: string, body: WidgetReply): Promise<void>;
	/** Opens the live stream; returns a function that closes it. */
	subscribe(onEvent: (e: Event) => void, onState: (s: StreamState) => void): () => void;
}

const BASE = '/api';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
	let res: Response;
	try {
		res = await fetch(BASE + path, {
			method,
			headers: body === undefined || body instanceof FormData ? undefined : { 'content-type': 'application/json' },
			body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body)
		});
	} catch {
		throw new Error('Can’t reach CRAM. Is `cram` still running?');
	}
	if (!res.ok) {
		let message = `${res.status} ${res.statusText}`.trim();
		try {
			const err = (await res.json()) as ApiError;
			if (err && typeof err.message === 'string' && err.message) message = err.message;
		} catch {
			// not JSON: keep the status line
		}
		throw new Error(message);
	}
	if (res.status === 204 || res.status === 202) return undefined as T;
	const text = await res.text();
	return (text ? JSON.parse(text) : undefined) as T;
}

const enc = encodeURIComponent;

function sse(onEvent: (e: Event) => void, onState: (s: StreamState) => void): () => void {
	let source: EventSource | undefined;
	let timer: number | undefined;
	let delay = 500;
	let closed = false;
	const open = () => {
		if (closed) return;
		onState('connecting');
		source = new EventSource(`${BASE}/events`);
		source.onopen = () => {
			delay = 500;
			onState('open');
		};
		source.onmessage = (m: MessageEvent<string>) => {
			try {
				onEvent(JSON.parse(m.data) as Event);
			} catch {
				// a malformed line is skipped; the next event or refetch repairs the view
			}
		};
		source.onerror = () => {
			source?.close();
			if (closed) return;
			onState('retrying');
			timer = window.setTimeout(open, delay);
			delay = Math.min(15000, delay * 2);
		};
	};
	open();
	return () => {
		closed = true;
		clearTimeout(timer);
		source?.close();
	};
}

export const http: Api = {
	agent: () => call('GET', '/agent'),
	courses: () => call('GET', '/courses'),
	createCourse: (b) => call('POST', '/courses', b),
	patchCourse: (id, b) => call('PATCH', `/courses/${enc(id)}`, b),
	deleteCourse: (id) => call('DELETE', `/courses/${enc(id)}`),
	graph: (id) => call('GET', `/courses/${enc(id)}/graph`),
	async uploadSources(courseId, files) {
		// one request per kind: the route takes one optional `kind` for every file in it
		const byKind = new Map<SourceKind, File[]>();
		for (const f of files) byKind.set(f.kind, [...(byKind.get(f.kind) ?? []), f.file]);
		const out: Source[] = [];
		for (const [kind, list] of byKind) {
			const form = new FormData();
			for (const f of list) form.append('file', f, f.name);
			form.append('kind', kind);
			out.push(...(await call<Source[]>('POST', `/courses/${enc(courseId)}/sources`, form)));
		}
		return out;
	},
	sourceUrl: (id) => `${BASE}/sources/${enc(id)}/file`,
	deleteSource: (id) => call('DELETE', `/sources/${enc(id)}`),
	build: (courseId, instructions) => call('POST', `/courses/${enc(courseId)}/build`, { instructions }),
	createUnit: (courseId, b) => call('POST', `/courses/${enc(courseId)}/units`, b),
	patchUnit: (id, b) => call('PATCH', `/units/${enc(id)}`, b),
	deleteUnit: (id) => call('DELETE', `/units/${enc(id)}`),
	startUnit: (id) => call('POST', `/units/${enc(id)}/start`),
	addPrereq: (b) => call('POST', '/prereqs', b),
	removePrereq: (b) => call('DELETE', '/prereqs', b),
	cards: (courseId, unitId) => call('GET', `/courses/${enc(courseId)}/cards${unitId ? `?unit=${enc(unitId)}` : ''}`),
	createCard: (b) => call('POST', '/cards', b),
	patchCard: (id, b) => call('PATCH', `/cards/${enc(id)}`, b),
	deleteCard: (id) => call('DELETE', `/cards/${enc(id)}`),
	reviewQueue: (b) => call('POST', '/review/queue', b),
	grade: (b) => call('POST', '/review/grade', b),
	check: (b) => call('POST', '/review/check', b),
	quizzes: (courseId) => call('GET', `/courses/${enc(courseId)}/quizzes`),
	createQuiz: (courseId, b) => call('POST', `/courses/${enc(courseId)}/quizzes`, b),
	quiz: (id) => call('GET', `/quizzes/${enc(id)}`),
	startQuiz: (id) => call('POST', `/quizzes/${enc(id)}/start`),
	answer: (id, b) => call('POST', `/quizzes/${enc(id)}/answer`, b),
	finishQuiz: (id) => call('POST', `/quizzes/${enc(id)}/finish`),
	deleteQuiz: (id) => call('DELETE', `/quizzes/${enc(id)}`),
	plan: (courseId) => call('GET', `/courses/${enc(courseId)}/plan`),
	setOverrides: (courseId, b) => call('PUT', `/courses/${enc(courseId)}/overrides`, b),
	insights: (courseId) => call('GET', `/courses/${enc(courseId)}/insights`),
	chats: (courseId) => call('GET', `/courses/${enc(courseId)}/chats`),
	createChat: (b) => call('POST', '/chats', b),
	patchChat: (id, b) => call('PATCH', `/chats/${enc(id)}`, b),
	deleteChat: (id) => call('DELETE', `/chats/${enc(id)}`),
	messages: (chatId) => call('GET', `/chats/${enc(chatId)}/messages`),
	send: (chatId, b) => call('POST', `/chats/${enc(chatId)}/messages`, b),
	stop: (chatId) => call('POST', `/chats/${enc(chatId)}/stop`),
	branch: (chatId, b) => call('POST', `/chats/${enc(chatId)}/branch`, b),
	replyWidget: (widgetId, b) => call('POST', `/widgets/${enc(widgetId)}/reply`, b),
	subscribe: sse
};

/** The active implementation (a live binding: `boot` may swap in the fixture before the first render). */
export let api: Api = http;
/** True when the demo course is showing instead of the real server. */
export let demo = false;

function wantsFixture(): boolean {
	if (!import.meta.env.DEV) return false;
	if (import.meta.env.VITE_FIXTURE === '1') return true;
	const q = new URLSearchParams(location.search).get('fixture');
	if (q === '1') sessionStorage.setItem('cram.fixture', '1');
	if (q === '0') sessionStorage.removeItem('cram.fixture');
	return sessionStorage.getItem('cram.fixture') === '1';
}

let booted = false;
export async function boot(): Promise<void> {
	if (booted) return;
	booted = true;
	if (import.meta.env.DEV && wantsFixture()) {
		// dynamic on purpose: the demo data only loads when asked for, and production builds never reach this branch
		const { createFixture } = await import('./fixture.ts');
		api = createFixture();
		demo = true;
	}
}
