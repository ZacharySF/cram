/* People for the accounts, friends and sharing mocks. `tone` is a CSS colour for avatars and dots. */

export type Person = { id: string; name: string; initials: string; school: string; major: string; tone: string; studying: string; streak: number };

export const ME: Person = { id: 'me', name: 'Zachary Stubbs', initials: 'ZS', school: 'Texas A&M Galveston', major: 'Ocean Engineering', tone: 'oklch(0.72 0.15 32)', studying: 'MATH 251', streak: 6 };

export const FRIENDS: Person[] = [
	{ id: 'priya', name: 'Priya Raman', initials: 'PR', school: 'Texas A&M Galveston', major: 'Marine Biology', tone: 'oklch(0.78 0.09 228)', studying: 'ECEN 214', streak: 12 },
	{ id: 'marcus', name: 'Marcus Lee', initials: 'ML', school: 'Texas A&M Galveston', major: 'Ocean Engineering', tone: 'oklch(0.8 0.1 178)', studying: 'MATH 251', streak: 3 },
	{ id: 'ana', name: 'Ana Torres', initials: 'AT', school: 'Texas A&M', major: 'Chemistry', tone: 'oklch(0.83 0.11 68)', studying: 'CHEM 107', streak: 21 },
	{ id: 'jordan', name: 'Jordan Kim', initials: 'JK', school: 'Texas A&M Galveston', major: 'Maritime Admin', tone: 'oklch(0.75 0.12 300)', studying: 'STAT 211', streak: 0 }
];

export const REQUESTS: Person[] = [
	{ id: 'sam', name: 'Sam Ortiz', initials: 'SO', school: 'Texas A&M Galveston', major: 'Ocean Engineering', tone: 'oklch(0.7 0.13 140)', studying: 'MATH 251', streak: 2 }
];

export type Visibility = 'private' | 'friends' | 'public';

export type ProfileCourse = { code: string; title: string; units: number; visibility: Visibility; similarTo?: string; overlap?: number; owner: string };

/** Your courses as your profile lists them. */
export const MY_COURSES: ProfileCourse[] = [
	{ code: 'MATH 251', title: 'Engineering Mathematics III', units: 13, visibility: 'friends', owner: 'me' },
	{ code: 'ECEN 214', title: 'Electrical Circuit Theory', units: 9, visibility: 'public', owner: 'me' },
	{ code: 'CHEM 107', title: 'General Chemistry', units: 11, visibility: 'private', owner: 'me' }
];

/** Marcus's courses as you see them on his profile; `similarTo` names your matching course. */
export const MARCUS_COURSES: ProfileCourse[] = [
	{ code: 'MATH 251', title: 'Calc III with Dr. Ruiz', units: 14, visibility: 'public', similarTo: 'MATH 251', overlap: 0.82, owner: 'marcus' },
	{ code: 'PHYS 208', title: 'Electricity & Magnetism', units: 12, visibility: 'public', similarTo: 'ECEN 214', overlap: 0.41, owner: 'marcus' },
	{ code: 'OCEN 205', title: 'Ocean Engineering Statics', units: 10, visibility: 'friends', owner: 'marcus' },
	{ code: 'ENGL 210', title: 'Technical Writing', units: 6, visibility: 'public', owner: 'marcus' }
];

/** A course Priya shared with you. */
export const SHARED = { from: 'priya', code: 'ECEN 214', title: 'Electrical Circuit Theory', units: 9, cards: 142, sources: 6, note: 'Made this from Dr. Patel’s slides, good luck on the final!' };
