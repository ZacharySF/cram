/*
 * Four of his MATH 151 cards as the Review page gets them (ReviewItem), copied from his course on Dec 17: the
 * multiple-choice card from his screenshot (a basic card whose front lists A–D), a worked problem he types, a cloze
 * and a short question. Card and unit ids are made up, so nothing a mock does in Look closer can reach his course.
 */
import type { ReviewItem, ReviewReason } from '#lib/api/bindings.ts';

/** the session around them: the first is card 3 of 12 */
export const COURSE = 'MATH 151';
export const START = 2;
export const TOTAL = 12;

/** what the meta line says about why a card is here (the Review page's own words) */
export const REASON: Record<ReviewReason, string> = {
	due: 'at the forgetting point',
	relearn: 'once more, to make it stick',
	new: 'new',
	beforeExam: 'pulled forward for the exam',
	extra: 'extra practice'
};

export const ITEMS: ReviewItem[] = [
	{
		"card": {
			"id": "lab-review-card-1",
			"unitId": "lab-limits-at-infinity",
			"kind": "basic",
			"front": "Let $f(x)=\\dfrac{3x^2-3x}{x^2-x-6}$. Which statement is correct?\n\n- A. Horizontal $y=3$; vertical $x=3$ only, since the factor $x+2$ cancels\n- B. Horizontal $y=0$; vertical $x=0$ and $x=1$\n- C. Horizontal $y=3$; vertical $x=3$ and $x=-2$; $\\lim_{x\\to3^+}f(x)=-\\infty$\n- D. Horizontal $y=3$; vertical $x=3$ and $x=-2$; $\\lim_{x\\to3^+}f(x)=\\infty$",
			"back": "D. Horizontal $y=3$; vertical $x=3$ and $x=-2$; $\\lim_{x\\to3^+}f(x)=\\infty$",
			"explanation": "$f(x)=\\dfrac{3x(x-1)}{(x-3)(x+2)}$. No factor cancels, so both denominator zeros, $x=3$ and $x=-2$, are vertical asymptotes. The degrees are equal, so the horizontal asymptote is $y=\\frac31=3$. Sign as $x\\to3^+$: the numerator tends to $3\\cdot3\\cdot2=18>0$, $x-3\\to0^+$ and $x+2\\to5>0$, so $f(x)\\to+\\infty$, not $-\\infty$. $x=0$ and $x=1$ are zeros of the numerator: they are $x$-intercepts, not asymptotes. Nothing cancels with $x+2$, because the numerator's factors are $x$ and $x-1$.",
			"hint": "",
			"sourceLocator": "",
			"provenance": null,
			"memory": {
				"phase": "learning",
				"stability": 0.1104,
				"difficulty": 6.1686,
				"due": 1796995454015,
				"lastReview": 1796995394015,
				"reps": 1,
				"lapses": 0,
				"stabilityFast": 0.08832000000000001,
				"model": 7
			},
			"suspended": false,
			"leech": false,
			"origin": "agent",
			"createdAt": 1796995394015
		},
		"unitTitle": "Limits at infinity",
		"reason": "new",
		"recall": 1
	},
	{
		"card": {
			"id": "lab-review-card-2",
			"unitId": "lab-limits-at-infinity",
			"kind": "problem",
			"front": "Evaluate $\\displaystyle\\lim_{x\\to\\infty}\\frac{\\sqrt{x+3x^2}}{4x-1}$.",
			"back": "For $x>0$: $\\sqrt{x+3x^2}=\\sqrt{x^2\\left(3+\\frac1x\\right)}=x\\sqrt{3+\\frac1x}$.\n$$\\frac{x\\sqrt{3+1/x}}{x(4-1/x)}=\\frac{\\sqrt{3+1/x}}{4-1/x}\\to\\frac{\\sqrt3}{4}$$",
			"explanation": "Pulling $x^2$ out of a root gives $|x|$. Here $x\\to+\\infty$, so $|x|=x$. As $x\\to-\\infty$ it would be $-x$, giving $-\\frac{\\sqrt3}{4}$.",
			"hint": "$\\sqrt{x^2}=|x|$.",
			"sourceLocator": "Stewart §2.6, Exercise 25, p. 138",
			"provenance": null,
			"memory": {
				"phase": "new",
				"stability": 0.0,
				"difficulty": 0.0,
				"due": 1796828390145,
				"lastReview": null,
				"reps": 0,
				"lapses": 0,
				"stabilityFast": 0.0,
				"model": 7
			},
			"suspended": false,
			"leech": false,
			"origin": "agent",
			"createdAt": 1796828390145
		},
		"unitTitle": "Limits at infinity",
		"reason": "new",
		"recall": 1
	},
	{
		"card": {
			"id": "lab-review-card-3",
			"unitId": "lab-limits-at-infinity",
			"kind": "cloze",
			"front": "For rational $P/Q$ as $x\\to\\pm\\infty$: deg $P$ < deg $Q$ gives {{0}}; equal degrees give {{ratio of leading coefficients}}; deg $P$ > deg $Q$ gives {{$\\pm\\infty$ (no HA)}}.",
			"back": "0; ratio of leading coefficients; ±∞",
			"explanation": "",
			"hint": "",
			"sourceLocator": "Stewart §2.6",
			"provenance": null,
			"memory": {
				"phase": "review",
				"stability": 3.9221,
				"difficulty": 3.5307239812763354,
				"due": 1797157806759,
				"lastReview": 1796812206759,
				"reps": 1,
				"lapses": 0,
				"stabilityFast": 3.13768,
				"model": 7
			},
			"suspended": false,
			"leech": false,
			"origin": "agent",
			"createdAt": 1796717763559
		},
		"unitTitle": "Limits at infinity",
		"reason": "due",
		"recall": 0.9
	},
	{
		"card": {
			"id": "lab-review-card-4",
			"unitId": "lab-limits-at-infinity",
			"kind": "basic",
			"front": "$\\lim_{x\\to\\infty}\\arctan x$, $\\lim_{x\\to-\\infty}\\arctan x$, $\\lim_{x\\to-\\infty}e^x$?",
			"back": "$\\pi/2$, $-\\pi/2$, $0$",
			"explanation": "",
			"hint": "",
			"sourceLocator": "Stewart §2.6, pp. 130–132",
			"provenance": null,
			"memory": {
				"phase": "review",
				"stability": 3.9221,
				"difficulty": 3.5307239812763354,
				"due": 1797244206759,
				"lastReview": 1796812206759,
				"reps": 1,
				"lapses": 0,
				"stabilityFast": 3.13768,
				"model": 7
			},
			"suspended": false,
			"leech": false,
			"origin": "agent",
			"createdAt": 1796717763559
		},
		"unitTitle": "Limits at infinity",
		"reason": "due",
		"recall": 0.9
	}
];
