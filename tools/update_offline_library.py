"""Synchronize the library in index.html with assets/catalog.js."""

import json
from html import escape
from pathlib import Path
from urllib.parse import urlsplit


site = Path(__file__).resolve().parent.parent
catalog = (site / "assets/catalog.js").read_text(encoding="utf-8")
apps = json.loads(catalog.split("window.IPA_APPS = ", 1)[1].strip().removesuffix(";"))


def download_link(label, url, app_name):
    if not url:
        return ""
    parsed = urlsplit(url)
    if parsed.scheme in {"https", "http"} and parsed.hostname:
        attributes = ' target="_blank" rel="noopener noreferrer"'
    elif not parsed.scheme and not parsed.netloc:
        path = (site / parsed.path).resolve()
        if not path.is_relative_to(site) or not path.is_file():
            return ""
        attributes = " download"
    else:
        return ""
    return (
        f'<a href="{escape(url)}" aria-label="{escape(f"{label} {app_name}")}"'
        f'{attributes}>{escape(label)}</a>'
    )


def library_entry(app):
    name = app["name"]
    details = " · ".join(app[field] for field in ("version", "credit") if app.get(field))
    label = "Tải IPA" if app.get("gameDataUrl") or app.get("languagePackUrl") else "Tải xuống"
    lines = ["              <li>", f"                <h3>{escape(name)}</h3>"]
    if details:
        lines.append(f'                <p class="small">{escape(details)}</p>')
    if app.get("description"):
        lines.append(f'                <p>{escape(app["description"])}</p>')
    for title, field in ((label, "url"), ("Tải data game", "gameDataUrl"), ("Tải tiếng Việt", "languagePackUrl")):
        link = download_link(title, app.get(field), name)
        if link:
            lines.append(f"                {link}")
    lines.append("              </li>")
    return "\n".join(lines)


index = site / "index.html"
start_marker = "<!-- offline-library:start -->"
end_marker = "<!-- offline-library:end -->"
before, section = index.read_text(encoding="utf-8").split(start_marker, 1)
_, after = section.split(end_marker, 1)
entries = "\n".join(library_entry(app) for app in apps)
index.write_text(f"{before}{start_marker}\n{entries}\n              {end_marker}{after}", encoding="utf-8")
