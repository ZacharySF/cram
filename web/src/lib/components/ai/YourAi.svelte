<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Which AI the tutor runs on, and changing it. */
	const NAMES: Record<string, string> = {
		anthropic: 'Claude',
		openai: 'OpenAI',
		'openai-codex': 'ChatGPT',
		google: 'Google Gemini',
		openrouter: 'OpenRouter'
	};
	const info = $derived(live.agent.value);
	const using = $derived([...new Set((info?.models ?? []).map((m) => m.split('/')[0]))].map((p) => NAMES[p] ?? p));
</script>

{#if info?.installed}
	<section class="ai dx-pane" aria-labelledby="ai-title">
		<div class="what">
			<h2 class="dx-label" id="ai-title">Your AI</h2>
			<p>{info.available ? `Your tutor runs on ${using.slice(0, 3).join(', ')}${using.length > 3 ? ' and more' : ''}.` : 'Not connected yet, so the tutor is off.'}</p>
		</div>
		<Button onclick={() => (ui.connect = true)}>{info.available ? 'Change it' : 'Connect your AI'}</Button>
	</section>
{/if}

<style>
	.ai {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		padding: 14px 16px;
	}
	.what {
		display: grid;
		gap: 4px;
	}
	h2,
	p {
		margin: 0;
	}
	p {
		font-size: 14px;
		color: var(--dx-ink);
	}
</style>
