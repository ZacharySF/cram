<script lang="ts" module>
	import MapPin from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import Search from '@lucide/svelte/icons/search';
	import Share2 from '@lucide/svelte/icons/share-2';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Flag from '@lucide/svelte/icons/flag';
	import Mic from '@lucide/svelte/icons/mic';

	export const ICONS = ['map', 'plan', 'review', 'quiz', 'insights', 'sources', 'settings', 'search', 'share', 'chat', 'flag', 'mic'] as const;
	export type IconName = (typeof ICONS)[number];

	const LUCIDE = { map: MapPin, plan: CalendarDays, review: Layers, quiz: ListChecks, insights: ChartLine, sources: FileStack, settings: Settings, search: Search, share: Share2, chat: MessagesSquare, flag: Flag, mic: Mic };

	/** 16×16 pixel drawings, `#` = on. */
	const PIXELS: Record<IconName, string[]> = {
		map: ['', '.....######', '....##....##', '...##......##', '...#...##...#', '...#..#..#..#', '...#...##...#', '...##......##', '....##....##', '.....##..##', '......####', '.......##', '', '..############'],
		plan: ['', '....#......#', '..############', '..#..........#', '..############', '..#..........#', '..#.##.##.##.#', '..#..........#', '..#.##.##.##.#', '..#..........#', '..#.##.##....#', '..#..........#', '..############'],
		review: ['', '.....#########', '.....#.......#', '...#########.#', '...#.......#.#', '.#########.#.#', '.#.......#.#.#', '.#.......#.###', '.#.......#.#', '.#.......###', '.#.......#', '.#.......#', '.#########'],
		quiz: ['', '', '......#', '.....##', '.#..##..#######', '.####', '..##', '', '', '......#', '.....##', '.#..##..#######', '.####', '..##'],
		insights: ['', '.#', '.#...........##', '.#..........#', '.#.........#', '.#...##...#', '.#..#..#.#', '.#.#....#', '.##', '.#', '.#', '.#', '.##############'],
		sources: ['', '...#######', '...#.....##', '...#.....#.#', '...#.....####', '...#........#', '...#.######.#', '...#........#', '...#.######.#', '...#........#', '...#.####...#', '...#........#', '...##########'],
		settings: ['', '.......##', '...#..####..#', '..############', '...###....###', '..##........##', '.###...##...###', '.###..#..#..###', '.###..#..#..###', '.###...##...###', '..##........##', '...###....###', '..############', '...#..####..#', '.......##'],
		search: ['', '....#####', '...#.....#', '..#.......#', '..#.......#', '..#.......#', '..#.......#', '...#.....#', '....#####.##', '...........##', '............##', '.............##'],
		share: ['', '...........##', '..........####', '..........####', '.......###.##', '.##..###', '####', '####', '.##..###', '.......###.##', '..........####', '..........####', '...........##'],
		chat: ['', '..############', '.#............#', '.#............#', '.#..##.##.##..#', '.#............#', '.#............#', '..#####..######', '.......#.#', '.......##', '.......#'],
		flag: ['', '..#', '..##########', '..#.........#', '..#..........#', '..#.........#', '..#........#', '..##########', '..#', '..#', '..#', '..#', '..#', '.###'],
		mic: ['', '......####', '.....#....#', '.....#....#', '.....#....#', '.....#....#', '...#.#....#.#', '...#..####..#', '....#......#', '.....######', '........#', '........#', '......#####']
	};
	const RECTS = Object.fromEntries(
		Object.entries(PIXELS).map(([n, rows]) => [n, rows.flatMap((r, y) => [...r].flatMap((ch, x) => (ch === '#' ? [{ x, y }] : [])))])
	) as Record<IconName, { x: number; y: number }[]>;
</script>

<script lang="ts">
	/**
	 * One icon in a q45 style. `line` = today's lucide (square caps, 1.6); `soft` = round caps, 1.75, filled when
	 * `active`; `pixel` = drawn on a 16 grid as rects.
	 */
	let { name, look = 'line', active = false, size = 18 }: { name: IconName; look?: 'line' | 'soft' | 'pixel'; active?: boolean; size?: number } = $props();
	const L = $derived(LUCIDE[name]);
</script>

{#if look === 'pixel'}
	<svg class="ic" width={size} height={size} viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
		{#each RECTS[name] as p (p.x + ',' + p.y)}<rect x={p.x} y={p.y + 1} width="1" height="1" fill="currentColor" />{/each}
	</svg>
{:else}
	<span class="ic {look}" class:active style="--z: {size}px"><L size={size} strokeWidth={look === 'soft' ? 1.75 : 1.6} /></span>
{/if}

<style>
	.ic {
		display: inline-grid;
		place-items: center;
		flex: none;
	}
	.line :global(svg) {
		stroke-linecap: square;
		stroke-linejoin: miter;
	}
	.soft :global(svg) {
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.soft.active :global(svg) {
		fill: currentColor;
		fill-opacity: 0.28;
	}
</style>
