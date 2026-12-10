<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';

	/**
	 * The device sign-in under way: the code to type and the page to type it on, on this or any device (a phone over
	 * the tailnet works the same). CRAM finishes on its own once Google says yes there. A code that ran out or a
	 * sign-in that failed says why, with a way to get a new code.
	 */
	const s = $derived(account.signin);
	const host = $derived.by(() => {
		try {
			const u = new URL(s?.start?.url ?? '');
			return u.host + u.pathname.replace(/\/$/, '');
		} catch {
			return s?.start?.url ?? '';
		}
	});
	let copied = $state(false);
	let again = $state(false);
	let error = $state('');

	async function copy() {
		if (!s?.start) return;
		try {
			await navigator.clipboard.writeText(s.start.code);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			// no clipboard here (an older browser, plain http): the code is on screen to type
		}
	}

	async function restart() {
		again = true;
		error = '';
		try {
			await account.signIn();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		again = false;
	}
</script>

{#if s?.state === 'waiting' && s.start}
	<div class="device" role="group" aria-label="Sign in on any device">
		<p class="how">On this or any device, open <a class="dx-link" href={s.start.url} target="_blank" rel="noopener noreferrer">{host}</a> and type this code:</p>
		<output class="code" aria-live="polite">{s.start.code}</output>
		<p class="dx-faint wait">Waiting for you to sign in with Google there. This page finishes on its own.</p>
		<div class="acts">
			<Button variant="secondary" onclick={copy}>{copied ? 'Copied' : 'Copy code'}</Button>
			<Button variant="quiet" onclick={() => account.cancelSignIn()}>Cancel</Button>
		</div>
	</div>
{:else if s && (s.state === 'expired' || s.state === 'failed')}
	<div class="device" role="group" aria-label="Sign-in">
		<p class="oops" role="alert">
			{s.state === 'expired' ? 'The code ran out before the sign-in finished.' : s.message || 'The sign-in didn’t finish.'}
		</p>
		{#if error}<p class="oops" role="alert">{error}</p>{/if}
		<div class="acts">
			<Button variant="secondary" busy={again} disabled={again} onclick={restart}>Get a new code</Button>
			<Button variant="quiet" onclick={() => account.cancelSignIn()}>Not now</Button>
		</div>
	</div>
{/if}

<style>
	.device {
		display: grid;
		justify-items: center;
		gap: 12px;
		inline-size: 100%;
		text-align: center;
	}
	.how,
	.wait {
		margin: 0;
		font-size: 14px;
		line-height: 1.45;
		text-wrap: balance;
	}
	.code {
		display: block;
		padding: 14px 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		font: 400 34px / 1 var(--dx-pixel);
		letter-spacing: 0.08em;
		color: var(--dx-ink);
		user-select: all;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.oops {
		margin: 0;
		inline-size: 100%;
		padding: 10px 12px;
		border-radius: var(--dx-r);
		background: color-mix(in oklch, var(--dx-a2) 10%, var(--dx-sunk));
		border: 1px solid color-mix(in oklch, var(--dx-a2) 30%, transparent);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.45;
	}
</style>
