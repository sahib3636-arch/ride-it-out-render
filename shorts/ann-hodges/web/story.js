// Ann Hodges 895f 29.83s. No gore, tasteful bruise.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=895,DECK=2;
export const SHOTS=[
{id:'nap',a:0,b:104,light:'warm',drift:.7},{id:'fireball',a:105,b:194,light:'day',drift:.6},
{id:'chimney',a:195,b:269,light:'warm',drift:.5},{id:'bounce',a:270,b:389,light:'warm',drift:.5},
{id:'bruise',a:390,b:464,light:'warm',drift:.5},{id:'crowds',a:465,b:584,light:'day',drift:.5},
{id:'landlady',a:585,b:704,light:'day',drift:.5},{id:'settle',a:705,b:774,light:'warm',drift:.4},
{id:'alone',a:775,b:834,light:'day',drift:.4},{id:'museum',a:835,b:894,light:'museum',drift:.3}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=864,JAM_F=864;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#5a7a44',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
warm:{az:215,el:45,sky:'#c8b490',ground:'#6a5a44',hemi:1.85,sun:'#ffe4b8',sunI:1.9,fog:'#e4d4b4',fogNear:40,fogFar:240,skyTop:'#6a94b8',skyHor:'#f0dcb4',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.2,shadowExt:40},
museum:{az:170,el:45,sky:'#9a8a72',ground:'#6a5a44',hemi:1.8,sun:'#ffe8c0',sunI:1.7,fog:'#a89880',fogNear:10,fogFar:80,skyTop:'#3a4662',skyHor:'#c8b898',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:.26,shadowExt:18}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={
nap:[{f:0,pos:[.6,4.25,10.4],look:[0,3.35,-1],fov:49},{f:104,pos:[-.4,4.0,9.5],look:[-.1,3.3,-1],fov:48}],
fireball:[{f:105,pos:[60.6,5.0,13.2],look:[60,4.3,-2],fov:50},{f:194,pos:[59.6,4.7,12.4],look:[60,4.15,-2],fov:49}],
chimney:[{f:195,pos:[120.4,4.3,10.2],look:[120,3.55,-1],fov:48},{f:269,pos:[119.7,4.1,9.7],look:[120,3.5,-1],fov:47}],
bounce:[{f:270,pos:[180.4,4.25,10.4],look:[180,3.35,-1],fov:49},{f:389,pos:[179.6,4.0,9.6],look:[180,3.3,-1],fov:48}],
bruise:[{f:390,pos:[.4,4.25,69.9],look:[0,3.55,59.5],fov:48},{f:464,pos:[-.3,4.05,69.3],look:[0,3.5,59.5],fov:47}],
crowds:[{f:465,pos:[60.5,4.8,72.8],look:[60,4.0,58.5],fov:49},{f:584,pos:[59.6,4.55,71.9],look:[60,3.95,58.5],fov:48}],
landlady:[{f:585,pos:[120.4,4.6,71.8],look:[120,3.95,59],fov:48},{f:704,pos:[119.7,4.4,71.1],look:[120,3.9,59],fov:47}],
settle:[{f:705,pos:[180.3,4.25,69.8],look:[180,3.55,59.5],fov:48},{f:774,pos:[179.8,4.1,69.3],look:[180,3.5,59.5],fov:47}],
alone:[{f:775,pos:[.4,4.55,131.6],look:[0,3.95,119],fov:48},{f:834,pos:[-.3,4.35,130.9],look:[0,3.9,119],fov:47}],
museum:[{f:835,pos:[60.3,4.4,130.6],look:[60,3.9,119],fov:47},{f:894,pos:[60.05,4.2,128.4],look:[60.05,3.95,119.4],fov:45}]};
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
const LIE=(T,who,o,pos,extra={})=>({key:'lie'+who+JSON.stringify(o),draw:p=>T.lieFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
switch(S.id){
case 'nap':out.push(LIE(T,'ann',{seed:81,expr:'sad'},[-.35,DECK-.48,.92],{s:1.5,blob:false,tint:'#fff0c8'}));break;
case 'fireball':
 put('crowdM',82,{L:'hang',R:'point',expr:'shock'},[58.35,DECK,3.4],{s:1.02});
 put('crowdF',83,{L:'cheek',R:'point',expr:'shock'},[61.7,DECK,3.55],{s:.98,flip:true});break;
case 'chimney':
 put('ann',84,{L:'cheek',R:'point',expr:'shock',headTilt:-6},[119.05,DECK,.7],{s:1.22});
 put('mother',85,{L:'point',R:'cheek',expr:'shock',headTilt:-5},[121.05,DECK,.45],{s:1.12,flip:true});break;
case 'bounce':
 out.push(LIE(T,'ann',{seed:86,expr:'sad'},[179.65,DECK-.48,.92],{s:1.5,blob:false,tint:'#fff0c8'}));
 put('mother',87,{L:'cheek',R:'cheek',expr:'shock'},[181.95,DECK,1.35],{s:1.0,flip:true});break;
case 'bruise':{const w=walk(f,390,.55,.7),x=-1.55+u*2.7;
 put('ann',88,{walk:true,step:q(w.phase,3),lift:34,L:'hang',R:'belly',expr:'sad',bob:q(Math.abs(Math.sin(w.phase*6.28))*.025,3)},[x,DECK,61.15],{s:1.24,yaw:.22});
 put('mother',89,{L:'reach',R:'hang',lift:.12,expr:'sad'},[x-1.55,DECK,60.55],{s:1.1});break;}
case 'crowds':{
 put('ann',90,{L:'hang',R:'wave',wv:f*.4,expr:'calm'},[58.9,DECK,61.15],{s:1.18});
 put('eugene',91,{walk:u<.75,step:q(walk(f,465,.8,.75).phase,3),lift:38,L:'reach',R:'reach',lift2:.15,expr:'squint'},[59.2+u*2.1,DECK,62.9-u*2.6],{s:1.16,yaw:.15});
 const crowd=[['crowdM',57.65,3.9,1.0],['crowdF',58.55,4.4,.96],['crowdM2',61.55,4.35,1.0],['crowdF2',62.4,3.85,.95],['visitor',57.75,2.3,.88],['visitorF',62.6,2.35,.88]];
 crowd.forEach(([who,x,z,s],i)=>put(who,92+i,{L:i%2?'wave':'point',R:i%2?'point':'wave',wv:f*.45+i,expr:'shock'},[x,DECK,60+z],{s,flip:x>60}));break;}
case 'landlady':
 put('landlady',98,{L:'hip',R:'point',expr:'stubborn',headTilt:q(Math.sin(f*.14)*3,1)},[118.15,DECK,60.9],{s:1.18});
 put('ann',99,{L:'belly',R:'belly',expr:'sad'},[120.55,DECK,60.55],{s:1.18,flip:true});
 put('eugene',100,{L:'hang',R:'reach',lift:.1,expr:'sad'},[121.85,DECK,60.35],{s:1.14,flip:true});break;
case 'settle':
 put('ann',101,{L:'belly',R:'reach',lift:.12,expr:'sad'},[178.45,DECK,61.55],{s:1.16});
 put('eugene',102,{L:'hang',R:'belly',expr:'sad'},[179.4,DECK,61.85],{s:1.12});
 put('landlady',103,{L:'reach',R:'belly',lift:.12,expr:'calm'},[181.65,DECK,61.55],{s:1.16,flip:true});break;
case 'alone':
 put('ann',104,{L:'belly',R:'hang',expr:'sad',headTilt:6},[-1.05,DECK,121.25],{s:1.26});break;
case 'museum':
 put('visitorF',105,{L:'point',R:'hang',expr:'calm'},[58.8,DECK,120.9],{s:1.02});
 put('visitor3',106,{L:'hang',R:'point',expr:'calm'},[61.3,DECK,120.75],{s:1.0,flip:true});break;
default:break;}
return out;};
export const fxAt=()=>[];
