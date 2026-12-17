/*
 * MATH 151 "Computing limits: graphs, algebra, one-sided limits" as the unit page gets it, copied from his course on
 * Dec 17 (the unit, its state, level, notes with their check, 24 cards, its scored goals). Every id the page could act
 * on (course, unit, cards) is made up, so nothing a mock does in Look closer can reach his course; the sources keep
 * their ids so a citation still opens its page.
 */
import { CourseStore, Resource } from '#lib/api/events.svelte.ts';
import type { Card, Course, Unit, UnitLevel, UnitNotes, UnitState, WeakObjective } from '#lib/api/bindings.ts';
import { parseNotes, type Notes } from '#lib/components/unit/notes.ts';
import { aboutLine } from '#lib/components/unit/unit.ts';
import { needs } from '#lib/levels.ts';
import { goalRows, nextStep } from '#lib/components/unit/goals.ts';

const COURSE: Course = {
	"id": "lab-math-151-unit",
	"title": "MATH 151",
	"subject": "Calculus 1",
	"examAt": 1800280800000,
	"examLabel": "Final exam",
	"settings": {
		"targetRetention": 0.9,
		"masteryThreshold": 0.8,
		"gating": "auto",
		"newCardsPerDay": 20,
		"sessionMinutes": 20,
		"mockExamDaysBefore": 2,
		"askConfidence": true,
		"typedAnswers": false,
		"model": "",
		"effort": "normal",
		"questionTypes": "multipleChoice",
		"bedtime": "23:30",
		"wake": "07:30",
		"look": null,
		"flashcards": true,
		"pretest": true
	},
	"createdAt": 1796717763450,
	"origin": {
		"shareId": "ppy51603d6",
		"url": "https://cram.songseeker.cc/s/ppy51603d6",
		"author": "",
		"revision": 2,
		"importedAt": 1796717763450
	},
	"share": {
		"shareId": "xmrkkp03h4",
		"url": "https://cram.songseeker.cc/s/xmrkkp03h4",
		"revision": 2,
		"publishedAt": 1796991772381,
		"options": {
			"unitIds": [],
			"includeQuizzes": true,
			"includeSources": true,
			"includeChats": false,
			"includeExamDate": true,
			"author": "Zachary",
			"note": "",
			"includeProbes": false
		},
		"stale": true
	},
	"priming": "inProgress",
	"visibility": "private",
	"quick": false
};

export const UNIT: Unit = {
	"id": "lab-computing-limits",
	"courseId": "lab-math-151-unit",
	"title": "Computing limits: graphs, algebra, one-sided limits",
	"summary": "Read limits from graphs and piecewise formulas: the two-sided limit exists only when both one-sided limits agree. Algebraically, substitute when you can and name the Limit Laws you used; for $0/0$ factor, expand, or rationalize; split $|x-a|$ into one-sided cases; nonzero$/0$ means an infinite limit; and squeeze bounded oscillating factors like $x^2\\sin(1/x)$, which 2.7 #60 needs. Assigned: 2.2 #5, 7, 10, 11, 12; 2.3 #3–5, 11–13, 17, 19, 21, 25, 49, 51.",
	"objectives": [
		"Read one-sided and two-sided limits from a graph and decide whether a limit exists",
		"Evaluate limits by direct substitution, naming the Limit Laws used (2.3 #3–5)",
		"Evaluate limits algebraically by factoring, rationalizing, or simplifying 0/0 forms",
		"Evaluate limits of piecewise and absolute-value functions using one-sided limits",
		"Identify infinite limits and vertical asymptotes",
		"Apply the Squeeze Theorem (e.g. x^2 sin(1/x))"
	],
	"estMinutes": 60,
	"weight": 3,
	"sourceRefs": [
		{
			"sourceId": "01M9ABJPZ7ZMD0HFKWRCFP21J7",
			"locator": "Stewart §2.2 The Limit of a Function, pp. 83–91; assigned Exercises 5, 7 (p. 92), 10–12 (p. 93)"
		},
		{
			"sourceId": "01M9ABJPZ7ZMD0HFKWRCFP21J7",
			"locator": "Stewart §2.3 Calculating Limits Using the Limit Laws, pp. 95–102 (Squeeze Theorem and Example 11, pp. 101–102); assigned Exercises 3–5, 11–13, 17 (p. 102), 19, 21, 25, 49, 51 (p. 103)"
		},
		{
			"sourceId": "01M9JERMRBV3F5VCCVKGSN33K8",
			"locator": "Quiz 2 key (right sheet): Part I #3 limits from a graph; Part II #1 piecewise limit at x=1"
		}
	],
	"module": "2. Limits & continuity (§2.2–2.6)",
	"pos": {
		"x": 482.94117647058823,
		"y": 129.8235294117647
	},
	"testedOut": false,
	"masteredAt": null,
	"startedAt": 1796812991380,
	"prior": {
		"level": "known",
		"source": "selfRated",
		"missedObjectives": [],
		"at": 1796812617038
	},
	"flag": "pinned",
	"struggling": false,
	"createdAt": 1796717763559
};

export const STATE: UnitState = {
	"unitId": "lab-computing-limits",
	"status": "ready",
	"mastery": 0.25875,
	"recall": null,
	"recallAtExam": null,
	"cardsTotal": 23,
	"cardsDue": 5,
	"cardsNew": 18,
	"blockedBy": [],
	"bestCheckpoint": 0.43125
};

export const LEVEL: UnitLevel = {
	"unitId": "lab-computing-limits",
	"level": 0,
	"held": false,
	"window": [],
	"fromMemory": false,
	"toFix": 0,
	"fixable": 0,
	"making": 0,
	"later": 0,
	"ready": false,
	"since": 0
};

export const NOTES: UnitNotes = {
	"unitId": "lab-computing-limits",
	"status": "ready",
	"detailed": "## Reading limits from a graph {goals 1}\n\n$\\lim_{x\\to a} f(x) = L$ means the values $f(x)$ can be made as close to $L$ as we like by taking $x$ close enough to $a$, from either side, with $x \\ne a$ ([p. 83](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=115 \"sufficiently close to a (on either side of a) but not equal to a\")). The value $f(a)$ plays no part: $f(a)$ can differ from $L$ or not exist at all. [p. 84](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=116 \"The only thing that matters is how f is defined near a.\")\n\nOne-sided limits use only one side of $a$:\n- $\\lim_{x\\to a^-} f(x) = L$ (left-hand limit): only $x < a$ ([p. 88](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=120 \"sufficiently close to a with x less than a\")).\n- $\\lim_{x\\to a^+} f(x) = L$ (right-hand limit): only $x > a$.\n\nThe test for the two-sided limit is fact (3) on [p. 88](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=120):\n$$\\lim_{x\\to a} f(x) = L \\iff \\lim_{x\\to a^-} f(x) = L \\text{ and } \\lim_{x\\to a^+} f(x) = L$$\n\nThe Heaviside function ($H(t)=0$ for $t<0$, $1$ for $t\\ge 0$) has $\\lim_{t\\to0^-}H(t)=0$ and $\\lim_{t\\to0^+}H(t)=1$, so $\\lim_{t\\to 0}H(t)$ does not exist ([p. 87](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=119 \"we consider only values of t that are less than 0\")).\n\n### How to read a graph at $x = a$\n:::order Reading a limit at $x=a$ from a graph\n1. Trace the curve toward $x=a$ from the left and read the height it heads for: $\\lim_{x\\to a^-}$\n2. Trace the curve toward $x=a$ from the right and read its height: $\\lim_{x\\to a^+}$\n3. Compare: equal heights give the two-sided limit; different heights mean it does not exist\n4. Read $f(a)$ separately from the filled dot, and do not let it change the answer\n:::\n\nThe graph below is built like Stewart's Figure 10 in Example 7 ([p. 88](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=120)): a jump at $x=2$, and a hole at $x=5$ with the function's value plotted somewhere else.\n\n```figure\n{\"x\": [0, 7], \"y\": [0, 4], \"grid\": true, \"items\": [{\"type\": \"function\", \"fn\": \"0.5x+2\", \"domain\": [0, 2], \"open\": [2], \"color\": \"a1\"}, {\"type\": \"function\", \"fn\": \"1+(x-2)^2/9\", \"domain\": [2, 5], \"closed\": [2], \"open\": [5], \"color\": \"a1\"}, {\"type\": \"point\", \"at\": [5, 1], \"color\": \"a1\"}, {\"type\": \"function\", \"fn\": \"2+0.5(x-5)\", \"domain\": [5, 7], \"open\": [5], \"color\": \"a1\", \"label\": \"$y = g(x)$\"}], \"caption\": \"Jump at $x=2$: left height $3$, right height $1$. Hole at $(5,2)$, with $g(5)=1$.\"}\n```\n\n:::example Use the graph above to find $\\lim_{x\\to2^-}g(x)$, $\\lim_{x\\to2^+}g(x)$, $\\lim_{x\\to2}g(x)$, $\\lim_{x\\to5}g(x)$ and $g(5)$.\n1. $\\lim_{x\\to2^-}g(x)=3$ — the left piece heads for the hollow dot at height $3$\n2. $\\lim_{x\\to2^+}g(x)=1$ — the right piece starts at height $1$\n3. $\\lim_{x\\to2}g(x)$ does not exist — the one-sided limits differ, so (3) fails\n4. $\\lim_{x\\to5^-}g(x)=2$ and $\\lim_{x\\to5^+}g(x)=2$ — both sides head for the hole at $(5,2)$\n5. $\\lim_{x\\to5}g(x)=2$ — the one-sided limits agree\n6. $g(5)=1$ — the filled dot. The limit is still $2$\n:::\n\nStewart reasons the same way in Example 7: [p. 88](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=120 \"Since the left and right limits are different, we conclude from (3)\") that the limit at 2 does not exist, and at 5 the limit is 2 even though the function's value there is not 2 ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121 \"Despite this fact, notice that\")).\n\nAssigned 2.2 #10 is the same skill in context. The drug amount $f(t)$ jumps up at each injection, so at $t=12$ the left limit is the amount just before the dose and the right limit is that amount plus 150 mg. From the graph these are $150$ and $300$ ([p. 93](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=125)).\n\n:::explain Why can $\\lim_{x\\to a}f(x)$ exist when $f(a)$ is undefined, or when $f(a)$ is a different number?\n- the definition uses only $x$ near $a$ with $x \\ne a$\n- the limit is about where the values are heading, not the value at $a$\n- a hole or a moved point at $a$ changes $f(a)$ but not the limit\n:::\n\n## Direct substitution and the Limit Laws {goals 2}\n\nWhen $\\lim_{x\\to a}f(x)$ and $\\lim_{x\\to a}g(x)$ exist and $c$ is a constant ([p. 95](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=127 \"The limit of a sum is the sum of the limits.\")):\n\n| Law | Statement |\n|---|---|\n| 1. Sum | $\\lim [f(x)+g(x)] = \\lim f(x) + \\lim g(x)$ |\n| 2. Difference | $\\lim [f(x)-g(x)] = \\lim f(x) - \\lim g(x)$ |\n| 3. Constant Multiple | $\\lim [cf(x)] = c\\lim f(x)$ |\n| 4. Product | $\\lim [f(x)g(x)] = \\lim f(x)\\cdot \\lim g(x)$ |\n| 5. Quotient | $\\lim \\dfrac{f(x)}{g(x)} = \\dfrac{\\lim f(x)}{\\lim g(x)}$ if $\\lim g(x)\\ne 0$ |\n\nLaw 5 holds only [p. 95](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=127 \"provided that the limit of the denominator is not 0\").\n\nMore laws and special limits ([p. 96](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=128), [p. 97](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=129)):\n- 6 (Power): $\\lim [f(x)]^n = [\\lim f(x)]^n$, for $n$ a positive integer\n- 7: $\\lim_{x\\to a} c = c$\n- 8: $\\lim_{x\\to a} x = a$\n- 9: $\\lim_{x\\to a} x^n = a^n$\n- 10: $\\lim_{x\\to a}\\sqrt[n]{x} = \\sqrt[n]{a}$ (when $n$ is even, $a>0$)\n- 11 (Root): $\\lim \\sqrt[n]{f(x)} = \\sqrt[n]{\\lim f(x)}$ (when $n$ is even, $\\lim f(x) > 0$)\n\n**Direct Substitution Property.** If $f$ is a polynomial or a rational function and $a$ is in the domain of $f$, then $\\lim_{x\\to a}f(x)=f(a)$ ([p. 97](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=129 \"If f is a polynomial or a rational function\")). Stewart explains that the Limit Laws are why [p. 97](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=129 \"direct substitution always works for such functions\").\n\n2.3 #3–5 say [p. 102](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=134 \"justify each step by indicating the appropriate Limit Law(s)\"). Substituting gives the number, but full marks need each law named in the order Stewart's Example 2 uses ([p. 97](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=129)):\n\n:::example (2.3 #3) Evaluate $\\lim_{x\\to3}(5x^3-3x^2+x-6)$, justifying each step.\n1. $= \\lim_{x\\to3}5x^3 - \\lim_{x\\to3}3x^2 + \\lim_{x\\to3}x - \\lim_{x\\to3}6$ — Laws 2 and 1 split the sum and difference\n2. $= 5\\lim_{x\\to3}x^3 - 3\\lim_{x\\to3}x^2 + \\lim_{x\\to3}x - \\lim_{x\\to3}6$ — Law 3 pulls out the constants\n3. $= 5(3^3) - 3(3^2) + 3 - 6$ — limits 9, 8 and 7\n4. $= 135 - 27 + 3 - 6 = 105$\n:::\n\n:::example (2.3 #4) Evaluate $\\lim_{x\\to-1}(x^4-3x)(x^2+5x+3)$, justifying each step.\n1. $= \\lim_{x\\to-1}(x^4-3x)\\cdot\\lim_{x\\to-1}(x^2+5x+3)$ — Law 4 (Product)\n2. $= \\left(\\lim x^4 - 3\\lim x\\right)\\left(\\lim x^2 + 5\\lim x + \\lim 3\\right)$ — Laws 2, 1, 3\n3. $= \\left((-1)^4 - 3(-1)\\right)\\left((-1)^2 + 5(-1) + 3\\right)$ — limits 9, 8, 7\n4. $= (4)(-1) = -4$\n:::\n\n:::example (2.3 #5) Evaluate $\\lim_{t\\to-2}\\dfrac{t^4-2}{2t^2-3t+2}$, justifying each step.\n1. $= \\dfrac{\\lim_{t\\to-2}(t^4-2)}{\\lim_{t\\to-2}(2t^2-3t+2)}$ — Law 5, justified in step 3 once the denominator's limit turns out nonzero\n2. $= \\dfrac{\\lim t^4 - \\lim 2}{2\\lim t^2 - 3\\lim t + \\lim 2}$ — Laws 2, 1, 3\n3. $= \\dfrac{16-2}{8+6+2} = \\dfrac{14}{16}$ — limits 9, 8, 7. The denominator's limit is $16 \\ne 0$\n4. $= \\dfrac78$\n:::\n\nWhen the laws do not apply: if one factor's limit does not exist, Law 4 cannot be used on the two-sided limit. In Example 1(b) Stewart applies it to each one-sided limit instead ([p. 96](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=128)). If the denominator's limit is $0$, Law 5 cannot be used. With a nonzero numerator the limit does not exist [p. 96](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=128 \"because the denominator approaches 0 while the numerator approaches a nonzero number\"). With a numerator that also tends to $0$, see the next part.\n\n## $0/0$: factor, expand, rationalize {goals 3}\n\nSubstitution gives $\\frac00$ when the numerator and denominator share a factor that vanishes at $a$. Then [p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"Instead, we need to do some preliminary algebra.\"). The key fact that makes this valid:\n\n> If $f(x) = g(x)$ when $x \\ne a$, then $\\lim_{x\\to a}f(x) = \\lim_{x\\to a}g(x)$, provided the limits exist ([p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130)).\n\nCancelling $x-a$ is allowed because a limit only uses $x\\ne a$, where $x-a\\ne0$. A $\\frac00$ result tells you nothing yet: [p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"When both numerator and denominator approach 0, the limit may be infinite or it may be some finite value.\")\n\n:::order Evaluating a limit\n1. Substitute $x=a$\n2. If you get a number, that is the limit\n3. If you get nonzero$/0$, check the sign on each side for $\\pm\\infty$\n4. If you get $0/0$, factor, expand or rationalize, cancel, and substitute again\n:::\n\n### Factoring\n:::example (Stewart Ex. 3) Find $\\lim_{x\\to1}\\dfrac{x^2-1}{x-1}$.\n1. Substitution gives $\\frac{0}{0}$ — Law 5 does not apply\n2. $\\dfrac{x^2-1}{x-1} = \\dfrac{(x-1)(x+1)}{x-1}$ — difference of squares\n3. $= x+1$ for $x \\ne 1$ — cancel. $x\\ne1$ in a limit, so $x-1\\ne0$\n4. $\\lim_{x\\to1}(x+1) = 2$ — direct substitution\n:::\n\n:::example (2.3 #12) Find $\\lim_{x\\to-3}\\dfrac{x^2+3x}{x^2-x-12}$.\n1. Substitution gives $\\frac{9-9}{9+3-12}=\\frac00$\n2. $\\dfrac{x(x+3)}{(x-4)(x+3)}$ — factor both\n3. $= \\dfrac{x}{x-4}$ — cancel $x+3$\n4. $\\to \\dfrac{-3}{-7} = \\dfrac37$ — substitute\n:::\n\nAlso by factoring: #11 gives $\\frac{(x-5)(x-1)}{x-5}\\to 4$, and #19 gives $\\frac{x+2}{(x+2)(x^2-2x+4)}\\to\\frac1{12}$ (sum of cubes) ([p. 102](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=134), [p. 103](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=135)).\n\n### Expanding\n:::example (2.3 #17) Find $\\lim_{h\\to0}\\dfrac{(-5+h)^2-25}{h}$.\n1. $(-5+h)^2 = 25 - 10h + h^2$ — expand the square\n2. $\\dfrac{25-10h+h^2-25}{h} = \\dfrac{-10h+h^2}{h}$\n3. $= -10 + h$ for $h\\ne0$ — factor out $h$ and cancel\n4. $\\lim_{h\\to0}(-10+h) = -10$\n:::\nThis follows Stewart's Example 5, $\\frac{(3+h)^2-9}{h} = 6+h \\to 6$ ([p. 99](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=131)).\n\n### Rationalizing\nWhen a root is subtracted, multiply by the conjugate. In Example 6, [p. 99](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=131 \"Here the preliminary algebra consists of rationalizing the numerator\").\n\n:::example (2.3 #21) Find $\\lim_{h\\to0}\\dfrac{\\sqrt{9+h}-3}{h}$.\n1. $\\dfrac{\\sqrt{9+h}-3}{h}\\cdot\\dfrac{\\sqrt{9+h}+3}{\\sqrt{9+h}+3}$ — multiply by the conjugate over itself\n2. $= \\dfrac{(9+h)-9}{h(\\sqrt{9+h}+3)}$ — $(A-B)(A+B) = A^2-B^2$ on top\n3. $= \\dfrac{1}{\\sqrt{9+h}+3}$ — cancel $h$\n4. $\\to \\dfrac{1}{3+3} = \\dfrac16$ — Root Law and substitution\n:::\n\n:::example (2.3 #25) Find $\\lim_{t\\to0}\\dfrac{\\sqrt{1+t}-\\sqrt{1-t}}{t}$.\n1. Multiply top and bottom by $\\sqrt{1+t}+\\sqrt{1-t}$\n2. Numerator: $(1+t)-(1-t) = 2t$\n3. $\\dfrac{2t}{t(\\sqrt{1+t}+\\sqrt{1-t})} = \\dfrac{2}{\\sqrt{1+t}+\\sqrt{1-t}}$ — cancel $t$\n4. $\\to \\dfrac{2}{1+1} = 1$\n:::\n\n### Simplifying a compound fraction\n:::example (2.3 #23) Find $\\lim_{x\\to3}\\dfrac{\\frac1x-\\frac13}{x-3}$.\n1. $\\dfrac1x - \\dfrac13 = \\dfrac{3-x}{3x}$ — common denominator\n2. $\\dfrac{3-x}{3x(x-3)} = \\dfrac{-(x-3)}{3x(x-3)}$ — write $3-x$ as $-(x-3)$\n3. $= -\\dfrac{1}{3x}$ — cancel\n4. $\\to -\\dfrac19$\n:::\n\n## Piecewise and absolute-value functions {goals 4}\n\nWhen the formula changes at $x=a$, find each one-sided limit with the formula for that side. Theorem 1 says the two-sided limit exists [p. 99](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=131 \"if and only if both of the one-sided limits exist and are equal\"). The Limit Laws also hold for one-sided limits ([p. 100](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=132)).\n\n:::order One-sided method at a break point $a$\n1. Pick the formula that holds for $x<a$ and take $\\lim_{x\\to a^-}$ with it\n2. Pick the formula that holds for $x>a$ and take $\\lim_{x\\to a^+}$ with it\n3. Compare the two values using Theorem 1\n4. Ignore whichever formula defines $f(a)$ itself\n:::\n\n### Absolute value: split into cases\n$|x-a| = x-a$ for $x>a$ and $|x-a| = -(x-a)$ for $x<a$. With $|x|$, Example 7 gets $\\lim_{x\\to0}|x| = 0$ because both sides give $0$. With $\\frac{|x|}{x}$, Example 8 gets $1$ from the right and $-1$ from the left [p. 100](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=132 \"Since the right- and left-hand limits are different, it follows from Theorem 1\"), so that limit does not exist.\n\n:::example (2.3 #49) Let $g(x) = \\dfrac{x^2+x-6}{|x-2|}$. Find $\\lim_{x\\to2^\\pm}g(x)$. Does $\\lim_{x\\to2}g(x)$ exist?\n1. $x^2+x-6 = (x+3)(x-2)$ — factor\n2. For $x>2$: $|x-2| = x-2$, so $g(x) = \\dfrac{(x+3)(x-2)}{x-2} = x+3$\n3. $\\lim_{x\\to2^+}g(x) = 5$\n4. For $x<2$: $|x-2| = -(x-2)$, so $g(x) = -(x+3)$\n5. $\\lim_{x\\to2^-}g(x) = -5$\n6. $5\\ne-5$, so $\\lim_{x\\to2}g(x)$ does not exist — Theorem 1\n:::\n\n```figure\n{\"x\": [-2, 6], \"y\": [-9, 10], \"grid\": true, \"items\": [{\"type\": \"function\", \"fn\": \"x+3\", \"domain\": [2, 6], \"open\": [2], \"label\": \"$x+3$, $x>2$\"}, {\"type\": \"function\", \"fn\": \"-(x+3)\", \"domain\": [-2, 2], \"open\": [2], \"label\": \"$-(x+3)$, $x<2$\"}], \"caption\": \"2.3 #49: the graph of $g$ jumps from $-5$ to $5$ at $x=2$.\"}\n```\n\n### Piecewise formulas\nStewart's Example 9 has $f(x)=\\sqrt{x-4}$ for $x>4$ and $8-2x$ for $x<4$. Both sides give $0$, so [p. 100](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=132 \"The right- and left-hand limits are equal.\") and $\\lim_{x\\to4}f(x)=0$. For the greatest integer function, $\\lim_{x\\to3^+}[\\![x]\\!] = 3$ and $\\lim_{x\\to3^-}[\\![x]\\!] = 2$. [p. 101](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=133 \"Because these one-sided limits are not equal\"), the limit at 3 does not exist.\n\n2.2 #11–12 say [p. 93](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=125 \"Sketch the graph of the function and use it to determine\") where the limit exists. Each piece is a polynomial or trig function, so the limit exists everywhere except possibly at the break points.\n\n:::example (2.2 #11) $f(x) = 1+x$ if $x<-1$; $x^2$ if $-1\\le x<1$; $2-x$ if $x\\ge1$. For which $a$ does $\\lim_{x\\to a}f(x)$ exist?\n1. At $a=-1$: left uses $1+x\\to0$, right uses $x^2\\to1$\n2. $0\\ne1$, so there is no limit at $-1$\n3. At $a=1$: left uses $x^2\\to1$, right uses $2-x\\to1$\n4. Equal, so $\\lim_{x\\to1}f(x)=1$\n5. The limit exists for every $a$ except $a=-1$\n:::\n\n```figure\n{\"x\": [-3, 3], \"y\": [-2, 3], \"grid\": true, \"items\": [{\"type\": \"function\", \"fn\": \"1+x\", \"domain\": [-3, -1], \"open\": [-1], \"color\": \"a1\"}, {\"type\": \"function\", \"fn\": \"x^2\", \"domain\": [-1, 1], \"closed\": [-1], \"open\": [1], \"color\": \"a1\"}, {\"type\": \"function\", \"fn\": \"2-x\", \"domain\": [1, 3], \"closed\": [1], \"color\": \"a1\", \"label\": \"$y=f(x)$\"}], \"caption\": \"2.2 #11: a jump at $x=-1$, while the pieces join at $x=1$.\"}\n```\n\nFor 2.2 #12 ($1+\\sin x$, $\\cos x$, $\\sin x$): at $0$ both sides give $1$. At $\\pi$ the left gives $\\cos\\pi=-1$ and the right gives $\\sin\\pi = 0$. The limit exists for all $a\\ne\\pi$.\n\n:::example (2.3 #51) $B(t) = 4-\\tfrac12t$ if $t<2$, $\\sqrt{t+c}$ if $t\\ge2$. Find $c$ so that $\\lim_{t\\to2}B(t)$ exists.\n1. $\\lim_{t\\to2^-}B(t) = 4-\\tfrac12(2) = 3$\n2. $\\lim_{t\\to2^+}B(t) = \\sqrt{2+c}$ — Root Law\n3. Set them equal: $\\sqrt{2+c} = 3$ — Theorem 1\n4. $2+c = 9$, so $c = 7$\n:::\nThe task wording is [p. 103](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=135 \"Find the value of c so that\").\n\n## Infinite limits and vertical asymptotes {goals 5}\n\n$\\lim_{x\\to a}f(x) = \\infty$ means $f(x)$ can be made as large as we please by taking $x$ close enough to $a$, with $x\\ne a$. $\\lim_{x\\to a}f(x)=-\\infty$ means large negative ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121), [p. 90](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=122)). Writing $=\\infty$ does not mean the limit exists. [p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121 \"Nor does it mean that the limit exists.\") The notation records how it fails to exist: [p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121 \"It simply expresses the particular way in which the limit does not exist\"). The one-sided versions $\\lim_{x\\to a^\\pm}f(x) = \\pm\\infty$ are defined the same way.\n\n**Definition 6.** The line $x=a$ is a vertical asymptote of $y=f(x)$ [p. 90](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=122 \"if at least one of the following statements is true\"). The six statements are $\\lim f(x) = \\infty$ or $-\\infty$ as $x\\to a$, $x\\to a^-$ or $x\\to a^+$. One side is enough.\n\n### The method: nonzero$/0$\nIf the numerator tends to a nonzero number and the denominator tends to $0$, the quotient blows up. Its sign on each side decides $+\\infty$ or $-\\infty$.\n\n:::example (Stewart 2.2 Ex. 9) Find $\\lim_{x\\to3^+}\\dfrac{2x}{x-3}$ and $\\lim_{x\\to3^-}\\dfrac{2x}{x-3}$.\n1. Numerator: $2x\\to6>0$ — nonzero\n2. For $x>3$: $x-3$ is a small positive number, so the quotient is positive and huge: $\\lim_{x\\to3^+} = \\infty$\n3. For $x<3$: $x-3$ is a small negative number, so the quotient is negative and huge: $\\lim_{x\\to3^-} = -\\infty$\n4. $x=3$ is a vertical asymptote — Definition 6\n:::\nStewart's wording is that the right-hand quotient [p. 91](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=123 \"is a large positive number\") and the left-hand one [p. 91](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=123 \"is a numerically large negative number\").\n\n```figure\n{\"x\": [-4, 10], \"y\": [-15, 20], \"items\": [{\"type\": \"function\", \"fn\": \"2x/(x-3)\", \"label\": \"$y=\\\\frac{2x}{x-3}$\"}, {\"type\": \"vline\", \"x\": 3, \"dashed\": true, \"label\": \"$x=3$\"}], \"caption\": \"$+\\\\infty$ from the right of $3$, $-\\\\infty$ from the left.\"}\n```\n\n:::example (2.3 #13) Evaluate $\\lim_{x\\to5}\\dfrac{x^2-5x+6}{x-5}$.\n1. Numerator $\\to 25-25+6 = 6$, denominator $\\to 0$ — nonzero$/0$, so this is not a $0/0$ form to cancel\n2. $x\\to5^+$: $\\frac{\\approx6}{\\text{small}+}\\to\\infty$\n3. $x\\to5^-$: $\\frac{\\approx6}{\\text{small}-}\\to-\\infty$\n4. The one-sided limits differ, so $\\lim_{x\\to5}$ does not exist (and $x=5$ is a vertical asymptote)\n:::\n\nOther asymptotes from the book:\n- $1/x^2\\to\\infty$ as $x\\to0$ from both sides, so $\\lim_{x\\to0}\\frac1{x^2}=\\infty$ ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121)).\n- $\\tan x = \\frac{\\sin x}{\\cos x}$ has asymptotes where $\\cos x = 0$, at $x = \\frac\\pi2+n\\pi$ ([p. 91](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=123)).\n- $\\lim_{x\\to0^+}\\ln x = -\\infty$, so the $y$-axis is an asymptote of $y=\\ln x$ ([p. 91](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=123)).\n\nA zero of the denominator is only a candidate. If the numerator is also $0$ there, simplify first: $\\frac{x^2-1}{x-1}$ has a hole at $x=1$, not an asymptote ([p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130)).\n\n## The Squeeze Theorem {goals 6}\n\n**Theorem 3 (Squeeze Theorem).** If $f(x)\\le g(x)\\le h(x)$ when $x$ is near $a$ (except possibly at $a$) and\n$$\\lim_{x\\to a}f(x) = \\lim_{x\\to a}h(x) = L,$$\nthen $\\lim_{x\\to a}g(x) = L$ ([p. 101](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=133 \"sometimes called the Sandwich Theorem or the Pinching Theorem\")). Use it when a factor oscillates without a limit, like $\\sin(1/x)$, but stays bounded and is multiplied by something that tends to $0$.\n\nYou cannot split $x^2\\sin\\frac1x$ with the Product Law, because $\\lim_{x\\to0}\\sin\\frac1x$ does not exist (2.2 Example 4) ([p. 101](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=133)).\n\n:::example (Stewart Ex. 11) Show $\\lim_{x\\to0}x^2\\sin\\dfrac1x = 0$.\n1. $-1\\le\\sin\\dfrac1x\\le1$ — sine of any number is between $-1$ and $1$\n2. $-x^2\\le x^2\\sin\\dfrac1x\\le x^2$ — multiply by $x^2\\ge0$, so the inequalities keep their direction\n3. $\\lim_{x\\to0}(-x^2) = 0$ and $\\lim_{x\\to0}x^2 = 0$\n4. $\\lim_{x\\to0}x^2\\sin\\dfrac1x = 0$ — Squeeze Theorem with $f=-x^2$, $g=x^2\\sin\\frac1x$, $h=x^2$\n:::\nStep 2 works because [p. 102](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=134 \"Any inequality remains true when multiplied by a positive number.\")\n\n```figure\n{\"x\": [-0.5, 0.5], \"y\": [-0.25, 0.25], \"items\": [{\"type\": \"function\", \"fn\": \"x^2\", \"dashed\": true, \"color\": \"muted\", \"label\": \"$x^2$\"}, {\"type\": \"function\", \"fn\": \"-x^2\", \"dashed\": true, \"color\": \"muted\", \"label\": \"$-x^2$\"}, {\"type\": \"function\", \"fn\": \"x^2*sin(1/x)\", \"color\": \"accent\", \"label\": \"$x^2\\\\sin\\\\frac1x$\"}], \"caption\": \"The oscillating curve is trapped between $\\\\pm x^2$, which both go to $0$.\"}\n```\n\n### What 2.7 #60 needs\n2.7 #60 asks whether $f'(0)$ exists for $f(x) = x^2\\sin\\frac1x$ ($x\\ne0$), $f(0)=0$ ([p. 151](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=183)).\n\n:::example Find $f'(0)$ for $f(x)=x^2\\sin\\frac1x$, $f(0)=0$.\n1. $f'(0) = \\lim_{h\\to0}\\dfrac{f(h)-f(0)}{h} = \\lim_{h\\to0}\\dfrac{h^2\\sin(1/h)}{h}$ — definition of the derivative\n2. $= \\lim_{h\\to0}h\\sin\\dfrac1h$ — cancel one $h$\n3. $-|h|\\le h\\sin\\dfrac1h\\le|h|$ — since $|\\sin\\frac1h|\\le1$. Use $|h|$, because $h$ can be negative\n4. $\\lim_{h\\to0}|h| = 0$ — Stewart 2.3 Example 7\n5. $f'(0)=0$ — Squeeze Theorem\n:::\n\nPattern: (factor tending to $0$) $\\times$ (bounded oscillating factor) $\\to 0$. To prove it, bound the oscillating factor between $-1$ and $1$, multiply through by a nonnegative factor ($x^2$, $x^4$, $|x|$), and check that both bounds tend to the same limit. Theorem 2 on the same page lets you compare limits: if $f\\le g$ near $a$ and both limits exist, then $\\lim f\\le\\lim g$ ([p. 101](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=133)).\n\n:::explain Why multiply $-1\\le\\sin\\frac1x\\le1$ by $x^2$ and not by $x$?\n- $x^2\\ge0$ for all $x$, so the inequality keeps its direction on both sides of $0$\n- multiplying by $x<0$ would flip the inequalities\n- with a single factor of $x$, bound by $\\pm|x|$ instead\n:::\n\n## Common mistakes {goals 3, 5}\n\n- **Treating $0/0$ as the answer, or as \"does not exist.\"** $0/0$ means you have to do some algebra first: [p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"When both numerator and denominator approach 0, the limit may be infinite or it may be some finite value.\")\n- **Cancelling a nonzero$/0$ form.** In 2.3 #13 the numerator tends to $6$. There is nothing to cancel, so the limit is infinite on each side.\n- **Writing $\\lim = \\infty$ and calling it \"exists.\"** An infinite limit is a way of not existing ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121)).\n- **Giving one infinity when the sides differ.** Check both signs: $\\frac{2x}{x-3}$ is $+\\infty$ on the right and $-\\infty$ on the left, so the answer is \"does not exist,\" not $\\infty$.\n- **Using $f(a)$ for a limit.** The value at $a$, whether a filled dot, the piece written with $\\ge$, or $g(1)=\\pi$ in Example 4, never changes the limit ([p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"the value of a limit as x approaches 1 does not depend on the value of the function at 1\")).\n- **Dropping the minus sign from $|x-a|$ for $x<a$.** That is how 2.3 #49 goes wrong: it gives $5$ on both sides instead of $\\pm5$.\n- **Using the Product Law on $x^2\\sin\\frac1x$.** It needs both limits to exist. Use the squeeze instead.",
	"summary": "## Reading limits from a graph {goals 1}\n\n$\\lim_{x\\to a}f(x)=L$ means $f(x)$ gets close to $L$ for $x$ near $a$, $x\\ne a$; $f(a)$ plays no part ([p. 83](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=115 \"sufficiently close to a (on either side of a) but not equal to a\"), [p. 84](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=116 \"The only thing that matters is how f is defined near a.\")).\nRead the left height and the right height separately. The limit exists only if they are equal: $\\lim_{x\\to a}f=L \\iff \\lim_{x\\to a^-}f=\\lim_{x\\to a^+}f=L$ ([p. 88](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=120 \"sufficiently close to a with x less than a\")).\n\n## Direct substitution and the Limit Laws {goals 2}\n\nThe limit of a sum, difference, constant multiple, product, quotient (if the denominator's limit is $\\ne0$), power or root is formed from the separate limits ([p. 95](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=127 \"provided that the limit of the denominator is not 0\"), [p. 96](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=128)).\nFor a polynomial or rational $f$ with $a$ in its domain, $\\lim_{x\\to a}f(x)=f(a)$. When an exercise asks you to justify the steps, name each law you use ([p. 97](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=129 \"If f is a polynomial or a rational function\")).\n\n## $0/0$: factor, expand, rationalize {goals 3}\n\nA $\\frac00$ result means you must simplify first ([p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"Instead, we need to do some preliminary algebra.\")). Factor, expand, multiply by the conjugate, or combine the fractions. Then cancel the factor $x-a$, which is allowed because $x\\ne a$, and substitute again ([p. 99](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=131 \"Here the preliminary algebra consists of rationalizing the numerator\")).\n\n## Piecewise and absolute-value functions {goals 4}\n\nAt a break point, take each one-sided limit with the formula for that side. The two-sided limit exists [p. 99](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=131 \"if and only if both of the one-sided limits exist and are equal\").\nSplit $|x-a|$ into $x-a$ for $x>a$ and $-(x-a)$ for $x<a$. For example, $\\frac{|x|}{x}$ goes to $\\pm1$, so it has no limit at $0$ ([p. 100](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=132 \"Since the right- and left-hand limits are different, it follows from Theorem 1\")).\n\n## Infinite limits and vertical asymptotes {goals 5}\n\nIf the numerator tends to a nonzero number and the denominator tends to $0$, the limit is $\\pm\\infty$. The sign on each side decides which. An infinite limit does not exist ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121 \"It simply expresses the particular way in which the limit does not exist\")).\n$x=a$ is a vertical asymptote if any one-sided or two-sided limit at $a$ is $\\pm\\infty$ ([p. 90](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=122 \"if at least one of the following statements is true\")).\n\n## The Squeeze Theorem {goals 6}\n\nIf $f\\le g\\le h$ near $a$ and $\\lim f=\\lim h=L$, then $\\lim g=L$ ([p. 101](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=133 \"sometimes called the Sandwich Theorem or the Pinching Theorem\")).\nFor a bounded factor that oscillates times a factor that tends to $0$, start from $-1\\le\\sin\\frac1x\\le1$ and multiply by $x^2\\ge0$; with a single factor of $x$, bound by $\\pm|x|$ ([p. 102](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=134 \"Any inequality remains true when multiplied by a positive number.\")).\n\n## Common mistakes {goals 3, 5}\n\n$0/0$ is not an answer, and nonzero$/0$ is not something to cancel ([p. 98](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=130 \"When both numerator and denominator approach 0, the limit may be infinite or it may be some finite value.\")).\nCheck the sign on both sides before writing $\\infty$. Never use $f(a)$ as the limit, and keep the minus sign in $|x-a|$ for $x<a$ ([p. 89](source:01M9ABJPZ7ZMD0HFKWRCFP21J7?page=121)).",
	"check": {
		"goals": [
			"Read one-sided and two-sided limits from a graph and decide whether a limit exists",
			"Evaluate limits by direct substitution, naming the Limit Laws used (2.3 #3–5)",
			"Evaluate limits algebraically by factoring, rationalizing, or simplifying 0/0 forms",
			"Evaluate limits of piecewise and absolute-value functions using one-sided limits",
			"Identify infinite limits and vertical asymptotes",
			"Apply the Squeeze Theorem (e.g. x^2 sin(1/x))"
		],
		"covered": [
			1,
			2,
			3,
			4,
			5,
			6
		],
		"quotes": 30,
		"quotesFound": 30,
		"misses": [],
		"read": [
			"Stewart-Calculus-Early-Transcendentals.pdf pp. 83–93, 95–103"
		],
		"unchecked": ""
	},
	"error": "",
	"progress": [],
	"startedAt": 1797485896847,
	"writtenAt": 1797486119518
};

export const CARDS: Card[] = [
	{
		"id": "lab-card-01",
		"unitId": "lab-computing-limits",
		"kind": "cloze",
		"front": "$\\lim_{x\\to a}f(x)=L$ exactly when {{both one-sided limits exist and equal $L$}}.",
		"back": "both one-sided limits exist and equal $L$",
		"explanation": "",
		"hint": "",
		"sourceLocator": "Stewart §2.2, p. 88",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797244617038,
			"lastReview": 1796812617038,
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
	{
		"id": "lab-card-02",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to4}\\frac{\\sqrt x-2}{x-4}$.",
		"back": "Rationalize (or factor $x-4=(\\sqrt x-2)(\\sqrt x+2)$):\n$$\\frac{\\sqrt x-2}{(\\sqrt x-2)(\\sqrt x+2)}=\\frac1{\\sqrt x+2}\\to\\frac14.$$",
		"explanation": "",
		"hint": "",
		"sourceLocator": "Stewart §2.3",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797158217038,
			"lastReview": 1796812617038,
			"reps": 1,
			"lapses": 0,
			"stabilityFast": 3.13768,
			"model": 7
		},
		"suspended": true,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796717763559
	},
	{
		"id": "lab-card-03",
		"unitId": "lab-computing-limits",
		"kind": "basic",
		"front": "Squeeze Theorem?",
		"back": "If $g(x)\\le f(x)\\le h(x)$ near $a$ and $\\lim g=\\lim h=L$, then $\\lim_{x\\to a}f(x)=L$.",
		"explanation": "",
		"hint": "",
		"sourceLocator": "Stewart §2.3, p. 101",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797158217038,
			"lastReview": 1796812617038,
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
	{
		"id": "lab-card-04",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to0}x^2\\sin\\frac1x$.",
		"back": "$-1\\le\\sin\\frac1x\\le1\\Rightarrow -x^2\\le x^2\\sin\\frac1x\\le x^2$. Both bounds $\\to0$, so the limit is $0$ by the Squeeze Theorem.",
		"explanation": "You cannot use the product law: $\\lim\\sin(1/x)$ does not exist.",
		"hint": "",
		"sourceLocator": "Stewart §2.3, Example 11, p. 101",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797158217038,
			"lastReview": 1796812617038,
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
	{
		"id": "lab-card-05",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to2^-}\\frac{|x-2|}{x-2}$ and the two-sided limit.",
		"back": "For $x<2$, $|x-2|=-(x-2)$, so the left limit is $-1$. The right limit is $+1$, so the two-sided limit does not exist.",
		"explanation": "",
		"hint": "",
		"sourceLocator": "Stewart §2.3",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797331017038,
			"lastReview": 1796812617038,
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
	{
		"id": "lab-card-06",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to-3^+}\\frac{x+2}{x+3}$.",
		"back": "Numerator $\\to-1$; denominator $\\to0^+$. Negative over tiny positive: $-\\infty$. So $x=-3$ is a vertical asymptote.",
		"explanation": "",
		"hint": "Nonzero over zero → infinite limit; check signs.",
		"sourceLocator": "Stewart §2.2, pp. 89–92",
		"provenance": null,
		"memory": {
			"phase": "review",
			"stability": 3.9221,
			"difficulty": 3.5307239812763354,
			"due": 1797331017038,
			"lastReview": 1796812617038,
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
	{
		"id": "lab-card-07",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Let $h(x)=\\dfrac{x-1}{x^2-5x+6}$. Find $\\displaystyle\\lim_{x\\to3^+}h(x)$ and all vertical asymptotes.",
		"back": "$x^2-5x+6=(x-2)(x-3)$, and the numerator is nonzero at 2 and 3, so the vertical asymptotes are $x=2$ and $x=3$.\n\nAs $x\\to3^+$: numerator $\\to2>0$, $x-2\\to1>0$, $x-3\\to0^+$. Positive over a tiny positive number, so $\\displaystyle\\lim_{x\\to3^+}h(x)=+\\infty$.",
		"explanation": "Find the sign of each factor on the side you approach from; never guess the sign of an infinite limit.",
		"hint": "At $x=3.01$: $\\dfrac{2.01}{(1.01)(0.01)}>0$.",
		"sourceLocator": "",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796822233108,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "user",
		"createdAt": 1796822233108
	},
	{
		"id": "lab-card-08",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Let $f(x)=\\begin{cases}x^2+k & x<1\\\\ 3x-1 & x\\ge1\\end{cases}$. For which $k$ does $\\lim_{x\\to1}f(x)$ exist?",
		"back": "Left limit: $1^2+k=1+k$. Right limit: $3(1)-1=2$.\n\nThe limit exists when they are equal: $1+k=2$, so $k=1$.",
		"explanation": "A two-sided limit exists exactly when the one-sided limits agree; some value of the constant always makes them match here.",
		"hint": "Plug $x=1$ into each piece and set the results equal.",
		"sourceLocator": "",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796822233124,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "user",
		"createdAt": 1796822233124
	},
	{
		"id": "lab-card-09",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Find $\\displaystyle\\lim_{x\\to-2^-}\\frac{|x+2|}{x+2}$, then state whether $\\displaystyle\\lim_{x\\to-2}\\frac{|x+2|}{x+2}$ exists.",
		"back": "For $x<-2$, $x+2<0$, so $|x+2|=-(x+2)$ and the quotient is $-1$. The left limit is $-1$.\n\nFrom the right the quotient is $+1$. The one-sided limits differ, so the two-sided limit does not exist.",
		"explanation": "The two-sided limit fails because the one-sided limits differ, not because $|x+2|$ has a corner.",
		"hint": "Left of $a$: $|x-a|=a-x$.",
		"sourceLocator": "",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796822233134,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "user",
		"createdAt": 1796822233134
	},
	{
		"id": "lab-card-10",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{t\\to4}\\frac{\\sqrt{t}-2}{t-4}$, showing the rationalization step.",
		"back": "Substituting gives $0/0$. Multiply by the conjugate: $\\frac{\\sqrt t-2}{t-4}\\cdot\\frac{\\sqrt t+2}{\\sqrt t+2}=\\frac{t-4}{(t-4)(\\sqrt t+2)}=\\frac{1}{\\sqrt t+2}$ for $t\\ne4$. The limit is $\\frac1{2+2}=\\mathbf{\\tfrac14}$.",
		"explanation": "The conjugate turns the numerator into $t-4$, which cancels the factor causing $0/0$. After that, direct substitution works. You could also factor $t-4=(\\sqrt t-2)(\\sqrt t+2)$.",
		"hint": "",
		"sourceLocator": "",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796822233137,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "user",
		"createdAt": 1796822233137
	},
	{
		"id": "lab-card-11",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Use the Squeeze Theorem to evaluate $\\displaystyle\\lim_{x\\to0}x^4\\cos\\!\\left(\\frac{2}{x}\\right)$. Explain why the Product Law cannot be used directly.",
		"back": "The Product Law does not apply because $\\lim_{x\\to0}\\cos(2/x)$ does not exist. Instead, $-1\\le\\cos(2/x)\\le1$ for $x\\ne0$. Since $x^4\\ge0$, multiplying gives $-x^4\\le x^4\\cos(2/x)\\le x^4$. Both $\\lim_{x\\to0}(-x^4)$ and $\\lim_{x\\to0}x^4$ equal 0, so by the Squeeze Theorem the limit is $\\mathbf{0}$.",
		"explanation": "The bounded oscillating factor is trapped between $-1$ and $1$. Multiplying by $x^4\\ge0$ keeps the inequalities in the same direction. Both bounds go to 0, so the product goes to 0 as well (Stewart §2.3, Squeeze Theorem).",
		"hint": "",
		"sourceLocator": "",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796822233146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "user",
		"createdAt": 1796822233146
	},
	{
		"id": "lab-card-12",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Let $g(x)=\\dfrac{x^2+x-6}{|x-2|}$. Find $\\displaystyle\\lim_{x\\to2^+}g(x)$ and $\\displaystyle\\lim_{x\\to2^-}g(x)$. Does $\\displaystyle\\lim_{x\\to2}g(x)$ exist?",
		"back": "Factor: $x^2+x-6=(x+3)(x-2)$.\n\n$x>2$: $|x-2|=x-2$, so $g(x)=x+3\\to5$.\n\n$x<2$: $|x-2|=-(x-2)$, so $g(x)=-(x+3)\\to-5$.\n\nThe one-sided limits differ, so $\\lim_{x\\to2}g(x)$ does not exist.",
		"explanation": "$|x-2|$ is $x-2$ to the right of 2 and $-(x-2)$ to the left, so split into one-sided cases before cancelling.",
		"hint": "Left of $a$: $|x-a|=a-x$.",
		"sourceLocator": "Stewart §2.3, Exercise 49, p. 103",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796828390146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796828390146
	},
	{
		"id": "lab-card-13",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "$B(t)=\\begin{cases}4-\\tfrac12t & t<2\\\\ \\sqrt{t+c} & t\\ge2\\end{cases}$. Find $c$ so that $\\displaystyle\\lim_{t\\to2}B(t)$ exists.",
		"back": "Left limit: $4-\\tfrac12(2)=3$. Right limit: $\\sqrt{2+c}$.\n\nSet them equal: $\\sqrt{2+c}=3\\Rightarrow2+c=9\\Rightarrow c=7$.",
		"explanation": "The two-sided limit exists exactly when the one-sided limits are equal, so set them equal and solve for the constant.",
		"hint": "Plug $t=2$ into each formula.",
		"sourceLocator": "Stewart §2.3, Exercise 51, p. 103",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796828390146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796828390146
	},
	{
		"id": "lab-card-14",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{t\\to0}\\frac{\\sqrt{1+t}-\\sqrt{1-t}}{t}$.",
		"back": "Multiply top and bottom by $\\sqrt{1+t}+\\sqrt{1-t}$:\n$$\\frac{(1+t)-(1-t)}{t\\left(\\sqrt{1+t}+\\sqrt{1-t}\\right)}=\\frac{2}{\\sqrt{1+t}+\\sqrt{1-t}}$$\nAt $t=0$: $\\dfrac{2}{1+1}=1$.",
		"explanation": "$(\\sqrt A-\\sqrt B)(\\sqrt A+\\sqrt B)=A-B$ removes the roots and exposes the factor $t$ that cancels.",
		"hint": "$(1+t)-(1-t)=2t$, not $0$.",
		"sourceLocator": "Stewart §2.3, Exercise 25, p. 103",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796828390146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796828390146
	},
	{
		"id": "lab-card-15",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to5}\\frac{x^2-5x+6}{x-5}$.",
		"back": "Numerator $\\to25-25+6=6$; denominator $\\to0$. This is nonzero$/0$, not $0/0$.\n\n$x\\to5^+$: $6/0^+\\to+\\infty$. $\\quad x\\to5^-$: $6/0^-\\to-\\infty$.\n\nThe limit does not exist.",
		"explanation": "Only $0/0$ calls for factoring. A nonzero number over something approaching 0 blows up; the sign of the denominator on each side decides $+\\infty$ or $-\\infty$.",
		"hint": "Compare Exercise 11: $\\frac{x^2-6x+5}{x-5}=x-1\\to4$.",
		"sourceLocator": "Stewart §2.3, Exercise 13, p. 102",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796828390146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796828390146
	},
	{
		"id": "lab-card-16",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "$f(x)=\\begin{cases}1+x & x<-1\\\\ x^2 & -1\\le x<1\\\\ 2-x & x\\ge1\\end{cases}$. For which $a$ does $\\displaystyle\\lim_{x\\to a}f(x)$ exist?",
		"back": "Inside each piece $f$ is a polynomial, so only the break points matter.\n\n$a=-1$: left $1+(-1)=0$, right $(-1)^2=1$. Different, so no limit.\n\n$a=1$: left $1^2=1$, right $2-1=1$. Equal, so the limit is 1.\n\nThe limit exists for every $a\\ne-1$.",
		"explanation": "Away from break points the limit is the function value; at a break point compare the one-sided limits.",
		"hint": "Sketch the three pieces and look for a gap.",
		"sourceLocator": "Stewart §2.2, Exercise 11, p. 93",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796828390146,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796828390146
	},
	{
		"id": "lab-card-17",
		"unitId": "lab-computing-limits",
		"kind": "basic",
		"front": "For $x<a$, what is $|x-a|$ without bars, and why isn't it negative?",
		"back": "$|x-a|=-(x-a)=a-x$. For $x<a$, $x-a$ is already negative, so the minus sign in front makes it positive.",
		"explanation": "From $x<a$, subtract $a$ from both sides to get $x-a<0$. The absolute value of a negative number $u$ is $-u$.",
		"hint": "$x=2.9$, $a=3$: $x-3=-0.1$, so $-(x-3)=0.1=|-0.1|$.",
		"sourceLocator": "Stewart §2.3, Examples 7–8",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796986218086,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796986218086
	},
	{
		"id": "lab-card-18",
		"unitId": "lab-computing-limits",
		"kind": "cloze",
		"front": "$|x-3| = $ {{$-(x-3)$}} when $x<3$, and $|x-3| = $ {{$x-3$}} when $x\\ge 3$.",
		"back": "Left of 3: $-(x-3)$. Right of 3: $x-3$.",
		"explanation": "Split where the inside is 0. Flip the sign where the inside is negative, and leave it alone where it is positive.",
		"hint": "",
		"sourceLocator": "Stewart §2.3, Example 7",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796986218086,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796986218086
	},
	{
		"id": "lab-card-19",
		"unitId": "lab-computing-limits",
		"kind": "explain",
		"front": "For $x<a$, simplify $\\dfrac{(x-a)\\,Q(x)}{|x-a|}$. What happens to the minus sign when you cancel?",
		"back": "For $x<a$, $|x-a|=(-1)(x-a)$. Only $(x-a)$ cancels. The $-1$ stays, so the result is $-Q(x)$.",
		"explanation": "A minus in front of parentheses means multiplying by $-1$, which is a separate factor with no partner on top. Check: $|x-a|>0$, so the quotient has the sign of the numerator.",
		"hint": "$\\dfrac{(x-3)(x+3)}{-(x-3)}=-(x+3)\\to-6$ as $x\\to3^-$, not $+6$.",
		"sourceLocator": "Stewart §2.3, Example 7, p. 99",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796987985407,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796987985407
	},
	{
		"id": "lab-card-20",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "$f(x)=\\begin{cases}x^2-2x+3 & x\\le1\\\\ 2+\\cos(\\pi x) & x>1\\end{cases}$. Find $f(1)$ and $\\displaystyle\\lim_{x\\to1}f(x)$.",
		"back": "$f(1)=1-2+3=2$.\n\nLeft: $\\displaystyle\\lim_{x\\to1^-}f(x)=2$.\n\nRight: $\\displaystyle\\lim_{x\\to1^+}(2+\\cos\\pi x)=2+\\cos\\pi=2-1=1$.\n\nLeft $\\ne$ right, so $\\displaystyle\\lim_{x\\to1}f(x)$ does not exist.",
		"explanation": "",
		"hint": "$\\cos\\pi=-1$.",
		"sourceLocator": "Quiz 2 key, Part II #1",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796990766016,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796990766016
	},
	{
		"id": "lab-card-21",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{t\\to-2}\\frac{t^4-2}{2t^2-3t+2}$ and name the Limit Laws that justify each step.",
		"back": "Denominator first: $2(-2)^2-3(-2)+2=16\\ne0$, so the Quotient Law applies:\n$$\\lim_{t\\to-2}\\frac{t^4-2}{2t^2-3t+2}=\\frac{\\lim_{t\\to-2}(t^4-2)}{\\lim_{t\\to-2}(2t^2-3t+2)}$$\nDifference, Sum, Constant Multiple, and Power Laws, with $\\lim_{t\\to-2}t=-2$:\n$$=\\frac{(-2)^4-2}{2(-2)^2-3(-2)+2}=\\frac{14}{16}=\\frac78$$",
		"explanation": "For polynomials and rational functions defined at $a$, the laws together amount to direct substitution (Stewart §2.3, Direct Substitution Property). The only check is that the denominator's limit is not 0.",
		"hint": "Check the denominator first. If its limit is 0, the Quotient Law is off the table.",
		"sourceLocator": "Stewart §2.3, Limit Laws pp. 95–98; Exercise 5, p. 102",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796991265263,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796991265263
	},
	{
		"id": "lab-card-22",
		"unitId": "lab-computing-limits",
		"kind": "cloze",
		"front": "The Quotient Law $\\displaystyle\\lim_{x\\to a}\\frac{f(x)}{g(x)}=\\frac{\\lim_{x\\to a}f(x)}{\\lim_{x\\to a}g(x)}$ holds only if {{$\\lim_{x\\to a}g(x)\\ne0$}}.",
		"back": "$\\lim_{x\\to a}g(x)\\ne0$ (and both limits exist)",
		"explanation": "When the denominator's limit is 0, you must factor, rationalize, or check one-sided limits instead (2.3 #11–13).",
		"hint": "$\\frac{x^2-6x+5}{x-5}$ at $x=5$: the denominator's limit is 0, so factor first.",
		"sourceLocator": "Stewart §2.3, Limit Law 5, p. 96",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796991265263,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796991265263
	},
	{
		"id": "lab-card-23",
		"unitId": "lab-computing-limits",
		"kind": "problem",
		"front": "Evaluate $\\displaystyle\\lim_{x\\to0^+}\\sqrt{x}\\,e^{\\sin(\\pi/x)}$.",
		"back": "$-1\\le\\sin(\\pi/x)\\le1\\Rightarrow e^{-1}\\le e^{\\sin(\\pi/x)}\\le e$. Multiply by $\\sqrt x\\ge0$: $\\frac{\\sqrt x}{e}\\le\\sqrt x\\,e^{\\sin(\\pi/x)}\\le e\\sqrt x$. Both bounds $\\to0$, so the limit is $0$ (Squeeze).",
		"explanation": "$e^u$ is increasing, so applying it keeps the inequalities in order. The bounds $e^{\\pm1}$ cap the wild factor, and the $\\sqrt x$ in front sends everything to $0$.",
		"hint": "First bound the wild factor, then multiply by what goes to 0.",
		"sourceLocator": "Stewart §2.3, Squeeze Theorem, pp. 101–102",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796992147565,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796992147565
	},
	{
		"id": "lab-card-24",
		"unitId": "lab-computing-limits",
		"kind": "explain",
		"front": "Substituting into $\\dfrac{x-4}{(x+1)(x-1)}$ at $x=-1$ gives nonzero$/0$. Why can't you drop the $(x+1)$ and plug in the rest?",
		"back": "You can only cancel a factor that is on top and bottom (the $0/0$ case). Here $(x+1)\\to0$ stays and makes the quotient blow up: the limit is $\\pm\\infty$, decided by a sign check on each side.",
		"explanation": "Dividing by a number shrinking to 0 makes the quotient unbounded. Dropping $(x+1)$ replaces a tiny number like $0.01$ with $1$.",
		"hint": "At $x=-0.99$: $\\frac{-4.99}{(0.01)(-1.99)}\\approx+251$.",
		"sourceLocator": "Stewart §2.2, Infinite Limits, pp. 88–91",
		"provenance": null,
		"memory": {
			"phase": "new",
			"stability": 0.0,
			"difficulty": 0.0,
			"due": 1796992147565,
			"lastReview": null,
			"reps": 0,
			"lapses": 0,
			"stabilityFast": 0.0,
			"model": 7
		},
		"suspended": false,
		"leech": false,
		"origin": "agent",
		"createdAt": 1796992147565
	}
];

/** his graded answers on its goals (Insights.weakObjectives) */
export const SCORES: WeakObjective[] = [
	{
		"unitId": "lab-computing-limits",
		"objective": "Apply the Squeeze Theorem (e.g. x^2 sin(1/x))",
		"score": 0.0,
		"attempts": 1
	},
	{
		"unitId": "lab-computing-limits",
		"objective": "Identify infinite limits and vertical asymptotes",
		"score": 0.0,
		"attempts": 1
	},
	{
		"unitId": "lab-computing-limits",
		"objective": "Evaluate limits of piecewise and absolute-value functions using one-sided limits",
		"score": 0.125,
		"attempts": 2
	},
	{
		"unitId": "lab-computing-limits",
		"objective": "Evaluate limits algebraically by factoring, rationalizing, or simplifying 0/0 forms",
		"score": 0.6,
		"attempts": 2
	},
	{
		"unitId": "lab-computing-limits",
		"objective": "Read one-sided and two-sided limits from a graph and decide whether a limit exists",
		"score": 1.0,
		"attempts": 2
	}
];

/** where it sits on the map, and the pages it comes from */
export const NEEDS: string[] = [];
export const UNLOCKS: string[] = [
	"Continuity and the Intermediate Value Theorem",
	"Limits at infinity and asymptotes"
];
export const REFS: { name: string; locator: string }[] = [
	{
		"name": "Stewart-Calculus-Early-Transcendentals.pdf",
		"locator": "Stewart §2.2 The Limit of a Function, pp. 83–91; assigned Exercises 5, 7 (p. 92), 10–12 (p. 93)"
	},
	{
		"name": "Stewart-Calculus-Early-Transcendentals.pdf",
		"locator": "Stewart §2.3 Calculating Limits Using the Limit Laws, pp. 95–102 (Squeeze Theorem and Example 11, pp. 101–102); assigned Exercises 3–5, 11–13, 17 (p. 102), 19, 21, 25, 49, 51 (p. 103)"
	},
	{
		"name": "1000027401.jpeg",
		"locator": "Quiz 2 key (right sheet): Part I #3 limits from a graph; Part II #1 piecewise limit at x=1"
	}
];

const parsed = parseNotes(NOTES.detailed);
if (!parsed.ok) throw new Error(parsed.error);
/** the Detailed notes, parsed as the page parses them */
export const PARSED: Notes = parsed.notes;
const sum = parseNotes(NOTES.summary);
export const SUMMARY: Notes = sum.ok ? sum.notes : PARSED;

/** the line under the title, each goal's row and the one next step, worked out the way the page (or the lab) does */
export const ABOUT = aboutLine(UNIT, false);
export const GOALS = goalRows(UNIT.objectives, PARSED.parts, SCORES, UNIT.id);
/** he said he knows it and it isn't proven: the page's "knew it" chip; no lesson started on it */
export const KNEW_IT = UNIT.prior?.level === 'known' && !UNIT.testedOut && UNIT.masteredAt === null;
export const NEXT = nextStep({ due: STATE.cardsDue, level: LEVEL, started: false, knewIt: KNEW_IT, proven: false, cards: true });
const need = needs(LEVEL);
/** what the next level still needs, short ("3 more right to Level 1") and as the staircase says it */
export const LEVEL_SHORT = `${need.rights} more right to Level ${LEVEL.level + 1}`;
export const LEVEL_LINE = `To Level ${LEVEL.level + 1}: ${need.rights} more right${need.memory ? ', 1 of them from memory' : ''}`;

/** the course store the real components read: the unit, its level and its cards already in place, so nothing loads */
export const STORE = new CourseStore(COURSE.id);
STORE.graph.value = { course: COURSE, sources: [], units: [UNIT], prereqs: [], states: [STATE], readiness: { ready: 0, unitsTotal: 1, unitsStrong: 0, units: [] }, chats: [] };
STORE.levels.value = [LEVEL];
const cards = new Resource<Card[]>(() => Promise.resolve(CARDS));
cards.value = CARDS;
STORE.cards.set(UNIT.id, cards);
