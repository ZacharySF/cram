// Optional settings beside the generated bindings (worker-configuration.d.ts).
interface Env {
	/** `.dev.vars` only: a stand-in for Google's OAuth endpoints in local end-to-end runs (honoured on localhost only). */
	GOOGLE_OAUTH_BASE?: string;
}
