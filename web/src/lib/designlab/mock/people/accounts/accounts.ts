/* Extra data for the sign-in, profile and friends mocks (q14–q16), on top of people.ts. */
import { FRIENDS, REQUESTS, type Person } from '../people.ts';

export const MARCUS: Person = FRIENDS.find((p) => p.id === 'marcus')!;
export const SAM: Person = REQUESTS[0];

export const firstName = (p: Person) => p.name.split(' ')[0];

/** The last seven days ending today (Tue Dec 8): six studied in a row, the streak on your profile. */
export const WEEK: { day: string; mins: number }[] = [
	{ day: 'Wed', mins: 0 },
	{ day: 'Thu', mins: 25 },
	{ day: 'Fri', mins: 40 },
	{ day: 'Sat', mins: 15 },
	{ day: 'Sun', mins: 30 },
	{ day: 'Mon', mins: 50 },
	{ day: 'Today', mins: 20 }
];

/** What you studied this week, for the Activity peek. */
export const STUDIED = ['MATH 251', 'ECEN 214'];

/** Friends in MATH 251 as the course page shows them: mastered units of their own copy. */
export const ALSO_STUDYING: { person: Person; course: string; mastered: number; units: number; when: string }[] = [
	{ person: MARCUS, course: 'Calc III with Dr. Ruiz', mastered: 9, units: 14, when: 'Studying now' },
	{ person: SAM, course: 'Engineering Mathematics III', mastered: 2, units: 13, when: 'Yesterday' }
];
