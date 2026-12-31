#!/usr/bin/env python3
"""Generate the data-driven pages from the JSON sources in tools/.

  work.html            <- tools/work-template.html    + tools/projects.json
  work_<slug>.html     <- tools/detail-template.html  + tools/projects.json
  case-<slug>.html     <- tools/live-template.html    + tools/live.json (one page per live client build)
  blog.html            <- tools/journal-template.html + tools/journal.json
  journal_<slug>.html  <- tools/article-template.html + tools/journal.json
  services.html        <- tools/services-template.html + tools/services.json
  faq.html, faq-<slug>.html <- tools/faq-hub-template.html, tools/faq-template.html + tools/faq.json
  <slug>.html          <- tools/service-template.html  + tools/services.json

Body copy in journal.json and services.json is a list of strings: '## ' and '### ' start a
subheading, consecutive '- ' lines form a list, consecutive '| ' lines form a table (first row is the
header), [text](url) is a link, anything else is a paragraph.

Run from anywhere: python tools/build.py
"""
import html
import io
import json
import os
import re

import imgattrs
import seo

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
V = '?v=2'


def read(name):
    with io.open(os.path.join(HERE, name), encoding='utf-8') as f:
        return f.read()


def write(name, text):
    with io.open(os.path.join(ROOT, name), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('built', name)


def fill(template, mapping):
    out = template
    for key, val in mapping.items():
        out = out.replace('%%' + key + '%%', str(val))
    return out


def esc(s):
    return html.escape(s, quote=True)


LINK = re.compile(r'\[([^\]]+)\]\(([^)\s]+)\)')


def rich(s):
    """Escaped text with [text](url) turned into a link."""
    return LINK.sub(lambda m: f'<a href="{m.group(2)}">{m.group(1)}</a>', esc(s))


def prose(blocks, pull='', fig=''):
    """Reading-column copy. The pull quote follows the second paragraph and the figure the third."""
    out, paras, i = '', 0, 0
    while i < len(blocks):
        b = blocks[i]
        if b.startswith('### '):
            out += f'      <h3>{rich(b[4:])}</h3>\n'
        elif b.startswith('## '):
            out += f'      <h2>{rich(b[3:])}</h2>\n'
        elif b.startswith('- '):
            items = ''
            while i < len(blocks) and blocks[i].startswith('- '):
                items += f'<li>{rich(blocks[i][2:])}</li>'
                i += 1
            out += f'      <ul class="ar-list">{items}</ul>\n'
            continue
        elif b.startswith('| '):
            rows = []
            while i < len(blocks) and blocks[i].startswith('| '):
                rows.append([c.strip() for c in blocks[i].strip().strip('|').split('|')])
                i += 1
            th = ''.join(f'<th scope="col">{rich(c)}</th>' for c in rows[0])
            tb = ''.join('<tr>' + f'<th scope="row">{rich(r[0])}</th>' + ''.join(f'<td>{rich(c)}</td>' for c in r[1:]) + '</tr>'
                         for r in rows[1:])
            out += f'      <div class="ar-table"><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>\n'
            continue
        else:
            cls = ' class="ar-lead"' if paras == 0 else ''
            out += f'      <p{cls}>{rich(b)}</p>\n'
            paras += 1
            if paras == 2:
                out += pull
            if paras == 3:
                out += fig
        i += 1
    return out


# ---------------------------------------------------------------- work
def work_card(p, i, n):
    pair, side = divmod(i, 2)
    wide = (side == 0) if pair % 2 == 0 else (side == 1)
    if pair % 2 == 0:
        col = '1 / 8' if wide else '8 / 13'
    else:
        col = '6 / 13' if wide else '1 / 6'
    kind = 'is-wide' if wide else 'is-tall'
    loop = p.get('loop')
    video = (f'<video src="assets/video/{loop}.mp4{V}" muted loop playsinline preload="none"></video>' if loop else '')
    return (
        f'        <a class="wk-card {kind}" id="case-{p["slug"]}" href="work_{p["slug"]}.html" '
        f'style="--col: {col}" data-cursor-label="VIEW" data-idx="{i}">\n'
        f'          <div class="wk-media reveal-img"><img src="assets/img/{p["img"]}.webp{V}" alt="{esc(p["title"])}" loading="{"eager" if i < 2 else "lazy"}">{video}</div>\n'
        f'          <div class="wk-meta">\n'
        f'            <span class="wk-idx tabular">{i + 1:02d} <em>//</em> {n:02d}</span>\n'
        f'            <h3 class="wk-title display">{esc(p["title"])}</h3>\n'
        f'            <p class="wk-sub">{esc(p["sub"])}</p>\n'
        f'            <span class="wk-tags bracket-label">( {esc(p["type"])} · Concept )</span>\n'
        f'          </div>\n'
        f'        </a>'
    )


def work_row(p, i, n):
    return (
        f'        <a class="wk-row" href="work_{p["slug"]}.html" data-img="{p["img"]}" data-cursor-label="VIEW">'
        f'<span class="idx tabular">{i + 1:02d}</span>'
        f'<span class="wk-row-title display">{esc(p["title"])}</span>'  # list view repeats the grid, so no second heading
        f'<span class="sector">{esc(p["type"])}</span>'
        f'<span class="year tabular">Concept</span>'
        f'<svg class="in-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 12h16M13 5l7 7-7 7"/></svg>'
        f'</a>'
    )


def strip_thumb(p, i):
    return (
        f'<a class="wk-thumb" href="#case-{p["slug"]}" data-i="{i}" data-title="{esc(p["title"])}" aria-label="{esc(p["title"])}">'
        f'<img src="assets/img/{p["img"]}.webp{V}" alt=""></a>'
    )


ARROW_OUT = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" '
             'stroke-linecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>')
ARROW_IN = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" '
            'stroke-linecap="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>')


def live_card(site, i, n):
    """One shipped site: desktop capture in a browser frame, phone capture on top, link to its case page."""
    s, title, page = site['slug'], esc(site['title']), f'{site["case"]}.html'
    chips = ''.join(f'<li>{esc(b)}</li>' for b in site['built'])
    return (
        f'        <article class="lv-card">\n'
        f'          <a class="lv-frame" href="{page}" data-cursor-label="VIEW" '
        f'aria-label="{title}: see what we built">\n'
        f'            <span class="lv-bar" aria-hidden="true"><i></i><i></i><i></i><span class="lv-url mono">{esc(site["sector"])}</span></span>\n'
        f'            <img class="lv-desk" src="assets/img/live/{s}-desk.webp{V}" width="1440" height="900" '
        f'alt="{title}: desktop home screen" loading="lazy">\n'
        f'            <img class="lv-mob" src="assets/img/live/{s}-mob.webp{V}" width="600" height="1298" '
        f'alt="{title}: phone view" loading="lazy">\n'
        f'          </a>\n'
        f'          <div class="lv-meta">\n'
        f'            <span class="lv-idx tabular">{i + 1:02d} <em>//</em> {n:02d}</span>\n'
        f'            <h3 class="lv-title display">{title}</h3>\n'
        f'            <span class="bracket-label">( {esc(site["sector"])} · {site.get("status", "Live")} )</span>\n'
        f'            <p class="lv-desc">{esc(site["desc"])}</p>\n'
        f'            <ul class="lv-chips">{chips}</ul>\n'
        f'            <a class="lv-link mono" href="{page}" data-roll>See the build {ARROW_IN}</a>\n'
        f'          </div>\n'
        f'        </article>'
    )


def build_work(projects, live):
    n = len(projects)
    sectors = len({p['type'] for p in projects})
    tpl = read('work-template.html')
    write('work.html', fill(tpl, {
        'COUNT': n,
        'LIVE_COUNT': len(live),
        'SECTORS': sectors,
        'FIRST_TITLE': esc(projects[0]['title']),
        'LIVE': '\n'.join(live_card(s, i, len(live)) for i, s in enumerate(live)),
        'STRIP': ''.join(strip_thumb(p, i) for i, p in enumerate(projects)),
        'GRID': '\n'.join(work_card(p, i, n) for i, p in enumerate(projects)),
        'LIST': '\n'.join(work_row(p, i, n) for i, p in enumerate(projects)),
    }))


def build_details(projects):
    n = len(projects)
    tpl = read('detail-template.html')
    for i, p in enumerate(projects):
        prev_p = projects[(i - 1) % n]
        next_p = projects[(i + 1) % n]
        m = {
            'SLUG': p['slug'], 'TITLE': esc(p['title']), 'BANNER': p['banner'],
            'TYPE': esc(p['type']), 'QUARTER': p['quarter'], 'WEEKS': p['weeks'],
            'LINE': esc(p['line']), 'OVERVIEW1': esc(p['ov1']), 'RESULT': esc(p['result']),
            'SERVICES_LI': ''.join(f'<li>{esc(s)}</li>' for s in p['services']),
            'STACK': esc(p['stack']),
            'INDEX': f'{i + 1:02d}', 'COUNT': f'{n:02d}',
            'PREV': f'work_{prev_p["slug"]}.html', 'PREV_TITLE': esc(prev_p['title']),
            'NEXT': f'work_{next_p["slug"]}.html', 'NEXT_TITLE': esc(next_p['title']),
            'NEXT_BANNER': next_p['banner'], 'NEXT_TYPE': esc(next_p['type']),
            'NEXT_INDEX': f'{((i + 1) % n) + 1:02d}',
        }
        m['FAQ'] = ''.join(
            f'      <div class="acc-row"><button class="acc-head" aria-expanded="false"><span class="acc-idx">{k:02d}</span>'
            f'<h3>{esc(q)}</h3><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 5v18M5 14h18"/></svg></button>'
            f'<div class="acc-panel"><div class="acc-inner"><p>{esc(a)}</p></div></div></div>\n'
            for k, (q, a) in enumerate(p.get('faq', []), 1))
        for k, still in enumerate(p['stills'], 1):
            m[f'S{k}'] = still
        write(f'work_{p["slug"]}.html', fill(tpl, m))


# ---------------------------------------------------------------- live build case pages
def live_gallery(site):
    """Real screenshots of the live site: desktop home, one feature section, phone home."""
    s, t = site['slug'], esc(site['title'])
    fig = lambda name, w, h, alt, cap, cls='': (
        f'<figure class="cs-shot{cls}"><img src="assets/img/live/{s}-{name}.webp{V}" width="{w}" height="{h}" '
        f'alt="{esc(alt)}" loading="lazy"><figcaption>{cap}</figcaption></figure>')
    return ('      <div class="cs-gallery">'
            + fig('desk', 1440, 900, f'{site["title"]}: the home page on a desktop screen', 'Home page, desktop', ' is-wide')
            + fig('feat', 1440, 900, site['feat_alt'], 'Inside the site, desktop', ' is-wide')
            + fig('mob', 600, 1298, f'{site["title"]}: the home page on a phone', 'Home page, phone', ' is-phone')
            + '</div>\n')


def case_body(site):
    """Body copy with the screenshot gallery placed before the third section heading."""
    blocks = site['body']
    heads = [k for k, b in enumerate(blocks) if b.startswith('## ')]
    cut = heads[2] if len(heads) > 2 else len(blocks)
    out = prose(blocks[:cut]) + live_gallery(site) + prose(blocks[cut:])
    return out.replace('<p class="ar-lead">', '<p>')  # the answer block above is the page lead


def build_live_cases(live):
    n = len(live)
    tpl = read('live-template.html')
    for i, x in enumerate(live):
        nxt, prv = live[(i + 1) % n], live[(i - 1) % n]
        faq = ''.join(f'      <h3>{esc(q)}</h3>\n      <p>{rich(a)}</p>\n' for q, a in x['faq'])
        links = ''.join(f'<li><a href="{href}">{esc(text)}</a></li>' for text, href in x['links'])
        others = ''.join(f'<li><a href="{o["case"]}.html">{esc(o["title"])} build</a></li>' for o in live if o is not x)
        preview = x.get('status') == 'Preview'  # hosted on our preview server, not yet on the client's own domain
        write(f'{x["case"]}.html', fill(tpl, {
            'META_TITLE': esc(x['meta_title']), 'META_DESC': esc(x['meta_desc']),
            'SLUG': x['slug'], 'URL': esc(x['url']), 'TITLE': esc(x['title']), 'SECTOR': esc(x['sector']),
            'H1': esc(x['h1']), 'LINE': esc(x['line']), 'ANSWER': esc(x['answer']), 'ARROW': ARROW_OUT,
            'CHIPS': ''.join(f'<li>{esc(b)}</li>' for b in x['built']),
            'BODY': case_body(x), 'FAQ': faq, 'LINKS': links, 'CASES': others,
            'INDEX': f'{i + 1:02d}', 'COUNT': f'{n:02d}',
            'NEXT': f'{nxt["case"]}.html', 'NEXT_TITLE': esc(nxt['title']), 'NEXT_SLUG': nxt['slug'],
            'NEXT_SECTOR': esc(nxt['sector']),
            'PREV': f'{prv["case"]}.html', 'PREV_TITLE': esc(prv['title']),
            'KIND': 'Landing page preview' if preview else 'Live build',
            'STATUS': 'Preview' if preview else 'Live', 'STATE': 'Preview online' if preview else 'Live now',
            'VISIT': 'Open the preview' if preview else 'Visit the live site',
        }))


def live_case_seo(live):
    """Head tags and JSON-LD for the case pages, in the same (filename, page) shape seo.py builds for work_<slug>."""
    pages = []
    for x in live:
        filename, path = f'{x["case"]}.html', f'/{x["case"]}.html'
        url = seo.abs_url(path)
        og = seo.og_image(f'live/{x["slug"]}-desk', x['case'])
        work = {'@type': 'WebSite', '@id': url + '#work', 'name': x['title'], 'url': x['url'],
                'description': x['answer'], 'genre': x['sector'], 'keywords': ', '.join(x['built']),
                'creator': {'@id': seo.ORG_ID}, 'image': seo.abs_url(f'/assets/img/live/{x["slug"]}-desk.webp'),
                'mainEntityOfPage': {'@id': url + '#webpage'}}
        faq = {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': seo.plain(a)}}
            for q, a in x['faq']]}
        graph = [seo.org_node(), seo.website_node(),
                 seo.page_node('WebPage', url, x['meta_title'], x['meta_desc'], seo.abs_url('/' + og),
                               {'mainEntity': {'@id': url + '#work'}}),
                 work, faq, seo.crumbs(url, [('Work', '/work.html'), (x['title'], path)])]
        pages.append((filename, dict(path=path, title=x['meta_title'], desc=x['meta_desc'], og=og, graph=graph,
                                     img_alt=f'{x["title"]}: a live build by KORVANE')))
    return pages


def register_live_cases(live):
    """seo.main() has a fixed page list. Chaining the case pages onto seo.case_pages gives them head tags,
    JSON-LD and sitemap rows without editing seo.py. shortcut: llms.txt still lists the live sites by their
    external URL, fix that in seo.llms() when seo.py is next edited."""
    concepts = seo.case_pages
    seo.case_pages = lambda projects: concepts(projects) + live_case_seo(live)


# ---------------------------------------------------------------- faq
FAQ_UPDATED = ('December 31, 2026', '2026-12-31')  # visible "Last updated" line and dateModified in the schema


def faq_items(faq):
    return ''.join(f'      <h3>{esc(q)}</h3>\n      <p>{rich(a)}</p>\n' for q, a in faq)


def build_faq(faqs):
    n = len(faqs)
    tpl = read('faq-template.html')
    for i, x in enumerate(faqs):
        nxt, prv = faqs[(i + 1) % n], faqs[(i - 1) % n]
        write(f'{x["slug"]}.html', fill(tpl, {
            'META_TITLE': esc(x['meta_title']), 'META_DESC': esc(x['meta_desc']), 'IMG': x['img'],
            'H1': esc(x['h1']), 'LINE': esc(x['line']), 'Q': esc(x['q']), 'ANSWER': esc(x['answer']),
            'BODY': prose(x['body']).replace('<p class="ar-lead">', '<p>'),  # the answer block above is the page lead
            'FAQ': faq_items(x['faq']),
            'LINKS': ''.join(f'<li><a href="{href}">{esc(text)}</a></li>' for text, href in x['links']),
            'OTHERS': ''.join(f'<li><a href="{o["slug"]}.html">{esc(o["q"])}</a></li>' for o in faqs if o is not x),
            'INDEX': f'{i + 1:02d}', 'COUNT': f'{n:02d}', 'UPDATED': FAQ_UPDATED[0], 'UPDATED_ISO': FAQ_UPDATED[1],
            'NEXT': f'{nxt["slug"]}.html', 'NEXT_Q': esc(nxt['q']), 'NEXT_IMG': nxt['img'],
            'PREV': f'{prv["slug"]}.html', 'PREV_Q': esc(prv['q']),
        }))
    items = ''.join(f'      <h2>{esc(x["q"])}</h2>\n      <p>{esc(x["answer"])}</p>\n'
                    f'      <p class="fq-more"><a href="{x["slug"]}.html">Read the full answer<span class="sr-only">: {esc(x["q"])}</span></a></p>\n'
                    for x in faqs)
    write('faq.html', fill(read('faq-hub-template.html'), {
        'META_TITLE': esc(FAQ_HUB['title']), 'META_DESC': esc(FAQ_HUB['desc']),
        'COUNT': f'{n:02d}', 'UPDATED': FAQ_UPDATED[0], 'ITEMS': items}))


FAQ_HUB = dict(title='Web Design FAQ: Cost, Timeline and Ownership | KORVANE',
               desc='Straight answers to what buyers ask KORVANE first: website cost, build time, ownership, templates, '
                    'Google rankings, AI answers and phones.')


def faq_seo(faqs):
    """Head tags and JSON-LD for faq.html and each faq-<slug>.html, in seo.py's (filename, page) shape."""
    qa = lambda q, a: {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': seo.plain(a)}}
    hub_url = seo.abs_url('/faq.html')
    og = seo.og_image('V21', 'faq')
    pages = [('faq.html', dict(path='/faq.html', title=FAQ_HUB['title'], desc=FAQ_HUB['desc'], og=og, img_alt='KORVANE web design FAQ', graph=[
        seo.org_node(), seo.website_node(),
        seo.page_node('CollectionPage', hub_url, FAQ_HUB['title'], FAQ_HUB['desc'], seo.abs_url('/' + og),
                      {'mainEntity': {'@id': hub_url + '#faq'}, 'dateModified': FAQ_UPDATED[1]}),
        {'@type': 'FAQPage', '@id': hub_url + '#faq', 'mainEntity': [qa(x['q'], x['answer']) for x in faqs]},
        seo.crumbs(hub_url, [('FAQ', '/faq.html')])]))]
    for x in faqs:
        path = f'/{x["slug"]}.html'
        url = seo.abs_url(path)
        og = seo.og_image(x['img'], x['slug'])
        faq = {'@type': 'FAQPage', '@id': url + '#faq',
               'mainEntity': [qa(x['q'], x['answer'])] + [qa(q, a) for q, a in x['faq']]}
        graph = [seo.org_node(), seo.website_node(),
                 seo.page_node('WebPage', url, x['meta_title'], x['meta_desc'], seo.abs_url('/' + og),
                               {'mainEntity': {'@id': url + '#faq'}, 'dateModified': FAQ_UPDATED[1],
                                'author': {'@id': seo.ORG_ID}}),
                 faq, seo.crumbs(url, [('FAQ', '/faq.html'), (x['q'], path)])]
        pages.append((f'{x["slug"]}.html', dict(path=path, title=x['meta_title'], desc=x['meta_desc'], og=og, graph=graph,
                                                img_alt=f'{x["q"]} Answered by KORVANE')))
    return pages


# ---------------------------------------------------------------- journal
def journal_row(a, i):
    return (
        f'      <a class="bl-row" href="journal_{a["slug"]}.html" data-img="{a["img"]}" data-cursor-label="READ">'
        f'<span class="b-date tabular">{a["date"]}</span>'
        f'<span class="b-cat">{esc(a["cat"])}</span>'
        f'<span class="b-title">{esc(a["title"])}</span>'
        f'<span class="b-read">{a["read"]}</span>'
        f'<span class="b-arr"><svg class="in-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span>'
        f'</a>'
    )


def build_journal(articles):
    n = len(articles)
    first = articles[0]
    cats = sorted({a['cat'] for a in articles})
    tpl = read('journal-template.html')
    write('blog.html', fill(tpl, {
        'COUNT': n,
        'CATS': len(cats),
        'CAT_LI': ''.join(f'<li>{esc(c)}</li>' for c in cats),
        'FEAT_SLUG': first['slug'], 'FEAT_IMG': first['img'], 'FEAT_DATE': first['date'],
        'FEAT_CAT': esc(first['cat']), 'FEAT_TITLE': esc(first['title']), 'FEAT_DECK': esc(first['deck']),
        'FEAT_READ': first['read'],
        'ROWS': '\n'.join(journal_row(a, i) for i, a in enumerate(articles)),
    }))


def build_articles(articles):
    n = len(articles)
    tpl = read('article-template.html')
    for i, a in enumerate(articles):
        nxt = articles[(i + 1) % n]
        prv = articles[(i - 1) % n]
        body_html = prose(
            a['body'],
            pull=f'      <blockquote class="ar-pull" data-reveal-lines>{esc(a["pull"])}</blockquote>\n',
            fig=(f'      <figure class="ar-fig reveal-img"><img src="assets/img/{a["fig"]}.webp{V}" alt="{esc(a["cat"])} illustration for {esc(a["title"])}" loading="lazy">'
                 f'<figcaption class="bracket-label">( Fig. 01 · {esc(a["cat"])} )</figcaption></figure>\n'))
        write(f'journal_{a["slug"]}.html', fill(tpl, {
            'SLUG': a['slug'], 'TITLE': esc(a['title']), 'DECK': esc(a['deck']), 'DATE': a['date'],
            'CAT': esc(a['cat']), 'READ': a['read'], 'IMG': a['img'], 'BODY': body_html,
            'INDEX': f'{i + 1:02d}', 'COUNT': f'{n:02d}',
            'NEXT': f'journal_{nxt["slug"]}.html', 'NEXT_TITLE': esc(nxt['title']), 'NEXT_IMG': nxt['img'],
            'NEXT_DATE': nxt['date'], 'NEXT_CAT': esc(nxt['cat']),
            'PREV': f'journal_{prv["slug"]}.html', 'PREV_TITLE': esc(prv['title']),
        }))


# ---------------------------------------------------------------- services
def service_row(s, i):
    return (
        f'      <a class="bl-row" href="{s["slug"]}.html" data-img="{s["img"]}" data-cursor-label="OPEN">'
        f'<span class="b-date tabular">{i + 1:02d}</span>'
        f'<span class="b-cat">{esc(s["chip"])}</span>'
        f'<span class="b-title">{esc(s["name"])}</span>'
        f'<span class="b-read">{esc(s["price"])}</span>'
        f'<span class="b-arr"><svg class="in-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span>'
        f'</a>'
    )


def build_services(services):
    n = len(services)
    first = services[0]
    write('services.html', fill(read('services-template.html'), {
        'COUNT': n,
        'NAME_LI': ''.join(f'<li>{esc(s["name"])}</li>' for s in services),
        'FEAT_FILE': f'{first["slug"]}.html', 'FEAT_IMG': first['img'], 'FEAT_FACT': esc(first['fact']),
        'FEAT_NAME': esc(first['name']), 'FEAT_DECK': esc(first['deck']),
        'ROWS': '\n'.join(service_row(s, i) for i, s in enumerate(services)),
    }))
    tpl = read('service-template.html')
    for i, s in enumerate(services):
        nxt, prv = services[(i + 1) % n], services[(i - 1) % n]
        body = prose(
            s['body'],
            fig=(f'      <figure class="ar-fig reveal-img"><img src="assets/img/{s["fig"]}.webp{V}" alt="{esc(s["fig_alt"])}" loading="lazy">'
                 f'<figcaption class="bracket-label">( {esc(s["chip"])} )</figcaption></figure>\n'))
        body += '      <h2>Common questions</h2>\n'
        for q, a in s['faq']:
            body += f'      <h3>{esc(q)}</h3>\n      <p>{rich(a)}</p>\n'
        write(f'{s["slug"]}.html', fill(tpl, {
            'TITLE': esc(s['title']), 'NAME': esc(s['name']), 'DECK': esc(s['deck']), 'CHIP': esc(s['chip']),
            'FACT': esc(s['fact']), 'PRICE': esc(s['price']), 'TIME': esc(s['time']), 'IMG': s['img'], 'BODY': body,
            'INDEX': f'{i + 1:02d}', 'COUNT': f'{n:02d}',
            'NEXT': f'{nxt["slug"]}.html', 'NEXT_NAME': esc(nxt['name']), 'NEXT_IMG': nxt['img'], 'NEXT_CHIP': esc(nxt['chip']),
            'PREV': f'{prv["slug"]}.html', 'PREV_NAME': esc(prv['name']),
        }))


def main():
    projects = json.loads(read('projects.json'))
    articles = json.loads(read('journal.json'))
    live = json.loads(read('live.json'))
    build_work(projects, live)
    build_details(projects)
    build_live_cases(live)
    if os.path.exists(os.path.join(HERE, 'journal-template.html')):
        build_journal(articles)
    if os.path.exists(os.path.join(HERE, 'article-template.html')):
        build_articles(articles)
    if os.path.exists(os.path.join(HERE, 'services.json')):
        build_services(json.loads(read('services.json')))
    register_live_cases(live)
    faqs = json.loads(read('faq.json'))
    build_faq(faqs)
    with_live = seo.case_pages
    seo.case_pages = lambda projects: with_live(projects) + faq_seo(faqs)
    seo.main()       # head tags, JSON-LD, sitemap, robots, llms.txt
    imgattrs.main()  # alt text and intrinsic width/height on every <img>: always last


if __name__ == '__main__':
    main()
