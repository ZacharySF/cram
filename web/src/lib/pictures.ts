/**
 * Pictures put in a chat message: screenshots of homework, textbook pages, phone photos of handwritten work. Before
 * they leave the browser each is drawn through a canvas: scaled to at most `MAX_SIDE` on its longest side and
 * re-encoded, which also drops what the file carried besides pixels (EXIF, GPS, the camera). The server checks them
 * again (crates/cram-server/src/chat_images.rs).
 */

/** Pictures in one message (the server's cap too). */
export const MAX_PICTURES = 6;
/** The longest side a picture keeps. */
export const MAX_SIDE = 2000;
/** WebP/JPEG quality. */
export const QUALITY = 0.85;

/** The size a picture is drawn at: its longest side at most `max`, proportions kept, never enlarged. */
export function fitSize(width: number, height: number, max = MAX_SIDE): { width: number; height: number } {
	if (!(width > 0 && height > 0)) return { width: 0, height: 0 };
	const scale = Math.min(1, max / Math.max(width, height));
	return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The pictures among pasted, dropped or picked files (anything the browser calls an image). */
export function picturesIn(files: Iterable<File> | ArrayLike<File> | null | undefined): File[] {
	return files ? Array.from(files).filter((f) => f.type.startsWith('image/')) : [];
}

/** How many more pictures fit next to `have` of them, and whether some of `adding` were left out. */
export function room(have: number, adding: number): { take: number; dropped: boolean } {
	const take = Math.max(0, Math.min(adding, MAX_PICTURES - have));
	return { take, dropped: take < adding };
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
	const { promise, resolve } = Promise.withResolvers<Blob | null>();
	canvas.toBlob(resolve, type, QUALITY);
	return promise;
}

/**
 * The picture scaled and re-encoded: WebP where the browser writes it, else JPEG on white (JPEG has no
 * transparency). Rejects when the browser can't read the file.
 */
export async function prepare(file: Blob): Promise<Blob> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
		throw new Error('CRAM can’t read that picture. Try a PNG, JPEG or screenshot.');
	});
	try {
		const { width, height } = fitSize(bitmap.width, bitmap.height);
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const g = canvas.getContext('2d');
		if (!g) throw new Error('This browser can’t draw pictures.');
		g.drawImage(bitmap, 0, 0, width, height);
		const webp = await encode(canvas, 'image/webp');
		if (webp?.type === 'image/webp') return webp;
		// Safari writes PNG when asked for WebP: JPEG instead, its transparent parts on white
		g.globalCompositeOperation = 'destination-over';
		g.fillStyle = '#fff';
		g.fillRect(0, 0, width, height);
		const jpeg = await encode(canvas, 'image/jpeg');
		if (!jpeg) throw new Error('This browser couldn’t save the picture.');
		return jpeg;
	} finally {
		bitmap.close();
	}
}
