/** The room's clock and names, as the room bar and the duel show them. */
import type { RoomTimer } from '#lib/api/bindings.ts';

/** Time left on the shared timer at `now` (this computer's clock: a guest's server shifts the host's times). */
export function timeLeft(t: RoomTimer, now: number): number {
	return t.runningSince === null ? t.leftMs : Math.max(0, t.leftMs - Math.max(0, now - t.runningSince));
}

/** `18:42`, rounding up so the clock reads 0:00 only when time is up. */
export function clock(ms: number): string {
	const s = Math.ceil(Math.max(0, ms) / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function firstName(name: string): string {
	return name.trim().split(/\s+/)[0] || name;
}

/** "Marcus", "Marcus and Priya", "Marcus, Priya and Sam". */
export function names(people: { name: string }[]): string {
	const n = people.map((p) => firstName(p.name));
	return n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
}
