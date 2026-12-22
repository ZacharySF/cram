<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/dx/Button.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { AgentInfo, AiAccount } from '#lib/api/bindings.ts';

	/**
	 * Connect your AI, for someone who has never seen an API key: one box, and pasting into it is enough. CRAM tries the
	 * key with the company it is from and says in plain words when it isn't right. Under it, where to get one, and using
	 * a ChatGPT or Claude subscription instead: its sign-in opens in a window on Windows, and elsewhere the page says what
	 * to run. `ondone` runs once the tutor is on.
	 */
	let { ondone }: { ondone: () => void } = $props();

	const info = $derived(live.agent.value);
	let box = $state<HTMLInputElement>();
	let key = $state('');
	let busy = $state(false);
	let error = $state('');
	/** The account being signed in to in its window; `before` is what the agents were when it opened. */
	let waiting = $state<SignIn | null>(null);
	let before: AgentInfo | undefined;
	/** Where no window can open: what to run, for this account. */
	let byHand = $state<{ as: SignIn; say: string } | null>(null);

	/** `model`: how the models it brings start. */
	type SignIn = { account: AiAccount; name: string; model: string };
	const SIGN_INS: SignIn[] = [
		{ account: 'chatGpt', name: 'ChatGPT', model: 'openai-codex/' },
		{ account: 'claude', name: 'Claude', model: 'anthropic/' }
	];

	onMount(() => box?.focus());

	async function use() {
		if (busy || !key.trim()) return;
		busy = true;
		error = '';
		waiting = byHand = null;
		try {
			const now = await api.useKey(key);
			live.agent.value = now;
			if (now.available) ondone();
			else error = now.error;
		} catch (e) {
			error = message(e);
		}
		busy = false;
	}

	/** Pasted: nothing left to press. */
	function pasted(e: ClipboardEvent) {
		const text = e.clipboardData?.getData('text').trim();
		if (!text) return;
		e.preventDefault();
		key = text;
		void use();
	}

	async function signIn(as: SignIn) {
		error = '';
		waiting = byHand = null;
		before = live.agent.value;
		try {
			await api.signInAgent(as.account);
			waiting = as;
		} catch (e) {
			byHand = { as, say: message(e) };
		}
	}

	function signedIn(as: SignIn, now: AgentInfo) {
		if (now.available && now.model.startsWith(as.model)) ondone();
		else error = `That didn’t sign you in to ${as.name}. Try again, or paste an API key here.`;
	}

	// the window closed: the agents were looked for again
	$effect(() => {
		if (!waiting || !info || info === before) return;
		const as = waiting;
		waiting = null;
		signedIn(as, info);
	});

	async function check(as: SignIn) {
		busy = true;
		error = '';
		try {
			const now = await api.signedInAgent(as.account);
			live.agent.value = now;
			signedIn(as, now);
		} catch (e) {
			error = message(e);
		}
		busy = false;
	}

	const PAGES = [
		{ name: 'Google', note: 'free to start', href: 'https://aistudio.google.com/apikey' },
		{ name: 'OpenAI', note: '', href: 'https://platform.openai.com/api-keys' },
		{ name: 'Anthropic', note: '', href: 'https://console.anthropic.com/settings/keys' }
	];
</script>

<div class="connect">
	<form class="key" onsubmit={(e) => (e.preventDefault(), use())}>
		<label class="dx-label" for="ai-key">API key</label>
		<div class="row">
			<input
				bind:this={box}
				bind:value={key}
				id="ai-key"
				class="dx-input"
				type="text"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				placeholder="Paste your API key here"
				aria-invalid={!!error}
				aria-describedby="ai-said"
				readonly={busy}
				onpaste={pasted}
			/>
			<Button variant="primary" size="lg" type="submit" {busy} disabled={busy || !key.trim()}>Connect</Button>
		</div>
		<p id="ai-said" class="said" class:bad={!!error} role="status">
			{#if error}{error}{:else if busy}Checking your key…{:else if info?.available}Your tutor is on. Paste another key to change it.{:else}Paste it and you’re done.{/if}
		</p>
	</form>

	<section class="part">
		<h3>No key yet?</h3>
		<ol>
			<li>
				Open one of these, sign in and make a key. Google’s is the easiest: press <b>Create API key</b>.
				<span class="pages">
					{#each PAGES as p (p.href)}
						<a href={p.href} target="_blank" rel="noopener">{p.name}{#if p.note}<span class="note">{p.note}</span>{/if}</a>
					{/each}
				</span>
			</li>
			<li>Copy the key, come back here and paste it in the box.</li>
		</ol>
		<p class="dx-hint">On its free plan Google may use what you send to improve its products. OpenAI and Anthropic need credit on your account.</p>
	</section>

	<section class="part">
		<h3>Already pay for ChatGPT or Claude?</h3>
		<div class="row">
			{#each SIGN_INS as s (s.account)}
				<Button onclick={() => signIn(s)} disabled={busy}>Sign in with {s.name}</Button>
			{/each}
		</div>
		{#if waiting}
			<p class="dx-hint" role="status">Finish in the window that just opened. CRAM carries on by itself when you’re done.</p>
		{:else if byHand}
			<p class="dx-hint" role="status">{byHand.say} <button type="button" class="dx-link" disabled={busy} onclick={() => byHand && check(byHand.as)}>I’ve signed in</button></p>
		{/if}
	</section>
</div>

<style>
	.connect {
		display: grid;
		gap: 22px;
		inline-size: 100%;
		text-align: start;
	}
	.key {
		display: grid;
		gap: 8px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.key .row {
		flex-wrap: nowrap;
	}
	.key input {
		flex: 1;
		min-inline-size: 0;
		block-size: 44px;
		font-family: var(--dx-mono);
		font-size: 14px;
	}
	.key :global(.btn.lg) {
		block-size: 44px;
	}
	.said {
		margin: 0;
		min-block-size: 1.45em;
		font-size: 13.5px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.said.bad {
		color: var(--dx-a2);
	}
	.part {
		display: grid;
		gap: 10px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	h3,
	p {
		margin: 0;
	}
	h3 {
		font-size: 15px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	ol {
		display: grid;
		gap: 10px;
		margin: 0;
		padding-inline-start: 1.4em;
		font-size: 14px;
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	ol b {
		white-space: nowrap;
		color: var(--dx-ink);
	}
	.pages {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-block-start: 8px;
	}
	.pages a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: var(--dx-tap);
		padding: 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font: 500 12px / 1 var(--dx-mono);
		color: var(--dx-ink);
		text-decoration: none;
	}
	.pages a:hover {
		border-color: var(--dx-accent);
		text-decoration: none;
	}
	.note {
		color: var(--dx-accent-ink);
	}
	@media (max-width: 480px) {
		.key .row {
			flex-wrap: wrap;
		}
		.key input {
			flex-basis: 100%;
		}
	}
</style>
