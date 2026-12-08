<script lang="ts">
	import RkMap from '../RkMap.svelte';
	import RkTutor from '../RkTutor.svelte';

	/**
	 * RkShell tutor 'foot' with the conversation open: the Map dimmed behind, a 720px raised sheet rising from the
	 * foot field. Rendered as RkShell's children, so it sits in `.main` (position: relative) under the field.
	 */
</script>

<RkMap />
<div class="scrim"></div>
<section class="sheet rk-raised" aria-label="Tutor conversation">
	<RkTutor compact field={false} />
</section>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		background: var(--rk-void);
		opacity: 0.6;
	}
	.sheet {
		position: absolute;
		inset-inline: 0;
		margin-inline: auto;
		inset-block-start: 24px;
		inset-block-end: 88px;
		inline-size: 720px;
		max-inline-size: calc(100% - 52px);
		padding: 14px 16px 12px;
		overflow: hidden;
	}
</style>
