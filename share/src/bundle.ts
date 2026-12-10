// Reading just enough of an uploaded `.cram` bundle to accept it and describe it on the share page.

import { unzipSync, type UnzipFileInfo } from 'fflate';
import { HttpError } from './http';

export const MAX_BUNDLE_BYTES = 50 * 1024 * 1024;
/** manifest.json and course.json are small; anything bigger is not a CRAM bundle. */
const MAX_JSON_ENTRY_BYTES = 1024 * 1024;

export interface Counts {
	units: number;
	cards: number;
	quizzes: number;
	sources: number;
	chats: number;
}

export interface Includes {
	quizzes: boolean;
	sources: boolean;
	chats: boolean;
	examDate: boolean;
}

/**
 * `manifest.json` (docs/sharing.md § Bundle format): version 1, or 2 when the course carries web links (they are in
 * `links.json`, which CRAM before links ignores). Unknown extra fields are kept as sent.
 */
export interface Manifest {
	format: 'cram-course';
	version: 1 | 2;
	revision: number;
	title: string;
	subject: string;
	author: string;
	note: string;
	createdAt: number;
	counts: Counts;
	includes: Includes;
	modules: string[];
	[extra: string]: unknown;
}

/** The exam as written in `course.json`, when the sharer included one. */
export interface Exam {
	label: string;
	/** Epoch ms, or null when the date wasn't shared. */
	at: number | null;
}

export interface BundleInfo {
	manifest: Manifest;
	exam: Exam | null;
	/** The archive holds a non-empty `probes.json` (ready-made placement questions), seen by this service itself. */
	probes: boolean;
}

const bad = (message: string) => new HttpError(400, message);

function parseEntry(bytes: Uint8Array, name: string): unknown {
	try {
		return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes));
	} catch {
		throw bad(`${name} in this bundle isn't valid JSON.`);
	}
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function checkManifest(raw: unknown): Manifest {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw bad('manifest.json must be a JSON object.');
	const m = raw as Record<string, unknown>;
	if (m.format !== 'cram-course') throw bad('This isn\'t a CRAM course bundle (manifest format should be "cram-course").');
	if (m.version !== 1 && m.version !== 2) {
		throw bad(`This bundle is format version ${JSON.stringify(m.version)}, from a newer CRAM; the share service accepts versions 1 and 2.`);
	}
	if (typeof m.title !== 'string' || m.title.trim() === '') throw bad('The manifest needs a course title.');
	for (const key of ['subject', 'author', 'note'] as const) {
		if (typeof m[key] !== 'string') throw bad(`The manifest's "${key}" must be text.`);
	}
	if (!isCount(m.revision)) throw bad('The manifest\'s "revision" must be a whole number.');
	if (typeof m.createdAt !== 'number' || !Number.isFinite(m.createdAt)) throw bad('The manifest\'s "createdAt" must be a time in milliseconds.');
	const counts = m.counts as Record<string, unknown> | null;
	if (typeof counts !== 'object' || counts === null) throw bad('The manifest needs "counts".');
	for (const key of ['units', 'cards', 'quizzes', 'sources', 'chats'] as const) {
		if (!isCount(counts[key])) throw bad(`The manifest's counts.${key} must be a whole number.`);
	}
	const includes = m.includes as Record<string, unknown> | null;
	if (typeof includes !== 'object' || includes === null) throw bad('The manifest needs "includes".');
	for (const key of ['quizzes', 'sources', 'chats', 'examDate'] as const) {
		if (typeof includes[key] !== 'boolean') throw bad(`The manifest's includes.${key} must be true or false.`);
	}
	if (!Array.isArray(m.modules) || !m.modules.every((x) => typeof x === 'string')) throw bad('The manifest\'s "modules" must be a list of names.');
	return m as Manifest;
}

/** course.json is the importer's business; the page only borrows the exam label and date when they're well-formed. */
function readExam(raw: unknown): Exam | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const c = raw as Record<string, unknown>;
	const label = typeof c.examLabel === 'string' ? c.examLabel.trim() : '';
	const at = typeof c.examAt === 'number' && Number.isFinite(c.examAt) ? c.examAt : null;
	return label || at !== null ? { label, at } : null;
}

/** ZIP files start with a local file header (`PK\x03\x04`). */
const isZip = (b: Uint8Array) => b.length >= 22 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/** A list of probes, when `probes.json` parses to a non-empty array; anything else counts as none. */
function hasProbes(bytes: Uint8Array | undefined): boolean {
	if (!bytes) return false;
	try {
		const v: unknown = JSON.parse(new TextDecoder().decode(bytes));
		return Array.isArray(v) && v.length > 0;
	} catch {
		return false;
	}
}

/**
 * Validates a bundle: a real ZIP with a parsable version 1 or 2 `manifest.json`. Only `manifest.json` and
 * `course.json` are inflated (each capped at 1 MB); the rest is stored as sent and validated by the importer.
 * `probes` is read from the archive itself, never from what the manifest claims.
 */
export function readBundle(bytes: Uint8Array): BundleInfo {
	if (bytes.length > MAX_BUNDLE_BYTES) throw new HttpError(413, 'This bundle is over the 50 MB limit. Share it without source files, or with fewer of them.');
	if (!isZip(bytes)) throw bad('That isn\'t a .cram file (it\'s not a ZIP archive).');
	const wanted = (f: UnzipFileInfo) => {
		if (f.name !== 'manifest.json' && f.name !== 'course.json' && f.name !== 'probes.json') return false;
		if (f.originalSize > MAX_JSON_ENTRY_BYTES) {
			if (f.name === 'probes.json') return false;
			throw bad(`${f.name} in this bundle is too large.`);
		}
		return true;
	};
	let entries: Record<string, Uint8Array>;
	try {
		entries = unzipSync(bytes, { filter: wanted });
	} catch (e) {
		if (e instanceof HttpError) throw e;
		throw bad('This .cram file is damaged (the ZIP archive can\'t be read).');
	}
	const manifest = entries['manifest.json'];
	if (!manifest) throw bad('This .cram file has no manifest.json.');
	const course = entries['course.json'];
	return {
		manifest: checkManifest(parseEntry(manifest, 'manifest.json')),
		exam: course ? readExam(parseEntry(course, 'course.json')) : null,
		probes: hasProbes(entries['probes.json']),
	};
}
