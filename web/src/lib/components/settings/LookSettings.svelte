<script lang="ts">
	import Pipette from '@lucide/svelte/icons/pipette';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Button from '#lib/dx/Button.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { toggleCat } from '#lib/cat/cat.ts';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { oklchHex } from '#lib/dx/colour.ts';
	import { PALETTES, PALETTE_IDS, SWATCHES, hueAccent, ink, theme, type AccentId, type ChatId, type PaletteId } from '#lib/dx/theme.svelte.ts';

	/**
	 * Profile → Look: the world (Dusk, Ember or Tide: grounds, hairlines and the sweep), its accent (the world's own, a
	 * swatch, or any colour picked by hand; it shows through the dither and the accent ink), and the chat colour (your
	 * side of a chat; the accent unless chosen), beside a small live preview. Every pick applies everywhere at once and
	 * is saved on this computer. `compact` (a course's settings): the palette and the accent only, with the way to
	 * the rest in your profile.
	 */
	/** a swatch: `name` under it, `label` (when longer) read out */
	type Option = { id: string; name: string; label?: string; colors: string[] };
	let { compact = false }: { compact?: boolean } = $props();

	const worlds: Option[] = PALETTE_IDS.map((id) => ({ id, name: PALETTES[id].name, label: `${PALETTES[id].name}: ${PALETTES[id].about}`, colors: [PALETTES[id].a1, PALETTES[id].a2, PALETTES[id].a3] }));
	const accents = $derived<Option[]>([
		{ id: 'world', name: PALETTES[theme.world].name, label: `${PALETTES[theme.world].name}’s own accent`, colors: [PALETTES[theme.world].accent] },
		...SWATCHES.map((s) => ({ id: s.id, name: s.name, colors: [hueAccent(s.hue)] }))
	]);
	const chats = $derived<Option[]>([
		{ id: 'match', name: 'Match', label: 'Match the accent', colors: [ink.accent] },
		...SWATCHES.map((s) => ({ id: s.id, name: s.name, colors: [hueAccent(s.hue)] }))
	]);

	const accentName = $derived(
		theme.accent === 'world' ? `${PALETTES[theme.world].name}’s own` : theme.accent === 'custom' ? 'Your colour' : (SWATCHES.find((s) => s.id === theme.accent)?.name ?? '')
	);
	const chatName = $derived(
		theme.chat === 'match' ? 'Matches the accent' : theme.chat === 'custom' ? 'Your colour' : (SWATCHES.find((s) => s.id === theme.chat)?.name ?? '')
	);
	const isDefault = $derived(theme.world === 'dusk' && theme.accent === 'world' && theme.chat === 'match');

	function setWorld(id: string) {
		theme.world = id as PaletteId;
		theme.save();
	}
	function setAccent(id: string) {
		theme.accent = id as AccentId;
		theme.save();
	}
	function setChat(id: string) {
		theme.chat = id as ChatId;
		theme.save();
	}

	let accentInput = $state<HTMLInputElement>();
	let chatInput = $state<HTMLInputElement>();
	/** which picker last got a grey (no hue to follow) */
	let grey = $state<'accent' | 'chat' | null>(null);

	/** Custom: take the hue picked last time at once, then open the system colour picker on it. */
	function custom(which: 'accent' | 'chat') {
		const input = which === 'accent' ? accentInput : chatInput;
		if (which === 'accent') setAccent('custom');
		else setChat('custom');
		if (!input) return;
		input.value = oklchHex(0.72, 0.15, which === 'accent' ? theme.accentHue : theme.chatHue);
		try {
			input.showPicker();
		} catch {
			input.click();
		}
	}
	function picked(which: 'accent' | 'chat', hex: string) {
		grey = theme.pick(which, hex) ? null : which;
	}

	/** Arrow keys move the choice along a row, as in any radio group. */
	function key(e: KeyboardEvent, ids: readonly string[], i: number, set: (id: string) => void) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const j = (i + d + ids.length) % ids.length;
		const row = (e.currentTarget as HTMLElement).closest('[role=radiogroup]');
		if (ids[j] === 'custom') {
			row?.querySelector<HTMLElement>('[data-custom]')?.focus();
			return;
		}
		set(ids[j]);
		row?.querySelector<HTMLElement>(`[data-id="${ids[j]}"]`)?.focus();
	}
</script>

{#snippet row(label: string, options: Option[], value: string, set: (id: string) => void, which: 'accent' | 'chat' | null, wide = false)}
	{@const ids = [...options.map((o) => o.id), ...(which ? ['custom'] : [])]}
	{@const none = !ids.includes(value)}
	<div class="swatches" class:wide role="radiogroup" aria-label={label}>
		{#each options as o, i (o.id)}
			{@const on = value === o.id}
			<div class="item">
				<button
					type="button"
					class="sw"
					role="radio"
					aria-checked={on}
					aria-label={o.label ?? o.name}
					data-id={o.id}
					tabindex={on || (none && i === 0) ? 0 : -1}
					onclick={() => set(o.id)}
					onkeydown={(e) => key(e, ids, i, set)}
				>
					<span class="fill"><DitherFill ramp={wide ? 'right' : 'up'} from={wide ? 0.55 : 0.25} to={wide ? 1.1 : 1.15} cell={3} colors={o.colors} /></span>
				</button>
				<span class="name" aria-hidden="true">{o.name}</span>
			</div>
		{/each}
		{#if which}
			{@const on = value === 'custom'}
			{@const hue = which === 'accent' ? theme.accentHue : theme.chatHue}
			<div class="item">
				<button
					type="button"
					class="sw custom"
					role="radio"
					aria-checked={on}
					aria-label="Your own colour: opens a colour picker"
					data-custom
					tabindex={on ? 0 : -1}
					onclick={() => custom(which)}
					onkeydown={(e) => key(e, ids, ids.length - 1, set)}
				>
					<span class="fill"><DitherFill ramp="up" from={0.25} to={1.15} cell={3} colors={[hueAccent(hue)]} /></span>
					<Pipette aria-hidden="true" />
				</button>
				<span class="name" aria-hidden="true">Custom</span>
				{#if which === 'accent'}
					<input bind:this={accentInput} class="picker" type="color" tabindex="-1" aria-hidden="true" oninput={(e) => picked('accent', e.currentTarget.value)} />
				{:else}
					<input bind:this={chatInput} class="picker" type="color" tabindex="-1" aria-hidden="true" oninput={(e) => picked('chat', e.currentTarget.value)} />
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<section class="look" id="look" aria-labelledby="look-title">
	<div class="bar">
		<h2 class="h2 dx-pixel" id="look-title">Look</h2>
		<span class="dx-faint hint">Saved on this computer; applies everywhere right away.</span>
	</div>

	<div class="body" class:compact>
		<div class="controls">
			<fieldset>
				<legend><span class="dx-label">Palette</span> <span class="now">{PALETTES[theme.world].name}</span></legend>
				{@render row('Palette', worlds, theme.world, setWorld, null, true)}
				<p class="dx-hint">The ground, the hairlines and the colours the map’s modules run through.</p>
			</fieldset>

			<fieldset>
				<legend><span class="dx-label">Accent</span> <span class="now">{accentName}</span></legend>
				{@render row('Accent', accents, theme.accent, setAccent, 'accent')}
				{#if grey === 'accent'}<p class="dx-hint" role="status">That’s a grey, with no colour to follow. Pick one with a bit of colour in it.</p>{/if}
				<p class="dx-hint">What you have chosen, links and the dither on what you point at.</p>
			</fieldset>

			{#if compact}
				<p class="dx-hint">The chat colour and a preview are in <a href="/profile#look">your profile</a>.</p>
			{:else}
				<fieldset>
					<legend><span class="dx-label">Chat colour</span> <span class="now">{chatName}</span></legend>
					{@render row('Chat colour', chats, theme.chat, setChat, 'chat')}
					{#if grey === 'chat'}<p class="dx-hint" role="status">That’s a grey, with no colour to follow. Pick one with a bit of colour in it.</p>{/if}
					<p class="dx-hint">Your messages to the tutor and what you pick in its questions.</p>
				</fieldset>
			{/if}

			{#if theme.catFound}
				<fieldset>
					<legend><span class="dx-label">Cat tutor</span> <span class="now">{theme.cat ? 'On' : 'Off'}</span></legend>
					<Toggle checked={theme.cat} label="Cat tutor" hint="A rainbow accent, and a cat in glasses who teaches at a whiteboard, out loud." onchange={(on) => toggleCat(on)} />
				</fieldset>
			{/if}

			<div>
				<Button variant="quiet" disabled={isDefault} onclick={() => theme.reset()}>
					{#snippet icon()}<RotateCcw aria-hidden="true" />{/snippet}
					Back to Dusk
				</Button>
			</div>
		</div>

		{#if !compact}
			<div class="preview dx-pane" inert role="group" aria-label="Preview">
				<span class="dx-label">Preview</span>
				<div class="strip"><DitherFill ramp="up" from={0.2} to={1} cell={3} colors={ink.sweep} /></div>
				<div class="line">
					<Button variant="primary">Begin</Button>
					<span class="dx-chip" style:--tone="var(--dx-accent-ink)"><span class="dx-dot"></span>ready</span>
				</div>
				<div class="rows">
					<span class="r dx-dith on">Map</span>
					<span class="r dx-dith">Plan</span>
				</div>
				<div class="chat">
					<p class="agent">Want to try the first step together?</p>
					<p class="you">Yes, show me how it starts.</p>
				</div>
				<div class="line">
					<span class="dx-chip mark right">Right</span>
					<span class="dx-chip mark wrong">Not quite</span>
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.look {
		display: grid;
		gap: 16px;
		scroll-margin-block-start: 24px;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 14px;
	}
	.h2 {
		margin: 0;
		font-size: 20px;
		line-height: 1.2;
	}
	.hint {
		font-size: 13px;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(260px, 320px);
		gap: 24px;
		align-items: start;
	}
	.body.compact {
		grid-template-columns: minmax(0, 1fr);
	}
	.controls {
		display: grid;
		gap: 22px;
	}
	fieldset {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		border: 0;
		min-inline-size: 0;
	}
	legend {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 0;
		margin-block-end: 10px;
	}
	.now {
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.dx-hint {
		margin: 0;
	}
	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 6px;
	}
	.item {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 6px;
		inline-size: 52px;
	}
	.wide .item {
		inline-size: 96px;
	}
	.sw {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		cursor: pointer;
	}
	.wide .sw {
		inline-size: 96px;
		block-size: 32px;
	}
	.fill {
		position: absolute;
		inset: 3px;
		overflow: hidden;
		border-radius: 2px;
	}
	.sw:hover {
		border-color: var(--dx-line-3);
	}
	.sw[aria-checked='true'] {
		border-color: var(--dx-ink);
		outline: 1px solid var(--dx-ink);
		outline-offset: 2px;
	}
	.sw :global(svg) {
		position: relative;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink);
		filter: drop-shadow(0 0 2px oklch(0 0 0 / 0.8));
	}
	.name {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
		white-space: nowrap;
	}
	.sw[aria-checked='true'] + .name {
		color: var(--dx-ink);
	}
	/* the system colour picker, opened from the Custom swatch; it opens where the swatch is */
	.picker {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 6px;
		inline-size: 40px;
		block-size: 40px;
		opacity: 0;
		pointer-events: none;
	}
	.preview {
		display: grid;
		gap: 14px;
		padding: 16px;
	}
	.preview > .dx-label {
		margin: 0;
	}
	.strip {
		position: relative;
		block-size: 22px;
		overflow: hidden;
		background: var(--dx-sunk);
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.rows {
		display: grid;
		gap: 2px;
	}
	.r {
		display: flex;
		align-items: center;
		min-block-size: 32px;
		padding: 0 10px;
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
	}
	.r.on {
		color: var(--dx-ink);
	}
	.chat {
		display: grid;
		gap: 8px;
		font-size: 14px;
		line-height: 1.5;
	}
	.chat p {
		margin: 0;
	}
	.agent {
		color: var(--dx-ink);
	}
	/* as in ChatView */
	.you {
		justify-self: end;
		max-inline-size: 85%;
		padding: 8px 14px;
		border-radius: 14px 14px 4px 14px;
		background: color-mix(in oklab, var(--dx-chat) 20%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 50%, transparent);
		color: var(--dx-ink);
	}
	.mark.right {
		--tone: oklch(0.78 0.15 var(--dx-right-h));
	}
	.mark.wrong {
		--tone: oklch(0.78 0.15 var(--dx-wrong-h));
	}
	@media (max-width: 860px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 600px) {
		.swatches {
			gap: 10px 4px;
		}
	}
</style>
