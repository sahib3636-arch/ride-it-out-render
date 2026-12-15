// Robert Smalls, Charleston Harbor 13 May 1862. 827f 27.56s VO, 80 words. Living check CLEAR (d.1915).
// S1 wheel PLANTER 0-89 | S2 Fort Sumter 90-164 | S3 clock/officers ashore 165-269
// S4 crew coal/steam 270-344 | S5 gangway families 345-404 | S6 Hannah aboard 405-464
// S7 whistle past forts 465-539 | S8 white flag dawn 540-614 | S9 Union/guns/code book 615-719
// S10 Congress + Beaufort house diptych 720-826.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=827,DECK=2;
export const SHOTS=[
{id:'wheel',a:0,b:89,light:'night',drift:.9},{id:'sumter',a:90,b:164,light:'night',drift:.55},
{id:'officers',a:165,b:269,light:'night',drift:.5},{id:'coal',a:270,b:344,light:'fire',drift:.5},
{id:'gangway',a:345,b:404,light:'night',drift:.55},{id:'hannah',a:405,b:464,light:'night',drift:.5},
{id:'whistle',a:465,b:539,light:'night',drift:.6},{id:'flag',a:540,b:614,light:'dawn',drift:.5},
{id:'union',a:615,b:719,light:'dawn',drift:.5},{id:'congress',a:720,b:826,light:'day',drift:1.3}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=810,JAM_F=810;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
night:{...base,az:140,el:42,hemi:2.15,sun:'#bcd2ec',sunI:1.35,sky:'#7a90b4',ground:'#2c3440',fog:'#2e3c4e',skyTop:'#14263e',skyHor:'#42566e',sat:1.05,vig:.3},
fire:{...base,az:215,el:40,hemi:2.2,sun:'#ffb060',sunI:1.7,sky:'#c8a888',ground:'#4a3628',fog:'#5a4636',skyTop:'#3a2c2c',skyHor:'#8a6248',sat:1.08,vig:.3},
dawn:{...base,az:100,el:24,hemi:2.45,sun:'#ffd8a8',sunI:2.0,sky:'#c8c4b8',ground:'#5a5a4c',fog:'#c8b8a4',skyTop:'#5a7aa8',skyHor:'#f2c48a',sat:1.12,vig:.24},
day:{...base,hemi:2.55,sunI:2.2,sky:'#bcd2ec',ground:'#8a7a52',fog:'#c8d4dc',skyTop:'#4a86c8',skyHor:'#e8ecd8',sat:1.1,vig:.2}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('wheel',0,89,0,6.6,9.4,-0.05,5.9,-1.4);
cam('sumter',90,164,60,6.7,9.8,59.95,6.0,-1.6);
cam('officers',165,269,120,6.1,10.6,119.95,5.35,-1.2);
cam('coal',270,344,180,5.7,8.9,179.95,4.9,-1.4);
cam('gangway',345,404,0,6.2,70.9,-0.05,5.45,58.4);
cam('hannah',405,464,60,6.6,69.4,59.95,5.9,58.6);
cam('whistle',465,539,120,6.7,70.0,119.95,6.0,58.2);
cam('flag',540,614,180,6.7,70.0,179.95,6.05,58.2);
cam('union',615,719,0,6.7,129.9,-0.05,6.0,118.4);
cam('congress',720,826,60,6.3,137.2,59.95,5.5,118.4);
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
const night=S.light==='night'||S.light==='fire';
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:night?'#ffe9cf':'#fff4dc',...extra}));};
const step=q((f%36)/36,3), reach=q(0.35+0.3*Math.sin(f*.5),2);
switch(S.id){
case 'wheel':
 put('smalls',101,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:-3},[0.45,DECK+1.55,0.55],{s:1.3});
 put('crew1',102,{L:'belly',R:'point',expr:'neutral',headTilt:4},[1.85,DECK+1.55,-0.15],{s:1.12});
 break;
case 'sumter':
 put('smalls',201,{L:'cross',R:'cross',expr:'calm',headTilt:-2},[58.55,DECK+1.55,0.45],{s:1.26});
 put('crew2',202,{L:'belly',R:'reach',lift:reach,expr:'neutral'},[61.75,DECK+1.55,-0.25],{s:1.1});
 break;
case 'officers':{
 const wx=smooth(u)*2.6;
 put('officer1',301,{L:'swing',R:'belly',expr:'calm',walk:true,step,sw:q(Math.sin(f*.35),2)},[117.85+wx,DECK+0.14,3.15],{s:1.22});
 put('officer2',302,{L:'belly',R:'swing',expr:'neutral',walk:true,step:q(((f+18)%36)/36,3),sw:q(Math.sin(f*.35+2),2)},[119.9+wx*0.92,DECK+0.14,2.45],{s:1.18});
 put('smalls',303,{L:'belly',R:'belly',expr:'neutral',headTilt:5},[117.05,DECK+1.55,-0.55],{s:1.05});
 break;}
case 'coal':
 put('crew1',401,{L:'reach',R:'reach',lift:q(Math.max(0,Math.sin(f*.42)),2),expr:'neutral',headTilt:7,tilt:4},[178.55,DECK,1.15],{s:1.2});
 put('crew2',402,{L:'reach',R:'belly',lift:q(Math.max(0,Math.sin(f*.42+2.2)),2),expr:'neutral',headTilt:6,tilt:-3},[181.55,DECK,0.95],{s:1.16});
 break;
case 'gangway':{
 const t1=smooth(clamp(u*1.25)),t2=smooth(clamp(u*1.25-0.18)),t3=smooth(clamp(u*1.25-0.2));
 put('famM',501,{L:'swing',R:'belly',expr:'neutral',walk:u<0.85,step,sw:q(Math.sin(f*.35),2)},[-1.7+t1*2.6,DECK+0.2+t1*1.35,62.9-t1*0.5],{s:1.14});
 put('famF',502,{L:'belly',R:'swing',expr:'neutral',walk:u<0.9,step:q(((f+12)%36)/36,3),sw:q(Math.sin(f*.35+1),2)},[-2.3+t2*2.6,DECK+0.2+t2*1.35,63.35-t2*0.5],{s:1.1});
 put('childRS',503,{L:'swing',R:'swing',expr:'neutral',walk:true,step:q(((f+24)%36)/36,3),sw:q(Math.sin(f*.42),2)},[-2.85+t3*2.5,DECK+0.2+t3*1.3,63.55-t3*0.5],{s:0.68});
 put('smalls',504,{L:'belly',R:'reach',lift:0.5,expr:'calm'},[1.95,DECK+1.55,60.35],{s:1.18});
 break;}
case 'hannah':
 put('hannah',601,{L:'belly',R:'reach',lift:0.45,expr:'calm',headTilt:3},[58.75,DECK+1.55,60.65],{s:1.18});
 put('childRS',602,{L:'belly',R:'belly',expr:'neutral'},[59.85,DECK+1.55,60.95],{s:0.7});
 put('childRS',603,{L:'belly',R:'point',expr:'neutral',headTilt:-5},[60.55,DECK+1.55,60.55],{s:0.62});
 put('smalls',604,{L:'reach',R:'belly',lift:0.4,expr:'calm',headTilt:-3},[61.85,DECK+1.55,60.35],{s:1.22});
 break;
case 'whistle':{
 const pull=q(Math.max(0,Math.sin(f*.28)),2);
 put('smalls',701,{L:'belly',R:'up',lift:pull,expr:'calm',headTilt:-6},[119.15,DECK+1.55,60.55],{s:1.28});
 put('crew1',702,{L:'belly',R:'point',expr:'neutral',headTilt:-4},[121.55,DECK+1.55,60.05],{s:1.1});
 break;}
case 'flag':
 put('smalls',801,{L:'reach',R:'up',lift:q(0.3+0.35*Math.sin(f*.3),2),expr:'calm',headTilt:-7},[178.75,DECK+1.55,60.55],{s:1.24});
 put('hannah',802,{L:'belly',R:'belly',expr:'calm',headTilt:-4},[180.65,DECK+1.55,60.75],{s:1.14});
 put('childRS',803,{L:'belly',R:'point',expr:'neutral',headTilt:-8},[181.75,DECK+1.55,60.95],{s:0.68});
 break;
case 'union':
 put('smalls',901,{L:'reach',R:'reach',lift:0.5,expr:'calm'},[-1.35,DECK+1.55,120.65],{s:1.24});
 put('unionOff',902,{L:'reach',R:'belly',lift:0.45,expr:'neutral',headTilt:4},[1.45,DECK+1.55,120.65],{s:1.24});
 put('crew2',903,{L:'belly',R:'belly',expr:'neutral'},[-2.85,DECK+1.55,120.15],{s:1.05});
 break;
case 'congress':
 put('smallsOld',1001,{L:'belly',R:'point',lift:q(0.35+0.3*Math.sin(f*.32),2),expr:'calm',headTilt:q(Math.sin(f*.21)*5,1)},[58.35,DECK,122.15],{s:1.38});
 put('congress1',1002,{L:'belly',R:'belly',expr:'neutral'},[56.95,DECK,121.65],{s:1.24});
 put('congress2',1003,{L:'cross',R:'cross',expr:'neutral',headTilt:4},[59.65,DECK,121.55],{s:1.24});
 put('smallsOld',1004,{L:'belly',R:'reach',lift:q(0.4+0.3*Math.sin(f*.32+1.5),2),expr:'calm',headTilt:q(Math.sin(f*.21+2)*5,1)},[62.35,DECK,122.25],{s:1.34});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
