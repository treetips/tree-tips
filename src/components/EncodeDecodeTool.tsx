import { useState } from "react";
import { Button } from "@cloudflare/kumo/components/button";
import { type EncodedAll, decodeAll, encodeAll } from "@/lib/encodeDecode";

const OUTPUT_FIELDS: Array<{
	key: keyof EncodedAll;
	label: string;
	placeholder: string;
}> = [
	{
		key: "sjis",
		label: "SHIFT_JIS：変換後",
		placeholder: "（出力例）%93%8C%8B%9E%83h%81%5B%83%80",
	},
	{
		key: "eucjp",
		label: "EUC_JP：変換後",
		placeholder: "（出力例）%C5%EC%B5%FE%A5%C9%A1%BC%A5%E0",
	},
	{
		key: "utf8",
		label: "UTF-8：変換後",
		placeholder: "（出力例）%E6%9D%B1%E4%BA%AC%E3%83%89%E3%83%BC%E3%83%A0",
	},
	{
		key: "base64",
		label: "Base64：変換後",
		placeholder: "（出力例）5p2x5Lqs44OJ44O844Og",
	},
	{
		key: "sha1",
		label: "SHA1：変換後",
		placeholder: "（出力例）8c8d29724c0d56af211e3f671cf606501bb000c8",
	},
	{
		key: "md5",
		label: "MD5：変換後",
		placeholder: "（出力例）b59b24e9bc57d7a38d869635c76d39e9",
	},
];

const EMPTY_RESULT: EncodedAll = {
	sjis: "",
	eucjp: "",
	utf8: "",
	base64: "",
	sha1: "",
	md5: "",
};

const textareaClass =
	"w-full resize-y rounded-xl border border-kumo-line bg-kumo-control px-3 py-2 text-sm text-kumo-default focus:border-sky-500 focus:outline-none";

export function EncodeDecodeTool() {
	const [input, setInput] = useState("");
	const [result, setResult] = useState<EncodedAll>(EMPTY_RESULT);

	return (
		<div className="flex flex-col gap-4">
			<div>
				<label htmlFor="encode-decode-input" className="font-semibold">
					変換前
				</label>
				<textarea
					id="encode-decode-input"
					className={`${textareaClass} mt-1 min-h-20`}
					placeholder="（入力例）東京ドーム"
					value={input}
					onChange={(event) => setInput(event.target.value)}
				/>
			</div>
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					variant="primary"
					disabled={!input}
					onClick={() => setResult(encodeAll(input))}
				>
					一括エンコード
				</Button>
				<Button
					type="button"
					variant="secondary"
					disabled={!input}
					onClick={() => setResult(decodeAll(input))}
				>
					一括デコード
				</Button>
			</div>
			{OUTPUT_FIELDS.map((field) => (
				<div key={field.key}>
					<label
						htmlFor={`encode-decode-${field.key}`}
						className="font-semibold"
					>
						{field.label}
					</label>
					<textarea
						id={`encode-decode-${field.key}`}
						className={`${textareaClass} mt-1 min-h-12`}
						placeholder={field.placeholder}
						value={result[field.key]}
						readOnly
					/>
				</div>
			))}
		</div>
	);
}
