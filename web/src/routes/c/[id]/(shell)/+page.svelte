<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import MapView from '#lib/components/map/MapView.svelte';
	import { unitHref } from '#lib/components/unit/unit.ts';
	import { draftFor } from '#lib/components/dock/new-chat.ts';
	import UpdateBanner from '#lib/components/share/UpdateBanner.svelte';
	import PrimingOffer from '#lib/components/priming/PrimingOffer.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import { newQuiz, reviewUnits } from '#lib/actions.ts';
	import { isOpen, primable } from '#lib/priming.ts';
	import { studies } from '#lib/options.ts';
	import { ui } from '#lib/ui.svelte.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	// the unit whose page you came back from (its Map link): the map starts at it and marks it
	const from = $derived(page.url.searchParams.get('from'));
	const building = $derived(g.chats.some((c) => c.role === 'builder' && c.status === 'working'));
	const agentOff = $derived(live.agent.value?.available === false);

	// offered on a course that was never primed, once the builder is done and no session is open; Not now hides it
	// until an import or update brings it back. Finding what you know itself runs in the dock (PrimingDock.svelte).
	const offer = $derived(
		primable(g.course) &&
			!isOpen(store.priming.value) &&
			!ui.offerClosed[store.id] &&
			!building &&
			g.units.length > 0 &&
			store.priming.value !== undefined &&
			(g.course.priming === 'notStarted' || g.course.priming === 'inProgress')
	);

	// add a unit by hand
	let adding = $state(false);
	let nu = $state({ title: '', module: '', summary: '', objectives: '', estMinutes: 45, weight: '2' as '1' | '2' | '3' });
	let addBusy = $state(false);
	let addError = $state<string | null>(null);
	async function addUnit(e: SubmitEvent) {
		e.preventDefault();
		if (!nu.title.trim()) return;
		addBusy = true;
		addError = null;
		try {
			const u = await api.createUnit(store.id, {
				title: nu.title.trim(),
				module: nu.module.trim(),
				summary: nu.summary.trim(),
				objectives: nu.objectives
					.split('\n')
					.map((s) => s.trim())
					.filter(Boolean),
				estMinutes: Math.max(5, Math.round(nu.estMinutes)),
				weight: Number(nu.weight),
				sourceRefs: []
			});
			if (!g.units.some((x) => x.id === u.id)) g.units.push(u);
			void store.graph.load();
			adding = false;
			nu = { title: '', module: nu.module, summary: '', objectives: '', estMinutes: 45, weight: '2' };
			void goto(unitHref(store.id, u.id));
		} catch (err) {
			addError = message(err);
		} finally {
			addBusy = false;
		}
	}

	let buildBusy = $state(false);
	async function build() {
		buildBusy = true;
		try {
			const c = await api.build(store.id, '');
			store.upsertChat(c);
			ui.dock.open({ courseId: store.id, chatId: c.id });
		} catch (err) {
			ui.say(`Couldn’t start the builder: ${message(err)}`);
		} finally {
			buildBusy = false;
		}
	}
	const modules = $derived([...new Set(g.units.map((u) => u.module).filter(Boolean))]);
</script>

<section class="stage dx-pane" aria-label="Map">
	{#if g.units.length}
		<div class="field">
			<MapView {store} {from} onopen={(id) => void goto(unitHref(store.id, id))} />
		</div>
	{:else}
		<div class="empty">
			<div class="band" aria-hidden="true"><DotField energy={building ? 0.9 : 0.1} /></div>
			{#if building}
				<h2 class="dx-title">Reading your sources</h2>
				<p class="dx-soft">Units appear here as the builder finds them. Its notes are in the dock on the right.</p>
			{:else}
				<h2 class="dx-title">No units yet</h2>
				<p class="dx-soft">
					{#if agentOff}Add the course’s units by hand; the agents can fill in more once they’re running.{:else}Let the builder read your sources, or add units yourself.{/if}
				</p>
				<div class="row">
					{#if !agentOff}<Button variant="secondary" busy={buildBusy} onclick={build}>Build the map from my sources</Button>{/if}
					<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add a unit</Button>
				</div>
			{/if}
		</div>
	{/if}

	<!-- the map's top layer: the share update and the offer on the left, the map's own actions on the right -->
	<div class="overlay">
		<div class="left">
			<UpdateBanner {store} onapplied={() => delete ui.offerClosed[store.id]} />
			{#if offer}<PrimingOffer {store} onclose={() => (ui.offerClosed[store.id] = true)} />{/if}
		</div>
		{#if g.units.length}
			<div class="corner">
				<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add unit</Button>
			</div>
		{/if}
	</div>

	{#if ui.selected.length}
		<div class="selection dx-pane dx-raised" role="toolbar" aria-label="Selected units" transition:dissolve={{ duration: 160 }}>
			<span class="dx-label num">{ui.selected.length} selected</span>
			{#if studies(g.course).flashcards}<Button variant="secondary" onclick={() => reviewUnits(store.id, [...ui.selected], true)}>Review these</Button>{/if}
			<Button variant="secondary" disabled={agentOff} onclick={() => newQuiz(store, 'practice', [...ui.selected])}>Quiz on these</Button>
			<Button variant="quiet" disabled={agentOff} onclick={() => ui.dock.open({ courseId: store.id, draft: draftFor(ui.selected, 'guide'), focus: true })}>Chat about these</Button>
			<button type="button" class="dx-icon" aria-label="Clear the selection" onclick={() => (ui.selected = [])}><X /></button>
		</div>
	{/if}
</section>

{#if adding}
	<Sheet title="Add a unit" about="A topic you learn in one or two sittings, with a checkpoint at the end." onclose={() => (adding = false)} width={560}>
		<form class="add" onsubmit={addUnit}>
			<label class="dx-field"><span class="dx-label">Title</span><input class="dx-input" bind:value={nu.title} placeholder="Lagrange multipliers" required /></label>
			<label class="dx-field">
				<span class="dx-label">Module</span>
				<input class="dx-input" bind:value={nu.module} list="modules" placeholder="Partial derivatives" />
				<datalist id="modules">{#each modules as m (m)}<option value={m}></option>{/each}</datalist>
			</label>
			<label class="dx-field"><span class="dx-label">Summary</span><textarea class="dx-textarea" bind:value={nu.summary} rows="2"></textarea></label>
			<label class="dx-field"><span class="dx-label">Objectives, one per line</span><textarea class="dx-textarea" bind:value={nu.objectives} rows="3" placeholder="Solve constrained problems with ∇f = λ∇g"></textarea></label>
			<div class="two">
				<label class="dx-field"><span class="dx-label">Minutes to learn</span><input class="dx-input num" type="number" min="5" step="5" bind:value={nu.estMinutes} /></label>
				<div class="dx-field">
					<span class="dx-label">Exam weight</span>
					<Segmented
						options={[
							{ value: '1', label: 'Minor' },
							{ value: '2', label: 'Important' },
							{ value: '3', label: 'Central' }
						]}
						bind:value={nu.weight}
						label="Exam weight"
					/>
				</div>
			</div>
			{#if addError}<div class="dx-error" role="alert"><span>{addError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
			<div data-footer>
				<Button variant="quiet" onclick={() => (adding = false)}>Cancel</Button>
				<Button variant="secondary" type="submit" busy={addBusy} disabled={!nu.title.trim()}>Add unit</Button>
			</div>
		</form>
	</Sheet>
{/if}

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		/* no fill: the map sits on the sky itself, its units on their own solid cards */
		background: none;
	}
	/* and so no frost: the sky under the map stays sharp at any blur */
	.stage::before {
		content: none;
	}
	.field {
		position: absolute;
		inset: 0;
	}
	.empty {
		position: relative;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		block-size: 100%;
		padding: 24px;
		text-align: center;
	}
	.empty p {
		max-inline-size: 46ch;
	}
	.band {
		position: relative;
		inline-size: min(520px, 80vw);
		block-size: 90px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		justify-content: center;
	}
	/* passes the map's drags through everywhere but its own cards and buttons */
	.overlay {
		position: absolute;
		z-index: 4;
		inset: 8px 8px auto;
		display: flex;
		align-items: flex-start;
		gap: 8px;
		pointer-events: none;
	}
	.left {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}
	.left > :global(*),
	.corner {
		pointer-events: auto;
	}
	.corner {
		flex: none;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 4px;
	}
	/* phones: the actions on top, the update under them, the offer near the thumb (above the map's chats and zoom) */
	@media (max-width: 760px) {
		.overlay {
			inset: 8px 8px 60px;
			flex-direction: column-reverse;
			justify-content: flex-end;
			align-items: stretch;
		}
		.left {
			flex: 1;
			align-items: stretch;
		}
		.overlay .left > :global(.prime-offer) {
			margin-block-start: auto;
			inline-size: auto;
		}
		.corner {
			align-self: flex-end;
		}
	}
	.selection {
		position: absolute;
		z-index: 4;
		inset-block-end: 56px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: max-content;
		max-inline-size: calc(100% - 16px);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding: 6px 6px 6px 12px;
	}
	.add {
		display: grid;
		gap: 14px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1.4fr;
		gap: 12px;
	}
	[data-footer] {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
