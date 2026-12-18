// John "Babbacombe" Lee 1885-1945. 860f 28.67s VO, 79 words. Living check CLEAR (d.1945 aged 80).
// jlhook 0-87 | jltrap 88-174 | jlcourt 175-285 | jlvilla 286-347 | jltest 348-425
// jlwork 426-528 | jldoctor 529-629 | jlinvest 630-732 | jlcell 733-796 | jllecture 797-859.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=860,DECK=2;
export const SHOTS=[
{id:'jlhook',a:0,b:87,light:'day',drift:1.6},{id:'jltrap',a:88,b:174,light:'day',drift:1.5},
{id:'jlcourt',a:175,b:285,light:'day',drift:1.5},{id:'jlvilla',a:286,b:347,light:'night',drift:1.4},
{id:'jltest',a:348,b:425,light:'day',drift:1.5},{id:'jlwork',a:426,b:528,light:'day',drift:1.6},
{id:'jldoctor',a:529,b:629,light:'day',drift:1.5},{id:'jlinvest',a:630,b:732,light:'day',drift:1.5},
{id:'jlcell',a:733,b:796,light:'day',drift:1.5},{id:'jllecture',a:797,b:859,light:'warm',drift:1.4}];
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
// stations: jlhook(0,0) jltrap(60,0) jlcourt(120,0) jlvilla(180,0) jltest(0,60)
// jlwork(60,60) jldoctor(120,60) jlinvest(180,60) jlcell(0,120) jllecture(60,120).
cam('jlhook',0,87,0,5.3,10.9,-0.1,4.15,-0.6,50);
cam('jltrap',88,174,60,5.0,10.2,59.9,3.9,0.2,50);
cam('jlcourt',175,285,120,5.5,12.2,120.05,4.2,-0.9,52);
cam('jlvilla',286,347,180,5.3,11.2,179.9,4.1,-1.2,54);
cam('jltest',348,425,0,5.3,70.9,-0.1,4.15,59.4,50);
cam('jlwork',426,528,60,5.25,70.8,59.9,4.1,59.4,50);
cam('jldoctor',529,629,120,5.35,70.9,120.05,4.15,59.3,50);
cam('jlinvest',630,732,180,5.25,70.8,180.0,4.1,59.4,50);
cam('jlcell',733,796,0,5.35,130.9,0.0,4.15,119.3,50);
cam('jllecture',797,859,60,5.5,130.6,60.0,4.25,118.9,54);
CAMS.jllecture=[{f:797,pos:[60.4,5.35,129.2],look:[60.0,4.3,118.9],fov:53},
{f:859,pos:[59.6,5.7,131.8],look:[60.0,4.2,118.9],fov:54}];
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
const PY=DECK+1.55; // scaffold platform top
const pullLean=q(Math.sin(Math.min(1,((f%30)/30)*1.6)*Math.PI)*7,1);
switch(S.id){
case 'jlhook':
 put('lee',11,{L:'belly',R:'belly',expr:'sad',headTilt:6},[ -0.35,PY,-0.55],{s:1.34,blob:false});
 put('berry',12,{L:'reach',R:'reach',lift:0.35,expr:'stubborn',headTilt:-5,tilt:pullLean},[1.5,PY,0.35],{s:1.3,blob:false});
 put('jlGuard',13,{L:'cross',R:'cross',expr:'neutral',headTilt:4},[ -2.35,DECK,1.7],{s:1.18});
 put('jlDoctor',14,{L:'belly',R:'belly',expr:'calm',headTilt:-4},[2.35,DECK,1.9],{s:1.15});
 break;
case 'jltrap':
 put('lee',21,{L:'belly',R:'belly',expr:'shock',headTilt:q(Math.sin(f*.3)*5,1)},[59.8,PY,0.55],{s:1.42,blob:false});
 put('berry',22,{L:'reach',R:'reach',lift:0.4,expr:'shock',headTilt:-7,tilt:pullLean},[61.72,PY,1.25],{s:1.34,blob:false});
 put('jlGuard',23,{L:'cheek',R:'point',expr:'shock',headTilt:6},[57.9,DECK,1.9],{s:1.05});
 break;
case 'jlcourt':{
 put('jlJudge',31,{L:'write',R:'write',expr:'stubborn',headTilt:3},[120,DECK+1.55,-4.2],{s:1.22,blob:false});
 put('lee',32,{L:'belly',R:'belly',expr:'sad',headTilt:q(Math.sin(f*.22)*6,1)},[117.7,DECK+0.24,0.55],{s:1.26,blob:false});
 put('jlGuard',33,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[116.35,DECK,1.5],{s:1.14});
 const jurors=['eoCrowd1','eoCrowd3','eoCrowd5','eoCrowd8','eoCrowd2','eoCrowd6','eoCrowd4','eoCrowd7'];
 jurors.forEach((nm,i)=>{const row=Math.floor(i/4),col=i%4;
  put(nm,340+i,{L:'belly',R:'belly',expr:i%3?'neutral':'sad',headTilt:(i%2?6:-6)},
   [122.45-1.18+col*0.79,DECK+(row?0.55:1.0),-0.9+(row?0.35:-0.75)],{s:0.92,blob:false});});
 put('jlInvest',35,{L:'write',R:'write',expr:'neutral',headTilt:5},[118.5,DECK,2.95],{s:0.98});
 put('eoCrowd5',36,{L:'belly',R:'point',expr:'stubborn',headTilt:-5},[121.75,DECK,2.95],{s:0.98});
 break;}
case 'jlvilla':
 put('lee',41,{L:'belly',R:'belly',expr:'sad',headTilt:q(Math.sin(f*.55)*11,1)},[180.85,DECK,2.15],{s:1.48});
 put('jlGuard',42,{L:'point',R:'belly',expr:'neutral',headTilt:-5},[178.75,DECK,1.35],{s:1.22});
 put('eoCrowd4',43,{L:'cheek',R:'belly',expr:'sad',headTilt:6},[182.75,DECK,0.6],{s:1.14});
 break;
case 'jltest':
 put('berry',51,{L:'reach',R:'reach',lift:0.4,expr:'neutral',headTilt:-5,tilt:q(Math.sin(Math.min(1,((f%39)/39)*1.5)*Math.PI)*8,1)},[1.5,PY,60.35],{s:1.32,blob:false});
 put('jlGuard',52,{L:'point',R:'up',lift:wave,expr:'shock',headTilt:6},[-2.95,DECK,61.8],{s:1.05});
 put('eoWorker1',53,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[3.15,DECK,61.9],{s:1.02});
 break;
case 'jlwork':
 put('eoWorker1',61,{L:'reach',R:'reach',lift:q(0.3+0.16*Math.sin(f*.85),2),expr:'strain',headTilt:7,tilt:q(4+3*Math.sin(f*.85),1),bob:q(Math.abs(Math.sin(f*.85))*0.04,3)},[58.4,PY,60.45],{s:1.3,blob:false});
 put('eoWorker2',62,{L:'up',R:'up',lift:q(0.55+0.3*Math.sin((f%24)/24*Math.PI*2),2),expr:'strain',headTilt:-7,bob:q(Math.abs(Math.sin(f*.26))*0.05,3)},[61.65,PY,60.65],{s:1.3,blob:false});
 put('lee',63,{L:'belly',R:'belly',expr:'sad',headTilt:6},[58.15,DECK,62.05],{s:1.05});
 put('jlGuard',64,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[61.9,DECK,62.05],{s:1.05});
 put('berry',65,{L:'cross',R:'cross',expr:'stubborn',headTilt:4},[60.1,DECK,58.15],{s:1.0});
 break;
case 'jldoctor':{
 const dx=120.15+smooth(u)*1.15;
 put('jlDoctor',71,{L:'belly',R:'upHand',expr:'stubborn',headTilt:q(-6-smooth(u)*8,1)},[dx,DECK,61.95],{s:1.38});
 put('lee',72,{L:'belly',R:'belly',expr:'sad',headTilt:6},[117.95,DECK,61.35],{s:1.26});
 put('jlGuard',73,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[116.85,DECK,62.1],{s:1.02});
 put('berry',74,{L:'cheek',R:'belly',expr:'shock',headTilt:7},[122.85,DECK,61.25],{s:1.22});
 break;}
case 'jlinvest':
 put('jlInvest',81,{L:'point',R:'reach',lift:0.3,expr:'calm',headTilt:6},[177.9,DECK,61.85],{s:1.32});
 put('eoCrowd8',82,{L:'write',R:'write',expr:'neutral',headTilt:-5},[182.2,DECK,61.85],{s:1.28});
 put('berry',83,{L:'cross',R:'cross',expr:'stubborn',headTilt:4},[177.6,DECK,58.6],{s:1.1});
 break;
case 'jlcell':{
 const t=smooth(clamp((u-0.18)/0.72));
 put('leeMid',91,{L:'swing',R:'swing',sw:q(Math.sin(f*.42),2),expr:'calm',headTilt:4,bob:q(Math.abs(Math.sin(f*.42))*0.05,3)},
  [lerp(0,0.65,t),DECK,lerp(115.35,118.95,t)],{s:1.38});
 put('jlGuard',92,{L:'point',R:'up',lift:wave,expr:'neutral',headTilt:-5},[2.45,DECK,118.7],{s:1.1});
 put('eoCrowd8',93,{L:'cross',R:'cross',expr:'neutral',headTilt:5},[-2.45,DECK,118.3],{s:1.05});
 break;}
case 'jllecture':{
 put('leeOld',101,{L:'belly',R:Math.sin(f*.14)>0?'point':'upHand',expr:'calm',headTilt:q(Math.sin(f*.12)*5,1)},[59.05,DECK+0.7,116.55],{s:1.42,blob:false});
 const aud=['eoCrowd1','eoCrowd2','eoCrowd3','eoCrowd4','eoCrowd5','eoCrowd6','eoCrowd7','eoCrowd8'];
 aud.forEach((nm,i)=>{const row=Math.floor(i/4),col=i%4;
  put(nm,1020+i,{L:i%2?'up':'cheek',R:i%2?'cheek':'up',lift:wave,expr:'neutral',headTilt:(i%2?6:-6),
   bob:q(Math.abs(Math.sin(f*.35+i*1.4))*0.045,3)},
   [60-2.2+col*1.47+0.35,DECK,121.85+row*1.5],{s:1.06-row*0.05});});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
