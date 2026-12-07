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
	import UnitDrawer from '#lib/components/map/UnitDrawer.svelte';
	import UpdateBanner from '#lib/components/share/UpdateBanner.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import { newQuiz, reviewUnits } from '#lib/actions.ts';
	import { ui } from '#lib/ui.svelte.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const open = $derived(page.url.searchParams.get('unit'));
	const building = $derived(g.chats.some((c) => c.role === 'builder' && c.status === 'working'));
	const agentOff = $derived(live.agent.value?.available === false);

	function show(id: string | null) {
		const u = new URL(page.url.href);
		if (id) u.searchParams.set('unit', id);
		else u.searchParams.delete('unit');
		void goto(`${u.pathname}${u.search}`, { replace: true, reset: false });
	}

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
			show(u.id);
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
			ui.openChat(store.id, c.id);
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
		<MapView {store} {open} onopen={(id) => show(id)} />
	{:else}
		<div class="empty">
			<div class="band" aria-hidden="true"><DotField energy={building ? 0.9 : 0.1} /></div>
			{#if building}
				<h2 class="dx-title">Reading your sources</h2>
				<p class="dx-soft">Units appear here as the builder finds them. Its notes are in the dock.</p>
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

	<UpdateBanner {store} />

	{#if g.units.length}
		<div class="corner">
			<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add unit</Button>
		</div>
	{/if}

	{#if ui.selected.length}
		<div class="selection dx-pane dx-raised" role="toolbar" aria-label="Selected units" transition:dissolve={{ duration: 160 }}>
			<span class="dx-label num">{ui.selected.length} selected</span>
			<Button variant="secondary" onclick={() => reviewUnits(store.id, [...ui.selected], true)}>Review these</Button>
			<Button variant="secondary" disabled={agentOff} onclick={() => newQuiz(store, 'practice', [...ui.selected])}>Quiz on these</Button>
			<Button variant="quiet" disabled={agentOff} onclick={() => (ui.newChat = { courseId: store.id, unitIds: [...ui.selected], role: 'guide' })}>Chat about these</Button>
			<button type="button" class="dx-icon" aria-label="Clear the selection" onclick={() => (ui.selected = [])}><X /></button>
		</div>
	{/if}

	{#if open}
		{#key open}<UnitDrawer {store} unitId={open} onclose={() => show(null)} onopen={(id) => show(id)} />{/key}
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
			<footer>
				<Button variant="quiet" onclick={() => (adding = false)}>Cancel</Button>
				<Button variant="secondary" type="submit" busy={addBusy} disabled={!nu.title.trim()}>Add unit</Button>
			</footer>
		</form>
	</Sheet>
{/if}

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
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
	.corner {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		z-index: 3;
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
	footer {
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
