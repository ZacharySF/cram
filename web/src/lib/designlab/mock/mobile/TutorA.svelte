<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Composer from './Composer.svelte';
	import Log from './Log.svelte';
	import Top from './Top.svelte';

	/** q42 A: the tutor chat full screen, a big hold-to-talk button beside the field; `holding` while you speak. */
	let { holding = false }: { holding?: boolean } = $props();
</script>

<div class="screen">
	<Top title="Tutor" sub="Chain rule" lead={ArrowLeft} />
	<Log count={2} />
	<footer><Composer talk={holding ? 'holding' : 'big'} /></footer>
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
		border-block-start: 1px solid var(--dx-line);
	}
</style>
