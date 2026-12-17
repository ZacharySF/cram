import { redirect, type Load } from '@sveltejs/kit';

/** Plan and Insights are one page now: Exam prep. Old links land there. */
export const load: Load = ({ params }) => {
	redirect(307, `/c/${params.id}/progress`);
};
