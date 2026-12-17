// Charles Blondin 1859-1897. 920f 30.68s VO, 80 words. Living check CLEAR (d.22 Feb 1897).
// S1 cbhook 0-159 | S2 first 160-283 | S3 crowd 284-395 | S4 tricks 396-547
// S5 prince 548-669 | S6 leeds 670-795 | S7 calendar 796-859 | S8 kicker 860-919.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=920,DECK=2;
export const SHOTS=[
{id:'cbhook',a:0,b:159,light:'day',drift:1.7},{id:'first',a:160,b:283,light:'day',drift:1.5},
{id:'crowd',a:284,b:395,light:'day',drift:1.6},{id:'tricks',a:396,b:547,light:'warm',drift:1.5},
{id:'prince',a:548,b:669,light:'day',drift:1.4},{id:'leeds',a:670,b:795,light:'warm',drift:1.5},
{id:'calendar',a:796,b:859,light:'night',drift:1.2},{id:'kicker',a:860,b:919,light:'dusk',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=999,JAM_F=999;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.7,sunI:2.15,sky:'#c4d8ec',ground:'#8a7a62',fog:'#d8dcc8',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2},
warm:{...base,az:215,el:35,hemi:2.7,sun:'#ffb060',sunI:1.6,sky:'#c8b498',ground:'#6a5a48',fog:'#d8c8a8',skyTop:'#7a86a8',skyHor:'#f0d8a8',sat:1.07,vig:.26},
night:{...base,az:215,el:35,hemi:2.6,sun:'#ffb060',sunI:1.45,sky:'#8a7a68',ground:'#3e3228',fog:'#6a5a48',skyTop:'#2e3448',skyHor:'#7a6a58',sat:1.05,vig:.32},
dusk:{...base,az:100,el:26,hemi:2.6,sun:'#ffd8a8',sunI:1.9,sky:'#c8c4d8',ground:'#6a6258',fog:'#d8c8b8',skyTop:'#5a6aa8',skyHor:'#f0cfa4',sat:1.09,vig:.24}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=58)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.7],look:[lx,ly-.05,lz],fov:fov-1}];};
// stations: cbhook(0,0) first(60,0) crowd(120,0) tricks(180,0) prince(0,60)
// leeds(60,60) calendar(120,60) kicker(180,60). Rope/bank tops y=5.4, Leeds rope 4.7.
cam('cbhook',0,159,0,6.35,9.8,-0.05,5.15,-0.6);
cam('first',160,283,60,6.75,13.4,59.95,5.15,-1.0);
cam('crowd',284,395,120,6.6,12.9,119.95,5.15,-0.6);
cam('tricks',396,547,180,6.5,11.6,179.95,5.25,-0.6);
cam('prince',548,669,0,6.6,72.4,-0.05,5.2,59.4);
cam('leeds',670,795,60,5.8,72.0,59.95,4.55,59.4);
cam('calendar',796,859,120,5.45,70.8,119.95,4.35,59.4);
cam('kicker',860,919,180,6.7,74.6,179.95,5.0,59.0);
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
const RY=DECK+3.4; // rope / bank tops
const sway=q(Math.sin(f*.07)*0.05,3);
// crowd on both banks (<=8 visible), cheering or shocked
const bankCrowd=(ox,oz,cheer,n=8)=>{const names=['eoCrowd1','eoCrowd2','eoCrowd3','eoCrowd4','eoCrowd5','eoCrowd6','eoCrowd7','eoCrowd8'];
 names.slice(0,n).forEach((nm,i)=>{const sd=i%2?1:-1,row=Math.floor(i/2)%2;
  put(nm,200+i,{L:cheer?'up':'cheek',R:'up',lift:q(0.45+0.3*Math.sin(f*(cheer?.6:.4)+i*1.7),2),
   expr:cheer?'neutral':'shock',headTilt:(i%2?6:-6),bob:q(cheer?Math.abs(Math.sin(f*.35+i))*0.06:0.02*Math.sin(f*.3+i),3)},
   [ox+sd*(2.55+row*0.8),RY,oz+2.85-row*2.0],{s:row?1.02:1.16});});};
switch(S.id){
case 'cbhook':
 // sitting on rope: waist at rope, legs dangle; one hand to pan, other up balancing
 put('blondin',11,{L:'up',R:'point',lift:q(0.5+0.18*Math.sin(f*.5),2),expr:'neutral',headTilt:6,bob:sway,tilt:q(2.5*Math.sin(f*.09),1)},[-0.55,RY-0.98,0.3],{s:1.45,blob:false});
 bankCrowd(0,0,false,4);
 break;
case 'first':
 put('blondin',21,{L:'up',R:'up',lift:q(0.55+0.2*Math.sin(f*.45),2),expr:'neutral',headTilt:-4,bob:q(sway+Math.abs(Math.sin(f*.32))*0.05,3),tilt:q(3*Math.sin(f*.09),1)},[60+Math.sin(f*.02)*0.35,RY-0.14,0.12],{s:1.24,blob:false});
 bankCrowd(60,0,false,8);
 break;
case 'crowd':
 put('blondin',31,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:4,bob:sway,tilt:q(3*Math.sin(f*.09+1),1)},[120,RY-0.14,0.1],{s:1.18,blob:false});
 bankCrowd(120,0,true,8);
 break;
case 'tricks':{
 const step=q(Math.abs(Math.sin(f*.34))*0.05,3);
 if(u<0.36)put('blondinBlind',41,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:-5,bob:q(sway+step,3),tilt:q(3.5*Math.sin(f*.09),1)},[180,RY-0.14,0.12],{s:1.26,blob:false});
 else if(u<0.53)put('blondinSack',42,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:6,bob:q(sway+step*1.4,3),tilt:q(4.5*Math.sin(f*.11),1)},[180,RY-0.14,0.12],{s:1.26,blob:false});
 else if(u<0.71)put('blondin',43,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:-4,bob:q(sway+step,3),tilt:q(3*Math.sin(f*.09),1)},[180,RY+1.12,0.12],{s:1.26,blob:false});
 else put('blondin',44,{L:'reach',R:'reach',lift:q(0.45+0.15*Math.sin(f*.4),2),expr:'neutral',headTilt:5,bob:q(sway+step,3),tilt:q(2.5*Math.sin(f*.09),1)},[180-0.35,RY-0.14,0.12],{s:1.26,blob:false});
 bankCrowd(180,0,true,6);
 break;}
case 'prince':{
 put('blondin',51,{L:'belly',R:'point',lift:q(0.5+0.14*Math.sin(f*.45),2),expr:'neutral',headTilt:7,bob:sway,tilt:q(2.5*Math.sin(f*.09),1)},[-0.9,RY-0.14,60.12],{s:1.34,blob:false});
 const shake=u>0.55?q(Math.sin(f*.55)*11,1):q(Math.sin(f*.2)*3,1);
 put('princeWales',52,{L:'cross',R:'cross',expr:u>0.55?'stubborn':'neutral',headTilt:shake},[2.4,RY,61.7],{s:1.38});
 put('eoCrowd2',53,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:6},[3.95,RY,60.4],{s:1.08});
 put('eoCrowd5',54,{L:'up',R:'cheek',lift:wave,expr:'shock',headTilt:-6},[-3.85,RY,61.9],{s:1.12});
 put('eoCrowd7',55,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:5},[-3.6,RY,60.2],{s:1.0});
 break;}
case 'leeds':
 put('blondinOld',61,{L:'up',R:'up',lift:q(0.5+0.16*Math.sin(f*.4),2),expr:'neutral',headTilt:-4,bob:q(sway+Math.abs(Math.sin(f*.3))*0.04,3),tilt:q(3*Math.sin(f*.09),1)},[60,DECK+2.58,60.12],{s:1.42,blob:false});
 put('eoCrowd3',62,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6},[58.15,DECK,65.3],{s:1.2});
 put('eoCrowd6',63,{L:'up',R:'cheek',lift:wave,expr:'neutral',headTilt:-6},[61.85,DECK,65.3],{s:1.2});
 put('eoCrowd1',64,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:5},[63.9,DECK+0.55,63.4],{s:1.05});
 put('eoCrowd4',65,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:-5},[56.15,DECK+0.55,63.4],{s:1.05});
 break;
case 'calendar':
 put('eoCrowd2',71,{L:'cheek',R:'belly',expr:'sad',headTilt:7},[120-2.3,DECK,61.2],{s:1.26});
 put('eoCrowd5',72,{L:'belly',R:'belly',expr:'sad',headTilt:-6},[120+2.4,DECK,61.0],{s:1.22});
 break;
case 'kicker':
 break;
default:break;}
return out;};
export const fxAt=()=>[];
