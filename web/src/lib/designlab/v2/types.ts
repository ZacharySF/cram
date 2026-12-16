/*
 * The design lab's section API (README.md beside this file). A section is a folder `labs/<section-id>/` whose
 * `index.ts` default-exports a `LabSection`; sections.ts finds them all, so there is no central list.
 */
import type { Component } from 'svelte';

/** One area of the lab, in the sticky list: a handful of questions about one thing. */
export type LabSection = {
	/** The folder name; letters, digits and dashes. Ids starting with `_` are samples, hidden once a real one exists. */
	id: string;
	title: string;
	/** One line under the title. */
	blurb: string;
	/** Where it sits in the list, low first. */
	order: number;
	questions: LabQuestion[];
};

/** One decision: pick one option (or several when `multi`). */
export type LabQuestion = {
	/** Unique in its section; the answer is stored under `<section id>/<question id>`. */
	id: string;
	title: string;
	/** One short sentence: what to pick. */
	ask: string;
	/** May pick several, which means "mix these". */
	multi?: boolean;
	/** How the option cards sit: `grid` side by side (default), `wide` one per row, `full` one per row as tall as the window. */
	layout?: 'grid' | 'wide' | 'full';
	/**
	 * The size the previews are laid out at, scaled down to fit their card (and up to fit "Look closer"). Leave it
	 * out and a preview fills its frame at the frame's own size instead.
	 */
	canvas?: { width: number; height: number };
	options: LabOption[];
};

/** How a system-design option works, in plain words. */
export type LabExplain = {
	/** At most 4 short steps. */
	how: string[];
	good: string[];
	bad: string[];
	/** Time, money, effort or speed: what it costs. */
	cost?: string;
};

/** One answer to pick. Give it a `preview` (visual), an `explain` (system design), or both. */
export type LabOption = {
	/** A, B, C… The letter key picks it. */
	id: string;
	name: string;
	/** One line. */
	why?: string;
	recommended?: boolean;
	/** A live Svelte mock with its own fake data, drawn in the card and large in "Look closer". */
	preview?: Component<any>;
	/** Passed to `preview` (and `diagram`). */
	props?: Record<string, unknown>;
	explain?: LabExplain;
	/** A small drawing of how it works, shown above the explanation. */
	diagram?: Component<any>;
};
