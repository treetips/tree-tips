import { createFileRoute } from "@tanstack/react-router";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import {
	CATEGORIES,
	articlesInCategory,
	descriptionText,
	getArticleByPath,
	pageHead,
	recentArticles,
} from "@/lib/articles";

const RECOMMEND_PATHS = [
	"/solr/use/notes/",
	"/solr/field/design/",
	"/solr/solrj/indexing/",
	"/mysql/useful/table_count/",
	"/mysql/showprocesslist/",
	"/mac/ssh_auto_login/",
	"/mac/apachectl/",
];

export const Route = createFileRoute("/")({
	head: () =>
		pageHead({
			path: "/",
			title: "トップ",
			description:
				"tree-tipsはtreeが仕事で得た知識をまとめていくプログラミング情報サイトです。Apache SolrやMySQL等、検索に関するTIPSがメインとなります。",
		}),
	component: Home,
});

function Home() {
	const recent = recentArticles(10);
	const recommends = RECOMMEND_PATHS.map((path) =>
		getArticleByPath(path),
	).filter((article) => article !== undefined);
	return (
		<div className="mx-auto w-full max-w-5xl px-4 py-12">
			<section className="text-center">
				<h1 className="text-4xl font-semibold">tree-tips</h1>
				<p className="mt-4 leading-relaxed text-kumo-subtle">
					treeが仕事で得た知識をまとめていくプログラミング情報サイトです。Apache
					SolrやMySQL等、検索に関するTIPSがメインとなります。
				</p>
			</section>

			<section className="mt-12">
				<h2 className="text-xl font-semibold">新着記事</h2>
				<ul className="mt-4 flex flex-col divide-y divide-kumo-line">
					{recent.map((article) => (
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
							<p className="mt-1 line-clamp-2 text-sm leading-relaxed text-kumo-subtle">
								{descriptionText(article)}
							</p>
						</li>
					))}
				</ul>
			</section>

			<section className="mt-12">
				<h2 className="text-xl font-semibold">treeのおすすめ記事</h2>
				<div className="mt-4 flex flex-wrap gap-2">
					{recommends.map((article) => (
						<a
							key={article.cd}
							href={article.path}
							className="rounded-full border border-kumo-line px-4 py-1.5 text-sm hover:bg-kumo-tint"
						>
							{article.title}
						</a>
					))}
				</div>
			</section>

			{CATEGORIES.filter((category) => category.cd !== 1).map((category) => {
				const articles = articlesInCategory(category.cd);
				return (
					<section key={category.cd} className="mt-12">
						<h2 className="text-xl font-semibold">
							<a href={category.path} className="hover:underline">
								{category.title}
							</a>
						</h2>
						<div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{articles.slice(0, 6).map((article) => (
								<LayerCard key={article.cd} className="px-5 py-4">
									<a href={article.path} className="block">
										<h3 className="font-semibold">{article.title}</h3>
										<p className="mt-1.5 line-clamp-3 text-sm text-kumo-subtle">
											{descriptionText(article)}
										</p>
									</a>
								</LayerCard>
							))}
						</div>
						{articles.length > 6 && (
							<p className="mt-3 text-sm">
								<a
									href={category.path}
									className="underline underline-offset-4"
								>
									{category.title}の記事一覧（全{articles.length}件）
								</a>
							</p>
						)}
					</section>
				);
			})}
		</div>
	);
}
