import json,csv,subprocess,os
from concurrent.futures import ThreadPoolExecutor
plan=json.load(open('vo_plan.json'))
char={r['file_id']:r['character'] for r in csv.DictReader(open('vo_lines.csv'))}
SR=44100
P=lambda r:f'asetrate={int(SR*r)},aresample={SR},atempo={1/r:.4f}'   # pitch shift keeping tempo
TRIM='silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse'
FX={
 'vince':'acompressor=threshold=-18dB:ratio=3:attack=5:release=80,aecho=0.8:0.6:38:0.12,treble=g=2',
 'rivet':'acompressor=threshold=-20dB:ratio=2.5',
 'kamikaze':P(1.13)+',acompressor=threshold=-20dB:ratio=2.5',
 'auntie':'acompressor=threshold=-20dB:ratio=2',
 'producer':'highpass=f=450,lowpass=f=3000,acrusher=bits=10:mix=0.25,volume=1.6',
 'zeppelin':P(1.05)+',aecho=0.8:0.5:60:0.15',
 'adguy':'highpass=f=180,lowpass=f=6500,acompressor=threshold=-20dB:ratio=3',
 'furnace':P(0.94)+',lowpass=f=5000,aecho=0.8:0.6:70|140:0.25|0.15',
 'crusher':P(0.88)+',acompressor=threshold=-18dB:ratio=3',
 'grunt':'acompressor=threshold=-20dB:ratio=2.5',
 'rival':P(0.93),
 'wasp':P(1.22)+',tremolo=f=38:d=0.55,highpass=f=350,acrusher=bits=8:mix=0.3',
}
def run(args): subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error']+args,check=True)
jobs=[]
for p in plan:
    for fid,s,e in p['segs']:
        jobs.append((p['file'],fid,s,e,char[fid]))
def do(j):
    src,fid,s,e,c=j; out=f'out/vo/{fid}.mp3'
    if c=='sisters':
        flt=(f"[0:a]atrim={s}:{e},asetpts=N/SR/TB,{TRIM},asplit=3[a][b][c];[b]{P(1.06)},adelay=18[b2];[c]{P(0.95)},adelay=31[c2];"
             f"[a][b2][c2]amix=inputs=3:normalize=0,aecho=0.8:0.5:45:0.15,loudnorm=I=-15:TP=-1.5,aresample={SR}[o]")
        run(['-i',src,'-filter_complex',flt,'-map','[o]','-ac','1','-b:a','64k',out])
    else:
        flt=f"atrim={s}:{e},asetpts=N/SR/TB,{TRIM},{FX[c]},loudnorm=I=-15:TP=-1.5,aresample={SR}"
        run(['-i',src,'-af',flt,'-ac','1','-b:a','64k',out])
    return fid
with ThreadPoolExecutor(4) as ex: done=list(ex.map(do,jobs))
print(len(done),'vo clips')
