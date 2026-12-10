<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { initials } from '#lib/account.svelte.ts';

	/**
	 * A person's face: their photo (Google's, or yours uploaded on this computer), or their initials on a tone picked
	 * from the name (the same person always gets the same tone), with that tone's dither rising from the foot. Square,
	 * corners just softened, like every control in CRAM.
	 */
	let { person, size = 32 }: { person: { name: string; picture?: string | null }; size?: number } = $props();

	let broken = $state(false);
	const photo = $derived(person.picture && !broken ? person.picture : '');
	const hue = $derived([...person.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7));
	const tone = $derived(`oklch(0.74 0.11 ${hue})`);
	$effect(() => {
		void person.picture;
		broken = false;
	});
</script>

<span
	class="face"
	style:--tone={tone}
	style:inline-size={`${size}px`}
	style:block-size={`${size}px`}
	style:font-size={`${Math.max(10, Math.round(size * 0.36))}px`}
	role="img"
	aria-label={person.name}
>
	{#if photo}
		<img src={photo} alt="" referrerpolicy="no-referrer" onerror={() => (broken = true)} />
	{:else}
		{#if size >= 28}<DitherFill ramp="up" from={-0.25} to={0.55} cell={size >= 64 ? 3 : 2} colors={[tone]} />{/if}
		<span class="ini" aria-hidden="true">{initials(person.name)}</span>
	{/if}
</span>

<style>
	.face {
		position: relative;
		isolation: isolate;
		display: inline-grid;
		place-items: center;
		flex: none;
		overflow: hidden;
		border-radius: var(--dx-r);
		border: 1px solid color-mix(in oklch, var(--tone) 35%, transparent);
		/* srgb keeps warm tones from swinging through purple on the blue ground */
		background: color-mix(in srgb, var(--tone) 16%, var(--dx-pane-solid));
		color: var(--dx-ink);
		line-height: 1;
	}
	.ini {
		position: relative;
		font-family: var(--dx-mono);
		font-weight: 500;
		letter-spacing: 0.02em;
	}
	img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
</style>
