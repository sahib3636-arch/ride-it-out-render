// Louis Braille, 1809-1852. 890f 29.66s VO, 79 words.
// Living check CLEAR (d.6 Jan 1852).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=890,DECK=2;
export const SHOTS=[
{id:'lbhook',a:0,b:134,light:'warm',drift:1.6},{id:'lbschool',a:135,b:259,light:'day',drift:1.6},
{id:'lbcode',a:260,b:344,light:'warm',drift:1.5},{id:'lbtall',a:345,b:418,light:'warm',drift:1.4},
{id:'lbpunch',a:419,b:586,light:'warm',drift:1.6},{id:'lbsix',a:587,b:733,light:'day',drift:1.5},
{id:'lbdied',a:734,b:805,light:'warm',drift:1.2},{id:'lbadopt',a:806,b:889,light:'day',drift:1.6}];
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
// indoor: cam local z12.3 look z-1 ; outdoor z12.9
cam('lbhook',0,134,0,5.35,12.3,-0.05,4.05,-1.0,52);
cam('lbschool',135,259,60,5.95,12.9,59.95,4.72,-1.0,52);
cam('lbcode',260,344,120,5.35,12.3,119.95,4.05,-1.0,52);
cam('lbtall',345,418,180,5.35,12.3,179.95,4.05,-1.0,52);
cam('lbpunch',419,586,0,5.35,72.3,-0.05,4.05,59.0,52);
cam('lbsix',587,733,60,5.35,72.3,59.95,4.05,59.0,52);
cam('lbdied',734,805,120,5.35,72.3,119.95,4.05,59.0,52);
cam('lbadopt',806,889,180,5.35,72.3,179.95,4.05,59.0,52);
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
const tap=q(0.5+0.45*Math.sin(f*.85),2);
switch(S.id){
case 'lbhook':{
 put('lbFather',11,{L:'reach',R:'reach',lift:0.45,expr:'calm',headTilt:6,tilt:3},
  [-2.35,DECK+0.05,1.05],{s:1.58});
 put('lbBoy',12,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:-3},
  [0.5,DECK+0.05,1.15],{s:1.14});
 break;}
case 'lbschool':{
 put('lbLouis',21,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-2},
  [60-0.35,DECK+0.05,1.1],{s:1.28});
 put('lbTeacher',22,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:5,tilt:3},
  [60+2.38,DECK+0.05,0.95],{s:1.56});
 put('lbChild1',23,{L:'belly',R:'reach',lift:0.5,expr:'calm',headTilt:-4,tilt:-3},
  [60-2.75,DECK+0.05,-0.35],{s:1.06});
 break;}
case 'lbcode':{
 put('lbSoldier',31,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-3},
  [120-2.38,DECK+0.05,1.0],{s:1.58});
 put('lbLouis',32,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:7,tilt:3},
  [120+2.38,DECK+0.05,1.05],{s:1.44});
 put('lbChild2',33,{L:'belly',R:'belly',lift:0.4,expr:'calm',headTilt:-5,tilt:-2},
  [120+0.35,DECK+0.05,-0.55],{s:1.12});
 break;}
case 'lbtall':{
 put('lbLouis',41,{L:'reach',R:'up',lift:wave,expr:'strain',headTilt:-7,tilt:-3},
  [180-2.4,DECK+0.05,1.05],{s:1.48});
 put('lbSoldier',42,{L:'cross',R:'cross',lift:0.35,expr:'calm',headTilt:6,tilt:3},
  [180+2.42,DECK+0.05,0.35],{s:1.48});
 break;}
case 'lbpunch':{
 put('lbLouis',51,{L:'reach',R:'reach',lift:tap,expr:'calm',headTilt:8,tilt:3},
  [-2.35,DECK+0.05,61.05],{s:1.52});
 put('lbTeacher',52,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-2},
  [2.42,DECK+0.05,60.45],{s:1.44});
 break;}
case 'lbsix':{
 put('lbLouis2',61,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:-3},
  [60-2.38,DECK+0.05,61.05],{s:1.54});
 put('lbChild1',62,{L:'reach',R:'reach',lift:tap,expr:'calm',headTilt:7,tilt:3},
  [60+2.42,DECK+0.05,61.05],{s:1.34});
 break;}
case 'lbdied':{
 put('lbTeacher',71,{L:'cross',R:'cross',lift:0.3,expr:'sad',headTilt:8,tilt:2},
  [120-2.4,DECK+0.05,61.0],{s:1.54});
 put('lbChild2',72,{L:'belly',R:'belly',lift:0.35,expr:'sad',headTilt:-6,tilt:-2},
  [120+2.4,DECK+0.05,61.0],{s:1.24});
 break;}
case 'lbadopt':{
 put('lbTeacher',81,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-2},
  [180-2.42,DECK+0.05,60.95],{s:1.52});
 put('lbChild1',82,{L:'reach',R:'reach',lift:tap,expr:'calm',headTilt:8,tilt:3},
  [180-0.7,DECK+0.05,61.3],{s:1.26});
 put('lbChild2',83,{L:'reach',R:'reach',lift:q(0.5+0.45*Math.sin(f*.85+2),2),expr:'calm',headTilt:7,tilt:-3},
  [180+0.8,DECK+0.05,61.3],{s:1.24});
 put('lbChild3',84,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:2},
  [180+2.42,DECK+0.05,60.7],{s:1.22});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
