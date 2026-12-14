// John Snow / Broad Street pump, 1854. 931f 31.02s VO, 80 words. Living check CLEAR (d.16 Jun 1858).
// S1 brewery 0-152 | S2 pump intro 153-232 | S3 127 died 233-332 | S4 bad air 333-392
// S5 Snow suspects water 393-467 | S6 questioned 468-527 | S7 dot map 528-587
// S8 presented 588-647 | S9 handle removed 648-720 | S10 fading 721-807
// S11 bolted back 808-867 | S12 rejected 868-930. Diegetic: BREWERY, BROAD STREET 1854, 127, BAD AIR, map.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=931,DECK=2;
export const SHOTS=[
{id:'brewery',a:0,b:152,light:'day',drift:.5},{id:'pumpintro',a:153,b:232,light:'day',drift:.55},
{id:'street127',a:233,b:332,light:'sombre',drift:.45},{id:'badair',a:333,b:392,light:'sombre',drift:.5},
{id:'suspect',a:393,b:467,light:'day',drift:.5},{id:'question',a:468,b:527,light:'day',drift:.5},
{id:'dotmap',a:528,b:587,light:'office',drift:.45},{id:'present',a:588,b:647,light:'office',drift:.45},
{id:'remove',a:648,b:720,light:'day',drift:.55},{id:'fading',a:721,b:807,light:'day',drift:.55},
{id:'boltback',a:808,b:867,light:'day',drift:.5},{id:'rejected',a:868,b:930,light:'sombre',drift:.45}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[11];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=900,JAM_F=900;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.4,sunI:2.15,sky:'#bcd2ec',ground:'#6a7a4a',fog:'#b8c8d8',skyTop:'#4a7ab8',skyHor:'#dce8ee',sat:1.08,vig:.22},
office:{...base,az:215,el:42,hemi:2.25,sun:'#ffe4bc',sunI:1.75,sky:'#cbb894',ground:'#5a4a38',fog:'#b8a888',skyTop:'#6a7a96',skyHor:'#e8d8b8',sat:1.05,vig:.26},
sombre:{...base,az:205,el:40,hemi:2.05,sun:'#e8d8c0',sunI:1.6,sky:'#9aa8b8',ground:'#5a6258',fog:'#a8b0b4',skyTop:'#5a708c',skyHor:'#d4d8d4',sat:.94,vig:.32}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
// Stations: brewery(0,0) pumpintro(60,0) street127(120,0) badair(180,0)
// suspect(0,60) question(60,60) dotmap(120,60) present(180,60)
// remove(0,120) fading(60,120) boltback(120,120) rejected(180,120)
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('brewery',0,152,0,4.75,8.3,-0.05,4.25,-1.3);
cam('pumpintro',153,232,60,4.7,7.9,59.95,4.22,-1.1);
cam('street127',233,332,120,4.75,8.3,119.95,4.25,-1.3);
cam('badair',333,392,180,4.75,8.3,179.95,4.28,-1.3);
cam('suspect',393,467,0,4.7,67.9,-0.05,4.22,58.8);
cam('question',468,527,60,4.7,67.9,59.95,4.22,58.8);
cam('dotmap',528,587,120,4.65,68.2,119.95,4.25,58.7);
cam('present',588,647,180,4.7,69.3,179.95,4.25,58.7);
cam('remove',648,720,0,4.7,127.9,-0.05,4.22,118.8);
cam('fading',721,807,60,4.75,128.4,59.95,4.25,118.6);
cam('boltback',808,867,120,4.7,127.9,119.95,4.22,118.8);
cam('rejected',868,930,180,4.7,128.2,179.95,4.22,118.7);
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
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff4dc',...extra}));};
const step=q((f%36)/36,3);
switch(S.id){
case 'brewery':
 put('brew1',101,{L:'belly',R:'upHand',expr:'calm',wv:q(f*.3,2)},[-1.35,DECK,0.55],{s:1.3});
 put('brew2',102,{L:'hip',R:'belly',expr:'neutral'},[0.15,DECK,0.75],{s:1.32});
 put('brew3',103,{L:'belly',R:'point',expr:'calm'},[1.75,DECK,0.45],{s:1.26});
 break;
case 'pumpintro':
 put('residentM',201,{L:'reach',R:'reach',expr:'neutral',headTilt:4},[61.6,DECK,0.55],{s:1.28});
 put('residentF',202,{L:'belly',R:'hang',expr:'sad'},[58.25,DECK,0.35],{s:1.2});
 break;
case 'street127':
 put('mournerF',301,{L:'belly',R:'belly',expr:'sad',headTilt:8},[118.35,DECK,0.55],{s:1.26});
 put('residentM',302,{L:'hang',R:'belly',expr:'sad',headTilt:7},[120.1,DECK,0.7],{s:1.28});
 put('mournerF',303,{L:'belly',R:'hang',expr:'sad',headTilt:9},[121.85,DECK,0.4],{s:1.18});
 break;
case 'badair':
 put('doctor1',401,{L:'belly',R:'point',expr:'stubborn',headTilt:-4},[178.55,DECK,0.6],{s:1.32});
 put('doctor2',402,{L:'point',R:'belly',expr:'stubborn',headTilt:-3},[180.65,DECK,0.75],{s:1.28});
 put('residentM',403,{L:'cheek',R:'hang',expr:'shock'},[182.05,DECK,0.3],{s:1.14});
 break;
case 'suspect':
 put('snow',501,{L:'belly',R:'point',expr:'calm',headTilt:3},[-1.3,DECK,60.65],{s:1.34});
 put('residentF',502,{L:'belly',R:'hang',expr:'neutral'},[1.95,DECK,60.35],{s:1.16});
 break;
case 'question':
 put('snow',601,{L:'write',R:'write',expr:'calm',headTilt:6},[58.7,DECK,60.7],{s:1.3});
 put('residentF',602,{L:'belly',R:'point',expr:'sad'},[60.35,DECK,60.45],{s:1.24});
 put('residentM',603,{L:'hang',R:'point',expr:'neutral'},[61.7,DECK,60.2],{s:1.14});
 break;
case 'dotmap':
 put('snow',701,{L:'belly',R:'point',expr:'calm'},[118.45,DECK,60.7],{s:1.3});
 put('doctor2',702,{L:'cross',R:'cross',expr:'stubborn'},[121.6,DECK,60.65],{s:1.16});
 break;
case 'present':
 put('snow',801,{L:'belly',R:'point',expr:'stubborn'},[178.25,DECK,60.75],{s:1.3});
 put('official1',802,{L:'belly',R:'belly',expr:'stubborn',headTilt:4},[180.55,DECK,60.15],{s:1.2});
 put('official2',803,{L:'cross',R:'cross',expr:'stubborn'},[181.95,DECK,60.15],{s:1.18});
 break;
case 'remove':{
 const wx=1.75+smooth(clamp((u-0.45)/0.55))*1.7;
 put('workman',901,{L:'reach',R:'reach',expr:'neutral',headTilt:5,walk:u>0.45,step,sw:q(Math.sin(f*.35),2)},[wx,DECK,120.6],{s:1.3});
 put('snow',902,{L:'belly',R:'belly',expr:'calm'},[-1.55,DECK,120.45],{s:1.24});
 put('official1',903,{L:'cross',R:'cross',expr:'stubborn'},[2.85,DECK,119.9],{s:1.12});
 break;}
case 'fading':{
 const x1=57.6+smooth(u)*3.4, x2=62.6-smooth(u)*2.8;
 put('residentF',1001,{L:'swing',R:'swing',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.35),2)},[x1,DECK,120.75],{s:1.22});
 put('residentM',1002,{L:'swing',R:'belly',expr:'neutral',walk:true,step:q(((f+18)%36)/36,3),sw:q(Math.sin(f*.35+2),2)},[x2,DECK,120.25],{s:1.24});
 put('brew2',1003,{L:'belly',R:'point',expr:'calm'},[60.1,DECK,119.55],{s:1.14});
 break;}
case 'boltback':
 put('workman',1101,{L:'reach',R:'reach',expr:'neutral',headTilt:5},[121.75,DECK,120.6],{s:1.3});
 put('official1',1102,{L:'cross',R:'cross',expr:'stubborn'},[118.35,DECK,120.4],{s:1.22});
 put('official2',1103,{L:'belly',R:'point',expr:'stubborn'},[122.9,DECK,119.8],{s:1.16});
 break;
case 'rejected':{
 const sx=178.75-smooth(u)*0.85;
 put('snow',1201,{L:'hang',R:'hang',expr:'sad',headTilt:6,walk:true,step,sw:q(Math.sin(f*.3),2)},[sx,DECK,120.65],{s:1.28});
 put('official1',1202,{L:'cross',R:'cross',expr:'stubborn',headTilt:q(Math.sin(f*.22)*6,1)},[179.7,DECK,120.2],{s:1.24});
 put('residentM',1203,{L:'reach',R:'reach',expr:'neutral',headTilt:4},[181.9,DECK,120.5],{s:1.18});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
