// Poon Lim 877f 29.24s. No bodies/gore, tasteful sinking.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=877,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:117,light:'day',drift:.9},{id:'steward',a:118,b:205,light:'day',drift:.5},
{id:'sub',a:206,b:328,light:'warm',drift:.5},{id:'sinking',a:329,b:395,light:'warm',drift:.5},
{id:'raft',a:396,b:462,light:'day',drift:.5},{id:'supplies',a:463,b:529,light:'day',drift:.4},
{id:'fishing',a:530,b:589,light:'warm',drift:.5},{id:'rain',a:590,b:656,light:'rain',drift:.4},
{id:'rescue',a:657,b:782,light:'day',drift:.5},{id:'medal',a:783,b:876,light:'museum',drift:.3}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=829,JAM_F=829;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a6a8a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
warm:{az:235,el:38,sky:'#a8b4c8',ground:'#3a5a6a',hemi:1.8,sun:'#ffe0b0',sunI:1.9,fog:'#e0d4b8',fogNear:50,fogFar:300,skyTop:'#5a94c4',skyHor:'#f0dcb4',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.2,shadowExt:50},
rain:{az:200,el:45,sky:'#8a9ab0',ground:'#3a5a6a',hemi:1.75,sun:'#d8e4f0',sunI:1.5,fog:'#b8c4cc',fogNear:35,fogFar:240,skyTop:'#5a7288',skyHor:'#c4d0d8',sat:1.0,waterDeep:'#2a4a5e',waterShal:'#4a7a94',glint:'#fff',vig:.24,shadowExt:40},
museum:{az:170,el:45,sky:'#9a8a72',ground:'#6a5a44',hemi:1.75,sun:'#ffe8c0',sunI:1.7,fog:'#a89880',fogNear:10,fogFar:70,skyTop:'#3a4662',skyHor:'#c8b898',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:.28,shadowExt:16}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={
hook:[{f:0,pos:[.65,4.45,11.2],look:[0,3.45,-1],fov:48},{f:117,pos:[-.65,3.95,8.9],look:[0,3.45,-1],fov:47}],
steward:[{f:118,pos:[60.2,4.2,10.4],look:[60,3.8,-.5],fov:47},{f:205,pos:[59.8,4.05,9.9],look:[60,3.8,-.5],fov:46}],
sub:[{f:206,pos:[120.3,5.2,13.5],look:[120,3.9,-3],fov:50},{f:328,pos:[119.7,4.9,12.8],look:[120,3.9,-3],fov:49}],
sinking:[{f:329,pos:[180.3,4.6,12.0],look:[180,3.8,-2],fov:49},{f:395,pos:[179.7,4.4,11.4],look:[180,3.8,-2],fov:48}],
raft:[{f:396,pos:[.3,4.15,69.8],look:[0,3.55,59.5],fov:47},{f:462,pos:[-.3,4.0,69.3],look:[0,3.55,59.5],fov:46}],
supplies:[{f:463,pos:[60.2,4.3,69.6],look:[60,3.65,59.5],fov:47},{f:529,pos:[59.8,4.15,69.1],look:[60,3.65,59.5],fov:46}],
fishing:[{f:530,pos:[120.2,4.4,70.6],look:[120,3.7,59.5],fov:47},{f:589,pos:[119.8,4.25,70.1],look:[120,3.7,59.5],fov:46}],
rain:[{f:590,pos:[180.2,4.4,70.6],look:[180,3.7,59.5],fov:47},{f:656,pos:[179.8,4.25,70.1],look:[180,3.7,59.5],fov:46}],
rescue:[{f:657,pos:[.3,4.7,131.5],look:[0,3.8,118.5],fov:49},{f:782,pos:[-.3,4.45,130.6],look:[0,3.8,118.5],fov:48}],
medal:[{f:783,pos:[60.2,4.35,130.2],look:[60,3.85,119],fov:47},{f:876,pos:[60.05,4.15,128.2],look:[60.1,3.9,119.6],fov:45}]};
// raft cam z is station-relative: raft station (0,60) so cam z ~70.6 not 10.6 (fixed below)
CAMS.raft=[{f:396,pos:[.3,4.15,69.8],look:[0,3.55,59.5],fov:47},{f:462,pos:[-.3,4.0,69.3],look:[0,3.55,59.5],fov:46}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.12*S.drift*Math.sin((f-S.a)*.07),c.pos[1]+.05*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const raftBob=f=>.07*Math.sin(f*.12);
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f),rb=raftBob(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
switch(S.id){
case 'hook':put('poon',61,{L:'hang',R:'wave',wv:f*.55,expr:'tired',headTilt:q(4+Math.sin(f*.16)*4,1)},[-.55,DECK-.18+rb,.2],{s:1.22,blob:false});break;
case 'steward':{const w=walk(f,118,.85,.75);
put('poonSteward',62,{walk:true,step:q(w.phase,3),lift:40,L:'belly',R:'belly',expr:'calm',bob:q(Math.abs(Math.sin(w.phase*6.28))*.03,3)},[58.7+u*2.4,DECK,2.2],{s:1.28,yaw:.3});
put('officer',63,{L:'hip',R:'point',expr:'calm'},[61.75,DECK,.4],{s:1.02,flip:true});
put('sailor2',64,{L:'reach',R:'hang',lift:.15,expr:'calm'},[58.25,DECK,-.6],{s:.98});break;}
case 'sinking':put('poon',65,{L:'wave',R:'wave',wv:f*.5,expr:'shock',bob:q(Math.sin(f*.18)*.06,3)},[-.4+180,DECK-1.15+Math.sin(f*.15)*.08,2.6],{s:1.25,blob:false});break;
case 'raft':{const c=clamp(u*1.25);
put('poon',66,{L:'reach',R:'reach',lift:.25,expr:'squint',tilt:8,bob:q(Math.sin(f*.2)*.04,3)},[-1.7+c*1.5,DECK-.95+c*.8+rb*.5,61.5-c*.7],{s:1.22,blob:false});break;}
case 'supplies':put('poon',67,{L:'belly',R:'cheek',expr:'calm',headTilt:5},[59.35,DECK-.18+rb,59.9],{s:1.28,blob:false});break;
case 'fishing':put('poon',68,{L:'reach',R:'reach',lift:q(.18+.14*Math.sin(f*.22),2),expr:'squint',tilt:-5},[119.3,DECK-.18+rb,59.9],{s:1.25,blob:false});break;
case 'rain':put('poon',69,{L:'belly',R:'reach',lift:.1,expr:'tired',headTilt:7},[179.35,DECK-.18+rb,59.9],{s:1.25,blob:false});break;
case 'rescue':
put('poon',70,{L:'wave',R:'wave',wv:f*.45,expr:'calm'},[-1.85,DECK-.1+rb,121.3],{s:1.18,blob:false});
put('fisher1',71,{L:'wave',R:'hang',wv:f*.4,expr:'calm'},[.55,DECK+1.5+rb,120.3],{s:1.0,blob:false});
put('fisher2',72,{L:'reach',R:'reach',lift:q(.2+.2*Math.sin(f*.3),2),expr:'calm'},[1.6,DECK+1.5+rb,120.35],{s:1.0,blob:false});
put('fisher3',73,{L:'hang',R:'wave',wv:f*.4+2,expr:'calm'},[2.55,DECK+1.5+rb,120.3],{s:.98,blob:false});break;
case 'medal':{const pin=clamp((u-.25)/.35);
put('poonSteward',74,{L:'hang',R:'hang',expr:'calm',headTilt:3},[59.25,DECK,120.4],{s:1.3});
put('kingGeorge',75,{L:'hang',R:pin>0?'reach':'hang',lift:.05,expr:'calm'},[61.05,DECK,120.2],{s:1.34,flip:true});break;}
default:break;}
return out;};
export const fxAt=()=>[];
