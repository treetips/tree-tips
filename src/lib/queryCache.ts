/**
 * `show global status like 'QCache%';` の結果からキャッシュヒット率を求める。
 * 旧Google App Engine版の計算（Qcache_hits / (Qcache_hits + Qcache_inserts +
 * Qcache_not_cached) * 100、小数第3位以下切り捨て）を再現する。
 */
export function calcQueryCacheRatio(status: string): string {
	const values = new Map<string, number>();
	for (const line of status.split("\n")) {
		for (const name of ["Qcache_hits", "Qcache_inserts", "Qcache_not_cached"]) {
			if (line.includes(name) && !values.has(name)) {
				const numeric = line.replace(/[^0-9.]/g, "");
				const value = Number.parseFloat(numeric);
				if (!Number.isNaN(value)) {
					values.set(name, value);
				}
			}
		}
	}
	const hits = values.get("Qcache_hits");
	const inserts = values.get("Qcache_inserts");
	const notCached = values.get("Qcache_not_cached");
	if (hits === undefined || inserts === undefined || notCached === undefined) {
		return "N/A";
	}
	const denominator = hits + inserts + notCached;
	if (denominator === 0) {
		return "N/A";
	}
	const ratio = (hits / denominator) * 100;
	const truncated = Math.floor(ratio * 100) / 100;
	return `${truncated.toFixed(2)}%`;
}
