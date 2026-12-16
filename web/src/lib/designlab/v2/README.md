# Design lab: adding a section

`/design-lab` (dev server only: `pnpm dev`) is where Zachary picks between options by clicking. Every click is saved
to `<data dir>/design-lab/responses.json` through `PUT /api/lab/responses`, so whoever reads his answers just reads
that file. The earlier rounds stay at `/design-lab/earlier`.

## The rule

Little text, one decision per question. A title, one short `ask` sentence, and options whose `why` is one line. Let
the mock or the explanation do the talking.

## File layout

One folder per section; nothing else to edit. The lab finds every `labs/<id>/index.ts` by itself, so sections written
at the same time never touch the same file.

```
web/src/lib/designlab/v2/labs/<section-id>/
  index.ts          default-exports a LabSection
  SomeMock.svelte   previews and diagrams, as many as you need
```

The folder name is the section id (letters, digits, dashes). Ids starting with `_` are samples
(`_sample-visual`, `_sample-system`); they disappear once any real section exists. Read them as working examples.

## The types (`types.ts`)

```ts
LabSection  { id, title, blurb /* one line */, order /* low first */, questions: LabQuestion[] }
LabQuestion { id, title, ask /* one sentence: what to pick */, multi? /* may pick several = mix */,
              layout?: 'grid' | 'wide' | 'full', canvas?: { width, height }, options: LabOption[] }
LabOption   { id /* A, B, C… */, name, why? /* one line */, recommended?,
              preview?: Component, props?: Record<string, unknown>,
              explain?: { how: string[] /* ≤ 4 steps */, good: string[], bad: string[], cost?: string },
              diagram?: Component }
```

- Visual options: give a `preview`. System-design options: give `explain` (and a `diagram` if a drawing helps); the
  card shows How it works, Good, Not so good, Cost and a Recommended badge. One option may carry both.
- `props` go to the `preview` and the `diagram`, so one mock can draw every option of a question.
- Answers are stored under `<section id>/<question id>`, so never rename an id once he has answered it.
- Mistakes (id not matching the folder, repeated ids, fewer than two options, an option with nothing to show, more
  than four steps) are listed in red at the top of the page.

## Minimal example

```ts
// labs/home/index.ts
import type { LabSection } from '../../types.ts';
import HomeMock from './HomeMock.svelte';

const section: LabSection = {
	id: 'home',
	title: 'Home',
	blurb: 'The first screen after opening CRAM.',
	order: 10,
	questions: [
		{
			id: 'layout',
			title: 'Layout',
			ask: 'Which home do you want to open to?',
			canvas: { width: 1400, height: 900 },
			options: [
				{ id: 'A', name: 'One list', why: 'Everything due, in one column.', preview: HomeMock, props: { variant: 'list' } },
				{ id: 'B', name: 'Course tiles', why: 'A tile per course.', preview: HomeMock, props: { variant: 'tiles' }, recommended: true }
			]
		},
		{
			id: 'sync',
			title: 'Where progress lives',
			ask: 'Which way should progress reach your other computer?',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'This computer only',
					explain: { how: ['Everything stays in one folder here.'], good: ['Nothing to set up.'], bad: ['No second computer.'], cost: 'Free.' }
				},
				{
					id: 'B',
					name: 'Share service',
					explain: { how: ['CRAM sends changes to the share service.', 'The other computer pulls them.'], good: ['Works anywhere.'], bad: ['Needs the internet.'] }
				}
			]
		}
	]
};

export default section;
```

## Previews

- A preview is a self-contained mock: its own fake data inside the component, no API calls, no stores from the app,
  no global CSS. Use the `--dx-*` variables to look like CRAM.
- It is drawn twice: small in the card (a picture: no clicks, no focus) and large in "Look closer" (live, so hover
  and clicks inside it work there).
- Sizing: without `canvas` the mock fills a box the card's width and a fixed height (`grid` 300px, `wide` 460px,
  `full` the window less about 330px), and "Look closer" a box nearly the whole window. Fill it with
  `block-size: 100%` and lay out fluidly. With `canvas: { width, height }` (say 1400 × 900 for a whole screen) the
  mock is laid out at exactly that size and scaled to fit the box, so it looks the same everywhere.
- Give a `canvas` whenever he may pin comments on details: pins are placed as fractions of the drawn canvas, so they
  land on the same spot in the card and in "Look closer". Without one they are fractions of the box, which changes
  shape between the two.
- `layout`: `grid` (default) puts cards side by side, about two per row; use `wide` for big screens or long
  explanations, `full` when one option should fill the window.

## What the page does for you

Picking (single, or several when `multi`), "None of these, show me more", a one-line note per question, comments
(below), "Look closer" (with its own Pick button), keys (a letter picks, ↑ ↓ move between questions, ← → between
options, Shift C turns Comment mode on and off), progress per section, "Next unanswered", "I'm done" with a summary,
and saving. A section only describes its questions.

## Comments

He can comment on anything without leaving the lab:

- **Pins**: in Comment mode (the top bar button or Shift C), or with Alt held at any time, a click on an option's
  preview (its explanation when it has no preview), in the card or in "Look closer", drops a numbered pin there with
  a short text. Hovering a pin shows it; clicking one edits or deletes it. A pin never picks.
- **On an option**: "Comment on B" under each card opens one line for that option as a whole.

A comment counts as answering the question. Each answer in `responses.json` carries them:

```json
"home/layout": {
  "picked": ["A"], "note": "", "more": false, "at": 1797445508148,
  "comments": [
    { "option": "B", "x": 0.3, "y": 0.2, "text": "make this bolder", "at": 1797445453784 },
    { "option": "A", "x": null, "y": null, "text": "close, but too pale", "at": 1797445453970 }
  ]
}
```

- `x`, `y` set: a pin on option `option`, as fractions of its preview (0,0 the top left, 1,1 the bottom right; of the
  drawn `canvas` when the question has one, else of the box; of the explanation when the option has no preview).
  Pins are numbered 1, 2, 3… across the question in the order they appear in `comments`; the summary calls them
  "Pin 1 on B, near the top left".
- `x`, `y` null: a comment on option `option` as a whole (at most one per option); `option` null would be about the
  question as a whole (the lab writes those as `note` instead).
- `at` is when it was written or last edited. Answers saved before comments existed have no `comments` field.
