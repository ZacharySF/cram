import type { MockCourse } from '../data.ts';

/** "Exam 2 · Dec 20 · 12 days", or the course's own words when it has no exam date. */
export const examLine = (c: MockCourse): string => (c.daysLeft === null ? c.exam : `${c.exam} · ${c.daysLeft} days`);
