import json,re
S=json.load(open('vo_script.json'))
CAST={ # character -> (voice_id, voice name)
 'vince':('dEc1rkm0ul0kDedEuETS','Alex - Lively & Announcing'),
 'rivet':('zauh4pbY6h1ZRErsRiAJ','VALF - Goblin, Raspy'),'kamikaze':('zauh4pbY6h1ZRErsRiAJ','VALF - Goblin, Raspy'),
 'auntie':('nyQ6Ftl3gFwx4EgtQvN1','Dolly - Southern Hospitality'),
 'producer':('agL69Vji082CshT65Tcy','Blackwood - Posh British Villain'),'zeppelin':('agL69Vji082CshT65Tcy','Blackwood - Posh British Villain'),
 'sisters':('0zj1iWvloMkAXydIFsJR','Lana - Young & Lively'),
 'adguy':('34lPwSZ54D8fWbX1aHzk','Guy - Upbeat TV Radio Announcer'),
 'furnace':('C6J5avpvCt5D3XfSKeaC','Ancient Beast'),'crusher':('C6J5avpvCt5D3XfSKeaC','Ancient Beast'),
 'grunt':('m2FyY53BxwLLDu7VNDFb','Wendell - Grizzley troll'),'rival':('m2FyY53BxwLLDu7VNDFb','Wendell - Grizzley troll'),'wasp':('m2FyY53BxwLLDu7VNDFb','Wendell - Grizzley troll'),
}
BASE={'vince':'[excited]','rivet':'[sarcastic]','kamikaze':'[high voice] [mischievously]','auntie':'[warmly]','producer':'[softly] [deep voice]',
 'zeppelin':'[dramatically]','sisters':'[excited] [shouting]','adguy':'[warmly]','furnace':'[deep voice] [slowly]','crusher':'[deep voice]',
 'grunt':'[shouting]','rival':'[angry] [high voice]','wasp':'[high voice] [sarcastic]'}
KW=[('hoarse yell','[shouting] [angry]'),('shouted','[shouting] [excited]'),('yell','[shouting]'),('peak','[shouting] [excited]'),('big','[shouting] [excited]'),('huge','[shouting] [excited]'),
 ('explosive','[shouting] [excited]'),('triumphant','[shouting] [excited]'),('ecstatic','[shouting] [excited]'),('urgent','[shouting] [excited]'),
 ('gleeful','[excited] [laughs]'),('mock sympathy','[sarcastic]'),('fake innocent','[mischievously]'),('deadpan','[sarcastic]'),('dry','[sarcastic]'),
 ('scolding','[annoyed]'),('worried','[nervous]'),('pained','[trembling voice]'),('fading','[tired] [softly]'),('shriek','[shouting] [high voice]'),
 ('panic','[nervous] [shouting]'),('dazed','[tired]'),('deflated','[sighs]'),('grumbling','[annoyed]'),('smug','[sarcastic]'),('relieved','[sighs] [happy]'),
 ('delighted','[happy]'),('excited','[excited]'),('manic','[excited] [laughs]'),('quick, shaky','[nervous]'),('shaky','[nervous]'),('yelps','[shouting]'),
 ('comic collapse','[groaning]'),('barked','[shouting]'),('outraged','[angry]'),('whiny','[angry] [high voice]'),('teasing','[mischievously]'),
 ('nervous','[nervous]'),('proud','[happy] [warmly]'),('wheezy laugh','[laughs]'),('sportscaster','[excited]'),('card read','[shouting] [excited]'),
 ('fine print','[warmly]'),('booming','[deep voice] [slowly]'),('monotone','[deep voice]'),('cackling','[laughs] [high voice]')]
def tag(r):
    d=(r['delivery'] or '').lower()
    for k,t in KW:
        if k in d:return t
    return BASE[r['character']]
groups={}
for r in S['lines']:
    if r['character']=='crowd':continue
    v=CAST[r['character']][0];groups.setdefault(v,[]).append(r)
# split very long groups into ~1400-char batches
batches=[]
for v,rows in groups.items():
    cur=[];n=0
    for r in rows:
        seg=f"{tag(r)} {r['line']}"
        if cur and n+len(seg)>1400:batches.append((v,cur));cur=[];n=0
        cur.append((r,seg));n+=len(seg)+14
    if cur:batches.append((v,cur))
out=[]
for i,(v,items) in enumerate(batches):
    prompt=' [long pause] '.join(seg for _,seg in items)
    # token ranges per line: whitespace tokens of the prompt, in order
    toks=prompt.split();ranges=[];pos=0
    for k,(r,seg) in enumerate(items):
        n=len(seg.split());ranges.append([r['file_id'],pos,pos+n]);pos+=n+(2 if k<len(items)-1 else 0)
    assert pos==len(toks),(pos,len(toks))
    out.append({'batch':i,'voice_id':v,'voice':CAST[items[0][0]['character']][1],'chars':len(prompt),'lines':len(items),'prompt':prompt,'ranges':ranges})
json.dump({'cast':{k:{'voice_id':a,'voice':b} for k,(a,b) in CAST.items()},'batches':out},open('batches.json','w'),indent=1)
for b in out:print(b['batch'],b['voice'][:28],b['lines'],'lines',b['chars'],'chars')
print('total chars',sum(b['chars'] for b in out))
