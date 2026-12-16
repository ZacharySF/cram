// Plan & progress: the merged Plan + Insights page inside the course, readiness for the exam, the adaptive plan.
import CalendarCheck from '@lucide/svelte/icons/calendar-check';
import ChartLine from '@lucide/svelte/icons/chart-line';
import Target from '@lucide/svelte/icons/target';
import Gauge from '@lucide/svelte/icons/gauge';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import CalendarDays from '@lucide/svelte/icons/calendar-days';
import type { LabSection } from '../../types.ts';
import Layout from './Layout.svelte';
import Ready from './Ready.svelte';
import PlanQ from './PlanQ.svelte';
import Shift from './Shift.svelte';
import Prof from './Prof.svelte';
import Side from './Side.svelte';

const week = (cells: [string, string, ('done' | 'miss' | 'moved' | 'flag')?][]) => cells.map(([d, s, k]) => ({ d, s, k }));
const BEFORE = { label: 'Plan', cells: week([['Mon', 'A', 'done'], ['Tue', 'B', 'miss'], ['Wed', 'C'], ['Thu', 'D'], ['Fri', 'E'], ['Exam', '★', 'flag']]) };

const section: LabSection = {
	id: 'progress',
	title: 'Plan & progress',
	blurb: 'Plan and Insights as one course page: how ready you are, and what to do next.',
	order: 4,
	questions: [
		{
			id: 'layout',
			title: 'Page layout',
			ask: 'How should the merged Plan & progress page be laid out?',
			layout: 'full',
			canvas: { width: 1440, height: 900 },
			options: [
				{ id: 'A', name: 'Readiness on top, plan below', why: 'One big number, then the lanes.', preview: Layout, props: { variant: 'hero' } },
				{ id: 'B', name: 'Side by side', why: 'Plan on the left, readiness on the right.', preview: Layout, props: { variant: 'side' } },
				{ id: 'C', name: 'One story', why: 'Where you stand, what’s next, later; read top to bottom.', recommended: true, preview: Layout, props: { variant: 'story' } },
				{ id: 'D', name: 'Dashboard grid', why: 'Everything at once in tiles.', preview: Layout, props: { variant: 'grid' } },
				{ id: 'E', name: 'Path', why: 'The plan as a road like the map, readiness beside it.', preview: Layout, props: { variant: 'path' } },
				{ id: 'F', name: 'Two tabs', why: 'Plan and Readiness on one page, one tab at a time.', preview: Layout, props: { variant: 'tabs' } }
			]
		},
		{
			id: 'readiness',
			title: 'Readiness for the exam',
			ask: 'How should readiness for the exam look?',
			canvas: { width: 900, height: 600 },
			options: [
				{ id: 'A', name: 'Grade ladder', why: 'A to F with an honest band; “too early to say” when evidence is thin (try the C++ tab).', recommended: true, preview: Ready, props: { variant: 'ladder' } },
				{ id: 'B', name: 'Gauge', why: 'A dial of 30 ticks, one per unit.', preview: Ready, props: { variant: 'gauge' } },
				{ id: 'C', name: 'Heatmap', why: 'Chapters by units: strong, shaky, not started.', preview: Ready, props: { variant: 'heat' } },
				{ id: 'D', name: 'Bars per chapter', why: 'One stacked bar per chapter.', preview: Ready, props: { variant: 'bars' } },
				{ id: 'E', name: 'What would raise your grade', why: 'A ranked to-do instead of a score.', preview: Ready, props: { variant: 'raise' } },
				{ id: 'F', name: 'Projected score', why: 'Today’s range and the plan’s, on the grade line.', preview: Ready, props: { variant: 'range' } },
				{ id: 'G', name: 'Trend to the exam', why: 'The line so far, then a cone to Feb 1.', preview: Ready, props: { variant: 'trend' } }
			]
		},
		{
			id: 'plan-view',
			title: 'The plan',
			ask: 'How should the plan look? (Switch “Missed Tue” / “Ahead by 2” in Look closer.)',
			layout: 'wide',
			canvas: { width: 1280, height: 720 },
			options: [
				{ id: 'A', name: 'Today / Next / Later', why: 'Today in full, the next days short, later weeks as counts.', recommended: true, preview: PlanQ, props: { variant: 'lanes' } },
				{ id: 'B', name: 'Timeline', why: 'Every day to the exam, a now line, click a day.', preview: PlanQ, props: { variant: 'timeline' } },
				{ id: 'C', name: 'Roadmap', why: 'Stops along a road, you on today’s.', preview: PlanQ, props: { variant: 'road' } },
				{ id: 'D', name: 'Calendar heat', why: 'Weeks across, denser days have more steps.', preview: PlanQ, props: { variant: 'cal' } },
				{ id: 'E', name: 'Checklist agenda', why: 'Tick today off; the next days below.', preview: PlanQ, props: { variant: 'agenda' } }
			]
		},
		{
			id: 'adapt',
			title: 'How the plan adapts',
			ask: 'What should the plan do when you miss a day or get ahead?',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Roll forward and rebalance',
					why: 'The plan fixes itself, both ways.',
					recommended: true,
					diagram: Shift,
					props: { rows: [BEFORE, { label: 'After', cells: week([['Mon', 'A', 'done'], ['Tue', '—'], ['Wed', 'B', 'moved'], ['Thu', 'C'], ['Fri', 'D E'], ['Exam', '★', 'flag']]) }] },
					explain: {
						how: ['Each night CRAM looks at what you finished.', 'Leftover steps move to the next days, spread so no day gets heavy.', 'Finish extra and later steps move up, so you end early.', 'The exam date stays the finish line.'],
						good: ['You never fix the plan by hand.', 'A missed day costs a little each day, not one huge day.'],
						bad: ['Days can change from what you saw yesterday.', 'Far behind, every day gets a bit fuller.'],
						cost: 'Nothing to do; it redoes the plan overnight and when you finish something.'
					}
				},
				{
					id: 'B',
					name: 'Keep the plan, show behind / ahead',
					why: 'Days never move unless you ask.',
					diagram: Shift,
					props: { rows: [BEFORE, { label: 'After', cells: week([['Mon', 'A', 'done'], ['Tue', 'B', 'miss'], ['Wed', 'C'], ['Thu', 'D'], ['Fri', 'E'], ['', 'Behind 1', 'flag']]) }] },
					explain: {
						how: ['The plan stays as it was made.', 'A line says “Behind 1” or “Ahead 2”.', 'You press Replan when you want it fixed.'],
						good: ['Nothing changes under you.'],
						bad: ['Missed steps pile up until you replan.', 'After one bad day the plan is no longer true.'],
						cost: 'One Replan press whenever you drift.'
					}
				},
				{
					id: 'C',
					name: 'Pull ahead only when you ask',
					why: 'Missed steps roll on; being ahead stays a cushion.',
					diagram: Shift,
					props: {
						rows: [
							{ label: 'You say no', cells: week([['Mon', 'A', 'done'], ['Tue', 'B C', 'done'], ['Wed', '—'], ['Thu', 'D'], ['Fri', 'E']]) },
							{ label: 'You say yes', cells: week([['Mon', 'A', 'done'], ['Tue', 'B C', 'done'], ['Wed', 'D', 'moved'], ['Thu', 'E', 'moved'], ['Fri', 'Practice', 'flag']]) }
						]
					},
					explain: {
						how: ['Missed steps roll forward on their own.', 'Finish extra and CRAM asks “Move ahead?”.', 'Yes pulls later steps forward; no keeps the extra as a head start.'],
						good: ['A head start can stay a cushion for a bad day.', 'No surprise changes when you are ahead.'],
						bad: ['One more question to answer.'],
						cost: 'A tap after you finish extra.'
					}
				},
				{
					id: 'D',
					name: 'A fixed pace per day',
					why: 'The same amount every day.',
					diagram: Shift,
					props: { rows: [BEFORE, { label: 'After', cells: week([['Mon', 'A', 'done'], ['Tue', '—'], ['Wed', 'B', 'moved'], ['Thu', 'C'], ['Fri', 'D'], ['Sat', 'E', 'miss']]) }] },
					explain: {
						how: ['You pick a pace, say one unit a day.', 'Every day gets that many steps.', 'Miss a day and the finish date moves a day later.'],
						good: ['Every day looks the same.', 'Easy to make a habit.'],
						bad: ['It can finish after the exam.', 'It ignores how much time is left.'],
						cost: 'You watch the finish date yourself.'
					}
				}
			]
		},
		{
			id: 'proficiency',
			title: 'Proficiency detail',
			ask: 'How fine should “how proficient you are at what” go?',
			canvas: { width: 600, height: 460 },
			options: [
				{ id: 'A', name: 'By chapter', why: 'Five rows, nothing more.', preview: Prof, props: { variant: 'chapter' } },
				{ id: 'B', name: 'By unit', why: 'All 30 units, like the map.', preview: Prof, props: { variant: 'unit' } },
				{ id: 'C', name: 'By objective', why: 'A square per objective inside each unit.', preview: Prof, props: { variant: 'objective' } },
				{ id: 'D', name: 'Chapters that open', why: 'Chapters first; click down to units and objectives.', recommended: true, preview: Prof, props: { variant: 'drill' } }
			]
		},
		{
			id: 'name',
			title: 'Name in the sidebar',
			ask: 'What should the page be called under Course?',
			canvas: { width: 680, height: 440 },
			options: [
				{ id: 'A', name: 'Plan & progress', why: 'Says both halves; easy to find the plan.', recommended: true, preview: Side, props: { name: 'Plan & progress', icon: CalendarCheck } },
				{ id: 'B', name: 'Progress', why: 'One word.', preview: Side, props: { name: 'Progress', icon: ChartLine } },
				{ id: 'C', name: 'Prep', why: 'Shortest.', preview: Side, props: { name: 'Prep', icon: Target } },
				{ id: 'D', name: 'Readiness', why: 'Names the grade question.', preview: Side, props: { name: 'Readiness', icon: Gauge } },
				{ id: 'E', name: 'Exam prep', why: 'Names what it’s for.', preview: Side, props: { name: 'Exam prep', icon: GraduationCap } },
				{ id: 'F', name: 'Plan', why: 'Keep the old name; readiness lives inside.', preview: Side, props: { name: 'Plan', icon: CalendarDays } }
			]
		}
	]
};

export default section;
