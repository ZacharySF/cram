import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** The Tutor page is gone: chats live in the dock. Old links (and `?chat=`) open the course with its dock. */
export const load: PageLoad = ({ params, url }) => {
	const chat = url.searchParams.get('chat');
	redirect(307, `/c/${params.id}?dock=1${chat ? `&chat=${encodeURIComponent(chat)}` : ''}`);
};
