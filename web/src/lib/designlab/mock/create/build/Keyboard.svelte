<script lang="ts">
	/** A static iOS-style dark keyboard for phone mocks, pinned to the bottom of its positioned parent. */
	const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
</script>

<div class="kb" aria-hidden="true">
	<div class="r">{#each ROWS[0] as c (c)}<i>{c}</i>{/each}</div>
	<div class="r inset">{#each ROWS[1] as c (c)}<i>{c}</i>{/each}</div>
	<div class="r"><i class="mod">⇧</i>{#each ROWS[2] as c (c)}<i>{c}</i>{/each}<i class="mod">⌫</i></div>
	<div class="r"><i class="mod wide">123</i><i class="space">space</i><i class="mod wide">return</i></div>
</div>

<style>
	.kb {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: 3;
		display: grid;
		gap: 12px;
		padding: 8px 4px 52px;
		background: oklch(0.24 0.004 260 / 0.96);
		backdrop-filter: blur(20px);
	}
	.r {
		display: flex;
		gap: 6px;
		justify-content: center;
	}
	.inset {
		padding-inline: 18px;
	}
	i {
		display: grid;
		place-items: center;
		flex: 1;
		block-size: 42px;
		border-radius: 5px;
		background: oklch(0.42 0.004 260);
		box-shadow: 0 1px 0 oklch(0 0 0 / 0.5);
		color: #fff;
		font: 400 22px / 1 system-ui, sans-serif;
		font-style: normal;
	}
	.mod {
		flex: 1.4;
		background: oklch(0.32 0.004 260);
		font-size: 17px;
	}
	.wide {
		flex: 2.3;
		font-size: 15px;
	}
	.space {
		flex: 6;
		font-size: 15px;
	}
</style>
