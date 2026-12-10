<script lang="ts">
	import Pipette from '@lucide/svelte/icons/pipette';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { oklchHex } from '#lib/dx/colour.ts';
	import { PALETTES, SWATCHES, hueAccent, ink, paletteFromHue, theme, type ChatId, type MainId, type PaletteId } from '#lib/dx/theme.svelte.ts';

	/**
	 * Profile → Look: the main colour (a swatch, any colour picked by hand, or one of the made palettes) and the chat
	 * colour (your side of a chat; the main colour unless chosen), beside a small live preview. Every pick applies
	 * everywhere at once and is saved on this computer.
	 */
	/** a swatch: `name` under it, `label` (when longer) read out */
	type Option = { id: string; name: string; label?: string; colors: string[] };
	const sweep = (p: { a1: string; a2: string; a3: string }) => [p.a1, p.a2, p.a3];

	const mains: Option[] = SWATCHES.map((s) => ({ id: s.id, name: s.name, colors: sweep(paletteFromHue(s.hue, s.name)) }));
	const palettes: Option[] = (Object.keys(PALETTES) as PaletteId[]).map((id) => ({ id, name: PALETTES[id].name, colors: sweep(PALETTES[id]) }));
	const chats = $derived<Option[]>([
		{ id: 'match', name: 'Match', label: 'Match the main colour', colors: [ink.accent] },
		...SWATCHES.map((s) => ({ id: s.id, name: s.name, colors: [hueAccent(s.hue)] }))
	]);

	const mainName = $derived(theme.main === 'custom' ? 'Your colour' : (SWATCHES.find((s) => s.id === theme.main)?.name ?? theme.p.name));
	const chatName = $derived(
		theme.chat === 'match' ? 'Matches the main colour' : theme.chat === 'custom' ? 'Your colour' : (SWATCHES.find((s) => s.id === theme.chat)?.name ?? '')
	);
	const isDefault = $derived(theme.main === 'dusk' && theme.chat === 'match');

	function setMain(id: string) {
		theme.main = id as MainId;
		theme.save();
	}
	function setChat(id: string) {
		theme.chat = id as ChatId;
		theme.save();
	}

	let mainInput = $state<HTMLInputElement>();
	let chatInput = $state<HTMLInputElement>();
	/** which picker last got a grey (no hue to follow) */
	let grey = $state<'main' | 'chat' | null>(null);

	/** Custom: take the hue picked last time at once, then open the system colour picker on it. */
	function custom(which: 'main' | 'chat') {
		const input = which === 'main' ? mainInput : chatInput;
		if (which === 'main') setMain('custom');
		else setChat('custom');
		if (!input) return;
		input.value = oklchHex(0.72, 0.15, which === 'main' ? theme.mainHue : theme.chatHue);
		try {
			input.showPicker();
		} catch {
			input.click();
		}
	}
	function picked(which: 'main' | 'chat', hex: string) {
		grey = theme.pick(which, hex) ? null : which;
	}

	/** Arrow keys move the choice along a row, as in any radio group. */
	function key(e: KeyboardEvent, ids: readonly string[], i: number, set: (id: string) => void) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const j = (i + d + ids.length) % ids.length;
		if (ids[j] === 'custom') {
			(e.currentTarget as HTMLElement).parentElement?.parentElement?.querySelector<HTMLElement>('[data-custom]')?.focus();
			return;
		}
		set(ids[j]);
		(e.currentTarget as HTMLElement).parentElement?.parentElement?.querySelector<HTMLElement>(`[data-id="${ids[j]}"]`)?.focus();
	}
</script>

{#snippet row(label: string, options: Option[], value: string, set: (id: string) => void, which: 'main' | 'chat' | null)}
	{@const ids = [...options.map((o) => o.id), ...(which ? ['custom'] : [])]}
	{@const none = !ids.includes(value)}
	<div class="swatches" role="radiogroup" aria-label={label}>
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
					<span class="disc"><DitherFill ramp="up" from={0.8} to={1.4} cell={3} colors={o.colors} round /></span>
				</button>
				<span class="name" aria-hidden="true">{o.name}</span>
			</div>
		{/each}
		{#if which}
			{@const on = value === 'custom'}
			{@const hue = which === 'main' ? theme.mainHue : theme.chatHue}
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
					<span class="disc"><DitherFill ramp="up" from={0.8} to={1.4} cell={3} colors={[hueAccent(hue)]} round /></span>
					<Pipette aria-hidden="true" />
				</button>
				<span class="name" aria-hidden="true">Custom</span>
				{#if which === 'main'}
					<input bind:this={mainInput} class="picker" type="color" tabindex="-1" aria-hidden="true" oninput={(e) => picked('main', e.currentTarget.value)} />
				{:else}
					<input bind:this={chatInput} class="picker" type="color" tabindex="-1" aria-hidden="true" oninput={(e) => picked('chat', e.currentTarget.value)} />
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<section class="look" id="look" aria-labelledby="look-title">
	<div class="bar">
		<h2 class="h2" id="look-title">Look</h2>
		<span class="dx-faint hint">Saved on this computer; applies everywhere right away.</span>
	</div>

	<div class="body">
		<div class="controls">
			<fieldset>
				<legend><span class="dx-label">Main colour</span> <span class="now">{mainName}</span></legend>
				{@render row('Main colour', mains, theme.main, setMain, 'main')}
				{#if grey === 'main'}<p class="dx-hint" role="status">That’s a grey, with no colour to follow. Pick one with a bit of colour in it.</p>{/if}
				<p class="dx-hint sub">Or a palette as made</p>
				{@render row('Ready-made palette', palettes, theme.main, setMain, null)}
			</fieldset>

			<fieldset>
				<legend><span class="dx-label">Chat colour</span> <span class="now">{chatName}</span></legend>
				{@render row('Chat colour', chats, theme.chat, setChat, 'chat')}
				{#if grey === 'chat'}<p class="dx-hint" role="status">That’s a grey, with no colour to follow. Pick one with a bit of colour in it.</p>{/if}
				<p class="dx-hint">Your messages to the tutor and what you pick in its questions.</p>
			</fieldset>

			<div>
				<Button variant="quiet" disabled={isDefault} onclick={() => theme.reset()}>
					{#snippet icon()}<RotateCcw aria-hidden="true" />{/snippet}
					Reset to default
				</Button>
			</div>
		</div>

		<div class="preview dx-pane" inert role="group" aria-label="Preview">
			<span class="dx-label">Preview</span>
			<div class="strip"><DitherFill ramp="up" from={0.2} to={1} cell={3} colors={ink.sweep} /></div>
			<div class="line">
				<Button variant="primary">Study now</Button>
				<span class="dx-chip" style:--tone="var(--dx-accent-ink)"><span class="dx-dot"></span>Ready</span>
			</div>
			<div class="chat">
				<p class="agent">Want to try the first step together?</p>
				<p class="you">Yes, show me how it starts.</p>
			</div>
			<div class="line marks">
				<span class="mark right">Right</span>
				<span class="mark wrong">Not quite</span>
			</div>
		</div>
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
		font: 600 18px / 1.2 var(--dx-sans);
		letter-spacing: -0.01em;
	}
	.hint {
		font-size: 14px;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(260px, 320px);
		gap: 24px;
		align-items: start;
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
	.sub {
		margin-block-start: 4px;
	}
	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 8px;
	}
	.item {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 6px;
		inline-size: 60px;
	}
	.sw {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		cursor: pointer;
	}
	.disc {
		position: absolute;
		inset: 4px;
		overflow: hidden;
		border-radius: 999px;
	}
	.sw:hover {
		border-color: var(--dx-line-3);
	}
	.sw[aria-checked='true'] {
		border-color: var(--dx-ink);
		box-shadow: 0 0 0 2px var(--dx-ground), 0 0 0 3px var(--dx-ink);
	}
	.sw :global(svg) {
		position: relative;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ground);
	}
	.sw.custom :global(svg) {
		filter: drop-shadow(0 0 2px oklch(1 0 0 / 0.5));
	}
	.name {
		font-size: 12px;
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
		inline-size: 48px;
		block-size: 48px;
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
		border-radius: 4px;
		overflow: hidden;
		background: var(--dx-sunk);
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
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
		border-radius: 18px;
		background: color-mix(in oklab, var(--dx-chat) 20%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 50%, transparent);
		color: var(--dx-ink);
	}
	.mark {
		padding: 2px 10px;
		border: 1px solid;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 500;
	}
	.mark.right {
		color: oklch(0.78 0.15 var(--dx-right-h));
	}
	.mark.wrong {
		color: oklch(0.78 0.15 var(--dx-wrong-h));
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
		.item {
			inline-size: 54px;
		}
	}
</style>
