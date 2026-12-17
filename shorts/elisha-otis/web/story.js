// Elisha Otis 1852-1861. 936f 31.21s VO, 78 words. Living check CLEAR (d.8 Apr 1861).
// S1 hook 0-84 | S2 order 85-178 | S3 yonkers 179-293 | S4 crash 294-448 | S5 spring 449-519
// S6 cutaway 520-636 | S7 axe 637-703 | S8 stopped 704-779 | S9 calendar 780-869 | S10 skyline 870-935.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=936,DECK=2;
export const SHOTS=[
{id:'eohook',a:0,b:84,light:'day',drift:1.7},{id:'order',a:85,b:178,light:'day',drift:1.5},
{id:'yonkers',a:179,b:293,light:'day',drift:1.6},{id:'crash',a:294,b:448,light:'warm',drift:1.5},
{id:'spring',a:449,b:519,light:'warm',drift:1.3},{id:'cutaway',a:520,b:636,light:'warm',drift:1.4},
{id:'axe',a:637,b:703,light:'day',drift:1.6},{id:'stopped',a:704,b:779,light:'day',drift:1.7},
{id:'calendar',a:780,b:869,light:'night',drift:1.2},{id:'skyline',a:870,b:935,light:'dusk',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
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
// stations: hook(0,0) order(60,0) yonkers(120,0) crash(180,0) spring(0,60) cutaway(60,60)
// axe(120,60) stopped(180,60) calendar(0,120) skyline(60,120)
cam('eohook',0,84,0,6.15,12.6,-0.05,5.0,-0.8);
cam('order',85,178,60,6.05,12.2,59.95,4.9,-0.7);
cam('yonkers',179,293,120,6.0,12.8,119.95,4.85,-0.9);
cam('crash',294,448,180,6.05,12.4,179.95,4.85,-0.8);
cam('spring',449,519,0,5.8,71.6,-0.05,4.7,59.2);
cam('cutaway',520,636,60,6.0,72.2,59.95,4.85,59.0);
cam('axe',637,703,120,6.05,72.6,119.95,4.9,59.0);
cam('stopped',704,779,180,6.15,72.8,179.95,4.95,59.0);
cam('calendar',780,869,0,5.7,131.6,-0.05,4.65,119.4);
cam('skyline',870,935,60,6.5,135.4,59.95,5.35,118.8);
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
const crowd=(ox,oz,cheer)=>{const names=['eoCrowd1','eoCrowd2','eoCrowd3','eoCrowd4','eoCrowd5','eoCrowd6','eoCrowd7','eoCrowd8'];
 names.forEach((n,i)=>{const row=i<4?0:1,col=i%4;
  put(n,100+i,{L:cheer?'up':'cheek',R:'up',lift:q(0.45+0.3*Math.sin(f*(cheer?.6:.4)+i*1.7),2),
   expr:cheer?'neutral':'shock',headTilt:(i%2?6:-6),bob:q(cheer?Math.abs(Math.sin(f*.35+i))*0.06:0.02*Math.sin(f*.3+i),3)},
   [ox-2.7+col*1.8+(row?0.9:0),DECK,oz+2.6-row*1.5],{s:row?1.02:1.14});});};
switch(S.id){
case 'eohook':{
 const sway=q(Math.sin(f*.07)*0.06,3);
 put('otis',11,{L:'point',R:'up',lift:q(0.5+0.15*Math.sin(f*.4),2),expr:'neutral',headTilt:-5,bob:sway},[-0.15,DECK+3.62,0.15],{s:1.24,blob:false});
 crowd(0,0,false);
 break;}
case 'order':{
 const sway=q(Math.sin(f*.07)*0.06,3);
 put('otis',21,{L:'belly',R:'point',lift:q(0.45+0.12*Math.sin(f*.45),2),expr:'neutral',headTilt:5,bob:sway},[59.35,DECK+3.62,0.15],{s:1.26,blob:false});
 put('axeMan',22,{L:'up',R:'up',lift:q(0.35+0.45*smooth(clamp((u-0.15)/0.6)),2),expr:'shock',headTilt:-7},[62.55,DECK,1.15],{s:1.3});
 put('eoCrowd2',23,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:6},[56.9,DECK,2.3],{s:1.14});
 put('eoCrowd5',24,{L:'up',R:'cheek',lift:wave,expr:'shock',headTilt:-6},[57.9,DECK,1.0],{s:1.05});
 break;}
case 'yonkers':
 put('otisWork',31,{L:'belly',R:'point',lift:q(0.42+0.12*Math.sin(f*.45),2),expr:'neutral',headTilt:-5},[117.6,DECK,1.7],{s:1.3});
 put('eoWorker1',32,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:6},[121.7,DECK,1.5],{s:1.22});
 put('eoWorker2',33,{L:'cross',R:'cross',expr:'neutral',headTilt:-6},[122.65,DECK,0.1],{s:1.1});
 break;
case 'crash':{
 const leap=smooth(clamp((u-0.5)/0.22));
 put('eoWorker1',41,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:-8,tilt:q(-leap*7,1)},[177.1-leap*0.7,DECK,1.9],{s:1.28});
 put('eoWorker2',42,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:7,tilt:q(leap*7,1)},[182.9+leap*0.7,DECK,1.9],{s:1.28});
 put('eoWorker3',43,{L:'up',R:'cheek',lift:wave,expr:'shock',headTilt:-5},[182.55,DECK,0.2],{s:1.12});
 break;}
case 'spring':
 put('otisWork',51,{L:'belly',R:'point',lift:q(0.4+0.18*Math.sin(f*.55),2),expr:'neutral',headTilt:-7,tilt:q(3*Math.sin(f*.55),1)},[-2.6,DECK,60.9],{s:1.34});
 put('eoWorker3',52,{L:'cross',R:'cross',expr:'neutral',headTilt:6},[2.65,DECK,60.4],{s:1.16});
 break;
case 'cutaway':
 put('otisWork',61,{L:'belly',R:'point',lift:q(0.45+0.12*Math.sin(f*.45),2),expr:'shock',headTilt:-6},[57.05,DECK,60.9],{s:1.26});
 put('eoWorker1',62,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:6},[63.1,DECK,60.7],{s:1.18});
 break;
case 'axe':{
 const sway=q(Math.sin(f*.07)*0.05,3);
 put('otis',71,{L:'belly',R:'up',lift:q(0.5+0.12*Math.sin(f*.4),2),expr:'neutral',headTilt:-5,bob:sway},[119.5,DECK+3.62,60.15],{s:1.24,blob:false});
 put('axeMan',72,{L:'up',R:'up',lift:q(0.85-0.55*smooth(clamp((u-0.5)/0.25)),2),expr:'shock',headTilt:-7,tilt:q(-6*smooth(clamp((u-0.5)/0.25)),1)},[122.75,DECK,61.15],{s:1.3});
 put('eoCrowd4',73,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:6},[116.9,DECK,62.2],{s:1.14});
 put('eoCrowd7',74,{L:'up',R:'cheek',lift:wave,expr:'shock',headTilt:-6},[117.9,DECK,60.9],{s:1.06});
 break;}
case 'stopped':{
 const drop=smooth(clamp(u/0.22))*0.32, settle=q(Math.sin(clamp(u/0.5)*Math.PI*3)*(1-u)*0.05,3);
 put('otis',81,{L:'up',R:'up',lift:q(0.55+0.2*Math.sin(f*.5),2),expr:'neutral',headTilt:-4,bob:q(-drop+settle,3)},[179.85,DECK+3.62,60.15],{s:1.24,blob:false});
 crowd(180,60,true);
 break;}
case 'calendar':
 put('eoCrowd2',91,{L:'cheek',R:'belly',expr:'sad',headTilt:7},[-2.55,DECK,121.2],{s:1.26});
 put('eoCrowd5',92,{L:'belly',R:'belly',expr:'sad',headTilt:-6},[2.65,DECK,121.0],{s:1.22});
 break;
case 'skyline':{
 const rise=smooth(clamp((u-0.05)/0.85))*2.35;
 put('eoShop1',101,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:-5,bob:q(rise,3)},[59.35,DECK+1.55,117.65],{s:0.96,blob:false});
 put('eoShop2',102,{L:'up',R:'belly',lift:wave,expr:'neutral',headTilt:5,bob:q(rise,3)},[60.7,DECK+1.55,117.65],{s:0.96,blob:false});
 put('eoCrowd1',103,{L:'belly',R:'point',lift:q(0.45+0.12*Math.sin(f*.45),2),expr:'neutral',headTilt:-6},[57.0,DECK,121.6],{s:1.2});
 put('eoCrowd6',104,{L:'cheek',R:'up',lift:wave,expr:'neutral',headTilt:6},[63.2,DECK,121.6],{s:1.2});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
