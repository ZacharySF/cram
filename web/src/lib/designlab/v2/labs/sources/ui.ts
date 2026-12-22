// What is open, pointed at or picked on one drawn Sources page, shared by its parts. Each Page makes its own, so two
// previews never move each other's menus.
import { getContext, setContext } from 'svelte';

export type Ui = {
	/** the source whose ⋯ menu is open */
	menu: string | null;
	/** the source whose row is open (rows that open on click) */
	open: string | null;
	/** the source drawn as pointed at, so a picture shows what hover does */
	hover: string | null;
	/** the run of photos folded into one row is open */
	stack: boolean;
	/** sources flagged as a priority */
	prio: string[];
	/** the Add menu, the Rebuild pop-over or fold, the Add sheet */
	addMenu: boolean;
	pop: boolean;
	sheet: boolean;
	/** files are being dragged over the page */
	drag: boolean;
	/** the page's tab, and the Add card's tab */
	tab: 'list' | 'add' | 'map';
	addTab: 'files' | 'link' | 'text';
	effort: 'low' | 'medium' | 'normal' | 'extraHigh' | 'max';
};

const KEY = Symbol('sources-ui');
export const setUi = (ui: Ui) => setContext(KEY, ui);
export const getUi = () => getContext<Ui>(KEY);
