// Ed Pulaski — Great Fire of 1910. 914f 30.45s VO. Living check CLEAR d. 2 Feb 1931.
// Shots (all >= 60f): S1 hook revolver 0-105 | S2 firestorm 106-185 | S3 lead to tunnel 186-262
// S4 face down + blankets 263-383 | S5 run/revolver 384-483 | S6 five died 484-560
// S7 wake 561-638 | S8 invent tool 639-707 | S9 tool carried 708-773 | S10 patent 774-833
// S11 essay prize 834-913. Diegetic texts: "5" (S6 tally board), "$500" (S11 cheque). Max 1/frame.
// Stations DECK=2 (60-grid): hook(0,0) firestorm(60,0) lead(120,0) blankets(180,0)
// run(0,60) five(60,60) wake(120,60) tool(180,60) carry(0,120) patent(60,120) prize(120,120)
// Pulaski is TALL (s 1.3) vs crew 1.0-1.1; rangerHat + badge + moustache throughout.
// Lying men use T.lieFront (Galveston pattern); a card cannot be pitched.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=914,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:105,light:'fire',drift:.7},{id:'firestorm',a:106,b:185,light:'fire',drift:.5},
{id:'lead',a:186,b:262,light:'fire',drift:.6},{id:'blankets',a:263,b:383,light:'tunnel',drift:.5},
{id:'run',a:384,b:483,light:'tunnel',drift:.6},{id:'five',a:484,b:560,light:'tunnel',drift:.5},
{id:'wake',a:561,b:638,light:'tunnel',drift:.5},{id:'tool',a:639,b:707,light:'day',drift:.5},
{id:'carry',a:708,b:773,light:'day',drift:.6},{id:'patent',a:774,b:833,light:'golden',drift:.5},
{id:'prize',a:834,b:913,light:'golden',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[10];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=880,JAM_F=880;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a5a6a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
fire:{az:200,el:40,sky:'#c87848',ground:'#4a2a1a',hemi:1.8,sun:'#ff8030',sunI:2.2,fog:'#d89058',fogNear:45,fogFar:300,skyTop:'#5a2010',skyHor:'#f0a860',sat:1.15,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#ffd0a0',vig:.22,shadowExt:55},
tunnel:{az:180,el:30,sky:'#3a2a20',ground:'#2a1e16',hemi:2.8,sun:'#ffd890',sunI:2.0,fog:'#4a3828',fogNear:8,fogFar:60,skyTop:'#2a1e16',skyHor:'#6a4a30',sat:1.05,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.25,shadowExt:40},
golden:{az:238,el:26,sky:'#a8a0b8',ground:'#5a5a44',hemi:1.7,sun:'#ffc890',sunI:1.8,fog:'#e0c8a8',fogNear:45,fogFar:300,skyTop:'#5a7ab0',skyHor:'#f4d8a8',sat:1.1,waterDeep:'#2a5a78',waterShal:'#6aa8b8',glint:'#ffe0b0',vig:.22,shadowExt:55}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const ST={hook:[0,0],firestorm:[60,0],lead:[120,0],blankets:[180,0],run:[0,60],five:[60,60],wake:[120,60],tool:[180,60],carry:[0,120],patent:[60,120],prize:[120,120]};
const CAMS={};
// per-shot cameras: [start key, end key]; interiors look through the tunnel mouth / from inside the room
CAMS.hook=[{f:0,pos:[0.4,5.5,12.2],look:[0,4.7,0.5],fov:50},{f:105,pos:[-0.3,5.3,11.6],look:[0.1,4.6,0.5],fov:49}];
CAMS.firestorm=[{f:106,pos:[60,5.2,11.5],look:[60,4.2,-4],fov:55},{f:185,pos:[59.2,5.0,11],look:[60.2,4.0,-4],fov:54}];
CAMS.lead=[{f:186,pos:[119.5,6.2,14],look:[119.8,4.3,-1],fov:52},{f:262,pos:[120.3,5.9,13.2],look:[119.8,4.3,-2],fov:51}];
CAMS.blankets=[{f:263,pos:[180,3.2,12.5],look:[180,2.4,1],fov:52},{f:383,pos:[179.6,3.2,12.0],look:[180.2,2.3,0.5],fov:51}];
CAMS.run=[{f:384,pos:[0.3,3.2,72.5],look:[0.3,2.5,63],fov:50},{f:483,pos:[-0.2,3.2,72.0],look:[0.5,2.4,63.5],fov:49}];
CAMS.five=[{f:484,pos:[60,3.2,71.5],look:[60,2.3,60.2],fov:52},{f:560,pos:[59.6,3.2,71.0],look:[60.2,2.2,60],fov:51}];
CAMS.wake=[{f:561,pos:[120,3.2,72.5],look:[119.5,2.5,60.5],fov:50},{f:638,pos:[119.6,3.2,72.0],look:[119.7,2.4,60],fov:49}];
CAMS.tool=[{f:639,pos:[180.6,5.4,69.4],look:[179.8,4.0,59],fov:54},{f:707,pos:[180.2,5.2,69.0],look:[179.9,3.9,59],fov:53}];
CAMS.carry=[{f:708,pos:[0,5.0,131.5],look:[-0.5,3.9,121.5],fov:52},{f:773,pos:[0.8,4.9,131],look:[0,3.9,121.5],fov:51}];
CAMS.patent=[{f:774,pos:[60.6,5.2,128.6],look:[59.8,4.0,119],fov:50},{f:833,pos:[60.2,5.0,128.2],look:[59.9,3.9,119],fov:49}];
CAMS.prize=[{f:834,pos:[120.6,5.0,129],look:[119.8,3.8,119.5],fov:50},{f:913,pos:[120.2,4.9,128.6],look:[119.9,3.7,119.5],fov:49}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
fireK:S.id==='firestorm'?1:S.id==='lead'?0.85:S.id==='hook'?0.5:S.id==='blankets'?0.35:S.id==='run'?0.3:S.id==='five'?0.15:0,
smokeK:S.id==='firestorm'?1:S.id==='lead'?0.8:S.id==='hook'?0.5:S.id==='blankets'?0.6:S.id==='run'?0.5:S.id==='five'?0.4:S.id==='wake'?0.25:0,
windK:Math.sin(f*.07)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
const RL=(T,who,o,pos,extra={})=>({key:'lie'+who+JSON.stringify(o),draw:p=>T.lieFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
const lie=(who,seed,o,pos,extra={})=>{out.push(RL(T,who,{seed,...o},pos,{tint:'#ffe0b0',blob:false,...extra}));};
const walkers=(f0,speed,stride)=>walk(f,f0,speed,stride);
switch(S.id){
case 'hook':
 put('pulaski',501,{L:'hang',R:'point',revolver:true,revolverAim:-28,expr:'stubborn'},[-0.1,DECK,1.2],{s:1.3});
 put('fireman2',502,{L:'cheek',R:'hang',expr:'shock'},[-2.3,DECK,0.6],{s:1.05});
 put('fireman',503,{L:'hang',R:'wave',wv:f*.4,expr:'shock'},[2.4,DECK,0.9],{s:1.0,flip:true});break;
case 'lead':{const w=walkers(186,1.1,0.8);
 put('pulaski',504,{seed:504,walk:true,step:q(w.phase,3),lift:55,L:'swing',R:'point',revolver:true,revolverAim:-20,expr:'stubborn',sw:q(Math.sin(w.phase*Math.PI*2)*0.6,2),bob:q(Math.abs(Math.sin(w.phase*Math.PI*2))*0.05,3)},[119.5,DECK,3.5-w.dist],{s:1.3});
 [['fireman',505,0.8],['fireman2',506,1.6],['fireman3',507,2.4],['firemanSoot',508,3.2]].forEach(([who,seed,dz],i)=>{
  out.push(R(T,who,{seed,walk:true,step:q(w.phase+i*0.25,3),lift:55,L:'swing',R:'swing',sw:q(Math.sin(w.phase*Math.PI*2)*0.6,2),expr:'shock',bob:q(Math.abs(Math.sin(w.phase*Math.PI*2))*0.05,3),blink:blinkAt(f,seed)},[119.5+(i%2?0.7:-0.6),DECK,3.5-w.dist+dz],{tint:'#fff0c8',s:1.02}));});
 break;}
case 'blankets':
 put('pulaski',509,{L:'hang',R:'point',expr:'stubborn'},[179.2,DECK,4.9],{s:1.3});
 [[-1.8,0.8,'firemanSoot',510],[-0.6,1.2,'fireman2',511],[0.6,0.8,'fireman3',512],[1.8,1.4,'fireman',513],[-1.2,3.0,'fireman2',514],[0,3.4,'firemanSoot',515],[1.2,3.0,'fireman',516],[2.0,3.2,'fireman3',517]].forEach(([x,z,who,seed])=>{
  lie(who,seed,{expr:'faint'}, [180+x,0.85,z],{s:1.3});});
 break;
case 'run':{const w=walkers(384,1.2,0.9);
 put('pulaski',518,{L:'hang',R:'point',revolver:true,revolverAim:-25,expr:'stubborn'},[0.9,DECK,65.0],{s:1.3});
 out.push(R(T,'fireman2',{seed:519,walk:true,step:q(w.phase,3),lift:65,L:'swing',R:'swing',sw:q(Math.sin(w.phase*Math.PI*2)*0.7,2),expr:'shock',bob:q(Math.abs(Math.sin(w.phase*Math.PI*2))*0.06,3),blink:blinkAt(f,519)},[-0.8,DECK,62.2+w.dist],{tint:'#fff0c8',s:1.05}));
 [[-1.8,60.8,'firemanSoot',520],[-0.4,60.4,'fireman',521],[1.2,61.0,'fireman3',522]].forEach(([x,z,who,seed])=>{
  lie(who,seed,{expr:'faint'},[x,0.85,z],{s:1.3});});
 break;}
case 'five':
 [[-2.4,60,'firemanSoot',523],[-1.2,60.4,'fireman2',524],[0,60,'fireman3',525],[1.2,60.4,'fireman',526],[2.4,60,'firemanSoot',527]].forEach(([x,z,who,seed])=>{
  lie(who,seed,{expr:'faint'},[60+x,0.85,z],{s:1.3});});
 put('pulaski',528,{L:'hang',R:'hang',expr:'sad',headTilt:5},[60.5,DECK,56.5],{s:1.3});break;
case 'wake':
 // Pulaski sits up against the tunnel wall; a blanket roll occludes his legs (built in world_wake)
 put('pulaski',529,{L:'hang',R:'cheek',bandage:true,expr:'tired',headTilt:-3},[118.4,DECK,60.6],{s:1.3});
 put('firemanSoot',530,{L:'hang',R:'cheek',expr:'tired'},[120.6,DECK,60.8],{s:1.0});
 put('fireman2',531,{L:'hang',R:'hang',expr:'tired'},[121.6,DECK,61.2],{s:1.0,flip:true});break;
case 'tool':
 put('pulaski',532,{L:'hang',R:'lift',tool:true,toolAim:-62,expr:'grin'},[179.8,DECK,60.2],{s:1.3});break;
case 'carry':{const w=walkers(708,1.4,0.8);
 put('pulaski',533,{seed:533,walk:true,step:q(w.phase,3),lift:55,L:'swing',R:'lift',tool:true,toolAim:-65,expr:'calm',sw:q(Math.sin(w.phase*Math.PI*2)*0.6,2),bob:q(Math.abs(Math.sin(w.phase*Math.PI*2))*0.05,3)},[-1.5+w.dist,DECK,121.5],{s:1.3});
 [['fireman',534,0.9],['fireman2',535,1.8],['fireman3',536,2.7]].forEach(([who,seed,dx],i)=>{
  out.push(R(T,who,{seed,walk:true,step:q(w.phase+i*0.25,3),lift:55,L:'swing',R:'lift',tool:true,toolAim:-65,expr:'calm',sw:q(Math.sin(w.phase*Math.PI*2)*0.6,2),bob:q(Math.abs(Math.sin(w.phase*Math.PI*2))*0.05,3),blink:blinkAt(f,seed)},[-1.5+w.dist-dx,DECK,121.5+(i%2?0.4:-0.3)],{tint:'#fff0c8',s:1.02}));});
 break;}
case 'patent':
 put('pulaski',537,{L:'hang',R:'belly',notebook:true,expr:'neutral'},[59.7,DECK,120.3],{s:1.3});break;
case 'prize':
 put('pulaski',538,{L:'belly',R:'point',expr:'grin'},[119.7,DECK,120.5],{s:1.3});break;
default:break;}
return out;};
export const fxAt=()=>[];
