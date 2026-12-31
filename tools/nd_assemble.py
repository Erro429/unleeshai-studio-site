"""Build index.html (Nudot-exact home; reference nudot.com.tw) from tools/nd-template.html + partials/nd-<name>.html.
Edit the partials/template, never index.html by hand, then re-run this.
Each section owns partials/nd-<name>.html, css/pages/nd-<name>.css, js/nd-<name>.js (export init)."""
import os, re, json, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECTIONS = ['hero', 'tunnel', 'stm', 'ring', 'live', 'archive', 'guide', 'footer']

def load(name):
    return json.load(open(os.path.join(ROOT, 'tools', name), encoding='utf-8'))


def esc(s):
    return html.escape(s, quote=True)


def live_cards():
    # same source as the Work page (tools/live.json), so the two never disagree; each card opens its case page.
    # no running numbers on the cards: the owner does not publish how many client builds there are
    out = []
    for x in load('live.json'):
        kind = esc(x["sector"].split(" · ")[0].lower())
        out.append(
            f'    <li class="nd-live-card"><a href="{esc(x["case"])}.html">'
            f'<span class="nd-live-stage">'
            f'<span class="nd-live-frame"><span class="nd-live-bar" aria-hidden="true"><i></i><i></i><i></i><b>{esc(x["built"][0])}</b></span>'
            f'<img src="assets/img/live/{x["slug"]}-desk.webp" alt="{esc(x["title"])} for a {kind} client, home page on a desktop" width="1440" height="900" loading="lazy" decoding="async"></span>'
            f'<span class="nd-live-phone"><img src="assets/img/live/{x["slug"]}-mob.webp" alt="" width="600" height="1298" loading="lazy" decoding="async"></span>'
            f'</span>'
            f'<span class="nd-live-meta"><span class="nd-live-sector">{esc(x["sector"])}</span><span class="nd-live-name">{esc(x["title"])}</span>'
            f'<span class="nd-live-host">See the build <span aria-hidden="true">&#8594;</span></span></span></a></li>')
    return '\n'.join(out)


def journal_cards(n=3):
    out = []
    for x in load('journal.json')[:n]:   # journal.json is newest first
        out.append(
            f'      <li class="nd-journal-card" data-nd-in><a href="journal_{x["slug"]}.html">'
            f'<span class="nd-journal-img"><img src="assets/img/{x["img"]}.webp" alt="" width="1920" height="2560" loading="lazy" decoding="async"></span>'
            f'<span class="nd-journal-meta">( {esc(x["cat"])} · {esc(x["read"])} )</span>'
            f'<h3 class="nd-journal-title">{esc(x["title"])}</h3><p class="nd-journal-deck">{esc(x["deck"])}</p></a></li>')
    return '\n'.join(out)


def faq_items():
    # same source as faq.html and the faq-<slug>.html pages, so the short answers never disagree
    return '\n'.join(
        f'      <details data-nd-in{" open" if i == 0 else ""}><summary><h3>{esc(x["q"])}</h3></summary><p>{esc(x["answer"])}</p>'
        f'<a class="nd-faq-more" href="{esc(x["slug"])}.html">Read the full answer<span class="sr-only">: {esc(x["q"])}</span> <span aria-hidden="true">&#8594;</span></a></details>'
        for i, x in enumerate(load('faq.json')))


def faq_schema(frag):
    # FAQPage JSON-LD built from the visible FAQ, so schema and page text cannot drift apart
    qa = re.findall(r'<summary><h3>(.*?)</h3></summary><p>(.*?)</p>', frag, re.S)
    if not qa:
        return ''
    strip = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()
    data = {'@context': 'https://schema.org', '@type': 'FAQPage', '@id': 'https://unleeshai.com/#faq',
            'mainEntity': [{'@type': 'Question', 'name': strip(q), 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in qa]}
    return '\n<script type="application/ld+json">\n' + json.dumps(data, indent=1, ensure_ascii=False) + '\n</script>'


def fill(frag):
    frag = frag.replace('<!-- nd:faq-items -->', faq_items()).replace('<!-- nd:live-cards -->', live_cards()).replace('<!-- nd:journal-cards -->', journal_cards())
    return frag + faq_schema(frag)


t = open(os.path.join(ROOT, 'tools/nd-template.html'), encoding='utf-8').read()
css = []
for s in SECTIONS:
    p = os.path.join(ROOT, f'partials/nd-{s}.html')
    frag = open(p, encoding='utf-8').read() if os.path.exists(p) else f'<!-- nd-{s}: not built yet -->'
    frag = fill(frag)
    t = t.replace(f'<!-- nd:{s} -->', frag)
    if os.path.exists(os.path.join(ROOT, f'css/pages/nd-{s}.css')):
        css.append(f'  <link rel="stylesheet" href="css/pages/nd-{s}.css">')
t = t.replace('  <!-- nd:css -->', '\n'.join(css))
out = os.path.join(ROOT, os.environ.get('ND_OUT', 'index.html'))
open(out, 'w', encoding='utf-8').write(t)
print('wrote', out)
