<script lang="ts" module>
	/**
	 * One choice. Options that share a `group` and sit next to each other go under its header. `disabled` with words
	 * says why it can't be picked ("Attached"), shown beside it and read with it.
	 */
	export type SelectOption<T extends string = string> = { value: T; label: string; group?: string; disabled?: string | boolean };
</script>

<script lang="ts" generics="T extends string">
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import { dissolve } from './dither.ts';

	/**
	 * A dropdown in CRAM's look: a square trigger with a hairline, its value in Geist Mono and a chevron, over a list in
	 * an opaque raised pane whose options take the dither strip at their foot (faint on hover and under the keyboard,
	 * the accent on the chosen one). It is an ARIA select-only combobox: arrows, Home/End, Page Up/Down, typing a
	 * label's first letters, Enter or Space to pick, Esc and Tab to close. Past ten options a search box filters them
	 * (an editable combobox then). The list sits in the top layer, below the trigger or above it near the window's
	 * foot, kept inside the window and inside the dock, sheet or drawer the trigger is in.
	 *
	 * `look`: `field` (full width, a form's), `chip` (small, inline), `add` (dashed with a plus, for "Add a unit"
	 * pickers). `reset`: a picker that does something: picking calls `onchange` and the trigger goes back to the
	 * placeholder.
	 */
	let {
		options,
		value = $bindable(),
		placeholder = 'Pick one',
		label,
		labelledby,
		look = 'field',
		reset = false,
		searchable,
		disabled = false,
		title,
		onchange,
		icon
	}: {
		options: readonly SelectOption<T>[];
		/** Shows the placeholder while it matches no option. */
		value?: T;
		placeholder?: string;
		/** The accessible name when no visible label names it (`labelledby`). */
		label?: string;
		labelledby?: string;
		look?: 'field' | 'chip' | 'add';
		reset?: boolean;
		/** Defaults to on past ten options. */
		searchable?: boolean;
		disabled?: boolean;
		title?: string;
		onchange?: (v: T) => void;
		icon?: Snippet;
	} = $props();

	const uid = $props.id();
	const listId = `${uid}-list`;
	const optId = (i: number) => `${uid}-o${i}`;

	let trigger = $state<HTMLButtonElement>();
	let pop = $state<HTMLDivElement>();
	let list = $state<HTMLDivElement>();
	let search = $state<HTMLInputElement>();
	let open = $state(false);
	let query = $state('');
	let active = $state(-1);
	let place = $state<{ left: number; width: number; top?: number; bottom?: number; max: number }>({ left: 0, width: 240, top: 0, max: 320 });

	const finds = $derived(searchable ?? options.length > 10);
	const chosen = $derived(reset ? undefined : options.find((o) => o.value === value));
	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return q ? options.filter((o) => o.label.toLowerCase().includes(q) || o.group?.toLowerCase().includes(q)) : [...options];
	});
	/** The shown options in runs by group, each with its index in `shown`. */
	const runs = $derived.by(() => {
		const out: { group?: string; items: { o: SelectOption<T>; i: number }[] }[] = [];
		shown.forEach((o, i) => {
			const last = out.at(-1);
			if (last && last.group === o.group) last.items.push({ o, i });
			else out.push({ group: o.group, items: [{ o, i }] });
		});
		return out;
	});
	const enabled = (i: number) => i >= 0 && i < shown.length && !shown[i].disabled;

	function first(from: number, step: 1 | -1): number {
		for (let i = from; i >= 0 && i < shown.length; i += step) if (enabled(i)) return i;
		return -1;
	}

	function show(at: 'chosen' | 'first' | 'last' = 'chosen') {
		if (disabled || open) return;
		query = '';
		open = true;
		const c = chosen ? options.indexOf(chosen) : -1;
		active = at === 'last' ? first(options.length - 1, -1) : at === 'chosen' && c >= 0 ? c : first(0, 1);
	}

	/** A new filter starts at its first match. */
	function filter(q: string) {
		query = q;
		active = first(0, 1);
	}

	function hide(refocus = true) {
		if (!open) return;
		open = false;
		query = '';
		if (refocus && pop?.contains(document.activeElement)) trigger?.focus();
	}

	function pick(i: number) {
		if (!enabled(i)) return;
		const v = shown[i].value;
		hide();
		trigger?.focus();
		if (!reset) value = v;
		onchange?.(v);
	}

	function move(to: number) {
		if (!shown.length) return;
		const i = Math.max(0, Math.min(shown.length - 1, to));
		// skip disabled ones in the direction of travel, staying put when none is left
		const step = to >= active ? 1 : -1;
		const next = first(i, step);
		active = next >= 0 ? next : first(i, step === 1 ? -1 : 1);
	}

	// typing a label's first letters jumps to it (the list without a search box)
	let typed = '';
	let typedAt = 0;
	function typeahead(ch: string) {
		const now = performance.now();
		typed = now - typedAt > 600 ? ch : typed + ch;
		typedAt = now;
		const same = typed.length > 1 && [...typed].every((c) => c === typed[0]);
		const needle = (same ? typed[0] : typed).toLowerCase();
		const from = same || typed.length === 1 ? active + 1 : Math.max(active, 0);
		for (let k = 0; k < shown.length; k++) {
			const i = (from + k) % shown.length;
			if (enabled(i) && shown[i].label.toLowerCase().startsWith(needle)) {
				active = i;
				return;
			}
		}
	}

	const printable = (e: KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

	function key(e: KeyboardEvent) {
		const inSearch = e.currentTarget === search;
		if (!open) {
			if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') show('chosen');
			else if (e.key === 'ArrowUp') show(chosen ? 'chosen' : 'last');
			else if (e.key === 'Home') show('first');
			else if (e.key === 'End') show('last');
			else if (printable(e)) {
				show('chosen');
				if (finds) filter(e.key);
				else typeahead(e.key);
			} else return;
			e.preventDefault();
			return;
		}
		switch (e.key) {
			case 'ArrowDown':
				if (e.altKey) return;
				move(active + 1);
				break;
			case 'ArrowUp':
				if (e.altKey) return hide();
				move(active - 1);
				break;
			case 'PageDown':
				move(active + 10);
				break;
			case 'PageUp':
				move(active - 10);
				break;
			case 'Home':
			case 'End':
				// in the search box they move the caret
				if (inSearch) return;
				active = e.key === 'Home' ? first(0, 1) : first(shown.length - 1, -1);
				break;
			case 'Enter':
				pick(active);
				break;
			case ' ':
				if (inSearch) return;
				if (typed && performance.now() - typedAt < 600) typeahead(' ');
				else pick(active);
				break;
			case 'Escape':
				// the list closes; the sheet or dock under it stays
				e.stopPropagation();
				hide();
				trigger?.focus();
				break;
			case 'Tab':
				// from the trigger, focus moves on as usual; from the search box (in the top layer, outside the page's
				// tab order) it comes back to the trigger, and the next Tab moves on
				hide(false);
				if (!inSearch) return;
				trigger?.focus();
				break;
			default:
				if (!inSearch && printable(e)) {
					typeahead(e.key);
					break;
				}
				return;
		}
		e.preventDefault();
	}

	// the active option stays in view
	$effect(() => {
		if (!open || active < 0) return;
		document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' });
	});
	/** Below the trigger, or above it when the room is below is short; inside the window and the pane around it. */
	function reposition() {
		if (!trigger || !pop || !list) return;
		const r = trigger.getBoundingClientRect();
		const M = 6;
		const host = trigger.closest('aside, [role="dialog"]')?.getBoundingClientRect();
		const left0 = Math.max(M, (host?.left ?? 0) + M);
		const right0 = Math.min(innerWidth - M, (host?.right ?? innerWidth) - M);
		const room = Math.max(160, right0 - left0);
		const width = look === 'field' ? Math.min(room, Math.max(r.width, 220)) : Math.min(room, Math.max(r.width, 240), 360);
		const left = Math.max(left0, Math.min(r.left, right0 - width));
		const need = list.scrollHeight + (search?.parentElement?.offsetHeight ?? 0) + 2;
		const below = innerHeight - r.bottom - M - 4;
		const above = r.top - M - 4;
		const up = below < Math.min(need, 240) && above > below;
		const max = Math.min(340, up ? above : below);
		place = up ? { left, width, bottom: innerHeight - r.top + 4, max } : { left, width, top: r.bottom + 4, max };
	}

	$effect(() => {
		if (!open || !pop) return;
		const el = pop;
		try {
			el.showPopover?.();
		} catch {
			// already shown, or the popover API is missing: it is a fixed layer either way
		}
		reposition();
		// not on touch screens: the keyboard would cover the list
		if (finds && !matchMedia('(pointer: coarse)').matches) search?.focus();
		const away = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!el.contains(t) && !trigger?.contains(t)) hide(false);
		};
		const follow = (e: Event) => {
			if (!el.contains(e.target as Node)) reposition();
		};
		document.addEventListener('pointerdown', away, true);
		addEventListener('scroll', follow, true);
		addEventListener('resize', reposition);
		return () => {
			document.removeEventListener('pointerdown', away, true);
			removeEventListener('scroll', follow, true);
			removeEventListener('resize', reposition);
		};
	});
	// the list's height changes as the filter narrows it
	$effect(() => {
		void shown.length;
		if (open) requestAnimationFrame(reposition);
	});
</script>

<button
	bind:this={trigger}
	type="button"
	class="trigger {look} dx-dith"
	class:open
	role="combobox"
	aria-haspopup="listbox"
	aria-expanded={open}
	aria-controls={listId}
	aria-activedescendant={open && !finds && active >= 0 ? optId(active) : undefined}
	aria-label={label}
	aria-labelledby={labelledby}
	{disabled}
	{title}
	onclick={() => (open ? hide() : show())}
	onkeydown={key}
	onblur={(e) => {
		// focus leaving to anything but the list closes it
		const to = e.relatedTarget as Node | null;
		if (open && to && !pop?.contains(to)) hide(false);
	}}
>
	{#if look === 'add'}<Plus class="select-lead" aria-hidden="true" />{:else if icon}{@render icon()}{/if}
	<span class="value" class:placeholder={!chosen}>{chosen?.label ?? placeholder}</span>
	{#if look !== 'add'}<ChevronDown class="select-chev" aria-hidden="true" />{/if}
</button>

{#if open}
	<div
		bind:this={pop}
		popover="manual"
		class="pop"
		class:up={place.bottom !== undefined}
		style:left={`${place.left}px`}
		style:top={place.top === undefined ? 'auto' : `${place.top}px`}
		style:bottom={place.bottom === undefined ? 'auto' : `${place.bottom}px`}
		style:inline-size={`${place.width}px`}
		style:max-block-size={`${place.max}px`}
		transition:dissolve={{ duration: 120 }}
	>
		{#if finds}
			<div class="find">
				<Search aria-hidden="true" />
				<input
					bind:this={search}
					value={query}
					oninput={(e) => filter(e.currentTarget.value)}
					type="text"
					role="combobox"
					aria-autocomplete="list"
					aria-expanded="true"
					aria-controls={listId}
					aria-activedescendant={active >= 0 ? optId(active) : undefined}
					aria-label={`Filter ${label ?? 'the choices'}`}
					placeholder="Filter"
					autocomplete="off"
					spellcheck="false"
					onkeydown={key}
					onblur={(e) => {
						const to = e.relatedTarget as Node | null;
						if (to && to !== trigger && !pop?.contains(to)) hide(false);
					}}
				/>
			</div>
		{/if}
		<div bind:this={list} class="list" role="listbox" id={listId} aria-label={label} aria-labelledby={labelledby}>
			{#snippet option(o: SelectOption<T>, i: number)}
				<!-- picked with the pointer here; the keyboard drives the options from the trigger or the search box -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
				<div
					id={optId(i)}
					class="opt dx-dith"
					class:hot={i === active}
					role="option"
					aria-selected={o.value === chosen?.value}
					aria-disabled={o.disabled ? true : undefined}
					onpointerdown={(e) => e.preventDefault()}
					onpointermove={() => (active = i)}
					onclick={() => pick(i)}
				>
					<span class="name">{o.label}</span>
					{#if typeof o.disabled === 'string'}<span class="why">{o.disabled}</span>{/if}
					{#if o.value === chosen?.value}<Check class="select-tick" aria-hidden="true" />{/if}
				</div>
			{/snippet}
			{#each runs as run, k (k)}
				{#if run.group !== undefined}
					<div role="group" aria-labelledby={`${uid}-g${k}`}>
						<div class="head" id={`${uid}-g${k}`} role="presentation">{run.group}</div>
						{#each run.items as { o, i } (o.value)}{@render option(o, i)}{/each}
					</div>
				{:else}
					{#each run.items as { o, i } (o.value)}{@render option(o, i)}{/each}
				{/if}
			{/each}
			{#if !shown.length}<p class="none">Nothing matches “{query.trim()}”.</p>{/if}
		</div>
	</div>
{/if}

<style>
	.trigger {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-inline-size: 0;
		min-block-size: var(--dx-tap);
		padding: 0 8px 0 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		font-family: var(--dx-mono);
		font-size: 12px;
		line-height: 1.3;
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.trigger.field {
		display: flex;
		inline-size: 100%;
	}
	.trigger:hover {
		border-color: var(--dx-line-3);
	}
	.trigger.open,
	.trigger:focus-visible {
		border-color: var(--dx-accent);
	}
	.trigger:focus-visible {
		outline-offset: 2px;
	}
	.trigger:disabled {
		cursor: not-allowed;
		color: var(--dx-ink-3);
		border-color: var(--dx-line);
	}
	.value {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.placeholder {
		color: var(--dx-ink-3);
	}
	.trigger :global(.select-chev) {
		flex: none;
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
		transition: transform 160ms var(--dx-ease);
	}
	.trigger.open :global(.select-chev) {
		transform: rotate(180deg);
		color: var(--dx-ink);
	}
	.trigger.chip {
		min-block-size: 26px;
		padding: 0 6px 0 8px;
		gap: 6px;
		border-radius: var(--dx-r-sm);
		font-size: 11px;
		color: var(--dx-ink-2);
	}
	.trigger.add {
		min-block-size: 26px;
		padding: 0 10px 0 7px;
		gap: 6px;
		border-style: dashed;
		border-radius: var(--dx-r-sm);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.trigger.add:hover,
	.trigger.add.open {
		color: var(--dx-ink);
	}
	.trigger.add .placeholder {
		color: inherit;
	}
	.trigger :global(.select-lead) {
		flex: none;
		inline-size: 12px;
		block-size: 12px;
	}
	@media (pointer: coarse) {
		.trigger.chip,
		.trigger.add {
			min-block-size: var(--dx-tap);
		}
	}

	/* the list: an opaque raised pane in the top layer */
	.pop {
		position: fixed;
		inset: auto;
		margin: 0;
		padding: 0;
		z-index: 90;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		box-shadow: 0 18px 44px -14px oklch(0 0 0 / 0.7);
	}
	.pop.up {
		box-shadow: 0 -10px 36px -16px oklch(0 0 0 / 0.6);
	}
	.find {
		flex: none;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 10px;
		border-block-end: 1px solid var(--dx-line);
	}
	.find :global(svg) {
		flex: none;
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
	}
	.find input {
		flex: 1;
		min-inline-size: 0;
		min-block-size: var(--dx-tap);
		padding: 0;
		border: 0;
		outline: none;
		background: none;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink);
	}
	.find input::placeholder {
		color: var(--dx-ink-3);
	}
	.find:focus-within {
		border-block-end-color: var(--dx-accent);
	}
	.list {
		flex: 1 1 auto;
		min-block-size: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 4px 0;
	}
	.head {
		position: sticky;
		top: -4px;
		z-index: 1;
		padding: 8px 12px 4px;
		background: var(--dx-pane-solid);
		font-family: var(--dx-mono);
		font-size: 10.5px;
		line-height: 1.3;
		color: var(--dx-ink-3);
	}
	[role='group'] + [role='group'] .head {
		border-block-start: 1px solid var(--dx-line);
		margin-block-start: 4px;
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 32px;
		padding: 6px 12px;
		font-size: 13px;
		line-height: 1.35;
		color: var(--dx-ink-2);
		cursor: pointer;
		user-select: none;
	}
	.opt.hot {
		color: var(--dx-ink);
	}
	.opt.hot::before {
		opacity: 1;
	}
	.opt[aria-selected='true'] {
		color: var(--dx-ink);
	}
	.opt[aria-disabled='true'] {
		cursor: not-allowed;
		color: var(--dx-ink-3);
	}
	.opt[aria-disabled='true']::before {
		opacity: 0;
	}
	.name {
		flex: 1;
		min-inline-size: 0;
		text-wrap: pretty;
	}
	.why {
		flex: none;
		font-family: var(--dx-mono);
		font-size: 10.5px;
		color: var(--dx-ink-3);
	}
	.opt :global(.select-tick) {
		flex: none;
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent-ink);
	}
	.none {
		padding: 10px 12px;
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	@media (pointer: coarse) {
		.opt {
			min-block-size: var(--dx-tap);
		}
	}
</style>
