/** Types for cram-mark.mjs, a copy of brand/cram-mark.mjs (the reference drawing of the mark; it defines <cram-mark>). */
export type MarkVariant = 'mark' | 'tile';
export type MarkScheme = 'dark' | 'light' | 'mono-white' | 'mono-ink';

export interface CramMarkElement extends HTMLElement {
	/** 0 to 1; 1 is the mark at rest. Setting it freezes the drawing there. */
	progress: number;
	/** null follows prefers-reduced-motion; true or false overrides it */
	reducedMotion: boolean | null;
	/** three colours in place of the scheme's, solid C to the end of the dissolve; null keeps the scheme's */
	stops: readonly string[] | null;
	/** the exam dot's colour in place of the scheme's; null keeps the scheme's */
	dot: string | null;
	/** Plays the mark from the start; resolves when it rests. Reduced motion jumps to the end. */
	play(): Promise<void>;
}

declare const CramMark: {
	DURATION: number;
	drawMark(ctx: CanvasRenderingContext2D, o: { variant?: MarkVariant; scheme?: MarkScheme; px: number; x?: number; y?: number; p?: number; tile?: boolean; stops?: readonly string[]; dot?: string }): void;
	svgMark(o: { variant?: MarkVariant; scheme?: MarkScheme; px: number; p?: number; tile?: boolean; stops?: readonly string[]; dot?: string }): string;
};
export default CramMark;
