from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import re, sys

root = Path(sys.argv[1])
class Page(HTMLParser):
    def __init__(self): super().__init__(); self.assets=[]; self.attrs={}
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script' and 'src' in a: self.assets.append(a['src'])
        if tag == 'link' and a.get('rel')=='stylesheet': self.assets.append(a['href'])
        if a.get('id'): self.attrs[a['id']]=a
for html in ('index.html','telegram/index.html'):
    page=Page()
    page.feed((root/html).read_text())
    assert any('wrapped-locale.js' in a for a in page.assets), html + ': locale loader missing'
    for link in page.assets:
        u=urlsplit(link)
        assert not u.netloc and not u.scheme, link
        p=(root if u.path.startswith('/') else (root/html).parent)/u.path.lstrip('/')
        assert p.is_file(), p
    if html.startswith('telegram/'):
        assert all(not page.attrs[i].get('value') for i in ('tg-key','tg-hash'))
for p in (root/'telegram').glob('*.js'):
    assert not re.search(r'tg-hash"\)\.value="[a-f0-9]{32}"',p.read_text()), p
assert (root/'worker.js').is_file()
print("Installer supplies both localized pages, all referenced assets, and no default Telegram credentials.")
