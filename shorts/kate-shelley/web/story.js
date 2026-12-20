// Kate Shelley, Honey Creek 1881. 962f 32.07s VO, 80 words.
// Living check CLEAR (Kate Shelley d.21 Jan 1912).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=962,DECK=2;
export const SHOTS=[
{id:'kshook',a:0,b:132,light:'night',drift:1.6},{id:'ksflood',a:133,b:267,light:'night',drift:1.5},
{id:'kstree',a:268,b:364,light:'night',drift:1.5},{id:'ksheard',a:365,b:499,light:'night',drift:1.5},
{id:'kslantern',a:500,b:588,light:'night',drift:1.4},{id:'kscrawl',a:589,b:676,light:'night',drift:1.6},
{id:'ksdepot',a:677,b:807,light:'night',drift:1.5},{id:'ksbridge',a:808,b:961,light:'dusk',drift:1.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=999,JAM_F=999;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.7,sunI:2.15,sky:'#c4d8ec',ground:'#8a9aa8',fog:'#dce8f0',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2},
warm:{...base,az:215,el:35,hemi:2.7,sun:'#ffb060',sunI:1.6,sky:'#c8b498',ground:'#6a5a48',fog:'#d8c8a8',skyTop:'#7a86a8',skyHor:'#f0d8a8',sat:1.07,vig:.26},
night:{...base,az:215,el:35,hemi:2.85,sun:'#ffb060',sunI:1.55,sky:'#8a7a68',ground:'#3e3228',fog:'#5a5a68',skyTop:'#2e3a56',skyHor:'#7a6a58',sat:1.07,vig:.3},
dusk:{...base,az:100,el:26,hemi:2.6,sun:'#ffd8a8',sunI:1.9,sky:'#c8c4d8',ground:'#8a94a4',fog:'#d8dce8',skyTop:'#5a6aa8',skyHor:'#f0cfa4',sat:1.09,vig:.24}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=52)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.7],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('kshook',0,132,0,5.95,12.7,-0.05,4.72,-1.0,52);
cam('ksflood',133,267,60,5.9,12.7,59.95,4.65,-1.0,52);
cam('kstree',268,364,120,5.9,12.6,119.95,4.8,-1.0,52);
cam('ksheard',365,499,180,5.15,12.4,179.95,3.72,-1.0,52);
cam('kslantern',500,588,0,5.95,72.2,0.0,4.72,59.0,52);
cam('kscrawl',589,676,60,5.95,72.7,59.95,4.72,59.0,52);
cam('ksdepot',677,807,120,5.25,72.4,119.95,3.85,59.0,52);
cam('ksbridge',808,961,180,6.05,73.2,179.95,4.9,59.0,52);
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=smooth((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
boatK:Math.sin(f*.06),waveK:(f%90)/90,birdK:(f%240)/240,windK:Math.sin(f*.07),fadeK:0};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const warm=(S.light==='night'||S.light==='warm');
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:warm?'#ffe9cf':'#fff6e6',...extra}));};
const wave=q(0.55+0.4*Math.sin(f*.45),2);
const shake=q(Math.sin(f*.5)*10,1);
const walk=(ph=0)=>({walk:true,step:q(((f+ph)%30)/30,3),
 L:'swing',R:'swing',sw:q(Math.sin(f*.42+ph),2),
 bob:q(Math.abs(Math.sin(f*.42+ph))*.06,3)});
const crawlRoll=q(-0.92+Math.sin(f*.42)*0.055,3);
const crawlBob=q(Math.abs(Math.sin(f*.42))*.055,3);
switch(S.id){
case 'kshook':{
 put('ksKate',11,{L:'reach',R:'reach',lift:wave,expr:'strain',headTilt:-9,bob:crawlBob},
  [lerp(-2.15,0.75,u),DECK+2.88,0.38],{s:1.44,roll:crawlRoll,blob:false});
 break;}
case 'ksflood':{break;}
case 'kstree':{
 put('ksCrew1',21,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:shake-5,tilt:-5},
  [120-0.85,DECK+2.5,0.42],{s:1.24,roll:q(Math.sin(f*.13)*0.045,3),blob:false});
 put('ksCrew2',22,{L:'up',R:'reach',lift:0.6,expr:'strain',headTilt:7,tilt:5},
  [120+0.78,DECK+2.68,0.55],{s:1.2,roll:q(Math.cos(f*.11)*0.04,3),blob:false});
 break;}
case 'ksheard':{
 put('ksKate',31,{L:'cheek',R:'reach',lift:0.5,expr:'shock',headTilt:shake-7,tilt:-5},
  [180-1.15,DECK+0.22,0.45],{s:1.38});
 put('ksMother',32,{L:'belly',R:'cheek',expr:'sad',headTilt:11,tilt:5},
  [180-2.9,DECK+0.22,0.75],{s:1.32});
 break;}
case 'kslantern':{
 const t1=clamp((f-536)/52),e=t1*t1*(3-2*t1);
 put('ksKate',41,{L:'reach',R:'up',lift:wave,expr:e>0.4?'strain':'shock',
  headTilt:-8-e*2,bob:q(crawlBob*e,3)},
  [lerp(-1.35,0.05,u),DECK+2.85,60.3],{s:1.36,roll:q(-0.92*e+Math.sin(f*.42)*0.05*e,3),blob:false});
 break;}
case 'kscrawl':{
 put('ksKate',51,{L:'reach',R:'reach',lift:wave,expr:'strain',headTilt:-10,bob:crawlBob},
  [60+lerp(-2.25,1.35,u),DECK+2.88,60.38],{s:1.44,roll:crawlRoll,blob:false});
 break;}
case 'ksdepot':{
 const run=clamp(u/0.42),re=run*run*(3-2*run);
 if(run<1)put('ksKate',61,{...walk(0),expr:'shock',headTilt:-7,tilt:7},
   [120+lerp(-3.1,-1.95,re),DECK+0.36,61.45],{s:1.36});
 else put('ksKate',61,{L:'up',R:'up',lift:wave,expr:'strain',headTilt:shake-8,tilt:-4},
   [120-1.95,DECK+0.36,61.45],{s:1.36});
 put('ksMaster',62,{L:'up',R:'reach',lift:wave,expr:u<0.55?'shock':'calm',headTilt:shake-6,tilt:-4},
  [120+0.15,DECK+0.36,61.3],{s:1.34});
 break;}
case 'ksbridge':{
 put('ksRes1',71,{L:'reach',R:'belly',lift:0.45,expr:'calm',headTilt:-6,tilt:4},
  [180-2.55,DECK+0.34,61.55],{s:1.34});
 put('ksCrew1',72,{L:'belly',R:'belly',expr:'tired',headTilt:13,tilt:7},
  [180-1.4,DECK+0.52,61.8],{s:1.1});
 put('ksKate',73,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:2},
  [180+0.02,DECK+0.34,61.45],{s:1.4});
 put('ksCrew2',74,{L:'belly',R:'cheek',expr:'tired',headTilt:12,tilt:6},
  [180+1.45,DECK+0.52,61.8],{s:1.08});
 put('ksRes2',75,{L:'belly',R:'reach',lift:0.45,expr:'calm',headTilt:6,tilt:-4},
  [180+2.55,DECK+0.34,61.55],{s:1.34});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
