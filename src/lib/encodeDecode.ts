import Encoding from "encoding-japanese";
import { md5Hex, sha1Hex } from "./digest";

export type EncodedAll = {
	sjis: string;
	eucjp: string;
	utf8: string;
	base64: string;
	sha1: string;
	md5: string;
};

export type DecodedAll = EncodedAll;

const SHA1_DECODE_MESSAGE = "SHA1は非可逆圧縮のためデコードできません";
const MD5_DECODE_MESSAGE = "MD5は非可逆圧縮のためデコードできません";

/**
 * Java の URLEncoder.encode と同じ規則でパーセントエンコードする。
 * 保持する文字は英数字と . - * _ で、空白は + になる。
 */
function percentEncodeBytes(bytes: Iterable<number>): string {
	let encoded = "";
	for (const byte of bytes) {
		const char = String.fromCharCode(byte);
		if (/[A-Za-z0-9.\-*_]/.test(char)) {
			encoded += char;
		} else if (byte === 0x20) {
			encoded += "+";
		} else {
			encoded += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
		}
	}
	return encoded;
}

function percentDecodeBytes(data: string): Uint8Array {
	const bytes: Array<number> = [];
	for (let i = 0; i < data.length; i++) {
		const char = data[i];
		if (char === "+") {
			bytes.push(0x20);
		} else if (
			char === "%" &&
			i + 2 < data.length &&
			/[0-9A-Fa-f]{2}/.test(data.slice(i + 1, i + 3))
		) {
			bytes.push(Number.parseInt(data.slice(i + 1, i + 3), 16));
			i += 2;
		} else {
			bytes.push(char.charCodeAt(0) & 0xff);
		}
	}
	return new Uint8Array(bytes);
}

function toJapaneseBytes(text: string, to: "SJIS" | "EUCJP"): Array<number> {
	const converted = Encoding.convert(text, { to, type: "array" });
	return Array.from(converted as Array<number>);
}

function fromJapaneseBytes(
	bytes: Uint8Array,
	from: "SJIS" | "EUCJP" | "UTF8",
): string {
	if (from === "UTF8") {
		return new TextDecoder("utf-8").decode(bytes);
	}
	const codeUnits = Encoding.convert(bytes, {
		to: "UNICODE",
		from,
		type: "array",
	}) as Array<number>;
	let text = "";
	const chunkSize = 8192;
	for (let i = 0; i < codeUnits.length; i += chunkSize) {
		text += String.fromCharCode(...codeUnits.slice(i, i + chunkSize));
	}
	return text;
}

function encodeBase64(text: string): string {
	const bytes = new TextEncoder().encode(text);
	let binary = "";
	const chunkSize = 8192;
	for (let i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode(...bytes.slice(i, i + chunkSize));
	}
	return btoa(binary);
}

function decodeBase64(data: string): string {
	const binary = atob(data);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return new TextDecoder("utf-8").decode(bytes);
}

/**
 * SHIFT_JIS / EUC-JP / UTF-8 のURLエンコード、Base64、SHA1、MD5 を一括計算する。
 */
export function encodeAll(data: string): EncodedAll {
	return {
		sjis: percentEncodeBytes(toJapaneseBytes(data, "SJIS")),
		eucjp: percentEncodeBytes(toJapaneseBytes(data, "EUCJP")),
		utf8: percentEncodeBytes(new TextEncoder().encode(data)),
		base64: encodeBase64(data),
		sha1: sha1Hex(data),
		md5: md5Hex(data),
	};
}

/**
 * URLエンコードされた文字列を SHIFT_JIS / EUC-JP / UTF-8 / Base64 で一括デコードする。
 */
export function decodeAll(data: string): DecodedAll {
	const bytes = percentDecodeBytes(data);
	let base64 = "";
	try {
		base64 = decodeBase64(data);
	} catch {
		base64 = "";
	}
	return {
		sjis: fromJapaneseBytes(bytes, "SJIS"),
		eucjp: fromJapaneseBytes(bytes, "EUCJP"),
		utf8: fromJapaneseBytes(bytes, "UTF8"),
		base64,
		sha1: SHA1_DECODE_MESSAGE,
		md5: MD5_DECODE_MESSAGE,
	};
}
