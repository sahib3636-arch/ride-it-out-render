// Douglas Mawson, Far Eastern Party 1912-13. 817f 27.24s VO, 80 words.
// Living check CLEAR (Mawson d.14 Oct 1958).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=817,DECK=2;
export const SHOTS=[
{id:'dmhook',a:0,b:119,light:'day',drift:1.6},{id:'dmeast',a:120,b:255,light:'day',drift:1.5},
{id:'dmcrev',a:256,b:395,light:'day',drift:1.5},{id:'dmlost',a:396,b:470,light:'day',drift:1.5},
{id:'dmmertz',a:471,b:560,light:'dusk',drift:1.4},{id:'dmhaul',a:561,b:685,light:'day',drift:1.6},
{id:'dmbay',a:686,b:751,light:'dusk',drift:1.5},{id:'dmwinter',a:752,b:816,light:'warm',drift:1.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=999,JAM_F=999;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.7,sunI:2.15,sky:'#c4d8ec',ground:'#8a9aa8',fog:'#dce8f0',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2},
warm:{...base,az:215,el:35,hemi:2.7,sun:'#ffb060',sunI:1.6,sky:'#c8b498',ground:'#6a5a48',fog:'#d8c8a8',skyTop:'#7a86a8',skyHor:'#f0d8a8',sat:1.07,vig:.26},
night:{...base,az:215,el:35,hemi:2.6,sun:'#ffb060',sunI:1.45,sky:'#8a7a68',ground:'#3e3228',fog:'#6a5a48',skyTop:'#2e3448',skyHor:'#7a6a58',sat:1.05,vig:.32},
dusk:{...base,az:100,el:26,hemi:2.6,sun:'#ffd8a8',sunI:1.9,sky:'#c8c4d8',ground:'#8a94a4',fog:'#d8dce8',skyTop:'#5a6aa8',skyHor:'#f0cfa4',sat:1.09,vig:.24}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=52)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.7],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('dmhook',0,119,0,5.15,12.2,-0.05,3.72,-1.0,52);
cam('dmeast',120,255,60,5.15,12.4,59.95,3.72,-1.0,52);
cam('dmcrev',256,395,120,5.15,12.4,119.95,3.72,-1.0,52);
cam('dmlost',396,470,180,5.05,12.2,179.95,3.72,-1.0,52);
cam('dmmertz',471,560,0,5.05,71.8,0.0,3.72,59.0,52);
cam('dmhaul',561,685,60,5.15,72.4,59.95,3.72,59.0,52);
cam('dmbay',686,751,120,5.15,72.2,119.95,3.72,59.0,52);
cam('dmwinter',752,816,180,5.15,71.8,179.95,3.72,59.0,52);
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
const walk=(ph=0)=>({walk:true,step:q(((f+ph)%30)/30,3),
 L:'swing',R:'swing',sw:q(Math.sin(f*.42+ph),2),
 bob:q(Math.abs(Math.sin(f*.42+ph))*.06,3)});
switch(S.id){
case 'dmhook':{
 const t=clamp(0.04+u*0.92);
 put('dmMawson',11,{...walk(0),expr:'strain',headTilt:7,tilt:6},[lerp(1.45,-0.55,t),DECK,1.85],{s:1.45});
 break;}
case 'dmeast':{
 const dx=-0.85+u*1.7;
 put('dmMawson',21,{...walk(0),expr:'neutral',headTilt:5,tilt:3},[60+1.95+dx,DECK,0.35],{s:1.28});
 put('dmNinnis',22,{...walk(8),expr:'neutral',headTilt:-5,tilt:3},[60+0.85+dx,DECK,0.65],{s:1.32});
 put('dmMertz',23,{...walk(15),expr:'neutral',headTilt:6,tilt:3},[60-0.25+dx,DECK,0.1],{s:1.22});
 break;}
case 'dmcrev':{
 const recoil=clamp((f-332)/26);
 put('dmMawson',31,{L:'reach',R:'up',lift:wave,expr:'shock',headTilt:shake-6,tilt:-6-recoil*5},[120-2.25,DECK,1.35],{s:1.38});
 put('dmMertz',32,{L:'reach',R:'reach',lift:0.45,expr:'shock',headTilt:6,tilt:-4-recoil*6},[120-1.25,DECK,1.7],{s:1.34});
 const wt=clamp((f-256)/76),ft=clamp((f-332)/44),fe=ft*ft;
 const nx=lerp(120-0.15,120+0.18,wt)+fe*0.12;
 const ny=DECK-fe*2.5;
 if(ft<0.98)put('dmNinnis',33,ft>0?{L:'up',R:'up',lift:wave,expr:'shock',headTilt:shake,tilt:fe*52}
  :{...walk(4),expr:'neutral',headTilt:5,tilt:3},[nx,ny,1.5],{s:1.4});
 break;}
case 'dmlost':{
 put('dmMawson',41,{L:'reach',R:'belly',lift:0.35,expr:'sad',headTilt:16,tilt:7},[180-0.95,DECK,0.85],{s:1.4});
 put('dmMertz',42,{L:'belly',R:'cheek',expr:'sad',headTilt:14,tilt:6},[180+0.85,DECK,1.05],{s:1.34});
 break;}
case 'dmmertz':{
 put('dmMawsonBare',51,{L:'belly',R:'belly',expr:'sad',headTilt:18,tilt:5},[-1.45,DECK,61.7],{s:1.46});
 break;}
case 'dmhaul':{
 const dx=-1.25+u*2.5;
 put('dmMawson',61,{...walk(0),expr:'strain',headTilt:10,tilt:13},[60+0.85+dx,DECK,60.85],{s:1.44});
 break;}
case 'dmbay':{
 const t=clamp(0.04+u*0.92);
 put('dmMawson',71,{...walk(0),expr:'shock',headTilt:-7,tilt:5},[120+lerp(1.35,-0.25,t),DECK,61.85],{s:1.46});
 break;}
case 'dmwinter':{
 const look=q(-9+Math.sin(f*.16)*3,1);
 put('dmHut1',81,{L:'belly',R:'up',lift:wave,expr:'shock',headTilt:look},[180-2.55,DECK,60.5],{s:1.42});
 put('dmHut2',82,{L:'reach',R:'belly',lift:0.45,expr:'calm',headTilt:look+3},[180-1.6,DECK,60.42],{s:1.45});
 put('dmHut3',83,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:look-2},[180-0.62,DECK,60.52],{s:1.4});
 put('dmHut4',84,{L:'belly',R:'point',lift:0.45,expr:'neutral',headTilt:look+2},[180+0.38,DECK,60.42],{s:1.43});
 put('dmHut5',85,{L:'reach',R:'reach',lift:0.5,expr:'calm',headTilt:look},[180+1.38,DECK,60.5],{s:1.41});
 put('dmHut6',86,{L:'cross',R:'up',lift:wave,expr:'shock',headTilt:look-3},[180+2.32,DECK,60.44],{s:1.44});
 put('dmMawsonBare',87,{L:'reach',R:'belly',lift:0.4,expr:'tired',headTilt:8,tilt:4},[180+2.95,DECK,61.9],{s:1.42});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
