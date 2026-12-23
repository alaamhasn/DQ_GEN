#!/usr/bin/env python3
"""
Reset / Rebuild Data-Workspace-Documenter.html to Clean Defaults
================================================================

Zero-dependency Python 3 script (standard library only) that resets
``Data-Workspace-Documenter.html`` to a clean, shareable, 100% offline
single-file build using the current project sources.

Usage:
  python reset_single_file.py
  python reset_single_file.py --out path/to/share.html
  python reset_single_file.py --wipe-on-first-open --out Data-Workspace-Documenter-Clean.html
  python reset_single_file.py --from-git
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
DEFAULT_OUT = ROOT_DIR / "Data-Workspace-Documenter.html"

SCRIPT_ORDER = [
    "config.js",
    "lib/jspdf.umd.min.js",
    "lib/jspdf.plugin.autotable.min.js",
    "lib/pdf.min.js",
    "__PDF_WORKER_BOOTSTRAP__",
    "lib/xlsx.full.min.js",
    "lib/chart.umd.min.js",
    "defaults.js",
    "app.js",
    "pdf-report.js",
    "breakdown-studio.js",
    "unified-studio.js",
    "workspace-enhancements.js",
    "studio-pro-features.js",
    "workspace-pro-suite.js",
]


def read_text(rel: str) -> str:
    return (ROOT_DIR / rel).read_text(encoding="utf-8")


def read_base64(rel: str) -> str:
    return base64.b64encode((ROOT_DIR / rel).read_bytes()).decode("ascii")


def format_kb(num_bytes: int) -> str:
    return f"{num_bytes / 1024:.1f} KB"


def escape_script_close(js: str) -> str:
    return re.sub(r"</script", r"<\/script", js, flags=re.IGNORECASE)


def escape_style_close(css: str) -> str:
    return re.sub(r"</style", r"<\/style", css, flags=re.IGNORECASE)


def sanitize_config_js(js: str) -> str:
    """Reset author contact fields in the inlined config.js copy only.

    The source file ``config.js`` on disk is never modified.
    """
    for field in ("username", "useremail", "userphone"):
        pattern = re.compile(
            rf'^(\s*{field}\s*:\s*)(?:null|"[^"]*"|\'[^\']*\')(\s*,?)',
            flags=re.MULTILINE,
        )
        js = pattern.sub(lambda m: f"{m.group(1)}null{m.group(2)}", js, count=1)
    return js


def build_wipe_snippet(build_id: str) -> str:
    """One-time boot snippet that clears local DQD state once per build ID."""
    build_id_json = json.dumps(build_id)
    return f"""<script>
/* === ONE-TIME CLEAN RESET ON FIRST OPEN (--wipe-on-first-open) === */
(function () {{
  var RESET_ID = {build_id_json};
  var FLAG_KEY = 'DQD_WIPED_BUILD_ID';
  try {{
    if (localStorage.getItem(FLAG_KEY) === RESET_ID) {{
      return;
    }}
    // Clear all DQD / dqd localStorage keys first
    var keysToRemove = [];
    for (var i = 0; i < localStorage.length; i++) {{
      var k = localStorage.key(i);
      if (k && /^dqd_/i.test(k)) keysToRemove.push(k);
    }}
    for (var j = 0; j < keysToRemove.length; j++) {{
      localStorage.removeItem(keysToRemove[j]);
    }}
    // Mark immediately so reload can never loop
    localStorage.setItem(FLAG_KEY, RESET_ID);
    try {{ sessionStorage.clear(); }} catch (_) {{}}

    // Prevent app from opening IndexedDB during this single wipe pass
    try {{
      var origAddEvent = document.addEventListener.bind(document);
      document.addEventListener = function (type, listener, opts) {{
        if (type === 'DOMContentLoaded') return;
        return origAddEvent(type, listener, opts);
      }};
    }} catch (_) {{}}

    var finished = false;
    var finishAndReload = function () {{
      if (finished) return;
      finished = true;
      window.location.reload();
    }};

    if (window.indexedDB && typeof window.indexedDB.deleteDatabase === 'function') {{
      try {{
        var req = window.indexedDB.deleteDatabase('DQD_Database_v1');
        req.onsuccess = finishAndReload;
        req.onerror = finishAndReload;
        req.onblocked = function () {{ setTimeout(finishAndReload, 400); }};
        setTimeout(finishAndReload, 1500);
        return;
      }} catch (_) {{}}
    }}
    finishAndReload();
  }} catch (err) {{
    console.warn('One-time workspace reset skipped:', err);
  }}
}})();
</script>"""


def write_atomic(out_path: Path, data: bytes) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_name(f".{out_path.name}.{uuid.uuid4().hex}.tmp")
    try:
        tmp_path.write_bytes(data)
        os.replace(tmp_path, out_path)
    finally:
        if tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass


def restore_from_git(out_path: Path) -> int:
    print("=== Restoring Data-Workspace-Documenter.html from git HEAD ===")
    try:
        res = subprocess.run(
            ["git", "-C", str(ROOT_DIR), "show", "HEAD:Data-Workspace-Documenter.html"],
            capture_output=True,
            check=True,
        )
    except FileNotFoundError:
        print("ERROR: git is not installed or not on PATH.", file=sys.stderr)
        return 1
    except subprocess.CalledProcessError as exc:
        msg = exc.stderr.decode("utf-8", errors="replace").strip()
        print(f"ERROR: Could not read HEAD:Data-Workspace-Documenter.html: {msg}", file=sys.stderr)
        return 1

    write_atomic(out_path, res.stdout)
    sha = hashlib.sha256(res.stdout).hexdigest()
    total = len(res.stdout)
    print(f"Output:  {out_path}")
    print(f"Size:    {format_kb(total)} ({total / (1024 * 1024):.2f} MB)")
    print(f"SHA-256: {sha}")
    print("Restore from git HEAD completed successfully!")
    return 0


def build_clean_bundle(out_path: Path, wipe_on_first_open: bool) -> int:
    print("=== Resetting Single-File Offline HTML Bundle to Clean Defaults ===")
    timestamp = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    build_id = f"{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:8]}"
    html = read_text("index.html")

    assets: list[tuple[str, int]] = []

    def track(label: str, num_bytes: int) -> None:
        assets.append((label, num_bytes))

    # 1. Inline logo & favicon as Base64 data URIs
    logo_b64 = read_base64("assets/logo.png")
    logo_data_uri = f"data:image/png;base64,{logo_b64}"
    track("assets/logo.png (data URI)", len(logo_data_uri.encode("utf-8")))

    favicon_b64 = read_base64("favicon.ico")
    favicon_data_uri = f"data:image/x-icon;base64,{favicon_b64}"
    track("favicon.ico (data URI)", len(favicon_data_uri.encode("utf-8")))

    html = re.sub(
        r'<link\s+rel="icon"\s+id="app-favicon"\s+href="assets/logo\.png"\s+type="image/png">',
        lambda _: f'<link rel="icon" id="app-favicon" href="{logo_data_uri}" type="image/png">',
        html,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r'<link\s+rel="shortcut icon"\s+href="favicon\.ico">',
        lambda _: f'<link rel="shortcut icon" href="{favicon_data_uri}">',
        html,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r'(<img\s+[^>]*?)src="assets/logo\.png"',
        lambda m: f'{m.group(1)}src="{logo_data_uri}"',
        html,
        flags=re.IGNORECASE,
    )

    # 2. Inline styles.css
    css_content = escape_style_close(read_text("styles.css"))
    track("styles.css", len(css_content.encode("utf-8")))
    css_tag_re = re.compile(
        r'<link\s+rel="stylesheet"\s+href="styles\.css(?:\?[^"]*)?">',
        flags=re.IGNORECASE,
    )
    if not css_tag_re.search(html):
        print("ERROR: Could not find styles.css link tag in index.html", file=sys.stderr)
        return 1
    html = css_tag_re.sub(
        lambda _: f"<style>\n/* === INLINED: styles.css === */\n{css_content}\n</style>",
        html,
        count=1,
    )

    # 3. Inline search_keywords.json & runtime flags
    search_keywords_json = "[]"
    keywords_path = ROOT_DIR / "search_keywords.json"
    if keywords_path.exists():
        search_keywords_json = escape_script_close(keywords_path.read_text(encoding="utf-8"))
        track("search_keywords.json (inlined)", len(search_keywords_json.encode("utf-8")))

    script_parts: list[str] = [
        f"""<script>
/* === SINGLE-FILE RUNTIME FLAGS === */
window.DQD_SINGLE_FILE_MODE = true;
window.DQD_INLINE_LOGO_DATA_URL = {json.dumps(logo_data_uri)};
window.DQD_SEARCH_KEYWORDS = {search_keywords_json};
</script>"""
    ]

    if wipe_on_first_open:
        script_parts.append(build_wipe_snippet(build_id))

    # 4. Inline scripts in exact load order
    for item in SCRIPT_ORDER:
        if item == "__PDF_WORKER_BOOTSTRAP__":
            worker_b64 = read_base64("lib/pdf.worker.min.js")
            track("lib/pdf.worker.min.js (base64 blob worker)", len(worker_b64.encode("utf-8")))
            script_parts.append(
                f"""<script type="text/plain" id="dqd-pdf-worker-b64">{worker_b64}</script>
<script>
/* === INLINED PDF.JS BLOB WORKER BOOTSTRAP === */
(function () {{
  try {{
    var b64El = document.getElementById('dqd-pdf-worker-b64');
    if (b64El && window.pdfjsLib && window.Blob && window.URL && URL.createObjectURL) {{
      var raw = atob(b64El.textContent.trim());
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) {{
        bytes[i] = raw.charCodeAt(i);
      }}
      var workerBlob = new Blob([bytes], {{ type: 'application/javascript' }});
      window.DQD_PDF_WORKER_BLOB_URL = URL.createObjectURL(workerBlob);
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = window.DQD_PDF_WORKER_BLOB_URL;
      b64El.textContent = '';
    }}
  }} catch (e) {{
    console.warn('PDF.js inline Blob worker initialization skipped:', e);
  }}
}})();
</script>"""
            )
            continue

        raw_js = read_text(item)
        if item == "config.js":
            raw_js = sanitize_config_js(raw_js)
        js = escape_script_close(raw_js)
        track(item, len(js.encode("utf-8")))
        script_parts.append(f"<script>\n/* === INLINED: {item} === */\n{js}\n</script>")

    # 5. Replace external script block
    script_block_re = re.compile(r"<!-- BUNDLED LIBRARIES[\s\S]*?(?=</body>)", flags=re.IGNORECASE)
    if not script_block_re.search(html):
        print("ERROR: Could not find <!-- BUNDLED LIBRARIES ... --> block in index.html", file=sys.stderr)
        return 1

    combined_scripts = (
        f"<!-- INLINED SINGLE-FILE BUNDLE (100% Offline, Reset {timestamp}) -->\n"
        + "\n".join(script_parts)
        + "\n"
    )
    html = script_block_re.sub(lambda _: combined_scripts, html, count=1)

    # 6. Sanity check HTML shell outside inlined JS libraries
    head_html = html.split("<body", 1)[0]
    body_before_bundle = ""
    if "<!-- INLINED SINGLE-FILE BUNDLE" in html and "<body" in html:
        body_before_bundle = html.split("<!-- INLINED SINGLE-FILE BUNDLE", 1)[0].split("<body", 1)[1]
    shell_html = head_html + body_before_bundle
    leftover_scripts = re.findall(r'<script[^>]+src="[^"]+"', shell_html, flags=re.IGNORECASE)
    leftover_styles = re.findall(r'<link[^>]+href="styles\.css[^"]*"', shell_html, flags=re.IGNORECASE)
    if leftover_scripts or leftover_styles:
        print(
            f"ERROR: Leftover external references detected: scripts={leftover_scripts} styles={leftover_styles}",
            file=sys.stderr,
        )
        return 1

    mode_note = "wipe-on-first-open enabled" if wipe_on_first_open else "standard clean default build"
    banner = (
        "<!--\n"
        "  Data Workspace Documenter — Standalone Single-File Offline Edition\n"
        f"  Generated by reset_single_file.py on {timestamp} ({mode_note})\n"
        "  Author contact defaults reset to null. No server or sibling files required.\n"
        "-->\n"
    )
    raw_out = (banner + html).encode("utf-8")
    write_atomic(out_path, raw_out)
    sha = hashlib.sha256(raw_out).hexdigest()

    print("\nInlined Asset Breakdown:")
    for label, num_bytes in assets:
        print(f"  - {label:<46} {format_kb(num_bytes):>10}")
    print("-" * 60)
    print(f"Output:  {out_path}")
    print(f"Size:    {format_kb(len(raw_out))} ({len(raw_out) / (1024 * 1024):.2f} MB)")
    print(f"Mode:    {mode_note}")
    print(f"SHA-256: {sha}")
    print("Clean reset completed successfully!")
    print(
        "\nTip: Share the file directly, or use:\n"
        "  python reset_single_file.py --wipe-on-first-open --out Data-Workspace-Documenter-Clean.html\n"
        "  (clears any prior browser IndexedDB/localStorage data once on the recipient's first open)"
    )
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Reset/rebuild Data-Workspace-Documenter.html to a clean shareable default state."
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT,
        help="Output HTML file path (default: Data-Workspace-Documenter.html next to this script).",
    )
    parser.add_argument(
        "--wipe-on-first-open",
        action="store_true",
        help="Inject a one-time boot reset that clears DQD IndexedDB/localStorage once on first open.",
    )
    parser.add_argument(
        "--from-git",
        action="store_true",
        help="Restore Data-Workspace-Documenter.html directly from git HEAD instead of rebuilding.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    out_path = args.out if args.out.is_absolute() else (Path.cwd() / args.out).resolve()
    if args.from_git:
        if args.wipe_on_first_open:
            print("ERROR: --from-git cannot be combined with --wipe-on-first-open.", file=sys.stderr)
            return 1
        return restore_from_git(out_path)
    return build_clean_bundle(out_path, wipe_on_first_open=args.wipe_on_first_open)


if __name__ == "__main__":
    raise SystemExit(main())
