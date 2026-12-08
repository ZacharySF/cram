<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { COURSE } from '../data.ts';
	import { MODULES, STATUS } from './data.ts';
	import Top from './Top.svelte';

	/**
	 * q40 C: the map as a list. Each module is a heading with how many of its units are mastered; its units are rows
	 * with a status dot, the title and the status word, in the map's order. Scrolls top to bottom.
	 */
</script>

<div class="screen">
	<Top title={COURSE.code} sub={`${COURSE.exam} · ${COURSE.daysLeft} days`} />
	<div class="list">
		{#each MODULES as m (m.module)}
			<section>
				<header><span class="pk-h3">{m.module}</span><span class="pk-faint">{m.mastered} of {m.units.length} mastered</span></header>
				<ul class="pk-pane">
					{#each m.units as u (u.id)}
						{@const s = STATUS[u.status]}
						<li class={u.status}>
							<span class="pk-dot" style:--tone={s.tone}></span>
							<span class="title">{u.title}</span>
							<span class="word">{s.word}</span>
							<ChevronRight />
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
	}
	.list {
		overflow: hidden;
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 8px 16px 34px;
	}
	section {
		display: grid;
		gap: 8px;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		padding-inline: 2px;
		font-size: 13px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 46px;
		padding: 0 10px 0 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	li:first-child {
		border-block-start: 0;
	}
	.pk-dot {
		inline-size: 9px;
		block-size: 9px;
	}
	.title {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15px;
	}
	.word {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.locked .pk-dot {
		background: transparent;
		border: 1.5px solid var(--dx-ink-3);
	}
	.due .word {
		color: var(--dx-a2);
	}
	.locked .title {
		color: var(--dx-ink-3);
	}
	li :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		flex: none;
		color: var(--dx-ink-3);
	}
</style>
