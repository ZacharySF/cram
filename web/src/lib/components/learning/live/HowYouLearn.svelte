<script lang="ts">
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import LearningDials from './LearningDials.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { learned, neutral } from '#lib/learning.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import { shortDate } from '#lib/format.ts';
	import { shortName } from './mode.ts';

	/**
	 * You › How you learn, the one place to see and set the learning type: the type card (the nearest type with its
	 * share, a streak of the second, what the tutor will do, written by the server from the current dials, the
	 * lineage) beside the twelve dials in their groups. "Start from a type" loads a type's dials to nudge from;
	 * "Learned from your sessions" lists what finished tutor sessions moved, each with Undo. With no profile yet the
	 * type card is an invitation and the dials sit in the middle; the first nudge or type makes the profile.
	 */
	$effect(() => {
		void learning.load();
	});

	const catalog = $derived(learning.catalog);
	const profile = $derived(learning.profile);
	const primary = $derived(profile?.mix[0] ? catalog?.types.find((t) => t.id === profile.mix[0].typeId) : undefined);
	const second = $derived(profile?.mix[1] ? catalog?.types.find((t) => t.id === profile.mix[1].typeId) : undefined);
	const sessions = $derived(profile ? learned(profile) : []);
	const dialName = (id: string) => catalog?.dials.find((d) => d.id === id)?.name ?? id;

	/** a type being loaded, or a move being undone */
	let busy = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function act(key: string, body: Parameters<typeof learning.patch>[0], what: string) {
		if (busy) return;
		busy = key;
		error = null;
		try {
			await learning.patch(body);
		} catch (e) {
			error = `Couldn’t ${what}: ${message(e)}`;
		} finally {
			busy = null;
		}
	}
</script>

<section class="learn" id="learn" aria-labelledby="learn-title">
	<div class="bar">
		<div class="words">
			<h2 class="h2" id="learn-title">How you learn</h2>
			<p class="dx-hint">Applies to every course; a chat can switch it. Your tutor sessions tune it as you go.</p>
		</div>
		<span class="grow"></span>
		{#if profile}<span class="from dx-label">Updated {shortDate(profile.updatedAt)}</span>{/if}
	</div>

	{#if learning.error && !catalog}
		<p class="dx-error" role="alert">Couldn’t load how you learn: {learning.error} <button type="button" class="dx-link" onclick={() => learning.load()}>Try again</button></p>
	{:else if !catalog || !learning.loaded}
		<div class="wait"><Loader kind="breathe" size={16} label="Loading how you learn" /></div>
	{:else}
		<div class="body">
			<div class="col">
				<article class="type dx-pane">
					<div class="band" aria-hidden="true"><DotField energy={0.3} /></div>
					{#if profile && primary}
						<TypeEmblem id={primary.id} size={76} />
						<div class="named">
							<span class="dx-label">Your learning type · {profile.mix[0].share}%</span>
							<h3 class="name">{primary.name}</h3>
							<p class="motto">“{primary.motto}”</p>
						</div>
						{#if second && profile.mix[1].share > 0}
							<div class="second">
								<TypeEmblem id={second.id} size={34} />
								<div>
									<span class="dx-label">With a streak of · {profile.mix[1].share}%</span>
									<p><strong>{shortName(second.name)}</strong> <span class="faint">· {second.motto}</span></p>
								</div>
							</div>
						{/if}
						{#if profile.promises.length}
							<div class="promises">
								<span class="dx-label">Your tutor will</span>
								<ol>
									{#each profile.promises as p, i (p.id)}<li><span class="n">{i + 1}</span>{p.text}</li>{/each}
								</ol>
							</div>
						{/if}
						<p class="lineage dx-label">{primary.lineage}</p>
					{:else}
						<div class="named">
							<span class="dx-label">Your learning type</span>
							<h3 class="name">Set how you learn</h3>
							<p class="dx-soft">Start from a type below, or nudge the dials. Every tutor follows them, and after that your own sessions tune them.</p>
						</div>
					{/if}
				</article>

				<section class="presets dx-pane" aria-labelledby="presets-title">
					<h3 class="h3" id="presets-title">Start from a type</h3>
					<p class="faint">Loads its dials; nudge from there.</p>
					<div class="tiles">
						{#each catalog.types as t (t.id)}
							{@const on = profile?.mix[0]?.typeId === t.id && profile.mix[0].share === 100}
							<button type="button" class="tile" class:on aria-pressed={on} disabled={busy !== null} onclick={() => act(`preset-${t.id}`, { preset: t.id }, `start from ${t.name}`)}>
								<TypeEmblem id={t.id} size={30} />
								<span class="tname">{shortName(t.name)}</span>
								<span class="tmotto">{t.motto}</span>
								{#if busy === `preset-${t.id}`}<Loader kind="breathe" size={12} label={`Loading ${t.name}`} />{/if}
							</button>
						{/each}
					</div>
				</section>
			</div>

			<div class="col">
				<section class="dials dx-pane" aria-labelledby="dials-title">
					<header class="dhead">
						<h3 class="h3" id="dials-title">Your dials</h3>
						<span class="faint">Nudge any. A dial you set stays yours: sessions leave it alone for two weeks.</span>
					</header>
					<LearningDials {catalog} dials={profile?.dials ?? neutral(catalog)} />
				</section>

				<section class="sessions dx-pane" aria-labelledby="sessions-title">
					<h3 class="h3" id="sessions-title">Learned from your sessions</h3>
					{#if sessions.length}
						<ul>
							{#each sessions as m (m.id)}
								<li class:undone={m.undone}>
									<div class="what">
										<span class="dname">{dialName(m.dial)}</span>
										<span class="fromto"><span class="was">{m.from}</span>→<span class="now">{m.to}</span></span>
										<span class="faint when">{shortDate(m.at)}</span>
									</div>
									<p class="whyline">{m.why}</p>
									{#if m.undone}
										<span class="dx-label">Undone</span>
									{:else}
										<Button variant="quiet" busy={busy === m.id} disabled={busy !== null} onclick={() => act(m.id, { undo: m.id }, 'undo that')}>{#snippet icon()}<Undo2 aria-hidden="true" />{/snippet}Undo</Button>
									{/if}
								</li>
							{/each}
						</ul>
					{:else}
						<p class="faint">
							Nothing yet. After a tutor session your dials move a little toward what worked for you: more pictures if you get more right after them, smaller steps if you keep asking to hear it differently. At most 8 a session, and only on enough evidence.
						</p>
					{/if}
				</section>
			</div>
		</div>
		{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	{/if}
</section>

<style>
	.learn {
		display: grid;
		gap: 14px;
		scroll-margin-block-start: 24px;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 12px 16px;
	}
	.words {
		display: grid;
		gap: 4px;
	}
	.words .dx-hint {
		margin: 0;
	}
	.h2 {
		margin: 0;
		font: 400 20px / 1.2 var(--dx-pixel);
	}
	.h3 {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
	}
	.grow {
		flex: 1;
	}
	.faint {
		color: var(--dx-ink-3);
	}
	.from {
		padding-block-end: 8px;
	}
	.wait {
		padding: 20px;
	}

	.body {
		display: grid;
		grid-template-columns: minmax(300px, 372px) minmax(0, 1fr);
		gap: var(--dx-gap);
	}
	@media (max-width: 900px) {
		.body {
			grid-template-columns: 1fr;
		}
	}
	.col {
		display: grid;
		align-content: start;
		gap: var(--dx-gap);
	}
	.type {
		position: relative;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 24px 24px 20px;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 130px;
		opacity: 0.7;
		pointer-events: none;
		mask-image: linear-gradient(to bottom, black, transparent);
	}
	.type > :not(.band) {
		position: relative;
	}
	.named {
		display: grid;
		gap: 4px;
	}
	.named p {
		margin: 0;
	}
	.name {
		margin: 2px 0 0;
		font-size: 30px;
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.motto {
		color: var(--dx-ink-2);
		font-size: 17px;
		font-style: italic;
	}
	.second {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.second p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.4;
	}
	.second strong {
		font-weight: 600;
	}
	.promises {
		display: grid;
		gap: 8px;
	}
	.promises ol {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.promises li {
		display: flex;
		gap: 10px;
		font-size: 14px;
		line-height: 1.45;
	}
	.n {
		flex: none;
		display: inline-grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		color: var(--dx-ink-3);
		font: 400 11px / 1 var(--dx-mono);
	}
	.lineage {
		margin: auto 0 0;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.dials {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 22px 24px 18px;
	}
	.dhead {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
	}
	.dhead .faint {
		font-size: 13.5px;
	}

	.presets,
	.sessions {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 18px 20px;
	}
	.presets p,
	.sessions > p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.5;
	}
	.tiles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	.tile {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: auto auto;
		align-items: center;
		column-gap: 10px;
		padding: 8px 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		text-align: start;
		font: inherit;
		cursor: pointer;
	}
	.tile :global(.emblem) {
		grid-row: 1 / 3;
	}
	.tile:hover:not(:disabled),
	.tile.on {
		border-color: var(--dx-line-3);
	}
	.tile.on {
		background: var(--dx-raised, var(--dx-sunk));
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.tile:disabled {
		cursor: progress;
	}
	.tile:focus-visible {
		outline: 2px solid var(--dx-accent);
		outline-offset: 2px;
	}
	.tname {
		font-size: 13.5px;
		font-weight: 600;
	}
	.tmotto {
		grid-column: 2;
		overflow: hidden;
		color: var(--dx-ink-3);
		font-size: 12px;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.sessions ul {
		display: grid;
		gap: 0;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.sessions li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 2px 14px;
		padding: 10px 0;
		border-block-start: 1px solid var(--dx-line);
	}
	.sessions li:first-child {
		border-block-start: 0;
	}
	.sessions li.undone .what,
	.sessions li.undone .whyline {
		opacity: 0.55;
	}
	.what {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
	}
	.dname {
		font-size: 14px;
		font-weight: 600;
	}
	.fromto {
		display: inline-flex;
		gap: 5px;
		color: var(--dx-ink-3);
		font: 400 12px / 1.3 var(--dx-mono);
		font-variant-numeric: tabular-nums;
	}
	.was {
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.now {
		color: var(--dx-ink);
	}
	.when {
		font-size: 12px;
	}
	.whyline {
		grid-column: 1;
		margin: 0;
		color: var(--dx-ink-2);
		font-size: 13px;
		line-height: 1.45;
	}
	.sessions li > :last-child {
		grid-column: 2;
		grid-row: 1 / 3;
	}
</style>
