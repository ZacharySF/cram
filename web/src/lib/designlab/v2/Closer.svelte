<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import { commenting } from './comments.svelte.ts';
	import Explain from './Explain.svelte';
	import Frame from './Frame.svelte';
	import Pins from './Pins.svelte';
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * "Look closer": one option's mock as large as the window, live to poke at (or its explanation, when it has no
	 * mock), with its pins; Comment drops more. The Pick button stays in the header. Esc, the scrim or × close it.
	 */
	let {
		key,
		option,
		question,
		picked,
		onpick,
		onclose
	}: { key: string; option: LabOption; question: LabQuestion; picked: boolean; onpick: () => void; onclose: () => void } =
		$props();

	let box = $state<HTMLElement>();
	$effect(() => {
		const back = document.activeElement as HTMLElement | null;
		box?.querySelector<HTMLElement>('.x')?.focus();
		return () => back?.focus?.();
	});

	function esc(e: KeyboardEvent) {
		if (e.key !== 'Escape') return;
		e.preventDefault();
		e.stopImmediatePropagation();
		onclose();
	}
</script>

<svelte:window onkeydown={esc} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={onclose}></div>
<div
	class="closer dx-pane dx-raised"
	role="dialog"
	aria-modal="true"
	aria-label={`${option.id}: ${option.name}`}
	data-closer
	bind:this={box}
>
	<header>
		<span class="letter dx-pixel">{option.id}</span>
		<h3>{option.name}</h3>
		<span class="dx-label">{question.title}</span>
		<span class="grow"></span>
		<Button
			variant="quiet"
			aria-pressed={commenting.on}
			title="Comment mode (Shift C): click the mock to pin a comment"
			onclick={() => (commenting.on = !commenting.on)}
		>
			{#snippet icon()}<MessageSquarePlus />{/snippet}
			{commenting.on ? 'Commenting · click to stop' : 'Comment'}
		</Button>
		<Button variant={picked ? 'primary' : 'secondary'} aria-pressed={picked} onclick={onpick}>
			{#snippet icon()}{#if picked}<Check />{/if}{/snippet}
			{picked ? 'Picked' : `Pick ${option.id}`}
		</Button>
		<button class="x" type="button" aria-label="Close" onclick={onclose}><X /></button>
	</header>
	{#if option.preview}
		<Frame {option} canvas={question.canvas} height="calc(100dvh - 120px)" live>
			{#snippet overlay()}<Pins {key} option={option.id} surface="closer" />{/snippet}
		</Frame>
	{:else}
		<div class="read">
			<div class="surface"><Explain {option} /><Pins {key} option={option.id} surface="closer" /></div>
		</div>
	{/if}
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 90;
		background: color-mix(in oklch, var(--dx-ground) 86%, transparent);
	}
	.closer {
		position: fixed;
		z-index: 91;
		inset: 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.letter {
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		font-size: 19px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
	}
	h3 {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
	}
	.read {
		flex: 1;
		overflow: auto;
	}
	.surface {
		position: relative;
		max-inline-size: 860px;
		margin-inline: auto;
		padding: 8px 0 24px;
	}
	.grow {
		flex: 1;
	}
	.x {
		display: grid;
		place-items: center;
		inline-size: var(--dx-tap);
		block-size: var(--dx-tap);
		background: none;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		cursor: pointer;
	}
	.x :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
</style>
