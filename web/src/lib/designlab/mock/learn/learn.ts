/* The learning type lab's content (q46–q48): the six dials a learning type is made of, the named types, the
   taste-test lesson every option teaches, and one learner's result, so every letter shows the same person at the
   same moment. Math is KaTeX ($…$) for Markdown.

   Not "visual / auditory / kinesthetic" matching: teaching to a self-reported sense has no evidence behind it
   (Pashler et al. 2008). Each dial instead picks between methods that do work, and the right pick depends on the
   learner: worked examples first or questions first (the expertise reversal effect), which of picture and words
   leads (dual coding: everyone gets both), why-first or mechanics-first, chunk size, how strict the tutor is (Jane
   Street's socratic-tutor skill: levels earned, no flattery), and how you prove it (explain it back, or drill). */

/** One dial: a low pole (0) and a high pole (100), each with what the tutor then does. */
export type Dial = {
	id: DialId;
	name: string;
	low: { label: string; does: string };
	high: { label: string; does: string };
	/** why the dial exists, in a line */
	evidence: string;
};
export type DialId = 'start' | 'see' | 'hook' | 'pace' | 'push' | 'prove';

export const DIALS: Dial[] = [
	{
		id: 'start',
		name: 'How a new idea starts',
		low: { label: 'Show me one solved', does: 'a worked example first, then steps fade as you take over' },
		high: { label: 'Let me try first', does: 'a question first; you reason it out before anything is explained' },
		evidence: 'Worked examples help most when an idea is new; questions first help once you have a foothold.'
	},
	{
		id: 'see',
		name: 'What leads',
		low: { label: 'Words and symbols', does: 'the formula and a precise sentence lead, the picture backs them up' },
		high: { label: 'The picture', does: 'a diagram leads every idea, the formula is read off it' },
		evidence: 'Everyone gets both (dual coding); this picks which one comes first.'
	},
	{
		id: 'hook',
		name: 'Why or how first',
		low: { label: 'Straight to how', does: 'the mechanics right away, the meaning once it works' },
		high: { label: 'Why it matters', does: 'a story or analogy first, so the mechanics have somewhere to land' },
		evidence: 'Concrete examples and analogies help ideas stick when they connect to something you know.'
	},
	{
		id: 'pace',
		name: 'Chunk size',
		low: { label: 'Bite-sized', does: 'one small step per message, a check after each' },
		high: { label: 'Deep dive', does: 'the whole idea in one go, then a harder check at the end' },
		evidence: 'Small steps keep working memory free; longer runs suit ideas you already half know.'
	},
	{
		id: 'push',
		name: 'How hard it pushes',
		low: { label: 'Build momentum', does: 'warm, quick wins first, hints offered early' },
		high: { label: 'Earn every level', does: 'strict: no answer until you have tried twice, levels only on proof' },
		evidence: 'Effortful retrieval sticks better, but only while it stays possible; this sets where the line is.'
	},
	{
		id: 'prove',
		name: 'How you prove it',
		low: { label: 'Drill it', does: 'quick recall sprints and spaced cards' },
		high: { label: 'Explain it back', does: 'you teach it back in your own words; the tutor finds the gaps' },
		evidence: 'Retrieval practice and self-explanation both beat rereading; people lean to one.'
	}
];

/** A named learning type: where it sits on each dial, and what the tutor promises it. */
export type LearningType = {
	id: string;
	name: string;
	motto: string;
	dials: Record<DialId, number>;
	/** three things the tutor will do, in its voice */
	promises: string[];
	/** a teaching tradition it comes from */
	lineage: string;
};

export const TYPES: LearningType[] = [
	{
		id: 'sparring',
		name: 'The Sparring Partner',
		motto: 'Ask me. Don’t tell me.',
		dials: { start: 90, see: 35, hook: 30, pace: 35, push: 90, prove: 85 },
		promises: [
			'One question at a time, and I wait for your answer.',
			'Wrong? I ask a narrower question instead of giving it away.',
			'A level goes up only after you show it twice.'
		],
		lineage: 'Socratic questioning, after Jane Street’s socratic-tutor'
	},
	{
		id: 'apprentice',
		name: 'The Apprentice',
		motto: 'Show me one, then let me do one.',
		dials: { start: 10, see: 45, hook: 40, pace: 20, push: 35, prove: 30 },
		promises: [
			'Every new idea starts with one fully worked example.',
			'Each next example leaves one more step for you.',
			'Short checks after every step, so nothing slips.'
		],
		lineage: 'Worked examples with fading'
	},
	{
		id: 'cartographer',
		name: 'The Cartographer',
		motto: 'Show me the whole map first.',
		dials: { start: 40, see: 90, hook: 75, pace: 75, push: 50, prove: 60 },
		promises: [
			'Every idea comes with a picture you can point at.',
			'We start from where it sits in the big picture.',
			'Formulas get read off the diagram, not memorised.'
		],
		lineage: 'Dual coding and concept maps'
	},
	{
		id: 'storyteller',
		name: 'The Storyteller',
		motto: 'Tell me why it matters.',
		dials: { start: 45, see: 40, hook: 95, pace: 60, push: 40, prove: 80 },
		promises: [
			'A real situation or analogy before any symbols.',
			'I connect each idea to one you already know.',
			'You retell it in your own words to lock it in.'
		],
		lineage: 'Concrete examples and elaboration'
	},
	{
		id: 'tinkerer',
		name: 'The Tinkerer',
		motto: 'Let me break it first.',
		dials: { start: 95, see: 60, hook: 20, pace: 30, push: 70, prove: 40 },
		promises: [
			'You get a problem before the lesson; the near-miss teaches.',
			'Small, hands-on steps you can test right away.',
			'Then the clean explanation, tied to what you tried.'
		],
		lineage: 'Productive failure'
	},
	{
		id: 'sprinter',
		name: 'The Sprinter',
		motto: 'Just the moves. Then drill me.',
		dials: { start: 30, see: 20, hook: 10, pace: 15, push: 75, prove: 10 },
		promises: [
			'Straight to the method, no detours.',
			'Fast recall rounds until it is automatic.',
			'Spaced cards bring it back right before you forget.'
		],
		lineage: 'Retrieval practice and spacing'
	}
];

export const type = (id: string) => TYPES.find((t) => t.id === id)!;

/** The tiny idea every taste test teaches: the chain rule, told four ways. */
export const TASTE_TOPIC = 'The chain rule';

export type Telling = { id: 'question' | 'example' | 'picture' | 'story'; label: string; dial: string; text: string };

export const TELLINGS: Telling[] = [
	{
		id: 'question',
		label: 'A question first',
		dial: 'Let me try first',
		text: 'If $y$ changes 3 times as fast as $u$, and $u$ changes 2 times as fast as $x$, how fast does $y$ change as $x$ changes?'
	},
	{
		id: 'example',
		label: 'One worked example',
		dial: 'Show me one solved',
		text: '$\\dfrac{d}{dx}\\sin(x^2)$: outside $\\sin$, inside $x^2$. Derivative of the outside at the inside, $\\cos(x^2)$, times the inside’s derivative, $2x$: $\\;2x\\cos(x^2)$.'
	},
	{
		id: 'picture',
		label: 'A picture',
		dial: 'The picture',
		text: 'Three gears: $x$ turns $u$, $u$ turns $y$. Gear ratios multiply: $\\dfrac{dy}{dx} = \\dfrac{dy}{du}\\cdot\\dfrac{du}{dx}$.'
	},
	{
		id: 'story',
		label: 'An analogy',
		dial: 'Why it matters',
		text: 'Dollars to euros at 0.9, euros to yen at 160: one dollar buys $0.9 \\times 160 = 144$ yen. Rates of change chain the same way.'
	}
];

/** The check after a telling: what actually stuck, not just what felt nice. */
export const CHECK = {
	prompt: 'What is $\\dfrac{d}{dx}(3x + 1)^5$?',
	choices: ['$15(3x+1)^4$', '$5(3x+1)^4$', '$(3x+1)^4 \\cdot 3$', '$15x^4$'],
	right: 0
};

/** Would-you-rather pairs (q46 B): each moves one dial toward a side. */
export const PAIRS: { dial: DialId; a: string; b: string }[] = [
	{ dial: 'start', a: 'Watch the tutor solve one, then try', b: 'Get a problem first, then hear how' },
	{ dial: 'see', a: 'A precise definition and the formula', b: 'A diagram you can point at' },
	{ dial: 'hook', a: 'The method, right now', b: 'Why anyone needed this' },
	{ dial: 'pace', a: 'One small step, then a check', b: 'The whole idea, then a hard check' },
	{ dial: 'push', a: 'Hints as soon as I hesitate', b: 'No hints until I’ve tried twice' },
	{ dial: 'prove', a: 'Ten quick recall questions', b: 'Explain it to me like I’m new' },
	{ dial: 'start', a: '“Here’s how it’s done.”', b: '“What do you think happens if…?”' },
	{ dial: 'push', a: '“Nice, that’s it!”', b: '“Not quite. Why would that be true?”' }
];

/** The learner every reveal and every later screen shows: mostly a Sparring Partner who wants the picture. */
export const RESULT = {
	name: 'Maya',
	primary: 'sparring',
	secondary: 'cartographer',
	dials: { start: 82, see: 70, hook: 35, pace: 40, push: 80, prove: 75 } as Record<DialId, number>,
	/** what the taste test measured: liked vs actually got right */
	taste: { liked: 'picture', stuck: 'question' } as { liked: Telling['id']; stuck: Telling['id'] },
	minutes: 3
};
