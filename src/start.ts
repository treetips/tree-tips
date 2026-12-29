import { createMiddleware, createStart } from "@tanstack/react-start";

// script-src / style-src の 'unsafe-inline' は、TanStack Start が出力する
// インラインスクリプト（ハイドレーション・テーマ初期化・GA初期化）に必要なもの。
// nonce/hash への移行は将来課題とし、外部originはGA向けに限定する。
const CONTENT_SECURITY_POLICY = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: https://www.googletagmanager.com https://www.google-analytics.com",
	"connect-src 'self' https://*.google-analytics.com https://www.googletagmanager.com",
	"font-src 'self' data:",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-src 'none'",
	"frame-ancestors 'none'",
	"worker-src 'self'",
].join("; ");

// ローカル開発（vp dev）でのみReport-Onlyとし、ビルド時定数で切り替える。
// リクエスト由来（Hostヘッダ・実行時env）には依存しない。
// Report-Onlyの違反はブラウザコンソールでの確認が主目的で、収集はしない。
const IS_LOCAL_DEV = import.meta.env.DEV;

const securityHeadersMiddleware = createMiddleware().server(
	async ({ next, request }) => {
		const result = await next();
		const { headers } = result.response;
		headers.set(
			IS_LOCAL_DEV
				? "Content-Security-Policy-Report-Only"
				: "Content-Security-Policy",
			CONTENT_SECURITY_POLICY,
		);
		headers.set("X-Content-Type-Options", "nosniff");
		headers.set("X-Frame-Options", "DENY");
		headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
		headers.set(
			"Permissions-Policy",
			"camera=(), microphone=(), geolocation=(), payment=(), usb=()",
		);
		if (new URL(request.url).protocol === "https:") {
			headers.set(
				"Strict-Transport-Security",
				"max-age=31536000; includeSubDomains; preload",
			);
		}
		headers.set("Cross-Origin-Opener-Policy", "same-origin");
		headers.set("Cross-Origin-Resource-Policy", "same-origin");
		return result;
	},
);

export const startInstance = createStart(() => ({
	requestMiddleware: [securityHeadersMiddleware],
}));
