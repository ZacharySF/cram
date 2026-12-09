<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Globe from '@lucide/svelte/icons/globe';
	import Share2 from '@lucide/svelte/icons/share-2';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE } from '../../data.ts';
	import { MY_COURSES, type Visibility } from '../people.ts';
	import NewCourseCheck from './NewCourseCheck.svelte';
	import PkSegment from './PkSegment.svelte';

	/**
	 * q19 B: who can see a course, as three choices (Only me · Friends · Everyone), in both places it is set: the new
	 * course flow (Only me, the default) and the course's settings (MATH 251, set to Friends).
	 */
	const WHO: { value: Visibility; label: string; icon: typeof Lock }[] = [
		{ value: 'private', label: 'Only me', icon: Lock },
		{ value: 'friends', label: 'Friends', icon: Users },
		{ value: 'public', label: 'Everyone', icon: Globe }
	];
	const SAYS: Record<Visibility, string> = {
		private: 'Only you see it. It never shows on your profile.',
		friends: 'Your friends see it on your profile and can add their own copy.',
		public: 'Anyone who opens your profile sees it and can add a copy.'
	};
	const mine = MY_COURSES.find((c) => c.code === COURSE.code)!.visibility;
</script>

<PkFrame>
	<div class="page">
		<header class="bar"><span class="pk-word">cram<span class="bang">!</span></span></header>
		<div class="cols">
			<div class="col">
				<span class="pk-label cap">In the new course flow</span>
				<NewCourseCheck>
					{#snippet who()}
						<div class="choose">
							<span class="pk-h3">Who can see it</span>
							<PkSegment options={WHO} value="private" size="lg" />
							<span class="pk-faint hint">{SAYS.private}</span>
						</div>
					{/snippet}
				</NewCourseCheck>
			</div>

			<div class="col">
				<span class="pk-label cap">In course settings</span>
				<section class="settings pk-pane">
					<div class="title">
						<h2 class="pk-h2">Settings</h2>
						<span class="pk-faint">{COURSE.code} · {COURSE.title}</span>
					</div>
					<fieldset>
						<legend class="pk-label">Sharing</legend>
						<div class="choose">
							<span class="pk-h3">Who can see it</span>
							<PkSegment options={WHO} value={mine} size="lg" />
							<span class="pk-faint hint">{SAYS[mine]}</span>
						</div>
						<div class="line">
							<div class="choose">
								<span class="pk-h3">Send it to someone</span>
								<span class="pk-faint hint">A friend, a link or a .cram file. They start fresh.</span>
							</div>
							<PkButton icon={Share2}>Share…</PkButton>
						</div>
					</fieldset>
					<fieldset class="faded">
						<legend class="pk-label">This device</legend>
						<div class="choose">
							<span class="pk-h3">Palette</span>
							<PkSegment options={[{ value: 'dusk', label: 'Dusk' }, { value: 'ember', label: 'Ember' }, { value: 'tide', label: 'Tide' }]} value="dusk" />
						</div>
					</fieldset>
				</section>
			</div>
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 64px minmax(0, 1fr);
		padding: 0 48px;
	}
	.bar {
		display: flex;
		align-items: center;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 40px;
		padding-block-start: 104px;
		align-items: start;
	}
	.col {
		display: grid;
		gap: 12px;
	}
	.cap {
		padding-inline-start: 4px;
	}
	.choose {
		display: grid;
		justify-items: start;
		gap: 10px;
	}
	.hint {
		font-size: 13.5px;
	}
	.settings {
		display: grid;
		gap: 20px;
		padding: 28px 32px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.title {
		display: grid;
		gap: 2px;
	}
	.title .pk-faint {
		font-size: 14px;
	}
	fieldset {
		margin: 0;
		display: grid;
		gap: 22px;
		padding: 18px 20px 22px;
		border: 1px solid var(--dx-line);
		min-inline-size: 0;
	}
	legend {
		padding: 0 6px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 16px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.line .choose {
		flex: 1;
		gap: 4px;
	}
	.faded {
		opacity: 0.5;
	}
</style>
