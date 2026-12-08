<script lang="ts">
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { COURSE } from '../data.ts';
	import Composer from './Composer.svelte';
	import Log from './Log.svelte';
	import PhoneMap from './PhoneMap.svelte';
	import Sheet from './Sheet.svelte';
	import Top from './Top.svelte';

	/**
	 * q42 B: the tutor as a sheet over the map. Pulled halfway, the map stays in view above the last exchange and the
	 * field; pulled all the way, the whole chat with the map dimmed behind the top edge.
	 */
	let { full = false }: { full?: boolean } = $props();
</script>

<div class="screen">
	<Top title={COURSE.code} sub="Map" />
	<div class="map" class:full><PhoneMap /></div>
	<Sheet height={full ? 'calc(100% - 44px)' : '430px'} scrim={full}>
		<div class="chat">
			<header>
				<span class="who"><b>Tutor</b><span class="pk-faint">Chain rule</span></span>
				<span class="icon">{#if full}<ChevronDown />{:else}<ChevronUp />{/if}</span>
			</header>
			<Log count={full ? 4 : 2} />
			<Composer />
		</div>
	</Sheet>
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
	}
	.map {
		position: absolute;
		inset-inline: 0;
		inset-block: 56px 410px;
	}
	.chat {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 2px 12px 8px 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.who {
		display: flex;
		align-items: baseline;
		gap: 10px;
		font-size: 15px;
	}
	.who b {
		font-weight: 600;
		font-size: 16px;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		color: var(--dx-ink-3);
	}
	.icon :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
</style>
