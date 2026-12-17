<script lang="ts">
	import { hueAccent } from '#lib/dx/palettes.ts';
	import { THEMES, look } from './themes.svelte.ts';

	/**
	 * The look switcher for this section's chat boxes. Live (in "Look closer") it floats in the mock's top corner. In an
	 * option card the mock is a picture (inert), so the one marked `lift` moves itself up beside the question's title,
	 * where it can be clicked, and the others stay out of sight.
	 */
	let { lift = false }: { lift?: boolean } = $props();

	function place(node: HTMLElement) {
		if (!node.parentElement?.closest('[inert]')) return;
		const header = lift ? node.closest('section')?.querySelector('header') : null;
		if (!header) {
			node.hidden = true;
			return;
		}
		node.classList.add('lifted');
		header.append(node);
		return () => node.remove();
	}
</script>

<div class="bar" role="group" aria-label="Judge in look" {@attach place}>
	<span class="dx-label">Look</span>
	{#each THEMES as t (t.id)}
		<button
			type="button"
			aria-pressed={look.theme === t.id}
			style:--sw={t.p.accent}
			style:--sw2={hueAccent(t.hue)}
			onclick={(e) => {
				e.stopPropagation();
				look.theme = t.id;
			}}><span class="sw" aria-hidden="true"></span>{t.name}</button
		>
	{/each}
</div>

<style>
	.bar {
		position: absolute;
		z-index: 5;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font-family: var(--dx-mono);
		font-size: 11px;
	}
	.bar:global([hidden]) {
		display: none;
	}
	.bar:global(.lifted) {
		position: static;
		inline-size: max-content;
		margin-block-start: 8px;
		font-size: 12px;
	}
	.dx-label {
		padding-inline: 6px 4px;
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 9px;
		color: var(--dx-ink-2);
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r-sm);
		font: inherit;
		cursor: pointer;
	}
	button:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	button[aria-pressed='true'] {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
		background: var(--dx-sunk);
	}
	.sw {
		inline-size: 14px;
		block-size: 10px;
		background: linear-gradient(90deg, var(--sw) 50%, var(--sw2) 50%);
		border-radius: 2px;
	}
</style>
