// Cliff Young 1983. 970f 32.32s VO, 81 words. Living check CLEAR (Young d.2003).
// cystart 0-143 | cymap 144-290 | cyboots 291-380 | cynight 381-485 | cywake 486-610
// cyfarm 611-715 | cyfinish 716-790 | cyprize 791-875 | cymemorial 876-969.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=970,DECK=2;
export const SHOTS=[
{id:'cystart',a:0,b:143,light:'day',drift:1.6},{id:'cymap',a:144,b:290,light:'day',drift:1.6},
{id:'cyboots',a:291,b:380,light:'day',drift:1.5},{id:'cynight',a:381,b:485,light:'night',drift:1.4},
{id:'cywake',a:486,b:610,light:'night',drift:1.6},{id:'cyfarm',a:611,b:715,light:'warm',drift:1.5},
{id:'cyfinish',a:716,b:790,light:'day',drift:1.7},{id:'cyprize',a:791,b:875,light:'day',drift:1.5},
{id:'cymemorial',a:876,b:969,light:'warm',drift:1.4}];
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
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=52)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.7],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('cystart',0,143,0,4.95,12.4,-0.05,3.72,-1.0,52);
cam('cymap',144,290,60,4.95,12.6,59.95,3.72,-1.1,52);
cam('cyboots',291,380,120,4.8,11.6,119.95,3.6,-0.8,52);
cam('cynight',381,485,180,4.95,12.4,179.95,3.72,-1.0,52);
cam('cywake',486,610,0,4.95,72.4,0.0,3.72,58.9,52);
cam('cyfarm',611,715,60,4.95,72.4,59.95,3.72,59.0,52);
cam('cyfinish',716,790,120,4.95,72.6,119.95,3.72,58.9,52);
cam('cyprize',791,875,180,4.95,72.4,179.95,3.72,59.0,52);
CAMS.cymemorial=[{f:876,pos:[0.5,4.95,132.6],look:[0.0,3.85,118.9],fov:52},
{f:969,pos:[-0.4,5.3,134.6],look:[0.0,3.72,118.9],fov:54}];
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
const bob=q(Math.sin(f*.1)*0.06,3);

const PROS=['cyPro1','cyPro2','cyPro3','cyPro4'];
const shuffle=(seed,ph=0)=>({walk:true,step:q(((f+ph)%34)/34,3),
 L:'swing',R:'swing',sw:q(Math.sin(f*.37+ph),2),
 bob:q(Math.abs(Math.sin(f*.37+ph))*.05,3)});
switch(S.id){
case 'cystart':{
 const t=smooth(clamp(u*1.15));
 put('cliff',11,{...shuffle(11),expr:'stubborn',headTilt:4,tilt:3},[lerp(-0.15,0.35,t),DECK,1.35],{s:1.42});
 put('cyPro1',12,{L:'up',R:'reach',lift:wave,expr:'shock',headTilt:shake},[-1.85,DECK,1.15],{s:1.3});
 put('cyPro2',13,{L:'reach',R:'up',lift:wave,expr:'stubborn',headTilt:-shake},[1.9,DECK,1.15],{s:1.3});
 put('cyPro3',14,{L:'cross',R:'cross',expr:'shock',headTilt:q(Math.sin(f*.5+2)*9,1)},[-2.85,DECK,0.15],{s:1.14});
 put('cyPro4',15,{L:'belly',R:'point',lift:0.35,expr:'neutral',headTilt:-5},[2.85,DECK,0.15],{s:1.14});
 put('cyOff',16,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:5},[-3.15,DECK,-1.15],{s:1.05});
 put('cyCrowd1',17,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:-6},[3.15,DECK,-1.15],{s:1.05});
 break;}
case 'cymap':{
 const t=smooth(clamp((u-0.04)/0.9));
 put('cliff',21,{...shuffle(21),expr:'stubborn',headTilt:5,tilt:4},[lerp(57.9,62.1,t),DECK,1.55],{s:1.4});
 put('cyPro1',22,{...shuffle(22,9),expr:'strain',headTilt:-5},[lerp(56.9,60.4,t),DECK,0.35],{s:1.18});
 put('cyPro2',23,{...shuffle(23,18),expr:'strain',headTilt:6},[lerp(63.2,59.6,t),DECK,0.1],{s:1.16});
 break;}
case 'cyboots':{
 put('cliff',31,{L:'point',R:'belly',lift:0.45,expr:'calm',headTilt:6},[119.15,DECK,0.95],{s:1.42});
 put('cyPro1',32,{L:'cheek',R:'point',lift:0.4,expr:'shock',headTilt:shake},[121.05,DECK,0.95],{s:1.3});
 put('cyOff',33,{L:'reach',R:'reach',lift:0.5,expr:'calm',headTilt:-5},[117.55,DECK,0.35],{s:1.16});
 put('cyCrowd2',34,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:5},[122.0,DECK,0.2],{s:1.1});
 break;}
case 'cynight':{
 const nod=q(Math.sin(f*.16)*7,1);
 put('cyPro1',41,{L:'cheek',R:'belly',expr:'tired',headTilt:nod,tilt:4},[177.55,DECK+0.12,0.35],{s:1.12});
 put('cyPro2',42,{L:'belly',R:'cheek',expr:'tired',headTilt:-nod,tilt:-4},[180.1,DECK+0.12,-0.25],{s:1.12});
 put('cyPro3',43,{L:'cross',R:'cross',expr:'tired',headTilt:q(Math.sin(f*.14+2)*7,1),tilt:3},[182.55,DECK+0.12,0.35],{s:1.12});
 break;}
case 'cywake':{
 const t=smooth(clamp((u-0.03)/0.92));
 put('cliff',51,{...shuffle(51),expr:'shock',headTilt:7,tilt:4},[lerp(-2.7,2.75,t),DECK,1.85],{s:1.42});
 const nod=q(Math.sin(f*.15)*6,1);
 put('cyPro2',52,{L:'cheek',R:'belly',expr:'tired',headTilt:nod,tilt:4},[-3.1,DECK+0.12,59.95],{s:1.1});
 put('cyPro1',53,{L:'belly',R:'cheek',expr:'tired',headTilt:-nod,tilt:-4},[0.4,DECK+0.12,59.55],{s:1.1});
 put('cyPro3',54,{L:'cross',R:'cross',expr:'tired',headTilt:q(Math.sin(f*.13+2)*6,1)},[3.4,DECK+0.12,59.95],{s:1.1});
 break;}
case 'cyfarm':{
 const t=smooth(clamp((u-0.03)/0.9));
 put('cliff',61,{...shuffle(61),expr:'stubborn',headTilt:5,tilt:4},[lerp(58.2,61.8,t),DECK+0,61.35],{s:1.4});
 put('cyCrowd2',62,{L:'point',R:'belly',lift:0.4,expr:'calm',headTilt:-6},[56.9,DECK,60.7],{s:1.08});
 break;}
case 'cyfinish':{
 const t=smooth(clamp((u-0.02)/0.9));
 put('cliff',71,{...shuffle(71),expr:'strain',headTilt:6,tilt:5},[lerp(117.6,121.9,t),DECK,61.15],{s:1.44});
 put('cyCrowd1',72,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:-6},[117.15,DECK,59.9],{s:1.14});
 put('cyCrowd3',73,{L:'up',R:'reach',lift:wave,expr:'calm',headTilt:6},[122.85,DECK,59.9],{s:1.14});
 put('cyOff',74,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:5},[118.2,DECK,59.35],{s:1.05});
 put('cyCrowd2',75,{L:'reach',R:'up',lift:wave,expr:'calm',headTilt:-5},[121.9,DECK,59.35],{s:1.05});
 break;}
case 'cyprize':{
 put('cliff',81,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:5},[178.55,DECK+1.62,60.95],{s:1.38});
 put('cyPro1',82,{L:'reach',R:'reach',lift:0.5,expr:'shock',headTilt:-6},[181.35,DECK+0.55,60.95],{s:1.26});
 put('cyPro2',83,{L:'up',R:'reach',lift:wave,expr:'calm',headTilt:6},[182.35,DECK,60.6],{s:1.16});
 put('cyOff',84,{L:'belly',R:'point',lift:0.4,expr:'calm',headTilt:-5},[177.6,DECK,60.6],{s:1.14});
 put('cyCrowd1',85,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:6},[176.7,DECK,59.9],{s:1.05});
 put('cyCrowd3',86,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:-6},[183.4,DECK,59.9],{s:1.05});
 break;}
case 'cymemorial':{
 put('cyCrowd1',91,{L:'belly',R:'point',lift:0.45,expr:'calm',headTilt:-6},[-2.35,DECK,122.15],{s:1.26});
 put('cyCrowd2',92,{L:'cheek',R:'belly',expr:'neutral',headTilt:5},[-1.35,DECK,122.5],{s:1.22});
 put('cyCrowd3',93,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:6},[1.95,DECK,122.35],{s:1.24});
 put('cyOff',94,{L:'cross',R:'cross',expr:'calm',headTilt:q(Math.sin(f*.4)*6,1)},[2.95,DECK,121.9],{s:1.12});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
