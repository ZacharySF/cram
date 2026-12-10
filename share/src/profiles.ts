// Courses people list on their profile (`accounts/courses/<userId>.json`), each one a share they hold the edit token
// of. `accounts/listings/<shareId>.json` says whose profile a share is on, so taking the share down unlists it.

import { getDoc, updateDoc } from './docs';
import { HttpError } from './http';
import { tokenMatches } from './ids';
import { similarity } from './similar';
import { getMeta, isRemoved } from './store';
import { getUser, type User } from './users';

export type Visibility = 'private' | 'friends' | 'public';
const VISIBILITIES: Record<string, Visibility> = { private: 'private', friends: 'friends', public: 'public' };

interface Listing {
	shareId: string;
	code: string;
	title: string;
	units: number;
	visibility: Visibility;
	updatedAt: number;
	/** The share's module names at listing time, for similarity. */
	modules: string[];
}

export interface ProfileCourse extends Omit<Listing, 'modules'> {
	similarTo?: string;
	overlap?: number;
}

export interface Profile {
	id: string;
	name: string;
	picture: string;
	school: string;
	major: string;
	friends: number;
	isFriend: boolean;
	isMe: boolean;
	courses: ProfileCourse[];
}

interface Courses {
	courses: Record<string, Listing>;
}

const coursesKey = (userId: string) => `accounts/courses/${userId}.json`;
const listingKey = (shareId: string) => `accounts/listings/${shareId}.json`;
const emptyCourses = (): Courses => ({ courses: {} });

const publicCourse = ({ modules: _, ...course }: Listing): ProfileCourse => course;

async function listings(bucket: R2Bucket, userId: string): Promise<Listing[]> {
	return Object.values((await getDoc<Courses>(bucket, coursesKey(userId)))?.value.courses ?? {});
}

async function unlistFrom(bucket: R2Bucket, userId: string, shareId: string): Promise<void> {
	await updateDoc(bucket, coursesKey(userId), emptyCourses, (c) => {
		if (!(shareId in c.courses)) return undefined;
		const { [shareId]: _, ...courses } = c.courses;
		return { courses };
	});
}

/** The listing for a share, on whichever profile has it. */
export async function listingOf(bucket: R2Bucket, shareId: string): Promise<Listing | null> {
	const owner = await getDoc<{ userId: string }>(bucket, listingKey(shareId));
	if (!owner) return null;
	return (await getDoc<Courses>(bucket, coursesKey(owner.value.userId)))?.value.courses[shareId] ?? null;
}

function text(body: Record<string, unknown>, field: string, max: number, required: boolean): string {
	const value = body[field];
	if (typeof value !== 'string') throw new HttpError(400, `The course needs "${field}" as text.`);
	const trimmed = value.trim();
	if (required && !trimmed) throw new HttpError(400, `The course's ${field} can't be empty.`);
	if (trimmed.length > max) throw new HttpError(400, `Keep the course's ${field} under ${max} characters.`);
	return trimmed;
}

/** `PUT /v1/me/courses/:shareId { code, title, units, visibility }` with the share's edit token in `X-Share-Token`. */
export async function putListing(request: Request, bucket: R2Bucket, me: User, shareId: string, body: Record<string, unknown>): Promise<ProfileCourse> {
	const code = text(body, 'code', 40, false);
	const title = text(body, 'title', 200, true);
	const { units } = body;
	if (typeof units !== 'number' || !Number.isInteger(units) || units < 0 || units > 10_000) throw new HttpError(400, 'The course needs "units" as a whole number.');
	const visibility = typeof body.visibility === 'string' ? VISIBILITIES[body.visibility] : undefined;
	if (!visibility) throw new HttpError(400, 'Visibility is "private", "friends" or "public".');

	const token = request.headers.get('X-Share-Token');
	if (!token) throw new HttpError(401, 'Listing a course needs its share\'s edit token (X-Share-Token).');
	const stored = await getMeta(bucket, shareId);
	if (!stored) throw new HttpError(404, 'There is no share with that id.');
	if (!(await tokenMatches(token, stored.meta.tokenHash))) throw new HttpError(401, 'That edit token doesn\'t match this share.');
	if (isRemoved(stored.meta)) throw new HttpError(410, 'This share was removed, so it can\'t be listed.');

	const listing: Listing = { shareId, code, title, units, visibility, updatedAt: Date.now(), modules: stored.meta.manifest.modules.slice(0, 200) };
	// A share is on one profile: whoever holds its token and listed it last.
	const previous = await getDoc<{ userId: string }>(bucket, listingKey(shareId));
	if (previous && previous.value.userId !== me.id) await unlistFrom(bucket, previous.value.userId, shareId);
	await bucket.put(listingKey(shareId), JSON.stringify({ userId: me.id }), { httpMetadata: { contentType: 'application/json' } });
	await updateDoc(bucket, coursesKey(me.id), emptyCourses, (c) => ({ courses: { ...c.courses, [shareId]: listing } }));
	return publicCourse(listing);
}

/** `DELETE /v1/me/courses/:shareId`. */
export async function deleteListing(bucket: R2Bucket, me: User, shareId: string): Promise<void> {
	await unlistFrom(bucket, me.id, shareId);
	if ((await getDoc<{ userId: string }>(bucket, listingKey(shareId)))?.value.userId === me.id) await bucket.delete(listingKey(shareId));
}

/** A share was taken down: off whichever profile listed it. */
export async function unlistShare(bucket: R2Bucket, shareId: string): Promise<void> {
	const owner = await getDoc<{ userId: string }>(bucket, listingKey(shareId));
	if (!owner) return;
	await unlistFrom(bucket, owner.value.userId, shareId);
	await bucket.delete(listingKey(shareId));
}

/** Deleting an account: every course comes off the profile, and the shares stop pointing at it. */
export async function forgetListings(bucket: R2Bucket, userId: string): Promise<void> {
	for (const c of await listings(bucket, userId)) {
		if ((await getDoc<{ userId: string }>(bucket, listingKey(c.shareId)))?.value.userId === userId) await bucket.delete(listingKey(c.shareId));
	}
	await bucket.delete(coursesKey(userId));
}

/** `GET /v1/users/:id` as `viewer` sees it: only the courses its visibility lets them see, ones like theirs first. */
export async function profile(bucket: R2Bucket, viewer: User, id: string, friends: Record<string, number>): Promise<Profile> {
	const user = id === viewer.id ? viewer : await getUser(bucket, id);
	if (!user) throw new HttpError(404, 'There is no one with that id.');
	const isMe = user.id === viewer.id;
	const isFriend = !isMe && friends[viewer.id] !== undefined;
	const shown = (await listings(bucket, user.id)).filter((c) => c.visibility === 'public' || (c.visibility === 'friends' && (isFriend || isMe)) || isMe);
	const mine = isMe ? [] : await listings(bucket, viewer.id);
	const courses = shown
		.map((c) => ({ course: publicCourse(c), similar: isMe ? null : similarity(c, mine) }))
		.sort((a, b) => (b.similar?.overlap ?? -1) - (a.similar?.overlap ?? -1) || b.course.updatedAt - a.course.updatedAt)
		.map(({ course, similar }) => (similar ? { ...course, ...similar } : course));
	return {
		id: user.id,
		name: user.name,
		picture: user.picture,
		school: user.school,
		major: user.major,
		friends: Object.keys(friends).length,
		isFriend,
		isMe,
		courses,
	};
}
