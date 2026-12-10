/** Types for cram-mark.mjs, a copy of brand/cram-mark.mjs (the reference drawing of the mark; it defines <cram-mark>). */
export type MarkVariant = 'mark' | 'tile';
export type MarkScheme = 'dark' | 'light' | 'mono-white' | 'mono-ink';

export interface CramMarkElement extends HTMLElement {
	/** 0 to 1; 1 is the mark at rest. Setting it freezes the drawing there. */
	progress: number;
	/** null follows prefers-reduced-motion; true or false overrides it */
	reducedMotion: boolean | null;
	/** Plays the mark from the start; resolves when it rests. Reduced motion jumps to the end. */
	play(): Promise<void>;
}

declare const CramMark: {
	DURATION: number;
	drawMark(ctx: CanvasRenderingContext2D, o: { variant?: MarkVariant; scheme?: MarkScheme; px: number; x?: number; y?: number; p?: number; tile?: boolean }): void;
};
export default CramMark;
