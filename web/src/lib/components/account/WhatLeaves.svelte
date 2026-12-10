<script lang="ts">
	/**
	 * Everything that leaves this computer with an account, in plain words, folded under one line. `open` starts it
	 * unfolded. Kept true to the server: a sign-in sends Google's name, email and photo; courses only when shared or
	 * sent; listings only for Friends and Everyone; the local profile only after the first sign-in's question.
	 */
	let { open = false }: { open?: boolean } = $props();
</script>

<details class="leaves" {open}>
	<summary class="dx-dith">What leaves this computer</summary>
	<ul>
		<li><b>Signing in</b> sends your Google name, email address and photo to CRAM’s share service. Nothing else about you.</li>
		<li><b>Your profile here</b> (name, school, major, photo) goes online only if you say yes after signing in.</li>
		<li><b>A course</b> goes online only when you share it or send it to a friend, with just the parts you tick. Its files and links stay here unless you tick them.</li>
		<li><b>Friends or Everyone</b> on a shared course shows its name and number of units on your profile.</li>
		<li><b>Adding a friend</b> sends only the email or invite code you type.</li>
		<li><b>Your progress</b>, reviews and quiz answers never leave this computer.</li>
	</ul>
	<p>Go offline any time: CRAM signs out, keeps everything here, and sends nothing more.</p>
</details>

<style>
	.leaves {
		inline-size: 100%;
		text-align: start;
	}
	summary {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 4px 6px;
		margin-inline: -6px;
		border-radius: var(--dx-r);
		font: 400 11.5px / 1.4 var(--dx-mono);
		color: var(--dx-ink-3);
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		content: '';
		inline-size: 5px;
		block-size: 5px;
		border-inline-end: 1px solid currentColor;
		border-block-end: 1px solid currentColor;
		rotate: -45deg;
		transition: rotate 140ms var(--dx-ease);
	}
	.leaves[open] summary::after {
		rotate: 45deg;
	}
	summary:hover {
		color: var(--dx-ink);
	}
	ul {
		display: grid;
		gap: 8px;
		margin: 10px 0 0;
		padding: 0;
		list-style: none;
	}
	li,
	p {
		position: relative;
		padding-inline-start: 16px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	li::before {
		content: '';
		position: absolute;
		inset-inline-start: 2px;
		inset-block-start: 0.62em;
		inline-size: 5px;
		block-size: 5px;
		border-radius: 1px;
		background: var(--dx-line-3);
	}
	b {
		font-weight: 600;
		color: var(--dx-ink);
	}
	p {
		margin: 10px 0 0;
		color: var(--dx-ink-3);
	}
</style>
