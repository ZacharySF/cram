<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import LabBar from '#lib/components/learning/lab/LabBar.svelte';
	import LabIntro from '#lib/components/learning/lab/LabIntro.svelte';
	import LabPairs from '#lib/components/learning/lab/LabPairs.svelte';
	import Constellation from '#lib/components/learning/lab/Constellation.svelte';
	import LabLetter from '#lib/components/learning/lab/LabLetter.svelte';
	import LearningDials from '#lib/components/learning/live/LearningDials.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { LabPair, PairAnswer } from '#lib/api/bindings.ts';
	import { account } from '#lib/account.svelte.ts';
	import { lastSeen } from '#lib/last.svelte.ts';
	import { learning } from '#lib/learning.svelte.ts';

	/**
	 * The learning type lab, full screen outside any course shell: what it is and which course tells the pairs, the
	 * eight would-you-rathers with the dials settling beside them, the constellation of the learner's dials among the
	 * six types, then the tutor's letter whose lines they strike or change. Sounds right goes back where they came from.
	 *
	 * Query: `course` (whose units and cards tell the pairs; default the course last used), `back` (where to return;
	 * default Home), `step=reveal|letter` (open a learner's existing type at the constellation or the letter).
	 */
	type Step = 'intro' | 'pairs' | 'reveal' | 'letter';
	const STEP_AT: Record<Step, number> = { intro: 0, pairs: 1, reveal: 2, letter: 3 };

	const back = $derived.by(() => {
		const b = page.url.searchParams.get('back');
		return b && b.startsWith('/') && !b.startsWith('//') ? b : '/';
	});
	const courses = $derived((live.courses.value ?? []).filter((c) => !c.quick));

	let step = $state<Step>('intro');
	let course = $state('');
	let pairs = $state<LabPair[]>([]);
	let fetching = $state(false);
	let finishing = $state(false);
	let error = $state('');
	let adjusting = $state(false);

	const catalog = $derived(learning.catalog);
	const profile = $derived(learning.profile);
	const hasType = $derived(!!profile && !!profile.labAt && profile.mix.length > 0);
	const name = $derived(account.who?.name.trim().split(/\s+/)[0] ?? '');
	const courseTitle = $derived(courses.find((c) => c.id === (profile?.courseId ?? course))?.title ?? '');
	const store = $derived(course ? live.course(course) : null);
	const unitTitles = $derived(Object.fromEntries((store?.graph.value?.units ?? []).map((u) => [u.id, u.title])));

	$effect(() => {
		untrack(() => {
			void learning.load();
			void account.load();
			if (!live.courses.value) void live.courses.load();
		});
	});

	// the course: the one asked for, else the one used last, else the type's own, else the first
	$effect(() => {
		if (course || !courses.length || !learning.loaded) return;
		const asked = page.url.searchParams.get('course');
		const recent = [...courses].sort((a, b) => (lastSeen.of(b.id)?.at ?? 0) - (lastSeen.of(a.id)?.at ?? 0))[0];
		const pick = courses.find((c) => c.id === asked) ?? (lastSeen.of(recent.id) ? recent : undefined) ?? courses.find((c) => c.id === profile?.courseId) ?? courses[0];
		untrack(() => (course = pick.id));
	});

	// opening an existing type straight at the reveal or the letter
	let opened = false;
	$effect(() => {
		if (opened || !learning.loaded) return;
		opened = true;
		const want = page.url.searchParams.get('step');
		if ((want === 'reveal' || want === 'letter') && hasType) {
			untrack(() => {
				step = want;
				if (profile?.courseId) api.labPairs(profile.courseId).then((p) => (pairs = p), () => {});
			});
		}
	});

	$effect(() => {
		if (store && !store.graph.value && !store.graph.loading) untrack(() => void store.graph.load());
	});

	async function start() {
		if (!course) return;
		fetching = true;
		error = '';
		try {
			const p = await api.labPairs(course);
			if (!p.length) throw new Error('this course has no units or cards to tell the pairs with yet');
			pairs = p;
			step = 'pairs';
		} catch (e) {
			error = `Couldn’t make the pairs: ${message(e)}`;
		} finally {
			fetching = false;
		}
	}

	async function finish(answers: PairAnswer[]) {
		finishing = true;
		error = '';
		try {
			learning.set(await api.finishLab({ courseId: course, answers }));
			step = 'reveal';
		} catch (e) {
			error = message(e);
		} finally {
			finishing = false;
		}
	}

	let skipping = $state(false);
	async function skip() {
		skipping = true;
		try {
			await learning.patch({ skipped: true, why: 'Skipped the lab' });
		} catch {
			// leaving anyway: the lab is offered again next time
		}
		skipping = false;
		await goto(back);
	}

	function retake() {
		pairs = [];
		error = '';
		step = 'intro';
	}

	const TITLE: Record<Step, string> = { intro: 'Find how you learn', pairs: 'Would you rather', reveal: 'Your learning type', letter: 'A letter from your tutor' };
</script>

<svelte:head><title>{TITLE[step]} · CRAM</title></svelte:head>

<div class="lab">
	<LabBar at={STEP_AT[step]} title={step === 'intro' ? '' : TITLE[step]}>
		{#snippet end()}
			{#if step === 'intro' || step === 'pairs'}
				{#if hasType}
					<Button variant="quiet" onclick={() => goto(back)}>Keep my type</Button>
				{:else}
					<Button variant="quiet" busy={skipping} onclick={skip}>Skip the lab</Button>
				{/if}
			{:else}
				<Button variant="quiet" onclick={() => goto(back)}>Done for now</Button>
			{/if}
		{/snippet}
	</LabBar>

	{#if learning.error && !catalog}
		<div class="center">
			<p class="dx-error" role="alert">Couldn’t open the lab: {learning.error}</p>
			<Button onclick={() => learning.load()}>Try again</Button>
		</div>
	{:else if !catalog || !learning.loaded || !live.courses.value}
		<div class="center"><Loader kind="breathe" size={18} label="Opening the lab" /></div>
	{:else if step === 'intro'}
		<div class="scroll">
			<LabIntro {catalog} {courses} {course} retake={hasType} busy={fetching} {error} onpick={(id) => (course = id)} onstart={start} />
		</div>
	{:else if step === 'pairs'}
		<LabPairs {catalog} {pairs} {unitTitles} {finishing} {error} onfinish={finish} />
	{:else if profile && step === 'reveal'}
		<Constellation {catalog} {profile} {pairs} {name} course={courseTitle} onretake={retake} onadjust={() => (adjusting = true)} onnext={() => ((adjusting = false), (step = 'letter'))} />
	{:else if profile && step === 'letter'}
		<LabLetter {catalog} {profile} {name} onpatch={(b) => learning.patch(b)} ondone={() => goto(back)} />
	{/if}
</div>

{#if adjusting && catalog && profile}
	<Sheet title="Adjust your dials" about="Each dial picks between two methods that work. Move one and your tutor follows from the next message." onclose={() => (adjusting = false)} width={520}>
		<LearningDials {catalog} {profile} onchange={(p) => learning.set(p)} />
	</Sheet>
{/if}

<style>
	.lab {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: var(--dx-gap);
		block-size: 100dvh;
		padding: var(--dx-gap);
	}
	.lab > :global(:nth-child(2)) {
		min-block-size: 0;
	}
	.scroll {
		display: grid;
		overflow: auto;
		padding: 12px 0;
	}
	.center {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
	}
	@media (max-width: 1100px) {
		.lab {
			block-size: auto;
			min-block-size: 100dvh;
		}
	}
</style>
