import type { CardKind, Heard, SourceKind, Thinking, Videos, Visibility } from '#lib/api/bindings.ts';
import { api } from '#lib/api/client.ts';
import { message } from '#lib/api/events.svelte.ts';
import { DAY, toDateInput } from '#lib/format.ts';
import { guessKind } from '#lib/model.ts';

/**
 * Everything New course collects before Build, one question per screen: what the learner told omp (and the chips
 * lifted out of it), the name, the material, the exam, and how they want to study.
 */

export type Status = 'added' | 'sending' | 'sent' | 'failed';

export type FileItem = { key: number; kind: 'file'; file: File; source: SourceKind; photo: string | null; status: Status; error: string };
export type LinkItem = { key: number; kind: 'link'; url: string; title: string; status: Status; error: string };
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

const CODE = /^([A-Za-z]{2,5}\s?\d{3,4}[A-Za-z]?)\b[\s,:—–-]*(.*)$/;

/** A web address the server takes: `http(s)://` and a dotted host, no spaces. */
export function linkOk(url: string): boolean {
	return /^https?:\/\/[^\s/?#]+\.[^\s/?#]+([/?#]\S*)?$/.test(url.trim()) || /^https?:\/\/localhost(:\d+)?(\/\S*)?$/.test(url.trim());
}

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

	/** Adds a link; false (and nothing added) when it isn't a web address. */
	addLink(url: string, title = ''): boolean {
		const u = url.trim();
		if (!linkOk(u)) return false;
		if (!this.links.some((l) => l.url === u)) this.items.push({ key: ++keys, kind: 'link', url: u, title: title.trim(), status: 'added', error: '' });
		return true;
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

export class Draft extends Material {
	/** What the learner said or typed on the first step, as sentences. */
	transcript = $state('');
	heard = $state<Heard | null>(null);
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
	videos = $state<Videos>('short');
	minutes = $state(60);
	kinds = $state<CardKind[]>(['basic', 'problem', 'explain']);
	/** How hard the builder thinks. */
	thinking = $state<Thinking>('normal');
	/** Anything else for the builder, typed on the last step. */
	extra = $state('');
	/** Who can see it on the learner's profile once it's shared; picked on the last step. */
	visibility = $state<Visibility>('private');

	/** What each field was last set to from a chip, so a later visit to the first step never undoes a hand edit. */
	#applied: Record<string, string> = {};

	get chips(): { main: Chip[]; topics: Chip[]; worries: Chip[] } {
		const h = this.heard;
		const chip = (id: string, label: string, value: string): Chip => ({ id, label, value: this.fixed[id] ?? value, on: !this.off[id] });
		const main: Chip[] = [];
		if (!h) return { main, topics: [], worries: [] };
		const name = [h.code, h.title].filter(Boolean).join(' ');
		if (name || this.fixed.course) main.push(chip('course', 'Course', name));
		if (h.examDay || h.examLabel || this.fixed.exam) main.push(chip('exam', 'Exam', examWords(h)));
		if (h.minutes || this.fixed.minutes) main.push(chip('minutes', 'Each day', h.minutes ? `${h.minutes} min` : ''));
		return {
			main,
			topics: h.topics.map((t) => chip(`topic:${t}`, '', t)),
			worries: h.worries.map((t) => chip(`worry:${t}`, 'Worried about', t))
		};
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
		const course = this.chips.main.find((c) => c.id === 'course');
		if (course?.on && course.value.trim()) {
			const m = CODE.exec(course.value.trim());
			const [title, subject] = m ? [m[1].toUpperCase().replace(/^([A-Z]+)(\d)/, '$1 $2'), m[2].trim()] : [course.value.trim(), ''];
			set('title', title, () => (this.title = title));
			if (subject) set('subject', subject, () => (this.subject = subject));
		}
		const exam = this.chips.main.find((c) => c.id === 'exam');
		if (exam?.on) {
			const day = this.fixed.examDay ?? h.examDay;
			const at = this.fixed.examTime ?? h.examTime;
			if (day) set('examDay', day, () => ((this.examDay = day), (this.examOn = true)));
			if (at) set('examTime', at, () => (this.examTime = at));
			if (h.examLabel) set('examLabel', h.examLabel, () => (this.examLabel = h.examLabel));
		}
		const mins = this.chips.main.find((c) => c.id === 'minutes');
		const n = Number.parseInt(mins?.value ?? '', 10);
		if (mins?.on && n > 0) {
			const v = Math.min(240, Math.max(10, Math.round(n / 5) * 5));
			set('minutes', String(v), () => (this.minutes = v));
		}
	}

	/** What the first step adds to the builder's instructions: the learner's own words, and what they kept and unticked. */
	get heardNotes(): string {
		const { main, topics, worries } = this.chips;
		const kept = (cs: Chip[]) => cs.filter((c) => c.on && c.value.trim()).map((c) => c.value.trim());
		const out: string[] = [];
		if (this.transcript.trim()) out.push(`What I told omp about this course: “${this.transcript.trim()}”`);
		if (kept(topics).length) out.push(`Topics I mentioned: ${kept(topics).join(', ')}.`);
		if (kept(worries).length) out.push(`I’m worried about: ${kept(worries).join(', ')}.`);
		const wrong = [...main, ...topics, ...worries].filter((c) => !c.on && c.value.trim()).map((c) => c.value.trim());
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
