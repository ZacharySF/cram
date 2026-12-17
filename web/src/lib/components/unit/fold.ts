/** Whether a folded section of the unit page (its goals, its cards) starts open: only if this device kept it open. */
export function foldOpen(stored: string | null): boolean {
	return stored === 'open';
}
