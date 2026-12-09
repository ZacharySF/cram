<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import FileText from '@lucide/svelte/icons/file-text';
	import Camera from '@lucide/svelte/icons/camera';
	import Link from '@lucide/svelte/icons/link';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * The one place material goes in: a dashed drop area with a faint accent dither rising from its floor, and
	 * (with `doors`) three doors under it for Documents, Photos and Links. `height` sets the drop area; `compact`
	 * lays the disc beside the words for a short zone.
	 */
	let {
		doors = false,
		compact = false,
		height = 180,
		line = 'Drop files, photos or links here'
	}: { doors?: boolean; compact?: boolean; height?: number; line?: string } = $props();
	const DOORS = [
		{ icon: FileText, title: 'Documents', hint: 'PDF, Word, slides' },
		{ icon: Camera, title: 'Photos', hint: 'Notes, the board, book pages' },
		{ icon: Link, title: 'Links', hint: 'Web pages and videos' }
	];
</script>

<div class="zone">
	<div class="drop" class:compact style:block-size={`${height}px`}>
		<DitherFill ramp="up" from={-0.7} to={0.14} cell={3} colors={[ink.accent]} opacity={0.35} />
		<span class="disc"><Upload /></span>
		<span class="words">
			<span class="line">{line}</span>
			<span class="sub pk-faint">or click to choose from your computer</span>
		</span>
	</div>
	{#if doors}
		<div class="doors">
			{#each DOORS as d (d.title)}
				<div class="door">
					<span class="ic"><d.icon /></span>
					<span class="t">
						<span class="pk-h3">{d.title}</span>
						<span class="pk-faint">{d.hint}</span>
					</span>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.zone {
		display: grid;
		gap: 12px;
	}
	.drop {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 6px;
		border: 1.5px dashed var(--dx-line-3);
		border-radius: 14px;
		background: var(--dx-sunk);
		text-align: center;
	}
	.disc {
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		margin-block-end: 6px;
		border-radius: 999px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink);
	}
	.disc :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.words {
		position: relative;
		display: grid;
		gap: 4px;
	}
	.line {
		font-size: 18px;
		font-weight: 500;
	}
	.sub {
		font-size: 14px;
	}
	.compact {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 16px;
		text-align: start;
	}
	.compact .disc {
		position: relative;
		margin: 0;
	}
	.compact .line {
		font-size: 16px;
	}
	.compact .sub {
		font-size: 13px;
	}
	.doors {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
	}
	.door {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		flex: none;
		border-radius: 999px;
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.ic :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.t {
		display: grid;
		gap: 1px;
		min-inline-size: 0;
		font-size: 13px;
	}
	.t .pk-faint {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
