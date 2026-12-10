<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { account } from '#lib/account.svelte.ts';

	/**
	 * The device sign-in under way, in place of the sign-in button: the page to open and the code to type there, on this
	 * or any device (a phone over the tailnet works the same, since the code is typed, not carried in a link). CRAM
	 * finishes on its own once Google says yes there. A code that ran out or a sign-in that failed says why, with a new
	 * code one press away; a finished one says who is signed in for a moment.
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
	const until = $derived(
		s?.start ? new Date(s.start.expiresAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : ''
	);
	const chars = $derived([...(s?.start?.code ?? '')]);
	const spoken = $derived(chars.filter((c) => c !== '-').join(' '));

	let codeEl = $state<HTMLElement>();
	let copied = $state<'' | 'copied' | 'selected'>('');
	let again = $state(false);
	let error = $state('');

	async function copy() {
		if (!s?.start) return;
		try {
			if (!navigator.clipboard) throw new Error('no clipboard');
			await navigator.clipboard.writeText(s.start.code);
			copied = 'copied';
		} catch {
			// plain http over the tailnet has no clipboard: select the code so the phone's own Copy works
			if (codeEl) getSelection()?.selectAllChildren(codeEl);
			copied = 'selected';
		}
		setTimeout(() => (copied = ''), 2400);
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
	<div class="device" role="group" aria-label="Sign in with a code">
		<p class="how">
			On this or any device, open
			<a class="go" href={s.start.url} target="_blank" rel="noopener noreferrer">{host}<ExternalLink aria-hidden="true" /></a>
			and type this code:
		</p>
		<div class="code" bind:this={codeEl} aria-label={`Code: ${spoken}`} role="img">
			{#each chars as c, i (i)}
				{#if c === '-'}<span class="gap" aria-hidden="true"></span>{:else}<span class="cell" aria-hidden="true">{c}</span>{/if}
			{/each}
		</div>
		<div class="acts">
			<Button onclick={copy}>
				{#snippet icon()}{#if copied === 'copied'}<Check />{:else}<Copy />{/if}{/snippet}
				{copied === 'copied' ? 'Copied' : 'Copy code'}
			</Button>
			<Button variant="quiet" onclick={() => account.cancelSignIn()}>Cancel</Button>
		</div>
		<p class="wait" role="status">
			<Loader kind="breathe" size={12} label="Waiting" />
			<span>{copied === 'selected' ? 'The code is selected. Copy it from here.' : `Waiting for you to sign in there. The code works until ${until}.`}</span>
		</p>
	</div>
{:else if s?.state === 'done'}
	<div class="device" role="status">
		<p class="done"><span class="tick" aria-hidden="true"><Check /></span>{account.me ? `Signed in as ${account.me.name}` : 'Signed in'}</p>
	</div>
{:else if s && (s.state === 'expired' || s.state === 'failed')}
	<div class="device" role="group" aria-label="Sign-in">
		<p class="oops" role="alert">
			{s.state === 'expired' ? 'The code ran out before the sign-in finished. A new one takes a second.' : s.message || 'The sign-in didn’t finish.'}
		</p>
		{#if error}<p class="oops" role="alert">{error}</p>{/if}
		<div class="acts">
			<Button variant="primary" busy={again} disabled={again} onclick={restart}>Get a new code</Button>
			<Button variant="quiet" disabled={again} onclick={() => account.cancelSignIn()}>Not now</Button>
		</div>
	</div>
{/if}

<style>
	.device {
		display: grid;
		justify-items: center;
		gap: 14px;
		inline-size: 100%;
		text-align: center;
	}
	p {
		margin: 0;
	}
	.how {
		font-size: 14.5px;
		line-height: 1.55;
		color: var(--dx-ink-2);
		text-wrap: balance;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-family: var(--dx-mono);
		font-size: 13px;
		color: var(--dx-accent-ink);
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
		white-space: nowrap;
	}
	.go :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.code {
		display: flex;
		align-items: center;
		gap: 4px;
		user-select: all;
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 46px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background:
			var(--dx-dot-on) left bottom / var(--dx-dot-on-size) repeat-x,
			var(--dx-sunk);
		font: 400 26px / 1 var(--dx-pixel);
		color: var(--dx-ink);
	}
	.gap {
		inline-size: 10px;
		block-size: 1px;
		margin-inline: 2px;
		background: var(--dx-ink-3);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.wait {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font: 400 11.5px / 1.45 var(--dx-mono);
		color: var(--dx-ink-3);
		text-wrap: balance;
	}
	.done {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.tick {
		display: grid;
		place-items: center;
		inline-size: 26px;
		block-size: 26px;
		border: 1px solid var(--dx-accent);
		border-radius: var(--dx-r);
		background: var(--dx-dot-on) left bottom / var(--dx-dot-on-size) repeat-x;
		color: var(--dx-accent-ink);
	}
	.tick :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.oops {
		inline-size: 100%;
		padding: 10px 12px;
		border-radius: var(--dx-r);
		background: color-mix(in oklch, var(--dx-a2) 8%, var(--dx-sunk));
		border: 1px solid color-mix(in oklch, var(--dx-a2) 30%, transparent);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.45;
		text-align: start;
	}
	@media (max-width: 380px) {
		.cell {
			inline-size: 28px;
			block-size: 40px;
			font-size: 22px;
		}
	}
</style>
