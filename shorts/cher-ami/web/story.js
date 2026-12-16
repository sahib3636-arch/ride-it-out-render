// Cher Ami, Argonne Oct 1918. 865f 28.83s VO, 79 words. Living check CLEAR (d.1919).
// S1 fly 0-134 | S2 ravine 135-284 | S3 shells 285-374 | S4 write 375-479
// S5 tube 480-554 | S6 mapflight 555-644 | S7 relief 645-719 | S8 medal 720-784 | S9 museum 785-864.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=865,DECK=2;
export const SHOTS=[
{id:'fly',a:0,b:134,light:'dawn',drift:1.8},{id:'ravine',a:135,b:284,light:'day',drift:1.6},
{id:'shells',a:285,b:374,light:'fire',drift:1.8},{id:'write',a:375,b:479,light:'night',drift:1.4},
{id:'tube',a:480,b:554,light:'dawn',drift:1.4},{id:'mapflight',a:555,b:644,light:'day',drift:1.8},
{id:'relief',a:645,b:719,light:'dawn',drift:1.6},{id:'medal',a:720,b:784,light:'day',drift:1.4},
{id:'museum',a:785,b:864,light:'day',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[8];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=900,JAM_F=900;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
dusk:{...base,az:115,el:26,hemi:2.3,sun:'#ffc890',sunI:1.75,sky:'#b8c4dc',ground:'#5a4a3a',fog:'#c4b49a',skyTop:'#4a6a9c',skyHor:'#f0c8a0',sat:1.08,vig:.26},
fire:{...base,az:215,el:40,hemi:2.75,sun:'#ffb060',sunI:1.7,sky:'#e0c8a8',ground:'#5a4636',fog:'#9a7c60',skyTop:'#5a4638',skyHor:'#d8a878',sat:1.08,vig:.3},
night:{...base,az:215,el:35,hemi:2.6,sun:'#ffb060',sunI:1.45,sky:'#8a7a68',ground:'#3e3228',fog:'#6a5a48',skyTop:'#2e3448',skyHor:'#7a6a58',sat:1.05,vig:.34},
dawn:{...base,az:100,el:28,hemi:2.5,sun:'#ffd8a8',sunI:2.0,sky:'#c8d4e4',ground:'#7a6a58',fog:'#d8c8ae',skyTop:'#5a86bc',skyHor:'#f4d2a4',sat:1.1,vig:.22},
day:{...base,hemi:2.6,sunI:2.15,sky:'#c4d8ec',ground:'#8a7a62',fog:'#d8dcc8',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('fly',0,134,0,5.9,9.8,-0.05,5.15,-1.0,58);
cam('ravine',135,284,60,4.85,9.8,59.95,4.05,-0.8,58);
cam('shells',285,374,120,4.85,9.8,119.95,4.05,-0.8,58);
cam('write',375,479,180,4.8,9.5,179.95,4.0,-0.6,58);
cam('tube',480,554,0,4.8,69.5,-0.05,4.0,58.9,58);
cam('mapflight',555,644,60,4.95,69.7,59.95,4.15,58.9,58);
cam('relief',645,719,120,4.85,69.7,119.95,4.05,58.9,58);
cam('medal',720,784,180,4.85,69.7,179.95,4.05,58.9,58);
cam('museum',785,864,0,4.85,129.7,-0.05,4.05,118.9,58);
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
const warm=(S.light==='fire'||S.light==='night');
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:warm?'#ffe9cf':'#fff6e6',...extra}));};
const step=q((f%36)/36,3), wave=q(0.55+0.4*Math.sin(f*.45),2);
switch(S.id){
case 'fly': break;
case 'ravine':
 put('whittlesey',101,{L:'belly',R:'point',lift:0.42,expr:'sad',headTilt:-4},[60.0,DECK,2.0],{s:1.34});
 put('doughboy1',102,{L:'belly',R:'belly',expr:'sad',headTilt:7,tilt:3},[58.15,DECK,1.45],{s:1.22});
 put('doughboy2',103,{L:'cheek',R:'belly',expr:'tired',headTilt:-6,tilt:-3},[61.85,DECK,1.45],{s:1.22});
 put('doughboy3',104,{L:'belly',R:'point',lift:q(0.35+0.12*Math.sin(f*.4),2),expr:'sad',headTilt:5},[58.75,DECK,-1.5],{s:1.08});
 put('doughboy4',105,{L:'belly',R:'belly',expr:'tired',headTilt:-7},[61.3,DECK,-1.6],{s:1.08});
 break;
case 'shells':
 put('whittlesey',201,{L:'up',R:'up',lift:q(0.5+0.2*Math.sin(f*.6),2),expr:'shock',headTilt:-8,tilt:-4},[120.0,DECK,2.0],{s:1.34});
 put('doughboy1',202,{L:'up',R:'up',lift:q(0.55+0.25*Math.sin(f*.7+1),2),expr:'shock',headTilt:10,tilt:6},[118.15,DECK,1.35],{s:1.22});
 put('doughboy2',203,{L:'cheek',R:'up',lift:q(0.5+0.2*Math.sin(f*.65+3),2),expr:'shock',headTilt:-10,tilt:-6},[121.85,DECK,1.35],{s:1.22});
 put('doughboy3',204,{L:'up',R:'belly',lift:0.6,expr:'shock',headTilt:8,tilt:5},[118.8,DECK,-1.5],{s:1.08});
 put('doughboy4',205,{L:'belly',R:'up',lift:0.6,expr:'sad',headTilt:-8,tilt:-5},[121.25,DECK,-1.6],{s:1.08});
 break;
case 'write':
 put('whittlesey',301,{L:'belly',R:'point',lift:q(0.38+0.1*Math.sin(f*.9),2),expr:'sad',headTilt:9,tilt:3},[179.05,DECK,1.75],{s:1.34});
 put('doughboy1',302,{L:'belly',R:'up',lift:q(0.45+0.08*Math.sin(f*.5),2),expr:'sad',headTilt:6},[181.85,DECK,1.5],{s:1.22});
 put('doughboy2',303,{L:'belly',R:'belly',expr:'tired',headTilt:-6},[177.9,DECK,0.4],{s:1.12});
 break;
case 'tube':
 put('whittlesey',401,{L:'belly',R:'point',lift:q(0.4+0.15*smooth(u),2),expr:'sad',headTilt:6},[-1.8,DECK,61.6],{s:1.3});
 put('signalman',402,{L:'belly',R:'point',lift:q(0.42+0.12*Math.sin(f*.5),2),expr:'neutral',headTilt:-5},[1.85,DECK,61.6],{s:1.3});
 put('doughboy3',403,{L:'belly',R:'up',lift:wave,expr:'sad',headTilt:4},[2.1,DECK,58.9],{s:1.08});
 break;
case 'mapflight':
 put('signalman',501,{L:'belly',R:'point',lift:q(0.45+0.15*Math.sin(f*.45),2),expr:'shock',headTilt:-7},[61.65,DECK,61.5],{s:1.3});
 put('doughboy1',502,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:-6},[58.35,DECK,61.5],{s:1.22});
 break;
case 'relief':{
 const t=smooth(u);
 put('whittlesey',601,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:-4},[120.0,DECK,61.9],{s:1.34});
 put('doughboy1',602,{L:'swing',R:'belly',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.38),2)},[122.35-t*1.0,DECK,60.9],{s:1.22});
 put('doughboy4',603,{L:'belly',R:'swing',expr:'neutral',walk:true,step:q(((f+14)%36)/36,3),sw:q(Math.sin(f*.38+2),2)},[117.65+t*1.0,DECK,60.9],{s:1.22});
 put('doughboy2',604,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:4},[118.35,DECK,59.2],{s:1.1});
 put('doughboy3',605,{L:'up',R:'belly',lift:q(0.5+0.3*Math.sin(f*.5+2),2),expr:'neutral'},[121.7,DECK,59.2],{s:1.1});
 break;}
case 'medal':
 put('frenchOfficer',701,{L:'belly',R:'point',lift:q(0.45+0.12*Math.sin(f*.45),2),expr:'neutral',headTilt:-4},[178.15,DECK,61.6],{s:1.32});
 put('signalman',702,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:4},[181.9,DECK,61.6],{s:1.28});
 put('doughboy1',703,{L:'belly',R:'belly',expr:'neutral',headTilt:-3},[182.25,DECK,59.4],{s:1.1});
 break;
case 'museum':
 put('curator',801,{L:'belly',R:'point',lift:q(0.45+0.14*Math.sin(f*.45),2),expr:'neutral',headTilt:-4},[-1.95,DECK,121.6],{s:1.3});
 put('visitor',802,{L:'cheek',R:'belly',expr:'shock',headTilt:5},[1.95,DECK,121.6],{s:1.26});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
