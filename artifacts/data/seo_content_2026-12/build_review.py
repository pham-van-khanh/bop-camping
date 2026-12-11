#!/usr/bin/env python3
"""Dựng trang duyệt nội dung SEO từ commercial.json + posts.json.
Dùng: python3 -I build_review.py <dir chứa json> <file html đầu ra>"""
import json, sys, pathlib

src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
com = json.loads((src / 'commercial.json').read_text(encoding='utf-8'))
pos = json.loads((src / 'posts.json').read_text(encoding='utf-8'))

items = [json.loads((src / 'extra.json').read_text(encoding='utf-8'))] if (src / 'extra.json').exists() else []
for it in com.get('items', []):
    items.append({**it, 'kind': 'page'})
for it in pos.get('items', []):
    it = dict(it)
    it.setdefault('id', 'post-' + it.get('slug', ''))
    it.setdefault('group', 'Bài Cẩm nang mới')
    it.setdefault('target', 'Admin → Cẩm nang → bài mới (slug /cam-nang/%s)' % it.get('slug', ''))
    it['kind'] = 'post'
    items.append(it)

data = json.dumps(items, ensure_ascii=False).replace('<', '\\u003c')
tpl = (pathlib.Path(__file__).parent / 'review_template.html').read_text(encoding='utf-8')
out.write_text(tpl.replace('/*__DATA__*/[]', data), encoding='utf-8')
print(len(items), 'items ->', out)
