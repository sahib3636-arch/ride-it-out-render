// Lituya Bay megatsunami — Howard Ulrich, 9 July 1958. 887f 29.57s VO. Living check CLEAR (d. 2014).
// Shots (all >= 60f): S1 hook wave+ESB 0-120 | S2 bay night 121-199 | S3 quake 200-287
// S4 rockfall 288-363 | S5 deck roar 364-424 | S6 preserver 425-487 | S7 steer 488-584
// S8 treetops 585-660 | S9 survived 661-730 | S10 sunmore 731-808 | S11 empty water 809-886.
// Diegetic texts: "1,720 FT" (S1 board), "Orville and Mickey Wagner" (S11 memorial board). Max 1/frame.
// Stations DECK=2 (60-grid): hook(0,0) bay(60,0) quake(120,0) rockfall(180,0)
// deck(0,60) preserver(60,60) steer(120,60) treetops(180,60) survived(0,120) sunmore(60,120) empty(120,120)
// Ulrich is the fisherman (cap, work shirt); his son is s 0.62 and UNNAMED — no "Sonny" anywhere.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=887,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:120,light:'day',drift:.7},{id:'bay',a:121,b:199,light:'night',drift:.5},
{id:'quake',a:200,b:287,light:'night',drift:.5},{id:'rockfall',a:288,b:363,light:'night',drift:.5},
{id:'deck',a:364,b:424,light:'night',drift:.5},{id:'preserver',a:425,b:487,light:'night',drift:.5},
{id:'steer',a:488,b:584,light:'night',drift:.6},{id:'treetops',a:585,b:660,light:'night',drift:.5},
{id:'survived',a:661,b:730,light:'dawn',drift:.5},{id:'sunmore',a:731,b:808,light:'night',drift:.5},
{id:'empty',a:809,b:886,light:'dawn',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[10];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=880,JAM_F=880;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a5a6a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#3a80c0',skyHor:'#cfe8f2',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.18,shadowExt:55},
night:{az:210,el:38,sky:'#16283e',ground:'#1a2a3a',hemi:1.7,sun:'#c8d8f0',sunI:1.3,fog:'#1c2c40',fogNear:40,fogFar:280,skyTop:'#060a14',skyHor:'#2a3a55',sat:1.05,waterDeep:'#16283a',waterShal:'#2a4a62',glint:'#cfe0f0',vig:.25,shadowExt:55},
dawn:{az:200,el:30,sky:'#d8b8a0',ground:'#5a5a4a',hemi:1.8,sun:'#ffd0a0',sunI:1.8,fog:'#e0c8b0',fogNear:45,fogFar:300,skyTop:'#7a90b8',skyHor:'#f4d0a8',sat:1.1,waterDeep:'#3a5a72',waterShal:'#6a9ab0',glint:'#ffe0b0',vig:.2,shadowExt:55}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const ST={hook:[0,0],bay:[60,0],quake:[120,0],rockfall:[180,0],deck:[0,60],preserver:[60,60],steer:[120,60],treetops:[180,60],survived:[0,120],sunmore:[60,120],empty:[120,120]};
const CAMS={};
// per-shot cameras: [start key, end key]; bay runs along -z (head) to +z (entrance)
CAMS.hook=[{f:0,pos:[0.5,5.2,17],look:[0.5,7,-4],fov:54},{f:120,pos:[-0.4,5,16.4],look:[0.7,6.8,-4],fov:53}];
CAMS.bay=[{f:121,pos:[60.5,4.4,12],look:[60,3.8,-1],fov:54},{f:199,pos:[59.6,4.2,11.5],look:[60.2,3.7,-1],fov:53}];
CAMS.quake=[{f:200,pos:[120.5,5.2,15.5],look:[120,5.5,-10],fov:55},{f:287,pos:[119.6,5.0,14.8],look:[120.2,5.2,-10],fov:54}];
CAMS.rockfall=[{f:288,pos:[180.5,5.2,12.5],look:[180,5.5,-6],fov:55},{f:363,pos:[179.6,5.0,11.8],look:[180.2,5.2,-6],fov:54}];
CAMS.deck=[{f:364,pos:[1.6,5.4,69.5],look:[-0.6,4.7,60],fov:50},{f:424,pos:[1.2,5.2,69.0],look:[-0.5,4.6,60],fov:49}];
CAMS.preserver=[{f:425,pos:[61.4,5.2,68.8],look:[59.8,4.5,60.2],fov:50},{f:487,pos:[61.0,5.0,68.4],look:[59.9,4.4,60.2],fov:49}];
CAMS.steer=[{f:488,pos:[121.2,5.4,68.8],look:[119.6,5.2,56],fov:52},{f:584,pos:[120.8,5.2,68.4],look:[119.7,5.0,56],fov:51}];
CAMS.treetops=[{f:585,pos:[177.5,9.4,72],look:[180,9.4,58.5],fov:54},{f:660,pos:[177.1,9.2,71.3],look:[180.2,9.1,58.5],fov:53}];
CAMS.survived=[{f:661,pos:[0.6,4.9,131.5],look:[-0.3,3.9,118],fov:52},{f:730,pos:[0.2,4.7,131.0],look:[-0.2,3.8,118],fov:51}];
CAMS.sunmore=[{f:731,pos:[60.5,5.6,133.5],look:[60,4.6,118],fov:54},{f:808,pos:[59.6,5.4,132.8],look:[60.2,4.4,118],fov:53}];
CAMS.empty=[{f:809,pos:[120.5,4.8,136],look:[121,3.8,116],fov:52},{f:886,pos:[120.1,4.6,135.5],look:[121.2,3.7,116],fov:51}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;
// quake shake: rolling camera tremor through S3
if(S.id==='quake')c.roll=1.4*Math.sin(f*0.9)+0.7*Math.sin(f*1.7);
if(S.id==='rockfall')c.roll=0.5*Math.sin(f*1.1);
c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
waveK:S.id==='steer'?0.6+0.4*smooth((f-488)/96):S.id==='treetops'?1:S.id==='rockfall'?smooth((f-288)/75):S.id==='sunmore'?0.8:S.id==='hook'?0.5:0,
rockK:S.id==='quake'?smooth((f-200)/87):S.id==='rockfall'?1:0,
splashK:S.id==='rockfall'?smooth((f-300)/63):0,
sprayK:S.id==='rockfall'?1:S.id==='treetops'?0.6:S.id==='steer'?0.4:0,
windK:Math.sin(f*.07)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
switch(S.id){
case 'deck':
 put('ulrich',601,{L:'hang',R:'point',expr:'shock',headTilt:-4},[-0.8,2.9,60.8],{s:1.0});
 break;
case 'preserver':
 put('ulrich',602,{L:'hang',R:'belly',preserver:true,expr:'stubborn'},[59.1,2.9,60.6],{s:1.0});
 put('son',603,{L:'hang',R:'hang',expr:'shock'},[60.9,2.9,60.9],{s:0.62});
 break;
case 'steer':
 put('ulrich',604,{L:'belly',R:'belly',expr:'stubborn',headTilt:-3},[119.7,2.9,60.9],{s:1.0});
 break;
case 'treetops':{
 // boat rides the crest: figures hold on, slight bob with the wave
 const bob=Math.sin(f*0.12)*0.08;
 put('ulrich',605,{L:'hang',R:'hang',expr:'shock',bob:q(bob,3)},[179.3,10.2+bob,60.6],{s:1.0});
 put('son',606,{L:'hang',R:'hang',expr:'shock',bob:q(bob,3)},[180.8,10.2+bob,60.9],{s:0.62});
 break;}
case 'survived':
 put('ulrich',607,{L:'hang',R:'belly',expr:'calm'},[-0.8,2.9,120.6],{s:1.0});
 put('son',608,{L:'hang',R:'wave',wv:f*.4,expr:'calm'},[0.9,2.9,120.9],{s:0.62});
 break;
case 'sunmore':
 put('wagnerM',609,{L:'hang',R:'hang',expr:'shock'},[59.5,2.9,120.6],{s:0.95});
 put('wagnerF',610,{L:'hang',R:'hang',expr:'shock'},[60.7,2.9,120.9],{s:0.9,flip:true});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
