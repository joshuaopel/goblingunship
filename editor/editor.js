/* Goblin Gunship — level editor.
   Runs inside the game page and uses the game's own stage builder, models, enemies and audio, so the scene view shows exactly
   what plays. The level being edited is a gg-level (see "Authored levels" in index.html). Panels: toolbar, hierarchy, scene
   view, inspector, and a dock with assets, audio, timeline and console. Play runs the level in the real game; Stop comes back. */
(()=>{
'use strict';
const $e=(s,r=document)=>r.querySelector(s),$$e=(s,r=document)=>[...r.querySelectorAll(s)];
const h=(tag,attrs={},...kids)=>{const el=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')el.className=v;else if(k==='style')el.style.cssText=v;
 else if(k.startsWith('on'))el.addEventListener(k.slice(2),v);else if(k==='html')el.innerHTML=v;else el.setAttribute(k,v===true?'':v);}for(const c of kids.flat()){if(c==null||c===false)continue;el.appendChild(typeof c==='string'||typeof c==='number'?document.createTextNode(c):c);}return el;};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=p=>p+Math.random().toString(36).slice(2,8);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- catalogue ---------- */
const ROLES={launch:['Launch','#8a8f99'],crossing:['Crossing','#4f8cff'],pressure:['Pressure','#ff9a3c'],nest:['Nest','#ff5a4f'],ambush:['Ambush','#b56cff'],gauntlet:['Gauntlet','#ffd23c'],
 relief:['Relief','#43c26b'],fork:['Fork','#2fd0c0'],landing:['Landing','#8a8f99'],climb:['Climb (to sky)','#7fd6ff'],sky:['Sky','#a9e4ff'],dive:['Dive (to ground)','#7fd6ff'],arena:['Boss arena','#ff4fa8']};
const ENEMIES={turret:['Turret','ground','🛡'],mortar:['Mortar','ground','💥'],tank:['Tank','ground','🚜'],railcart:['Rail cart','ground','🚃'],popper:['Hatch popper','ground','🕳'],
 buggy:['Scrap buggy','mobile','🏎'],wasp:['Tin wasp','air','🐝'],kamikaze:['Kamikaze','air','💣'],barge:['Barge','side','⛴'],form:['Dart formation','form','✈']};
const SHAPES=['swoop','snake','vee','circle','pincer','loop'];
const HAZ={vent:['Steam vent','cell','♨'],mine:['Mine','cell','✹'],flak:['Flak (sky)','cell','✺'],gust:['Wind gust (sky)','row','➹']};
const GEAR={crusher:['Crusher press','cell','⬛'],flame:['Floor flame jet','cell','🔥'],spikes:['Spike wall (3 lanes)','row3','⩓'],sideflame:['Wall flamethrower','wall','⟿'],barrel:['Explosive barrel','cell','🛢']};
const LOOT={power:['Power-up','⚡'],shield:['Shield','🛡'],bomb:['Bomb','💣'],repair:['Repair','🔧']};
const TWISTS={'':'None',heat:'Turn Up the Heat',bonus:'Bonus Round',double:'Double Points'};
const TRIG={start:'Level start',at:'Reach distance',section:'Enter section',time:'After time',bossIntro:'Boss appears',bossHalf:'Boss at % health',bossDead:'Boss destroyed',kills:'Kill count'};
const ACT={say:'Say (dialogue)',toast:'Screen text',music:'Change music',sting:'Music sting',sfx:'Sound effect',shake:'Camera shake',flash:'White flash',cue:'Commentary cue',ratings:'Ratings',spawn:'Spawn enemy',wait:'Wait'};
const BIOME_NAMES=()=>BIOMES.map(b=>b.name);
const CELL_C={'.':'Open','#':'Cover','X':'Heavy cover'};

/* ---------- state ---------- */
const E={active:false,playing:false,L:null,sel:{k:'level'},undo:[],redo:[],tool:'select',brush:'#',placing:null,layer:'auto',grid:true,icons:true,top:false,
 name:null,dirty:false,focusP:30,cam:{tx:0,yaw:0,pitch:.9,dist:72},prevCustom:null,dock:'assets',assetTab:'models',expanded:new Set(['secs','events']),msgs:[]};
const ecam=new THREE.PerspectiveCamera(42,1,.5,3000);
let root=null,view=null,glHome=null,thumbs={},overlay=null,pickables=[],rebuildT=0,saveT=0,lastSize='';

/* ---------- level helpers ---------- */
const secLen=c=>c.rows.length*ROW;
function secStarts(L){let s=0;return L.chunks.map(c=>{const a=s;s+=secLen(c);return a;});}
function levelLen(L){return L.chunks.reduce((a,c)=>a+secLen(c),0);}
function secAt(L,p){const S=secStarts(L);for(let i=L.chunks.length-1;i>=0;i--)if(p>=S[i])return i;return 0;}
function fixSockets(L){L.chunks.forEach((c,i)=>{if(i)c.inLane=L.chunks[i-1].outLane;c.rows=c.rows.map(r=>String(r).padEnd(GW,'.').slice(0,GW));});}
function blankSection(role,n,inLane){return{role,rows:Array(n).fill('.......'),inLane,outLane:inLane,hazards:[],loot:null,fork:null,waves:[]};}
function newBlankLevel(name){const L={format:'gg-level',v:1,name:name||'Untitled level',biome:0,seed:(Math.random()*1e9)>>>0,props:[],events:[],chunks:[]};
 L.chunks.push(blankSection('launch',3,MIDL));for(let i=0;i<4;i++)L.chunks.push(blankSection('crossing',4,MIDL));L.chunks.push(blankSection('arena',4,MIDL));
 L.boss=genBoss(1,rand(hash(L.seed,'boss')));return L;}
function fromSeed(seed,name){const p=genLevel(seed>>>0,1);const L=levelFromPlan(p,name||('Seed '+(seed>>>0)));return L;}

/* ---------- edits, undo ---------- */
function snapshot(){return JSON.stringify({L:E.L,sel:E.sel});}
function edit(fn,opt={}){E.undo.push(snapshot());if(E.undo.length>120)E.undo.shift();E.redo=[];try{fn(E.L);}catch(e){console.error(e);note('Edit failed: '+e.message);}
 fixSockets(E.L);E.dirty=true;touched(opt);}
function touched(opt={}){if(!opt.noBuild)scheduleRebuild(opt.now?0:90);if(!opt.keepInsp)ui.insp();ui.hier();ui.tbState();timelineDraw();clearTimeout(saveT);saveT=setTimeout(autosave,600);}
function undo(){if(!E.undo.length)return;E.redo.push(snapshot());const s=JSON.parse(E.undo.pop());E.L=s.L;E.sel=s.sel||{k:'level'};touched({now:true});note('Undo');}
function redo(){if(!E.redo.length)return;E.undo.push(snapshot());const s=JSON.parse(E.redo.pop());E.L=s.L;E.sel=s.sel||{k:'level'};touched({now:true});note('Redo');}
function autosave(){try{localStorage.setItem('gg_ed_autosave',JSON.stringify({name:E.name,L:E.L,t:Date.now()}));}catch(e){}}

/* ---------- build the stage from the level ---------- */
function scheduleRebuild(ms){clearTimeout(rebuildT);rebuildT=setTimeout(rebuild,ms);}
function rebuild(){if(!E.L)return;setCustomLevel(E.L);try{resetLevel();}catch(e){console.error(e);note('Build failed: '+e.message,'e');}
 if(!E.playing)state='editor';if(pl.mesh)pl.mesh.visible=true;buildOverlay();validate();ui.con();timelineDraw();}

/* ---------- open / close ---------- */
function open(){if(E.active)return;if(!PRE.done){note('Loading the game assets…');setTimeout(open,600);return;}
 if(!root)buildUI();E.prevCustom=CUSTOM?clone(CUSTOM):null;
 if(!E.L){let a=null;try{a=JSON.parse(localStorage.getItem('gg_ed_autosave')||'null');}catch(e){}
  if(a&&a.L&&a.L.format==='gg-level'){E.L=a.L;E.name=a.name||null;}else{E.L=CUSTOM?clone(CUSTOM):fromSeed(runSeed,'My first level');}}
 if(['play','pause','card','intro','ad','bosscard'].includes(state)){try{VOX.stopVO();}catch(e){}}
 E.active=true;state='editor';Cue.hide&&Cue.hide(true);$$e('.ov.on').forEach(o=>o.classList.remove('on'));
 const gl=$e('#gl');glHome={parent:gl.parentNode,next:gl.nextSibling};view.prepend(gl);root.classList.add('on');document.body.classList.add('editing');
 rebuild();frame0();ui.all();thumbPass();note('Editor ready — Play ▶ tests the level in the game');}
function close(){if(!E.active)return;autosave();E.active=false;root.classList.remove('on');document.body.classList.remove('editing');restoreCanvas();
 setCustomLevel(E.prevCustom);try{customTitle();}catch(e){}state='title';resetLevel();show('title');resize();}
function restoreCanvas(){const gl=$e('#gl');if(glHome){glHome.parent.insertBefore(gl,glHome.next);}gl.style.cssText='';}
function frame0(){E.focusP=Math.min(levelLen(E.L)-10,40);E.cam={tx:0,yaw:0,pitch:E.top?1.53:.9,dist:72};}
EDITOR=E;Object.assign(E,{open,close});

/* ---------- toast + console ---------- */
let toastT=0;function note(t,kind='i'){const el=root&&$e('.toast',root);if(el){el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800);}if(kind!=='i'){E.msgs.unshift({k:kind,t});ui.con&&ui.con();}}

/* ---------- scene view: camera, overlay, picking ---------- */
const SKYI=()=>DECK_Y+.6;
const showSky=()=>E.layer==='sky'||E.layer==='both'||(E.layer==='auto'&&altAt(E.focusP)>.5);
const groundY=()=>E.layer==='sky'||(E.layer==='auto'&&altAt(E.focusP)>.5)?SKYI():0;
E.render=function(){if(!view||!E.active)return;const w=view.clientWidth,hh=view.clientHeight;if(!w||!hh)return;const key=w+'x'+hh;
 if(key!==lastSize){lastSize=key;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(w,hh,false);{const pr=renderer.getPixelRatio();gfxSize(Math.round(w*pr),Math.round(hh*pr));}ecam.aspect=w/hh;ecam.updateProjectionMatrix();}
 const C=E.cam,T=new THREE.Vector3(C.tx,groundY(),-E.focusP),cp=Math.cos(C.pitch);ecam.position.set(T.x+Math.sin(C.yaw)*cp*C.dist,T.y+Math.sin(C.pitch)*C.dist,T.z+Math.cos(C.yaw)*cp*C.dist);ecam.lookAt(T);
 camP=E.focusP;try{winTick();standTick();}catch(e){}
 const sky=showSky();if(stageG)stageG.visible=E.layer!=='sky';if(skyG){skyG.visible=sky;if(sky)skyFloor.position.set(0,DECK_Y-.6,-E.focusP);}
 for(const k of pickups)if(k.m)k.m.visible=k.alt?sky:E.layer!=='sky';
 if(overlay){overlay.visible=E.icons||E.grid;for(const o of overlay.children){if(o.userData.grid)o.visible=E.grid;else if(o.userData.layer==='sky')o.visible=E.icons&&sky;else if(o.userData.layer==='ground')o.visible=E.icons&&E.layer!=='sky';}
  if(E.ghost)E.ghost.visible=!!E.placing;const s=overlay.userData.selRing;if(s)s.material.opacity=.55+.35*Math.sin(performance.now()/180);}
 const fog=scene.fog;scene.fog=null;present(ecam,{tilt:false,crt:false});scene.fog=fog;
 const vi=$e('.vinfo',root);if(vi){const i=secAt(E.L,E.focusP),c=E.L.chunks[i];vi.textContent=`p ${E.focusP.toFixed(1)}  ·  section #${i} ${c?ROLES[c.role]?.[0]||c.role:''}  ·  ${E.layer==='auto'?(sky?'sky':'ground'):E.layer} layer${E.cursor?`  ·  cursor x ${E.cursor.x.toFixed(1)} p ${E.cursor.p.toFixed(1)}`:''}`;}};
const TEX={};
function glyphTex(g,bg,ring){const k=g+bg+ring;if(TEX[k])return TEX[k];const cv=document.createElement('canvas');cv.width=cv.height=72;const x=cv.getContext('2d');
 x.beginPath();x.arc(36,36,30,0,7);x.fillStyle=bg;x.fill();x.lineWidth=5;x.strokeStyle=ring||'#000';x.stroke();x.font='34px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText(g,36,39);
 return TEX[k]=new THREE.CanvasTexture(cv);}
function textTex(t,bg='#000c',fg='#fff'){const k='T'+t+bg+fg;if(TEX[k])return TEX[k];const cv=document.createElement('canvas'),x=cv.getContext('2d');x.font='bold 28px system-ui,sans-serif';const w=Math.ceil(x.measureText(t).width)+24;cv.width=w;cv.height=44;
 x.font='bold 28px system-ui,sans-serif';x.fillStyle=bg;x.fillRect(0,0,w,44);x.fillStyle=fg;x.textBaseline='middle';x.fillText(t,12,23);const tx=new THREE.CanvasTexture(cv);tx.userData={w,h:44};return TEX[k]=tx;}
function icon(g,bg,x,y,p,item,size=2.6,layer='ground',faded=false){const m=new THREE.SpriteMaterial({map:glyphTex(g,bg,faded?'#666':'#000'),depthTest:false,transparent:true,opacity:faded?.5:1});const s=new THREE.Sprite(m);s.scale.set(size,size,1);s.position.set(x,y,-p);s.renderOrder=999;s.userData={item,layer};overlay.add(s);if(item)pickables.push(s);return s;}
function label(t,x,y,p,hgt=1.6,bg,fg,layer='ground',item){const tx=textTex(t,bg,fg),m=new THREE.SpriteMaterial({map:tx,depthTest:false,transparent:true});const s=new THREE.Sprite(m);s.scale.set(hgt*tx.userData.w/44,hgt,1);s.position.set(x,y,-p);s.renderOrder=998;s.userData={layer,item};overlay.add(s);if(item)pickables.push(s);return s;}
function lines(pts,color,y=.09,opacity=.6,dashed=false){const g=new THREE.BufferGeometry().setFromPoints(pts.map(([x,p,yy])=>new THREE.Vector3(x,yy??y,-p)));const m=dashed?new THREE.LineDashedMaterial({color,dashSize:1.2,gapSize:.8,transparent:true,opacity,depthTest:false}):new THREE.LineBasicMaterial({color,transparent:true,opacity,depthTest:false});
 const l=new THREE.LineSegments(g,m);if(dashed)l.computeLineDistances();l.renderOrder=997;overlay.add(l);return l;}
const cellX=l=>laneX(l),cellP=(i,y)=>plan.chunks[i].s0+y*ROW+ROW/2;
function selKey(s){return JSON.stringify(s||{});}
function buildOverlay(){if(overlay){scene.remove(overlay);overlay.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.dispose)o.material.dispose();});}
 overlay=new THREE.Group();scene.add(overlay);pickables=[];if(!plan)return;const P=plan,L=E.L,sk=selKey(E.sel),selPos=[];
 /* lane grid and section bounds */
 const gp=[];for(const c of P.chunks){const y=c.plane==='sky'?SKYI():.09;for(let l=0;l<=GW;l++){const x=laneX(l)-LANE/2;gp.push([x,c.s0,y],[x,c.s0+c.len,y]);}for(let r=1;r<c.rows.length;r++){const p=c.s0+r*ROW;gp.push([-HALF,p,y],[HALF,p,y]);}}
 const g=lines(gp,0x9fb3ff,.09,.22);g.userData.grid=1;
 const bp=[];for(const c of P.chunks){bp.push([-HALF-4,c.s0],[HALF+4,c.s0]);}const b=lines(bp,0xffffff,.1,.55);b.userData.grid=1;
 P.chunks.forEach((c,i)=>{const [nm,col]=ROLES[c.role]||[c.role,'#888'],src=L.chunks[i];const lb=label(`#${i} ${nm.toUpperCase()}${src.twist?' · '+TWISTS[src.twist].toUpperCase():''}`,-HALF-9,1.2,c.s0+3,1.5,col+'dd','#000','ground',{k:'sec',i});lb.userData.grid=1;
  /* route through the section ("direction of travel") */
  const rp=[];for(let k=1;k<c.path.length;k++){const a=c.path[k-1],q=c.path[k];rp.push([laneX(a[0]),c.s0+a[1]*ROW+ROW/2],[laneX(q[0]),c.s0+q[1]*ROW+ROW/2]);}if(rp.length){const r=lines(rp,0x4fd1ff,c.plane==='sky'?SKYI()+.05:.14,.85);r.userData.grid=1;}
  if(!routeOf(c.rows,c.inLane,c.outLane)){const w=label('⚠ NO ROUTE',-HALF-9,1.2,c.s0+6.5,1.3,'#7d3b2fee','#fff','ground',{k:'sec',i});w.userData.grid=1;}
  const lay=c.plane==='sky'?'sky':'ground',iy=c.plane==='sky'?SKYI()+.4:1.4;
  (src.hazards||[]).forEach((hz,j)=>{const it={k:'haz',i,j},[,mode,gl]=HAZ[hz.type]||['', 'cell','?'];if(mode==='row'){icon(gl,'#3f7fbf',-HALF+1.5,iy,cellP(i,hz.row),it,2.6,lay);}else icon(gl,hz.type==='mine'?'#b33':'#3f7fbf',cellX(hz.cell[0]),iy,cellP(i,hz.cell[1]),it,2.6,lay);if(selKey(it)===sk)selPos.push([hz.cell?cellX(hz.cell[0]):-HALF+1.5,cellP(i,hz.cell?hz.cell[1]:hz.row),iy]);});
  const gear=src.gear||c.gearOut||[],auto=!src.gear;gear.forEach((gg,j)=>{const it={k:'gear',i,j,auto},[,,gl]=GEAR[gg.k]||['','','?'];const x=gg.k==='spikes'?laneX(gg.l0+1):gg.k==='sideflame'?gg.sd*(HALF-1.5):laneX(gg.l)+(gg.dx||0),p=cellP(i,gg.y)+(gg.dp||0);icon(gl,'#c0471f',x,iy,p,it,2.6,lay,auto);if(selKey({k:'gear',i,j,auto})===sk||selKey({k:'gear',i,j})===sk)selPos.push([x,p,iy]);});
  if(src.loot){const it={k:'loot',i};icon((LOOT[src.loot.type]||['','?'])[1],'#2f7d3c',cellX(src.loot.cell[0]),iy,cellP(i,src.loot.cell[1]),it,2.6,lay);if(selKey(it)===sk)selPos.push([cellX(src.loot.cell[0]),cellP(i,src.loot.cell[1]),iy]);}
  if(src.fork)src.fork.prizes.forEach((q,j)=>{const it={k:'prize',i,j};icon('★','#b8860b',cellX(q[0]),iy,cellP(i,q[1]),it,2.4,lay);if(selKey(it)===sk)selPos.push([cellX(q[0]),cellP(i,q[1]),iy]);});
  (src.waves||[]).forEach((w,wi)=>{const W=Array.isArray(w)?{at:4+wi*Math.max(8,c.len*.5),units:w}:w,tp=c.s0+(+W.at||0),it={k:'wave',i,w:wi},sel=selKey(it)===sk||(E.sel.k==='unit'&&E.sel.i===i&&E.sel.w===wi);
   const tl=lines([[-HALF,tp],[HALF,tp]],sel?0xffd23c:0xff9a3c,c.plane==='sky'?SKYI()+.05:.16,sel?.95:.6,true);tl.userData.layer=lay;
   const auto=W.units.filter(u=>!u.at).map(u=>u.k==='form'?`${u.n||5}×${u.shape||'swoop'}`:(ENEMIES[u.k]||[u.k])[0].toLowerCase()).join(', ');
   label(`WAVE ${wi+1}${W.units.length?' · '+W.units.length+' unit'+(W.units.length>1?'s':''):' · empty'}${auto?' — auto: '+auto:''}`,HALF+3,1.2,tp,1.25,sel?'#ffd23cee':'#ff9a3cdd','#000',lay,it);
   W.units.forEach((u,ui)=>{if(!u.at)return;const it2={k:'unit',i,w:wi,u:ui},[,mode,gl]=ENEMIES[u.k]||['','','?'],x=+u.at.x||0,p=c.s0+(+u.at.y||0);icon(gl,u.elite?'#7a2bb5':'#8a2a2a',x,iy+.2,p,it2,2.8,lay);
    if(mode!=='ground'&&u.dir){const d={down:[0,-4],up:[0,4],left:[-4,0],right:[4,0]}[u.dir]||[0,-4];lines([[x,p],[x+d[0],p+d[1]]],0xff5a4f,iy,.9);}
    if(selKey(it2)===sk)selPos.push([x,p,iy+.2]);});});});
 /* props */
 (L.props||[]).forEach(pr=>{if(selKey({k:'prop',id:pr.id})===sk){const m=findPropMesh(pr.id);if(m){const bh=new THREE.BoxHelper(m,0xffd23c);bh.material.depthTest=false;bh.renderOrder=999;overlay.add(bh);overlay.userData.box=bh;}}});
 /* events with a place on the track */
 (L.events||[]).forEach(ev=>{const p=eventP(ev);if(p==null)return;const it={k:'event',id:ev.id};icon('◆',ev.off?'#555':'#3d6bd4',-HALF-2.6,1.6,p,it,2.4,'ground');label(ev.name||'Event',-HALF-9,.8,p,1.1,'#1d2f5cdd','#cfe0ff','ground',it);
  if(selKey(it)===sk)selPos.push([-HALF-2.6,p,1.6]);lines([[-HALF-2.6,p],[HALF,p]],0x5b8cff,.18,.35,true).userData.layer='ground';});
 {const A=P.chunks[P.chunks.length-1];icon('☠','#ff4fa8',0,1.6,A.s0+A.len/2,{k:'boss'},3.2,'ground');if(E.sel.k==='boss')selPos.push([0,A.s0+A.len/2,1.6]);}
 for(const [x,p,y] of selPos){const r=new THREE.Mesh(new THREE.RingGeometry(1.7,2.2,32),new THREE.MeshBasicMaterial({color:0xffd23c,transparent:true,opacity:.8,depthTest:false,side:THREE.DoubleSide}));r.rotation.x=-Math.PI/2;r.position.set(x,y-1.2,-p);r.renderOrder=996;overlay.add(r);overlay.userData.selRing=r;}
 if(E.sel.k==='sec'&&P.chunks[E.sel.i]){const c=P.chunks[E.sel.i],y=c.plane==='sky'?SKYI():.12;const f=lines([[-HALF,c.s0,y],[HALF,c.s0,y],[HALF,c.s0,y],[HALF,c.s0+c.len,y],[HALF,c.s0+c.len,y],[-HALF,c.s0+c.len,y],[-HALF,c.s0+c.len,y],[-HALF,c.s0,y]],0xffd23c,y,.95);f.userData.grid=1;}
 E.ghost=null;}
function findPropMesh(id){for(const G_ of [stageG,skyG])if(G_)for(const m of G_.children)if(m.userData&&m.userData.prop===id)return m;return null;}
function eventP(ev){const T=ev.trigger||{};if(T.type==='at')return +T.p||0;if(T.type==='section'){const S=secStarts(E.L);return (S[T.section|0]||0)+(+T.y||0);}if(T.type==='start')return 1;return null;}

/* ---------- pointer → world ---------- */
const RC=new THREE.Raycaster(),M2=new THREE.Vector2();
function ndc(ev){const r=view.getBoundingClientRect();M2.set((ev.clientX-r.left)/r.width*2-1,-(ev.clientY-r.top)/r.height*2+1);RC.setFromCamera(M2,ecam);RC.camera=ecam;}
function groundAt(ev,y=groundY()){ndc(ev);const o=RC.ray.origin,d=RC.ray.direction;if(Math.abs(d.y)<1e-5)return null;const t=(y-o.y)/d.y;if(t<0)return null;return{x:o.x+d.x*t,p:-(o.z+d.z*t)};}
function pickAt(ev){ndc(ev);const vis=pickables.filter(s=>s.visible&&s.parent&&overlay.visible);const hit=RC.intersectObjects(vis,false)[0];if(hit)return hit.object.userData.item;
 const groups=[];if(stageG&&stageG.visible)groups.push(...stageG.children.filter(m=>m.userData&&m.userData.prop));if(skyG&&skyG.visible)groups.push(...skyG.children.filter(m=>m.userData&&m.userData.prop));
 const ph=RC.intersectObjects(groups,true)[0];if(ph){let o=ph.object;while(o&&!(o.userData&&o.userData.prop))o=o.parent;if(o)return{k:'prop',id:o.userData.prop};}return null;}
function cellAt(pt){if(!pt||!plan)return null;const i=secAt(E.L,pt.p),c=plan.chunks[i];if(!c)return null;const y=clamp(Math.floor((pt.p-c.s0)/ROW),0,c.rows.length-1),l=clamp(Math.round(pt.x/LANE+MIDL),0,GW-1);
 return{i,y,l,x:laneX(l),p:c.s0+y*ROW+ROW/2,inField:Math.abs(pt.x)<=HALF+.5&&pt.p>=0&&pt.p<=levelLen(E.L)};}
const snapV=(v,ev)=>ev&&ev.ctrlKey?v:ev&&ev.shiftKey?Math.round(v*10)/10:Math.round(v*2)/2;

/* ---------- items: lookup, move, delete, duplicate ---------- */
function wavesOf(c){c.waves=(c.waves||[]).map((w,k)=>Array.isArray(w)?{at:+(4+k*Math.max(8,secLen(c)*.5)).toFixed(1),units:w}:w);return c.waves;}
function itemRef(it,L=E.L){try{switch(it.k){case'haz':return L.chunks[it.i].hazards[it.j];case'gear':return it.auto?null:(L.chunks[it.i].gear||[])[it.j];case'loot':return L.chunks[it.i].loot;
 case'prize':return L.chunks[it.i].fork.prizes[it.j];case'wave':return wavesOf(L.chunks[it.i])[it.w];case'unit':return wavesOf(L.chunks[it.i])[it.w].units[it.u];case'prop':return L.props.find(p=>p.id===it.id);
 case'event':return L.events.find(e=>e.id===it.id);case'sec':return L.chunks[it.i];case'level':case'boss':return L;}}catch(e){}return null;}
function itemPos(it){const S=secStarts(E.L),c=E.L.chunks[it.i],r=itemRef(it);if(it.k==='sec'){return{x:0,p:S[it.i]+secLen(c)/2};}
 if(it.k==='gear'&&it.auto){const g=(plan.chunks[it.i].gearOut||[])[it.j];return g?{x:g.l!=null?laneX(g.l):0,p:S[it.i]+(g.y+.5)*ROW}:null;}if(!r&&it.k!=='boss')return null;
 switch(it.k){case'haz':return r.cell?{x:laneX(r.cell[0]),p:S[it.i]+(r.cell[1]+.5)*ROW}:{x:-HALF+1.5,p:S[it.i]+(r.row+.5)*ROW};case'gear':return{x:r.k==='spikes'?laneX(r.l0+1):r.k==='sideflame'?r.sd*(HALF-1.5):laneX(r.l),p:S[it.i]+(r.y+.5)*ROW};
  case'loot':return{x:laneX(r.cell[0]),p:S[it.i]+(r.cell[1]+.5)*ROW};case'prize':return{x:laneX(r[0]),p:S[it.i]+(r[1]+.5)*ROW};case'wave':return{x:0,p:S[it.i]+(+r.at||0)};
  case'unit':return r.at?{x:+r.at.x||0,p:S[it.i]+(+r.at.y||0)}:{x:0,p:S[it.i]+(+itemRef({k:'wave',i:it.i,w:it.w}).at||0)};case'prop':return{x:+r.x||0,p:+r.p||0};case'event':{const p=eventP(r);return p==null?null:{x:-HALF-2.6,p};}
  case'boss':{const A=E.L.chunks.length-1;return{x:0,p:S[A]+secLen(E.L.chunks[A])/2};}case'level':return{x:0,p:E.focusP};}return null;}
function bakeGear(i){const c=E.L.chunks[i];if(!c.gear)c.gear=clone((plan&&plan.chunks[i]&&plan.chunks[i].gearOut)||[]);return c.gear;}
const isGround=k=>(ENEMIES[k]||[])[1]==='ground';
/* move an item to a world point; returns its (possibly new) selection */
function moveItem(it,pt,ev){const L=E.L,cell=cellAt(pt);if(!cell&&!['prop','event'].includes(it.k))return it;const S=secStarts(L);
 switch(it.k){
  case'haz':{const hz=L.chunks[it.i].hazards[it.j];if(cell.i!==it.i){L.chunks[it.i].hazards.splice(it.j,1);L.chunks[cell.i].hazards.push(hz);it={k:'haz',i:cell.i,j:L.chunks[cell.i].hazards.length-1};}
   if(hz.type==='gust')hz.row=cell.y;else hz.cell=[cell.l,cell.y];return it;}
  case'gear':{if(it.auto){bakeGear(it.i);it={k:'gear',i:it.i,j:it.j};}let G_=L.chunks[it.i].gear,g=G_[it.j];if(cell.i!==it.i){G_.splice(it.j,1);const G2=bakeGear(cell.i);G2.push(g);it={k:'gear',i:cell.i,j:G2.length-1};}
   if(g.k==='spikes')g.l0=clamp(cell.l-1,0,GW-3);else if(g.k==='sideflame')g.sd=pt.x<0?-1:1;else{g.l=cell.l;g.dx=0;g.dp=0;}g.y=cell.y;return it;}
  case'loot':{const lo=L.chunks[it.i].loot;if(cell.i!==it.i){L.chunks[it.i].loot=null;L.chunks[cell.i].loot=lo;it={k:'loot',i:cell.i};}lo.cell=[cell.l,cell.y];return it;}
  case'prize':{if(cell.i===it.i)L.chunks[it.i].fork.prizes[it.j]=[cell.l,cell.y];return it;}
  case'wave':{const W=wavesOf(L.chunks[it.i])[it.w];W.at=+clamp(pt.p-S[it.i],0,secLen(L.chunks[it.i])).toFixed(1);return it;}
  case'unit':{let W=wavesOf(L.chunks[it.i])[it.w],u=W.units[it.u];if(cell.i!==it.i){W.units.splice(it.u,1);const W2=wavesOf(L.chunks[cell.i]);if(!W2.length)W2.push({at:2,units:[]});W2[0].units.push(u);it={k:'unit',i:cell.i,w:0,u:W2[0].units.length-1};}
   const g=isGround(u.k);u.at={x:g&&!(ev&&ev.ctrlKey)?cell.x:snapV(clamp(pt.x,-HALF,HALF),ev),y:+(g&&!(ev&&ev.ctrlKey)?(cell.y+.5)*ROW:snapV(pt.p-S[cell.i],ev)).toFixed(2)};return it;}
  case'prop':{const pr=L.props.find(p=>p.id===it.id);pr.x=snapV(pt.x,ev);pr.p=snapV(pt.p,ev);return it;}
  case'event':{const e=L.events.find(x=>x.id===it.id),T=e.trigger||(e.trigger={type:'at'});if(T.type==='section'){T.section=cell?cell.i:T.section;T.y=+clamp(pt.p-S[T.section],0,secLen(L.chunks[T.section])).toFixed(1);}else if(T.type==='at'||T.type==='start'){if(T.type==='start')T.type='at';T.p=+Math.max(0,pt.p).toFixed(1);}return it;}}
 return it;}
function deleteItem(it){const L=E.L;switch(it.k){case'haz':L.chunks[it.i].hazards.splice(it.j,1);break;case'gear':bakeGear(it.i).splice(it.j,1);break;case'loot':L.chunks[it.i].loot=null;break;case'prize':L.chunks[it.i].fork.prizes.splice(it.j,1);break;
 case'wave':wavesOf(L.chunks[it.i]).splice(it.w,1);break;case'unit':wavesOf(L.chunks[it.i])[it.w].units.splice(it.u,1);break;case'prop':L.props=L.props.filter(p=>p.id!==it.id);break;case'event':L.events=L.events.filter(e=>e.id!==it.id);break;
 case'sec':if(L.chunks.length<=2){note('A level needs at least two sections');return false;}L.chunks.splice(it.i,1);break;default:return false;}return true;}
function duplicateItem(it){const L=E.L,r=itemRef(it);if(!r)return null;const c=clone(r);switch(it.k){case'prop':c.id=uid('p');c.p=(+c.p||0)+3;L.props.push(c);return{k:'prop',id:c.id};case'event':c.id=uid('e');c.name=(c.name||'Event')+' copy';if(c.trigger&&c.trigger.type==='at')c.trigger.p=(+c.trigger.p||0)+8;L.events.push(c);return{k:'event',id:c.id};
 case'unit':{const W=wavesOf(L.chunks[it.i])[it.w];if(c.at)c.at.x=clamp((+c.at.x||0)+LANE,-HALF,HALF);W.units.push(c);return{k:'unit',i:it.i,w:it.w,u:W.units.length-1};}case'wave':{const ws=wavesOf(L.chunks[it.i]);c.at=+((+c.at||0)+8).toFixed(1);ws.push(c);return{k:'wave',i:it.i,w:ws.length-1};}
 case'sec':L.chunks.splice(it.i+1,0,c);return{k:'sec',i:it.i+1};case'haz':L.chunks[it.i].hazards.push(c);return{k:'haz',i:it.i,j:L.chunks[it.i].hazards.length-1};}return null;}

/* ---------- placing from the asset panel ---------- */
function place(pt,ev){const P_=E.placing;if(!P_||!pt)return;const cell=cellAt(pt);const S=secStarts(E.L);let sel=null;
 edit(L=>{switch(P_.type){
  case'prop':{const id=uid('p');L.props.push({id,slot:P_.key,x:snapV(pt.x,ev),p:snapV(pt.p,ev),rot:0,solid:Math.abs(pt.x)<HALF,layer:groundY()>0?'sky':'ground'});sel={k:'prop',id};break;}
  case'enemy':{if(!cell)return;const ws=wavesOf(L.chunks[cell.i]);if(!ws.length)ws.push({at:2,units:[]});const W=ws.reduce((a,w)=>Math.abs((+w.at||0)-(pt.p-S[cell.i]))<Math.abs((+a.at||0)-(pt.p-S[cell.i]))?w:a,ws[0]);const g=isGround(P_.key);
   const u={k:P_.key,at:{x:g?cell.x:snapV(clamp(pt.x,-HALF,HALF),ev),y:+(g?(cell.y+.5)*ROW:snapV(pt.p-S[cell.i],ev)).toFixed(2)}};if(!g)u.dir=P_.key==='barge'?(pt.x<0?'left':'right'):'down';if(P_.key==='form'){u.shape='swoop';u.n=5;}W.units.push(u);sel={k:'unit',i:cell.i,w:ws.indexOf(W),u:W.units.length-1};break;}
  case'haz':{if(!cell)return;const c=L.chunks[cell.i],hz=P_.key==='gust'?{type:'gust',row:cell.y,dir:pt.x<0?1:-1}:{type:P_.key,cell:[cell.l,cell.y]};if(hz.type==='vent')hz.phase=+(Math.random()*3.2).toFixed(2);c.hazards.push(hz);sel={k:'haz',i:cell.i,j:c.hazards.length-1};break;}
  case'gear':{if(!cell)return;const G_=bakeGear(cell.i),k=P_.key,g=k==='spikes'?{k,l0:clamp(cell.l-1,0,GW-3),y:cell.y,off:0}:k==='sideflame'?{k,sd:pt.x<0?-1:1,y:cell.y,len:+(LANE*2.2).toFixed(2),off:0}:k==='barrel'?{k,l:cell.l,y:cell.y,dx:0,dp:0,rot:0}:{k,l:cell.l,y:cell.y,off:0};G_.push(g);sel={k:'gear',i:cell.i,j:G_.length-1};break;}
  case'loot':{if(!cell)return;L.chunks[cell.i].loot={type:P_.key,cell:[cell.l,cell.y]};sel={k:'loot',i:cell.i};break;}
  case'event':{const id=uid('e');L.events.push({id,name:'Event '+(L.events.length+1),trigger:{type:'at',p:+Math.max(0,pt.p).toFixed(1)},actions:[]});sel={k:'event',id};break;}}});
 if(sel)E.sel=sel;if(!(ev&&ev.shiftKey)){E.placing=null;ui.assets();}touched({now:true});}

/* ---------- pointer + keyboard ---------- */
function bindView(){let drag=null,cam0=null;
 view.addEventListener('contextmenu',e=>e.preventDefault());
 view.addEventListener('pointerdown',ev=>{view.setPointerCapture(ev.pointerId);const pan=ev.button===1||(ev.button===0&&(ev.altKey||E.space));
  if(ev.button===2||pan){cam0={x:ev.clientX,y:ev.clientY,c:{...E.cam},p:E.focusP,pan:pan&&ev.button!==2};return;}
  if(ev.button!==0)return;const pt=groundAt(ev);
  if(E.placing){place(pt,ev);return;}
  if(E.tool==='paint'){E.stroke=false;paintAt(pt);drag={paint:1};return;}
  const it=pickAt(ev);if(it){select(it);drag={it,x:ev.clientX,y:ev.clientY,moved:false};return;}
  const c=cellAt(pt);select(c&&c.inField?{k:'sec',i:c.i}:{k:'level'});});
 view.addEventListener('pointermove',ev=>{const pt=groundAt(ev);E.cursor=pt;
  if(E.placing&&E.ghost===null){}
  if(cam0){const dx=ev.clientX-cam0.x,dy=ev.clientY-cam0.y;if(cam0.pan){const s=E.cam.dist*Math.tan(ecam.fov*Math.PI/360)*2/view.clientHeight,yw=E.cam.yaw;
    E.cam.tx=clamp(cam0.c.tx-(dx*Math.cos(yw))*s,-HALF*3,HALF*3);E.focusP=clamp(cam0.p+(dy*Math.cos(yw)/Math.max(.35,Math.sin(E.cam.pitch)))*s,-10,levelLen(E.L)+20);}
   else{E.cam.yaw=cam0.c.yaw-dx*.006;E.cam.pitch=clamp(cam0.c.pitch+dy*.005,.15,1.55);}timelineDraw();return;}
  if(!drag)return;if(drag.paint){paintAt(pt);return;}
  if(!drag.moved&&Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<5)return;drag.moved=true;if(!pt)return;
  if(drag.it.k==='boss'||drag.it.k==='sec'||drag.it.k==='level')return;
  /* live preview: move the item's icon or mesh without rebuilding */
  const tmp=clone(E.L),keepL=E.L;E.L=tmp;const nit=moveItem(clone(drag.it),pt,ev),np=itemPos(nit);E.L=keepL;
  if(np){if(drag.it.k==='prop'){const m=findPropMesh(drag.it.id);if(m){m.position.x=np.x;m.position.z=-np.p;}if(overlay.userData.box)overlay.userData.box.update();}
   else for(const s of pickables)if(selKey(s.userData.item)===selKey(drag.it)){s.position.x=np.x;s.position.z=-np.p;}const r=overlay.userData.selRing;if(r){r.position.x=np.x;r.position.z=-np.p;}}});
 view.addEventListener('pointerup',ev=>{if(cam0){cam0=null;return;}if(!drag)return;const d=drag;drag=null;
  if(d.paint){if(E.stroke){E.stroke=false;touched({now:true});}return;}
  if(d.moved){const pt=groundAt(ev);if(pt&&!['boss','sec','level'].includes(d.it.k)){let ns=d.it;edit(()=>{ns=moveItem(d.it,pt,ev);});E.sel=ns;touched({now:true});}}});
 view.addEventListener('wheel',ev=>{ev.preventDefault();if(ev.shiftKey){E.focusP=clamp(E.focusP+ev.deltaY*.06,-10,levelLen(E.L)+20);}else E.cam.dist=clamp(E.cam.dist*Math.pow(1.0015,ev.deltaY),10,320);timelineDraw();},{passive:false});
 addEventListener('keydown',ev=>{if(!E.active)return;const tg=ev.target.tagName;if(/INPUT|TEXTAREA|SELECT/.test(tg)&&!(ev.ctrlKey&&ev.code==='KeyS'))return;const ctl=ev.ctrlKey||ev.metaKey;
  if(ev.code==='Space'){E.space=true;}
  if(ctl&&ev.code==='KeyZ'){ev.preventDefault();ev.shiftKey?redo():undo();return;}if(ctl&&ev.code==='KeyY'){ev.preventDefault();redo();return;}
  if(ctl&&ev.code==='KeyS'){ev.preventDefault();saveLevel();return;}if(ctl&&ev.code==='KeyD'){ev.preventDefault();dup();return;}if(ctl&&ev.code==='KeyP'){ev.preventDefault();play(ev.shiftKey?E.focusP:0);return;}
  if(ev.code==='Delete'||ev.code==='Backspace'){ev.preventDefault();del();return;}
  if(ev.code==='Escape'){if(E.placing){E.placing=null;ui.assets();}else select({k:'level'});return;}
  if(ev.code==='KeyF'){frameSel();return;}if(ev.code==='KeyT'){setTop(!E.top);return;}if(ev.code==='KeyG'){E.grid=!E.grid;ui.vbar();return;}
  if(ev.code==='Digit1'||ev.code==='KeyQ'){setTool('select');return;}if(ev.code==='Digit2'||ev.code==='KeyB'){setTool('paint');return;}
  const step=ev.shiftKey?40:8;if(ev.code==='ArrowUp'||ev.code==='KeyW'&&!ctl){E.focusP=Math.min(levelLen(E.L)+20,E.focusP+step);timelineDraw();ev.preventDefault();}
  if(ev.code==='ArrowDown'||ev.code==='KeyS'&&!ctl){E.focusP=Math.max(-10,E.focusP-step);timelineDraw();ev.preventDefault();}
  if(ev.code==='ArrowLeft'||ev.code==='KeyA'){E.cam.tx=clamp(E.cam.tx-4,-HALF*3,HALF*3);ev.preventDefault();}if(ev.code==='ArrowRight'||ev.code==='KeyD'&&!ctl){E.cam.tx=clamp(E.cam.tx+4,-HALF*3,HALF*3);ev.preventDefault();}
  if(ev.code==='Home'){E.focusP=20;timelineDraw();}if(ev.code==='End'){E.focusP=levelLen(E.L)-15;timelineDraw();}});
 addEventListener('keyup',ev=>{if(ev.code==='Space')E.space=false;});}
function paintAt(pt){const c=cellAt(pt);if(!c||!c.inField)return;const ch=E.L.chunks[c.i],row=ch.rows[c.y];if(row[c.l]===E.brush)return;
 if(!E.stroke){E.undo.push(snapshot());E.redo=[];E.stroke=true;}ch.rows[c.y]=row.slice(0,c.l)+E.brush+row.slice(c.l+1);
 if(E.brush!=='.'){ch.hazards=(ch.hazards||[]).filter(hz=>!(hz.cell&&hz.cell[0]===c.l&&hz.cell[1]===c.y));if(ch.gear)ch.gear=ch.gear.filter(g=>!((g.l===c.l||(g.k==='spikes'&&c.l>=g.l0&&c.l<g.l0+3))&&g.y===c.y));}
 E.dirty=true;scheduleRebuild(70);}
function select(it){E.sel=it;buildOverlay();ui.insp();ui.hier();ui.tbState();}
function frameSel(){const p=itemPos(E.sel);if(p){E.focusP=clamp(p.p,-10,levelLen(E.L)+20);E.cam.tx=clamp(p.x*.6,-HALF*2,HALF*2);if(E.sel.k!=='level')E.cam.dist=Math.min(E.cam.dist,55);timelineDraw();}}
function del(){const it=E.sel;if(!it||it.k==='level'||it.k==='boss')return;if(it.k==='gear'&&it.auto){edit(()=>{bakeGear(it.i).splice(it.j,1);});E.sel={k:'sec',i:it.i};touched();return;}
 let ok=true;edit(()=>{ok=deleteItem(it);});E.sel=it.k==='sec'?{k:'level'}:['unit'].includes(it.k)?{k:'wave',i:it.i,w:it.w}:{k:'sec',i:it.i??0};if(it.k==='prop'||it.k==='event')E.sel={k:'level'};touched();}
function dup(){const it=E.sel;let ns=null;edit(()=>{ns=duplicateItem(it);});if(ns)E.sel=ns;touched({now:true});}
function setTool(t){E.tool=t;if(t!=='select')E.placing=null;ui.tbState();ui.assets();note(t==='paint'?'Paint cover: click or drag over cells ('+CELL_C[E.brush]+')':'Select / move');}
function setTop(on){E.top=on;E.cam.pitch=on?1.53:.9;E.cam.yaw=0;ui.vbar();}

/* ---------- UI ---------- */
const F={row:(label,ctrl,title)=>h('div',{class:'row',title},h('label',{},label),ctrl),
 num:(v,set,o={})=>{const i=h('input',{type:'number',value:v??'',step:o.step??1,min:o.min,max:o.max,placeholder:o.ph});i.onchange=()=>set(i.value===''?null:+i.value);return i;},
 txt:(v,set,o={})=>{const i=h(o.area?'textarea':'input',{type:'text',placeholder:o.ph||'',rows:o.rows});i.value=v??'';i.onchange=()=>set(i.value);if(o.live)i.oninput=()=>o.live(i.value);return i;},
 sel:(v,opts,set)=>{const s=h('select',{},...(Array.isArray(opts)?opts.map(o=>[o,o]):Object.entries(opts)).map(([k,t])=>h('option',{value:k},t)));s.value=v??'';s.onchange=()=>set(s.value);return s;},
 chk:(v,set,t='')=>h('label',{style:'display:flex;gap:6px;align-items:center'},h('input',{type:'checkbox',checked:!!v,onchange:e=>set(e.target.checked)}),t),
 btn:(t,fn,cls='',title)=>h('button',{class:'btn mini '+cls,onclick:fn,title},t),
 lanes:(v,set)=>h('div',{class:'lanes'},...[...Array(GW).keys()].map(l=>h('div',{class:l===v?'on':'',onclick:()=>set(l),title:'Lane '+(l+1)},String(l+1))))};
const on=(fn,opt)=>v=>edit(L=>fn(L,v),opt);
const sec=(title,...kids)=>h('div',{class:'sec'},h('div',{class:'st'},...(Array.isArray(title)?title:[title])),...kids);
const ui={};
function buildUI(){root=h('div',{id:'ed'});
 const tb=h('div',{class:'tb'},h('span',{class:'brand'},'⚙ GOBLIN GUNSHIP · LEVEL EDITOR'),
  menu('File',[['New level…',newDialog],['Open…',openDialog,'Ctrl+O'],['Save',saveLevel,'Ctrl+S'],['Save as…',()=>saveLevel(true)],'-',['Import JSON…',importJSON],['Export JSON',exportJSON],'-',['Use in game (this device)',useInGame],['Stop using in game',stopUsing],'-',['Close editor',close]]),
  menu('Edit',[['Undo',undo,'Ctrl+Z'],['Redo',redo,'Ctrl+Y'],'-',['Duplicate',dup,'Ctrl+D'],['Delete',del,'Del'],'-',['Add section at end',()=>addSection(E.L.chunks.length-1)],['Add event here',()=>{E.placing={type:'event'};place({x:0,p:E.focusP});}],['Bake all procedural gear',bakeAll]]),
  h('div',{class:'grp'},tbBtn('select','↖ Select','Select and drag (Q)'),tbBtn('paint','▦ Paint cover','Paint cells (B)'),
   F.sel(E.brush,{'#':'Brush: cover','X':'Brush: heavy','.':'Brush: open'},v=>{E.brush=v;setTool('paint');})),
  h('div',{class:'grp'},h('button',{class:'btn',onclick:undo,title:'Undo (Ctrl+Z)',id:'edUndo'},'↶'),h('button',{class:'btn',onclick:redo,title:'Redo (Ctrl+Y)',id:'edRedo'},'↷')),
  h('span',{class:'sp'}),h('span',{id:'edName',style:'opacity:.7;margin-right:8px'}),
  h('div',{class:'grp'},h('button',{class:'btn play',onclick:()=>play(0),title:'Play from the start (Ctrl+P)'},'▶ Play'),h('button',{class:'btn play',onclick:()=>play(E.focusP),title:'Play from the camera position (Ctrl+Shift+P)'},'▶| Play here'),
   h('button',{class:'btn',onclick:close,title:'Back to the game'},'✕ Close')));
 const hier=h('div',{class:'pane hier'},h('h3',{},'Hierarchy',h('span',{class:'sp'}),F.btn('+ Section',()=>addSection(Math.max(1,secAt(E.L,E.focusP))))),h('div',{class:'tree',id:'edTree'}));
 view=h('div',{class:'view'},h('div',{class:'vbar',id:'edVbar'}),h('div',{class:'vinfo'}),h('div',{class:'vhelp',html:'RMB orbit · MMB / Alt+drag pan · wheel zoom · Shift+wheel or ↑↓ scroll track<br>F frame · T top view · Del delete · Ctrl+D duplicate'}),h('div',{class:'cuepv',id:'edCue'}),h('div',{class:'toast'}));
 const insp=h('div',{class:'pane insp'},h('h3',{},'Inspector'),h('div',{id:'edInsp'}));
 const dock=h('div',{class:'dock'},h('div',{class:'tabs',id:'edTabs'}),h('div',{class:'tabbody',id:'edDock'}));
 root.append(tb,hier,view,insp,dock);document.body.appendChild(root);
 const stopB=h('button',{id:'edStop',onclick:()=>stop()},'■ Stop — back to editor (Esc)');document.body.appendChild(stopB);
 addEventListener('keydown',ev=>{if(E.playing&&ev.code==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();stop();}},true);
 addEventListener('pointerdown',ev=>{if(!ev.target.closest('.menu'))$$e('.menu.open',root).forEach(m=>m.classList.remove('open'));});
 bindView();bindTimeline();ui.vbar();ui.tabs();}
function menu(name,items){const dd=h('div',{class:'dd'},...items.map(it=>it==='-'?h('hr'):h('div',{onclick:e=>{e.stopPropagation();dd.parentNode.classList.remove('open');it[1]();}},h('span',{},it[0]),it[2]?h('kbd',{},it[2]):null)));
 const m=h('div',{class:'menu'},h('button',{class:'btn ghost',onclick:e=>{e.stopPropagation();const o=m.classList.contains('open');$$e('.menu.open',root).forEach(x=>x.classList.remove('open'));if(!o)m.classList.add('open');}},name),dd);return m;}
function tbBtn(tool,t,title){return h('button',{class:'btn','data-tool':tool,onclick:()=>setTool(tool),title},t);}
ui.tbState=()=>{if(!root)return;$$e('[data-tool]',root).forEach(b=>b.classList.toggle('on',b.dataset.tool===E.tool));$e('#edUndo',root).disabled=!E.undo.length;$e('#edRedo',root).disabled=!E.redo.length;
 $e('#edName',root).textContent=(E.name||E.L.name||'Untitled')+(E.dirty?' •':'');};
ui.vbar=()=>{const b=$e('#edVbar',root);if(!b)return;b.innerHTML='';const tg=(t,onv,fn,title)=>h('button',{class:'btn mini'+(onv?' on':''),onclick:fn,title},t);
 b.append(tg('Top view',E.top,()=>setTop(!E.top),'T'),tg('Grid & routes',E.grid,()=>{E.grid=!E.grid;ui.vbar();},'G'),tg('Icons',E.icons,()=>{E.icons=!E.icons;ui.vbar();}),
  ...[['auto','Layer: auto'],['ground','Ground'],['sky','Sky'],['both','Both']].map(([k,t])=>tg(t,E.layer===k,()=>{E.layer=k;ui.vbar();})),
  tg('⟲ Rebuild',false,()=>rebuild(),'Rebuild the stage'),tg('◎ Frame',false,frameSel,'F'));};
ui.all=()=>{ui.hier();ui.insp();ui.tabs();ui.tbState();ui.vbar();};

/* hierarchy */
ui.hier=()=>{const T=$e('#edTree',root);if(!T||!E.L)return;T.innerHTML='';const sk=selKey(E.sel),L=E.L,bad=new Set(E.msgs.filter(m=>m.k==='e'&&m.sel&&m.sel.k==='sec').map(m=>m.sel.i));
 const row=(d,icon,text,it,tag,kids,key,cls='')=>{const open=key&&E.expanded.has(key);const el=h('div',{class:'ti '+cls+(it&&selKey(it)===sk?' sel':''),style:`--d:${d}`,
  onclick:()=>{if(it){select(it);frameSel();}},ondblclick:()=>{if(key){E.expanded.has(key)?E.expanded.delete(key):E.expanded.add(key);ui.hier();}}},
  h('span',{class:'tw',onclick:e=>{if(!key)return;e.stopPropagation();open?E.expanded.delete(key):E.expanded.add(key);ui.hier();}},key?(kids?(open?'▾':'▸'):''):''),h('span',{class:'ic'},icon),h('span',{},text),tag?h('span',{class:'tag'},tag):null);T.append(el);if(open&&kids)kids();};
 row(0,'🎬',L.name||'Level',{k:'level'},BIOME_NAMES()[L.biome]);
 row(1,'☠',(L.boss&&L.boss.name)||'Boss',{k:'boss'},L.boss&&L.boss.chassis);
 row(1,'▦','Sections',null,L.chunks.length,()=>L.chunks.forEach((c,i)=>{const [nm,col]=ROLES[c.role]||[c.role,'#888'],key='s'+i,ws=wavesOf(c);
   row(2,h('span',{class:'sw',style:`background:${col}`}),`#${i} ${nm}`,{k:'sec',i},`${c.rows.length} rows`,()=>{
    ws.forEach((w,wi)=>row(3,'⚔',`Wave ${wi+1}`,{k:'wave',i,w:wi},`${w.units.length} · @${w.at}`,()=>w.units.forEach((u,ui2)=>row(4,(ENEMIES[u.k]||['','','?'])[2],(ENEMIES[u.k]||[u.k])[0]+(u.elite?' ★':'')+(u.at?'':' (auto)'),{k:'unit',i,w:wi,u:ui2})),'w'+i+'.'+wi));
    (c.hazards||[]).forEach((hz,j)=>row(3,(HAZ[hz.type]||['','','?'])[2],(HAZ[hz.type]||[hz.type])[0],{k:'haz',i,j}));
    (c.gear||(plan&&plan.chunks[i]&&plan.chunks[i].gearOut)||[]).forEach((g,j)=>row(3,(GEAR[g.k]||['','','?'])[2],(GEAR[g.k]||[g.k])[0]+(c.gear?'':' (auto)'),{k:'gear',i,j,auto:!c.gear},null,null,null,c.gear?'':'faded'));
    if(c.loot)row(3,(LOOT[c.loot.type]||['','?'])[1],'Pickup: '+(LOOT[c.loot.type]||[c.loot.type])[0],{k:'loot',i});
    if(c.fork)c.fork.prizes.forEach((q,j)=>row(3,'★','Prize',{k:'prize',i,j}));},key,bad.has(i)?'bad':'');}),'secs');
 row(1,'◆','Events',null,(L.events||[]).length,()=>(L.events||[]).forEach(ev=>row(2,ev.off?'◇':'◆',ev.name||'Event',{k:'event',id:ev.id},TRIG[(ev.trigger||{}).type]||''))||null,'events');
 row(1,'🧱','Props',null,(L.props||[]).length,()=>(L.props||[]).forEach(pr=>row(2,'▣',pr.slot.replace(/^(env|sky)_/,'').replace(/_/g,' '),{k:'prop',id:pr.id},pr.solid?'solid':'')),'props');};

/* ---------- audio catalogue (from the game's ElevenLabs manifest) ---------- */
function voClips(){const M=VOX.man;if(!M)return[];if(voClips.c)return voClips.c;const seen=new Map();for(const v of Object.values(M.events))for(const o of v)for(const c of o)if(!seen.has(c.f))seen.set(c.f,c);for(const v of Object.values(M.direct))for(const c of v)if(!seen.has(c.f))seen.set(c.f,c);
 return voClips.c=[...seen.values()].sort((a,b)=>a.c.localeCompare(b.c)||a.f.localeCompare(b.f));}
const chars=()=>Object.fromEntries(Object.entries((VOX.man&&VOX.man.chars)||{vince:['Vince Brassmouth']}).map(([k,v])=>[k,v[0]]));
const tracks=()=>Object.keys((VOX.man&&VOX.man.music)||{}).reduce((o,k)=>(o[k]=k.replace(/^mus_/,'').replace(/_/g,' '),o),{});
const sfxs=()=>Object.keys((VOX.man&&VOX.man.sfx)||{}).reduce((o,k)=>(o[k]=k.replace(/_/g,' '),o),{});
const cueEvents=()=>[...new Set(((Cue.data&&Cue.data.cues)||[]).map(c=>c.event))].sort();
let musEl=null;function previewMusic(k){if(musEl){musEl.pause();if(musEl.dataset.k===k){musEl=null;return;}}musEl=new Audio('audio/music/'+k+'.mp3');musEl.dataset.k=k;musEl.volume=.6;musEl.play().catch(()=>{});}
function previewSay(a){const c=EV.clip(a.vo),ch=a.char||(c&&c.c)||'vince',C=(VOX.man&&VOX.man.chars[ch])||[ch],box=$e('#edCue',root),text=a.text||(c&&c.t)||'';
 box.innerHTML=`<b>${esc(a.speaker||C[0])}</b>${esc(text)}`;box.classList.add('on');clearTimeout(previewSay.t);const len=EV.sayLen(a);previewSay.t=setTimeout(()=>box.classList.remove('on'),len*1000+300);
 audio();if(c)VOX.say([c]);else if(a.audio)VOX.say([{f:'custom',c:ch,t:text,u:a.audio,d:a.dur||2}]);}

/* ---------- inspector ---------- */
ui.insp=()=>{const I=$e('#edInsp',root);if(!I||!E.L)return;I.innerHTML='';const it=E.sel||{k:'level'},L=E.L,r=itemRef(it);
 const add=(...k)=>I.append(...k);
 if(it.k==='level'){const S=stats();add(sec('Level',F.row('Name',F.txt(L.name,on((L,v)=>{L.name=v;},{noBuild:true}))),F.row('Biome',F.sel(L.biome,Object.fromEntries(BIOME_NAMES().map((n,i)=>[i,n])),on((L,v)=>{L.biome=+v;}))),
  F.row('Cosmetic seed',F.num(L.seed,on((L,v)=>{L.seed=v>>>0;})),'Seeds procedural dressing and gear rules'),
  h('div',{class:'hint'},`${L.chunks.length} sections · ${Math.round(levelLen(L))} m · ${S.units} enemies (${S.placed} placed) · ${S.props} props · ${S.events} events`),
  h('div',{style:'display:flex;gap:4px;flex-wrap:wrap'},F.btn('Regenerate from seed…',()=>{const s=prompt('Generate a whole new layout from seed:',L.seed);if(s==null)return;edit(L=>{const N=fromSeed(parseSeed(s),L.name);Object.assign(L,N,{props:L.props,events:L.events});});E.sel={k:'level'};touched({now:true});}),
   F.btn('+ Section',()=>addSection(L.chunks.length-1)),F.btn('Bake all gear',bakeAll))),
  sec('Validation',...(E.msgs.length?E.msgs.slice(0,8).map(m=>h('div',{class:m.k==='e'?'warnbox':m.k==='w'?'warnbox':'okbox',style:'cursor:pointer',onclick:()=>{if(m.sel){select(m.sel);frameSel();}}},m.t)):[h('div',{class:'okbox'},'No problems found.')])));return;}
 if(it.k==='boss'){const B=L.boss;add(sec('Boss',F.row('Chassis',F.sel(B.chassis,{blimp:'Airship (blimp)',walker:'Walking Furnace (walker)',treads:'The Crusher (treads)'},on((L,v)=>{L.boss.chassis=v;if(v==='blimp')L.boss.weapons=L.boss.weapons.filter(w=>w!=='smash');}))),
  F.row('Name',F.txt(B.name,on((L,v)=>{L.boss.name=v.toUpperCase();}))),F.row('Hit points',F.num(B.hp,on((L,v)=>{L.boss.hp=Math.max(20,v|0);}),{step:10})),
  F.row('Weapons',h('div',{},...['sweep','spiral','shotgun','mortar','laser','smash'].filter(w=>B.chassis!=='blimp'||w!=='smash').map(w=>F.chk(B.weapons.includes(w),on((L,v)=>{const W=new Set(L.boss.weapons);v?W.add(w):W.delete(w);L.boss.weapons=[...W];}),w)))),
  F.row('Rage attack',F.sel(B.rage,['sweep','spiral','shotgun','mortar','laser'].concat(B.chassis==='blimp'?[]:['smash']),on((L,v)=>{L.boss.rage=v;}))),
  h('div',{class:'hint'},'The boss fights in the last section (the arena). Boss lines and the host card follow the chassis.')));return;}
 if(!r&&!(it.k==='gear'&&it.auto)){add(h('div',{class:'sec hint'},'Nothing selected.'));return;}
 if(it.k==='sec'){const c=r,i=it.i,pc=plan&&plan.chunks[i];const route=routeOf(c.rows,c.inLane,c.outLane);
  add(sec([`Section #${i}`,h('span',{class:'sp'}),F.btn('▲',()=>moveSec(i,-1),'','Move up'),F.btn('▼',()=>moveSec(i,1),'','Move down'),F.btn('⧉',()=>{E.sel=it;dup();},'','Duplicate'),F.btn('✕',()=>{E.sel=it;del();},'warn','Delete')],
   F.row('Role',F.sel(c.role,Object.fromEntries(Object.entries(ROLES).map(([k,v])=>[k,v[0]])),on((L,v)=>{L.chunks[i].role=v;}))),
   F.row('Rows',h('div',{class:'two'},F.num(c.rows.length,on((L,v)=>{const C=L.chunks[i],n=clamp(v|0,2,10);while(C.rows.length<n)C.rows.push('.......');C.rows.length=n;C.hazards=C.hazards.filter(hz=>(hz.cell?hz.cell[1]:hz.row)<n);if(C.loot&&C.loot.cell[1]>=n)C.loot=null;if(C.gear)C.gear=C.gear.filter(g=>g.y<n);}),{min:2,max:10}),h('span',{class:'hint'},`${secLen(c)} m long`))),
   F.row('Show twist',F.sel(c.twist||'',TWISTS,on((L,v)=>{if(v)L.chunks[i].twist=v;else delete L.chunks[i].twist;}))),
   F.row('Music',F.sel(c.music||'',Object.assign({'':'Auto (level / boss / sky)'},tracks()),on((L,v)=>{if(v)L.chunks[i].music=v;else delete L.chunks[i].music;},{noBuild:true}))),
   F.row('Dressing',h('div',{class:'two'},F.chk(c.dress!==false,on((L,v)=>{if(v)delete L.chunks[i].dress;else L.chunks[i].dress=false;}),'Auto decor'),F.btn('🎲 Reseed',()=>edit(L=>{L.chunks[i].dressSeed=(Math.random()*1e6)|0;})))),
   F.row('Arena gear',c.gear?h('div',{class:'two'},h('span',{class:'hint'},`${c.gear.length} baked`),F.btn('Back to rules',()=>edit(L=>{delete L.chunks[i].gear;}))):h('div',{class:'two'},h('span',{class:'hint'},`${(pc&&pc.gearOut||[]).length} by the rules`),F.btn('Bake to edit',()=>edit(()=>{bakeGear(i);})))),
   F.row('Enter lane',h('span',{class:'hint'},i?`${c.inLane+1} (from section #${i-1})`:String(c.inLane+1))),
   F.row('Exit lane',F.lanes(c.outLane,v=>edit(L=>{L.chunks[i].outLane=v;}))),
   route?h('div',{class:'okbox'},`Route OK: ${route.length} cells from lane ${c.inLane+1} to ${c.outLane+1}.`):h('div',{class:'warnbox'},'No open route through this section — paint some cover away or change the exit lane.'),
   h('div',{class:'hint'},'Cells (click to cycle open → cover → heavy). Row 1 is at the bottom.'),cellGrid(i)),
   sec(['Waves',h('span',{class:'sp'}),F.btn('+ Wave',()=>{edit(L=>{const ws=wavesOf(L.chunks[i]);ws.push({at:+(ws.length?(+ws[ws.length-1].at+8):2).toFixed(1),units:[]});});})],
    ...wavesOf(c).map((w,wi)=>h('div',{class:'card'},h('div',{class:'ch'},`Wave ${wi+1}`,h('span',{class:'sp'}),h('span',{class:'hint'},`${w.units.length} units · trigger +${w.at} m`),F.btn('Edit',()=>select({k:'wave',i,w:wi}))))),
    wavesOf(c).length?null:h('div',{class:'hint'},'No enemies in this section. Add a wave, or drag an enemy from the Enemies tab onto it.')),
   sec(['Pickup',h('span',{class:'sp'}),c.loot?F.btn('Clear',()=>edit(L=>{L.chunks[i].loot=null;})):null],
    c.loot?F.row('Type',F.sel(c.loot.type,Object.fromEntries(Object.entries(LOOT).map(([k,v])=>[k,v[0]])),on((L,v)=>{L.chunks[i].loot.type=v;}))):h('div',{class:'hint'},'Drag a pickup from the Pickups tab onto a cell.')));return;}
 if(it.k==='haz'){const hz=r,i=it.i;add(sec([`${(HAZ[hz.type]||[hz.type])[0]} · section #${i}`,h('span',{class:'sp'}),F.btn('✕',del,'warn')],
  F.row('Type',F.sel(hz.type,Object.fromEntries(Object.entries(HAZ).map(([k,v])=>[k,v[0]])),on((L,v)=>{const H=L.chunks[i].hazards[it.j];H.type=v;if(v==='gust'){H.row=H.cell?H.cell[1]:0;H.dir=1;delete H.cell;}else if(!H.cell){H.cell=[MIDL,H.row||0];delete H.row;delete H.dir;}}))),
  hz.cell?F.row('Cell (lane, row)',h('div',{class:'two'},F.num(hz.cell[0]+1,on((L,v)=>{L.chunks[i].hazards[it.j].cell[0]=clamp((v|0)-1,0,GW-1);}),{min:1,max:7}),F.num(hz.cell[1]+1,on((L,v)=>{L.chunks[i].hazards[it.j].cell[1]=clamp((v|0)-1,0,L.chunks[i].rows.length-1);}),{min:1}))):
   h('div',{},F.row('Row',F.num(hz.row+1,on((L,v)=>{L.chunks[i].hazards[it.j].row=clamp((v|0)-1,0,L.chunks[i].rows.length-1);}),{min:1})),F.row('Blows',F.sel(String(hz.dir),{'1':'→ to the right','-1':'← to the left'},on((L,v)=>{L.chunks[i].hazards[it.j].dir=+v;})))),
  hz.type==='vent'?F.row('Timing offset (s)',F.num(hz.phase??0,on((L,v)=>{L.chunks[i].hazards[it.j].phase=+v||0;}),{step:.1})):null,
  h('div',{class:'hint'},hz.type==='flak'||hz.type==='gust'?'Sky hazard: use it in Sky sections.':'Ground hazard.')));return;}
 if(it.k==='gear'){const i=it.i;if(it.auto){const g=(plan.chunks[i].gearOut||[])[it.j];add(sec(`${(GEAR[g&&g.k]||['Gear'])[0]} (placed by the rules)`,h('div',{class:'hint'},'This section\'s arena gear is placed by the procedural rules each build. Bake it to move, retime or delete pieces.'),
  F.btn('Bake this section\'s gear',()=>{edit(()=>{bakeGear(i);});E.sel={k:'gear',i,j:it.j};touched();})));return;}
  const g=r;add(sec([`${(GEAR[g.k]||[g.k])[0]} · section #${i}`,h('span',{class:'sp'}),F.btn('✕',del,'warn')],
  g.k==='spikes'?F.row('Lanes',F.sel(g.l0,Object.fromEntries([...Array(GW-2).keys()].map(l=>[l,`${l+1}–${l+3}`])),on((L,v)=>{L.chunks[i].gear[it.j].l0=+v;}))):g.k==='sideflame'?F.row('Wall',F.sel(String(g.sd),{'-1':'Left wall','1':'Right wall'},on((L,v)=>{L.chunks[i].gear[it.j].sd=+v;}))):F.row('Lane',F.lanes(g.l,v=>edit(L=>{L.chunks[i].gear[it.j].l=v;}))),
  F.row('Row',F.num(g.y+1,on((L,v)=>{L.chunks[i].gear[it.j].y=clamp((v|0)-1,0,L.chunks[i].rows.length-1);}),{min:1})),
  g.k!=='barrel'?F.row('Cycle (s)',h('div',{class:'two'},F.num(g.per??({crusher:3.4,flame:3,spikes:3.8,sideflame:3.4}[g.k]),on((L,v)=>{L.chunks[i].gear[it.j].per=Math.max(1.5,+v||3);}),{step:.1}),F.num(g.off??0,on((L,v)=>{L.chunks[i].gear[it.j].off=+v||0;}),{step:.1,ph:'offset'}))):null,
  g.k==='sideflame'?F.row('Reach (m)',F.num(g.len??9.68,on((L,v)=>{L.chunks[i].gear[it.j].len=clamp(+v||9.7,4,HALF*1.6);}),{step:.5})):null,
  g.k==='barrel'?F.row('Nudge x / p',h('div',{class:'two'},F.num(g.dx||0,on((L,v)=>{L.chunks[i].gear[it.j].dx=+v||0;}),{step:.1}),F.num(g.dp||0,on((L,v)=>{L.chunks[i].gear[it.j].dp=+v||0;}),{step:.1}))):null));return;}
 if(it.k==='loot'||it.k==='prize'){add(sec([it.k==='loot'?'Pickup':'Fork prize',h('span',{class:'sp'}),F.btn('✕',del,'warn')],it.k==='loot'?F.row('Type',F.sel(r.type,Object.fromEntries(Object.entries(LOOT).map(([k,v])=>[k,v[0]])),on((L,v)=>{L.chunks[it.i].loot.type=v;}))):null,h('div',{class:'hint'},'Drag it in the scene to move it to another cell.')));return;}
 if(it.k==='wave'){const w=r,i=it.i;add(sec([`Wave ${it.w+1} · section #${i}`,h('span',{class:'sp'}),F.btn('⧉',dup),F.btn('✕',del,'warn')],
  F.row('Trigger at (m)',F.num(w.at,on((L,v)=>{wavesOf(L.chunks[i])[it.w].at=clamp(+v||0,0,secLen(L.chunks[i]));}),{step:.5}),'Starts when the gunship passes this distance into the section'),
  h('div',{class:'hint'},'Placed units appear exactly where you put them. Auto units use the game\'s own placement for their type.'),
  h('div',{style:'display:flex;gap:4px;align-items:center;margin:6px 0'},(()=>{const s=F.sel('turret',Object.fromEntries(Object.entries(ENEMIES).map(([k,v])=>[k,v[2]+' '+v[0]])),()=>{});return [s,F.btn('+ Add unit',()=>{const k=s.value;edit(L=>{const W=wavesOf(L.chunks[i])[it.w];W.units.push(k==='form'?{k,shape:'swoop',n:5}:{k});});})];})()),
  ...w.units.map((u,ui2)=>unitCard(i,it.w,ui2,u))));return;}
 if(it.k==='unit'){add(sec([`Unit · wave ${it.w+1} · section #${it.i}`,h('span',{class:'sp'}),F.btn('↑ Wave',()=>select({k:'wave',i:it.i,w:it.w}))],unitCard(it.i,it.w,it.u,r,true)));return;}
 if(it.k==='prop'){const pr=r,id=it.id,P_=(fn)=>on((L,v)=>{fn(L.props.find(p=>p.id===id),v);});const slots=propSlots();
  add(sec([`Prop`,h('span',{class:'sp'}),F.btn('⧉',dup),F.btn('✕',del,'warn')],h('div',{class:'asset',style:'width:96px;margin:0 auto 6px'},h('div',{class:'th',style:thumbs[pr.slot]?`background-image:url(${thumbs[pr.slot]})`:''},thumbs[pr.slot]?'':'▣')),
   F.row('Asset',F.sel(pr.slot,Object.fromEntries(slots.map(s=>[s,s.replace(/^(env|sky)_/,'').replace(/_/g,' ')])),P_((p,v)=>{p.slot=v;delete p.h;}))),
   F.row('Position x / p',h('div',{class:'two'},F.num(pr.x,P_((p,v)=>{p.x=+v||0;}),{step:.5}),F.num(pr.p,P_((p,v)=>{p.p=+v||0;}),{step:.5}))),
   F.row('Height above floor',F.num(pr.y||0,P_((p,v)=>{p.y=+v||0;}),{step:.25})),
   F.row('Rotation (°)',h('div',{class:'three'},F.num(Math.round((pr.rot||0)*180/Math.PI),P_((p,v)=>{p.rot=(+v||0)*Math.PI/180;}),{step:15}),F.btn('⟲ 90',()=>edit(L=>{const p=L.props.find(p=>p.id===id);p.rot=((p.rot||0)-Math.PI/2);})),F.btn('⟳ 90',()=>edit(L=>{const p=L.props.find(p=>p.id===id);p.rot=((p.rot||0)+Math.PI/2);})))),
   F.row('Size (height m)',F.num(+(pr.h||PROP_H(pr.slot)).toFixed(2),P_((p,v)=>{p.h=Math.max(.1,+v||1);}),{step:.25})),
   F.row('Collision',F.chk(pr.solid,P_((p,v)=>{p.solid=!!v;}),'Solid cover (blocks the gunship and bullets)')),
   F.row('Layer',F.sel(pr.layer||'ground',{ground:'Ground',sky:'Sky (above the clouds)'},P_((p,v)=>{p.layer=v;}))),
   Math.abs(pr.x)<HALF&&!pr.solid?h('div',{class:'hint'},'In the playfield but not solid: the gunship passes through it.'):null));return;}
 if(it.k==='event'){add(...eventPanel(r));return;}};
function stats(){const L=E.L;let units=0,placed=0;for(const c of L.chunks)for(const w of wavesOf(c))for(const u of w.units){units+=u.k==='form'?(u.n||5):1;if(u.at)placed++;}return{units,placed,props:(L.props||[]).length,events:(L.events||[]).length};}
function cellGrid(i){const c=E.L.chunks[i],route=routeOf(c.rows,c.inLane,c.outLane)||[],onR=new Set(route.map(([x,y])=>y*GW+x));const g=h('div',{class:'cellgrid'});
 for(let y=c.rows.length-1;y>=0;y--)for(let l=0;l<GW;l++){const ch=c.rows[y][l],hz=(c.hazards||[]).find(q=>q.cell&&q.cell[0]===l&&q.cell[1]===y),lo=c.loot&&c.loot.cell[0]===l&&c.loot.cell[1]===y;
  g.append(h('div',{class:(ch==='#'?'c':ch==='X'?'h':'')+(onR.has(y*GW+l)?' r':''),title:`lane ${l+1}, row ${y+1}: ${CELL_C[ch]}`,onclick:()=>edit(L=>{const C=L.chunks[i],nx={'.':'#','#':'X','X':'.'}[C.rows[y][l]];C.rows[y]=C.rows[y].slice(0,l)+nx+C.rows[y].slice(l+1);})},hz?(HAZ[hz.type]||['','','?'])[2]:lo?(LOOT[c.loot.type]||['','?'])[1]:''));}
 return g;}
function unitCard(i,wi,ui2,u,solo){const U=fn=>on((L,v)=>{fn(wavesOf(L.chunks[i])[wi].units[ui2],v);});const [nm,mode,gl]=ENEMIES[u.k]||[u.k,'ground','?'];const card=h('div',{class:'card'},
 h('div',{class:'ch'},gl+' ',F.sel(u.k,Object.fromEntries(Object.entries(ENEMIES).map(([k,v])=>[k,v[0]])),U((x,v)=>{x.k=v;if(v==='form'){x.shape=x.shape||'swoop';x.n=x.n||5;}})),h('span',{class:'sp'}),
  solo?null:F.btn('◎',()=>select({k:'unit',i,w:wi,u:ui2}),'','Select'),F.btn('✕',()=>edit(L=>{wavesOf(L.chunks[i])[wi].units.splice(ui2,1);}),'warn')),
 F.row('Elite',F.chk(u.elite,U((x,v)=>{x.elite=!!v;}),'Tougher, glows purple')),
 u.k==='form'?F.row('Formation',h('div',{class:'two'},F.sel(u.shape||'swoop',SHAPES,U((x,v)=>{x.shape=v;})),F.num(u.n||5,U((x,v)=>{x.n=clamp(v|0,2,10);}),{min:2,max:10}))):null,
 F.row('Placement',F.chk(!!u.at,U((x,v)=>{if(v)x.at={x:0,y:+((secLen(E.L.chunks[i]))/2).toFixed(1)};else{delete x.at;delete x.dir;delete x.path;}}),'Placed by hand')),
 u.at?F.row(mode==='ground'?'Cell x / y (m)':'Spawn x / y (m)',h('div',{class:'two'},F.num(u.at.x,U((x,v)=>{x.at.x=clamp(+v||0,-HALF,HALF);}),{step:mode==='ground'?LANE:.5}),F.num(u.at.y,U((x,v)=>{x.at.y=clamp(+v||0,0,secLen(E.L.chunks[i]));}),{step:.5}))):null,
 u.at&&mode==='ground'?F.row('Patrol',h('div',{class:'two'},F.sel(u.dir||'',{'':'Random start','left':'Start left','right':'Start right'},U((x,v)=>{if(v)x.dir=v;else delete x.dir;})),F.num(u.range??1,U((x,v)=>{x.range=clamp(+v||1,.5,3);}),{step:.5,ph:'lanes'}))):null,
 u.at&&mode!=='ground'?F.row('Enters from',F.sel(u.dir||'down',u.k==='barge'?{left:'Left side',right:'Right side'}:u.k==='form'?{down:'Top (auto side)',left:'Left',right:'Right'}:{down:'Top of the screen',up:'Below (behind you)'},U((x,v)=>{x.dir=v;}))):null,
 u.at?F.row('Delay (s)',F.num(u.delay||0,U((x,v)=>{x.delay=Math.max(0,+v||0);}),{step:.1})):null,
 u.k==='wasp'&&u.at?pathEditor(i,wi,ui2,u):null,
 !u.at?h('div',{class:'hint'},'Auto: the game picks this unit\'s spot when the wave starts.'):null);return card;}
/* wasp flight path: drawn on a screen-shaped canvas (x across, height = distance up the screen) */
function pathEditor(i,wi,ui2,u){const cv=h('canvas',{class:'pathcv',width:180,height:240,title:'Click to add a waypoint, right-click to remove the last'});const W=180,H=240,toS=([x,rel])=>[W/2+x/HALF*W/2,H-rel/(2*D)*H],fromS=(sx,sy)=>[+((sx-W/2)/(W/2)*HALF).toFixed(1),+((H-sy)/H*2*D).toFixed(1)];
 const draw=()=>{const x=cv.getContext('2d');x.clearRect(0,0,W,H);x.strokeStyle='#333';for(let k=1;k<7;k++){x.beginPath();x.moveTo(k*W/7,0);x.lineTo(k*W/7,H);x.stroke();}x.fillStyle='#8a8f99';x.font='10px system-ui';x.fillText('screen top',4,11);x.fillText('gunship',W/2-18,H-6);
  const pts=[[+u.at.x||0,u.dir==='up'?0:2*D]].concat(u.path||[]);x.strokeStyle='#ffd23c';x.lineWidth=2;x.beginPath();pts.forEach((q,k)=>{const[sx,sy]=toS(q);k?x.lineTo(sx,sy):x.moveTo(sx,sy);});x.stroke();
  pts.forEach((q,k)=>{const[sx,sy]=toS(q);x.fillStyle=k?'#ffd23c':'#ff5a4f';x.beginPath();x.arc(sx,sy,k?4:5,0,7);x.fill();if(k){x.fillStyle='#fff';x.fillText(k,sx+6,sy-4);}});};
 cv.addEventListener('click',e=>{const b=cv.getBoundingClientRect(),q=fromS((e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height);edit(L=>{const x=wavesOf(L.chunks[i])[wi].units[ui2];(x.path=x.path||[]).push(q);},{noBuild:true});});
 cv.addEventListener('contextmenu',e=>{e.preventDefault();edit(L=>{const x=wavesOf(L.chunks[i])[wi].units[ui2];if(x.path)x.path.pop();},{noBuild:true});});setTimeout(draw,0);
 return h('div',{},h('div',{class:'hint'},'Flight path on screen (wasp flies these points in order, then hovers at the last). Right-click removes the last point.'),cv,(u.path&&u.path.length)?F.btn('Clear path',()=>edit(L=>{delete wavesOf(L.chunks[i])[wi].units[ui2].path;},{noBuild:true})):null);}

/* ---------- events, dialogue ---------- */
function eventPanel(ev){const id=ev.id,EVs=fn=>on((L,v)=>{fn(L.events.find(e=>e.id===id),v);},{noBuild:true}),T=ev.trigger||{type:'at',p:0},TT=fn=>on((L,v)=>{const e=L.events.find(e=>e.id===id);e.trigger=e.trigger||{type:'at'};fn(e.trigger,v);},{noBuild:true});
 const tfields={at:()=>F.row('Distance (m)',F.num(T.p??0,TT((t,v)=>{t.p=Math.max(0,+v||0);}),{step:1})),section:()=>h('div',{},F.row('Section',F.sel(T.section??0,Object.fromEntries(E.L.chunks.map((c,i)=>[i,`#${i} ${(ROLES[c.role]||[c.role])[0]}`])),TT((t,v)=>{t.section=+v;}))),F.row('Metres in',F.num(T.y??0,TT((t,v)=>{t.y=Math.max(0,+v||0);}),{step:1}))),
  start:()=>F.row('Delay (s)',F.num(T.delay??0,TT((t,v)=>{t.delay=Math.max(0,+v||0);}),{step:.5})),time:()=>F.row('Seconds',F.num(T.sec??10,TT((t,v)=>{t.sec=Math.max(0,+v||0);}),{step:1})),
  bossHalf:()=>F.row('Health %',F.num(Math.round((T.pct??.5)*100),TT((t,v)=>{t.pct=clamp((+v||50)/100,.05,.95);}),{step:5})),kills:()=>F.row('Kills',F.num(T.n??10,TT((t,v)=>{t.n=Math.max(1,v|0);}),{step:1})),bossIntro:()=>null,bossDead:()=>null};
 const acts=ev.actions||[];
 return[sec([`Event`,h('span',{class:'sp'}),F.btn('▶ Preview',()=>previewEvent(ev)),F.btn('⧉',dup),F.btn('✕',del,'warn')],
  F.row('Name',F.txt(ev.name,EVs((e,v)=>{e.name=v;}))),F.row('Enabled',F.chk(!ev.off,EVs((e,v)=>{if(v)delete e.off;else e.off=true;}),'Runs once when triggered')),
  F.row('Trigger',F.sel(T.type,TRIG,TT((t,v)=>{t.type=v;if(v==='at'&&t.p==null)t.p=+E.focusP.toFixed(1);if(v==='section'&&t.section==null){t.section=secAt(E.L,E.focusP);t.y=0;}}))),tfields[T.type]?tfields[T.type]():null),
  sec([`Actions (${acts.length})`,h('span',{class:'sp'}),(()=>{const s=F.sel('say',ACT,()=>{});return h('span',{style:'display:flex;gap:4px'},s,F.btn('+ Add',()=>{edit(L=>{const e=L.events.find(e=>e.id===id);(e.actions=e.actions||[]).push(newAction(s.value));},{noBuild:true});}));})()],
   ...acts.map((a,k)=>actionCard(id,k,a,acts.length)),acts.length?null:h('div',{class:'hint'},'Add actions: dialogue lines with matching text boxes, music changes, sound, screen text, camera shake, extra spawns…'))];}
function newAction(t){return t==='say'?{type:'say',char:'vince',vo:'',text:'',hold:true}:t==='toast'?{type:'toast',text:'HERE THEY COME!'}:t==='music'?{type:'music',track:'mus_boss'}:t==='sting'?{type:'sting',track:'mus_level_clear'}:t==='sfx'?{type:'sfx',name:'crowd_cheer',vol:.6}:
 t==='shake'?{type:'shake',amt:.6}:t==='cue'?{type:'cue',event:'wave.ambush'}:t==='ratings'?{type:'ratings',delta:10}:t==='spawn'?{type:'spawn',enemy:{k:'wasp',at:{x:0},dir:'down'}}:t==='wait'?{type:'wait',sec:1}:{type:t};}
function actionCard(id,k,a,n){const A=fn=>on((L,v)=>{fn(L.events.find(e=>e.id===id).actions[k],v);},{noBuild:true});const body=[];
 const tools=h('span',{style:'display:flex;gap:2px'},F.btn('▲',()=>edit(L=>{const x=L.events.find(e=>e.id===id).actions;if(k>0)[x[k-1],x[k]]=[x[k],x[k-1]];},{noBuild:true})),F.btn('▼',()=>edit(L=>{const x=L.events.find(e=>e.id===id).actions;if(k<x.length-1)[x[k+1],x[k]]=[x[k],x[k+1]];},{noBuild:true})),F.btn('✕',()=>edit(L=>{L.events.find(e=>e.id===id).actions.splice(k,1);},{noBuild:true}),'warn'));
 if(a.type==='say'){const lines=voClips().filter(c=>c.c===(a.char||'vince')),c=EV.clip(a.vo),mism=c&&a.text&&a.text.trim()!==c.t.trim();
  body.push(F.row('Speaker',F.sel(a.char||'vince',chars(),A((x,v)=>{x.char=v;x.vo='';}))),
   F.row('Recorded line',F.sel(a.vo||'',Object.assign({'':'— none: text only / my own audio —'},Object.fromEntries(lines.map(l=>[l.f,`${l.t.slice(0,60)}${l.t.length>60?'…':''} (${l.d.toFixed(1)}s)`]))),A((x,v)=>{x.vo=v;const cc=EV.clip(v);if(cc){x.text=cc.t;delete x.audio;delete x.dur;}}))),
   F.row('Text box',F.txt(a.text,A((x,v)=>{x.text=v;}),{area:1,rows:2,ph:c?c.t:'What the character says'})),
   mism?h('div',{class:'warnbox'},'The text box differs from the recorded line. Players will read one thing and hear another.'):null,
   !a.vo?F.row('My own audio',h('div',{class:'two'},h('input',{type:'file',accept:'audio/*',onchange:e=>loadAudioFile(e.target.files[0],id,k)}),a.audio?F.btn('Remove',()=>edit(L=>{const x=L.events.find(e=>e.id===id).actions[k];delete x.audio;delete x.dur;},{noBuild:true})):h('span',{class:'hint'},'mp3/ogg/wav'))):null,
   a.audio?h('div',{class:'hint'},`Custom audio: ${(a.dur||0).toFixed(1)} s, saved inside the level file.`):null,
   F.row('Speaker name',F.txt(a.speaker||'',A((x,v)=>{if(v)x.speaker=v;else delete x.speaker;}),{ph:(chars()[a.char||'vince'])})),
   F.row('Timing',F.chk(a.hold!==false,A((x,v)=>{x.hold=!!v;}),`Wait for the line (${EV.sayLen(a).toFixed(1)} s) before the next action`)),
   h('div',{style:'display:flex;gap:4px'},F.btn('▶ Preview line',()=>previewSay(a))));}
 else if(a.type==='toast')body.push(F.row('Text',F.txt(a.text,A((x,v)=>{x.text=v;}))),F.row('Style',F.chk(a.big,A((x,v)=>{x.big=!!v;}),'Big')));
 else if(a.type==='music')body.push(F.row('Track',h('div',{class:'two'},F.sel(a.track||'auto',Object.assign({auto:'Auto (back to normal)'},tracks()),A((x,v)=>{x.track=v;})),F.btn('▶',()=>previewMusic(a.track)))));
 else if(a.type==='sting')body.push(F.row('Sting',h('div',{class:'two'},F.sel(a.track,tracks(),A((x,v)=>{x.track=v;})),F.btn('▶',()=>previewMusic(a.track)))));
 else if(a.type==='sfx')body.push(F.row('Sound',h('div',{class:'two'},F.sel(a.name,sfxs(),A((x,v)=>{x.name=v;})),F.btn('▶',()=>{audio();VOX.fx(a.name,+a.vol||.6);}))),F.row('Volume',F.num(a.vol??.6,A((x,v)=>{x.vol=clamp(+v||.6,.05,1.5);}),{step:.05})));
 else if(a.type==='shake')body.push(F.row('Strength',F.num(a.amt??.6,A((x,v)=>{x.amt=clamp(+v||.5,.05,2);}),{step:.1})));
 else if(a.type==='cue')body.push(F.row('Cue',F.sel(a.event,cueEvents(),A((x,v)=>{x.event=v;}))),h('div',{class:'hint'},'Fires one of the game\'s commentary cues (with its voice line).'));
 else if(a.type==='ratings')body.push(F.row('Change',F.num(a.delta??10,A((x,v)=>{x.delta=+v||0;}),{step:5})));
 else if(a.type==='wait')body.push(F.row('Seconds',F.num(a.sec??1,A((x,v)=>{x.sec=Math.max(0,+v||0);}),{step:.25})));
 else if(a.type==='spawn'){const en=a.enemy||{};body.push(F.row('Enemy',F.sel(en.k||'wasp',Object.fromEntries(Object.entries(ENEMIES).map(([k,v])=>[k,v[0]])),A((x,v)=>{x.enemy=Object.assign(x.enemy||{},{k:v});}))),
  F.row('x / from',h('div',{class:'two'},F.num((en.at&&en.at.x)||0,A((x,v)=>{x.enemy.at={x:clamp(+v||0,-HALF,HALF)};}),{step:LANE}),F.sel(en.dir||'down',{down:'Top',up:'Below',left:'Left',right:'Right'},A((x,v)=>{x.enemy.dir=v;})))),F.row('Elite',F.chk(en.elite,A((x,v)=>{x.enemy.elite=!!v;}))));}
 return h('div',{class:'card'},h('div',{class:'ch'},`${k+1}. ${ACT[a.type]||a.type}`,h('span',{class:'sp'}),tools),...body);}
function loadAudioFile(f,id,k){if(!f)return;if(f.size>1.5e6){note('Audio files must be under 1.5 MB (they are saved inside the level).','w');return;}const rd=new FileReader();rd.onload=()=>{const url=rd.result,au=new Audio(url);
 au.onloadedmetadata=()=>{edit(L=>{const x=L.events.find(e=>e.id===id).actions[k];x.audio=url;x.dur=+au.duration.toFixed(2);},{noBuild:true});note('Audio added');};au.onerror=()=>note('That audio file could not be read','w');};rd.readAsDataURL(f);}
function previewEvent(ev){let d=0;for(const a of ev.actions||[]){const t=d;setTimeout(()=>{if(a.type==='say')previewSay(a);else if(a.type==='toast')note('Screen text: '+a.text);else if(a.type==='sfx'){audio();VOX.fx(a.name,+a.vol||.6);}else if(a.type==='music'||a.type==='sting')previewMusic(a.track);},t*1000);
 if(a.type==='wait')d+=+a.sec||0;else if(a.type==='say'&&a.hold!==false)d+=EV.sayLen(a);}}

/* ---------- sections ---------- */
function addSection(at){edit(L=>{const i=clamp(at,1,L.chunks.length-1),prev=L.chunks[i-1];L.chunks.splice(i,0,blankSection('crossing',4,prev.outLane));E.sel={k:'sec',i};});touched({now:true});setTimeout(frameSel,150);}
function moveSec(i,d){const j=i+d;if(j<0||j>=E.L.chunks.length)return;edit(L=>{[L.chunks[i],L.chunks[j]]=[L.chunks[j],L.chunks[i]];});E.sel={k:'sec',i:j};touched({now:true});}
function bakeAll(){edit(L=>{L.chunks.forEach((c,i)=>{if(!c.gear&&plan.chunks[i]&&(plan.chunks[i].gearOut||[]).length)bakeGear(i);});});note('All procedural gear baked: every piece is now editable');}
const propSlots=()=>Object.keys(TPL).filter(k=>/^(env|sky)_/.test(k)).sort();

/* ---------- dock: assets, enemies, hazards, pickups, audio, timeline, console ---------- */
const TABS=[['models','Models'],['enemies','Enemies'],['hazards','Hazards & gear'],['pickups','Pickups & markers'],['audio','Audio'],['timeline','Timeline'],['console','Console']];
ui.tabs=()=>{const T=$e('#edTabs',root);if(!T)return;T.innerHTML='';for(const[k,t]of TABS)T.append(h('div',{class:E.dock===k?'on':'',onclick:()=>{E.dock=k;ui.tabs();}},t+(k==='console'&&E.msgs.filter(m=>m.k!=='i').length?` (${E.msgs.filter(m=>m.k!=='i').length})`:'')));
 T.append(h('span',{class:'sp'}),E.placing?h('div',{style:'color:#ffb347'},`Placing ${E.placing.label||E.placing.key} — click in the scene (Shift keeps placing, Esc stops)`):h('span'));ui.dock();};
ui.dock=()=>{const B=$e('#edDock',root);if(!B)return;B.innerHTML='';({models:dockModels,enemies:dockEnemies,hazards:dockHazards,pickups:dockPickups,audio:dockAudio,timeline:dockTimeline,console:dockConsole}[E.dock]||dockModels)(B);};
ui.assets=()=>{if(['models','enemies','hazards','pickups'].includes(E.dock))ui.tabs();else ui.tabs();};
ui.con=()=>{if(E.dock==='console')ui.dock();ui.tabs();};
function tile(label,thumb,glyph,P_,title){const onp=E.placing&&E.placing.type===P_.type&&E.placing.key===P_.key;return h('div',{class:'asset'+(onp?' on':''),title:title||label,onclick:()=>{E.placing=onp?null:Object.assign({label},P_);E.tool='select';ui.tbState();ui.tabs();if(E.placing)note('Click in the scene to place '+label);}},
 h('div',{class:'th',style:thumb?`background-image:url(${thumb})`:''},thumb?'':glyph||'▣'),h('div',{class:'nm'},label));}
function dockModels(B){const g=h('div',{class:'assets'});for(const k of propSlots())g.append(tile(k.replace(/^(env|sky)_/,'').replace(/_/g,' '),thumbs[k],'▣',{type:'prop',key:k},k));
 B.append(h('div',{class:'hint',style:'padding:6px 8px 0'},'Tripo 3D props. Click one, then click in the scene. Props inside the playfield are solid cover by default; sky props go above the clouds.'),g);}
function dockEnemies(B){const g=h('div',{class:'assets'});for(const[k,[nm,,gl]]of Object.entries(ENEMIES))g.append(tile(nm,thumbs['enemy:'+(k==='form'?'dart':k)],gl,{type:'enemy',key:k}));
 B.append(h('div',{class:'hint',style:'padding:6px 8px 0'},'Placed enemies join the nearest wave in that section. Ground units snap to cells (Ctrl = free); flyers get an entry edge and, for wasps, a flight path.'),g);}
function dockHazards(B){const g=h('div',{class:'assets'});for(const[k,[nm,,gl]]of Object.entries(HAZ))g.append(tile(nm,null,gl,{type:'haz',key:k}));for(const[k,[nm,,gl]]of Object.entries(GEAR))g.append(tile(nm,thumbs[{crusher:'env_crusher_press',flame:'env_flame_jet',barrel:'env_barrel_hazard',sideflame:'env_flame_jet'}[k]],gl,{type:'gear',key:k}));
 B.append(h('div',{class:'hint',style:'padding:6px 8px 0'},'Vents, mines, flak and gusts are part of the section plan. Arena gear (crushers, flame jets, spike walls, wall flamethrowers, barrels) bakes the section so it stops using the rules.'),g);}
function dockPickups(B){const g=h('div',{class:'assets'});for(const[k,[nm,gl]]of Object.entries(LOOT))g.append(tile(nm,thumbs[k]||null,gl,{type:'loot',key:k}));g.append(tile('Event marker',null,'◆',{type:'event',key:'event'},'An event triggered at this distance'));
 B.append(h('div',{class:'hint',style:'padding:6px 8px 0'},'One pickup per section. Event markers start dialogue, music, sound and more when the gunship reaches them.'),g);}
function dockAudio(B){const cs=chars(),f=E.audioChar||'vince',q=(E.audioQ||'').toLowerCase();const top=h('div',{class:'subtabs'},F.sel(f,Object.assign({all:'All characters'},cs),v=>{E.audioChar=v;ui.dock();}),
 (()=>{const i=F.txt(E.audioQ||'',v=>{E.audioQ=v;ui.dock();},{ph:'Search lines…'});i.style.width='200px';return i;})(),h('span',{class:'hint',style:'align-self:center'},'▶ preview · ＋ add to the selected event (or a new event here)'));
 const L_=h('div',{class:'audiolist'});const addSay=c=>{let id=E.sel.k==='event'?E.sel.id:null;edit(L=>{if(!id){id=uid('e');L.events.push({id,name:(cs[c.c]||c.c)+' line',trigger:{type:'at',p:+E.focusP.toFixed(1)},actions:[]});}L.events.find(e=>e.id===id).actions.push({type:'say',char:c.c,vo:c.f,text:c.t,hold:true});},{noBuild:true});E.sel={k:'event',id};touched({noBuild:true});buildOverlay();};
 for(const c of voClips()){if(f!=='all'&&c.c!==f)continue;if(q&&!c.t.toLowerCase().includes(q))continue;L_.append(h('div',{class:'al'},F.btn('▶',()=>{audio();VOX.say([c]);}),h('span',{class:'who'},cs[c.c]||c.c),h('span',{class:'t',title:c.t},c.t),h('span',{class:'d'},c.d.toFixed(1)+'s'),F.btn('＋',()=>addSay(c))));}
 const M=h('div',{class:'audiolist'},h('div',{class:'st',style:'font-weight:700;margin:6px 0'},'Music'),...Object.entries(tracks()).map(([k,t])=>h('div',{class:'al'},F.btn('▶',()=>previewMusic(k)),h('span',{class:'who'},'music'),h('span',{class:'t'},t),h('span',{class:'d'},((VOX.man.music[k]||0)|0)+'s'),h('span'))),
  h('div',{class:'st',style:'font-weight:700;margin:6px 0'},'Sound effects'),...Object.entries(sfxs()).map(([k,t])=>h('div',{class:'al'},F.btn('▶',()=>{audio();VOX.fx(k,.7);}),h('span',{class:'who'},'sfx'),h('span',{class:'t'},t),h('span',{class:'d'},(VOX.man.sfx[k]||0).toFixed(1)+'s'),h('span'))));
 B.append(top,h('div',{style:'display:grid;grid-template-columns:2fr 1fr;gap:8px'},L_,M));}
function dockConsole(B){const C=h('div',{class:'con'});if(!E.msgs.length)C.append(h('div',{class:'msg i'},'✓ No problems found.'));for(const m of E.msgs)C.append(h('div',{class:'msg '+m.k,onclick:()=>{if(m.sel){select(m.sel);frameSel();}}},{e:'✖',w:'⚠',i:'ℹ'}[m.k],h('span',{},m.t)));B.append(C);}

/* ---------- timeline ---------- */
let tlCv=null;function dockTimeline(B){const w=h('div',{class:'tl'},h('div',{class:'tlbar'},'Level timeline — click to move the camera · drag ◆ event markers · double-click to add an event'),tlCv=h('canvas'));B.append(w);timelineDraw();}
function bindTimeline(){}
function tlMap(){const W=tlCv.clientWidth,Lm=levelLen(E.L)+10;return{W,Lm,x:p=>8+(p/Lm)*(W-16),p:x=>clamp((x-8)/(W-16)*Lm,0,Lm)};}
function timelineDraw(){if(!tlCv||!tlCv.isConnected)return;const dpr=devicePixelRatio||1,W=tlCv.clientWidth,H=tlCv.clientHeight;if(!W||!H)return;tlCv.width=W*dpr;tlCv.height=H*dpr;const x=tlCv.getContext('2d');x.scale(dpr,dpr);x.clearRect(0,0,W,H);
 const m=tlMap(),S=secStarts(E.L),L=E.L,rowY=[24,60,94,124],lab=(t,yy)=>{x.fillStyle='#8b8d93';x.font='10px system-ui';x.fillText(t,10,yy-6);};
 lab('SECTIONS',rowY[0]);L.chunks.forEach((c,i)=>{const a=m.x(S[i]),b=m.x(S[i]+secLen(c)),[nm,col]=ROLES[c.role]||[c.role,'#888'];x.fillStyle=col;x.globalAlpha=E.sel.k==='sec'&&E.sel.i===i?1:.7;x.fillRect(a,rowY[0],b-a-1,16);x.globalAlpha=1;
  x.fillStyle='#000';x.font='bold 10px system-ui';if(b-a>40)x.fillText(`#${i} ${nm}`,a+3,rowY[0]+12);if(c.music){x.fillStyle='#ffd23c';x.fillRect(a,rowY[0]+16,b-a-1,3);}if(c.twist){x.fillStyle='#ff4fa8';x.fillRect(a,rowY[0]-3,b-a-1,3);}});
 lab('WAVES',rowY[1]);L.chunks.forEach((c,i)=>wavesOf(c).forEach((w,wi)=>{const xx=m.x(S[i]+(+w.at||0));x.fillStyle=E.sel.k==='wave'&&E.sel.i===i&&E.sel.w===wi?'#ffd23c':'#ff9a3c';x.beginPath();x.moveTo(xx,rowY[1]);x.lineTo(xx+6,rowY[1]+14);x.lineTo(xx-6,rowY[1]+14);x.fill();
  x.fillStyle='#ccc';x.font='9px system-ui';x.fillText(w.units.length,xx+7,rowY[1]+12);}));
 lab('EVENTS',rowY[2]);(L.events||[]).forEach(ev=>{const p=eventP(ev);const xx=p==null?null:m.x(p);const sel=E.sel.k==='event'&&E.sel.id===ev.id;if(xx==null){return;}x.fillStyle=ev.off?'#555':sel?'#ffd23c':'#5b8cff';x.beginPath();x.moveTo(xx,rowY[2]);x.lineTo(xx+7,rowY[2]+8);x.lineTo(xx,rowY[2]+16);x.lineTo(xx-7,rowY[2]+8);x.fill();
  const says=(ev.actions||[]).filter(a=>a.type==='say').length;x.fillStyle='#ccc';x.font='9px system-ui';x.fillText((ev.name||'').slice(0,18)+(says?` 💬${says}`:''),xx+9,rowY[2]+11);});
 {const other=(L.events||[]).filter(ev=>eventP(ev)==null);if(other.length){x.fillStyle='#9fd1ff';x.font='10px system-ui';x.fillText('Not on the track: '+other.map(e=>`${e.name} (${TRIG[e.trigger.type]})`).join(' · '),10,rowY[3]+10);}}
 const px=m.x(E.focusP);x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.moveTo(px,4);x.lineTo(px,H-4);x.stroke();x.fillStyle='#fff';x.font='10px system-ui';x.fillText(E.focusP.toFixed(0)+' m',px+4,H-6);
 if(!tlCv._bound){tlCv._bound=1;let dragEv=null;tlCv.addEventListener('pointerdown',e=>{const r=tlCv.getBoundingClientRect(),xx=e.clientX-r.left,yy=e.clientY-r.top,mm=tlMap();
   if(yy>=rowY[2]-4&&yy<=rowY[2]+20){for(const ev of E.L.events||[]){const p=eventP(ev);if(p!=null&&Math.abs(mm.x(p)-xx)<8){dragEv=ev.id;select({k:'event',id:ev.id});tlCv.setPointerCapture(e.pointerId);return;}}}
   E.focusP=mm.p(xx);timelineDraw();tlCv.setPointerCapture(e.pointerId);tlCv._scrub=1;});
  tlCv.addEventListener('pointermove',e=>{const r=tlCv.getBoundingClientRect(),xx=e.clientX-r.left,mm=tlMap();if(dragEv){const ev=E.L.events.find(q=>q.id===dragEv);if(ev){ev.trigger=ev.trigger||{};if(ev.trigger.type!=='section'){ev.trigger.type='at';ev.trigger.p=+mm.p(xx).toFixed(1);}timelineDraw();}return;}if(tlCv._scrub){E.focusP=mm.p(xx);timelineDraw();}});
  tlCv.addEventListener('pointerup',()=>{if(dragEv){const id=dragEv,ev=E.L.events.find(q=>q.id===id),p=ev&&ev.trigger.p;dragEv=null;E.L.events.find(q=>q.id===id).trigger.p=p;edit(()=>{},{noBuild:true});buildOverlay();}tlCv._scrub=0;});
  tlCv.addEventListener('dblclick',e=>{const r=tlCv.getBoundingClientRect(),mm=tlMap();E.placing={type:'event'};place({x:0,p:mm.p(e.clientX-r.left)});});}}

/* ---------- validation ---------- */
function validate(){const L=E.L,out=[],add=(k,t,sel)=>out.push({k,t,sel});const S=secStarts(L);
 if(!L.chunks.length){add('e','The level has no sections.');E.msgs=out;return;}
 if(L.chunks[L.chunks.length-1].role!=='arena')add('e','The last section must be the Boss arena.',{k:'sec',i:L.chunks.length-1});
 L.chunks.forEach((c,i)=>{const sel={k:'sec',i};if(i&&c.inLane!==L.chunks[i-1].outLane)add('e',`Section #${i}: entry lane doesn't match the previous exit.`,sel);
  if(!routeOf(c.rows,c.inLane,c.outLane))add('e',`Section #${i} (${(ROLES[c.role]||[c.role])[0]}): no open route from lane ${c.inLane+1} to lane ${c.outLane+1}.`,sel);
  if(c.role==='arena'&&i!==L.chunks.length-1)add('w',`Section #${i} is a Boss arena but not the last section; only the last one hosts the boss.`,sel);
  if(c.role==='sky'&&!(i&&['climb','sky'].includes(L.chunks[i-1].role)))add('w',`Section #${i}: a Sky section should follow a Climb (or another Sky).`,sel);
  if(['climb','sky'].includes(c.role)&&!(L.chunks[i+1]&&['sky','dive'].includes(L.chunks[i+1].role)))add('w',`Section #${i}: after ${c.role==='climb'?'a Climb':'Sky'} comes Sky or a Dive back down.`,sel);
  const occ=new Map(),claim=(l,y,what,s2)=>{if(l<0||l>=GW||y<0||y>=c.rows.length){add('e',`Section #${i}: ${what} is outside the grid.`,s2);return;}const k=y*GW+l;if(c.rows[y][l]!=='.')add('w',`Section #${i}: ${what} sits on cover (lane ${l+1}, row ${y+1}).`,s2);else if(occ.has(k))add('w',`Section #${i}: ${what} overlaps ${occ.get(k)} (lane ${l+1}, row ${y+1}).`,s2);occ.set(k,what);};
  (c.hazards||[]).forEach((hz,j)=>{if(hz.cell)claim(hz.cell[0],hz.cell[1],(HAZ[hz.type]||[hz.type])[0].toLowerCase(),{k:'haz',i,j});if((hz.type==='flak'||hz.type==='gust')&&c.role!=='sky')add('w',`Section #${i}: ${hz.type} only matters in Sky sections.`,{k:'haz',i,j});});
  if(c.loot)claim(c.loot.cell[0],c.loot.cell[1],'the pickup',{k:'loot',i});
  (c.gear||[]).forEach((g,j)=>{const s2={k:'gear',i,j};if(g.k==='spikes')[0,1,2].forEach(d=>claim(g.l0+d,g.y,'a spike wall',s2));else if(g.k!=='sideflame')claim(g.l,g.y,(GEAR[g.k]||[g.k])[0].toLowerCase(),s2);});
  wavesOf(c).forEach((w,wi)=>{if(!w.units.length)add('i',`Section #${i}, wave ${wi+1} is empty.`,{k:'wave',i,w:wi});w.units.forEach((u,ui2)=>{if(u.at&&Math.abs(+u.at.x)>HALF)add('w',`Section #${i}: a placed ${u.k} is outside the playfield.`,{k:'unit',i,w:wi,u:ui2});if(c.plane==='sky'&&isGround(u.k))add('w',`Section #${i}: ground unit (${u.k}) in a sky section.`,{k:'unit',i,w:wi,u:ui2});});});});
 (L.events||[]).forEach(ev=>{const sel={k:'event',id:ev.id};if(!(ev.actions||[]).length)add('w',`Event "${ev.name}" has no actions.`,sel);(ev.actions||[]).forEach(a=>{if(a.type==='say'&&!a.text&&!a.vo)add('w',`Event "${ev.name}": a dialogue line has no text.`,sel);});});
 (L.props||[]).forEach(pr=>{if(!TPL[pr.slot])add('w',`Prop "${pr.slot}" isn't loaded in this build.`,{k:'prop',id:pr.id});});
 E.msgs=out;ui.tabs&&ui.tabs();}

/* ---------- files ---------- */
function slots(){try{return JSON.parse(localStorage.getItem('gg_ed_levels')||'{}');}catch(e){return{};}}
function saveLevel(as){let n=E.name;if(as||!n){n=prompt('Save level as:',E.L.name||'My level');if(!n)return;E.name=n;E.L.name=E.L.name||n;}const S=slots();S[n]={L:E.L,t:Date.now()};try{localStorage.setItem('gg_ed_levels',JSON.stringify(S));E.dirty=false;ui.tbState();note('Saved "'+n+'"');}catch(e){note('Save failed: storage is full. Export the level as JSON instead.','e');}}
function modal(title,body,acts){const m=h('div',{class:'modal',onclick:e=>{if(e.target===m)m.remove();}},h('div',{class:'box'},h('h2',{},title),body,h('div',{class:'acts'},...(acts||[]).map(([t,fn,cls])=>h('button',{class:'btn '+(cls||''),onclick:()=>{if(fn()!==false)m.remove();}},t)),h('button',{class:'btn',onclick:()=>m.remove()},'Cancel'))));root.append(m);return m;}
function openDialog(){const S=slots(),list=h('div',{});const load=(L,n)=>{E.undo.push(snapshot());E.L=clone(L);E.name=n;E.sel={k:'level'};fixSockets(E.L);E.dirty=false;frame0();touched({now:true});};
 for(const[n,v]of Object.entries(S).sort((a,b)=>b[1].t-a[1].t))list.append(h('div',{class:'slot',onclick:()=>{load(v.L,n);$e('.modal',root).remove();}},'📄',h('span',{class:'sp'},n),h('small',{},new Date(v.t).toLocaleString()),F.btn('✕',e=>{e.stopPropagation();const s2=slots();delete s2[n];localStorage.setItem('gg_ed_levels',JSON.stringify(s2));$e('.modal',root).remove();openDialog();},'warn')));
 if(!Object.keys(S).length)list.append(h('div',{class:'hint'},'No saved levels yet. Save with Ctrl+S.'));
 if(CUSTOM||E.prevCustom)list.append(h('div',{class:'slot',onclick:()=>{load(E.prevCustom||CUSTOM,null);$e('.modal',root).remove();}},'🎮',h('span',{class:'sp'},'The level the game is using now')));
 modal('Open level',list,[['Import JSON…',()=>{importJSON();}]]);}
function newDialog(){const seed=h('input',{type:'text',value:String(runSeed)});const nm=h('input',{type:'text',value:'New level'});
 modal('New level',h('div',{},F.row('Name',nm),F.row('Seed',seed),h('div',{class:'hint'},'"From seed" runs the procedural rules once and gives you the result to edit. "Blank" starts with a launch, four empty sections and the boss arena.')),
  [['Blank',()=>{E.undo.push(snapshot());E.L=newBlankLevel(nm.value);E.name=null;E.sel={k:'level'};frame0();touched({now:true});}],['From seed',()=>{E.undo.push(snapshot());E.L=fromSeed(parseSeed(seed.value),nm.value);E.name=null;E.sel={k:'level'};frame0();touched({now:true});},'play']]);}
function exportJSON(){const blob=new Blob([JSON.stringify(E.L,null,1)],{type:'application/json'}),a=h('a',{href:URL.createObjectURL(blob),download:(E.L.name||'level').replace(/[^\w-]+/g,'_')+'.gg-level.json'});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
 note('Exported. To ship it in the game for everyone, save it in the repo as levels/main.json.');}
function importJSON(){const i=h('input',{type:'file',accept:'.json,application/json'});i.onchange=()=>{const f=i.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{try{const L=JSON.parse(rd.result);if(L.format!=='gg-level'||!Array.isArray(L.chunks))throw Error('not a gg-level file');
  E.undo.push(snapshot());E.L=L;E.name=null;fixSockets(L);E.sel={k:'level'};frame0();touched({now:true});note('Imported "'+(L.name||f.name)+'"');}catch(e){note('Import failed: '+e.message,'e');}};rd.readAsText(f);};i.click();}
function useInGame(){validate();if(E.msgs.some(m=>m.k==='e')&&!confirm('This level has errors (see Console). Use it in the game anyway?'))return;try{localStorage.setItem('gg_level_play',JSON.stringify(E.L));E.prevCustom=clone(E.L);note('This device now plays "'+(E.L.name||'this level')+'" instead of a random level.');}catch(e){note('Could not save: storage is full','e');}}
function stopUsing(){try{localStorage.removeItem('gg_level_play');}catch(e){}E.prevCustom=null;note('The game is back to random levels on this device.');}

/* ---------- play mode ---------- */
function play(fromP=0){if(E.playing)return;validate();if(E.msgs.some(m=>m.k==='e'))note('Playing with errors — see the Console','w');
 if(overlay)overlay.visible=false;if(E.ghost)E.ghost.visible=false;const L=clone(E.L);E.playing=true;E.active=false;root.classList.remove('on');document.body.classList.remove('editing');restoreCanvas();setCustomLevel(L);$e('#edStop').classList.add('on');
 state='title';resize();const io=introOK;introOK=false;startRun(runSeed||1);introOK=io;try{go();}catch(e){console.error(e);}
 if(fromP>1){const p=clamp(fromP,8,arenaP-2);camP=p;pl.p=p-D+7;for(const e of encs)if(e.trig<pl.p+2)e.done=true;for(const ev of plan.events||[]){const ep=ev.trigger&&ev.trigger.type==='at'?+ev.trigger.p:ev.trigger&&ev.trigger.type==='section'?plan.chunks[ev.trigger.section|0].s0+(+ev.trigger.y||0):null;if(ep!=null&&ep<pl.p)EV.fired.add(ev.id);}
  pl.altP=-1e9;}
 if(musEl){musEl.pause();musEl=null;}}
function stop(){if(!E.playing)return;E.playing=false;$e('#edStop').classList.remove('on');try{VOX.stopVO();}catch(e){}try{clearTimeout(BTS.auto);}catch(e){}$$e('.ov.on').forEach(o=>o.classList.remove('on'));Cue.hide&&Cue.hide(true);
 E.active=true;state='editor';const gl=$e('#gl');view.prepend(gl);root.classList.add('on');document.body.classList.add('editing');lastSize='';rebuild();}
Object.assign(E,{play,stop});

/* ---------- thumbnails (rendered from the loaded models) ---------- */
function thumb(k){if(thumbs[k])return thumbs[k];let obj=null;try{obj=k.startsWith('enemy:')?model(k.slice(6)):['power','shield','bomb','repair'].includes(k)?(TPL[k]?envProp(k,2,0):null):envProp(k,3,0);}catch(e){}if(!obj)return null;
 const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xffffff,0x4a3a5a,1.15));const dl=new THREE.DirectionalLight(0xffffff,.95);dl.position.set(3,6,5);sc.add(dl);sc.add(obj);
 const b=new THREE.Box3().setFromObject(obj),sz=b.getSize(new THREE.Vector3()),ct=b.getCenter(new THREE.Vector3()),R_=Math.max(sz.x,sz.y,sz.z)*.6||1,c=new THREE.PerspectiveCamera(30,1,.05,500);
 c.position.set(ct.x+R_*1.9,ct.y+R_*1.45,ct.z+R_*2.5);c.lookAt(ct);const N=112,rt=new THREE.WebGLRenderTarget(N,N);const cc=renderer.getClearColor(new THREE.Color()),ca=renderer.getClearAlpha();
 renderer.setRenderTarget(rt);renderer.setClearColor(0x2a2c30,1);renderer.clear();renderer.render(sc,c);const px=new Uint8Array(N*N*4);renderer.readRenderTargetPixels(rt,0,0,N,N,px);renderer.setRenderTarget(null);renderer.setClearColor(cc,ca);rt.dispose();
 const cv=document.createElement('canvas');cv.width=cv.height=N;const x=cv.getContext('2d'),im=x.createImageData(N,N);for(let y=0;y<N;y++)im.data.set(px.subarray((N-1-y)*N*4,(N-y)*N*4),y*N*4);x.putImageData(im,0,0);return thumbs[k]=cv.toDataURL();}
function thumbPass(){const list=propSlots().concat(Object.keys(ENEMIES).filter(k=>k!=='form').map(k=>'enemy:'+k),['enemy:dart']);let i=0;const step=()=>{if(!E.active)return;for(let n=0;n<3&&i<list.length;n++,i++)thumb(list[i]);if(i<list.length)requestAnimationFrame(step);else ui.dock();};step();}
})();
