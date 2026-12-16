import json,re,subprocess
T=json.load(open('/tmp/claude-tool-results/8c2ad738-d651-519e-bb4f-519b4048185f/toolu_01JRXGWWQf3iXeV7y7WZJV1S-5a5054ce.txt'))
plan=json.load(open('vo_plan.json')); order=[0,1,2,3,5,6,7,8,9,10,11]
W={ti:[w for w in t['words'] if w['type']=='word'] for ti,t in zip(order,T['transcripts'])}
clean=lambda s:re.sub(r'\[[^\]]*\]','',s).strip()
for ti,p in enumerate(plan):
    if 'lt' not in p: continue
    out=subprocess.run(['ffmpeg','-hide_banner','-i',p['file'],'-af','silencedetect=noise=-40dB:d=0.08','-f','null','-'],capture_output=True,text=True).stderr
    sil=list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)',out)],[float(x) for x in re.findall(r'silence_end: ([\d.]+)',out)]))
    lt={int(k):v for k,v in p['lt'].items()}; cuts=[]
    for i in range(len(p['ids'])-1):
        a,b=lt[i][1],lt[i+1][0]
        c=[(e-s,(s+e)/2) for s,e in sil if s>=a-0.15 and e<=b+0.15]
        cuts.append(max(c)[1] if c else (a+b)/2)
    bnd=[0]+cuts+[p['secs']]
    p['segs']=[(fid,bnd[i],bnd[i+1]) for i,fid in enumerate(p['ids'])]
    if ti in (0,5,7,9):
        for (fid,s,e),txt in zip(p['segs'],p['text']):
            heard=' '.join(w['text'] for w in W[ti] if s<=(w['start']+w['end'])/2<e)
            print(f'{s:6.2f}-{e:6.2f} {fid:28s} | {clean(txt)[:45]:45s} | {heard[:55]}')
        print()
json.dump(plan,open('vo_plan.json','w'),indent=1)
