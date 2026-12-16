import json,re,difflib
T=json.load(open('/tmp/claude-tool-results/8c2ad738-d651-519e-bb4f-519b4048185f/toolu_01JRXGWWQf3iXeV7y7WZJV1S-5a5054ce.txt'))
plan=json.load(open('vo_plan.json'))
order=[0,1,2,3,5,6,7,8,9,10,11]   # transcribed takes in session order
tr=T['transcripts']; assert len(tr)==11
nw=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
clean=lambda s:re.sub(r'\[[^\]]*\]','',s)
for ti,t in zip(order,tr):
    p=plan[ti]
    words=[w for w in t['words'] if w['type']=='word' and nw(w['text'])]
    hyp=[nw(w['text']) for w in words]
    ref=[];refline=[]
    for li,line in enumerate(p['text']):
        for w in clean(line).split():
            if nw(w): ref.append(nw(w)); refline.append(li)
    sm=difflib.SequenceMatcher(None,ref,hyp,autojunk=False)
    lt={}  # line -> [first,last] word times
    for a,b,n in sm.get_matching_blocks():
        for k in range(n):
            li=refline[a+k]; w=words[b+k]
            s,e=lt.get(li,(w['start'],w['end'])); lt[li]=(min(s,w['start']),max(e,w['end']))
    n=len(p['text']); miss=[i for i in range(n) if i not in lt]
    old=[s[2] for s in p['segs'][:-1]]
    cuts=[]
    for i in range(n-1):
        a=lt.get(i,(None,None))[1]; b=lt.get(i+1,(None,None))[0]
        cuts.append((a+b)/2 if a is not None and b is not None else old[i])
    diff=[round(abs(c-o),2) for c,o in zip(cuts,old)]
    bad=[i for i,dd in enumerate(diff) if dd>0.4]
    # sanity: cuts must be increasing
    mono=all(x<y for x,y in zip(cuts,cuts[1:]))
    print(p['file'],'lines',n,'unaligned',miss,'disagree@',bad,'mono',mono, 'ratio %.2f'%sm.ratio())
    p['cuts_tx']=cuts; p['lt']=lt
    b=[0]+cuts+[p['secs']]
    p['segs']=[(fid,b[i],b[i+1]) for i,fid in enumerate(p['ids'])]
json.dump(plan,open('vo_plan.json','w'),indent=1)
