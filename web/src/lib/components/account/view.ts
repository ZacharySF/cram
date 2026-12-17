/**
 * Which account control the profile's header shows: `loading` until the account is read, `error` when reading it
 * failed, `signedIn` (Go offline) with someone signed in, else `offline` (Google's button, which shows the device
 * code while a sign-in waits and keeps its place while one finishes).
 */
export type AccountView = 'loading' | 'error' | 'signedIn' | 'offline';

export function accountView(a: {
	current: { signedIn: boolean; me?: unknown } | null;
	error: string;
	signin: { state: string } | null;
}): AccountView {
	if (!a.current) return a.error ? 'error' : 'loading';
	return a.current.signedIn && a.current.me && a.signin?.state !== 'done' ? 'signedIn' : 'offline';
}
