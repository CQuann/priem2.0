"""Audit the entire generated site, including pages outside the sitemap."""
from html.parser import HTMLParser
from pathlib import Path
from sys import argv
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree
import json

root = Path(argv[1])
origin = 'https://edu-traektoria.online'
urls = [e.text for e in ElementTree.parse(root / 'sitemap.xml').iterfind('.//{*}loc')]
assert len(urls) == len(set(urls))
indexed = set(urls)
found = set()
errors = []
links = set()
anchors = {}
titles = {}
article_urls = set()
list_urls = set()
article_descriptions = set()
tag_descriptions = set()
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.h1 = 0
        self.meta = {}
        self.canonical = []
        self.ids = set()
        self.capture = ''
        self.title = ''
        self.schemas = []
        self.program_urls = []
        self.reader = False
        self.listing = False
    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        if 'id' in info:
            if info['id'] in self.ids:
                errors.append((path,'duplicate id',info['id']))
            self.ids.add(info['id'])
        if tag == 'article' and 'data-program-route' in info:
            self.program_urls.append(origin + info['data-program-route'])
        if 'data-article-page' in info:
            self.reader = True
        if info.get('id') == 'article-list':
            self.listing = True
        if tag == 'a' and self.listing and info.get('href','').startswith('/articles/'):
            list_urls.add(info['href'])
        if tag == 'meta':
            self.meta[info.get('name') or info.get('property')] = info.get('content')
        if tag == 'link' and info.get('rel') == 'canonical':
            self.canonical.append(info.get('href'))
        if tag == 'h1':
            self.h1 += 1
        if tag == 'title' or (tag=='script' and info.get('type')=='application/ld+json'):
            self.capture = tag
        if tag in ('a','img','form','script','link'):
            href = info.get('href') or info.get('src') or info.get('action')
            if href and href.startswith(('/', '#')):
                links.add((path,href))
    def handle_data(self,data):
        if self.capture == 'title':
            self.title += data
        elif self.capture == 'script':
            self.schemas.append(json.loads(data))
    def handle_endtag(self,tag):
        if self.capture == tag:
            self.capture = ''

for file in root.rglob('*.html'):
    path = '/' + file.relative_to(root).as_posix().removesuffix('index.html')
    page = Page()
    page.feed(file.read_text())
    page.close()
    anchors[path] = page.ids
    if not page.title or page.h1 != 1 or not page.meta.get('description'):
        errors.append((path,'missing title/description or incorrect h1 count',page.h1))
    if path.startswith('/tags/'):
        descriptions = page.meta.get('description')
        collections = [s for s in page.schemas if s.get('@type') == 'CollectionPage']
        collection = collections[0] if collections else {}
        listing = collection.get('mainEntity', {})
        entries = listing.get('itemListElement', [])
        if (len(collections) != 1 or collection.get('url') != origin + path
                or collection.get('description') != descriptions or descriptions in tag_descriptions
                or origin + path not in indexed or listing.get('@type') != 'ItemList'
                or listing.get('numberOfItems') != len(page.program_urls) or not entries
                or [item.get('position') for item in entries] != list(range(1, len(entries)+1))
                or [item.get('url') for item in entries] != page.program_urls
                or len(set(page.program_urls)) != len(entries)):
            errors.append((path,'tag metadata or program list mismatch'))
        tag_descriptions.add(descriptions)
    if page.reader:
        article_urls.add(path)
        schemas = [s for s in page.schemas if s.get('@type') == 'Article']
        if (len(schemas) != 1 or schemas[0].get('mainEntityOfPage') != origin+path
                or schemas[0].get('description') != page.meta.get('description')
                or schemas[0].get('datePublished') != page.meta.get('article:published_time')
                or page.meta.get('og:type') != 'article' or origin+path not in indexed):
            errors.append((path,'article metadata, schema or sitemap'))
        desc = page.meta.get('description')
        if desc in article_descriptions:
            errors.append((path,'duplicate article description'))
        article_descriptions.add(desc)
    if 'noindex' in page.meta.get('robots',''):
        if origin+path in indexed or page.canonical:
            errors.append((path,'excluded page has canonical or sitemap entry'))
    else:
        found.add(origin+path)
        titles.setdefault(page.title,[]).append(path)
        if page.canonical != [origin+path] or page.meta.get('og:url') != origin+path:
            errors.append((path,'canonical or og:url'))
for path,href in links:
    url = urlsplit(urljoin(origin+path,href))
    dest = unquote(url.path)
    if dest not in anchors and not (root / dest.lstrip('/')).is_file():
        errors.append((path,'missing target',href))
    elif url.fragment and dest in anchors and unquote(url.fragment) not in anchors[dest]:
        errors.append((path,'missing anchor',href))
if article_urls - list_urls:
    errors.append(('articles missing from pagination',sorted(article_urls - list_urls)))
duplicates = [paths for paths in titles.values() if len(paths)>1]
print('SEO QA:',len(anchors),'pages,',len(found),'in sitemap,',len(links),'links, duplicate title groups',len(duplicates),duplicates)
print('SEO QA: sitemap delta', sorted(indexed ^ found)[:5],'errors',len(errors),errors[:8])
assert not errors and indexed == found and not duplicates
