# Original LV2 corpus builder (December 7, 2026), recovered verbatim from the
# implementation session transcript. Only the three input/output paths were
# turned into arguments; the extraction logic is unchanged.
#
#   python3 -I build-corpus.py <out-dir> <acceptance-evidence-dir> <repo-root>
#
# <acceptance-evidence-dir> is the Codex bundle's evidence/ directory
# (normalized-opportunity-audit-2026-12-07.zip); it holds 26 acceptance
# descriptions. <repo-root> supplies tests/fixtures/sources and
# tests/fixtures/real-captures/wttj-acceptance-e1.json.
import json,glob,re,html,sys,os
out=sys.argv[1]
B=sys.argv[2]
ROOT=sys.argv[3]
FR={'1c491864','84d432df','8793a9f3','93cde265','a84a569f'}
docs=[]
for f in sorted(glob.glob(B+'/acceptance/*/*.json')):
  d=json.load(open(f)); t=d.get('rawDescription') or ''
  docs.append({'id':'acc:'+d['id'][:8],'kind':'real-acceptance','truth':'fra' if d['id'][:8] in FR else 'eng','text':t})
def strip(h): return html.unescape(re.sub(r'<br\s*/?>|</p>|</li>|</h\d>','\n',re.sub(r'<(?!br|/p|/li|/h)[^>]+>',' ',h or '')))
R=ROOT+'/tests/fixtures/sources'
def add(src,i,t):
  if t and len(t)>200: docs.append({'id':f'fx:{src}:{i}','kind':'real-fixture','truth':None,'text':re.sub(r'[ \t]+',' ',t)})
g=json.load(open(R+'/greenhouse/response.json'))
for j in g['jobs']: add('greenhouse',j['id'],strip(j.get('content')))
for j in json.load(open(R+'/lever/response.json')): add('lever',j['id'][:8],j.get('descriptionPlain') or strip(j.get('description')))
for j in json.load(open(R+'/ashby/response.json'))['jobs']: add('ashby',j['id'][:8],j.get('descriptionPlain') or strip(j.get('descriptionHtml')))
for f in ['response.json','response-page-2.json']:
  for j in json.load(open(R+'/himalayas/'+f))['jobs']: add('himalayas',j['guid'][-12:],strip(j.get('description')))
for j in json.load(open(R+'/working-nomads/response.json')): add('working-nomads',j['url'][-8:],strip(j.get('description')))
for j in json.load(open(R+'/remote-ok/response.json')):
  if isinstance(j,dict) and j.get('id'): add('remote-ok',j['id'],strip(j.get('description')))
w=json.load(open(R+'/workable/response.json'))
for j in (w.get('jobs') or []): add('workable',j['id'][:8],strip(j.get('description','')+' '+j.get('requirementsSection','') if isinstance(j.get('description'),str) else ''))
sr=json.load(open(R+'/smartrecruiters/detail-744000156080369.json'))
add('smartrecruiters','744',strip(' '.join((s or {}).get('text','') for s in sr['jobAd']['sections'].values())))
wd=json.load(open(R+'/workday/detail-JR-0110682.json')); add('workday','JR',strip(wd['jobPostingInfo']['jobDescription']))
rss=open(R+'/we-work-remotely/response.rss').read()
for i,m in enumerate(re.findall(r'<description>(.*?)</description>',rss,re.S)[1:]): add('wwr',i,strip(html.unescape(m.replace('<![CDATA[','').replace(']]>',''))))
e1=json.load(open(ROOT+'/tests/fixtures/real-captures/wttj-acceptance-e1.json'))
for i,r in enumerate(e1['records']):
  t=(r.get('capturedFields') or {}).get('description') if isinstance(r.get('capturedFields'),dict) else None
  add('wttj-e1',i,t or r.get('pageText'))
json.dump(docs,open(out+'/docs.json','w'),ensure_ascii=False)
import collections; print(len(docs), collections.Counter(d['kind'] for d in docs), collections.Counter(d['truth'] for d in docs))
