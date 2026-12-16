"""Build index.html (Nudot-exact home; reference nudot.com.tw) from tools/nd-template.html + partials/nd-<name>.html.
Edit the partials/template, never index.html by hand, then re-run this.
Each section owns partials/nd-<name>.html, css/pages/nd-<name>.css, js/nd-<name>.js (export init)."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECTIONS = ['hero', 'tunnel', 'stm', 'ring', 'archive', 'footer']
t = open(os.path.join(ROOT, 'tools/nd-template.html'), encoding='utf-8').read()
css = []
for s in SECTIONS:
    p = os.path.join(ROOT, f'partials/nd-{s}.html')
    frag = open(p, encoding='utf-8').read() if os.path.exists(p) else f'<!-- nd-{s}: not built yet -->'
    t = t.replace(f'<!-- nd:{s} -->', frag)
    if os.path.exists(os.path.join(ROOT, f'css/pages/nd-{s}.css')):
        css.append(f'  <link rel="stylesheet" href="css/pages/nd-{s}.css">')
t = t.replace('  <!-- nd:css -->', '\n'.join(css))
out = os.path.join(ROOT, os.environ.get('ND_OUT', 'index.html'))
open(out, 'w', encoding='utf-8').write(t)
print('wrote', out)
