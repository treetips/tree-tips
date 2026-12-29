import data from "./articles.json";

export type Category = {
	cd: number;
	title: string;
	shortTitle: string;
	titleEn: string;
	path: string;
	ogImage: string;
};

export type Group = {
	cd: number;
	categoryCd: number;
	title: string;
};

export type Article = {
	cd: number;
	path: string;
	title: string;
	description: Array<string>;
	date: string;
	categoryCd: number;
	groupCd: number | null;
	kind: string;
	bodyHtml: string;
	notice: string | null;
};

/**
 * 公開URLの基準。独自ドメインを接続したらここを書き換える（docs/design/deploy.md）。
 */
export const SITE_URL = "https://tree-tips.treeregist.workers.dev";

export const CATEGORIES: Array<Category> = data.categories;
export const GROUPS: Array<Group> = data.groups;
export const ARTICLES: Array<Article> = data.articles;

export function normalizePath(path: string): string {
	const trimmed = path.replace(/\/+$/, "");
	return trimmed === "" ? "/" : trimmed;
}

const ARTICLE_BY_PATH = new Map(
	ARTICLES.map((article) => [normalizePath(article.path), article]),
);

export function getArticleByPath(path: string): Article | undefined {
	return ARTICLE_BY_PATH.get(normalizePath(path));
}

export function getCategory(cd: number): Category | undefined {
	return CATEGORIES.find((category) => category.cd === cd);
}

export function getGroup(cd: number | null): Group | undefined {
	if (cd === null) return undefined;
	return GROUPS.find((group) => group.cd === cd);
}

export function isCategoryTop(article: Article): boolean {
	const category = getCategory(article.categoryCd);
	return (
		category !== undefined &&
		normalizePath(category.path) === normalizePath(article.path)
	);
}

export function compareArticles(a: Article, b: Article): number {
	const groupOrder = (article: Article) =>
		article.groupCd === null ? -1 : article.groupCd;
	const byGroup = groupOrder(a) - groupOrder(b);
	if (byGroup !== 0) return byGroup;
	return a.cd - b.cd;
}

export function articlesInCategory(categoryCd: number): Array<Article> {
	return ARTICLES.filter(
		(article) => article.categoryCd === categoryCd && !isCategoryTop(article),
	).sort(compareArticles);
}

export type ArticleSection = {
	title: string;
	articles: Array<Article>;
};

export function articleSections(categoryCd: number): Array<ArticleSection> {
	const articles = articlesInCategory(categoryCd);
	const sections: Array<ArticleSection> = [];
	const ungrouped = articles.filter((article) => article.groupCd === null);
	if (ungrouped.length > 0) {
		sections.push({
			title: getCategory(categoryCd)?.title ?? "",
			articles: ungrouped,
		});
	}
	for (const group of GROUPS.filter((g) => g.categoryCd === categoryCd)) {
		const inGroup = articles.filter((article) => article.groupCd === group.cd);
		if (inGroup.length > 0) {
			sections.push({ title: group.title, articles: inGroup });
		}
	}
	return sections;
}

export function recentArticles(count = 10): Array<Article> {
	return ARTICLES.filter((article) => !isCategoryTop(article))
		.slice()
		.sort((a, b) => b.date.localeCompare(a.date) || b.cd - a.cd)
		.slice(0, count);
}

export function relatedArticles(article: Article, count = 5): Array<Article> {
	const pool =
		article.groupCd === null
			? articlesInCategory(article.categoryCd)
			: ARTICLES.filter(
					(candidate) =>
						candidate.categoryCd === article.categoryCd &&
						candidate.groupCd === article.groupCd &&
						!isCategoryTop(candidate),
				);
	return pool
		.filter((candidate) => candidate.path !== article.path)
		.sort(compareArticles)
		.slice(0, count);
}

export function descriptionText(article: Article): string {
	return article.description.join("");
}

export function pageHead(opts: {
	path: string;
	title: string;
	description: string;
	ogImage?: string;
}) {
	const url = `${SITE_URL}${opts.path}`;
	const ogImage = `${SITE_URL}${opts.ogImage ?? "/static/img/eyecatch/top/main_eyecatch.png"}`;
	return {
		meta: [
			{ title: `${opts.title} | tree-tips` },
			{ name: "description", content: opts.description },
			{ property: "og:title", content: `${opts.title} | tree-tips` },
			{ property: "og:description", content: opts.description },
			{ property: "og:url", content: url },
			{ property: "og:image", content: ogImage },
			{ property: "og:type", content: "website" },
			{ name: "twitter:card", content: "summary_large_image" },
		],
		links: [{ rel: "canonical", href: url }],
	};
}
