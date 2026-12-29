function leftRotate(value: number, shift: number): number {
	return (value << shift) | (value >>> (32 - shift));
}

function toHex(bytes: Iterable<number>): string {
	let hex = "";
	for (const byte of bytes) {
		hex += byte.toString(16).padStart(2, "0");
	}
	return hex;
}

const MD5_SHIFTS = [
	7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5,
	9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
	16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15,
	21,
];

const MD5_K = Array.from({ length: 64 }, (_, i) =>
	Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32),
);

export function md5Hex(data: string): string {
	const bytes = new TextEncoder().encode(data);
	const bitLengthLow = (bytes.length * 8) >>> 0;
	const bitLengthHigh = Math.floor(bytes.length / 2 ** 29) >>> 0;
	const paddedLength = (((bytes.length + 8) >>> 6) + 1) << 6;
	const padded = new Uint8Array(paddedLength);
	padded.set(bytes);
	padded[bytes.length] = 0x80;
	const view = new DataView(padded.buffer);
	view.setUint32(paddedLength - 8, bitLengthLow, true);
	view.setUint32(paddedLength - 4, bitLengthHigh, true);

	let a0 = 0x67452301;
	let b0 = 0xefcdab89;
	let c0 = 0x98badcfe;
	let d0 = 0x10325476;

	for (let offset = 0; offset < paddedLength; offset += 64) {
		const words = Array.from({ length: 16 }, (_, i) =>
			view.getUint32(offset + i * 4, true),
		);
		let a = a0;
		let b = b0;
		let c = c0;
		let d = d0;
		for (let i = 0; i < 64; i++) {
			let f: number;
			let g: number;
			if (i < 16) {
				f = (b & c) | (~b & d);
				g = i;
			} else if (i < 32) {
				f = (d & b) | (~d & c);
				g = (5 * i + 1) % 16;
			} else if (i < 48) {
				f = b ^ c ^ d;
				g = (3 * i + 5) % 16;
			} else {
				f = c ^ (b | ~d);
				g = (7 * i) % 16;
			}
			const sum = (a + f + MD5_K[i] + words[g]) | 0;
			a = d;
			d = c;
			c = b;
			b = (b + leftRotate(sum, MD5_SHIFTS[i])) | 0;
		}
		a0 = (a0 + a) | 0;
		b0 = (b0 + b) | 0;
		c0 = (c0 + c) | 0;
		d0 = (d0 + d) | 0;
	}

	const digest = new Uint8Array(16);
	const digestView = new DataView(digest.buffer);
	digestView.setUint32(0, a0 >>> 0, true);
	digestView.setUint32(4, b0 >>> 0, true);
	digestView.setUint32(8, c0 >>> 0, true);
	digestView.setUint32(12, d0 >>> 0, true);
	return toHex(digest);
}

export function sha1Hex(data: string): string {
	const bytes = new TextEncoder().encode(data);
	const bitLengthHigh = Math.floor(bytes.length / 2 ** 29) >>> 0;
	const bitLengthLow = (bytes.length * 8) >>> 0;
	const paddedLength = (((bytes.length + 8) >>> 6) + 1) << 6;
	const padded = new Uint8Array(paddedLength);
	padded.set(bytes);
	padded[bytes.length] = 0x80;
	const view = new DataView(padded.buffer);
	view.setUint32(paddedLength - 4, bitLengthLow, false);
	view.setUint32(paddedLength - 8, bitLengthHigh, false);

	let h0 = 0x67452301;
	let h1 = 0xefcdab89;
	let h2 = 0x98badcfe;
	let h3 = 0x10325476;
	let h4 = 0xc3d2e1f0;

	const words = new Array<number>(80).fill(0);
	for (let offset = 0; offset < paddedLength; offset += 64) {
		for (let i = 0; i < 16; i++) {
			words[i] = view.getUint32(offset + i * 4, false);
		}
		for (let i = 16; i < 80; i++) {
			words[i] = leftRotate(
				(words[i - 3] ^ words[i - 8] ^ words[i - 14] ^ words[i - 16]) | 0,
				1,
			);
		}
		let a = h0;
		let b = h1;
		let c = h2;
		let d = h3;
		let e = h4;
		for (let i = 0; i < 80; i++) {
			let f: number;
			let k: number;
			if (i < 20) {
				f = (b & c) | (~b & d);
				k = 0x5a827999;
			} else if (i < 40) {
				f = b ^ c ^ d;
				k = 0x6ed9eba1;
			} else if (i < 60) {
				f = (b & c) | (b & d) | (c & d);
				k = 0x8f1bbcdc;
			} else {
				f = b ^ c ^ d;
				k = 0xca62c1d6;
			}
			const temp = (leftRotate(a, 5) + f + e + k + words[i]) | 0;
			e = d;
			d = c;
			c = leftRotate(b, 30);
			b = a;
			a = temp;
		}
		h0 = (h0 + a) | 0;
		h1 = (h1 + b) | 0;
		h2 = (h2 + c) | 0;
		h3 = (h3 + d) | 0;
		h4 = (h4 + e) | 0;
	}

	const digest = new Uint8Array(20);
	const digestView = new DataView(digest.buffer);
	digestView.setUint32(0, h0 >>> 0, false);
	digestView.setUint32(4, h1 >>> 0, false);
	digestView.setUint32(8, h2 >>> 0, false);
	digestView.setUint32(12, h3 >>> 0, false);
	digestView.setUint32(16, h4 >>> 0, false);
	return toHex(digest);
}
