import { useState } from "react";
import { Button } from "@cloudflare/kumo/components/button";
import { calcQueryCacheRatio } from "@/lib/queryCache";

export function QueryCacheTool() {
	const [status, setStatus] = useState("");
	const [ratio, setRatio] = useState("");

	return (
		<div className="flex flex-col gap-4">
			<div>
				<label htmlFor="query-cache-status" className="font-semibold">
					show global status like &apos;QCache%&apos;; の結果
				</label>
				<textarea
					id="query-cache-status"
					className="mt-1 min-h-40 w-full resize-y rounded-xl border border-kumo-line bg-kumo-control px-3 py-2 font-mono text-sm text-kumo-default focus:border-sky-500 focus:outline-none"
					placeholder="show global status like 'QCache%';の結果をそのまま貼り付けて下さい"
					value={status}
					onChange={(event) => setStatus(event.target.value)}
				/>
			</div>
			<p className="text-sm text-kumo-subtle">
				キャッシュヒット率の計算式：Qcache_hits / (Qcache_hits + Qcache_inserts
				+ Qcache_not_cached) * 100
			</p>
			<div>
				<Button
					type="button"
					variant="primary"
					disabled={!status}
					onClick={() => setRatio(calcQueryCacheRatio(status))}
				>
					計算
				</Button>
			</div>
			{resultDisplay(ratio)}
		</div>
	);
}

function resultDisplay(ratio: string) {
	return (
		<p className="text-lg">
			キャッシュヒット率は <span className="font-bold">{ratio || "0%"}</span>
			です。
		</p>
	);
}
