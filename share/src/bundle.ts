// Reading just enough of an uploaded `.cram` bundle to accept it and describe it on the share page.

import { inflateSync } from 'fflate';
import { HttpError } from './http';

/** The largest `.cram` the service keeps: enough for a course with its textbooks (the same limit as CRAM's). */
export const MAX_BUNDLE_BYTES = 1024 * 1024 * 1024;
/**
 * The most one request takes: a bundle up to this size comes in one request, a bigger one as an upload in parts of
 * exactly this size but the last (Cloudflare refuses request bodies over 100 MB; R2 wants equal parts).
 */
export const MAX_PART_BYTES = 50 * 1024 * 1024;

/** A size for a sentence: "1 GB", "50 MB", "194.5 MB", "2 KB" (CRAM words it the same way). */
export function sizeWords(bytes: number): string {
	const KB = 1024;
	const MB = KB * KB;
	const GB = MB * KB;
	if (bytes < MB) return `${Math.round(bytes / KB)} KB`;
	const [unit, name] = bytes >= GB ? [GB, 'GB'] : [MB, 'MB'];
	const tenths = Math.round((bytes * 10) / unit);
	return tenths % 10 === 0 ? `${tenths / 10} ${name}` : `${(tenths / 10).toFixed(1)} ${name}`;
}

export const tooBig = () => new HttpError(413, `This bundle is over the ${sizeWords(MAX_BUNDLE_BYTES)} limit. Share it without source files, or with fewer of them.`);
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

/** A bundle read a range at a time: from memory, or from R2 (`objectSource`) once uploaded in parts. */
export interface ByteSource {
	size: number;
	read(offset: number, length: number): Promise<Uint8Array>;
}

export const bytesSource = (bytes: Uint8Array): ByteSource => ({ size: bytes.byteLength, read: async (offset, length) => bytes.subarray(offset, offset + length) });

const damaged = () => bad('This .cram file is damaged (the ZIP archive can\'t be read).');
/** 20,000 entries (CRAM's own cap) with long names fit easily. */
const MAX_DIRECTORY_BYTES = 8 * 1024 * 1024;
const EOCD = 0x06054b50;
const ZIP64_LOCATOR = 0x07064b50;
const ZIP64_EOCD = 0x06064b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Reads `length` bytes at `offset`, all of them inside the source, or says the archive is damaged. */
async function exactly(src: ByteSource, offset: number, length: number): Promise<DataView & { bytes: Uint8Array }> {
	if (offset < 0 || length < 0 || offset + length > src.size) throw damaged();
	const bytes = await src.read(offset, length);
	if (bytes.byteLength !== length) throw damaged();
	return Object.assign(view(bytes), { bytes });
}

/** Where the central directory is, from the end-of-central-directory record (ZIP64 when its fields overflow). */
async function directory(src: ByteSource): Promise<{ offset: number; size: number }> {
	const tailLength = Math.min(src.size, 22 + 0xffff);
	const tail = await exactly(src, src.size - tailLength, tailLength);
	let at = -1;
	for (let i = tailLength - 22; i >= 0; i--) {
		if (tail.getUint32(i, true) === EOCD) {
			at = i;
			break;
		}
	}
	if (at < 0) throw damaged();
	let size = tail.getUint32(at + 12, true);
	let offset = tail.getUint32(at + 16, true);
	if (size === 0xffffffff || offset === 0xffffffff || tail.getUint16(at + 10, true) === 0xffff) {
		if (at < 20 || tail.getUint32(at - 20, true) !== ZIP64_LOCATOR) throw damaged();
		const record = await exactly(src, Number(tail.getBigUint64(at - 12, true)), 56);
		if (record.getUint32(0, true) !== ZIP64_EOCD) throw damaged();
		size = Number(record.getBigUint64(40, true));
		offset = Number(record.getBigUint64(48, true));
	}
	if (size > MAX_DIRECTORY_BYTES) throw damaged();
	return { offset, size };
}

interface Entry {
	name: string;
	method: number;
	compressed: number;
	original: number;
	local: number;
}

/** The central directory's entries (sizes and offsets from the ZIP64 extra field where they overflow). */
function entries(dir: DataView & { bytes: Uint8Array }): Entry[] {
	const out: Entry[] = [];
	const names = new TextDecoder();
	for (let p = 0; p < dir.byteLength; ) {
		if (p + 46 > dir.byteLength || dir.getUint32(p, true) !== CENTRAL) throw damaged();
		const nameLength = dir.getUint16(p + 28, true);
		const extraLength = dir.getUint16(p + 30, true);
		const commentLength = dir.getUint16(p + 32, true);
		const end = p + 46 + nameLength + extraLength + commentLength;
		if (end > dir.byteLength) throw damaged();
		const entry: Entry = {
			name: names.decode(dir.bytes.subarray(p + 46, p + 46 + nameLength)),
			method: dir.getUint16(p + 10, true),
			compressed: dir.getUint32(p + 20, true),
			original: dir.getUint32(p + 24, true),
			local: dir.getUint32(p + 42, true),
		};
		for (let e = p + 46 + nameLength; e + 4 <= p + 46 + nameLength + extraLength; ) {
			const id = dir.getUint16(e, true);
			const length = dir.getUint16(e + 2, true);
			if (id === 0x0001) {
				let at = e + 4;
				const wide = () => {
					if (at + 8 > e + 4 + length) throw damaged();
					const v = Number(dir.getBigUint64(at, true));
					at += 8;
					return v;
				};
				if (entry.original === 0xffffffff) entry.original = wide();
				if (entry.compressed === 0xffffffff) entry.compressed = wide();
				if (entry.local === 0xffffffff) entry.local = wide();
			}
			e += 4 + length;
		}
		out.push(entry);
		p = end;
	}
	return out;
}

/** An entry's bytes, inflated: only ever a small JSON entry (checked by the caller). */
async function inflate(src: ByteSource, entry: Entry): Promise<Uint8Array> {
	const header = await exactly(src, entry.local, 30);
	if (header.getUint32(0, true) !== LOCAL) throw damaged();
	const data = (await exactly(src, entry.local + 30 + header.getUint16(26, true) + header.getUint16(28, true), entry.compressed)).bytes;
	let out: Uint8Array;
	try {
		if (entry.method === 0) out = data;
		else if (entry.method === 8) out = inflateSync(data, { out: new Uint8Array(entry.original) });
		else throw damaged();
	} catch {
		throw damaged();
	}
	if (out.byteLength !== entry.original) throw damaged();
	return out;
}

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
 * Validates a bundle: a real ZIP with a parsable version 1 or 2 `manifest.json`. Only the central directory,
 * `manifest.json`, `course.json` and `probes.json` are read (each JSON entry capped at 1 MB), a range at a time, so
 * a 1 GB bundle never sits in memory; the rest is stored as sent and validated by the importer. `probes` is read
 * from the archive itself, never from what the manifest claims.
 */
export async function readBundle(src: ByteSource): Promise<BundleInfo> {
	if (src.size > MAX_BUNDLE_BYTES) throw tooBig();
	// ZIP files start with a local file header (`PK\x03\x04`).
	const head = src.size >= 22 ? await src.read(0, 4) : new Uint8Array();
	if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) throw bad('That isn\'t a .cram file (it\'s not a ZIP archive).');
	const { offset, size } = await directory(src);
	const found: Record<string, Uint8Array> = {};
	for (const entry of entries(await exactly(src, offset, size))) {
		if (entry.name !== 'manifest.json' && entry.name !== 'course.json' && entry.name !== 'probes.json') continue;
		if (entry.name in found) continue;
		// A deflated entry is never much bigger than what it holds.
		if (entry.original > MAX_JSON_ENTRY_BYTES || entry.compressed > MAX_JSON_ENTRY_BYTES + 64 * 1024) {
			if (entry.name === 'probes.json') continue;
			throw bad(`${entry.name} in this bundle is too large.`);
		}
		found[entry.name] = await inflate(src, entry);
	}
	const manifest = found['manifest.json'];
	if (!manifest) throw bad('This .cram file has no manifest.json.');
	const course = found['course.json'];
	return {
		manifest: checkManifest(parseEntry(manifest, 'manifest.json')),
		exam: course ? readExam(parseEntry(course, 'course.json')) : null,
		probes: hasProbes(found['probes.json']),
	};
}
