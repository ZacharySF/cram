/**
 * Calm mode's words: the same facts without countdowns or scolding. Each line takes `calm` and says it the usual way
 * when it is off. Clocks (a block's timer, a break's countdown, how long a quiz has been written) are simply not
 * drawn in calm mode; their places check `comfort.calm` themselves. See docs/architecture.md § "Comfort".
 */
import { daysUntil, shortDate, date } from '../format.ts';

/** "Final in 47 days", or calm "Final Feb 1". Today is a fact in both; a past exam says when it was. */
export function examLine({ label, examAt, calm, now = Date.now() }: { label: string; examAt: number; calm: boolean; now?: number }): string {
	const days = daysUntil(examAt, now);
	if (days < 0) return `${label} was ${date(examAt)}`;
	if (days === 0) return `${label} today`;
	return calm ? `${label} ${shortDate(examAt)}` : `${label} in ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** What a wrong answer is called. */
export function verdictWord(right: boolean, calm: boolean): string {
	return right ? 'Right' : calm ? 'Not yet' : 'Not quite';
}

/** The roadmap's stop for days that slipped or ran early: its word and the line under it. */
export function paceStop(pace: 'behind' | 'ahead', units: number, calm: boolean): { word: string; sub: string } {
	if (pace === 'ahead') return { word: `${units} early`, sub: 'rest moved up' };
	return calm ? { word: `${units} carried`, sub: 'into the days ahead' } : { word: `Missed ${units}`, sub: 'moved ahead' };
}

/** A practice quiz's result line, under or over the pass mark. */
export function quizOutcome(passed: boolean, calm: boolean): string {
	if (passed) return 'Above the pass mark.';
	return calm ? 'A practice round. The ones below are worth another look.' : 'Below the pass mark this time. The misses below show where.';
}
