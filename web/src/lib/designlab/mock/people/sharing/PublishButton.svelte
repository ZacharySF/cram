<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import UserRound from '@lucide/svelte/icons/user-round';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE, EDGES, UNITS } from '../../data.ts';
	import PkCourseShell from './PkCourseShell.svelte';
	import PkUnitMap from './PkUnitMap.svelte';

	/**
	 * q19 C: every course starts private. The course home's top area says so with a “Private” lock chip, and a
	 * “Publish to profile” button puts it on your profile when you want it seen; the map follows below.
	 */
</script>

<PkCourseShell>
	<div class="home">
		<header class="head pk-pane">
			<div class="name">
				<div class="line">
					<h1 class="pk-title">{COURSE.code}</h1>
					<span class="private"><Lock />Private</span>
				</div>
				<p class="pk-soft">{COURSE.title} · {COURSE.mastered} of {COURSE.units} units mastered</p>
			</div>
			<div class="publish">
				<PkButton icon={UserRound} state="hover">Publish to profile</PkButton>
				<span class="pk-faint">Only you can see this course.</span>
			</div>
		</header>
		<section class="screen pk-pane"><PkUnitMap units={UNITS} edges={EDGES} /></section>
	</div>
</PkCourseShell>

<style>
	.home {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 6px;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		padding: 24px 28px;
	}
	.name {
		display: grid;
		gap: 4px;
	}
	.name p {
		margin: 0;
		font-size: 15px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.private {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 28px;
		padding: 0 12px;
		border: 1px dotted var(--dx-line-3);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 600 13px / 1 var(--pk-ui);
	}
	.private :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.publish {
		display: grid;
		justify-items: end;
		gap: 6px;
	}
	.publish .pk-faint {
		font-size: 13px;
	}
	.screen {
		position: relative;
		min-block-size: 0;
	}
</style>
