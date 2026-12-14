/*
 * A learner's learning type, the pure parts: reading the server's catalog (the twelve dials in their groups and the
 * six named types live in crates/cram-core/src/learning.rs, served by GET /api/learning/catalog; nothing here
 * hard-codes them), the mix of the nearest two types (the server's rule), and what You lists of the moves the
 * dials learned from tutor sessions.
 */
import type { DialDef, DialId, DialMove, DialPole, Dials, LearningCatalog, LearningProfile, LearningTypeDef, TypeShare } from './api/bindings.ts';

/** Where every dial starts, and the line between its two poles. */
export const MID = 50;

/** The pole a value leans to: 50 and up is the high one. */
export const sideOf = (v: number): 'low' | 'high' => (v >= MID ? 'high' : 'low');
export const pole = (d: DialDef, v: number): DialPole => d[sideOf(v)];
/** Closer to the middle than this, a dial has no lean and the tutor mixes both poles (the server's rule). */
export const LEANS = 10;

/** Every dial of the catalog in the middle: where a learner with no profile starts. */
export function neutral(catalog: LearningCatalog): Dials {
	return Object.fromEntries(catalog.dials.map((d) => [d.id, MID])) as Dials;
}

/** Squared distance between two sets of dials. */
export function distance(a: Dials, b: Dials): number {
	return (Object.keys(a) as DialId[]).reduce((s, k) => s + (a[k] - b[k]) ** 2, 0);
}

/** The types, nearest first. */
export function nearest(dials: Dials, types: readonly LearningTypeDef[]): LearningTypeDef[] {
	return [...types].sort((a, b) => distance(dials, a.dials) - distance(dials, b.dials));
}

/**
 * The nearest two types with shares (the server's rule): each type's share is the other's distance over the two
 * distances summed, so a point on a type is all of it and one halfway between them is half each.
 */
export function mixOf(dials: Dials, types: readonly LearningTypeDef[]): TypeShare[] {
	const [a, b] = nearest(dials, types);
	if (!a) return [];
	if (!b) return [{ typeId: a.id, share: 100 }];
	const dA = Math.sqrt(distance(dials, a.dials));
	const dB = Math.sqrt(distance(dials, b.dials));
	const share = dA + dB > 0 ? Math.round((dB / (dA + dB)) * 100) : 100;
	return [
		{ typeId: a.id, share },
		{ typeId: b.id, share: 100 - share }
	];
}

/** The catalog's groups with their dials' definitions, in order (a dial no group names is left out). */
export function groupsOf(catalog: LearningCatalog): { name: string; dials: DialDef[] }[] {
	return catalog.groups.map((g) => ({ name: g.name, dials: g.dials.flatMap((id) => catalog.dials.filter((d) => d.id === id)) }));
}

/** What the dials learned from tutor sessions, newest first, at most `n`. */
export function learned(profile: LearningProfile, n = 5): DialMove[] {
	return profile.moves.filter((m) => m.source === 'session').reverse().slice(0, n);
}
