<script lang="ts">
	import type { Draft } from './draft.svelte.ts';

	/** Step 2: what the course is called. The code or short name is the title; the subject says what it is. */
	let { draft, autofocus = true }: { draft: Draft; autofocus?: boolean } = $props();
</script>

<div class="name">
	<label class="dx-field">
		<span class="dx-label">Course</span>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="dx-input big" bind:value={draft.title} placeholder="MATH 251" autocomplete="off" required {autofocus} />
		<span class="dx-hint">The code or the short name you use for it.</span>
	</label>
	<label class="dx-field">
		<span class="dx-label">Subject <span class="dx-faint">(optional)</span></span>
		<input class="dx-input big" bind:value={draft.subject} placeholder="Engineering Mathematics III" autocomplete="off" />
		<span class="dx-hint">What it’s about, in words. CRAM uses both to find its way around your material.</span>
	</label>
</div>

<style>
	.name {
		display: grid;
		gap: 22px;
	}
	.big {
		min-block-size: 52px;
		font-size: 20px;
	}
</style>
