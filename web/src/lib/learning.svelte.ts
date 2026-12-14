/**
 * The learner's learning type, shared by every screen that shows it (You, the tutor's mode chip and tune card): the
 * server's catalog of dials and types (read once) and the profile (null until a dial is set or a type is loaded).
 * Writes go through `patch` so every view follows; `changed` rereads the profile when the server says it changed
 * (the `learningChanged` event, after a patch, a tune or a session the dials learned from).
 */
import { api } from './api/client.ts';
import type { LearningCatalog, LearningPatch, LearningProfile } from './api/bindings.ts';

class LearningStore {
	/** `null` until loaded. */
	catalog = $state<LearningCatalog | null>(null);
	/** The learner's profile; `null` before they set it (or until loaded: see `loaded`). */
	profile = $state<LearningProfile | null>(null);
	loaded = $state(false);
	error = $state('');
	#loading: Promise<void> | null = null;

	/** Reads the catalog and profile once; later calls reuse them (`refresh` rereads the profile). */
	load(): Promise<void> {
		if (this.loaded) return Promise.resolve();
		this.#loading ??= Promise.all([api.learningCatalog(), api.learning()])
			.then(([catalog, profile]) => {
				this.catalog = catalog;
				this.profile = profile;
				this.loaded = true;
				this.error = '';
			})
			.catch((e: unknown) => {
				this.error = e instanceof Error ? e.message : String(e);
			})
			.finally(() => (this.#loading = null));
		return this.#loading;
	}

	async refresh(): Promise<void> {
		try {
			this.profile = await api.learning();
			this.error = '';
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
		}
	}

	/** The server said the profile changed: reread it if anyone has read it. */
	changed(): void {
		if (this.loaded) void this.refresh();
	}

	set(p: LearningProfile): void {
		this.profile = p;
	}

	async patch(body: LearningPatch): Promise<LearningProfile> {
		const p = await api.patchLearning(body);
		this.profile = p;
		return p;
	}
}

export const learning = new LearningStore();
