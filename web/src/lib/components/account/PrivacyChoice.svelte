<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Globe from '@lucide/svelte/icons/globe';
	import { account } from '#lib/account.svelte.ts';
	import type { Visibility } from '#lib/api/bindings.ts';

	/**
	 * Who can see a course on your profile: Only me · Friends · Everyone, a square segmented radio group (arrow keys
	 * move the choice; the pick wears the accent dither), with a line saying exactly what the choice means. `shared`
	 * says the course already has a share link (else Friends and Everyone apply once it's shared); signed out, the line
	 * says it waits for a sign-in. `bare` drops the label and the line, for a row that says them once above a list
	 * (`label` then names the group for assistive tech). `onchange` fires on a pick, after `value` is set.
	 */
	let {
		value = $bindable('private'),
		disabled = false,
		shared = false,
		bare = false,
		label = 'Who can see it',
		onchange
	}: { value?: Visibility; disabled?: boolean; shared?: boolean; bare?: boolean; label?: string; onchange?: (v: Visibility) => void } = $props();
	const uid = $props.id();

	const WHO: { value: Visibility; label: string; icon: typeof Lock }[] = [
		{ value: 'private', label: 'Only me', icon: Lock },
		{ value: 'friends', label: 'Friends', icon: Users },
		{ value: 'public', label: 'Everyone', icon: Globe }
	];
	const signedIn = $derived(!!account.current?.signedIn);
	const says = $derived.by(() => {
		if (value === 'private') return 'Only you see it. It never shows on your profile.';
		const who = value === 'friends' ? 'your friends see it on your profile and can add their own copy' : 'anyone who opens your profile sees it and can add a copy';
		const when = [!shared && 'you share it', !signedIn && 'you sign in'].filter(Boolean).join(' and ');
		const line = when ? `Once ${when}, ${who}.` : `${who[0].toUpperCase()}${who.slice(1)}.`;
		return when ? `${line} Until then only you see it.` : line;
	});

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
	{#if !bare}<span class="dx-label" id={`${uid}-who`}>{label}</span>{/if}
	<div
		class="seg"
		role="radiogroup"
		aria-label={bare ? label : undefined}
		aria-labelledby={bare ? undefined : `${uid}-who`}
		aria-describedby={bare ? undefined : `${uid}-says`}
	>
		{#each WHO as o, i (o.value)}
			{@const Icon = o.icon}
			<button
				type="button"
				role="radio"
				class="dx-dith"
				aria-checked={value === o.value}
				tabindex={value === o.value ? 0 : -1}
				{disabled}
				onclick={() => pick(o.value)}
				onkeydown={(e) => key(e, i)}
			>
				<Icon aria-hidden="true" />{o.label}
			</button>
		{/each}
	</div>
	{#if !bare}<p class="dx-hint" id={`${uid}-says`} aria-live="polite">{says}</p>{/if}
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
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-block-size: calc(var(--dx-tap) - 6px);
		padding: 0 14px;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r-sm);
		font: 400 12px / 1 var(--dx-mono);
		color: var(--dx-ink-3);
		cursor: pointer;
		transition:
			color 140ms var(--dx-ease),
			border-color 140ms var(--dx-ease);
	}
	button:hover:not(:disabled) {
		color: var(--dx-ink);
	}
	button:disabled {
		cursor: default;
		opacity: 0.7;
	}
	button[aria-checked='true'] {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	button :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	p {
		margin: 0;
		max-inline-size: 52ch;
	}
</style>
