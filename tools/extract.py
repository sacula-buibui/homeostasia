import re, json, sys
s = open(sys.argv[1], encoding='utf8').read()
i = s.index('<div id="app">')
head_start = s.index('<title>')
head = s[head_start:s.index('</head>')]
# head contains title, meta, links, style, and a trailing :root padding style injected by standalone build
head = re.sub(r'<style>:root\{padding-top:env\(safe-area-inset-top,0px\);padding-bottom:env\(safe-area-inset-bottom,0px\)\}</style>\n?$', '', head.rstrip()+'\n')
m = re.search(r'<script>window\.__DATA__=(.*?);</script>\n<script>(.*)</script>\s*</body>', s, re.S)
data = json.loads(m.group(1)); game = m.group(2)
open('src/data_part1.json','w',encoding='utf8').write(json.dumps(data, ensure_ascii=False, indent=0))
open('src/game.js','w',encoding='utf8').write(game)
tpl = head.rstrip('\n') + '\n<div id="app"></div>\n<!--SCRIPTS-->\n'
open('src/template.html','w',encoding='utf8').write(tpl)
print({k:(len(v) if hasattr(v,'__len__') else v) for k,v in data.items()})
