<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Composer from './Composer.svelte';
	import Log from './Log.svelte';
	import Top from './Top.svelte';

	/**
	 * q42 C: bubbles, with quick replies as chips under each tutor message. `after` is one tap later: Check me sent,
	 * and the tutor's check question answered by tapping one of its chips. The field stays for when you want it.
	 */
	let { after = false }: { after?: boolean } = $props();
</script>

<div class="screen">
	<Top title="Tutor" sub="Chain rule" lead={ArrowLeft} />
	<Log count={after ? 4 : 2} bubbles />
	<footer><Composer placeholder="Or type" /></footer>
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.screen > :global(.top) {
		border-block-end: 1px solid var(--dx-line);
	}
	footer {
		padding-block-end: 30px;
	}
</style>
