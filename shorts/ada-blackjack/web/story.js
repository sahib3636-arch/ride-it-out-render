// Ada Blackjack, Wrangel Island 1921-23. 1007f 33.56s VO, 79 words. Living check CLEAR (d.29 May 1983).
// S1 hook 0-121 | S2 landing 122-263 | S3 crossing 264-374 | S4 none returned 375-450
// S5 Knight sick 451-572 | S6 nursing 573-636 | S7 trap+sew 637-758 | S8 platform/bear 759-826
// S9 Donaldson 827-920 | S10 only Ada+Vic 921-1006.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=1007,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:121,light:'day',drift:.8},{id:'landing',a:122,b:263,light:'day',drift:.55},
{id:'crossing',a:264,b:374,light:'dusk',drift:.5},{id:'none',a:375,b:450,light:'dusk',drift:.65},
{id:'knight',a:451,b:572,light:'fire',drift:2.4},{id:'nursing',a:573,b:636,light:'fire',drift:1.6},
{id:'trapsew',a:637,b:758,light:'day',drift:.55},{id:'platform',a:759,b:826,light:'day',drift:.5},
{id:'donaldson',a:827,b:920,light:'dawn',drift:.55},{id:'lived',a:921,b:1006,light:'dawn',drift:.7}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=990,JAM_F=990;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
dusk:{...base,az:115,el:26,hemi:2.3,sun:'#ffc890',sunI:1.75,sky:'#b8c4dc',ground:'#5a6274',fog:'#b4c0d4',skyTop:'#4a6a9c',skyHor:'#f0c8a0',sat:1.08,vig:.26},
fire:{...base,az:215,el:40,hemi:2.25,sun:'#ffb060',sunI:1.7,sky:'#d8bfa4',ground:'#5a4636',fog:'#8a7460',skyTop:'#5a4638',skyHor:'#c89870',sat:1.08,vig:.3},
dawn:{...base,az:100,el:28,hemi:2.5,sun:'#ffd8a8',sunI:2.0,sky:'#c8d4e4',ground:'#7a8698',fog:'#ccd6e2',skyTop:'#5a86bc',skyHor:'#f4d2a4',sat:1.1,vig:.22},
day:{...base,hemi:2.6,sunI:2.15,sky:'#c4d8ec',ground:'#8a97a8',fog:'#d4dee8',skyTop:'#4a86c8',skyHor:'#eef0e4',sat:1.08,vig:.2}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('hook',0,121,0,5.9,11.1,-0.05,5.15,-1.2,58);
cam('landing',122,263,60,6.0,11.6,59.95,5.25,-1.4,58);
cam('crossing',264,374,120,5.9,11.8,119.95,5.10,-1.6,58);
cam('none',375,450,180,5.8,11.2,179.95,5.10,-1.4,58);
cam('knight',451,572,0,5.7,70.4,-0.05,5.05,58.4,58);
cam('nursing',573,636,60,5.6,70.0,59.95,5.00,58.4,58);
cam('trapsew',637,758,120,5.9,71.2,119.95,5.15,58.4,58);
cam('platform',759,826,180,6.4,71.4,180.25,5.60,58.4,58);
cam('donaldson',827,920,0,6.1,131.4,-0.05,5.40,118.4,58);
cam('lived',921,1006,60,5.9,131.0,59.95,5.20,118.4,58);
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
const warm=S.light==='fire';
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:warm?'#ffe9cf':'#fff6e6',...extra}));};
const step=q((f%36)/36,3), sew=q(0.14+0.1*Math.sin(f*.55),2), reach=q(0.35+0.3*Math.sin(f*.5),2);
switch(S.id){
case 'hook': // Ada sewing centre, four men behind, Vic is 3D prop at her feet
 put('ada',101,{L:'belly',R:'belly',lift:sew,expr:'neutral',headTilt:6},[-0.55,DECK,1.15],{s:1.34});
 put('man1',102,{L:'belly',R:'belly',expr:'neutral'},[-2.6,DECK,-0.85],{s:1.16});
 put('man2',103,{L:'cross',R:'cross',expr:'neutral',headTilt:-3},[-1.6,DECK,-1.25],{s:1.12});
 put('knight',104,{L:'belly',R:'point',expr:'neutral',headTilt:3},[1.6,DECK,-1.15],{s:1.14});
 put('man3',105,{L:'belly',R:'belly',expr:'neutral'},[2.65,DECK,-0.75],{s:1.16});
 break;
case 'landing':{ // walking ashore with crates, cat prop follows
 const t=smooth(u);
 put('ada',201,{L:'swing',R:'belly',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.35),2)},[57.7+t*1.7,DECK,1.5],{s:1.26});
 put('man1',202,{L:'reach',R:'reach',lift:0.45,expr:'neutral',walk:true,step:q(((f+9)%36)/36,3),sw:q(Math.sin(f*.35+1),2)},[59.35+t*1.45,DECK,0.9],{s:1.2});
 put('knight',203,{L:'swing',R:'swing',expr:'neutral',walk:true,step:q(((f+18)%36)/36,3),sw:q(Math.sin(f*.35+2),2)},[61.05+t*1.3,DECK,1.25],{s:1.18});
 put('man2',204,{L:'belly',R:'point',expr:'neutral',headTilt:-4},[62.55,DECK,0.35],{s:1.14});
 put('man3',205,{L:'reach',R:'belly',lift:reach,expr:'neutral'},[57.45,DECK,0.15],{s:1.12});
 break;}
case 'crossing':{ // three men + sled/dogs (3D) head away right over sea ice; Ada+Knight watch left
 const t=smooth(u), wx=t*3.4;
 put('ada',301,{L:'belly',R:'up',lift:0.55,expr:'sad',headTilt:-4},[116.95,DECK,1.75],{s:1.28});
 put('knight',302,{L:'cross',R:'cross',expr:'sad',headTilt:3},[118.15,DECK,1.25],{s:1.18});
 put('man1',303,{L:'swing',R:'swing',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.38),2)},[119.9+wx,DECK,0.75],{s:1.14});
 put('man2',304,{L:'swing',R:'belly',expr:'neutral',walk:true,step:q(((f+12)%36)/36,3),sw:q(Math.sin(f*.38+1),2)},[121.05+wx*0.96,DECK,0.05],{s:1.1});
 put('man3',305,{L:'belly',R:'swing',expr:'neutral',walk:true,step:q(((f+24)%36)/36,3),sw:q(Math.sin(f*.38+2),2)},[120.45+wx*1.02,DECK,1.35],{s:1.12});
 break;}
case 'none': // empty horizon: Ada scans, Knight beside tent, lantern, cat prop
 put('ada',401,{L:'belly',R:'up',lift:q(0.55+0.18*Math.sin(f*.16),2),expr:'sad',headTilt:q(Math.sin(f*.13)*7,1)},[178.65,DECK,1.55],{s:1.3});
 put('knight',402,{L:'belly',R:'belly',expr:'tired',headTilt:7,tilt:3},[180.15,DECK,0.95],{s:1.16});
 break;
case 'knight':{ // interior: Knight lying on cot (lieFront), Ada nursing with bowl
 out.push({key:'knightlie'+f%2,draw:p=>T.lieFront(p,'knight',{expr:'sad',seed:501}),x:1.15,y:1.98,z:58.7,s:1.18,blob:false,tint:'#ffe9cf'});
 put('ada',502,{L:'belly',R:'point',lift:q(0.2+0.2*Math.sin(f*.6),2),expr:'sad',headTilt:9+Math.sin(f*.3)*4,tilt:4},[-0.95+Math.sin(f*.25)*0.14,DECK,60.45],{s:1.26});
 break;}
case 'nursing':{
 out.push({key:'knightlie2',draw:p=>T.lieFront(p,'knight',{expr:'sad',seed:601}),x:61.15,y:1.98,z:58.7,s:1.18,blob:false,tint:'#ffe9cf'});
 put('ada',602,{L:'belly',R:'point',lift:q(0.18+0.11*Math.sin(f*.5),2),expr:'sad',headTilt:11,tilt:5},[59.05,DECK,60.5],{s:1.3});
 break;}
case 'trapsew': // Ada sewing parka right, fox+trap left (3D), Vic centre prop
 put('ada',701,{L:'belly',R:'belly',lift:sew,expr:'neutral',headTilt:8},[121.3,DECK,60.9],{s:1.3});
 break;
case 'platform': // Ada on tent platform scanning, bear distant right (3D), Vic below
 put('ada',801,{L:'belly',R:'up',lift:q(0.6+0.15*Math.sin(f*.18),2),expr:'neutral',headTilt:q(Math.sin(f*.15)*8,1)},[178.35,DECK+3.98,59.15],{s:1.24,blob:false});
 break;
case 'donaldson': // Ada waves from shore, sailor on ship deck
 put('ada',901,{L:'belly',R:'up',lift:q(0.55+0.4*Math.sin(f*.45),2),expr:'neutral',headTilt:-6},[-1.55,DECK,121.35],{s:1.32});
 put('sailorAB',902,{L:'belly',R:'up',lift:q(0.5+0.35*Math.sin(f*.45+1.5),2),expr:'neutral'},[2.6,DECK+2.3,112.9],{s:1.02,blob:false});
 break;
case 'lived': // only Ada + Vic (prop), four empty parkas on rack behind
 put('ada',1001,{L:'belly',R:'reach',lift:q(0.35+0.25*Math.sin(f*.35),2),expr:'neutral',headTilt:-3},[59.35,DECK,121.15],{s:1.38});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
