<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import House from '@lucide/svelte/icons/house';
	import { goto } from '$app/navigation';
	import { dissolve } from '#lib/dx/dither.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The course name in the top bar, with a quiet line under it (`sub`: the exam countdown); opens a menu of the other courses. */
	let { current, sub = '' }: { current: Course; sub?: string } = $props();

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

<div class="switch">
	<button bind:this={button} type="button" class="trigger" aria-haspopup="menu" aria-expanded={open} title={sub ? `${current.title} · ${sub}` : current.title} onclick={() => (open = !open)}>
		<span class="name">
			<span class="title">{current.title}</span>
			{#if sub}<span class="sub">{sub}</span>{/if}
		</span>
		<ChevronDown size={14} aria-hidden="true" />
	</button>
	{#if open}
		<!-- svelte-ignore a11y_interactive_supports_focus -->
		<div bind:this={menu} class="menu dx-pane dx-raised" role="menu" aria-label="Courses" tabindex="-1" onkeydown={key} transition:dissolve={{ duration: 140 }}>
			{#each courses as c (c.id)}
				<button type="button" role="menuitem" class:on={c.id === current.id} onclick={() => go(`/c/${c.id}`)}>
					<span class="course">{c.title}</span>
					<span class="dx-label">{c.subject}</span>
				</button>
			{/each}
			<hr />
			<button type="button" role="menuitem" class="cmd" onclick={() => go('/')}><House size={14} aria-hidden="true" /> All courses</button>
			<button
				type="button"
				role="menuitem"
				class="cmd"
				onclick={() => {
					open = false;
					ui.newCourse = true;
				}}><Plus size={14} aria-hidden="true" /> New course</button
			>
		</div>
	{/if}
</div>

<style>
	.switch {
		position: relative;
		min-inline-size: 0;
	}
	.trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding: 0 10px 0 12px;
		background: none;
		border: 1px solid transparent;
		border-radius: 999px;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
		max-inline-size: min(280px, 40vw);
	}
	.trigger:hover,
	.trigger[aria-expanded='true'] {
		background: var(--dx-line);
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
	.sub {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.title {
		font-size: 14.5px;
		font-weight: 600;
	}
	.sub {
		font-size: 12px;
		color: var(--dx-ink-3);
	}
	.course {
		font-weight: 600;
		color: var(--dx-ink);
	}
	.menu {
		position: absolute;
		z-index: 50;
		inset-block-start: calc(100% + 6px);
		inset-inline-start: 0;
		min-inline-size: 280px;
		padding: 6px;
		display: grid;
		gap: 2px;
		border-radius: 12px;
	}
	.menu button {
		display: grid;
		gap: 1px;
		text-align: start;
		padding: 8px 10px;
		min-block-size: var(--dx-tap);
		background: none;
		border: 0;
		border-radius: 8px;
		font: inherit;
		cursor: pointer;
		color: var(--dx-ink-2);
	}
	.menu button:hover,
	.menu button:focus-visible {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.menu button.on {
		background: var(--dx-line);
	}
	.menu .cmd {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
	}
	hr {
		border: 0;
		border-block-start: 1px solid var(--dx-line);
		margin: 4px 0;
	}
	@media (max-width: 760px) {
		.trigger {
			max-inline-size: 46vw;
			padding-inline-start: 8px;
		}
	}
</style>
