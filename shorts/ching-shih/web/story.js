// Ching Shih (Zheng Yi Sao), South China Sea / Canton, 1807-1844. 916f 30.52s VO, 79 words.
// Living check CLEAR (d.1844 aged 69).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=916,DECK=2;
export const SHOTS=[
{id:'cshook',a:0,b:145,light:'day',drift:1.6},{id:'cscaptains',a:146,b:298,light:'warm',drift:1.4},
{id:'csledger',a:299,b:454,light:'warm',drift:1.4},{id:'csbattle',a:455,b:553,light:'day',drift:1.6},
{id:'cssail',a:554,b:686,light:'day',drift:1.6},{id:'cspardon',a:687,b:794,light:'warm',drift:1.4},
{id:'csgamble',a:795,b:915,light:'warm',drift:1.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[6];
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
cam('cshook',0,145,0,5.95,12.9,-0.05,4.72,-1.0,52);
cam('cscaptains',146,298,60,5.35,12.3,59.95,4.05,-1.0,52);
cam('csledger',299,454,120,5.35,12.3,119.95,4.05,-1.0,52);
cam('csbattle',455,553,180,5.95,12.9,179.95,4.72,-1.0,52);
cam('cssail',554,686,0,5.95,72.9,-0.05,4.72,59.0,52);
cam('cspardon',687,794,60,5.6,72.5,59.95,4.35,59.0,52);
cam('csgamble',795,915,120,5.35,72.3,119.95,4.05,59.0,52);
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
switch(S.id){
case 'cshook':{
 put('csChing',11,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-3},
  [0,DECK+1.18,0.55],{s:1.46});
 put('csPirate1',12,{L:'reach',R:'belly',lift:0.45,expr:'calm',headTilt:6,tilt:4},
  [-2.1,DECK+0.92,1.05],{s:1.24});
 put('csPirate2',13,{L:'belly',R:'reach',lift:wave,expr:'calm',headTilt:-6,tilt:-4},
  [2.1,DECK+0.92,1.05],{s:1.24});
 break;}
case 'cscaptains':{
 put('csChing',21,{L:'belly',R:'reach',lift:wave,expr:'calm',headTilt:-4,tilt:-2},
  [60,DECK+0.42,0.35],{s:1.42});
 put('csCap1',22,{L:'reach',R:'up',lift:wave,expr:'shock',headTilt:shake-6,tilt:-6},
  [60-2.35,DECK+0.05,0.7],{s:1.28});
 put('csCap2',23,{L:'up',R:'reach',lift:0.6,expr:'calm',headTilt:-7,tilt:5},
  [60-1.45,DECK+0.05,0.95],{s:1.24});
 put('csCap3',24,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:7,tilt:-5},
  [60+1.45,DECK+0.05,0.95],{s:1.24});
 put('csCap4',25,{L:'up',R:'reach',lift:0.55,expr:'shock',headTilt:shake+4,tilt:6},
  [60+2.35,DECK+0.05,0.7],{s:1.28});
 break;}
case 'csledger':{
 put('csChing',31,{L:'reach',R:'belly',lift:wave,expr:'calm',headTilt:8,tilt:-4},
  [120-1.85,DECK+0.05,0.55],{s:1.4});
 put('csClerk',32,{L:'belly',R:'reach',lift:q(0.4+0.35*Math.sin(f*.6),2),expr:'calm',headTilt:12,tilt:6},
  [120+0.35,DECK+0.05,0.75],{s:1.3});
 put('csPirate1',33,{L:'up',R:'up',lift:0.7,expr:'strain',headTilt:-6,tilt:5},
  [120+2.75,DECK+0.05,0.6],{s:1.26});
 break;}
case 'csbattle':{
 put('csChing',41,{L:'reach',R:'up',lift:wave,expr:'strain',headTilt:-7,tilt:-5},
  [180-2.35,DECK+1.18,0.55],{s:1.4});
 put('csPirate2',42,{L:'reach',R:'belly',lift:0.5,expr:'shock',headTilt:shake-5,tilt:5},
  [180-3.85,DECK+0.92,0.8],{s:1.2});
 put('csOfficial',43,{L:'up',R:'reach',lift:wave,expr:'shock',headTilt:shake+5,tilt:6},
  [180+2.7,DECK+0.85,-0.55],{s:1.26});
 break;}
case 'cssail':{
 put('csChing',51,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-3},
  [0,DECK+1.18,60.55],{s:1.46});
 put('csPirate1',52,{L:'belly',R:'reach',lift:wave,expr:'calm',headTilt:6,tilt:4},
  [-2.1,DECK+0.92,61.05],{s:1.24});
 put('csPirate2',53,{L:'reach',R:'belly',lift:0.45,expr:'calm',headTilt:-6,tilt:-4},
  [2.1,DECK+0.92,61.05],{s:1.24});
 break;}
case 'cspardon':{
 put('csChing',61,{L:'reach',R:'belly',lift:wave,expr:'calm',headTilt:-4,tilt:-3},
  [60-2.15,DECK+0.32,60.55],{s:1.42});
 put('csOfficial',62,{L:'belly',R:'reach',lift:0.55,expr:'calm',headTilt:9,tilt:5},
  [60+2.15,DECK+0.32,60.55],{s:1.36});
 put('csPirate1',63,{L:'belly',R:'reach',lift:0.45,expr:'calm',headTilt:6,tilt:4},
  [60-3.45,DECK+0.32,60.85],{s:1.2});
 break;}
case 'csgamble':{
 put('csChingOld',71,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-4,tilt:-2},
  [120,DECK+0.05,60.15],{s:1.42});
 put('csGambler1',72,{L:'up',R:'reach',lift:wave,expr:'shock',headTilt:shake-6,tilt:-6},
  [120-2.45,DECK+0.05,60.8],{s:1.28});
 put('csGambler2',73,{L:'reach',R:'up',lift:0.6,expr:'shock',headTilt:shake+5,tilt:6},
  [120+2.45,DECK+0.05,60.8],{s:1.28});
 put('csClerk',74,{L:'belly',R:'reach',lift:0.45,expr:'calm',headTilt:10,tilt:5},
  [120+1.35,DECK+0.05,60.35],{s:1.18});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
