// Larry Walters 806f 26.88s VO. Living check CLEAR d.1993.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=806,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:94,light:'day',drift:.7},{id:'eyesight',a:95,b:169,light:'day',drift:.6},
{id:'packed',a:170,b:264,light:'day',drift:.6},{id:'tether',a:265,b:329,light:'day',drift:.7},
{id:'altitude',a:330,b:485,light:'sky',drift:.5},{id:'shoot',a:486,b:555,light:'sky',drift:.5},
{id:'powerlines',a:556,b:625,light:'day',drift:.6},{id:'blackout',a:626,b:685,light:'dusk',drift:.4},
{id:'arrested',a:686,b:745,light:'dusk',drift:.5},{id:'museum',a:746,b:805,light:'museum',drift:.3}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=775,JAM_F=775;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#5a7a44',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
sky:{az:200,el:58,sky:'#a8c8e8',ground:'#7a9ab8',hemi:2.0,sun:'#ffffff',sunI:2.1,fog:'#cfe2f2',fogNear:60,fogFar:340,skyTop:'#3a7ac0',skyHor:'#e2f0fa',sat:1.1,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.14,shadowExt:55},
dusk:{az:235,el:24,sky:'#7a7a9a',ground:'#4a4a3a',hemi:1.35,sun:'#ffb880',sunI:1.4,fog:'#9a8aa0',fogNear:35,fogFar:240,skyTop:'#3a4470',skyHor:'#e8a878',sat:1.05,waterDeep:'#2a3a5a',waterShal:'#4a6a8a',glint:'#ffd8a8',vig:.26,shadowExt:45},
museum:{az:170,el:45,sky:'#9a8a72',ground:'#6a5a44',hemi:1.8,sun:'#ffe8c0',sunI:1.7,fog:'#a89880',fogNear:10,fogFar:80,skyTop:'#3a4662',skyHor:'#c8b898',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:.26,shadowExt:18}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
// rig bob shared with worldState (keep formulas in sync)
export const rigY=(id,f,u)=>{
 if(id==='tether')return DECK+.15+smooth(clamp((u-.18)/.82))*3.1;
 if(id==='altitude')return DECK+2.6+Math.sin(f*.07)*.14;
 if(id==='shoot')return DECK+2.7-u*.55+Math.sin(f*.07)*.12;
 if(id==='powerlines')return DECK+3.4-smooth(u)*1.15+Math.sin(f*.09)*.06;
 if(id==='blackout')return DECK+2.25+Math.sin(f*.06)*.05;
 return DECK;};
const CAMS={
hook:[{f:0,pos:[.7,5.6,12.6],look:[0,4.9,-1],fov:50},{f:94,pos:[-.5,5.3,11.8],look:[-.1,4.8,-1],fov:49}],
eyesight:[{f:95,pos:[60.6,4.7,12.4],look:[60,3.9,-1],fov:49},{f:169,pos:[59.6,4.5,11.7],look:[60,3.85,-1],fov:48}],
packed:[{f:170,pos:[120.7,5.6,12.6],look:[120,4.9,-1],fov:50},{f:264,pos:[119.5,5.3,11.8],look:[120,4.8,-1],fov:49}],
tether:[{f:265,pos:[180.7,5.9,13.0],look:[180,5.2,-1],fov:50},{f:329,pos:[179.6,6.6,12.2],look:[180,5.9,-1],fov:49}],
altitude:[{f:330,pos:[.8,7.4,73.4],look:[0,6.6,59],fov:50},{f:485,pos:[-.7,7.1,72.6],look:[0,6.5,59],fov:49}],
shoot:[{f:486,pos:[60.7,7.3,72.8],look:[60,6.6,59],fov:50},{f:555,pos:[59.6,7.0,72.0],look:[60,6.4,59],fov:49}],
powerlines:[{f:556,pos:[120.7,6.4,73.0],look:[120,5.6,59],fov:50},{f:625,pos:[119.6,6.1,72.2],look:[120,5.4,59],fov:49}],
blackout:[{f:626,pos:[180.6,6.0,72.8],look:[180,5.3,59],fov:50},{f:685,pos:[179.6,5.8,72.1],look:[180,5.2,59],fov:49}],
arrested:[{f:686,pos:[.6,5.2,132.6],look:[0,4.5,119],fov:50},{f:745,pos:[-.5,5.0,131.9],look:[0,4.4,119],fov:49}],
museum:[{f:746,pos:[60.6,5.1,131.4],look:[60,4.55,119],fov:49},{f:805,pos:[60.1,4.95,130.4],look:[60.05,4.5,119.4],fov:47}]};
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
// seated Larry: soles below seat, legs occluded by chair front; y follows rig
const seated=(sx,sz,seed,o={})=>{const y=rigY(S.id,f,u)-.38;put('larry',seed,{L:'hang',R:'hang',expr:'grin',bob:0,...o},[sx,y,sz],{s:1.08,blob:false});};
switch(S.id){
case 'hook':
 put('larry',201,{L:'reach',R:'reach',lift:.25,expr:'grin',headTilt:-7},[-1.55,DECK,1.15],{s:1.22});
 put('neighbour',202,{L:'hang',R:'point',expr:'shock'},[2.05,DECK,1.65],{s:1.08,flip:true});break;
case 'eyesight':
 put('larry',203,{L:'temple',R:'point',expr:'squint',headTilt:q(Math.sin(f*.12)*4,1)},[-.9+60,DECK,1.3],{s:1.26});
 put('neighbourF',204,{L:'cheek',R:'hang',expr:'sad'},[61.7,DECK,.9],{s:1.08,flip:true});break;
case 'packed':
 put('larry',205,{L:'reach',R:'belly',lift:.15,expr:'grin'},[118.35,DECK,1.2],{s:1.2});
 put('neighbour',206,{L:'point',R:'wave',wv:f*.4,expr:'grin'},[122.35,DECK,1.55],{s:1.06,flip:true});break;
case 'tether':
 seated(180,.15,207,{L:'cheek',R:'wave',wv:f*.5,expr:u<.25?'grin':'shock'});
 put('neighbour',208,{L:'point',R:'point',expr:'shock'},[177.9,DECK,1.5],{s:1.1});
 put('neighbourF',209,{L:'cheek',R:'point',expr:'shock'},[182.2,DECK,1.4],{s:1.05,flip:true});break;
case 'altitude':
 seated(0,60.15,210,{L:'belly',R:'belly',expr:'nervous',tilt:q(Math.sin(f*.55)*2.2,1),headTilt:q(Math.sin(f*.4)*3,1)});break;
case 'shoot':
 seated(60,60.15,211,{L:'hang',R:'point',expr:'squint',headTilt:-9});break;
case 'powerlines':
 seated(120,60.15,212,{L:'cheek',R:'cheek',expr:'shock',tilt:q(Math.sin(f*.3)*2,1)});break;
case 'blackout':
 seated(180,60.15,213,{L:'hang',R:'wave',wv:f*.45,expr:'nervous'});
 put('neighbour',214,{L:'point',R:'hang',expr:'shock'},[177.8,DECK,61.6],{s:1.08});
 put('neighbourF',215,{L:'cheek',R:'point',expr:'shock'},[182.3,DECK,61.5],{s:1.04,flip:true});break;
case 'arrested':{const y=DECK+2.5-smooth(clamp(u/.62))*2.5;
 put('larry',216,{walk:u<.62,step:q(walk(f,686,.7,.7).phase,3),lift:36,L:'reach',R:'reach',lift2:.2,expr:u<.62?'nervous':'sad',bob:0},[-1.15,y,121.15],{s:1.18,blob:u>=.62});
 put('police',217,{L:'hip',R:'point',expr:'stern'},[1.55,DECK,121.25],{s:1.2,flip:true});
 put('neighbour',218,{L:'cheek',R:'point',expr:'shock'},[-2.35,DECK,120.8],{s:1.02});break;}
case 'museum':
 put('visitorF',219,{L:'point',R:'hang',expr:'grin'},[58.75,DECK,120.95],{s:1.04});
 put('visitor3',220,{L:'hang',R:'point',expr:'calm'},[61.35,DECK,120.8],{s:1.02,flip:true});
 put('visitor',221,{L:'wave',R:'hang',wv:f*.35,expr:'grin'},[57.75,DECK,119.9],{s:.94});break;
default:break;}
return out;};
export const fxAt=()=>[];
