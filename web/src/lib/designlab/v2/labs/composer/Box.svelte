<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Lock from '@lucide/svelte/icons/lock';
	import MicIcon from '@lucide/svelte/icons/mic';
	import Plus from '@lucide/svelte/icons/plus';
	import Square from '@lucide/svelte/icons/square';
	import X from '@lucide/svelte/icons/x';
	import { hueAccent, hueInk } from '#lib/dx/palettes.ts';
	import Effort from './Effort.svelte';
	import Mic from './Mic.svelte';
	import Send from './Send.svelte';
	import { HEARD, LEVELS, LEVEL_LABEL, ROLES, ROLE_HUE, ROLE_NAME, place, type BoxState, type Level, type Role, type SendStyle, type Slot, type Spec } from './spec.ts';

	/**
	 * One chat box as the dock would draw it, in the parts `spec` picks, starting from `state`. In a card it is a
	 * picture; in "Look closer" it is live: type, Enter sends (`onsend`), the picture button adds a picture, the mic
	 * listens and words arrive, effort changes.
	 */
	let { spec, state: start = {}, onsend }: { spec: Spec; state?: BoxState; onsend?: (text: string) => void } = $props();

	// the box's own state, from where the option starts it
	const init = untrack(() => start);
	let text = $state(init.text ?? '');
	let pictures = $state(init.pictures ?? 0);
	let level = $state<Level>(init.effort ?? 'normal');
	let open = $state(!!init.open);
	let menu = $state(false);
	let role = $state<Role>('guide');
	let focused = $state(false);
	/** drawn as focused until the box really is, and then left */
	let forced = $state(!!init.focus);
	let sending = $state(false);
	let listening = $state(!!init.listening);
	let seconds = $state(init.listening ? 4 : 0);
	let heard = $state(init.listening ? 3 : 0);
	let loud = $state(init.listening ? 0.6 : 0);
	let live = $state(false);
	let el = $state<HTMLTextAreaElement>();

	const p = $derived(place(spec));
	const on = $derived(focused || forced);
	const typed = $derived(text.trim().length > 0);
	/** the option that keeps the box open says what's unclear instead of locking */
	const locked = $derived(!!init.locked && spec.grow !== 'column');
	const ready = $derived(typed && !locked && !sending);
	const deck = $derived(p.deck === 'always' || (p.deck === 'focus' && (on || typed)));
	const arriving = $derived(listening ? HEARD.slice(0, heard).join(' ') : '');
	const clock = $derived(`0:${String(seconds).padStart(2, '0')}`);
	const long = $derived(text.length > 110 || pictures > 1);
	/** a frame's natural Send where the question isn't about Send */
	const sendLook = $derived<SendStyle>(
		spec.send !== 'key' ? spec.send : spec.frame === 'pill' ? 'circle' : spec.frame === 'underline' ? 'arrow' : spec.frame === 'terminal' ? 'text' : 'key'
	);
	const placeholder = $derived(
		listening
			? 'Listening…'
			: locked
				? 'Answer the question above first'
				: init.locked
					? 'Pick an answer above, or say what’s unclear'
					: init.working
						? 'Add a follow-up (sent when it’s done)'
						: `Ask the ${ROLE_NAME[role].toLowerCase()}…`
	);
	const hue = $derived(spec.who === 'colour' ? ROLE_HUE[role] : null);
	/** the wave's bars: a fixed shape, scaled by the voice */
	const bars = $derived(Array.from({ length: 34 }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + seconds * 2.3) * Math.cos(i * 0.6)) * (0.4 + loud * 0.6)));

	function detect(node: HTMLElement) {
		live = !node.closest('[inert]');
	}

	// listening, live: the clock runs, the voice rises and falls, words arrive
	$effect(() => {
		if (!listening || !live) return;
		const tick = setInterval(() => seconds++, 1000);
		const word = setInterval(() => (heard = Math.min(HEARD.length, heard + 1)), 900);
		const voice = setInterval(() => (loud = 0.2 + Math.random() * 0.8), 140);
		return () => [tick, word, voice].forEach(clearInterval);
	});

	const joined = (...parts: string[]) =>
		parts
			.map((s) => s.trim())
			.filter(Boolean)
			.join(' ');

	function mic() {
		if (locked) return;
		if (listening) {
			text = joined(text, arriving);
			listening = false;
			el?.focus();
		} else {
			listening = true;
			seconds = 0;
			heard = 0;
			loud = 0.4;
		}
	}

	function send() {
		if (listening) mic();
		if (!text.trim() || locked || sending) return;
		sending = true;
		setTimeout(() => {
			onsend?.(text.trim());
			text = '';
			pictures = 0;
			sending = false;
		}, 380);
	}

	function cycleRole() {
		role = ROLES[(ROLES.indexOf(role) + 1) % ROLES.length];
	}

	const PHOTOS = ['notes', 'graph', 'page', 'screen'] as const;
	const has = (slot: Slot) => p.attach === slot || p.effort === slot || p.mic === slot || p.send === slot;
</script>

{#snippet attach()}
	<button type="button" class="dx-icon attach" aria-label="Add a picture" disabled={locked || pictures >= 4} onclick={() => (pictures = Math.min(4, pictures + 1))}
		><ImagePlus /></button
	>
{/snippet}

{#snippet effort(slot: Slot)}
	<Effort look={spec.effort} bind:level bind:open legend={slot === 'legend'} short={slot !== 'underL' && slot !== 'legend'} />
{/snippet}

{#snippet micButton()}
	<Mic look={spec.mic} {listening} level={loud} {clock} disabled={locked} onclick={mic} />
{/snippet}

{#snippet sendButton()}
	{#if init.working}
		<button type="button" class="dx-icon stop" aria-label="Stop the agent"><Square /></button>
	{/if}
	<Send look={sendLook} {typed} {ready} fill={Math.min(1, text.length / 40)} merged={p.merged} {listening} {sending} onsend={send} onmic={mic} />
{/snippet}

{#snippet status()}
	{#if listening && (spec.mic === 'today' || spec.mic === 'round' || spec.mic === 'level' || spec.mic === 'merged')}
		<span class="heard"><i class="dot"></i>Listening <span class="clock">{clock}</span></span>
	{/if}
{/snippet}

{#snippet spot(s: Slot)}
	{#if p.attach === s}{@render attach()}{/if}
	{#if p.effort === s}{@render effort(s)}{/if}
	{#if p.mic === s}
		{#if spec.mic === 'inside' && listening}<span class="clock in">{clock}</span>{/if}
		{@render micButton()}
	{/if}
	{#if p.send === s}{@render sendButton()}{/if}
{/snippet}

{#snippet photos(size: 'big' | 'small' | 'chip')}
	{#each { length: pictures } as _, i (i)}
		{#if size === 'chip'}
			<span class="pchip"><i class={`photo ${PHOTOS[i]}`}></i>IMG_204{i + 1}.jpg<button type="button" aria-label="Remove" onclick={() => pictures--}><X /></button></span>
		{:else}
			<span class={`pic ${size}`}><i class={`photo ${PHOTOS[i]}`}></i><button type="button" class="drop" aria-label="Remove" onclick={() => pictures--}><X /></button></span>
		{/if}
	{/each}
{/snippet}

<div
	class={`compose f-${spec.frame} fx-${spec.focus} g-${spec.grow}`}
	class:on
	class:typed
	class:open={spec.frame === 'sheet' && (on || typed)}
	class:tall={spec.grow === 'sheet' && long && !locked}
	class:still={!live}
	class:tinted={hue !== null}
	style={hue === null ? undefined : `--dx-chat: ${hueAccent(hue)}; --dx-chat-ink: ${hueInk(hue)}; --on-chat: oklch(0.2 0.045 ${hue})`}
	{@attach detect}
>
	{#if spec.who === 'prompts' && !typed}
		<div class="prompts">
			{#each ['Quiz me on this', 'Explain it simpler', 'Give me an example'] as s (s)}
				<button type="button" onclick={() => ((text = s), el?.focus())}>{s}</button>
			{/each}
		</div>
	{/if}
	{#if spec.who === 'to' || has('above')}
		<div class="above">
			{#if spec.who === 'to'}
				<button type="button" class="to" onclick={cycleRole}><span class="dx-label">To</span><i class={`glyph ${role}`}></i>{ROLE_NAME[role]}<ChevronDown size={12} /></button>
			{/if}
			{@render spot('above')}
		</div>
	{/if}
	{#if pictures && (spec.grow === 'today' || spec.grow === 'sheet')}
		<div class="pics">{@render photos(spec.grow === 'sheet' ? 'big' : 'small')}</div>
	{/if}

	{#if locked && spec.grow === 'fade'}
		<div class="lockbar"><span>Answer the question above first</span><ArrowUp size={13} /></div>
	{:else}
		<div class="main">
			<div class="field" class:locked class:deck class:pulse={listening && spec.mic === 'inside'}>
				{#if spec.frame === 'dither' || spec.focus === 'sweep'}<span class="ring" aria-hidden="true"></span>{/if}
				{#if spec.focus === 'ring' || spec.focus === 'sky'}<span class="halo" aria-hidden="true"></span>{/if}
				{#if spec.focus === 'rise'}<span class="foot" aria-hidden="true"></span>{/if}
				{#if spec.frame === 'brackets' || spec.focus === 'ticks'}
					<span class="corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
				{/if}
				{#if spec.who === 'legend'}
					<button type="button" class="legend-tag" onclick={cycleRole}>{ROLE_NAME[role]}</button>
				{/if}
				{#if p.effort === 'legend'}<span class="legend-effort">{@render effort('legend')}</span>{/if}
				{#if spec.grow === 'sheet' && long && !locked}<button type="button" class="dx-icon fold" aria-label="Make smaller"><ChevronDown /></button>{/if}
				{#if listening && spec.mic === 'wave'}
					<div class="wave">
						<span class="bars" aria-hidden="true">{#each bars as b, i (i)}<i style:block-size={`${Math.round(b * 100)}%`}></i>{/each}</span>
						<span class="clock">{clock}</span>
					</div>
				{/if}
				{#if listening && spec.mic === 'ghost'}<span class="rec"><i class="dot"></i>{clock}</span>{/if}
				{#if pictures && spec.grow === 'inside'}<div class="pics in">{@render photos('small')}</div>{/if}
				{#if pictures && spec.grow === 'fade'}<div class="pics in chips">{@render photos('chip')}</div>{/if}

				{#if locked && spec.grow === 'inside'}
					<div class="lockline"><ArrowUp size={14} />Answer the question above first</div>
				{:else}
					<div class="line">
						{#if spec.who === 'avatar'}<button type="button" class="avatar" aria-label={ROLE_NAME[role]} onclick={cycleRole}><i class={`glyph ${role}`}></i></button>{/if}
						{#if spec.frame === 'terminal'}<span class="prompt" aria-hidden="true">›</span>{/if}
						{#if locked && spec.grow === 'sheet'}<span class="lock"><Lock /></span>{:else}{@render spot('lead')}{/if}
						{#if p.attach === 'menu'}
							<span class="plus">
								<button type="button" class="dx-icon" class:on={menu} aria-label="More" aria-expanded={menu} onclick={() => (menu = !menu)}><Plus /></button>
								{#if menu}
									<span class="menu" role="menu">
										<button type="button" role="menuitem" onclick={() => ((pictures = Math.min(4, pictures + 1)), (menu = false))}><ImagePlus />Add a picture</button>
										<button type="button" role="menuitem" onclick={() => ((menu = false), mic())}><MicIcon />Dictate</button>
										<button type="button" role="menuitem" onclick={() => (level = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length])}
											><span class="g">◔</span>Effort<span class="val">{LEVEL_LABEL[level]}</span></button
										>
									</span>
								{/if}
							</span>
						{/if}
						{#if spec.who === 'chip'}<button type="button" class="role" onclick={cycleRole}><i class={`glyph ${role}`}></i>{ROLE_NAME[role]}</button>{/if}
						{#if pictures && spec.grow === 'column'}<div class="pics col">{@render photos('small')}</div>{/if}
						<div class="ta">
							{#if listening}
								<div class="words" class:empty={!text && !arriving}>
									{#if text || arriving}{text}{#if text && arriving}{' '}{/if}<span class:ghost={spec.mic === 'ghost'}>{arriving}</span>{:else}{placeholder}{/if}
								</div>
							{:else}
								<textarea
									bind:this={el}
									bind:value={text}
									rows="1"
									{placeholder}
									aria-label="Message"
									disabled={locked}
									onfocus={() => (focused = true)}
									onblur={() => ((focused = false), (forced = false))}
									onkeydown={(e) => {
										if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
											e.preventDefault();
											send();
										}
									}}
								></textarea>
								{#if forced && !focused}<div class="mirror" aria-hidden="true">{text}<i class="caret"></i></div>{/if}
							{/if}
						</div>
						{@render spot('trail')}
					</div>
				{/if}
				{#if deck}
					<div class="deck-row">
						{#if pictures && spec.grow === 'deck'}<span class="pics in">{@render photos('small')}</span>{/if}
						{@render spot('deckL')}
						<span class="end">{@render spot('deckR')}</span>
					</div>
				{/if}
				{#if locked && spec.grow === 'deck'}
					<div class="veil"><span><ArrowUp size={13} />Answer the question above first</span></div>
				{/if}
			</div>
			{#if has('out')}<div class="out">{@render spot('out')}</div>{/if}
		</div>

		{#if spec.who === 'line' || has('underL') || has('underR') || (listening && spec.mic !== 'hold')}
			<div class="under">
				{#if spec.who === 'line'}
					<button type="button" class="who-line" onclick={cycleRole}><i class={`glyph ${role}`}></i>{ROLE_NAME[role]}<span>· MATH 151</span></button>
				{/if}
				{@render spot('underL')}
				<span class="end">{@render status()}{@render spot('underR')}</span>
			</div>
		{/if}
		{#if p.mic === 'bar'}{@render micButton()}{/if}
	{/if}
</div>

<style>
	.compose {
		--box: oklch(0.09 var(--dx-c) var(--dx-h));
		--edge: var(--dx-line-2);
		--pad: 3px;
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 6px;
		padding: 10px 16px 14px;
		--faint: 0;
	}
	.compose:hover,
	.compose.on {
		--faint: 1;
	}
	.main {
		display: flex;
		gap: 6px;
		align-items: stretch;
	}
	/* not its own layer: the halo (z −1) sits behind the box's fill, the foot and words above it */
	.field {
		position: relative;
		flex: 1;
		min-inline-size: 0;
		display: grid;
		padding: var(--pad) var(--pad) var(--pad) 5px;
		border: 1px solid var(--edge);
		border-radius: var(--dx-r);
		background: var(--box);
		transition:
			border-color 0.15s var(--dx-ease),
			box-shadow 0.2s var(--dx-ease),
			background-color 0.2s var(--dx-ease);
	}
	.line {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		gap: 4px;
		min-block-size: 36px;
	}
	.line > :global(*:not(.ta, .send, .s-strip)) {
		align-self: center;
	}
	.attach {
		inline-size: 34px;
		block-size: 34px;
	}
	.ta {
		position: relative;
		flex: 1;
		align-self: stretch;
		min-inline-size: 0;
		display: grid;
	}
	textarea,
	.mirror,
	.words {
		grid-area: 1 / 1;
		min-inline-size: 0;
		min-block-size: 36px;
		max-block-size: var(--max, 220px);
		padding: 8px 0 8px 2px;
		font: 15px/1.35 var(--dx-sans);
		color: var(--dx-ink);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	textarea {
		field-sizing: content;
		resize: none;
		background: none;
		border: 0;
		outline: none;
		overflow: auto;
	}
	textarea::placeholder,
	.words.empty {
		color: var(--dx-ink-3);
	}
	.mirror {
		pointer-events: none;
		color: transparent;
		overflow: hidden;
	}
	.caret {
		display: inline-block;
		inline-size: 1.5px;
		block-size: 1.15em;
		margin-inline-start: 1px;
		vertical-align: -0.2em;
		background: var(--dx-accent-ink);
	}
	.ghost {
		color: var(--dx-ink-3);
		font-style: italic;
	}
	.field.locked {
		opacity: 0.45;
		border-style: dashed;
	}
	.stop {
		inline-size: 30px;
		block-size: 30px;
	}
	.out {
		display: flex;
	}
	.out :global(.mic:not(.m-round)) {
		inline-size: 44px;
		block-size: auto;
		align-self: stretch;
	}
	.out :global(.m-round) {
		align-self: center;
	}
	.under {
		display: flex;
		align-items: center;
		gap: 6px 12px;
		min-block-size: 28px;
	}
	.end {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-inline-start: auto;
	}
	.under :global(.mic) {
		margin-inline-end: 4px;
	}
	.under :global(.send) {
		min-block-size: 28px;
		block-size: 28px;
		margin-inline-end: 4px;
	}
	.heard {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.clock {
		font: 11.5px var(--dx-mono);
		font-variant-numeric: tabular-nums;
		color: var(--dx-ink-3);
	}
	.dot {
		display: inline-block;
		inline-size: 6px;
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-chat);
		animation: beat 1.2s ease-in-out infinite;
	}
	@keyframes beat {
		50% {
			opacity: 0.3;
		}
	}

	/* ── the deck: a row of controls inside the box, under the words */
	.field.deck {
		padding-block-end: 4px;
	}
	.deck-row {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: 30px;
		padding-inline-start: 0;
		animation: appear 0.16s var(--dx-ease);
	}
	.deck-row :global(.send) {
		min-block-size: 28px;
		block-size: 28px;
	}
	.deck-row .attach {
		inline-size: 30px;
		block-size: 30px;
	}
	@keyframes appear {
		from {
			opacity: 0;
			transform: translateY(3px);
		}
	}

	/* ── above the box */
	.above {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 26px;
	}
	.above .attach {
		inline-size: 28px;
		block-size: 28px;
	}
	.above :global(.mic) {
		background: none;
		inline-size: 28px;
	}
	.to {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 2px 6px 2px 0;
		border: 0;
		background: none;
		font-size: 12.5px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.to .dx-label {
		margin-inline-end: 2px;
	}
	.to:hover {
		color: var(--dx-ink);
	}
	.prompts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.prompts button {
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		font-size: 12.5px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.prompts button:hover {
		color: var(--dx-ink);
		border-color: color-mix(in oklch, var(--dx-chat) 60%, transparent);
	}

	/* ── who: role glyphs (8 × 8 pixel drawings), chip, avatar, legend, line */
	.glyph {
		display: inline-block;
		inline-size: 10px;
		block-size: 10px;
		background: var(--dx-chat);
		mask: var(--g) center / contain no-repeat;
		image-rendering: pixelated;
	}
	.glyph.guide {
		/* a compass star */
		--g: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Cpath d='M3 0h2v3h3v2H5v3H3V5H0V3h3z'/%3E%3C/svg%3E");
	}
	.glyph.tutor {
		/* an open book */
		--g: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Cpath d='M0 1h3v1h1V1h0h1V1h3v6H5v1H3V7H0z'/%3E%3C/svg%3E");
	}
	.glyph.builder {
		/* a block */
		--g: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Cpath d='M1 1h6v6H1zM3 3v2h2V3z' fill-rule='evenodd'/%3E%3C/svg%3E");
	}
	.role {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		flex: none;
		padding: 2px 7px;
		border: 1px solid color-mix(in oklch, var(--dx-chat) 50%, transparent);
		border-radius: var(--dx-r-sm);
		background: color-mix(in oklch, var(--dx-chat) 10%, transparent);
		font: 500 11px var(--dx-mono);
		color: var(--dx-chat-ink);
		cursor: pointer;
	}
	.avatar {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 28px;
		block-size: 28px;
		margin-inline: 2px;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r-sm);
		background: color-mix(in oklch, var(--dx-chat) 16%, transparent);
		cursor: pointer;
	}
	.avatar .glyph {
		inline-size: 14px;
		block-size: 14px;
	}
	.legend-tag,
	.legend-effort {
		position: absolute;
		z-index: 2;
		inset-block-start: -8px;
		inset-inline-start: 10px;
		line-height: 1;
	}
	.legend-tag {
		padding: 1px 5px;
		border: 0;
		background: var(--dx-pane-solid);
		font: 600 10px var(--dx-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--dx-chat-ink);
		cursor: pointer;
	}
	.legend-effort {
		inset-block-start: -9px;
	}
	.who-line {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0;
		border: 0;
		background: none;
		font-size: 12.5px;
		color: var(--dx-chat-ink);
		cursor: pointer;
	}
	.who-line span {
		color: var(--dx-ink-3);
	}

	/* ── the + menu */
	.plus {
		position: relative;
		flex: none;
	}
	.plus .dx-icon {
		inline-size: 30px;
		block-size: 30px;
	}
	.menu {
		position: absolute;
		z-index: 20;
		inset-block-end: calc(100% + 10px);
		inset-inline-start: -4px;
		display: grid;
		inline-size: 200px;
		padding: 6px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.6);
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px;
		border: 0;
		border-radius: var(--dx-r-sm);
		background: none;
		font-size: 12.5px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.menu button:hover {
		color: var(--dx-ink);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}
	.menu :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.menu .g {
		inline-size: 14px;
		text-align: center;
	}
	.menu .val {
		margin-inline-start: auto;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}

	/* ── pictures: fake photos drawn in CSS */
	.pics {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.pics.in {
		position: relative;
		z-index: 1;
		padding: 3px 0 4px 1px;
	}
	.pics.col {
		flex-direction: column;
		flex-wrap: nowrap;
		align-self: flex-start;
		padding-block: 4px;
	}
	.pic {
		position: relative;
		flex: none;
		inline-size: 64px;
		block-size: 64px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		overflow: hidden;
	}
	.pic.small {
		inline-size: var(--pic, 64px);
		block-size: var(--pic, 64px);
	}
	.pic.big {
		inline-size: 92px;
		block-size: 92px;
	}
	.photo {
		position: absolute;
		inset: 0;
	}
	.photo.notes {
		background:
			linear-gradient(transparent 30%, oklch(0.35 0.06 260) 30% 33%, transparent 33%) 8px 4px / 70% 18px repeat-y,
			repeating-linear-gradient(oklch(0.93 0.01 90) 0 8px, oklch(0.8 0.04 240) 8px 9px);
	}
	.photo.graph {
		background:
			radial-gradient(circle at 70% 30%, transparent 38%, oklch(0.4 0.12 25) 39% 42%, transparent 43%),
			repeating-linear-gradient(90deg, transparent 0 7px, oklch(0.78 0.03 160) 7px 8px),
			repeating-linear-gradient(transparent 0 7px, oklch(0.78 0.03 160) 7px 8px),
			oklch(0.95 0.01 120);
	}
	.photo.page {
		background:
			linear-gradient(oklch(0.55 0.01 90) 0 0) 10% 18% / 50% 4px no-repeat,
			repeating-linear-gradient(transparent 0 5px, oklch(0.72 0.01 90) 5px 7px) 10% 40% / 80% 50% no-repeat,
			oklch(0.97 0.008 85);
	}
	.photo.screen {
		background:
			linear-gradient(oklch(0.6 0.12 250) 0 0) 12% 20% / 40% 5px no-repeat,
			linear-gradient(oklch(0.55 0.02 250) 0 0) 12% 40% / 70% 4px no-repeat,
			linear-gradient(oklch(0.55 0.02 250) 0 0) 12% 55% / 55% 4px no-repeat,
			oklch(0.2 0.02 250);
	}
	.drop {
		position: absolute;
		inset: 2px 2px auto auto;
		display: grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		cursor: pointer;
	}
	.drop :global(svg),
	.pchip :global(svg) {
		inline-size: 11px;
		block-size: 11px;
	}
	.pchip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 2px 2px 2px 3px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font: 11px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.pchip .photo {
		position: relative;
		display: block;
		inline-size: 16px;
		block-size: 16px;
		border-radius: 2px;
	}
	.pchip button {
		display: grid;
		place-items: center;
		inline-size: 16px;
		block-size: 16px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}

	/* ════ frames ════ */
	.f-pill .field {
		border-radius: 22px;
		padding-inline-start: 8px;
	}
	.f-pill .attach {
		border-radius: 999px;
	}

	.f-underline .field {
		padding: 0;
		border-width: 0 0 1px;
		border-color: var(--dx-line-3);
		border-radius: 0;
		background: none;
	}
	.f-underline.on .field {
		border-color: var(--edge);
	}

	.f-card {
		padding-inline: 12px;
	}
	.f-card .field {
		--box: var(--dx-pane-2);
		--edge: var(--dx-line);
		border-radius: 10px;
		padding: 4px 4px 4px 6px;
		box-shadow:
			0 14px 30px -12px oklch(0 0 0 / 0.75),
			0 0 30px -8px color-mix(in oklch, var(--dx-chat) 38%, transparent);
	}
	.f-card :global(.send) {
		border-radius: 7px;
	}

	/* the frame drawn as dots: a ring of dither in the border's place */
	.f-dither .field {
		border: 3px solid transparent;
		background: var(--box) padding-box;
		padding-inline-start: 3px;
	}
	.f-dither {
		--edge: var(--dx-ink-3);
	}
	.ring {
		position: absolute;
		inset: -3px;
		z-index: 0;
		padding: 3px;
		border-radius: inherit;
		background: var(--edge);
		mask:
			var(--t24),
			linear-gradient(#000 0 0) content-box;
		mask-composite: subtract;
		pointer-events: none;
	}

	/* a terminal line across the dock: no box, a prompt, mono */
	.f-terminal {
		padding: 0 0 12px;
	}
	.f-terminal .field {
		padding: 4px 12px 4px 16px;
		border-width: 1px 0;
		border-color: var(--dx-line);
		border-radius: 0;
		background: var(--dx-sunk);
	}
	.f-terminal.on .field {
		border-block-start-color: var(--edge);
	}
	.f-terminal textarea,
	.f-terminal .mirror,
	.f-terminal .words {
		font: 14px/1.45 var(--dx-mono);
	}
	.prompt {
		font: 600 17px var(--dx-mono);
		color: var(--dx-chat);
		margin-inline-end: 2px;
	}
	.f-terminal .prompt {
		order: -2;
	}
	.f-terminal .ta {
		order: -1;
	}
	.f-terminal .under {
		padding-inline: 16px;
	}

	/* two tones: the words on the well, Send on a tinted tray at the right */
	.f-split .field {
		padding-inline-end: 6px;
	}
	.f-split .field::before {
		content: '';
		position: absolute;
		inset: 0 0 0 auto;
		z-index: 0;
		inline-size: 46px;
		border-radius: inherit;
		border-start-start-radius: 0;
		border-end-start-radius: 0;
		background: color-mix(in oklch, var(--dx-chat) 9%, var(--dx-pane-2));
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.f-split .line > :global(.send) {
		margin-inline-start: 8px;
	}

	.f-glass .field {
		--box: color-mix(in oklch, var(--dx-ink) 5%, transparent);
		border-radius: 10px;
		backdrop-filter: blur(12px) saturate(1.6);
		box-shadow:
			inset 0 1px 0 oklch(1 0 0 / 0.1),
			inset 0 -12px 24px -16px color-mix(in oklch, var(--dx-chat) 30%, transparent);
	}
	.f-glass :global(.send) {
		border-radius: 7px;
	}

	/* a slim line at rest; focused it grows into a sheet across the dock's foot */
	.f-sheet .field {
		border-radius: 8px;
	}
	.f-sheet.open {
		padding: 10px 0 0;
	}
	.f-sheet.open .field {
		min-block-size: 132px;
		grid-template-rows: 1fr auto;
		padding: 8px 10px 6px 12px;
		border-width: 1px 0 0;
		border-radius: 12px 12px 0 0;
		background: var(--dx-pane-2);
		box-shadow: 0 -16px 32px -18px oklch(0 0 0 / 0.8);
	}
	.f-sheet.open .line {
		align-items: flex-start;
	}
	.f-sheet.open .line > :global(.send) {
		align-self: flex-start;
		block-size: 32px;
	}
	.f-sheet.open .under {
		padding-inline: 12px;
	}

	.corners i {
		position: absolute;
		z-index: 2;
		inline-size: 9px;
		block-size: 9px;
		border: 0 solid var(--corner, var(--dx-ink-3));
		pointer-events: none;
		transition:
			inline-size 0.18s var(--dx-ease),
			block-size 0.18s var(--dx-ease),
			border-color 0.18s var(--dx-ease);
	}
	.corners i:nth-child(1) {
		inset: -1px auto auto -1px;
		border-width: 2px 0 0 2px;
	}
	.corners i:nth-child(2) {
		inset: -1px -1px auto auto;
		border-width: 2px 2px 0 0;
	}
	.corners i:nth-child(3) {
		inset: auto auto -1px -1px;
		border-width: 0 0 2px 2px;
	}
	.corners i:nth-child(4) {
		inset: auto -1px -1px auto;
		border-width: 0 2px 2px 0;
	}
	.f-brackets .field {
		border-color: transparent;
		border-radius: 0;
		background: color-mix(in oklch, var(--box) 70%, transparent);
	}
	.f-brackets {
		--corner: var(--dx-ink-3);
	}
	.f-brackets.on {
		--corner: var(--edge);
	}
	.f-brackets.on .corners i {
		inline-size: 14px;
		block-size: 14px;
	}

	.f-well .field {
		--box: oklch(0.06 var(--dx-c) var(--dx-h));
		border-color: transparent;
		box-shadow:
			inset 0 2px 4px oklch(0 0 0 / 0.7),
			inset 0 -1px 0 var(--dx-line);
	}
	.f-well.on .field {
		border-color: var(--edge);
	}
	.f-well:not(.on) .field {
		--edge: transparent;
	}

	.f-chamfer .field {
		border-radius: 8px;
		corner-shape: bevel;
		padding-inline-start: 8px;
	}
	.f-chamfer :global(.send) {
		border-radius: 5px;
		corner-shape: bevel;
	}

	/* who: the role's own colour on the edge and the caret */
	.tinted {
		--edge: color-mix(in oklch, var(--dx-chat) 45%, transparent);
	}
	.tinted textarea {
		caret-color: var(--dx-chat-ink);
	}
	.tinted textarea::placeholder {
		color: color-mix(in oklch, var(--dx-chat-ink) 70%, var(--dx-ink-3));
	}
	.tinted .caret {
		background: var(--dx-chat-ink);
	}

	/* ════ focus: what changes while you type ════ */
	.fx-border.on {
		--edge: var(--dx-chat);
	}
	.fx-glow.on {
		--edge: color-mix(in oklch, var(--dx-chat) 75%, transparent);
	}
	.fx-glow.on .field {
		box-shadow:
			0 0 0 3px color-mix(in oklch, var(--dx-chat) 16%, transparent),
			0 0 26px -4px color-mix(in oklch, var(--dx-chat) 55%, transparent);
	}
	/* a halo of dots outside the box */
	.halo {
		position: absolute;
		z-index: -1;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s var(--dx-ease);
	}
	.fx-ring .halo {
		inset: -6px;
		border-radius: calc(var(--dx-r) + 6px);
		background: var(--dx-chat);
		mask: var(--t16);
	}
	.fx-ring.on .halo {
		opacity: 0.9;
	}
	.fx-ring.on {
		--edge: color-mix(in oklch, var(--dx-chat) 60%, transparent);
	}
	/* the sky brightens behind the box: dither in the chat colour, fading out from it */
	.fx-sky .halo {
		inset: -26px -40px -18px;
		background: var(--dx-chat);
		mask:
			var(--t16),
			radial-gradient(closest-side, #000 45%, transparent);
		mask-composite: intersect;
	}
	.fx-sky.on .halo {
		opacity: 0.75;
	}
	.fx-sky.on {
		--edge: var(--dx-line-3);
	}
	/* only the caret: a block in the chat colour, glowing */
	.fx-caret textarea {
		caret-color: var(--dx-chat);
		caret-shape: block;
	}
	.fx-caret .caret {
		inline-size: 0.55em;
		background: var(--dx-chat);
		box-shadow: 0 0 10px var(--dx-chat);
		animation: blink 1.1s steps(1) infinite;
	}
	.still .caret {
		animation: none;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	/* the chat colour rises in dither from the box's foot */
	.foot {
		position: absolute;
		inset: auto 0 0;
		z-index: 0;
		block-size: 14px;
		border-end-start-radius: inherit;
		border-end-end-radius: inherit;
		background: var(--dx-chat);
		mask: var(--rise);
		opacity: 0;
		transition: opacity 0.2s var(--dx-ease);
		pointer-events: none;
	}
	.fx-rise.on .foot {
		opacity: 0.55;
	}
	/* no colour: the box lifts a step brighter */
	.fx-lift.on {
		--edge: var(--dx-line-3);
		--box: oklch(0.16 calc(var(--dx-c) * 1.2) var(--dx-h));
	}
	/* four corner ticks in the chat colour */
	.fx-ticks .corners i {
		inline-size: 0;
		block-size: 0;
		border-color: var(--dx-chat);
		opacity: 0;
	}
	.fx-ticks.on .corners i {
		inline-size: 10px;
		block-size: 10px;
		opacity: 1;
	}
	.fx-ticks.on {
		--edge: var(--dx-line-3);
	}
	/* one sweep of light around the edge, then it rests in the chat colour */
	.fx-sweep .ring {
		inset: -2px;
		padding: 2px;
		mask:
			linear-gradient(#000 0 0),
			linear-gradient(#000 0 0) content-box;
		mask-composite: subtract;
		background: conic-gradient(from var(--a, 0deg), transparent 0 62%, var(--dx-chat) 82%, var(--dx-ink) 86%, transparent 88%);
		opacity: 0;
	}
	.fx-sweep.on .ring {
		opacity: 1;
		animation: sweep 1.1s var(--dx-ease) forwards;
	}
	.fx-sweep.still.on .ring {
		--a: 150deg;
		animation: none;
	}
	.fx-sweep.on {
		--edge: color-mix(in oklch, var(--dx-chat) 45%, transparent);
	}
	@property --a {
		syntax: '<angle>';
		inherits: false;
		initial-value: 0deg;
	}
	@keyframes sweep {
		from {
			--a: 0deg;
		}
		to {
			--a: 360deg;
			opacity: 0.25;
		}
	}

	/* ════ mic: the box while it listens ════ */
	.field.pulse {
		--edge: var(--dx-chat);
		animation: pulse 1.4s ease-in-out infinite;
	}
	.still .field.pulse {
		animation: none;
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--dx-chat) 22%, transparent);
	}
	@keyframes pulse {
		50% {
			box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-chat) 22%, transparent);
		}
	}
	.clock.in {
		color: var(--dx-chat-ink);
	}
	.wave {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 8px;
		block-size: 30px;
		padding: 4px 4px 0 2px;
	}
	.bars {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 2px;
		block-size: 100%;
	}
	.bars i {
		flex: 1;
		max-inline-size: 4px;
		background: var(--dx-chat);
		transition: block-size 0.14s linear;
	}
	.bars i:nth-child(3n) {
		mask: var(--t32);
	}
	.wave .clock {
		color: var(--dx-chat-ink);
	}
	.rec {
		position: absolute;
		z-index: 2;
		inset-block-start: 6px;
		inset-inline-end: 46px;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 11px var(--dx-mono);
		color: var(--dx-chat-ink);
	}

	/* ════ grow: long words, pictures, the locked box ════ */
	.g-inside {
		--max: 260px;
	}
	.g-inside .field.locked {
		opacity: 1;
		border-color: color-mix(in oklch, var(--dx-chat) 50%, transparent);
	}
	.lockline {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 36px;
		padding-inline: 6px;
		font-size: 13.5px;
		color: var(--dx-chat-ink);
	}
	.g-inside .pics,
	.g-column .pics {
		--pic: 52px;
	}
	.g-fade {
		--max: 88px;
	}
	.g-fade textarea {
		mask: linear-gradient(transparent, #000 22px);
	}
	.lockbar {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		block-size: 32px;
		border-block: 1px dashed var(--dx-line-2);
		font: 11.5px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.g-sheet.tall {
		padding-inline: 0;
		padding-block-end: 0;
	}
	.g-sheet.tall .field {
		min-block-size: 170px;
		grid-template-rows: 1fr;
		padding: 10px 10px 8px 12px;
		border-width: 1px 0 0;
		border-radius: 12px 12px 0 0;
		background: var(--dx-pane-2);
	}
	.g-sheet.tall .line {
		align-items: flex-end;
	}
	.g-sheet.tall .pics,
	.g-sheet.tall .under {
		padding-inline: 12px;
	}
	.g-sheet.tall {
		--max: 320px;
	}
	.fold {
		position: absolute;
		z-index: 2;
		inset-block-start: 2px;
		inset-inline-end: 4px;
		inline-size: 26px;
		block-size: 26px;
	}
	.g-sheet .field.locked {
		opacity: 0.7;
	}
	.lock {
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		color: var(--dx-chat-ink);
	}
	.lock :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.g-deck {
		--max: 200px;
	}
	.g-deck .pics {
		--pic: 36px;
	}
	.g-deck .field.locked {
		opacity: 1;
		border-style: solid;
	}
	.veil {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: grid;
		place-items: center;
		border-radius: inherit;
	}
	.veil::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--dx-pane-solid);
		mask: var(--t48);
		border-radius: inherit;
	}
	.veil span {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-2);
		font-size: 12.5px;
		color: var(--dx-ink);
	}
	.g-column {
		--max: 240px;
	}
	.g-column .line {
		align-items: stretch;
	}
	.g-column .line > .pics {
		align-self: flex-start;
		flex-direction: column;
	}

	@media (prefers-reduced-motion: reduce) {
		.dot,
		.field.pulse,
		.fx-caret .caret {
			animation: none;
		}
	}
</style>
