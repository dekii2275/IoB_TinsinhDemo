from pathlib import Path
import html
import json
import re

root = Path(__file__).resolve().parent
script = (root / 'Kich_ban_thuyet_trinh_video_va_demo_web.txt').read_text(encoding='utf-8')
assert '\ufffd' not in script
intervals = ['00:00–00:39', '00:39–01:21', '01:21–01:51', '01:51–02:24',
             '02:24–02:52', '02:52–03:12', '03:12–03:40', '03:40–04:10',
             '04:10–04:42', '04:42–05:00']
assert all(interval in script for interval in intervals)
report = json.loads((root / 'web_scenarios_verified.json').read_text(encoding='utf-8'))
assert len(report['cases']) == 9

content, navigation = [], []
for i, paragraph in enumerate(re.split(r'\n\s*\n', script.strip())):
    safe = html.escape(paragraph)
    safe = re.sub(r'https?://[^\s<]+', lambda m: f'<a href="{m[0]}">{m[0]}</a>', safe)
    if i == 0:
        content.append(f'<h1>{safe}</h1>')
    elif re.match(r'^[A-F]\. ', paragraph):
        section = 'section-' + paragraph[0]
        navigation.append(f'<a href="#{section}">{safe}</a>')
        content.append(f'<h2 id="{section}">{safe}</h2>')
    elif len(paragraph.splitlines()) == 1 and re.match(r'^(B\d\.|\d+\. \d\d:|MỞ ĐẦU|ĐIỀU CẦN)', paragraph):
        content.append(f'<h3>{safe}</h3>')
    elif paragraph.startswith('“'):
        content.append('<blockquote>' + safe.replace('\n', '<br>') + '</blockquote>')
    elif paragraph.startswith('Tên trường hợp'):
        content.append(f'<pre>{safe}</pre>')
    else:
        content.append('<p>' + safe.replace('\n', '<br>') + '</p>')

page = '''<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kịch bản thuyết trình video và demo web</title><style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f2f5f8;color:#1b2937;font:17px/1.75 'Segoe UI',Arial,sans-serif}main{max-width:1040px;margin:35px auto;padding:44px 58px;background:white;border-radius:12px;box-shadow:0 4px 24px #1231}h1{font-size:29px;line-height:1.3;color:#123b52}h2{margin-top:55px;padding-top:24px;border-top:2px solid #d9e6ed;font-size:25px;color:#123b52}h3{margin-top:34px;font-size:21px;color:#174b65}p{margin:20px 0}blockquote{margin:20px 0;padding:20px 25px;border-left:4px solid #188b8d;background:#eef8f8;font-size:18px}pre{overflow:auto;padding:15px;background:#f4f6f8;font-size:14px;line-height:1.8}a{color:#126a9b}nav{padding:18px 25px;background:#f1f6fa;border-radius:8px}nav a{display:block;font-size:15px}.actions{font-size:14px;color:#536370}.actions button{padding:8px 14px;border:1px solid #b8cad6;background:white;border-radius:6px;cursor:pointer}@media(max-width:700px){main{margin:0;padding:24px}body{font-size:16px}h1{font-size:25px}}@media print{body{background:white;font-size:11pt}main{margin:0;padding:0;max-width:none;box-shadow:none}nav,.actions{display:none}h2,h3{break-after:avoid}blockquote{font-size:11pt;background:#fafafa}a{color:inherit;text-decoration:none}pre{white-space:pre-wrap;font-size:8pt}}
</style><main><div class="actions"><button onclick="window.print()">In hoặc lưu PDF</button> · Lời nói trong khung xanh · Hướng dẫn thao tác ở ngoài khung</div>'''
page += content[0] + '<nav>' + ''.join(navigation) + '</nav>' + ''.join(content[1:]) + '</main></html>'
(root / 'Kich_ban_thuyet_trinh_video_va_demo_web.html').write_text(page, encoding='utf-8')
assert page.count('<blockquote>') == page.count('</blockquote>')
assert len(navigation) == 6
print('PASS: UTF-8, ten timeline intervals, nine verified engine scenarios, six sections.')
print('Script characters:', len(script), '; space-separated words:', len(script.split()))
print('Created HTML handout:', root / 'Kich_ban_thuyet_trinh_video_va_demo_web.html')
