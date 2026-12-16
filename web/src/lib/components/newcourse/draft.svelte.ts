import type { CardKind, Effort, Heard, SourceKind, Videos, Visibility } from '#lib/api/bindings.ts';
import { api } from '#lib/api/client.ts';
import { message } from '#lib/api/events.svelte.ts';
import { DAY, toDateInput } from '#lib/format.ts';
import { guessKind } from '#lib/model.ts';
import { pastedName } from './pasted.ts';

/**
 * Everything New course collects before Build, one question per screen: what the learner told omp (and the chips
 * lifted out of it), the name, the material, the exam, and how they want to study.
 */

export type Status = 'added' | 'sending' | 'sent' | 'failed';

export type FileItem = { key: number; kind: 'file'; file: File; source: SourceKind; photo: string | null; status: Status; error: string };
export type LinkItem = { key: number; kind: 'link'; url: string; host: string; title: string; status: Status; error: string };
export type Item = FileItem | LinkItem;

/** One thing omp heard, as a chip: what it says, whether it is kept, and whether the learner fixed it by hand. */
export type Chip = { id: string; label: string; value: string; on: boolean };

/** Quiz mix: the card kinds the builder seeds, in the words the learner picks from. */
export const MIX: readonly { kind: CardKind; label: string }[] = [
	{ kind: 'basic', label: 'Quick questions' },
	{ kind: 'problem', label: 'Worked problems' },
	{ kind: 'explain', label: 'Explain why' },
	{ kind: 'cloze', label: 'Fill the blank' }
];

let keys = 0;

/**
 * The material the learner adds for omp to read (files, photos, links), sent to a course as its sources. New course
 * and Quick cram both collect it this way.
 */
export class Material {
	items = $state<Item[]>([]);

	get files(): FileItem[] {
		return this.items.filter((i): i is FileItem => i.kind === 'file');
	}
	get links(): LinkItem[] {
		return this.items.filter((i): i is LinkItem => i.kind === 'link');
	}

	addFiles(list: FileList | File[] | null | undefined, photo = false) {
		for (const file of list ?? []) {
			const image = file.type.startsWith('image/');
			this.items.push({
				key: ++keys,
				kind: 'file',
				file,
				source: photo || image ? 'notes' : guessKind(file.name),
				photo: image ? URL.createObjectURL(file) : null,
				status: 'added',
				error: file.size === 0 ? 'This file is empty.' : ''
			});
		}
	}

	/** Pasted text goes in as a notes file, like any other material. */
	addPasted(text: string) {
		const t = text.trim();
		if (t) this.addFiles([new File([t], pastedName(this.files.map((f) => f.file.name)), { type: 'text/markdown' })]);
	}

	/**
	 * Adds a link once the server's link check (the one every source gets) passes it; a bare `example.com/page` gets
	 * `https://`. What's wrong with it when it isn't added, null when it is (or was already there).
	 */
	async addLink(url: string, title = ''): Promise<string | null> {
		const t = url.trim();
		const u = /^[\w-]+(\.[\w-]+)+(?:[/?#:]|$)/.test(t) ? `https://${t}` : t;
		try {
			const ok = await api.checkLink({ url: u, title: title.trim() });
			if (!this.links.some((l) => l.url === ok.url)) this.items.push({ key: ++keys, kind: 'link', url: ok.url, host: ok.host, title: title.trim(), status: 'added', error: '' });
			return null;
		} catch (err) {
			return message(err);
		}
	}

	remove(key: number) {
		const it = this.items.find((i) => i.key === key);
		if (it?.kind === 'file' && it.photo) URL.revokeObjectURL(it.photo);
		this.items = this.items.filter((i) => i.key !== key);
	}

	/** Sends what isn't sent yet (and can be) to the course; each item's status says how it went. How many failed. */
	async send(courseId: string): Promise<number> {
		let failed = 0;
		for (const it of this.items) {
			if (it.status === 'sent' || (it.status !== 'failed' && it.error)) continue;
			it.error = '';
			it.status = 'sending';
			try {
				if (it.kind === 'file') await api.uploadSources(courseId, [{ file: it.file, kind: it.source }]);
				else await api.addLink(courseId, { url: it.url, title: it.title });
				it.status = 'sent';
			} catch (err) {
				it.status = 'failed';
				it.error = message(err);
				failed++;
			}
		}
		return failed;
	}
}

export type Week = [number, number, number, number, number, number, number];

/** The most minutes a day New course offers (the slider's end). */
export const MAX_MINUTES = 240;

export class Draft extends Material {
	/** What the learner said or typed on the first step, as sentences. */
	transcript = $state('');
	/** What omp picked out of the transcript; null before it has heard anything. */
	heard = $state<Heard | null>(null);
	/** omp is picking things out right now. */
	hearing = $state(false);
	/** Why nothing could be picked out the last time; the words still go to the builder. */
	hearError = $state<string | null>(null);
	/** Chip ids the learner unticked. */
	off = $state<Record<string, boolean>>({});
	/** Chip values the learner fixed by hand, by chip id. */
	fixed = $state<Record<string, string>>({});

	title = $state('');
	subject = $state('');
	examOn = $state(true);
	examDay = $state(toDateInput(Date.now() + 21 * DAY));
	examTime = $state('09:00');
	examLabel = $state('Final exam');
	/** Off until the learner asks: finding videos searches the web and makes the build longer. */
	videos = $state<Videos>('off');
	/** Minutes a day, every day. */
	minutes = $state(60);
	/** Minutes by weekday, Monday first, once the learner opens "Different by weekday"; null = `minutes` every day. */
	week = $state<Week | null>(null);
	kinds = $state<CardKind[]>(['basic', 'problem', 'explain', 'cloze']);
	/** The course's study options (Settings → How you study), on unless turned off here. */
	flashcards = $state(true);
	pretest = $state(true);
	/** How hard the builder thinks. */
	effort = $state<Effort>('normal');
	/** Anything else for the builder, typed on the last step. */
	extra = $state('');
	/** Who can see it on the learner's profile once it's shared; picked on the last step. */
	visibility = $state<Visibility>('private');

	/** What each field was last set to from a chip, so a later visit to the first step never undoes a hand edit. */
	#applied: Record<string, string> = {};
	/** The words the last answer (or failure) was about. */
	#heardText = '';
	/** The words changed while omp was still on the last ones. */
	#again = false;

	/** The plan's minutes for each weekday. */
	get dailyMinutes(): Week {
		const m = Math.max(0, Math.round(this.minutes));
		return this.week ? (this.week.map((x) => Math.max(0, Math.round(x || 0))) as Week) : [m, m, m, m, m, m, m];
	}

	/**
	 * Asks omp what it hears in the transcript. One request at a time: words that change meanwhile are heard once it
	 * answers. Unchanged words are not asked about twice.
	 */
	async hear() {
		const text = this.transcript.trim();
		if (this.hearing) {
			this.#again = true;
			return;
		}
		if (text === this.#heardText) return;
		if (!text) {
			this.#heardText = '';
			this.heard = null;
			this.hearError = null;
			return;
		}
		this.hearing = true;
		try {
			this.heard = await api.hear({ text });
			this.hearError = null;
		} catch (err) {
			this.hearError = message(err);
		} finally {
			this.#heardText = text;
			this.hearing = false;
		}
		if (this.#again) {
			this.#again = false;
			await this.hear();
		}
	}

	get chips(): { main: Chip[]; topics: Chip[]; worries: Chip[]; material: Chip[] } {
		const h = this.heard;
		const chip = (id: string, label: string, value: string): Chip => ({ id, label, value: this.fixed[id] ?? value, on: !this.off[id] });
		const main: Chip[] = [];
		if (!h) return { main, topics: [], worries: [], material: [] };
		if (h.course || this.fixed.course) main.push(chip('course', 'Course', h.course));
		if (h.subject || this.fixed.subject) main.push(chip('subject', 'About', h.subject));
		if (h.examDay || h.examLabel || this.fixed.exam) main.push(chip('exam', 'Exam', examWords(h)));
		if (h.minutesPerDay || this.fixed.minutes) main.push(chip('minutes', 'Each day', h.minutesPerDay ? `${h.minutesPerDay} min` : ''));
		return {
			main,
			topics: h.topics.map((t) => chip(`topic:${t}`, '', t)),
			worries: h.worries.map((t) => chip(`worry:${t}`, 'Worried about', t)),
			material: h.materialHints.map((t) => chip(`material:${t}`, '', t))
		};
	}

	/** The material the learner mentioned and kept, to remind them on the material step. */
	get mentioned(): string[] {
		return this.chips.material.filter((c) => c.on && c.value.trim()).map((c) => c.value.trim());
	}

	/** Fills the later questions from the kept chips; a field the learner changed since is left alone. */
	applyHeard() {
		const h = this.heard;
		if (!h) return;
		const set = (field: string, value: string, write: () => void) => {
			if (this.#applied[field] === value) return;
			this.#applied[field] = value;
			write();
		};
		const kept = (id: string) => {
			const c = this.chips.main.find((x) => x.id === id);
			return c?.on && c.value.trim() ? c.value.trim() : null;
		};
		const title = kept('course');
		if (title) set('title', title, () => (this.title = title));
		const subject = kept('subject');
		if (subject) set('subject', subject, () => (this.subject = subject));
		if (kept('exam')) {
			const day = this.fixed.examDay ?? h.examDay;
			const at = this.fixed.examTime ?? h.examTime;
			if (day) set('examDay', day, () => ((this.examDay = day), (this.examOn = true)));
			if (at) set('examTime', at, () => (this.examTime = at));
			if (h.examLabel) set('examLabel', h.examLabel, () => (this.examLabel = h.examLabel));
		}
		const n = Number.parseInt(kept('minutes') ?? '', 10);
		if (n > 0) {
			const v = Math.min(MAX_MINUTES, Math.max(10, Math.round(n / 5) * 5));
			set('minutes', String(v), () => ((this.minutes = v), (this.week = null)));
		}
	}

	/** What the first step adds to the builder's instructions: the learner's own words, and what they kept and unticked. */
	get heardNotes(): string {
		const { main, topics, worries, material } = this.chips;
		const kept = (cs: Chip[]) => cs.filter((c) => c.on && c.value.trim()).map((c) => c.value.trim());
		const out: string[] = [];
		if (this.transcript.trim()) out.push(`What I told omp about this course: “${this.transcript.trim()}”`);
		if (kept(topics).length) out.push(`Topics I mentioned: ${kept(topics).join(', ')}.`);
		if (kept(worries).length) out.push(`I’m worried about: ${kept(worries).join(', ')}.`);
		if (kept(material).length) out.push(`Material I mentioned: ${kept(material).join('; ')}.`);
		const wrong = [...main, ...topics, ...worries, ...material].filter((c) => !c.on && c.value.trim()).map((c) => c.value.trim());
		if (wrong.length) out.push(`Heard wrong, ignore: ${wrong.join('; ')}.`);
		return out.join('\n\n');
	}

	/** The builder's instructions: the heard notes, then anything typed on the last step. */
	get instructions(): string {
		return [this.heardNotes, this.extra.trim()].filter(Boolean).join('\n\n');
	}
}

const MONTH = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** "Exam 2 · Sun, Dec 20 · 9:00" from what was heard. */
export function examWords(h: Pick<Heard, 'examLabel' | 'examDay' | 'examTime'>): string {
	const day = h.examDay ? MONTH.format(new Date(`${h.examDay}T12:00`)) : '';
	return [h.examLabel, day, h.examTime ?? ''].filter(Boolean).join(' · ');
}
