<script lang="ts" module>
	import type { Visibility } from '#lib/api/bindings.ts';

	/** Who sees a course, in words (as the privacy choice says them; a private one only ever shows to its owner). */
	export const VISIBILITY_WORDS: Record<Visibility, string> = { private: 'Only me', friends: 'Friends', public: 'Everyone' };
</script>

<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Globe from '@lucide/svelte/icons/globe';

	/** Who sees a course: lock (only you), friends, or globe (everyone), with the words unless `label` is false. */
	let { visibility, label = true }: { visibility: Visibility; label?: boolean } = $props();
	const ICONS = { private: Lock, friends: Users, public: Globe };
	const Icon = $derived(ICONS[visibility]);
	const words = $derived(VISIBILITY_WORDS[visibility]);
</script>

<span class="seen {visibility}" title={label ? undefined : words} aria-label={label ? undefined : words}>
	<Icon aria-hidden="true" />
	{#if label}<span>{words}</span>{/if}
</span>

<style>
	.seen {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink-3);
		font: 500 12.5px / 1 var(--dx-sans);
		white-space: nowrap;
	}
	.seen :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.private {
		color: var(--dx-ink-2);
	}
</style>
