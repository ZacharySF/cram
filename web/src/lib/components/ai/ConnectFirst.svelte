<script lang="ts">
	import DotField from '#lib/dx/DotField.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import ConnectAi from './ConnectAi.svelte';

	/** The second and last step of a first launch, after the welcome: connecting an AI, which the tutor needs. */
	let { ondone, onlater }: { ondone: () => void; onlater: () => void } = $props();
</script>

<main class="first">
	<div class="band" aria-hidden="true"><DotField energy={0.15} /></div>
	<section class="panel dx-pane" aria-labelledby="connect-title">
		<Logo size={28} />
		<header>
			<h1 class="dx-title" id="connect-title">Connect your AI</h1>
			<p class="dx-soft">Your tutor needs one to think with. Paste an API key and it’s ready.</p>
		</header>
		<ConnectAi {ondone} />
		<button type="button" class="later" onclick={onlater}>Not now, look around first</button>
	</section>
</main>

<style>
	.first {
		position: relative;
		display: grid;
		place-items: center;
		min-block-size: 100dvh;
		padding: 24px;
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 50% 0 auto;
		block-size: 300px;
		translate: 0 -50%;
		opacity: 0.85;
		pointer-events: none;
	}
	.panel {
		position: relative;
		display: grid;
		gap: 22px;
		inline-size: min(600px, 100%);
		padding: 32px 40px 26px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 88%, transparent);
	}
	header {
		display: grid;
		gap: 8px;
	}
	h1,
	p {
		margin: 0;
	}
	h1 {
		font-size: 34px;
	}
	header p {
		font-size: 16px;
		line-height: 1.45;
	}
	.later {
		justify-self: center;
		padding: 8px 10px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
		text-decoration: underline dotted;
		text-underline-offset: 0.3em;
		cursor: pointer;
	}
	.later:hover {
		color: var(--dx-ink);
	}
	@media (max-width: 560px) {
		.first {
			padding: 14px;
			place-items: start center;
		}
		.panel {
			padding: 24px 16px 18px;
		}
	}
</style>
