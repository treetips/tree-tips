// vp migrate: merged .oxlintrc.json (1db1c4d4a11b91ccd1d12c41ac2e1cf4).
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

const config = defineConfig({
	staged: {
		"*": "vp check --fix",
	},
	fmt: {
		useTabs: true,
		tabWidth: 2,
		printWidth: 80,
		singleQuote: false,
		jsxSingleQuote: false,
		quoteProps: "as-needed",
		trailingComma: "all",
		semi: true,
		arrowParens: "always",
		bracketSameLine: false,
		bracketSpacing: true,
		ignorePatterns: [
			"**/src/routeTree.gen.ts",
			"**/src/styles.css",
			"**/.agents/**",
			"**/.opencode/**",
			"**/tools/skillspector/**",
			"**/tools/migration/**",
			"**/src/lib/articles.json",
			"**/public/livedemo/**",
		],
	},
	lint: {
		categories: {
			correctness: "deny",
			suspicious: "deny",
			perf: "warn",
		},
		plugins: ["react", "jsx-a11y", "vitest"],
		rules: {
			"react/react-in-jsx-scope": "off",
			"vite-plus/prefer-vite-plus-imports": "error",
			"vite-plus/vitest-matcher-types": "error",
		},
		ignorePatterns: [
			"src/routeTree.gen.ts",
			"src/styles.css",
			"src/lib/articles.json",
			"tools/migration/**",
			"public/livedemo/**",
		],
		options: {
			typeAware: true,
			typeCheck: true,
		},
		jsPlugins: [
			{
				name: "vite-plus",
				specifier: "vite-plus/oxlint-plugin",
			},
		],
	},
	resolve: { tsconfigPaths: true },
	build: {
		// 通常ビルド（CI・デプロイ）はminifyする。ローカル確認用に build:local でのみ無効化する。
		minify: process.env.VP_MINIFY === "false" ? false : undefined,
	},
	plugins: lazyPlugins(() => [
		devtools(),
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
	]),
});

export default config;
