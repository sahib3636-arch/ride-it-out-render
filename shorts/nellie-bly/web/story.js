// Nellie Bly 1889-90. 871f 29.04s VO, 80 words. Living check CLEAR (Bly d.1922, Bisland d.1929, Verne d.1905).
// nbhk 0-101 | nbhob 102-206 | nbcal 207-285 | nbbis 286-386 | nbami 387-449
// nbsin 450-513 | nbpac 514-584 | nbtrain 585-663 | nbjersey 664-774 | nblast 775-870.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=871,DECK=2;
export const SHOTS=[
{id:'nbhk',a:0,b:101,light:'day',drift:1.6},{id:'nbhob',a:102,b:206,light:'day',drift:1.5},
{id:'nbcal',a:207,b:285,light:'day',drift:1.5},{id:'nbbis',a:286,b:386,light:'day',drift:1.5},
{id:'nbami',a:387,b:449,light:'warm',drift:1.4},{id:'nbsin',a:450,b:513,light:'day',drift:1.6},
{id:'nbpac',a:514,b:584,light:'dusk',drift:1.6},{id:'nbtrain',a:585,b:663,light:'day',drift:1.5},
{id:'nbjersey',a:664,b:774,light:'day',drift:1.5},{id:'nblast',a:775,b:870,light:'warm',drift:1.4}];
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
// stations: nbhk(0,0) nbhob(60,0) nbcal(120,0) nbbis(180,0) nbami(0,60)
// nbsin(60,60) nbpac(120,60) nbtrain(180,60) nbjersey(0,120) nblast(60,120).
cam('nbhk',0,101,0,5.05,10.7,-0.1,3.95,-0.6,50);
cam('nbhob',102,206,60,5.25,11.2,59.9,4.15,-1.2,52);
cam('nbcal',207,285,120,5.05,10.7,120.0,4.0,-0.7,50);
cam('nbbis',286,386,180,5.4,11.8,179.9,4.25,-1.0,52);
cam('nbami',387,449,0,5.05,70.7,0.05,3.95,59.3,50);
cam('nbsin',450,513,60,5.4,71.6,59.95,4.25,58.9,52);
cam('nbpac',514,584,120,5.4,71.8,119.95,4.3,58.8,52);
cam('nbtrain',585,663,180,5.3,72.4,180.0,4.15,58.9,54);
cam('nbjersey',664,774,0,5.5,132.0,0.0,4.35,118.9,53);
CAMS.nblast=[{f:775,pos:[60.4,5.35,129.4],look:[60.0,4.3,118.9],fov:52},
{f:870,pos:[59.6,5.75,132.2],look:[60.0,4.2,118.9],fov:54}];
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
switch(S.id){
case 'nbhk':{
 const shock=u>0.45;
 put('bly',11,{L:'cheek',R:shock?'up':'belly',lift:shock?wave:0,expr:shock?'shock':'neutral',
  headTilt:q(shock?Math.sin(f*.4)*6:5,1)},[-0.8,DECK,1.25],{s:1.4});
 put('nbClerk',12,{L:'reach',R:'point',lift:0.3,expr:'neutral',headTilt:-5},[1.7,DECK,-0.75],{s:1.28,blob:false});
 put('nbCrowd1',13,{L:'belly',R:'belly',expr:'neutral',headTilt:4},[-2.6,DECK,0.1],{s:1.1});
 put('nbCrowd2',14,{L:'cheek',R:'belly',expr:'shock',headTilt:-6},[2.85,DECK,1.55],{s:1.08});
 break;}
case 'nbhob':{
 const t=smooth(clamp((u-0.08)/0.8));
 put('bly',21,{L:'swing',R:'swing',sw:q(Math.sin(f*.42),2),expr:'calm',headTilt:4,
  bob:q(Math.abs(Math.sin(f*.42))*0.05,3)},
  [lerp(58.55,60.45,t),lerp(DECK,DECK+1.95,t),lerp(2.35,-1.0,t)],{s:1.3,blob:false});
 put('nbCrowd1',22,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6,bob:q(Math.abs(Math.sin(f*.35))*0.045,3)},[57.45,DECK,1.9],{s:1.14});
 put('nbCrowd2',23,{L:'up',R:'cheek',lift:wave,expr:'neutral',headTilt:-6,bob:q(Math.abs(Math.sin(f*.35+1.4))*0.045,3)},[62.65,DECK,1.9],{s:1.12});
 put('sailorA',24,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[62.35,DECK,0.55],{s:1.08});
 put('nbCrowd3',25,{L:'belly',R:'point',expr:'neutral',headTilt:5},[57.75,DECK,0.45],{s:1.05});
 break;}
case 'nbcal':
 put('fogg',31,{L:'belly',R:'point',lift:0.35,expr:'stubborn',headTilt:q(Math.sin(f*.18)*5,1)},[118.35,DECK,0.55],{s:1.4});
 put('bly',32,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-5},[121.05,DECK,1.55],{s:1.46});
 put('nbCrowd3',33,{L:'write',R:'write',expr:'neutral',headTilt:5},[122.95,DECK,0.35],{s:1.02});
 break;
case 'nbbis':{
 const t=smooth(clamp((u-0.22)/0.72));
 put('bisland',41,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:-5,
  bob:q(Math.abs(Math.sin(f*.3))*0.04,3)},
  [180.75-t*3.4,DECK+0.55,-0.55],{s:1.34,blob:false});
 put('nbClerk',42,{L:'point',R:'up',lift:wave,expr:'neutral',headTilt:5},[182.7,DECK+0.55,1.35],{s:1.14,blob:false});
 put('nbCrowd2',43,{L:'up',R:'cheek',lift:wave,expr:'neutral',headTilt:-6,bob:q(Math.abs(Math.sin(f*.35+1))*0.045,3)},[177.55,DECK+0.55,1.5],{s:1.08,blob:false});
 put('nbCrowd1',44,{L:'cross',R:'cross',expr:'neutral',headTilt:4},[182.95,DECK+0.55,-0.35],{s:1.05,blob:false});
 break;}
case 'nbami':
 put('bly',51,{L:'belly',R:'reach',lift:0.32,expr:'calm',headTilt:5},[-0.62,DECK,61.05],{s:1.42});
 put('verne',52,{L:'reach',R:'belly',lift:0.32,expr:'calm',headTilt:q(Math.sin(f*.2)*5-4,1)},[0.85,DECK,60.95],{s:1.42});
 put('nbCrowd4',53,{L:'belly',R:'belly',expr:'neutral',headTilt:6},[-2.95,DECK,60.35],{s:1.02});
 put('nbCrowd3',54,{L:'cheek',R:'belly',expr:'neutral',headTilt:-5},[3.15,DECK,60.45],{s:1.0});
 break;
case 'nbsin':
 put('bly',61,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:q(Math.sin(f*.25)*5,1)},[59.75,DECK,61.2],{s:1.44});
 put('nbCrowd1',62,{L:'point',R:'belly',expr:'neutral',headTilt:-5},[62.45,DECK,60.9],{s:1.14});
 put('nbCrowd2',63,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:6},[57.15,DECK,61.05],{s:1.1});
 put('nbCrowd4',64,{L:'belly',R:'belly',expr:'neutral',headTilt:-4},[63.1,DECK,61.7],{s:1.0});
 break;
case 'nbpac':{
 const sway=q(Math.sin(f*.11)*7,1);
 put('bly',71,{L:'up',R:'cheek',lift:0.75,expr:'shock',headTilt:sway,tilt:sway,
  bob:q(Math.sin(f*.09)*0.07,3)},[119.85,DECK,61.35],{s:1.44});
 put('sailorA',72,{L:'reach',R:'reach',lift:0.3,expr:'strain',headTilt:-7,tilt:q(Math.sin(f*.11+1.5)*6,1)},[117.75,DECK,60.95],{s:1.16});
 put('sailorB',73,{L:'reach',R:'reach',lift:0.3,expr:'strain',headTilt:7,tilt:q(Math.sin(f*.11+3)*6,1)},[122.25,DECK,61.0],{s:1.14});
 break;}
case 'nbtrain':
 put('bly',81,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:q(Math.sin(f*.22)*5,1),
  bob:q(Math.abs(Math.sin(f*.55))*0.035,3)},[182.2,DECK+1.3,59.95],{s:1.22,blob:false});
 put('nbClerk',82,{L:'point',R:'belly',expr:'neutral',headTilt:-5},[177.15,DECK,62.3],{s:1.05});
 put('nbCrowd1',83,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6,bob:q(Math.abs(Math.sin(f*.35))*0.045,3)},[184.15,DECK,62.45],{s:1.02});
 break;
case 'nbjersey':{
 const t=smooth(clamp((u-0.1)/0.7));
 put('bly',91,{L:'swing',R:'up',sw:q(Math.sin(f*.4),2),lift:wave,expr:'calm',headTilt:4,
  bob:q(Math.abs(Math.sin(f*.4))*0.05,3)},
  [lerp(0.1,0,t),DECK+0.55,lerp(120.55,121.8,t)],{s:1.42,blob:false});
 const crowd=['nbCrowd1','nbCrowd2','eoCrowd1','eoCrowd2','nbCrowd3','eoCrowd6','nbCrowd4','eoCrowd8'];
 crowd.forEach((nm,i)=>{const row=Math.floor(i/4),col=i%4;
  put(nm,920+i,{L:i%2?'up':'cheek',R:i%2?'cheek':'up',lift:wave,expr:'neutral',
   headTilt:(i%2?6:-6),bob:q(Math.abs(Math.sin(f*.38+i*1.3))*0.05,3)},
   [[-2.95,-1.5,1.5,2.95][col]+(row?0.4:-0.15),DECK+0.55,122.05+row*0.95],{s:1.06-row*0.06,blob:false});});
 put('nbClerk',92,{L:'point',R:'up',lift:wave,expr:'neutral',headTilt:-5},[-3.85,DECK+0.55,120.7],{s:1.12,blob:false});
 put('sailorA',93,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:5},[3.95,DECK+0.55,120.75],{s:1.1,blob:false});
 break;}
case 'nblast':{
 put('bisland',101,{L:'belly',R:'cheek',expr:'sad',headTilt:q(Math.sin(f*.3)*6,1)},[59.85,DECK+0.55,121.15],{s:1.42,blob:false});
 put('nbCrowd2',102,{L:'cheek',R:'up',lift:wave,expr:'neutral',headTilt:-6,bob:q(Math.abs(Math.sin(f*.32))*0.04,3)},[57.65,DECK+0.55,121.5],{s:1.08,blob:false});
 put('nbCrowd1',103,{L:'cross',R:'cross',expr:'neutral',headTilt:5},[62.4,DECK+0.55,121.35],{s:1.08,blob:false});
 put('nbClerk',104,{L:'belly',R:'point',expr:'neutral',headTilt:-4},[61.95,DECK+0.55,120.35],{s:1.02,blob:false});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
