import { describe, expect, it } from "vite-plus/test";
import { md5Hex, sha1Hex } from "./digest";
import { decodeAll, encodeAll } from "./encodeDecode";
import { calcQueryCacheRatio } from "./queryCache";

describe("ダイジェスト", () => {
	it("md5Hex は空文字列と abc のハッシュを返す", () => {
		expect(md5Hex("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
		expect(md5Hex("abc")).toBe("900150983cd24fb0d6963f7d28e17f72");
		expect(md5Hex("東京ドーム")).toBe("b59b24e9bc57d7a38d869635c76d39e9");
	});
	it("sha1Hex は空文字列と abc のハッシュを返す", () => {
		expect(sha1Hex("")).toBe("da39a3ee5e6b4b0d3255bfef95601890afd80709");
		expect(sha1Hex("abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
		expect(sha1Hex("東京ドーム")).toBe(
			"8c8d29724c0d56af211e3f671cf606501bb000c8",
		);
	});
});

describe("一括エンコード・デコード", () => {
	it("encodeAll は各文字コードのURLエンコードとハッシュを返す", () => {
		const result = encodeAll("東京ドーム");
		expect(result.sjis).toBe("%93%8C%8B%9E%83h%81%5B%83%80");
		expect(result.eucjp).toBe("%C5%EC%B5%FE%A5%C9%A1%BC%A5%E0");
		expect(result.utf8).toBe("%E6%9D%B1%E4%BA%AC%E3%83%89%E3%83%BC%E3%83%A0");
		expect(result.base64).toBe("5p2x5Lqs44OJ44O844Og");
		expect(result.sha1).toBe("8c8d29724c0d56af211e3f671cf606501bb000c8");
		expect(result.md5).toBe("b59b24e9bc57d7a38d869635c76d39e9");
	});
	it("encodeAll は空白を + にする", () => {
		expect(encodeAll("a b").utf8).toBe("a+b");
		expect(encodeAll("a b").sjis).toBe("a+b");
	});
	it("decodeAll は文字コードごとにデコードしハッシュは不可逆と返す", () => {
		const decoded = decodeAll("%93%8C%8B%9E%83h%81%5B%83%80");
		expect(decoded.sjis).toBe("東京ドーム");
		const decodedUtf8 = decodeAll(
			"%E6%9D%B1%E4%BA%AC%E3%83%89%E3%83%BC%E3%83%A0",
		);
		expect(decodedUtf8.utf8).toBe("東京ドーム");
		expect(decodeAll("YWJj").base64).toBe("abc");
		expect(decoded.sha1).toContain("デコードできません");
		expect(decoded.md5).toContain("デコードできません");
	});
});

describe("MySQLキャッシュヒット率", () => {
	const status = [
		"+-------------------------+----------+",
		"| Variable_name           | Value    |",
		"+-------------------------+----------+",
		"| Qcache_free_blocks      | 1        |",
		"| Qcache_hits             | 71       |",
		"| Qcache_inserts          | 9        |",
		"| Qcache_lowmem_prunes    | 0        |",
		"| Qcache_not_cached       | 0        |",
		"| Qcache_queries_in_cache | 9        |",
		"+-------------------------+----------+",
	].join("\n");

	it("ヒット率を小数第3位切り捨てで返す", () => {
		expect(calcQueryCacheRatio(status)).toBe("88.75%");
	});
	it("値が揃わなければ N/A を返す", () => {
		expect(calcQueryCacheRatio("")).toBe("N/A");
		expect(calcQueryCacheRatio("| Qcache_hits | 71 |")).toBe("N/A");
	});
});
