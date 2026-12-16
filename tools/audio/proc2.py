import subprocess,re,os,glob
from concurrent.futures import ThreadPoolExecutor
def run(a): subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error']+a,check=True)
TRIM='silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'
def mus(f):
    n=os.path.basename(f); run(['-i',f,'-af',TRIM+',loudnorm=I=-17:TP=-1.5,aresample=44100','-b:a','96k',f'out/music/{n}']); return n
def sfx(f):
    n=os.path.basename(f)
    tmp=f'/tmp/{n}.wav'; run(['-i',f,'-af',TRIM.replace('-50','-48'),'-ac','1','-ar','44100',tmp])
    o=subprocess.run(['ffmpeg','-hide_banner','-i',tmp,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr
    mx=float(re.search(r'max_volume: (-?[\d.]+)',o).group(1))
    loop = n in ('sfx_rotor.mp3','sfx_crowd_chant.mp3')
    run(['-i',tmp,'-af',f'volume={-1.0-mx}dB','-b:a','64k',f'out/sfx/{n}']); os.remove(tmp); return n
with ThreadPoolExecutor(4) as ex:
    print(list(ex.map(mus,sorted(glob.glob('raw/mus_*.mp3')))))
    print(len(list(ex.map(sfx,sorted(glob.glob('raw/sfx_*.mp3'))))))
