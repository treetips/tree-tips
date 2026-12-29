import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Ellipsis, Menu, Moon, Sun, Monitor, X } from "lucide-react";
import { Tabs } from "@cloudflare/kumo/components/tabs";
import { Tooltip, TooltipProvider } from "@cloudflare/kumo/components/tooltip";
import { TanStackDevtools } from "@tanstack/react-devtools";
import {
	createRootRoute,
	HeadContent,
	Link,
	Scripts,
	useLocation,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import {
	ARTICLES,
	CATEGORIES,
	articlesInCategory,
	normalizePath,
} from "../lib/articles";
import appCss from "../styles.css?url";

type Theme = "system" | "light" | "dark";

const THEME_KEY = "tree-tips-theme";

function isTheme(value: string): value is Theme {
	return value === "system" || value === "light" || value === "dark";
}

function applyTheme(next: Theme) {
	const root = document.documentElement;
	const dark =
		next === "dark" ||
		(next === "system" &&
			window.matchMedia("(prefers-color-scheme: dark)").matches);
	root.dataset.theme = next;
	root.style.colorScheme = next === "system" ? "light dark" : next;
	root.classList.toggle("dark", dark);
}

const THEME_EVENT = "tree-tips-theme-change";

function subscribeTheme(onStoreChange: () => void) {
	const onStorage = (event: StorageEvent) => {
		if (event.key !== THEME_KEY) return;
		const next = event.newValue;
		applyTheme(next && isTheme(next) ? next : "system");
		onStoreChange();
	};
	window.addEventListener(THEME_EVENT, onStoreChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(THEME_EVENT, onStoreChange);
		window.removeEventListener("storage", onStorage);
	};
}

function getThemeSnapshot(): Theme {
	const saved = document.documentElement.dataset.theme;
	return saved && isTheme(saved) ? saved : "system";
}

const GA_MEASUREMENT_ID: string | undefined = import.meta.env
	.VITE_GA_MEASUREMENT_ID;

declare global {
	interface Window {
		gtag?: (...args: Array<unknown>) => void;
	}
}

const THEME_SCRIPT =
	'try{var t=localStorage.getItem("tree-tips-theme")||"system";if(t!=="light"&&t!=="dark")t="system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=t;if(d)r.classList.add("dark");r.style.colorScheme=t==="system"?"light dark":t;}catch(e){}';

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1",
			},
			{
				title: "tree-tips: 主にsolr・MySQLのtipsを掲載しています",
			},
			{
				name: "description",
				content:
					"tree-tipsはtreeが仕事で得た知識をまとめていくプログラミング情報サイトです。Apache SolrやMySQL等、検索に関するTIPSがメインとなります。",
			},
			{ property: "og:type", content: "website" },
			{ name: "twitter:card", content: "summary_large_image" },
		],
		links: [
			{ rel: "icon", href: "/favicon.ico" },
			{
				rel: "stylesheet",
				href: appCss,
			},
			{
				rel: "alternate",
				type: "application/atom+xml",
				title: "tree-tips",
				href: "/rss/",
			},
		],
		scripts: [
			{ children: THEME_SCRIPT },
			...(GA_MEASUREMENT_ID
				? [
						{
							src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
							async: true,
						},
						{
							children: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${GA_MEASUREMENT_ID}', { send_page_view: false });`,
						},
					]
				: []),
		],
	}),
	shellComponent: RootDocument,
});

function linkClass(active: boolean) {
	return active
		? "block rounded-lg bg-kumo-tint px-3 py-2 text-sm font-semibold"
		: "block rounded-lg px-3 py-2 text-sm hover:bg-kumo-tint";
}

function SidebarNav({
	onNavigate,
	theme,
	onThemeChange,
}: {
	onNavigate?: () => void;
	theme: Theme;
	onThemeChange: (theme: Theme) => void;
}) {
	const pathname = useLocation({ select: (location) => location.pathname });
	const current = normalizePath(pathname === "" ? "/" : pathname);
	return (
		<div className="py-4">
			<Link
				to="/"
				className="block px-6 py-2 text-lg font-semibold"
				onClick={onNavigate}
			>
				tree-tips
			</Link>
			<nav
				aria-label="メインナビゲーション"
				className="mt-2 flex flex-col gap-5 px-3 pb-6"
			>
				{CATEGORIES.map((category) => {
					const isTop = category.cd === 1;
					const articles = isTop
						? ARTICLES.filter(
								(article) =>
									article.categoryCd === category.cd &&
									normalizePath(article.path) !== "/",
							)
						: articlesInCategory(category.cd);
					return (
						<section
							key={category.cd}
							className="border-t border-kumo-hairline pt-4"
						>
							<h2 className="px-3 text-xs font-semibold text-kumo-subtle">
								<a
									href={category.path}
									className="hover:underline"
									onClick={onNavigate}
								>
									{category.title}
								</a>
							</h2>
							<ul className="mt-1 flex flex-col gap-0.5">
								{articles.map((article) => (
									<li key={article.cd}>
										<a
											href={article.path}
											className={linkClass(
												current === normalizePath(article.path),
											)}
											onClick={onNavigate}
										>
											{article.title}
										</a>
									</li>
								))}
							</ul>
						</section>
					);
				})}
				<section className="border-t border-kumo-hairline pt-4">
					<h2 className="flex items-center gap-1.5 px-3 text-xs font-semibold text-kumo-subtle">
						<Ellipsis className="size-3.5 shrink-0" aria-hidden />
						その他
					</h2>
					<ul className="mt-1 flex flex-col gap-0.5">
						<li>
							<a
								href="/rss/"
								className="block rounded-lg px-3 py-2 text-sm hover:bg-kumo-tint"
								onClick={onNavigate}
							>
								RSS
							</a>
						</li>
					</ul>
				</section>
			</nav>
			<div className="px-6 pb-6">
				<h2 className="text-xs font-semibold text-kumo-subtle">テーマ</h2>
				<TooltipProvider>
					<Tabs
						aria-label="テーマ"
						size="sm"
						className="mt-2"
						value={theme}
						onValueChange={(value) => {
							if (isTheme(value)) onThemeChange(value);
						}}
						tabs={[
							{
								value: "system",
								label: (
									<Tooltip
										content="システム"
										render={<span className="flex items-center" />}
									>
										<Monitor className="size-4" aria-hidden />
										<span className="sr-only">システム</span>
									</Tooltip>
								),
							},
							{
								value: "light",
								label: (
									<Tooltip
										content="ライト"
										render={<span className="flex items-center" />}
									>
										<Sun className="size-4" aria-hidden />
										<span className="sr-only">ライト</span>
									</Tooltip>
								),
							},
							{
								value: "dark",
								label: (
									<Tooltip
										content="ダーク"
										render={<span className="flex items-center" />}
									>
										<Moon className="size-4" aria-hidden />
										<span className="sr-only">ダーク</span>
									</Tooltip>
								),
							},
						]}
					/>
				</TooltipProvider>
			</div>
		</div>
	);
}

function RootDocument({ children }: { children: React.ReactNode }) {
	const pathname = useLocation({ select: (location) => location.pathname });
	useEffect(() => {
		window.gtag?.("event", "page_view", {
			page_path: pathname,
			page_location: `${window.location.origin}${pathname}`,
		});
	}, [pathname]);

	const theme = useSyncExternalStore(
		subscribeTheme,
		getThemeSnapshot,
		() => "system" as Theme,
	);
	const [menuOpen, setMenuOpen] = useState(false);

	useEffect(() => {
		if (theme !== "system") return;
		const query = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => applyTheme("system");
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, [theme]);

	const changeTheme = (next: Theme) => {
		try {
			localStorage.setItem(THEME_KEY, next);
		} catch {
			// localStorage が使えない環境でもテーマ適用は行う
		}
		applyTheme(next);
		window.dispatchEvent(new Event(THEME_EVENT));
	};
	const dialogRef = useRef<HTMLDialogElement>(null);
	const closeMenu = () => setMenuOpen(false);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (menuOpen && !dialog.open) {
			dialog.showModal();
		} else if (!menuOpen && dialog.open) {
			dialog.close();
		}
	}, [menuOpen]);

	useEffect(() => {
		if (!menuOpen) return;
		const onResize = () => {
			if (window.innerWidth >= 1024) setMenuOpen(false);
		};
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, [menuOpen]);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
		let pressedOutside = false;
		const outside = (e: PointerEvent) => {
			const r = dialog.getBoundingClientRect();
			return (
				e.clientX < r.left ||
				e.clientX > r.right ||
				e.clientY < r.top ||
				e.clientY > r.bottom
			);
		};
		const onPointerDown = (e: PointerEvent) => {
			pressedOutside = outside(e);
		};
		const onPointerUp = (e: PointerEvent) => {
			if (pressedOutside && outside(e)) setMenuOpen(false);
		};
		dialog.addEventListener("pointerdown", onPointerDown);
		dialog.addEventListener("pointerup", onPointerUp);
		return () => {
			dialog.removeEventListener("pointerdown", onPointerDown);
			dialog.removeEventListener("pointerup", onPointerUp);
		};
	}, []);
	return (
		<html lang="ja" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<a
					href="#main-content"
					className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-kumo-base focus:px-4 focus:py-2 focus:font-medium focus:text-kumo-default focus:outline-2 focus:outline-sky-600"
				>
					メインコンテンツへスキップ
				</a>
				<div className="isolate lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
					<aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-kumo-line bg-kumo-overlay lg:block">
						<SidebarNav theme={theme} onThemeChange={changeTheme} />
					</aside>
					<div className="flex min-h-dvh min-w-0 flex-col">
						<header className="flex items-center gap-2 border-b border-kumo-line bg-kumo-overlay px-4 py-3 lg:hidden">
							<button
								type="button"
								aria-label="メニューを開く"
								aria-expanded={menuOpen}
								aria-controls="mobile-nav"
								onClick={() => setMenuOpen(true)}
								className="rounded-lg p-2 hover:bg-kumo-tint"
							>
								<Menu className="size-5" aria-hidden />
							</button>
							<Link to="/" className="text-lg font-semibold">
								tree-tips
							</Link>
						</header>
						<main
							id="main-content"
							tabIndex={-1}
							className="flex-1 outline-none"
						>
							{children}
						</main>
						<footer className="border-t border-kumo-line py-8 text-center text-sm text-kumo-subtle">
							<p>
								tree-tips — Apache
								SolrやMySQL等、検索に関するTIPSを掲載しています。
							</p>
						</footer>
					</div>
				</div>
				<dialog
					ref={dialogRef}
					id="mobile-nav"
					aria-label="ナビゲーションメニュー"
					{...({ closedby: "any" } as Record<string, string>)}
					onClose={closeMenu}
					className="fixed inset-y-0 left-0 m-0 h-full max-h-none w-72 max-w-[85vw] overflow-y-auto border-none bg-kumo-overlay p-0 text-inherit shadow-xl lg:hidden"
				>
					<div className="sticky top-0 flex justify-end border-b border-kumo-line bg-kumo-overlay p-2">
						<button
							type="button"
							aria-label="メニューを閉じる"
							autoFocus
							onClick={closeMenu}
							className="rounded-lg p-2 hover:bg-kumo-tint"
						>
							<X className="size-5" aria-hidden />
						</button>
					</div>
					<SidebarNav
						onNavigate={closeMenu}
						theme={theme}
						onThemeChange={changeTheme}
					/>
				</dialog>
				<TanStackDevtools
					config={{
						position: "bottom-right",
					}}
					plugins={[
						{
							name: "Tanstack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
					]}
				/>
				<Scripts />
			</body>
		</html>
	);
}
