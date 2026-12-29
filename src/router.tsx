import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function DefaultNotFound() {
	return (
		<div className="mx-auto w-full max-w-3xl px-4 py-16 text-center">
			<h1 className="text-3xl font-semibold">404 Not Found</h1>
			<p className="mt-4">お探しのページは見つかりませんでした。</p>
			<p className="mt-6">
				<a href="/" className="underline underline-offset-4">
					トップへ戻る
				</a>
			</p>
		</div>
	);
}

export function getRouter() {
	const router = createTanStackRouter({
		routeTree,
		// 旧アプリのURLは末尾スラッシュ付きのため維持する
		trailingSlash: "always",
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
		defaultNotFoundComponent: DefaultNotFound,
	});

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
