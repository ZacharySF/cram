// Chat: everything in a chat but the chat box itself (its own section): the layout in full screen, both sides'
// messages, the agent's activity, tables, maths and code, question and lesson cards, actions the agent offers, the
// bar on top, how working looks and a new chat's first screen.
import type { LabOption, LabSection } from '../../types.ts';
import Actions from './Actions.svelte';
import Cards from './Cards.svelte';
import Convo from './Convo.svelte';
import Empty from './Empty.svelte';
import Header from './Header.svelte';
import Layout from './Layout.svelte';
import Working from './Working.svelte';

/** the side dock at its usual width, drawn at about its real size in a card */
const DOCK = { width: 480, height: 320 };
/** the dock at full screen */
const SCREEN = { width: 1400, height: 900 };

type Props = Record<string, unknown>;
/** options of a question drawn by one mock; option A lifts the look switcher beside the question's title */
const opts = (preview: LabOption['preview'], base: Props, list: [string, string, string, Props, boolean?][]): LabOption[] =>
	list.map(([id, name, why, props, recommended]) => ({ id, name, why, preview, props: { ...base, ...props, lift: id === 'A' }, ...(recommended ? { recommended } : {}) }));

const section: LabSection = {
	id: 'chat',
	title: 'Chat',
	blurb: 'Everything in a chat but the box you type in.',
	order: 6,
	questions: [
		{
			id: 'layout',
			title: 'Full-screen layout',
			ask: 'How should a chat use the whole screen?',
			layout: 'full',
			canvas: SCREEN,
			options: opts(Layout, {}, [
				['A', 'Centred column (now)', 'One reading column in the middle, empty sides.', { v: 'centre' }],
				['B', 'Wide column', 'Text and tables use most of the width.', { v: 'wide' }],
				['C', 'Notes beside', 'What the chat made (quiz, plan, rules) in a column on the right.', { v: 'notes' }, true],
				['D', 'Left column, outline', 'The column on the left; the chat’s topics on the right to jump to.', { v: 'outline' }],
				['E', 'Framed sheet', 'The chat on one sheet, the sky around it.', { v: 'sheet' }],
				['F', 'Log', 'Mono, full width, a time and a name on every line.', { v: 'log' }],
				['G', 'Book page', 'A page with a running head and a page number.', { v: 'book' }],
				['H', 'Chat beside the page', 'The chat on the left, the quiz or plan it’s about open on the right.', { v: 'split' }]
			])
		},
		{
			id: 'agent',
			title: 'The guide’s and tutor’s replies',
			ask: 'How should their replies look?',
			canvas: DOCK,
			options: opts(Convo, { scene: 'turns' }, [
				['A', 'Frameless (now)', 'Plain text, nothing around it.', { agent: 'plain' }],
				['B', 'Name line', 'Who and when above each reply, in small mono.', { agent: 'name' }, true],
				['C', 'Rule in the role’s colour', 'A thin line down the left; tutor and guide differ.', { agent: 'rule' }],
				['D', 'Role tile', 'A pixel letter in the gutter.', { agent: 'glyph' }],
				['E', 'Card per reply', 'Each reply in its own pane.', { agent: 'card' }],
				['F', 'Tinted wash', 'A faint wash of the role’s colour, dithered edge.', { agent: 'wash' }],
				['G', 'Pixel titles', 'Each reply opens with a short pixel-font title.', { agent: 'pixel' }],
				['H', 'Compact', 'Smaller text, turns close together.', { agent: 'tight' }],
				['I', 'Roomy', 'Bigger text, lots of space between turns.', { agent: 'roomy' }]
			])
		},
		{
			id: 'you',
			title: 'Your messages',
			ask: 'How should what you write look?',
			canvas: DOCK,
			options: opts(Convo, { scene: 'turns' }, [
				['A', 'Bordered bubble (now)', 'Small rounded bubble on the right.', { you: 'bubble' }],
				['B', 'Filled', 'Solid in your chat colour.', { you: 'fill' }],
				['C', 'Dithered', 'Square, a dither of your colour through it.', { you: 'dither' }, true],
				['D', 'Rule on the right', 'No box; a line in your colour beside it.', { you: 'rule' }],
				['E', '“You” label', 'Plain text on the left like the replies, labelled.', { you: 'label' }],
				['F', 'Quote', 'Full width, a bar on the left, dimmer text.', { you: 'quote' }],
				['G', 'Prompt line', 'Mono, after a › in your colour.', { you: 'prompt' }],
				['H', 'Square tag', 'Square box, your colour along the top.', { you: 'tag' }],
				['I', 'Band', 'A tinted stripe across the whole chat.', { you: 'band' }]
			])
		},
		{
			id: 'activity',
			title: 'What the agent did',
			ask: 'How should lines like “Read Stewart.pdf:1-400” show?',
			canvas: DOCK,
			options: opts(Convo, { scene: 'activity' }, [
				['A', 'Every line (now)', 'Each step on its own line with its time.', { activity: 'full' }],
				['B', 'Folded', 'One line per reply; click to open.', { activity: 'fold' }, true],
				['C', 'Timeline', 'Steps on a line down the left.', { activity: 'gutter' }],
				['D', 'Only while working', 'The current step, gone once it answers.', { activity: 'live' }],
				['E', 'Ticker', 'One line that changes as it works, then “Worked 9s”.', { activity: 'ticker' }],
				['F', 'Chips', 'What it read, as small tags.', { activity: 'chips' }],
				['G', 'Footnote', 'One line under the reply: what it used.', { activity: 'note' }],
				['H', 'Hidden', 'Never shown.', { activity: 'hidden' }]
			])
		},
		{
			id: 'tables',
			title: 'Tables',
			ask: 'How should tables in a reply look?',
			canvas: DOCK,
			options: opts(Convo, { scene: 'table' }, [
				['A', 'Hairline grid (now)', 'A line around every cell.', { table: 'hair' }],
				['B', 'Zebra', 'Every other row faintly lit.', { table: 'zebra' }],
				['C', 'Borderless', 'Only a line under the header.', { table: 'bare' }],
				['D', 'A card per row', 'Rows stacked as small cards; fits a narrow dock.', { table: 'cards' }],
				['E', 'Compact', 'Smaller and tighter.', { table: 'compact' }],
				['F', 'Pixel header', 'Header in the pixel font on a dithered strip.', { table: 'band' }],
				['G', 'Row labels', 'First column in mono and accent, lines between rows.', { table: 'labels' }, true],
				['H', 'Sunk panel', 'The table in its own dark panel.', { table: 'sunk' }]
			])
		},
		{
			id: 'blocks',
			title: 'Maths and code',
			ask: 'How should equations and code blocks look?',
			canvas: DOCK,
			options: opts(Convo, { scene: 'blocks' }, [
				['A', 'As now', 'Maths centred and bare, code in a dark box.', { blocks: 'today' }],
				['B', 'Labelled panels', 'Both in panels: a name on the maths, language and Copy on code.', { blocks: 'labelled' }, true],
				['C', 'Rules', 'A line on the left: accent for maths, chat colour for code.', { blocks: 'rules' }],
				['D', 'Dither plate', 'Maths on a faint dither; code with line numbers.', { blocks: 'plate' }],
				['E', 'Numbered', 'Maths on the left with (1); code with a thin gutter.', { blocks: 'numbered' }],
				['F', 'Full-width bands', 'Both run edge to edge of the chat.', { blocks: 'bleed' }],
				['G', 'Editor', 'Code as a black file with its name; maths framed in accent.', { blocks: 'terminal' }],
				['H', 'With tools', 'As now, with Copy and Ask about this under each.', { blocks: 'tools' }]
			])
		},
		{
			id: 'cards',
			title: 'Lesson and question cards',
			ask: 'How should lesson steps and questions sit in the chat? (Answer one in Look closer.)',
			layout: 'wide',
			canvas: { width: 1000, height: 540 },
			options: opts(Cards, {}, [
				['A', 'Framed (now)', 'A pane each; Just tell me under the card.', { v: 'framed' }],
				['B', 'Inline', 'No frame, hairlines above and below.', { v: 'inline' }],
				['C', 'Compact', 'Choices two by two, how sure as ten squares.', { v: 'compact' }],
				['D', 'Roomy', 'Bigger rows, more space.', { v: 'roomy' }],
				['E', 'Action strip', 'Every button in one dark strip at the foot.', { v: 'strip' }, true],
				['F', 'Accent edge', 'A bar of accent down the left, kind in pixel type.', { v: 'edge' }],
				['G', 'Steps on top', '“1 Pick › 2 How sure › 3 Check” lights up as you go.', { v: 'steps' }],
				['H', 'Pinned above the box', 'An open question waits just above the chat box.', { v: 'pinned' }]
			])
		},
		{
			id: 'actions',
			title: 'Offering a quiz, a plan or a page',
			ask: 'When the guide offers something, how should you open it?',
			multi: true,
			canvas: DOCK,
			options: opts(Actions, {}, [
				['A', 'Words only (now)', 'It tells you which line to click.', { v: 'text' }],
				['B', 'Card', 'Name, size, status and Start, in the reply.', { v: 'card' }, true],
				['C', 'Buttons', 'A row of buttons under the reply.', { v: 'buttons' }],
				['D', 'Next-step chips', 'Suggestions just above the chat box.', { v: 'chips' }],
				['E', 'Bar above the box', 'Stays put until you start it.', { v: 'sticky' }],
				['F', 'Button in the text', 'The quiz’s name itself is the button.', { v: 'link' }],
				['G', 'Made in this chat', 'One menu up top with everything the chat made.', { v: 'tray' }],
				['H', 'Big tile', 'A wide dithered tile you can’t miss.', { v: 'tile' }],
				['I', 'Card that fills up', 'Shows it being written, then turns into Start.', { v: 'status' }]
			])
		},
		{
			id: 'header',
			title: 'The bar on top',
			ask: 'What should sit above a chat? (Top: full screen. Bottom: beside a course page.)',
			layout: 'wide',
			canvas: { width: 1400, height: 640 },
			options: opts(Header, {}, [
				['A', 'Tabs (now)', 'Open chats as tabs, All chats on the right.', { v: 'tabs' }],
				['B', 'One title', 'The chat’s name opens a switcher; role beside it.', { v: 'title' }],
				['C', 'Breadcrumb', 'Course › unit › chat; the last part switches chats.', { v: 'crumbs' }, true],
				['D', 'Tabs with roles', 'A tile on each tab: guide, tutor or builder.', { v: 'roles' }],
				['E', 'Chat list on the left', 'Full screen lists every chat by role; the dock keeps a title.', { v: 'rail' }],
				['F', 'No bar', 'A few small icons float in the corner.', { v: 'float' }],
				['G', 'Two rows', 'Breadcrumb above, tabs below.', { v: 'rows' }],
				['H', 'Tabs at the bottom', 'Under the chat box, nearest your hands.', { v: 'bottom' }]
			])
		},
		{
			id: 'working',
			title: 'While it works',
			ask: 'How should “working on it” look?',
			canvas: DOCK,
			options: opts(Working, {}, [
				['A', 'Orbit and “Thinking” (now)', 'Two turning stars and a word.', { v: 'orbit' }],
				['B', 'Pixel dots', 'Three squares blinking in turn.', { v: 'dots' }],
				['C', 'Dither shimmer', 'Grey lines where the text will go, a glint across them.', { v: 'shimmer' }],
				['D', 'Moving line', 'A thin light running along a line.', { v: 'line' }],
				['E', 'What it’s doing', 'One line saying the step it’s on right now.', { v: 'ticker' }, true],
				['F', 'Cursor', 'Just a blinking block where text will start.', { v: 'cursor' }],
				['G', 'Timer and Stop', 'How long so far, and a Stop button.', { v: 'clock' }],
				['H', 'Filling tile', 'The guide’s tile fills with dither.', { v: 'tile' }],
				['I', 'Text as it comes', 'Nothing before the first words, then a caret.', { v: 'caret' }]
			])
		},
		{
			id: 'empty',
			title: 'A new chat',
			ask: 'What should a new chat show before you type?',
			canvas: DOCK,
			options: opts(Empty, {}, [
				['A', 'Nothing (now)', 'Role, unit and the box.', { v: 'now' }],
				['B', 'Suggestions', 'Three things to ask, one click fills the box.', { v: 'chips' }],
				['C', 'Big question', 'A pixel-font question, the box under it.', { v: 'hello' }],
				['D', 'Where you left off', 'Your unit, how far, what’s next.', { v: 'resume' }, true],
				['E', 'Starter tiles', 'Four ways to start.', { v: 'starters' }],
				['F', 'Just the sky', 'The role’s name, faint.', { v: 'sky' }],
				['G', 'Pick the role', 'Tutor, guide or builder first.', { v: 'roles' }],
				['H', 'Recent chats', 'Pick one up instead of starting fresh.', { v: 'recent' }]
			])
		}
	]
};

export default section;
