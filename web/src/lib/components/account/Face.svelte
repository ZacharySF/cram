<script lang="ts">
	import { initials } from '#lib/account.svelte.ts';

	/**
	 * A person's face: their photo (Google's, or yours uploaded on this computer), or their initials on a tone picked
	 * from the name (the same person always gets the same tone). `ring` draws the hover ring of a tappable face.
	 */
	let { person, size = 32, ring = false }: { person: { name: string; picture?: string | null }; size?: number; ring?: boolean } = $props();

	let broken = $state(false);
	const photo = $derived(person.picture && !broken ? person.picture : '');
	const hue = $derived([...person.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7));
	$effect(() => {
		void person.picture;
		broken = false;
	});
</script>

<span
	class="face"
	class:ring
	style:--tone={`oklch(0.76 0.12 ${hue})`}
	style:inline-size={`${size}px`}
	style:block-size={`${size}px`}
	style:font-size={`${Math.round(size * 0.38)}px`}
	role="img"
	aria-label={person.name}
>
	{#if photo}
		<img src={photo} alt="" referrerpolicy="no-referrer" onerror={() => (broken = true)} />
	{:else}
		<span aria-hidden="true">{initials(person.name)}</span>
	{/if}
</span>

<style>
	.face {
		display: inline-grid;
		place-items: center;
		flex: none;
		overflow: hidden;
		border-radius: 999px;
		/* srgb keeps warm tones from swinging through purple on the blue ground */
		background: color-mix(in srgb, var(--tone) 34%, var(--dx-pane-solid));
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-weight: 600;
		line-height: 1;
		letter-spacing: 0.01em;
	}
	img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
	.ring {
		box-shadow:
			0 0 0 2px var(--dx-ground),
			0 0 0 4px var(--tone);
	}
</style>
