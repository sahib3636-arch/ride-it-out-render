// Matthew Webb 1875-1883. 837f 27.90s VO, 80 words. Living check CLEAR (d.24 July 1883).
// S1 hook 0-65 | S2 gorge2 66-134 | S3 dover 135-272 | S4 night 273-344
// S5 calais 345-448 | S6 niagara 449-612 | S7 warn 613-674
// S8 wave 675-776 (spiral swap at f737) | S9 kicker 777-836.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=837,DECK=2;
export const SHOTS=[
{id:'mwhook',a:0,b:65,light:'day',drift:1.7},{id:'gorge2',a:66,b:134,light:'day',drift:1.5},
{id:'dover',a:135,b:272,light:'day',drift:1.6},{id:'night',a:273,b:344,light:'night',drift:1.4},
{id:'calais',a:345,b:448,light:'warm',drift:1.6},{id:'niagara',a:449,b:612,light:'day',drift:1.5},
{id:'warn',a:613,b:674,light:'day',drift:1.4},{id:'wave',a:675,b:776,light:'day',drift:1.5},
{id:'kicker',a:777,b:836,light:'dusk',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[8];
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
// stations: hook(0,0) gorge2(60,0) dover(120,0) night(180,0) calais(0,60)
// niagara(60,60) warn(60,120) wave(120,60) spiral(180,60) kicker(240,60).
// SEA_Y=2, BANK_Y=6.6. Camera z includes station z-offset.
cam('mwhook',0,65,0,5.4,10.9,-0.05,3.55,-0.6);
cam('gorge2',66,134,60,8.0,13.8,59.95,4.7,-1.2);
cam('dover',135,272,120,6.4,12.6,120.25,4.3,-0.6);
cam('night',273,344,180,5.4,10.9,179.95,3.55,-0.6);
cam('calais',345,448,0,5.5,70.4,-0.05,3.7,59.2);
cam('niagara',449,612,60,8.0,73.8,59.95,4.8,58.8);
cam('warn',613,674,60,7.8,133.2,59.95,5.0,118.8);
cam('wave',675,776,120,8.0,73.8,119.95,4.8,58.8);
cam('kicker',777,836,240,7.7,73.8,239.95,4.9,58.8);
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
const SY=DECK,BY=DECK+4.6;
const bobW=q(Math.sin(f*.13)*0.09,3);
// breaststroke cycle: arms reach forward then sweep to belly
const stroke=Math.sin(f*.34)>0?{L:'reach',R:'reach'}:{L:'belly',R:'belly'};
const deckLocals=(ox,oz,mode,s=1.05)=>{const names=['eoCrowd1','eoCrowd5','eoCrowd3','eoCrowd8'];
 names.forEach((nm,i)=>{const sd=i%2?1:-1,row=Math.floor(i/2);
  const shake=mode==='warn'?q(Math.sin(f*.5+i*1.4)*10,1):(i%2?6:-6);
  put(nm,300+i,mode==='warn'
   ?{L:i%2?'cross':'point',R:i%2?'point':'cross',expr:'stubborn',headTilt:shake,bob:q(0.02*Math.sin(f*.3+i),3)}
   :mode==='sad'
   ?{L:'belly',R:'belly',expr:'sad',headTilt:shake}
   :{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:shake,bob:q(0.02*Math.sin(f*.3+i),3)},
   [ox+sd*(2.72-row*0.82),BY,oz+2.6-row*1.5],{s:s-row*0.12});});};
switch(S.id){
case 'mwhook':
 put('webb',11,{...stroke,lift:q(0.5+0.18*Math.sin(f*.5),2),expr:'neutral',headTilt:5,bob:bobW,tilt:q(2.5*Math.sin(f*.11),1)},[-0.1,SY-1.02,0.7],{s:1.5,blob:false});
 put('sailorA',12,{L:'point',R:'up',lift:wave,expr:'neutral',headTilt:-5,bob:q(Math.sin(f*.09)*0.1,3)},[2.55,SY+1.02,-2.35],{s:1.02,blob:false});
 put('sailorB',13,{L:'belly',R:'belly',expr:'neutral',headTilt:6,bob:q(Math.sin(f*.09+1)*0.1,3)},[3.85,SY+1.02,-2.95],{s:0.95,blob:false});
 break;
case 'gorge2':
 put('webb',21,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:-6,bob:q(Math.sin(f*.2)*0.12,3),tilt:q(6*Math.sin(f*.17),1)},[60.4,SY-0.62,-2.2],{s:0.88,blob:false});
 deckLocals(60,0,'shock',1.0);
 break;
case 'dover':{
 // dive arc: pier edge -> water, first 55% of shot, then swimming
 const du=clamp(u/0.55),dx=lerp(120.15,121.65,smooth(du)),
  dy=du<1?lerp(SY+2.82,SY-1.0,du*du)+Math.sin(du*Math.PI)*0.55:SY-1.0+bobW;
 put('webb',31,du<1?{L:'up',R:'up',lift:0.7,expr:'neutral',headTilt:8,tilt:q(du*38,1)}
  :{...stroke,expr:'neutral',headTilt:5,bob:bobW,tilt:q(2.5*Math.sin(f*.11),1)},
  [dx,dy,0.85],{s:1.42,blob:false});
 put('eoCrowd1',32,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6,bob:q(Math.abs(Math.sin(f*.35))*0.06,3)},[115.6,SY+2.85,0.1],{s:1.05});
 put('eoCrowd3',33,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:-6},[116.8,SY+2.85,-0.35],{s:1.0});
 put('eoCrowd5',34,{L:'up',R:'cheek',lift:wave,expr:'neutral',headTilt:5,bob:q(Math.abs(Math.sin(f*.35+2))*0.06,3)},[117.9,SY+2.85,0.15],{s:1.08});
 put('sailorA',35,{L:'point',R:'belly',expr:'neutral',headTilt:-5,bob:q(Math.sin(f*.09)*0.1,3)},[123.8,SY+0.95,-3.15],{s:0.95,blob:false});
 break;}
case 'night':
 put('webb',41,{...stroke,expr:'shock',headTilt:-7,bob:bobW,tilt:q(3.5*Math.sin(f*.13),1)},[179.85,SY-1.02,0.7],{s:1.5,blob:false});
 put('sailorA',42,{L:'point',R:'up',lift:wave,expr:'shock',headTilt:6,bob:q(Math.sin(f*.09)*0.1,3)},[182.75,SY+1.02,-2.35],{s:1.02,blob:false});
 put('sailorB',43,{L:'belly',R:'belly',expr:'neutral',headTilt:-6,bob:q(Math.sin(f*.09+1)*0.1,3)},[184.05,SY+1.02,-2.95],{s:0.95,blob:false});
 break;
case 'calais':
 put('webb',51,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:5,bob:q(Math.abs(Math.sin(f*.3))*0.07,3)},[0,SY-0.55,61.7],{s:1.48,blob:false});
 put('eoCrowd2',52,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6,bob:q(Math.abs(Math.sin(f*.35))*0.07,3)},[-1.9,SY+0.55,62.6],{s:1.05});
 put('eoCrowd6',53,{L:'up',R:'cheek',lift:wave,expr:'neutral',headTilt:-6,bob:q(Math.abs(Math.sin(f*.35+1.5))*0.07,3)},[1.9,SY+0.55,62.6],{s:1.05});
 put('eoCrowd1',54,{L:'cheek',R:'up',lift:wave,expr:'shock',headTilt:5},[-2.95,SY+0.55,62.2],{s:0.98});
 put('eoCrowd4',55,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:-5,bob:q(Math.abs(Math.sin(f*.35+3))*0.07,3)},[2.95,SY+0.55,62.2],{s:0.98});
 put('sailorA',56,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:6,bob:q(Math.sin(f*.09)*0.1,3)},[2.9,SY+0.95,56.95],{s:0.95,blob:false});
 break;
case 'niagara':
 put('webb',61,{L:'up',R:'up',lift:wave,expr:'neutral',headTilt:5,bob:q(Math.abs(Math.sin(f*.32))*0.05,3)},[60,SY+1.12,60.6],{s:1.36,blob:false});
 deckLocals(60,60,'warn',1.05);
 break;
case 'warn':
 put('webb',71,{L:'belly',R:'belly',expr:'stubborn',headTilt:q(Math.sin(f*.2)*4,1),bob:q(0.02*Math.sin(f*.3),3)},[60,SY+1.05,120.6],{s:1.22,blob:false});
 deckLocals(60,120,'warn',1.28);
 break;
case 'wave':
 if(f<737)put('webb',81,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:-8,bob:q(Math.sin(f*.22)*0.13,3),tilt:q(7*Math.sin(f*.19),1)},[119.45,SY-0.45,60.5],{s:1.25,blob:false});
 deckLocals(120,60,'shock',1.0);
 break;
case 'kicker':
 put('sailorA',91,{L:'belly',R:'belly',expr:'sad',headTilt:7,bob:q(Math.sin(f*.09)*0.1,3)},[237.8,SY+0.92,57.6],{s:1.05,blob:false});
 deckLocals(240,60,'sad',1.02);
 break;
default:break;}
return out;};
export const fxAt=()=>[];
