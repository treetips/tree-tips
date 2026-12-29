import type { ReactNode } from "react";
import { EncodeDecodeTool } from "./EncodeDecodeTool";
import { QueryCacheTool } from "./QueryCacheTool";

const TOOL_COMPONENTS: Record<string, ReactNode> = {
	"query-cache-ratio": <QueryCacheTool />,
	"encode-decode": <EncodeDecodeTool />,
};

/**
 * 変換済みの旧JSP本文HTMLを描画する。
 * <!--TOOL:...--> マーカーの位置にReactコンポーネント（再実装したツール）を差し込む。
 */
export function ArticleBody({ bodyHtml }: { bodyHtml: string }) {
	const parts = bodyHtml.split(/<!--TOOL:([a-z-]+)-->/);
	return (
		<>
			{parts.map((part, index) => {
				if (index % 2 === 1) {
					return (
						<div key={`tool:${part}`} className="my-6">
							{TOOL_COMPONENTS[part] ?? null}
						</div>
					);
				}
				if (!part.trim()) return null;
				return (
					<div
						key={`html:${part.slice(0, 64)}`}
						className="article-body"
						// 本文は旧アプリのJSPを変換した自サイトのコンテンツであり、
						// 変換時に script / イベントハンドラ / iframe は除去済み。
						dangerouslySetInnerHTML={{ __html: part }}
					/>
				);
			})}
		</>
	);
}
