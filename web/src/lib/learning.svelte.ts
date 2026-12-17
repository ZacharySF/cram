/**
 * How the learner learns, shared by every screen that shows it (You, the tutor's style chip, the app-wide text size):
 * the server's catalog of recipes, styles and comfort settings (read once), the profile (null until a recipe is
 * picked), and the one recipe switch CRAM suggests now. Writes go through `patch` and `answer` so every view follows;
 * `changed` rereads when the server says it changed (the `learningChanged` event). `folded`: How you learn on You
 * shows one line, remembered on this computer.
 */
import { api } from './api/client.ts';
import type { LearningCatalog, LearningPatch, LearningProfile, RecipeSuggestion, SuggestionKind } from './api/bindings.ts';

const FOLD_KEY = 'cram.learning.folded';

class LearningStore {
	/** `null` until loaded. */
	catalog = $state<LearningCatalog | null>(null);
	/** The learner's profile; `null` before they pick a recipe (or until loaded: see `loaded`). */
	profile = $state<LearningProfile | null>(null);
	suggestion = $state<RecipeSuggestion | null>(null);
	loaded = $state(false);
	error = $state('');
	folded = $state(typeof localStorage !== 'undefined' && localStorage.getItem(FOLD_KEY) === '1');
	#loading: Promise<void> | null = null;

	/** Reads the catalog, profile and suggestion once; later calls reuse them (`refresh` rereads the last two). */
	load(): Promise<void> {
		if (this.loaded) return Promise.resolve();
		this.#loading ??= Promise.all([api.learningCatalog(), api.learning(), api.learningSuggestion()])
			.then(([catalog, profile, suggestion]) => {
				this.catalog = catalog;
				this.profile = profile;
				this.suggestion = suggestion;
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
			[this.profile, this.suggestion] = await Promise.all([api.learning(), api.learningSuggestion()]);
			this.error = '';
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
		}
	}

	/** The server said the profile changed: reread it if anyone has read it. */
	changed(): void {
		if (this.loaded) void this.refresh();
	}

	async patch(body: LearningPatch): Promise<LearningProfile> {
		const p = await api.patchLearning(body);
		this.profile = p;
		this.suggestion = await api.learningSuggestion();
		return p;
	}

	/** Switch to the suggested recipe, or Keep (that suggestion stays quiet for two weeks). */
	async answer(kind: SuggestionKind, change: boolean): Promise<void> {
		this.profile = await api.answerSuggestion({ kind, switch: change });
		this.suggestion = await api.learningSuggestion();
	}

	fold(v: boolean): void {
		this.folded = v;
		localStorage.setItem(FOLD_KEY, v ? '1' : '0');
	}
}

export const learning = new LearningStore();
