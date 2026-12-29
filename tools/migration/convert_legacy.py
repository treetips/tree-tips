#!/usr/bin/env python3
"""旧 tree-tips (tree-tips.bk) の Java/JSP アプリを変換し、新アプリ用の記事データを生成する。

使い方:
    python3 tools/migration/convert_legacy.py <旧アプリのパス> <出力先ディレクトリ>

出力先に以下を生成する。
- src/lib/articles.json（カテゴリ・サブグループ・記事メタデータと本文HTML）
- public/static/...（本文から参照される画像等）
- public/ogp/...（カテゴリ別OG画像）
- public/sitemap.xml / public/robots.txt

変換の要点は README と docs/design/deploy.md を参照。
"""

import json
import re
import shutil
import sys
from pathlib import Path

WAR = Path("war")
SRC_DIR = Path("src/tips/tree")

# 旧アプリの動的機能のうち新アプリへ移行しないページ（パス -> 画面に表示する注意書き）
DROPPED_TOOL_NOTICES = {
    "/webtool/geocoding/": "このツールは旧Google App Engineのサーバー側でジオコーディングを行っていました。新サイトでは提供していません。現在のジオコーディングツールは tree-maps をご利用ください。",
    "/webtool/prot_by_coordinate/": "このツールはGoogle Maps APIを使う機能でした（APIキーが必要なため）。新サイトでは提供していません。地図へのプロットは tree-maps をご利用ください。",
    "/webtool/get_hatebu_count/": "このツールははてなブックマークのXML-RPC APIから件数を取得する機能でした。新サイトでは提供していません。",
}

# 新サイトに載せないページとカテゴリ（カテゴリCDは Menu1 のもの）
EXCLUDE_PATHS = {
    "/inquiry/",
    "/ranking/",
    "/ranking/access/",
    "/ranking/hatena/",
    "/livedemo/",
    "/livedemo/google/webstarterkit/",
}
EXCLUDED_CATEGORY_CDS = {15, 16}  # ランキング / Live Demo

# Reactコンポーネントとして再実装するツール（パス -> マーカー名）
TOOL_MARKERS = {
    "/mysql/tool/web/calc_query_cache_ratio/": "query-cache-ratio",
    "/webtool/encode_decode/": "encode-decode",
}

# 本文内でインライン展開する include
INLINE_PREFIXES = ("/view/solr/parts/", "/view/webtool/parts/")
# 本文内から取り除く include
STRIP_PREFIXES = (
    "/view/common/advertise/",
    "/view/common/modal/",
    "/view/common/sitesearch/",
    "/view/common/social/",
    "/view/layout/",
    "/view/main/parts/",
)
STRIP_EXACT = {
    "/view/common/ranking.jsp",
    "/view/common/hatena_bookmark_count.jsp",
    "/view/common/rss.jsp",
}


def parse_java_string(text: str, start: int) -> tuple[str, int]:
    """text[start] が '"' のとき、Java文字列リテラルをパースして (値, 終端位置) を返す。"""
    assert text[start] == '"'
    out = []
    i = start + 1
    while i < len(text):
        ch = text[i]
        if ch == "\\" and i + 1 < len(text):
            nxt = text[i + 1]
            out.append({"n": "\n", "t": "\t", "r": "\r"}.get(nxt, nxt))
            i += 2
        elif ch == '"':
            return "".join(out), i + 1
        else:
            out.append(ch)
            i += 1
    raise ValueError("unterminated string literal")


def parse_string_constants(text: str) -> dict[str, str]:
    """public static final String NAME = "..."; を抽出する。"""
    result = {}
    for m in re.finditer(r'public\s+static\s+final\s+String\s+(\w+)\s*=\s*"', text):
        value, _ = parse_java_string(text, m.end() - 1)
        result[m.group(1)] = value
    return result


def parse_string_list_constants(text: str) -> dict[str, list[str]]:
    """public static final List<String> NAME = newArrayList("...", ...); を抽出する。"""
    result = {}
    for m in re.finditer(r"public\s+static\s+final\s+List<String>\s+(\w+)\s*=\s*newArrayList\(", text):
        values = []
        i = m.end()
        while i < len(text):
            if text[i] == '"':
                value, i = parse_java_string(text, i)
                values.append(value)
            elif text[i] == ")":
                break
            else:
                i += 1
        result[m.group(1)] = values
    return result


def parse_url_constants(root: Path) -> dict[str, str]:
    """Url.java の定数を Url.クラス.定数名 -> 値 に解決する。"""
    text = (SRC_DIR / "Url.java").read_text(encoding="utf-8")
    raw: dict[str, str] = {}
    # static class の範囲ごとに名前空間を付ける
    for cm in re.finditer(r"public\s+static\s+class\s+(\w+)\s*\{", text):
        cls = cm.group(1)
        # 次の static class かファイル終端までを範囲とする (単純化: decltype順)
        seg_start = cm.end()
        nxt = re.search(r"public\s+static\s+class\s+\w+\s*\{", text[seg_start:])
        seg = text[seg_start:] if not nxt else text[seg_start : seg_start + nxt.start()]
        for m in re.finditer(r"public\s+static\s+final\s+String\s+(\w+)\s*=\s*([^;]+);", seg):
            raw[f"Url.{cls}.{m.group(1)}"] = m.group(2).strip()
    # 参照を解決する (fixpoint)
    resolved: dict[str, str] = {}
    pending = dict(raw)
    while pending:
        progressed = False
        for key, expr in list(pending.items()):
            parts = [p.strip() for p in expr.split("+")]
            values = []
            ok = True
            for part in parts:
                if part.startswith('"'):
                    v, _ = parse_java_string(part, 0)
                    values.append(v)
                elif part in resolved:
                    values.append(resolved[part])
                elif re.fullmatch(r"\w+", part) and f"Url.{key.split('.')[1]}.{part}" in resolved:
                    values.append(resolved[f"Url.{key.split('.')[1]}.{part}"])
                else:
                    ok = False
                    break
            if ok:
                resolved[key] = "".join(values)
                del pending[key]
                progressed = True
        if not progressed:
            raise ValueError(f"解決できないURL定数: {sorted(pending)}")
    # クラス定数の単独参照用に Url.CLASS.NAME だけでなく最終セグメントでも引けるようにする
    return resolved


def eval_url_expr(expr: str, url_map: dict[str, str]) -> str:
    parts = [p.strip() for p in expr.split("+")]
    out = []
    for part in parts:
        if part.startswith('"'):
            v, _ = parse_java_string(part, 0)
            out.append(v)
        else:
            out.append(url_map[part])
    return "".join(out)


def parse_menu1(url_map: dict[str, str]) -> list[dict]:
    text = (SRC_DIR / "constants/Menu1.java").read_text(encoding="utf-8")
    categories = []
    for m in re.finditer(
        r'(?m)^\s*(\w+)\((\d+),\s*"', text
    ):
        # 各エントリを直後の string x3 と uri トークンまでパースする
        i = m.end() - 1
        strings = []
        for _ in range(3):
            while text[i] != '"':
                i += 1
            v, i = parse_java_string(text, i)
            strings.append(v)
            while text[i] not in ',"':
                i += 1
            if text[i] == ",":
                i += 1
        while text[i] in " \t\n,":
            i += 1
        if text[i] == '"':
            path, _ = parse_java_string(text, i)
        else:
            j = i
            while text[j] not in ",)":
                j += 1
            uri_expr = text[i:j].strip()
            path = eval_url_expr(uri_expr, url_map) if uri_expr else ""
        categories.append(
            {
                "name": m.group(1),
                "cd": int(m.group(2)),
                "title": strings[0],
                "shortTitle": strings[1],
                "titleEn": strings[2],
                "path": path,
            }
        )
    return categories


def parse_menu2(categories: list[dict]) -> list[dict]:
    by_name = {c["name"]: c for c in categories}
    text = (SRC_DIR / "constants/Menu2.java").read_text(encoding="utf-8")
    text = re.sub(r"//[^\n]*", "", text)
    groups = []
    for m in re.finditer(r"(\w+)\(Menu1\.(\w+)\.getCd\(\),\s*(\d+),\s*\"", text):
        i = text.index('"', m.end() - 1)
        title, _ = parse_java_string(text, i)
        if title:
            groups.append(
                {"name": m.group(1), "categoryCd": by_name[m.group(2)]["cd"], "cd": int(m.group(3)), "title": title}
            )
    return groups


def parse_menu3(url_map, titles, descriptions, categories):
    category_by_name = {c["name"]: c for c in categories}
    text = (SRC_DIR / "constants/Menu3.java").read_text(encoding="utf-8")
    # コメント (// 以降) を除去する。対象範囲にURL文字列は含まれない。
    text = re.sub(r"//[^\n]*", "", text)
    entries = {}
    pattern = re.compile(
        r"(\w+)\(Menu1\.(\w+)\.getCd\(\),\s*"
        r"Menu2\.(\w+)\.getCd\(\),\s*(\d+),\s*"
        r"Title\.(\w+),\s*Description\.(\w+),\s*"
        r"(Url\.[\w.]+(?:\s*\+\s*Url\.[\w.]+)*),\s*(true|false),\s*"
        r'DateUtils\.getTimestamp\("([^"]*)"\)\)'
    )
    for m in pattern.finditer(text):
        name, menu1, menu2, cd, title_key, desc_key, uri_expr, _flag, date = m.groups()
        # cd は重複するエントリがあるため (旧コードの誤記)、名前で保持し cd 側は先勝ちとする
        entries[name] = {
            "name": name,
            "categoryCd": category_by_name[menu1]["cd"],
            "menu2": menu2,
            "cd": int(cd),
            "title": titles[title_key],
            "description": descriptions[desc_key],
            "url": eval_url_expr(uri_expr, url_map),
            "date": date,
        }
    return entries


def parse_pages() -> list[dict]:
    """*Page.java から ルート -> Menu3.cd -> JSPファイル の対応を抽出する。"""
    pages = []
    for path in sorted(SRC_DIR.glob("*Page.java")):
        if path.name in ("BasePage.java", "AjaxPage.java", "RssPage.java"):
            continue
        text = path.read_text(encoding="utf-8")
        # 行頭コメントを除去する (コメントアウトされたアクションを除外)
        text = "\n".join(line for line in text.splitlines() if not line.lstrip().startswith("//"))
        page_m = re.search(r'@Page\("([^"]*)"\)', text)
        base_m = re.search(r'BASE_PATH\s*=\s*"([^"]*)"', text)
        if not page_m or not base_m:
            continue
        base = page_m.group(1)
        jsp_base = base_m.group(1)
        # メソッド単位に分割する
        chunks = re.split(r"(@ActionPath\(\"([^\"]*)\"\)|@Default)", text)
        # chunks: [前置, 区切り, actionPath, 本文, 区切り, None, 本文, ...] の繰り返し
        i = 1
        while i < len(chunks):
            sep = chunks[i]
            action = chunks[i + 1] if sep.startswith("@ActionPath") else ""
            body = chunks[i + 2] if i + 2 < len(chunks) else ""
            i += 3
            title_m = re.search(r"setTitle\(Menu3\.(\w+)\)", body)
            file_m = re.search(r'getFilePath\(BASE_PATH,\s*"([^"]*)"\)', body)
            if not title_m or not file_m:
                continue
            route = base + action
            pages.append(
                {
                    "path": route,
                    "menu3": title_m.group(1),
                    "jsp": WAR / jsp_base.lstrip("/") / file_m.group(1),
                }
            )
    return pages


def find_import_end(text: str, start: int) -> int:
    """<c:import ...> 開始位置 start から対応する </c:import> の直後 (自己閉鎖ならその直後) を返す。"""
    tag_end = text.index(">", start)
    if text[start:tag_end].rstrip().endswith("/"):
        return tag_end + 1
    depth = 1
    pos = tag_end + 1
    while pos < len(text):
        nxt_open = text.find("<c:import", pos)
        nxt_close = text.find("</c:import>", pos)
        if nxt_close == -1:
            raise ValueError("unclosed c:import")
        if nxt_open != -1 and nxt_open < nxt_close:
            depth += 1
            pos = text.index(">", nxt_open) + 1
        else:
            depth -= 1
            pos = nxt_close + len("</c:import>")
            if depth == 0:
                return pos
    raise ValueError("unclosed c:import")


def find_param_end(text: str, content_start: int) -> int:
    """<c:param name="content"> の本文開始 content_start から対応する </c:param> の開始位置を返す。"""
    depth = 1
    pos = content_start
    while pos < len(text):
        nxt_open = text.find("<c:param", pos)
        nxt_close = text.find("</c:param>", pos)
        if nxt_close == -1:
            raise ValueError("unclosed c:param")
        if nxt_open != -1 and nxt_open < nxt_close:
            # 自己閉鎖でない param のみ深くする
            tag_end = text.index(">", nxt_open)
            if not text[nxt_open:tag_end].rstrip().endswith("/"):
                depth += 1
            pos = tag_end + 1
        else:
            depth -= 1
            if depth == 0:
                return nxt_close
            pos = nxt_close + len("</c:param>")
    raise ValueError("unclosed content param")


def strip_jsp_noise(text: str) -> str:
    text = re.sub(r"<%--.*?--%>", "", text, flags=re.S)
    text = re.sub(r"<%@.*?%>", "", text, flags=re.S)
    text = re.sub(r"<%.*?%>", "", text, flags=re.S)
    return text


def process_fragment(text: str, menu3_by_cd: dict, report: list[str], depth: int = 0) -> str:
    """include の展開/除去と EL 置換を行う。"""
    if depth > 8:
        raise ValueError("include depth exceeded")
    # <c:import> を処理する
    out = []
    pos = 0
    while True:
        m = re.search(r"<c:import\b", text[pos:])
        if not m:
            out.append(text[pos:])
            break
        start = pos + m.start()
        out.append(text[pos:start])
        tag_end = text.index(">", start)
        url_m = re.search(r'url="([^"]*)"', text[start:tag_end])
        url = url_m.group(1) if url_m else ""
        end = find_import_end(text, start)
        if url.startswith(INLINE_PREFIXES):
            frag_path = WAR / url.lstrip("/")
            frag = frag_path.read_text(encoding="utf-8")
            frag = strip_jsp_noise(frag)
            out.append(process_fragment(frag, menu3_by_cd, report, depth + 1))
        elif url.startswith(STRIP_PREFIXES) or url in STRIP_EXACT:
            pass
        else:
            report.append(f"未処理のimport: {url}")
            out.append(process_fragment(text[start:end], menu3_by_cd, report, depth + 1))
        pos = end
    text = "".join(out)
    # EL 置換
    def menu3_ref(m: re.Match) -> str:
        cd = int(m.group(1))
        entry = menu3_by_cd.get(cd)
        if entry is None:
            report.append(f"未知のMenu3参照: {cd}")
            return ""
        return entry["url"] if m.group(2) == "uri" else entry["title"]

    text = re.sub(r"\$\{cf:getMenu3\((\d+)\)\.(uri|title)\}", menu3_ref, text)
    text = text.replace('${f:h("$")}', "$")
    text = text.replace("\\${", "${")
    for m in re.finditer(r"\$\{[^}]*\}", text):
        report.append(f"未置換のEL: {m.group(0)}")
    return text


def clean_html(html: str, path: str) -> str:
    # lazyload 画像を実画像に差し替える
    def lazy_repl(m: re.Match) -> str:
        tag = m.group(0)
        original = re.search(r'data-original="([^"]*)"', tag)
        if original:
            tag = re.sub(r'src="[^"]*"', f'src="{original.group(1)}"', tag, count=1)
        tag = re.sub(r'\sdata-original="[^"]*"', "", tag)
        tag = tag.replace("btn-primary", "").replace(" lazy", "")
        return tag

    html = re.sub(r"<img\b[^>]*>", lazy_repl, html)
    # 地図ツール用の空キャンバスを除去する
    html = re.sub(r'<div\b[^>]*\bid="(?:map_canvas|googlemap_canvas)"[^>]*>\s*</div>', "", html, flags=re.I)
    # script / iframe を除去する
    html = re.sub(r"<script\b[^>]*>.*?</script\s*>", "", html, flags=re.S | re.I)
    html = re.sub(r"<script\b[^>]*/>", "", html, flags=re.I)

    def iframe_repl(m: re.Match) -> str:
        src = m.group(1)
        return f'<p><a href="{src}" target="_blank" rel="noopener noreferrer">{src}</a></p>'

    html = re.sub(r'<iframe\b[^>]*\bsrc="([^"]*)"[^>]*(?:/>|>.*?</iframe\s*>)', iframe_repl, html, flags=re.S | re.I)
    # イベントハンドラ属性と javascript: リンクを除去する
    html = re.sub(r'\son\w+\s*=\s*"[^"]*"', "", html, flags=re.I)
    html = re.sub(r'\son\w+\s*=\s*\'[^\']*\'', "", html, flags=re.I)
    html = re.sub(r'href\s*=\s*"javascript:[^"]*"', 'href="#"', html, flags=re.I)
    # 自サイトへの絶対リンクを相対化する
    html = re.sub(r'href="https?://tree-tips\.appspot\.com(/[^"]*)?"', lambda m: f'href="{m.group(1) or "/"}"', html)
    html = re.sub(r'href="//tree-tips\.appspot\.com(/[^"]*)?"', lambda m: f'href="{m.group(1) or "/"}"', html)
    # target="_blank" に rel を補う
    def blank_repl(m: re.Match) -> str:
        tag = m.group(0)
        if "rel=" in tag:
            return re.sub(r'rel="([^"]*)"', lambda r: f'rel="{r.group(1)} noopener noreferrer"', tag, count=1)
        return tag[:-1] + ' rel="noopener noreferrer">'

    html = re.sub(r'<a\b[^>]*target="_blank"[^>]*>', blank_repl, html)
    return html


def extract_body(jsp_path: Path, menu3_by_cd: dict, report: list[str]) -> str:
    text = jsp_path.read_text(encoding="utf-8")
    text = strip_jsp_noise(text)
    m = re.search(r'<c:param\s+name="content"\s*>', text)
    if not m:
        report.append(f"content param が無いJSP: {jsp_path}")
        return ""
    end = find_param_end(text, m.end())
    body = text[m.end() : end]
    body = process_fragment(body, menu3_by_cd, report)
    # 残った c: タグ (<c:set> 等) を除去する。条件分岐の内側は残るため注意喚起する。
    if re.search(r"<c:(set|forEach|if|choose|when|otherwise)\b", body):
        report.append(f"cタグが残存: {jsp_path}")
    body = re.sub(r"<c:(set|param)\b[^>]*/>", "", body)
    body = re.sub(r"</?c:[a-zA-Z]+[^>]*>", "", body)
    return body


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: convert_legacy.py <旧アプリのパス> <出力先ディレクトリ>", file=sys.stderr)
        return 2
    legacy_root = Path(sys.argv[1]).resolve()
    out_root = Path(sys.argv[2]).resolve()
    # 旧アプリのディレクトリで作業する
    import os

    os.chdir(legacy_root)

    report: list[str] = []
    menu_text = (SRC_DIR / "constants/Menu.java").read_text(encoding="utf-8")
    titles = parse_string_constants(menu_text)
    descriptions = parse_string_list_constants(menu_text)
    url_map = parse_url_constants(legacy_root)
    categories = parse_menu1(url_map)
    for cat in categories:
        eyecatch = WAR / f"static/img/eyecatch/{cat['titleEn']}/main_eyecatch.png"
        cat["ogImage"] = (
            f"/static/img/eyecatch/{cat['titleEn']}/main_eyecatch.png"
            if eyecatch.is_file()
            else "/static/img/eyecatch/top/main_eyecatch.png"
        )
    groups = parse_menu2(categories)
    menu3_by_name = parse_menu3(url_map, titles, descriptions, categories)
    menu3_by_cd: dict[int, dict] = {}
    for e in menu3_by_name.values():
        menu3_by_cd.setdefault(e["cd"], e)
    group_by_name = {g["name"]: g for g in groups}
    category_by_cd = {c["cd"]: c for c in categories}

    pages = parse_pages()
    articles = []
    seen_paths = set()
    for page in pages:
        entry = menu3_by_name.get(page["menu3"])
        if entry is None:
            report.append(f"Menu3 に無い参照: {page['menu3']} ({page['path']})")
            continue
        path = page["path"]
        if path in seen_paths:
            report.append(f"重複パス: {path}")
            continue
        seen_paths.add(path)
        if path in EXCLUDE_PATHS or entry["categoryCd"] in EXCLUDED_CATEGORY_CDS:
            continue
        group = group_by_name.get(entry["menu2"])
        body = extract_body(page["jsp"], menu3_by_cd, report)
        # ツール用マーカー
        marker = TOOL_MARKERS.get(path)
        if path == "/webtool/encode_decode/":
            cut = body.find('<div class="row">')
            if cut != -1:
                body = body[:cut]
            body += f"\n<!--TOOL:{marker}-->\n"
        elif marker:
            body = re.sub(r"<form\b[^>]*>.*?</form\s*>", f"<!--TOOL:{marker}-->", body, flags=re.S | re.I)
        elif path in DROPPED_TOOL_NOTICES:
            # フォームやタブ等の操作UIを本文から切り捨てる
            for sep in ("<form", '<ul class="nav', "<table"):
                idx = body.find(sep)
                if idx != -1:
                    body = body[:idx]
                    break
        if path == "/profile/":
            # 簡単な経歴 の節は載せない
            career = re.search(r'<div class="page-header contents_title">\s*<h4>簡単な経歴</h4>', body)
            if career:
                body = body[: career.start()] + "\n</article>\n"
        body = clean_html(body, path)
        body = re.sub(r"\n{3,}", "\n\n", body).strip()
        # パスは正規化しない (旧URLを維持する)。末尾スラッシュも旧URLどおり。
        category_cd = entry["categoryCd"]
        if group:
            category_cd = group["categoryCd"]
        kind = "article"
        if path == "/":
            kind = "home"
        articles.append(
            {
                "cd": entry["cd"],
                "path": path,
                "title": entry["title"],
                "description": entry["description"],
                "date": entry["date"],
                "categoryCd": category_cd,
                "groupCd": group["cd"] if group else None,
                "kind": kind,
                "bodyHtml": body,
                "notice": DROPPED_TOOL_NOTICES.get(path),
            }
        )

    data = {
        "categories": [
            {k: c[k] for k in ("cd", "title", "shortTitle", "titleEn", "path", "ogImage")}
            for c in categories
            if c["cd"] not in EXCLUDED_CATEGORY_CDS
        ],
        "groups": [
            {"cd": g["cd"], "categoryCd": g["categoryCd"], "title": g["title"]}
            for g in groups
            if g["categoryCd"] not in EXCLUDED_CATEGORY_CDS
        ],
        "articles": articles,
    }

    lib_dir = out_root / "src/lib"
    lib_dir.mkdir(parents=True, exist_ok=True)
    (lib_dir / "articles.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )

    # 本文から参照される静的アセットとカテゴリ別OG画像をコピーする
    referenced = set()
    for article in articles:
        for m in re.finditer(r'(?:src|href)="(/static/[^"]+)"', article["bodyHtml"]):
            referenced.add(m.group(1).split("?")[0])
    for cat in categories:
        if cat["cd"] not in EXCLUDED_CATEGORY_CDS:
            referenced.add(cat["ogImage"])

    # 巨大なPNG (スクリーンショット等) はJPEGに変換して本文の参照も差し替える
    public_dir = out_root / "public"
    replacements: dict[str, str] = {}
    for ref in sorted(referenced):
        src = WAR / ref.lstrip("/")
        if src.is_file() and ref.endswith(".png") and src.stat().st_size > 3_000_000:
            jpg_ref = ref[: -len(".png")] + ".jpg"
            dest = public_dir / jpg_ref.lstrip("/")
            dest.parent.mkdir(parents=True, exist_ok=True)
            proc = shutil.which("sips")
            if proc:
                import subprocess

                subprocess.run(
                    [proc, "-s", "format", "jpeg", "-s", "formatOptions", "82", "-Z", "1600", str(src), "--out", str(dest)],
                    check=True,
                    capture_output=True,
                )
                replacements[ref] = jpg_ref
                report.append(f"巨大PNGをJPEG化: {ref} -> {jpg_ref}")
            else:
                report.append(f"sips が無いため巨大PNGをそのままコピー: {ref}")
    if replacements:
        for article in articles:
            for old, new in replacements.items():
                article["bodyHtml"] = article["bodyHtml"].replace(old, new)
        for cat in categories:
            if cat["ogImage"] in replacements:
                cat["ogImage"] = replacements[cat["ogImage"]]
        # JSONを書き直す
        (lib_dir / "articles.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
        referenced = {replacements.get(r, r) for r in referenced}

    copied = 0
    for ref in sorted(referenced):
        if ref in replacements.values():
            copied += 1
            continue
        src = WAR / ref.lstrip("/")
        if not src.is_file():
            report.append(f"参照アセットが見つからない: {ref}")
            continue
        dest = public_dir / ref.lstrip("/")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
        copied += 1

    # favicon
    favicon = WAR / "favicon.ico"
    if favicon.is_file():
        (public_dir / "favicon.ico").write_bytes(favicon.read_bytes())

    # sitemap.xml と robots.txt を生成する (ドメインは SITE_URL と合わせる)
    site_url = "https://tree-tips.treeregist.workers.dev"
    sitemap_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for article in sorted(articles, key=lambda a: a["path"]):
        loc = f"{site_url}{article['path']}"
        sitemap_lines.append("  <url>")
        sitemap_lines.append(f"    <loc>{loc}</loc>")
        sitemap_lines.append(f"    <lastmod>{article['date'][:10]}</lastmod>")
        sitemap_lines.append("  </url>")
    sitemap_lines.append("</urlset>")
    (public_dir / "sitemap.xml").write_text("\n".join(sitemap_lines) + "\n", encoding="utf-8")
    (public_dir / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {site_url}/sitemap.xml\n", encoding="utf-8"
    )

    print(f"articles: {len(articles)}")
    print(f"copied assets: {copied}")
    print(f"report ({len(report)}):")
    for line in report:
        print(f"  - {line}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
