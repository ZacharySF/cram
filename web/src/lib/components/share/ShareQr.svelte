<script lang="ts">
	import QrCode from '@lucide/svelte/icons/qr-code';
	import { encode, qrPath } from '#lib/qr.ts';

	/**
	 * A small button beside the share link that shows the link as a QR code in a popover, for a phone to scan. Dark
	 * modules on a light square with the standard four-module quiet zone, whatever the theme, so cameras read it.
	 */
	let { url }: { url: string } = $props();

	const qr = $derived(encode(url));
	const QUIET = 4;
	let button = $state<HTMLButtonElement>();
	let pop = $state<HTMLElement>();
	let open = $state(false);
	const id = `qr-${Math.random().toString(36).slice(2, 8)}`;

	/** Under the button, right edges lined up, kept on screen. */
	function place() {
		if (!button || !pop) return;
		const r = button.getBoundingClientRect();
		const w = pop.offsetWidth;
		pop.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
		pop.style.top = `${Math.min(r.bottom + 6, innerHeight - pop.offsetHeight - 8)}px`;
	}

	/** Esc closes the code, not the sheet around it. */
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) e.stopPropagation();
	}
</script>

<button
	bind:this={button}
	type="button"
	class="dx-icon"
	popovertarget={id}
	aria-label="Show a QR code of the link"
	title="QR code"
	aria-expanded={open}
	aria-pressed={open}
	onkeydown={key}
>
	<QrCode />
</button>
<div
	bind:this={pop}
	{id}
	popover="auto"
	class="pop dx-pane dx-raised"
	role="dialog"
	tabindex="-1"
	aria-label="QR code of the share link"
	onkeydown={key}
	ontoggle={(e) => {
		open = e.newState === 'open';
		if (open) place();
	}}
>
	<svg viewBox={`${-QUIET} ${-QUIET} ${qr.size + 2 * QUIET} ${qr.size + 2 * QUIET}`} role="img" aria-label={`QR code for ${url}`} shape-rendering="crispEdges">
		<rect x={-QUIET} y={-QUIET} width={qr.size + 2 * QUIET} height={qr.size + 2 * QUIET} class="light" />
		<path d={qrPath(qr)} class="dark" />
	</svg>
	<span class="dx-hint">Scan to open the course</span>
</div>

<style>
	.pop {
		position: fixed;
		inset: auto;
		margin: 0;
		padding: 12px;
	}
	.pop:popover-open {
		display: grid;
		gap: 8px;
		justify-items: center;
	}
	svg {
		inline-size: 200px;
		block-size: 200px;
	}
	/* fixed, not themed: a scanner needs dark on light */
	.light {
		fill: oklch(0.98 0 0);
	}
	.dark {
		fill: oklch(0.15 0 0);
	}
</style>
