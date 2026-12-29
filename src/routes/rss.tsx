import { createFileRoute } from "@tanstack/react-router";
import { ARTICLES, SITE_URL, descriptionText } from "@/lib/articles";

function escapeXml(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function toAtomDate(date: string): string {
	return `${date.replace(" ", "T")}+09:00`;
}

export function buildAtomFeed(): string {
	const entries = ARTICLES.slice()
		.sort((a, b) => b.date.localeCompare(a.date))
		.map((article) => {
			const url = `${SITE_URL}${article.path}`;
			return [
				"  <entry>",
				`    <title>${escapeXml(article.title)}</title>`,
				`    <link rel="alternate" type="text/html" href="${escapeXml(url)}" />`,
				`    <id>${escapeXml(url)}</id>`,
				`    <updated>${toAtomDate(article.date)}</updated>`,
				`    <summary type="html">${escapeXml(descriptionText(article))}</summary>`,
				"  </entry>",
			].join("\n");
		})
		.join("\n");
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<feed xmlns="http://www.w3.org/2005/Atom">',
		"  <title>tree-tips</title>",
		`  <link rel="alternate" type="text/html" href="${SITE_URL}/" />`,
		`  <link rel="self" type="application/atom+xml" href="${SITE_URL}/rss/" />`,
		"  <author><name>tree</name></author>",
		"  <subtitle>Apache solr、MySQL等のTIPSをまとめたサイトです。</subtitle>",
		`  <id>${SITE_URL}/</id>`,
		entries,
		"</feed>",
		"",
	].join("\n");
}

export const Route = createFileRoute("/rss")({
	server: {
		handlers: {
			GET: async () =>
				new Response(buildAtomFeed(), {
					headers: {
						"content-type": "application/atom+xml; charset=utf-8",
					},
				}),
		},
	},
});
