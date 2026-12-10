<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';

	/**
	 * Asked once, on the first sign-in with a profile made on this computer: put its name, school, major and photo on
	 * the online profile, or keep them here. Nothing leaves this computer until the learner answers.
	 */
	let busy = $state<'' | 'yes' | 'no'>('');
	let error = $state('');

	async function answer(upload: boolean) {
		busy = upload ? 'yes' : 'no';
		error = '';
		try {
			await account.answerProfileOffer(upload);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		busy = '';
	}
</script>

{#if account.current?.profileOffer && account.local}
	<section class="offer dx-pane" aria-labelledby="offer-title">
		<div class="text">
			<h2 class="dx-label" id="offer-title">Your profile from this computer</h2>
			<p class="dx-soft">
				Put {account.local.name || 'your name'}{account.local.school ? `, ${account.local.school}` : ''}{account.local.picture ? ' and your photo' : ''} on your online profile, so friends see it? You can change it later.
			</p>
			{#if error}<p class="dx-error" role="alert"><span>{error}</span></p>{/if}
		</div>
		<div class="acts">
			<Button variant="primary" busy={busy === 'yes'} disabled={!!busy} onclick={() => answer(true)}>Put it online</Button>
			<Button variant="quiet" busy={busy === 'no'} disabled={!!busy} onclick={() => answer(false)}>Keep it here</Button>
		</div>
	</section>
{/if}

<style>
	.offer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 20px;
		padding: 14px 16px;
	}
	.text {
		flex: 1 1 280px;
		display: grid;
		gap: 6px;
	}
	h2,
	p {
		margin: 0;
	}
	p {
		font-size: 14px;
		line-height: 1.45;
	}
	.acts {
		display: flex;
		gap: 8px;
	}
</style>
