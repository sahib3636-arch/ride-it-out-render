// Ignaz Semmelweis, Vienna 1846-65. 945f 31.49s VO, 80 words. Living check CLEAR (d.1865).
// S1 ward 0-71 | S2 split 72-131 | S3 autopsy walk 132-221 | S4 hands 222-281
// S5 Kolletschka nick 282-371 | S6 pale bed 372-445 | S7 scrub 446-575
// S8 chart 576-687 | S9 leave Vienna 688-777 | S10 asylum 778-864 | S11 germ lab 865-944.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=945,DECK=2;
export const SHOTS=[
{id:'ward',a:0,b:71,light:'day',drift:1.8},{id:'split',a:72,b:131,light:'day',drift:1.4},
{id:'autopsy',a:132,b:221,light:'fire',drift:1.8},{id:'hands',a:222,b:281,light:'day',drift:1.2},
{id:'nick',a:282,b:371,light:'fire',drift:1.8},{id:'pale',a:372,b:445,light:'night',drift:1.4},
{id:'scrub',a:446,b:575,light:'day',drift:1.8},{id:'chart',a:576,b:687,light:'dawn',drift:1.6},
{id:'leave',a:688,b:777,light:'dusk',drift:.7},{id:'asylum',a:778,b:864,light:'night',drift:1.2},
{id:'lab',a:865,b:944,light:'dawn',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[10];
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
cam('ward',0,71,0,4.4,9.6,-0.05,3.55,-0.8,58);
cam('split',72,131,60,4.5,10.2,59.95,3.6,-0.8,58);
cam('autopsy',132,221,120,4.4,9.6,119.95,3.55,-0.7,58);
cam('hands',222,281,180,4.35,8.8,179.95,3.5,-0.4,58);
cam('nick',282,371,0,4.4,68.9,-0.05,3.55,58.9,58);
cam('pale',372,445,60,4.4,68.9,59.95,3.55,58.9,58);
cam('scrub',446,575,120,4.5,70.0,119.95,3.6,58.9,58);
cam('chart',576,687,180,4.5,69.8,179.95,3.6,58.9,58);
cam('leave',688,777,0,4.8,130.4,-0.05,3.95,119.0,58);
cam('asylum',778,864,60,4.4,128.9,59.95,3.55,118.9,58);
cam('lab',865,944,120,4.5,129.4,119.95,3.6,118.9,58);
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
const scrub=q(0.35+0.3*Math.abs(Math.sin(f*.7)),2), scrub2=q(0.35+0.3*Math.abs(Math.sin(f*.7+2.1)),2);
switch(S.id){
case 'ward':
 put('semmelweis',101,{L:'belly',R:'point',lift:0.35,expr:'sad',headTilt:-3},[-0.15,DECK,1.9],{s:1.34});
 put('midwife',102,{L:'belly',R:'point',lift:q(0.3+0.15*Math.sin(f*.4),2),expr:'sad',headTilt:6,tilt:3},[1.95,DECK,1.5],{s:1.2});
 put('mother1',103,{L:'belly',R:'belly',expr:'sad',headTilt:7},[-2.05,DECK+0.57,-2.25],{s:1.02,blob:false});
 put('mother2',104,{L:'belly',R:'belly',expr:'tired',headTilt:-6},[2.05,DECK+0.57,-3.05],{s:1.02,blob:false});
 put('mother3',105,{L:'belly',R:'belly',expr:'sad',headTilt:5},[-2.35,DECK+0.57,-3.95],{s:0.95,blob:false});
 break;
case 'split':
 put('doctor1',201,{L:'cross',R:'cross',expr:'neutral',headTilt:-4},[58.05,DECK,1.3],{s:1.22});
 put('midwife',202,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:4},[61.95,DECK,1.3],{s:1.22});
 put('semmelweis',203,{L:'belly',R:'point',lift:0.4,expr:'shock',headTilt:0},[60.0,DECK,2.35],{s:1.3});
 put('mother1',204,{L:'belly',R:'up',lift:wave,expr:'neutral'},[61.95,DECK+0.57,-2.4],{s:1.0,blob:false});
 put('mother2',205,{L:'belly',R:'belly',expr:'neutral',headTilt:-4},[63.25,DECK+0.57,-3.55],{s:0.95,blob:false});
 break;
case 'autopsy':{
 const t=smooth(u);
 put('semmelweis',301,{L:'belly',R:'point',lift:0.42,expr:'shock',headTilt:-4},[118.05,DECK,2.15],{s:1.32});
 put('doctor1',302,{L:'swing',R:'belly',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.38),2)},[118.55+t*2.3,DECK,0.75],{s:1.24});
 put('doctor2',303,{L:'belly',R:'swing',expr:'neutral',walk:true,step:q(((f+12)%36)/36,3),sw:q(Math.sin(f*.38+2),2)},[118.15+t*2.1,DECK,-0.75],{s:1.18});
 put('doctor3',304,{L:'swing',R:'belly',expr:'neutral',walk:true,step:q(((f+24)%36)/36,3),sw:q(Math.sin(f*.38+4),2)},[118.75+t*1.9,DECK,-2.05],{s:1.12});
 put('mother1',305,{L:'belly',R:'belly',expr:'sad',headTilt:6},[122.15,DECK+0.57,-2.6],{s:1.0,blob:false});
 break;}
case 'hands':
 put('semmelweis',401,{L:'belly',R:'point',lift:0.45,expr:'shock',headTilt:5},[178.05,DECK,1.85],{s:1.3});
 put('doctor1',402,{L:'up',R:'up',lift:q(0.45+0.12*Math.sin(f*.5),2),expr:'neutral',headTilt:-5},[181.95,DECK,1.85],{s:1.26});
 put('mother2',403,{L:'belly',R:'belly',expr:'sad',headTilt:-6},[182.45,DECK+0.57,-2.85],{s:0.95,blob:false});
 break;
case 'nick':{
 const recoil=smooth(clamp((u-0.55)/0.3));
 put('kolletschka',501,{L:'point',R:'belly',lift:q(0.4+recoil*0.25,2),expr:u>0.55?'shock':'neutral',headTilt:q(6+recoil*7,1),tilt:q(-recoil*5,1)},[-1.55,DECK,60.95],{s:1.3});
 put('student',502,{L:'belly',R:'point',lift:q(0.42+0.1*Math.sin(f*.6),2),expr:u>0.55?'shock':'neutral',headTilt:8,tilt:-4},[1.55,DECK,60.95],{s:1.26});
 put('semmelweis',503,{L:'belly',R:'belly',expr:'sad',headTilt:-3},[-2.15,DECK,58.6],{s:1.16});
 break;}
case 'pale':
 put('kolletschkaPale',601,{L:'belly',R:'belly',expr:'tired',headTilt:9,tilt:4},[58.55,DECK+0.6,58.35],{s:1.12,blob:false});
 put('semmelweis',602,{L:'cheek',R:'belly',expr:'shock',headTilt:-6},[60.95,DECK,61.15],{s:1.36});
 put('midwife2',603,{L:'belly',R:'belly',expr:'sad',headTilt:5},[62.15,DECK,59.55],{s:1.16});
 break;
case 'scrub':
 put('semmelweis',701,{L:'belly',R:'point',lift:0.48,expr:'neutral',headTilt:-3},[120.0,DECK,61.95],{s:1.34});
 put('doctor1',702,{L:'point',R:'point',lift:scrub,expr:'neutral',headTilt:10,tilt:3},[118.25,DECK,59.85],{s:1.26});
 put('doctor2',703,{L:'point',R:'point',lift:scrub2,expr:'neutral',headTilt:10,tilt:-3},[121.75,DECK,59.85],{s:1.26});
 put('doctor3',704,{L:'point',R:'point',lift:scrub,expr:'neutral',headTilt:9},[116.65,DECK,58.85],{s:1.14});
 put('student',705,{L:'point',R:'point',lift:scrub2,expr:'neutral',headTilt:9},[123.35,DECK,58.85],{s:1.14});
 break;
case 'chart':
 put('semmelweis',801,{L:'belly',R:'point',lift:q(0.45+0.15*Math.sin(f*.4),2),expr:'neutral',headTilt:-4},[177.95,DECK,61.35],{s:1.34});
 put('mother1',802,{L:'belly',R:'up',lift:wave,expr:'neutral'},[180.75,DECK+0.57,58.65],{s:1.05,blob:false});
 put('mother2',803,{L:'up',R:'belly',lift:q(0.5+0.35*Math.sin(f*.5+2),2),expr:'neutral'},[182.35,DECK+0.57,59.45],{s:1.0,blob:false});
 put('midwife',804,{L:'up',R:'up',lift:q(0.5+0.3*Math.sin(f*.55),2),expr:'neutral'},[182.55,DECK,61.35],{s:1.16});
 break;
case 'leave':{
 const t=smooth(u);
 put('colleague1',901,{L:'cross',R:'cross',expr:'stubborn',headTilt:-11,tilt:-4},[-2.3,DECK,121.35],{s:1.26});
 put('colleague2',902,{L:'cross',R:'cross',expr:'stubborn',headTilt:-11,tilt:-4},[-1.3,DECK,120.55],{s:1.2});
 put('doctor2',903,{L:'point',R:'belly',lift:0.4,expr:'stubborn',headTilt:-8},[-3.15,DECK,120.35],{s:1.16});
 put('semmelweis',904,{L:'swing',R:'belly',expr:'sad',headTilt:6,walk:true,step,sw:q(Math.sin(f*.38),2)},[-0.55+t*2.35,DECK,121.55],{s:1.32});
 break;}
case 'asylum':{
 const t=smooth(clamp((u-0.15)/0.7));
 put('semmelweisOld',1001,{L:'belly',R:'belly',expr:'sad',headTilt:8,tilt:3},[60.0,DECK,116.05],{s:1.22});
 put('keeper',1002,{L:'belly',R:'point',lift:q(0.35+t*0.2,2),expr:'neutral',headTilt:-4},[61.75,DECK,121.35],{s:1.3});
 put('doctor3',1003,{L:'belly',R:'belly',expr:'sad',headTilt:5},[57.95,DECK,120.95],{s:1.16});
 break;}
case 'lab':
 put('scientist',1101,{L:'belly',R:'point',lift:q(0.45+0.15*Math.sin(f*.45),2),expr:'shock',headTilt:-5},[118.25,DECK,121.55],{s:1.34});
 put('semmelweis',1102,{L:'belly',R:'belly',expr:'neutral',headTilt:0},[122.3,DECK+3.35,115.72],{s:1.0,blob:false});
 put('student',1103,{L:'up',R:'up',lift:q(0.5+0.3*Math.sin(f*.55+1),2),expr:'neutral'},[122.05,DECK,121.35],{s:1.14});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
