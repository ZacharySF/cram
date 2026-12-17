<script lang="ts" module>
	import type { BoxState, Spec } from './spec.ts';

	export type Row = { label?: string; state?: BoxState };
	/** One dock: `side` at its usual 430 px, or `full` (full screen, the chat in a 760 px column); `chat` what's above the box. */
	export type Pane = { width?: 'side' | 'full'; label?: string; chat?: 'reply' | 'question' | 'none'; rows: Row[] };
</script>

<script lang="ts">
	import Box from './Box.svelte';
	import Sky from './Sky.svelte';
	import ThemeBar from './ThemeBar.svelte';
	import { ASK, TODAY } from './spec.ts';
	import { look, skyColours, themeOf, themeStyle } from './themes.svelte.ts';

	/**
	 * The foot of the dock over the app's sky, with one chat box per row in the parts `spec` changes from today's.
	 * `switcher` lifts the look bar beside the question's title.
	 */
	let { spec = {}, panes, switcher = false }: { spec?: Partial<Spec>; panes: Pane[]; switcher?: boolean } = $props();

	const t = $derived(themeOf(look.theme));
	const full = $derived<Spec>({ ...TODAY, ...spec });
	/** what was sent in "Look closer", per pane */
	let sent = $state<string[][]>([]);
</script>

<div class="dx scene" style={themeStyle(t)}>
	<Sky colours={skyColours(t)} />
	<ThemeBar lift={switcher} />
	<div class="panes">
		{#each panes as pane, i (i)}
			{@const called = full.grow === 'sheet' && pane.rows.some((r) => r.state?.locked)}
			<div class="pane" class:full={pane.width === 'full'}>
				{#if pane.label}<span class="tag dx-label">{pane.label}</span>{/if}
				{#if pane.chat !== 'none'}
					<div class="log">
						{#if pane.chat === 'question'}
							<p class="agent">Quick check before we go on:</p>
							<div class="quiz" class:called>
								<p class="q">What is <i>d/dx</i> sin(x²)?</p>
								<span class="opt"><b>A</b>cos(x²)</span>
								<span class="opt"><b>B</b>2x · cos(x²)</span>
								<span class="opt"><b>C</b>2 sin(x)</span>
								{#if called}<span class="here dx-label">Answer here first</span>{/if}
							</div>
						{:else}
							<p class="you">{ASK}</p>
							<p class="agent">
								Because each layer scales the change passing through it. If <i>u</i> = 3<i>x</i>, a nudge in <i>x</i> moves <i>u</i> three times as far,
								and <i>f′</i>(<i>u</i>) scales that again, so the two rates multiply.
							</p>
						{/if}
						{#each sent[i] ?? [] as s, j (j)}<p class="you">{s}</p>{/each}
					</div>
				{/if}
				<div class="foot" class:stack={pane.chat === 'none'}>
					{#each pane.rows as row, r (r)}
						{#if row.label}<span class="row-label dx-label">{row.label}</span>{/if}
						<Box spec={full} state={row.state} onsend={(s) => (sent[i] = [...(sent[i] ?? []), s])} />
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>

<style>
	.scene {
		position: relative;
		block-size: 100%;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
	}
	.panes {
		position: absolute;
		inset: 0;
		display: flex;
		gap: 28px;
		padding-inline-start: 28px;
	}
	.pane {
		position: relative;
		flex: none;
		inline-size: 430px;
		display: flex;
		flex-direction: column;
		min-block-size: 0;
		background: var(--dx-pane);
		border-inline-start: 1px solid var(--dx-line);
	}
	.pane.full {
		flex: 1;
		inline-size: auto;
		/* the reading column, centred, as the full-screen dock draws it */
		--side: max(16px, calc((100% - 760px) / 2));
	}
	.tag {
		position: absolute;
		inset: 8px auto auto 12px;
		z-index: 2;
	}
	.log {
		flex: 1;
		min-block-size: 0;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 14px;
		padding: 0 16px 6px;
		overflow: hidden;
		mask: linear-gradient(transparent, #000 56px);
		font: 15px/1.55 var(--dx-sans);
	}
	.full .log,
	.full .foot {
		padding-inline: var(--side);
	}
	.full .foot :global(.compose) {
		padding-inline: 0;
	}
	.log p {
		margin: 0;
	}
	.you {
		align-self: flex-end;
		max-inline-size: 78%;
		padding: 7px 12px;
		border-radius: 12px 12px 3px 12px;
		background: color-mix(in oklab, var(--dx-chat) 18%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 45%, transparent);
	}
	.agent {
		color: var(--dx-ink);
	}
	.quiz {
		position: relative;
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		font-size: 14px;
	}
	.quiz.called {
		border-color: var(--dx-chat);
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--dx-chat) 18%, transparent);
	}
	.q {
		margin-block-end: 2px;
	}
	.opt {
		display: flex;
		gap: 10px;
		padding: 3px 8px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
	}
	.opt b {
		font: 500 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.here {
		position: absolute;
		inset: 8px 10px auto auto;
		color: var(--dx-chat-ink);
	}
	.foot {
		display: grid;
	}
	.foot.stack {
		flex: 1;
		align-content: end;
		padding-block-start: 22px;
	}
	.row-label {
		padding: 10px 16px 0;
	}
	.row-label:not(:first-child) {
		margin-block-start: 4px;
		border-block-start: 1px dashed var(--dx-line);
	}
	.full .row-label {
		padding-inline: 0;
	}
</style>
