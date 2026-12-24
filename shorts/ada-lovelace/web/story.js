// Ada Lovelace, 1815-1852. 902f 30.07s VO, 79 words. Living check CLEAR (d.27 Nov 1852).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=902,DECK=2;
export const SHOTS=[
{id:'alhook',a:0,b:157,light:'warm',drift:1.6},{id:'altranslate',a:158,b:244,light:'day',drift:1.6},
{id:'alnotes',a:245,b:373,light:'warm',drift:1.5},{id:'alnoteg',a:374,b:484,light:'day',drift:1.6},
{id:'alfirst',a:485,b:578,light:'warm',drift:1.5},{id:'alletters',a:579,b:655,light:'warm',drift:1.4},
{id:'alunfinished',a:656,b:766,light:'night',drift:1.2},{id:'alfinal',a:767,b:901,light:'warm',drift:1.6}];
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
cam('alhook',0,157,0,5.35,12.3,-0.05,4.05,-1.0,52);
cam('altranslate',158,244,60,5.35,12.3,59.95,4.05,-1.0,52);
cam('alnotes',245,373,120,5.35,12.3,119.95,4.05,-1.0,52);
cam('alnoteg',374,484,180,5.35,12.3,179.95,4.05,-1.0,52);
cam('alfirst',485,578,0,5.35,72.3,-0.05,4.05,59.0,52);
cam('alletters',579,655,60,5.35,72.3,59.95,4.05,59.0,52);
cam('alunfinished',656,766,120,5.35,72.3,119.95,4.05,59.0,52);
cam('alfinal',767,901,180,5.35,72.3,179.95,4.05,59.0,52);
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
case 'alhook':{
 put('alAda',11,{L:'reach',R:'reach',lift:tap,expr:'calm',headTilt:-6,tilt:-3},[-2.38,DECK+0.05,1.0],{s:1.54});
 put('alBabbage',12,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:6,tilt:3},[2.4,DECK+0.05,1.0],{s:1.52});
 break;}
case 'altranslate':{
 put('alAda',21,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-2},[60-2.38,DECK+0.05,1.05],{s:1.56});
 put('alClerk',22,{L:'belly',R:'reach',lift:tap,expr:'calm',headTilt:6,tilt:3},[60+2.4,DECK+0.05,1.0],{s:1.5});
 break;}
case 'alnotes':{
 put('alAdaTeal',31,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:-5,tilt:-2},[120-2.38,DECK+0.05,1.05],{s:1.56});
 put('alWoman',32,{L:'belly',R:'reach',lift:tap,expr:'calm',headTilt:6,tilt:3},[120+2.4,DECK+0.05,1.0],{s:1.5});
 break;}
case 'alnoteg':{
 put('alAda',41,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:-3},[180-2.38,DECK+0.05,1.05],{s:1.56});
 put('alBabbage',42,{L:'belly',R:'reach',lift:tap,expr:'calm',headTilt:7,tilt:3},[180+2.4,DECK+0.05,1.0],{s:1.52});
 break;}
case 'alfirst':{
 put('alAdaTeal',51,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:-3},[-2.38,DECK+0.05,61.05],{s:1.54});
 put('alClerk',52,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:6,tilt:3},[2.4,DECK+0.05,60.9],{s:1.5});
 break;}
case 'alletters':{
 put('alAda',61,{L:'up',R:'reach',lift:wave,expr:'calm',headTilt:-6,tilt:-3},[60-2.38,DECK+0.05,61.05],{s:1.54});
 put('alWoman',62,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:6,tilt:3},[60+2.4,DECK+0.05,60.9],{s:1.5});
 break;}
case 'alunfinished':{
 put('alAda',71,{L:'belly',R:'belly',lift:0.32,expr:'sad',headTilt:9,tilt:2},[120-2.38,DECK+0.05,61.05],{s:1.54});
 put('alBabbage',72,{L:'belly',R:'belly',lift:0.32,expr:'sad',headTilt:9,tilt:-2},[120+2.4,DECK+0.05,60.9],{s:1.52});
 break;}
case 'alfinal':{
 put('alArchivist',81,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-6,tilt:-3},[180-2.38,DECK+0.05,61.05],{s:1.54});
 put('alWoman',82,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:6,tilt:3},[180+2.4,DECK+0.05,60.9],{s:1.5});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
