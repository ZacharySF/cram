<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Globe from '@lucide/svelte/icons/globe';
	import type { Visibility } from '../people.ts';

	/** Who sees a course: lock (only you), friends, or globe (everyone), with the words unless `bare`. */
	let { v, bare = false }: { v: Visibility; bare?: boolean } = $props();
	const SEEN = {
		private: { icon: Lock, words: 'Only you' },
		friends: { icon: Users, words: 'Friends' },
		public: { icon: Globe, words: 'Everyone' }
	};
	const s = $derived(SEEN[v]);
</script>

<span class="seen {v}" title={s.words}>
	<s.icon aria-hidden="true" />
	{#if !bare}<span>{s.words}</span>{/if}
</span>

<style>
	.seen {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink-3);
		font: 500 12.5px / 1 var(--pk-ui);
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
