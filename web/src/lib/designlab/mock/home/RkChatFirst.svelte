<script lang="ts">
	import RkTiles from './RkTiles.svelte';

	/**
	 * Home as Rika's chat start (home/ChatStart): the question as a large centred title, one big 720px field with the
	 * ring mark, three prompt chips, and the course tiles as a row of smaller StandBy tiles below.
	 */
	const PROMPTS = ['Review everything due', 'Quiz me on chain rule', 'Plan my week before Exam 2'];
</script>

<div class="start">
	<h1 class="rk-h1 ask">What are we studying today?</h1>
	<div class="rk-field big">
		<span class="rk-mark"></span>
		<span class="grow">Ask the tutor, or pick a course…</span>
		<span class="model">Auto</span>
	</div>
	<div class="prompts">
		{#each PROMPTS as p (p)}<span class="rk-prompt">{p}</span>{/each}
	</div>
	<div class="tiles"><RkTiles size="sm" columns="repeat(3, minmax(0, 1fr))" /></div>
</div>

<style>
	.start {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		block-size: 100%;
		padding: 0 48px 40px;
	}
	.ask {
		font-size: 40px;
		text-align: center;
	}
	.big {
		inline-size: 720px;
		block-size: 56px;
		margin-block-start: 32px;
		padding-inline-start: 18px;
		border-radius: 18px;
		font-size: 16px;
	}
	.big .rk-mark {
		inline-size: 18px;
		block-size: 18px;
	}
	.prompts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin-block-start: 16px;
	}
	.tiles {
		inline-size: 960px;
		margin-block-start: 64px;
	}
</style>
