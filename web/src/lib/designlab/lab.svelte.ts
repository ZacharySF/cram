import { lookById, LOOKS, type Look } from './looks.ts';

/* The Rika theme every Rika-derived mock draws in. Kept in this browser; `?look=<id>` wins, for screenshots. */
const KEY = 'cram.designlab.look';

function saved(): string {
	const asked = new URLSearchParams(window.location.search).get('look');
	const id = asked ?? localStorage.getItem(KEY) ?? LOOKS[0].id;
	return lookById(id).id;
}

class LabState {
	lookId = $state(saved());
	get look(): Look {
		return lookById(this.lookId);
	}
	setLook(id: string) {
		this.lookId = id;
		localStorage.setItem(KEY, id);
	}
}

export const lab = new LabState();
