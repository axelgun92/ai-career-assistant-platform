# Real language-evidence inventory builder (December 9, 2026).
# Run from the repository root:
#   python3 -I tests/fixtures/real-evidence/language/requirements/build-inventory.py <out.json> <bundle>/evidence
# Collects every retained real description, deduplicates postings by word
# 8-gram overlap, and writes the postings with their texts (scratch output;
# inventory.json keeps the references only).
import json,gzip,glob,re,html,os,sys
OUT=sys.argv[1]
B=sys.argv[2]  # the Codex bundle's evidence/ directory
items=[]
def add(ref,source,text,kind='real'):
    if isinstance(text,str) and len(text)>300: items.append({'ref':ref,'source':source,'kind':kind,'text':text})
def textify(h):
    h=html.unescape(h) if '&lt;' in h else h
    h=re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>',' ',h)
    h=re.sub(r'(?i)<br\s*/?>|</p>|</li>|</h\d>|</div>|<li[^>]*>','\n',h)
    h=re.sub(r'<[^>]+>',' ',h); return html.unescape(h)
for d in json.load(gzip.open('tests/fixtures/real-evidence/language/lv2/corpus-docs.json.gz')):
    add('lv2:'+d['id'], d['id'].split(':')[1] if d['id'].startswith('fx') else 'acceptance', textify(d['text']))
for f in glob.glob(B+'/acceptance/*/*.json'):
    d=json.load(open(f)); add('bundle:'+f.split('/acceptance/')[1], f.split('/')[-2], d.get('rawDescription'))
for e in json.load(gzip.open('tests/fixtures/normalization-differential/corpus-d876351.json.gz'))['entries']:
    if e['evidence']!='real': continue
    i=e['input'][0] if isinstance(e['input'],list) else e['input']
    add('diff:'+e['id'], e['source'], textify(i.get('description') or ''))
rc='tests/fixtures/real-captures/'
d=json.load(open(rc+'feature-14b-live-round-2.json'))
for k,v in d['captures'].items(): add('rc:14b:'+k,'extension',v.get('rawDescription'))
for f in ['linkedin-nov9-q4-descriptions.json','mode-b-e4-linkedin-nov5.json','mode-b-e5-linkedin-nov7.json']:
    for k,v in json.load(open(rc+f))['listings'].items(): add('rc:'+f+':'+k,'linkedin',v.get('description'))
for k,v in json.load(open(rc+'linkedin-nov7-job-pages.json'))['pages'].items(): add('rc:nov7pages:'+k,'linkedin',textify(v['html']))
add('rc:nov28:salesforce','linkedin',textify(json.load(open(rc+'linkedin-nov28-salesforce.json'))['html']))
for i,r in enumerate(json.load(open(rc+'wttj-acceptance-e1.json'))['records']):
    add(f'rc:wttj-e1:{i}','wttj',(r.get('capturedFields') or {}).get('description') or r.get('pageText'))
for k,v in json.load(open(rc+'wttj-e2-pages.json'))['pages'].items(): add('rc:wttj-e2:'+k,'wttj',v.get('mainText'))
for f in glob.glob('tests/fixtures/pages/*.html'): add('page:'+os.path.basename(f),os.path.basename(f).split('-')[0],textify(open(f).read()))
for f in glob.glob('tests/fixtures/manual-postings/*.txt'): add('manual:'+os.path.basename(f),'manual',open(f).read(),'derived-reconstruction')
# cluster by word 8-gram Jaccard
def norm(t): return re.findall(r'\w+',t.lower())
def sh(t):
    w=norm(t); return {' '.join(w[i:i+8]) for i in range(max(1,len(w)-7))}
S=[sh(x['text']) for x in items]
parent=list(range(len(items)))
def find(a):
    while parent[a]!=a: parent[a]=parent[parent[a]]; a=parent[a]
    return a
for i in range(len(items)):
    for j in range(i):
        a,b=S[i],S[j]
        if a and b and len(a&b)/min(len(a),len(b))>0.6: parent[find(i)]=find(j)
groups={}
for i,x in enumerate(items): groups.setdefault(find(i),[]).append(i)
postings=[]
for g,idx in groups.items():
    best=max(idx,key=lambda i:len(items[i]['text']))
    postings.append({'pid':f'P{len(postings)+1:03d}','refs':[items[i]['ref'] for i in idx],'sources':sorted({items[i]['source'] for i in idx}),'kind':'derived' if all(items[i]['kind']!='real' for i in idx) else 'real','text':items[best]['text'],'textRef':items[best]['ref']})
json.dump({'items':len(items),'postings':postings},open(OUT,'w'),ensure_ascii=False)
import collections
print('records',len(items),'unique postings',len(postings), collections.Counter(p['kind'] for p in postings))
