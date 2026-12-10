<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import House from '@lucide/svelte/icons/house';
	import { goto } from '$app/navigation';
	import { dissolve } from '#lib/dx/dither.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * The course name with a quiet line under it (`sub`: the exam countdown); opens a menu of the other courses. `side`:
	 * the full-width block at the top of the sidebar (the course code with its subject under it), folding to initials in
	 * the icon strip (`compact`). The menu is moved out to the app root and placed with fixed coordinates, so a pane
	 * that clips or scrolls (the folded dock) never cuts it: under the trigger, or beside the dock when folded.
	 */
	let { current, sub = '', side = false, compact = false }: { current: Course; sub?: string; side?: boolean; compact?: boolean } = $props();
	const initials = $derived(
		current.title
			.split(/\s+/)
			.map((w) => (/^\d/.test(w) ? w.slice(0, 3) : w[0]))
			.join('')
			.slice(0, 4)
			.toUpperCase()
	);

	let open = $state(false);
	let menu = $state<HTMLElement>();
	let button = $state<HTMLButtonElement>();
	const courses = $derived(live.courses.value ?? [current]);

	$effect(() => {
		if (!open) return;
		menu?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
		const away = (e: PointerEvent) => {
			if (!menu?.contains(e.target as Node) && !button?.contains(e.target as Node)) open = false;
		};
		addEventListener('pointerdown', away);
		return () => removeEventListener('pointerdown', away);
	});

	let at = $state<{ top: number; left: number; width: number } | null>(null);
	/** Puts the open menu under the trigger (beside the pane it sits in when folded), inside the window. */
	function place(el: HTMLElement) {
		if (!button) return;
		const r = button.getBoundingClientRect();
		const width = side && !compact ? Math.max(r.width, 280) : 280;
		let left = r.left;
		let top = r.bottom + 6;
		if (compact) {
			left = (button.closest('.dx-pane')?.getBoundingClientRect().right ?? r.right) + 8;
			top = r.top;
		}
		at = {
			left: Math.max(8, Math.min(left, innerWidth - width - 8)),
			top: Math.max(8, Math.min(top, innerHeight - el.offsetHeight - 8)),
			width
		};
	}
	/** Keeps the open menu placed while the window resizes or anything scrolls. */
	function follow(el: HTMLElement) {
		const again = () => place(el);
		again();
		addEventListener('resize', again);
		addEventListener('scroll', again, true);
		return () => {
			removeEventListener('resize', again);
			removeEventListener('scroll', again, true);
		};
	}
	/** The menu's layer lives at the app root (where the theme's variables are), out of any pane that clips. */
	function portal(layer: HTMLElement) {
		(layer.closest('.dx.root') ?? document.body).append(layer);
		return () => layer.remove();
	}

	function key(e: KeyboardEvent) {
		const items = [...(menu?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
		const i = items.indexOf(document.activeElement as HTMLElement);
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			items[(i + 1) % items.length]?.focus();
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			items[(i - 1 + items.length) % items.length]?.focus();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			open = false;
			button?.focus();
		}
	}
	function go(path: string) {
		open = false;
		void goto(path);
	}
</script>

<div class="switch" class:side class:compact>
	<button bind:this={button} type="button" class="trigger dx-dith" aria-haspopup="menu" aria-expanded={open} aria-label={`Course: ${current.title}${sub ? ` · ${sub}` : ''}`} title={sub ? `${current.title} · ${sub}` : current.title} onclick={() => (open = !open)}>
		{#if side}<span class="avatar" aria-hidden="true">{initials}</span>{/if}
		<span class="name">
			<span class="title">{current.title}</span>
			{#if side && current.subject && current.subject !== current.title}<span class="code">{current.subject}</span>{/if}
			{#if sub}<span class="sub">{sub}</span>{/if}
		</span>
		<ChevronDown size={14} aria-hidden="true" />
	</button>
	<div class="layer" {@attach portal}>
		{#if open}
			<!-- svelte-ignore a11y_interactive_supports_focus -->
			<div
				bind:this={menu}
				class="menu dx-pane dx-raised"
				role="menu"
				aria-label="Courses"
				tabindex="-1"
				onkeydown={key}
				style:inset-block-start={at ? `${at.top}px` : null}
				style:inset-inline-start={at ? `${at.left}px` : null}
				style:inline-size={at ? `${at.width}px` : null}
				style:visibility={at ? null : 'hidden'}
				{@attach follow}
				transition:dissolve={{ duration: 140 }}
			>
				{#each courses as c (c.id)}
					<button type="button" role="menuitem" class="dx-dith" class:on={c.id === current.id} onclick={() => go(`/c/${c.id}`)}>
						<span class="course">{c.title}</span>
						<span class="dx-label">{c.subject}</span>
					</button>
				{/each}
				<hr />
				<button type="button" role="menuitem" class="cmd dx-dith" onclick={() => go('/')}><House size={14} aria-hidden="true" /> All courses</button>
				<button
					type="button"
					role="menuitem"
					class="cmd dx-dith"
					onclick={() => {
						open = false;
						ui.newCourse = true;
					}}><Plus size={14} aria-hidden="true" /> New course</button
				>
			</div>
		{/if}
	</div>
</div>

<style>
	.switch {
		min-inline-size: 0;
	}
	.layer {
		display: contents;
	}
	.trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding: 0 8px 0 10px;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
		max-inline-size: min(280px, 40vw);
	}
	.trigger[aria-expanded='true'] {
		border-color: var(--dx-line-2);
	}
	.trigger :global(svg) {
		color: var(--dx-ink-3);
		flex: none;
	}
	.name {
		display: grid;
		min-inline-size: 0;
		line-height: 1.25;
	}
	.title,
	.sub,
	.code {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.title {
		font-family: var(--dx-pixel);
		font-size: 17px;
		line-height: 1.2;
	}
	.sub {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.code {
		font-size: 12.5px;
		color: var(--dx-ink-2);
	}
	.course {
		font-family: var(--dx-pixel);
		font-size: 15px;
		color: var(--dx-ink);
	}
	.menu {
		position: fixed;
		z-index: 50;
		max-block-size: calc(100dvh - 16px);
		overflow-y: auto;
		box-sizing: border-box;
		padding: 4px;
		display: grid;
		gap: 1px;
		border-radius: var(--dx-r);
	}
	.menu button {
		display: grid;
		gap: 1px;
		text-align: start;
		padding: 7px 10px;
		min-block-size: var(--dx-tap);
		background: none;
		border: 0;
		border-radius: var(--dx-r);
		font: inherit;
		cursor: pointer;
		color: var(--dx-ink-2);
	}
	.menu button:hover,
	.menu button:focus-visible {
		color: var(--dx-ink);
	}
	.menu .cmd {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	hr {
		border: 0;
		border-block-start: 1px solid var(--dx-line);
		margin: 4px 0;
	}
	.avatar {
		display: none;
	}
	/* the block under the logo: the course in pixel type, its subject and the exam line under it, in a hairline box */
	.side .trigger {
		inline-size: 100%;
		max-inline-size: none;
		align-items: flex-start;
		border: 1px solid var(--dx-line);
		padding: 9px 8px 9px 11px;
		background: var(--dx-sunk);
	}
	.side .trigger > :global(svg) {
		margin-block-start: 3px;
	}
	.side .name {
		flex: 1;
		gap: 2px;
	}
	.side .title {
		font-size: 19px;
	}
	.compact .trigger {
		justify-content: center;
		padding: 0;
		min-block-size: 40px;
		border: 0;
		background: none;
	}
	.compact .name,
	.compact .trigger > :global(svg) {
		display: none;
	}
	.compact .avatar {
		display: grid;
		place-items: center;
		inline-size: 38px;
		block-size: 38px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		font-family: var(--dx-pixel);
		font-size: 11px;
		overflow: hidden;
	}
	@media (max-width: 760px) {
		.trigger {
			max-inline-size: 46vw;
			padding-inline-start: 8px;
		}
	}
</style>
