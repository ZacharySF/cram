/* What q47's reveals say about RESULT beyond learn.ts: Maya's mix of her two types, where the six types sit in the
   constellation, what the taste test showed, and the letter's margin notes. Derived from learn.ts's dials, so every
   reveal tells the same story.

   The mix: the Sparring Partner is the closest single type; what is left over (Maya wants the picture far more than a
   Sparring Partner does) points at the Cartographer. Projecting her dials onto the line from one to the other lands
   70% of the way to the Sparring Partner. The Tinkerer is next nearest overall (she also tries first) but explains
   none of the picture, and she proves by explaining, not tinkering. */

import { RESULT, TELLINGS } from '../learn.ts';

/** Maya's mix of her two nearest types, in percent. */
export const MIX: { id: string; share: number; why: string }[] = [
	{ id: 'sparring', share: 70, why: 'You want to be asked, held to it, and to prove it by explaining.' },
	{ id: 'cartographer', share: 30, why: 'And you want the picture: your one big step away from a pure Sparring Partner.' }
];
export const ALSO_NEAR = { id: 'tinkerer', why: 'You try first like a Tinkerer, but you’d rather explain it back than break it.' };

/** The six types around the constellation, clockwise from the top left: each sits beside the types whose dials are
    nearest its own, so Maya's point falls on the edge between her two. Angles in degrees, 0 = right, clockwise. */
export const RING: { id: string; angle: number }[] = [
	{ id: 'cartographer', angle: -120 },
	{ id: 'sparring', angle: -60 },
	{ id: 'tinkerer', angle: 0 },
	{ id: 'sprinter', angle: 60 },
	{ id: 'apprentice', angle: 120 },
	{ id: 'storyteller', angle: 180 }
];

/** The taste test, after two tellings: which one she rated highest and which one she could still use a minute later. */
export const TASTE = {
	liked: { telling: TELLINGS.find((t) => t.id === RESULT.taste.liked)!, rating: 5, answer: '$5(3x+1)^4$', right: false, note: 'forgot the inside’s 3' },
	stuck: { telling: TELLINGS.find((t) => t.id === RESULT.taste.stuck)!, rating: 3, answer: '$15(3x+1)^4$', right: true, note: 'right, in 14 s' }
};
