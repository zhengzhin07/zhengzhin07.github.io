"""Synchronize the fallback library, public catalog pages and sitemap."""

import json
import re
from datetime import date
from html import escape
from pathlib import Path
from unicodedata import normalize
from urllib.parse import urlsplit


site = Path(__file__).resolve().parent.parent
catalog = (site / "assets/catalog.js").read_text(encoding="utf-8")
apps = json.loads(catalog.split("window.IPA_APPS = ", 1)[1].strip().removesuffix(";"))
origin = "https://zhengzhin07.github.io/"
anonymous_credit = "Anonymous"
public_apps = [app for app in apps if app.get("publicPage")]
if any(not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", app["id"]) for app in public_apps):
    raise ValueError("Public catalog pages require URL-safe IDs")


def download_link(label, url, app_name, prefix=""):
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
        url = prefix + url
    else:
        return ""
    return (
        f'<a href="{escape(url)}" aria-label="{escape(f"{label} {app_name}")}"'
        f'{attributes}>{escape(label)}</a>'
    )


def credit_name(app):
    return normalize("NFC", " ".join((app.get("credit") or "").split()))


def library_entry(app):
    name = app["name"]
    credit = f"Cre: {credit_name(app) or anonymous_credit}"
    details = " · ".join(value for value in (app.get("version"), credit) if value)
    label = "Tải IPA" if app.get("gameDataUrl") or app.get("languagePackUrl") else "Tải xuống"
    lines = ["              <li>", f"                <h3>{escape(name)}</h3>", f'                <p class="small">{escape(details)}</p>']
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


def shell(title, description, route, prefix, content):
    return f'''<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} – ZhengzhinDev</title>
  <meta name="description" content="{escape(description)}">
  <link rel="canonical" href="{origin}{route}">
  <meta property="og:title" content="{escape(title)} – ZhengzhinDev">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:url" content="{origin}{route}">
  <meta property="og:site_name" content="ZhengzhinDev">
  <meta property="og:locale" content="vi_VN">
  <link rel="icon" href="{prefix}favicon.png" type="image/png" sizes="96x96">
  <script src="{prefix}assets/preferences.js?v=opening-20261207"></script>
  <link rel="stylesheet" href="{prefix}assets/site.css?v=sources-20261208">
  <link rel="stylesheet" href="{prefix}assets/motion.css?v=reveal-20261207">
  <link rel="stylesheet" href="{prefix}assets/studio.css?v=scroll-20261207">
  <link rel="stylesheet" href="{prefix}assets/catalog-pages.css?v=sources-20261208">
  <link rel="stylesheet" href="{prefix}assets/presentation.css?v=scroll-20261207">
  <link rel="stylesheet" href="{prefix}assets/glass.css?v=clear-contrast-20261210">
  <script defer src="{prefix}assets/motion.js?v=reveal-20261207"></script>
</head>
<body>
  <header class="site-header"><div class="shell public-catalog-header">
    <a class="brand" href="{prefix}./"><img class="brand-avatar" src="{prefix}assets/brand-avatar.webp" width="32" height="32" alt="">ZhengzhinDev</a>
    <a class="text-link" href="{prefix}./#library">Mở thư viện</a>
  </div></header>
  <main class="shell public-catalog">{content}</main>
  <footer class="site-footer"><div class="shell footer-content"><a href="{prefix}about.html">Giới thiệu ZhengzhinDev</a><a href="{prefix}./#terms">Điều khoản sử dụng</a></div></footer>
</body>
</html>
'''


def public_route(app):
    return f'ung-dung/{app["id"]}.html'


def entry_link(app):
    if app.get("publicPage"):
        return public_route(app)
    return f'./?app={app["id"]}#library'


def directory_card(app):
    thumb = app.get("icon") or "assets/favicon.svg"
    meta = " · ".join(value for value in (app.get("typeLabel"), app.get("version")) if value)
    return f'''<li data-motion-reveal><a class="public-catalog-card" href="{escape(entry_link(app))}">
      <img src="{escape(thumb)}" width="42" height="42" alt="" loading="lazy">
      <span><strong>{escape(app["name"])}</strong><small>{escape(meta)}</small></span><span aria-hidden="true">→</span>
    </a></li>'''


def directory_group(number, label, entries):
    cards = "\n".join(directory_card(app) for app in entries)
    heading_id = f"public-source-{number}"
    return f'''
      <section class="public-source-group" aria-labelledby="{heading_id}">
        <header class="source-group-heading" data-motion-reveal>
          <div class="source-group-title"><span>Cre</span><h2 id="{heading_id}">{escape(label)}</h2></div>
          <span class="source-group-count">{len(entries)} mục</span>
        </header>
        <ul class="public-catalog-list">
{cards}
        </ul>
      </section>'''


def display_date(value):
    return date.fromisoformat(value).strftime("%d/%m/%Y") if value else ""


def app_detail(app):
    name = app["name"]
    thumb = app.get("icon") or "assets/favicon.svg"
    details = {
        "Phiên bản": app.get("version"), "Loại tệp": app.get("typeLabel"),
        "Cập nhật": display_date(app.get("date")), "Cre": credit_name(app) or anonymous_credit, "Tên tệp": app.get("filename"),
    }
    fields = "".join(f'<div><dt>{label}</dt><dd>{escape(value)}</dd></div>' for label, value in details.items() if value)
    label = "Tải IPA" if app.get("gameDataUrl") or app.get("languagePackUrl") else "Tải xuống"
    links = "".join(download_link(action, app.get(field), name, "../") for action, field in (
        (label, "url"), ("Tải data game", "gameDataUrl"), ("Tải tiếng Việt", "languagePackUrl")
    ))
    preview = f'\n      <img class="public-catalog-preview" src="../{escape(app["preview"])}" alt="Xem trước {escape(name)}">' if app.get("preview") else ""
    family = app.get("releaseFamily")
    versions = "".join(f'<li><a href="../{escape(entry_link(other))}">{escape(other["name"])} · {escape(other["version"])}</a></li>'
                       for other in apps if family and other is not app and other.get("releaseFamily") == family)
    related = f'\n      <h2>Phiên bản khác</h2><ul class="public-versions">{versions}</ul>' if versions else ""
    return f'''
    <nav class="public-catalog-breadcrumb" aria-label="Đường dẫn"><a href="../kho-ipa.html">Danh mục IPA</a><span aria-hidden="true">/</span><span>{escape(name)}</span></nav>
    <article class="surface-panel public-catalog-panel">
      <header><img class="public-app-icon" src="../{escape(thumb)}" width="68" height="68" alt=""><h1>{escape(name)}</h1></header>
      <p>{escape(app.get("description", ""))}</p>{preview}
      <dl class="public-catalog-facts" data-motion-reveal>{fields}</dl>
      <div class="public-downloads" data-motion-reveal>{links}<a href="../?app={escape(app["id"])}#library">Mở trong thư viện</a></div>{related}
    </article>'''


sources = {}
for app in apps:
    credit = credit_name(app)
    _, entries = sources.setdefault(credit.lower(), (credit or anonymous_credit, []))
    entries.append(app)
if "" in sources:
    uncredited = sources.pop("")
    sources[""] = uncredited
directory = "\n".join(directory_group(number, label, entries)
                      for number, (label, entries) in enumerate(sources.values(), start=1))
directory_description = "Duyệt danh mục ứng dụng IPA, trò chơi, công cụ iOS và hình nền của ZhengzhinDev."
(site / "kho-ipa.html").write_text(shell("Danh mục IPA cho iPhone và iPad", directory_description, "kho-ipa.html", "", f'''
    <section class="surface-panel public-catalog-panel">
      <h1>Danh mục IPA cho iPhone và iPad</h1>
      <p>{directory_description}</p>{directory}
    </section>'''), encoding="utf-8")
for app in public_apps:
    route = public_route(app)
    target = site / route
    target.parent.mkdir(exist_ok=True)
    description = " ".join(value for value in (app.get("name"), app.get("version"), app.get("description")) if value)
    target.write_text(shell(app["name"], description, route, "../", app_detail(app)), encoding="utf-8")

locations = ["", "about.html", "ung-ho.html", "kho-ipa.html", *(public_route(app) for app in public_apps)]
rows = "\n".join(f"  <url><loc>{origin}{route}</loc></url>" for route in locations)
(site / "sitemap.xml").write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{rows}
</urlset>
''', encoding="utf-8")
