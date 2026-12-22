#!/usr/bin/env python3
"""Builds the YU/GROW site from _src/ into the repository root (served by GitHub Pages).

    python3 _src/build.py

- _src/layout.html          shared page shell (head, header, footer, scripts)
- _src/partials/*.html      reusable pieces, included with {{> name}}
- _src/pages/*.html         one file per page; starts with a JSON block (title, description, path, url, ...)

It also writes sitemap.xml and stamps CSS/JS links with a content hash (?v=...)
so browsers always load fresh files after a change. Every page is built once per language:
English at /, the others at /bs/, /de/ and /es/, from the texts in i18n/*.json. Edit files in _src/, never the
generated .html files in the root (they are overwritten on every build).
"""
import datetime, hashlib, html, json, pathlib, re

SRC = pathlib.Path(__file__).resolve().parent
ROOT = SRC.parent

def read(p):
    return p.read_text(encoding='utf-8')

partials = {p.stem: read(p).rstrip('\n') for p in (SRC / 'partials').glob('*.html')}

def include(text):
    # partials may include other partials
    for _ in range(5):
        new = re.sub(r'\{\{> ([\w-]+)\}\}', lambda m: partials[m.group(1)], text)
        if new == text:
            break
        text = new
    return text

# Version tag = hash of the CSS/JS files, so it changes only when they change
h = hashlib.sha1()
for f in ['styles.css', 'script.js', 'i18n.js', 'analytics.js', 'i18n/bs.json', 'i18n/de.json', 'i18n/es.json']:
    h.update((ROOT / f).read_bytes())
version = h.hexdigest()[:10]

# Minified stylesheet for the live pages (edit styles.css; styles.min.css is generated)
css = read(ROOT / 'styles.css')
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
css = re.sub(r'\s+', ' ', css)
css = re.sub(r'\s*([{};,>])\s*', r'\1', css)
css = re.sub(r':\s+', ':', css).replace(';}', '}')
(ROOT / 'styles.min.css').write_text(css.strip() + '\n', encoding='utf-8')

LANGS = ['en', 'bs', 'de', 'es']
LOCALE = {'en': 'en_US', 'bs': 'bs_BA', 'de': 'de_DE', 'es': 'es_ES'}
SITE = 'https://yugrowagency.com'
T = {l: json.loads(read(ROOT / 'i18n' / f'{l}.json')) for l in LANGS if l != 'en'}

def lang_url(url, lang):
    return url if lang == 'en' else url.replace(SITE + '/', f'{SITE}/{lang}/', 1)

def translate(markup, lang):
    """Fill every data-i18n element with its translation, so each language is a real page."""
    out, pos = [], 0
    opening = re.compile(r'<([a-zA-Z][\w-]*)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>')
    while m := opening.search(markup, pos):
        tag, key = m.group(1), m.group(2)
        depth, end = 1, None
        for t in re.finditer(rf'<(/?){tag}\b[^>]*>', markup[m.end():]):
            depth += -1 if t.group(1) else 1
            if depth == 0:
                end = m.end() + t.start()
                break
        assert end is not None, f'unclosed <{tag} data-i18n="{key}">'
        assert key in T[lang], f'{lang}.json is missing "{key}"'
        out += [markup[pos:m.end()], T[lang][key]]
        pos = end
    return ''.join(out) + markup[pos:]

def jsonld(data):
    text = json.dumps(data, ensure_ascii=False, indent=1).replace('</', '<\\/')
    return '  <script type="application/ld+json">\n' + text + '\n  </script>\n'

def service_data(meta, name, url, lang):
    """Breadcrumbs and a service description for the pages under /services/."""
    crumb = T[lang]['nav.services'] if lang != 'en' else 'Services'
    trail = [('YU/GROW', lang_url(SITE + '/', lang)), (crumb, lang_url(SITE + '/services/', lang)), (name, url)]
    return jsonld({'@context': 'https://schema.org', '@graph': [
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i, 'name': n, 'item': u} for i, (n, u) in enumerate(trail, 1)]},
        {'@type': 'Service', 'name': name, 'url': url, 'description': meta['description'],
         'provider': {'@id': SITE + '/#organization'}},
    ]})

def unstamped(text):
    return re.sub(r'\?v=[\w-]+', '', text)

# Keep a page's sitemap date until the page itself changes
sitemap_file = ROOT / 'sitemap.xml'
old_dates = dict(re.findall(r'<loc>(.*?)</loc>\s*<lastmod>(.*?)</lastmod>', read(sitemap_file))) if sitemap_file.exists() else {}
today = datetime.date.today().isoformat()

layout = read(SRC / 'layout.html')
page_files = sorted((SRC / 'pages').glob('*.html'))
metas = {p: json.loads(re.match(r'<!--(\{.*?\})-->\n', read(p), re.S).group(1)) for p in page_files}
# Pages that exist in every language; a page with "langs": false is English only
translated = {m['url'].replace(SITE, '') for m in metas.values() if m.get('langs', True)}
sitemap = []

def build_page(page_file, lang):
    raw = read(page_file)
    meta = dict(metas[page_file])
    all_langs = meta.get('langs', True)
    page_url = meta['url']
    url = lang_url(page_url, lang)
    if lang != 'en':
        meta['title'] = T[lang][f'meta.{meta["page"]}.title']
        meta['description'] = T[lang].get(f'meta.{meta["page"]}.desc', meta['description'])
        meta['path'] = f'{lang}/' + meta['path']
    content = include(raw[raw.index('}-->\n') + 5:].rstrip('\n'))
    if lang != 'en':  # links to the English-only pages stay on the English site
        content = re.sub(r'[ \t]*<!-- en-only -->.*?<!-- /en-only -->\n?', '', content, flags=re.S)

    out = layout
    header = partials['header']
    # highlight the current page in the menu
    for nav in {meta["page"], meta.get("nav", meta["page"])}:
        cur = 'page' if nav == meta["page"] else 'true'
        header = header.replace(f'data-nav="{nav}"', f'data-nav="{nav}" class="active" aria-current="{cur}"')
    header = header.replace('class="active" aria-current="page" class="btn', 'aria-current="page" class="btn')
    # language menu: real links, so visitors and search engines can reach every language
    for l in LANGS:
        target = lang_url(page_url if all_langs else SITE + '/', l) if l != 'en' else page_url
        header = header.replace('{{lang_%s}}' % l, target.replace(SITE, '') + ('" aria-current="true' if l == lang else ''))
    header = header.replace('{{lang_code}}', lang.upper()).replace('{{lang_full}}', '1' if all_langs else '0')
    out = out.replace('{{> header}}', header)
    out = include(out)

    indexed = meta.get('robots', 'index, follow').startswith('index')
    head = ''
    if indexed and all_langs:
        head += ''.join(f'  <link rel="alternate" hreflang="{l}" href="{lang_url(page_url, l)}">\n' for l in LANGS)
        head += f'  <link rel="alternate" hreflang="x-default" href="{page_url}">\n'
    if meta.get('jsonld') and lang == 'en':
        head += partials['jsonld'] + '\n'
    if '/services/' in page_url and meta['page'] != 'services':
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', content if lang == 'en' else translate(content, lang), re.S).group(1)
        head += service_data(meta, html.unescape(h1), url, lang)
    values = {
        'title': html.escape(meta['title'], quote=True),
        'description': html.escape(meta['description'], quote=True),
        'url': url,
        'lang': lang,
        'locale': LOCALE[lang],
        'robots': meta.get('robots', 'index, follow'),
        'page': meta['page'],
        'body_class': f' class="{meta["body_class"]}"' if meta.get('body_class') else '',
        'head_extra': head,
        'preload': ''.join(f'  <link rel="preload" href="{u}" as="image" fetchpriority="high">\n' for u in meta.get('preload_images', [])),
        'v': version,
        'content': content,
    }
    for k, v in values.items():
        out = out.replace('{{' + k + '}}', v)
    leftover = re.findall(r'\{\{[^}]*\}\}', out)
    assert not leftover, f'{page_file.name}: unresolved {leftover}'
    if lang != 'en':
        top, body = out.split('<body', 1)
        # the language menu keeps its own links; everything else stays in the current language
        before, menu, after = re.split(r'(<ul class="lang-menu".*?</ul>)', body, maxsplit=1, flags=re.S)
        def local(part):
            part = translate(part, lang)
            part = part.replace(f'value="{SITE}/thank-you.html"', f'value="{SITE}/{lang}/thank-you.html"')
            return re.sub(r'href="(/[^"#?]*)', lambda m: f'href="/{lang}{m.group(1)}' if m.group(1) in translated else m.group(0), part)
        out = top + '<body' + local(before) + menu + local(after)

    target = ROOT / meta['path']
    changed = not target.exists() or unstamped(read(target)) != unstamped(out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(out, encoding='utf-8')
    if indexed:
        sitemap.append((url, today if changed else old_dates.get(url, today)))
    print('built', meta['path'])

for page_file in page_files:
    for lang in LANGS if metas[page_file].get('langs', True) else ['en']:
        build_page(page_file, lang)

# 404 page is standalone; just refresh its version tag
p404 = ROOT / '404.html'
p404.write_text(re.sub(r'\?v=[\w-]+', '?v=' + version, read(p404)), encoding='utf-8')

sitemap.sort(key=lambda p: (p[0] != SITE + '/', p[0]))
sitemap_file.write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url>\n    <loc>{u}</loc>\n    <lastmod>{d}</lastmod>\n  </url>\n' for u, d in sitemap)
    + '</urlset>\n', encoding='utf-8')
print('sitemap:', len(sitemap), 'pages · version', version)
