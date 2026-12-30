import { describe, expect, it } from "vite-plus/test";
import {
	ARTICLES,
	CATEGORIES,
	GROUPS,
	articleSections,
	getArticleByPath,
	getCategory,
	normalizePath,
	recentArticles,
} from "./articles";

describe("記事データ", () => {
	it("パスは正規化後に一意である", () => {
		const paths = ARTICLES.map((article) => normalizePath(article.path));
		expect(new Set(paths).size).toBe(paths.length);
	});
	it("全記事のカテゴリが存在する", () => {
		const missingCategory = ARTICLES.filter(
			(article) => getCategory(article.categoryCd) === undefined,
		).map((article) => article.path);
		expect(missingCategory).toEqual([]);
		const missingGroup = ARTICLES.filter(
			(article) =>
				article.groupCd !== null &&
				!GROUPS.some(
					(group) =>
						group.cd === article.groupCd &&
						group.categoryCd === article.categoryCd,
				),
		).map((article) => article.path);
		expect(missingGroup).toEqual([]);
	});
	it("代表的な旧URLで記事を引ける", () => {
		expect(getArticleByPath("/mysql/useful/table_count/")?.title).toContain(
			"レコード数",
		);
		expect(getArticleByPath("/solr/use/notes")?.title).toContain("solr");
		expect(getArticleByPath("/mysql/")?.path).toBe("/mysql/");
		expect(getArticleByPath("/")).toBeDefined();
		expect(getArticleByPath("/no-such-page/")).toBeUndefined();
	});
	it("全カテゴリにカテゴリトップの記事がある", () => {
		for (const category of CATEGORIES) {
			expect(getArticleByPath(category.path)).toBeDefined();
		}
	});
	it("カテゴリの記事一覧はサブグループごとにまとまる", () => {
		const sections = articleSections(
			CATEGORIES.find((c) => c.title === "MySQL")?.cd ?? -1,
		);
		expect(sections.length).toBeGreaterThan(1);
		const titles = sections.flatMap((section) =>
			section.articles.map((article) => article.title),
		);
		expect(titles.some((title) => title.includes("show processlist"))).toBe(
			true,
		);
	});
	it("新着記事は日付の降順に並ぶ", () => {
		const recent = recentArticles(5);
		expect(recent).toHaveLength(5);
		for (let i = 1; i < recent.length; i++) {
			expect(recent[i - 1].date >= recent[i].date).toBe(true);
		}
	});
	it("本文にスクリプトや未処理のJSPタグが残っていない", () => {
		for (const article of ARTICLES) {
			expect(article.bodyHtml).not.toContain("<script");
			expect(article.bodyHtml).not.toContain("<c:");
			expect(article.bodyHtml).not.toContain("onclick");
		}
	});
	it("削除したページがデータに含まれていない", () => {
		for (const path of [
			"/inquiry/",
			"/ranking/",
			"/livedemo/",
			"/webtool/geocoding/",
			"/webtool/prot_by_coordinate/",
			"/webtool/get_hatebu_count/",
		]) {
			expect(getArticleByPath(path)).toBeUndefined();
		}
	});
	it("本文に中身の無い要素や削除ページへのリンクが残っていない", () => {
		for (const article of ARTICLES) {
			expect(article.bodyHtml).not.toMatch(/<article[^>]*>\s*<\/article>/);
			expect(article.bodyHtml).not.toContain(
				'href="/webtool/prot_by_coordinate/"',
			);
			expect(article.bodyHtml).not.toContain('href="/webtool/geocoding/"');
			expect(article.bodyHtml).not.toContain('href="/ranking/');
		}
	});
});
