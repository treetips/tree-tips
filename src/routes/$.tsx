import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { ArticleBody } from "@/components/ArticleBody";
import {
	type Article,
	articleSections,
	descriptionText,
	getArticleByPath,
	getCategory,
	getGroup,
	isCategoryTop,
	normalizePath,
	pageHead,
	relatedArticles,
} from "@/lib/articles";

function splatPath(params: Record<string, string | undefined>): string {
	return normalizePath(`/${params["_splat"] ?? ""}`);
}

export const Route = createFileRoute("/$")({
	loader: ({ params }) => {
		const path = splatPath(params);
		// 旧アプリの /solr/comment/ は solrを使う前に知っておくべき事 への誘導だった
		if (path === "/solr/comment") {
			throw redirect({
				to: "/$/",
				params: { _splat: "solr/use/notes" },
			});
		}
		const article = getArticleByPath(path);
		if (!article) throw notFound();
		return article;
	},
	head: ({ params }) => {
		const article = getArticleByPath(splatPath(params));
		if (!article) {
			return pageHead({
				path: "/",
				title: "404 Not Found",
				description: "お探しのページは見つかりませんでした",
			});
		}
		const category = getCategory(article.categoryCd);
		return pageHead({
			path: article.path,
			title: article.title,
			description: descriptionText(article),
			ogImage: category?.ogImage,
		});
	},
	component: ArticleRoute,
});

function Breadcrumb({ article }: { article: Article }) {
	const category = getCategory(article.categoryCd);
	const group = getGroup(article.groupCd);
	const crumbs: Array<{ label: string; href?: string }> = [
		{ label: "トップ", href: "/" },
	];
	if (category && category.cd !== 1) {
		crumbs.push({ label: category.title, href: category.path });
	}
	if (group && !isCategoryTop(article)) {
		crumbs.push({ label: group.title });
	}
	crumbs.push({ label: article.title });
	if (isCategoryTop(article)) {
		crumbs.pop();
	}
	return (
		<nav aria-label="パンくずリスト" className="text-sm text-kumo-subtle">
			<ol className="flex flex-wrap items-center gap-1">
				{crumbs.map((crumb, index) => (
					<li
						key={`${crumb.href ?? "current"}:${crumb.label}`}
						className="flex items-center gap-1"
					>
						{index > 0 && <span aria-hidden>/</span>}
						{crumb.href && index < crumbs.length - 1 ? (
							<a
								href={crumb.href}
								className="underline-offset-4 hover:underline"
							>
								{crumb.label}
							</a>
						) : (
							<span
								aria-current={index === crumbs.length - 1 ? "page" : undefined}
							>
								{crumb.label}
							</span>
						)}
					</li>
				))}
			</ol>
		</nav>
	);
}

function ArticleList({ articles }: { articles: Array<Article> }) {
	return (
		<ul className="flex flex-col divide-y divide-kumo-line">
			{articles.map((article) => (
				<li key={article.cd} className="py-4">
					<time
						dateTime={article.date.replace(" ", "T")}
						className="text-sm text-kumo-subtle"
					>
						{article.date.slice(0, 10)}
					</time>
					<a
						href={article.path}
						className="mt-1 block font-semibold underline-offset-4 hover:underline"
					>
						{article.title}
					</a>
					<p className="mt-1 text-sm leading-relaxed text-kumo-subtle">
						{descriptionText(article)}
					</p>
				</li>
			))}
		</ul>
	);
}

function CategoryPage({ article }: { article: Article }) {
	const sections = articleSections(article.categoryCd);
	return (
		<div className="mx-auto w-full max-w-3xl px-4 py-10">
			<Breadcrumb article={article} />
			<h1 className="mt-4 text-3xl font-semibold">{article.title}</h1>
			<p className="mt-3 leading-relaxed text-kumo-subtle">
				{descriptionText(article)}
			</p>
			{article.bodyHtml.trim() && (
				<div className="mt-6">
					<ArticleBody bodyHtml={article.bodyHtml} />
				</div>
			)}
			{sections.map((section) => (
				<section key={section.title} className="mt-10">
					<h2 className="text-xl font-semibold">{section.title}</h2>
					<ArticleList articles={section.articles} />
				</section>
			))}
		</div>
	);
}

function ArticlePage({ article }: { article: Article }) {
	const related = relatedArticles(article);
	return (
		<div className="mx-auto w-full max-w-3xl px-4 py-10">
			<Breadcrumb article={article} />
			<h1 className="mt-4 text-3xl font-semibold">{article.title}</h1>
			<p className="mt-3 text-sm text-kumo-subtle">
				<time dateTime={article.date.replace(" ", "T")}>
					{article.date.slice(0, 10)}
				</time>
			</p>
			{article.notice && (
				<p
					role="note"
					className="mt-6 rounded-xl border border-kumo-line bg-kumo-tint px-4 py-3 text-sm leading-relaxed"
				>
					{article.notice}
				</p>
			)}
			<ArticleBody bodyHtml={article.bodyHtml} />
			{related.length > 0 && (
				<section className="mt-12 border-t border-kumo-line pt-6">
					<h2 className="text-xl font-semibold">関連記事</h2>
					<ArticleList articles={related} />
				</section>
			)}
		</div>
	);
}

function ArticleRoute() {
	const article = Route.useLoaderData();
	if (isCategoryTop(article)) {
		return <CategoryPage article={article} />;
	}
	return <ArticlePage article={article} />;
}
