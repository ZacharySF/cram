/*
 * The design lab's answers on screen and on disk. Every change is kept at once: mirrored to localStorage and sent
 * whole to `PUT /api/lab/responses` (cram-server writes `<data>/design-lab/responses.json`, which the coding agent
 * reads). One request is in flight at a time and the newest answers follow it. While the server is away the mirror
 * holds them and a retry keeps trying; whatever was clicked meanwhile is merged with the server's copy, never laid
 * over it whole (answers.ts `merge`).
 */
import type { LabAnswer, LabResponses } from '../../api/bindings.ts';
import { emptyResponses, merge } from './answers.ts';

const MIRROR = 'cram.design-lab.responses';
const URL = '/api/lab/responses';
const RETRY_MS = 4000;

export type SaveState = 'loading' | 'saving' | 'saved' | 'away';

function readMirror(): LabResponses | null {
	try {
		const raw = localStorage.getItem(MIRROR);
		const doc = raw ? (JSON.parse(raw) as LabResponses) : null;
		return doc && typeof doc.updatedAt === 'number' && doc.answers && typeof doc.answers === 'object' ? doc : null;
	} catch {
		return null;
	}
}

function writeMirror(doc: LabResponses) {
	try {
		localStorage.setItem(MIRROR, JSON.stringify(doc));
	} catch {
		// storage full or blocked: the server copy is the record
	}
}

async function send(method: 'GET' | 'PUT', body?: LabResponses): Promise<LabResponses> {
	const res = await fetch(URL, {
		method,
		headers: body ? { 'content-type': 'application/json' } : undefined,
		body: body ? JSON.stringify(body) : undefined
	});
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return (await res.json()) as LabResponses;
}

class LabStore {
	doc = $state<LabResponses>(emptyResponses());
	status = $state<SaveState>('loading');
	#flying = false;
	#again = false;
	#retry = 0;
	/** The server's copy has been merged in; until then a save first fetches it. */
	#synced = false;

	async load() {
		const server = await send('GET').catch(() => null);
		const { use, resave } = merge(server, readMirror());
		this.doc = use;
		this.#synced = !!server;
		if (resave || !server) void this.#flush();
		else this.status = 'saved';
	}

	/** Changes one answer through `change(answer, now)` and keeps it. */
	answer(key: string, change: (a: LabAnswer | undefined, at: number) => LabAnswer) {
		const now = Date.now();
		this.doc.answers[key] = change(this.doc.answers[key], now);
		this.#keep(now);
	}

	setDone(done: boolean) {
		this.doc.done = done;
		this.#keep(Date.now());
	}

	#keep(now: number) {
		this.doc.updatedAt = Math.max(now, this.doc.updatedAt + 1);
		writeMirror($state.snapshot(this.doc));
		void this.#flush();
	}

	async #flush() {
		window.clearTimeout(this.#retry);
		if (this.#flying) {
			this.#again = true;
			return;
		}
		this.#flying = true;
		this.status = 'saving';
		try {
			if (!this.#synced) {
				const server = await send('GET');
				this.doc = merge(server, $state.snapshot(this.doc)).use;
				this.#synced = true;
			}
			const saved = await send('PUT', $state.snapshot(this.doc));
			if (!this.#again) {
				this.doc.updatedAt = saved.updatedAt;
				writeMirror(saved);
			}
			this.status = 'saved';
		} catch {
			this.status = 'away';
			this.#retry = window.setTimeout(() => void this.#flush(), RETRY_MS);
		} finally {
			this.#flying = false;
		}
		if (this.#again) {
			this.#again = false;
			void this.#flush();
		}
	}
}

export const lab = new LabStore();
