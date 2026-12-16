import json,sys,subprocess,os
D='/tmp/claude-tool-results/8c2ad738-d651-519e-bb4f-519b4048185f/'
files=[D+f for f in ['toolu_01HQ1VfEx4wzQkaKMpVS3PZV-5b163ad7.txt','toolu_01QxA8tb57r4vwWMtd3EpzoQ-3697ab1a.txt','toolu_01KFwuRSd1Zq8PPGKNxwzjEW-e3883cdb.txt']]
gens={};links={}
for f in files:
    d=json.load(open(f))
    for g in d['generations']: gens[g['id']]=g
    for l in d['generation_links']: links[l['generation_id']]=l
b=json.load(open('batches.json'))
vo={x['prompt']:'vo_batch%02d'%i for i,x in enumerate(b['batches'])}
K=[('main theme','mus_title'),('shooter level','mus_level_copperworks'),('swampy funk','mus_level_mosswater'),('final level','mus_level_slagspire'),('boss battle','mus_boss'),('flying level','mus_sky'),('chase music','mus_onfoot'),('commercial break','mus_commercial'),('victory fanfare','mus_level_clear'),('losing sting','mus_game_over'),('opening sting','mus_intro_sting'),
('blaster shot','sfx_pew'),('thick metal plate','sfx_clank'),('Cartoon arcade explosion','sfx_boom'),('airship explosion','sfx_boom_big'),('metal thud','sfx_thud'),('alarm warning','sfx_warn'),('bomb whistle','sfx_whistle'),('Bomb drop','sfx_bomb'),('power-up pickup','sfx_pick'),('coin collect','sfx_pling'),('Electric zap','sfx_zap'),('Steam vent','sfx_vent'),('Player damage','sfx_hurt'),('Rage mode','sfx_rage'),('rotor loop','sfx_rotor'),('cheering','sfx_crowd_cheer'),('booing','sfx_crowd_boo'),('gasp','sfx_crowd_gasp'),('chanting','sfx_crowd_chant'),('buzzer','sfx_buzzer'),('ding ding','sfx_ding'),('channel switch','sfx_channel'),('shield powering','sfx_shield_up'),('shattering','sfx_shield_break'),('Flamethrower','sfx_flame'),('boss stomp','sfx_stomp'),('menu select','sfx_blip')]
out={}
for gid,g in gens.items():
    p=g['prompt']; name=vo.get(p)
    if not name:
        for k,n in K:
            if k in p: name=n;break
    if not name: print('UNMAPPED',p[:60]);continue
    out[name]=gid
print(len(out),'mapped')
for name,gid in sorted(out.items()):
    fn=f'raw/{name}.mp3'
    if os.path.exists(fn) and os.path.getsize(fn)>1000: continue
    url=links[gid]['download_url']
    r=subprocess.run(['curl','-sSfL','--max-time','120','-o',fn,url])
    if r.returncode: subprocess.run(['curl','-sSfL','--max-time','120','-o',fn,links[gid]['fallback_download_url']])
json.dump(out,open('gen_ids.json','w'),indent=1)
