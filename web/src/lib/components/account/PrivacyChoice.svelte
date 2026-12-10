<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Globe from '@lucide/svelte/icons/globe';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { Visibility } from '#lib/api/bindings.ts';

	/**
	 * Who can see a course on your profile: Only me · Friends · Everyone, as a pill radio group (arrow keys move the
	 * choice), with a line saying what the choice means. `onchange` fires on a pick, after `value` is set.
	 */
	let {
		value = $bindable('private'),
		disabled = false,
		onchange
	}: { value?: Visibility; disabled?: boolean; onchange?: (v: Visibility) => void } = $props();
	const uid = $props.id();

	const WHO: { value: Visibility; label: string; icon: typeof Lock }[] = [
		{ value: 'private', label: 'Only me', icon: Lock },
		{ value: 'friends', label: 'Friends', icon: Users },
		{ value: 'public', label: 'Everyone', icon: Globe }
	];
	const SAYS: Record<Visibility, string> = {
		private: 'Only you see it. It never shows on your profile.',
		friends: 'Your friends see it on your profile and can add their own copy.',
		public: 'Anyone who opens your profile sees it and can add a copy.'
	};

	function pick(v: Visibility) {
		if (disabled || v === value) return;
		value = v;
		onchange?.(v);
	}
	function key(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const j = (i + d + WHO.length) % WHO.length;
		pick(WHO[j].value);
		((e.currentTarget as HTMLElement).parentElement?.children[j] as HTMLElement | undefined)?.focus();
	}
</script>

<div class="who">
	<span class="dx-label" id={`${uid}-who`}>Who can see it</span>
	<div class="seg" role="radiogroup" aria-labelledby={`${uid}-who`}>
		{#each WHO as o, i (o.value)}
			{@const Icon = o.icon}
			<button
				type="button"
				role="radio"
				aria-checked={value === o.value}
				tabindex={value === o.value ? 0 : -1}
				class:on={value === o.value}
				{disabled}
				onclick={() => pick(o.value)}
				onkeydown={(e) => key(e, i)}
			>
				{#if value === o.value}<DitherFill ramp="up" from={-0.2} to={0.6} cell={2} colors={[ink.accent]} />{/if}
				<span class="in"><Icon aria-hidden="true" />{o.label}</span>
			</button>
		{/each}
	</div>
	<p class="dx-hint">{SAYS[value]}</p>
</div>

<style>
	.who {
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	.seg {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	button {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		min-block-size: calc(var(--dx-tap) - 6px);
		padding: 0 14px;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r-sm);
		font-family: var(--dx-sans);
		font-size: 13px;
		font-weight: 500;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	button:hover:not(:disabled) {
		color: var(--dx-ink);
	}
	button:disabled {
		cursor: default;
	}
	button.on {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	.in {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.in :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	p {
		margin: 0;
	}
</style>
