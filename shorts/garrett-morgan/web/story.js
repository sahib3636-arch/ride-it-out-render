// Garrett Morgan 1916 Lake Erie tunnel rescue. 892f 29.72s VO, 80 words.
// Living check CLEAR (Morgan d.1963).
// gmhook 0-89 | gmtunnelx 90-227 | gmparties 228-323 | gmphone 324-444
// gmhood 445-545 | gmlead 546-627 | gmsurvivors 628-693 | gmcancel 694-780
// gmsignal 781-891.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=892,DECK=2;
export const SHOTS=[
{id:'gmhook',a:0,b:89,light:'night',drift:1.6},{id:'gmtunnelx',a:90,b:227,light:'dusk',drift:1.5},
{id:'gmparties',a:228,b:323,light:'night',drift:1.4},{id:'gmphone',a:324,b:444,light:'night',drift:1.5},
{id:'gmhood',a:445,b:545,light:'dusk',drift:1.5},{id:'gmlead',a:546,b:627,light:'night',drift:1.6},
{id:'gmsurvivors',a:628,b:693,light:'day',drift:1.5},{id:'gmcancel',a:694,b:780,light:'warm',drift:1.5},
{id:'gmsignal',a:781,b:891,light:'day',drift:1.5}];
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
cam('gmhook',0,89,0,4.95,12.4,-0.05,3.72,-1.0,52);
cam('gmtunnelx',90,227,60,5.5,13.4,59.95,4.35,-1.1,52);
cam('gmparties',228,323,120,4.95,12.4,119.95,3.72,-1.0,52);
cam('gmphone',324,444,180,4.95,12.6,179.95,3.72,-1.0,52);
cam('gmhood',445,545,0,5.0,72.6,0.0,3.8,58.9,52);
cam('gmlead',546,627,60,4.95,72.4,59.95,3.72,59.0,52);
cam('gmsurvivors',628,693,120,5.05,72.7,119.95,3.85,58.9,52);
cam('gmcancel',694,780,180,4.95,72.6,179.95,3.72,59.0,52);
cam('gmsignal',781,891,0,5.15,134.6,0.0,3.95,118.9,52);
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
case 'gmhook':{
 put('gmMorganPj',11,{L:'belly',R:'belly',expr:'stubborn',headTilt:5,tilt:2},[0,DECK,1.35],{s:1.5});
 put('gmFrank',12,{L:'belly',R:'reach',lift:0.4,expr:'calm',headTilt:-5},[-1.72,DECK,1.45],{s:1.35});
 put('gmPolice',13,{L:'belly',R:'point',lift:0.45,expr:'shock',headTilt:shake},[2.15,DECK,1.1],{s:1.3});
 put('gmWorker1',14,{L:'cross',R:'cross',expr:'tired',headTilt:-6},[3.05,DECK,0.15],{s:1.08});
 break;}
case 'gmtunnelx':{
 put('gmWorker1',21,{...walk(3),expr:'strain',headTilt:6,tilt:4},[58.1,DECK+0.35,-3.25],{s:1.32});
 put('gmWorker2',22,{L:'cheek',R:'belly',expr:'tired',headTilt:9,tilt:8},[60.05,DECK+0.3,-3.3],{s:1.32});
 put('gmWorker3',23,{L:'point',R:'up',lift:wave,expr:'shock',headTilt:shake},[61.95,DECK+0.35,-3.25],{s:1.32});
 put('gmWorker4',24,{L:'cross',R:'cross',expr:'tired',headTilt:-7,tilt:-5},[63.25,DECK+0.35,-3.35],{s:1.15});
 break;}
case 'gmparties':{
 const slump=[['gmWorker1',-2.6,0.65,16],['gmWorker2',-1.55,0.2,-20],['gmWorker3',-0.6,0.65,12],
  ['gmWorker4',0.75,0.2,-16],['civA',1.7,0.65,20],['workA',2.65,0.2,-12]];
 slump.forEach(([who,x,z,tilt],i)=>{
  put(who,31+i,{L:i%2?'cheek':'belly',R:i%3?'belly':'cross',expr:'tired',
   headTilt:q(Math.sin(f*.13+i*2)*6,1),tilt},[120+x,DECK-0.05,z+0.55],{s:1.3});});
 break;}
case 'gmphone':{
 const t=clamp(0.05+u*0.95);
 put('gmPolice',41,{L:'cheek',R:'point',lift:0.45,expr:'shock',headTilt:shake},[177.35,DECK,0.55],{s:1.38});
 put('gmPolice2',42,{L:'reach',R:'reach',lift:0.5,expr:'calm',headTilt:-5},[178.85,DECK,-0.15],{s:1.28});
 put('gmMorganPj',43,{...walk(0),expr:'stubborn',headTilt:5,tilt:3},[lerp(182.85,181.5,t),DECK,1.15],{s:1.48});
 put('gmFrank',44,{...walk(9),expr:'calm',headTilt:-4},[lerp(183.4,182.55,t),DECK,0.3],{s:1.3});
 break;}
case 'gmhood':{
 put('gmMorganPj',51,{L:'point',R:'belly',lift:0.5,expr:'calm',headTilt:6},[1.95,DECK,61.15],{s:1.42});
 put('gmFrank',52,{L:'belly',R:'reach',lift:0.4,expr:'calm',headTilt:-5},[-3.0,DECK,60.65],{s:1.2});
 put('gmWorker2',53,{L:'cross',R:'cross',expr:'neutral',headTilt:q(Math.sin(f*.4)*6,1)},[3.05,DECK,60.3],{s:1.1});
 break;}
case 'gmlead':{
 const t=clamp(0.04+u*0.96);
 put('gmMorganHood',61,{...walk(0),expr:'stubborn',headTilt:5,tilt:3},[lerp(57.5,60.9,t),DECK,61.7],{s:1.45});
 put('gmFrankHood',62,{...walk(8),expr:'calm',headTilt:-4},[lerp(56.6,59.65,t),DECK,61.05],{s:1.3});
 put('gmHood1',63,{...walk(15),expr:'neutral',headTilt:4},[lerp(56.4,58.45,t),DECK,60.45],{s:1.18});
 put('gmHood2',64,{...walk(22),expr:'calm',headTilt:-5},[lerp(58.9,61.95,t),DECK,60.35],{s:1.16});
 break;}
case 'gmsurvivors':{
 const back=[['gmWorker1',-2.7],['gmWorker2',-1.65],['gmWorker3',-0.55],
  ['gmWorker4',0.55],['civA',1.65],['civC',2.7]];
 back.forEach(([who,x],i)=>{
  put(who,71+i,{L:i%2?'up':'reach',R:i%3?'up':'reach',lift:wave,expr:'calm',
   headTilt:q(Math.sin(f*.4+i*1.7)*6,1)},[120+x,DECK+0.5,58.9],{s:1.2});});
 put('workA',77,{L:'belly',R:'cheek',expr:'tired',headTilt:7,tilt:6},[117.7,DECK-0.25,60.85],{s:1.12});
 put('workB',78,{L:'cheek',R:'belly',expr:'calm',headTilt:-7,tilt:-6},[122.35,DECK-0.25,60.85],{s:1.12});
 put('gmMorganPj',79,{L:'up',R:'reach',lift:wave,expr:'calm',headTilt:5},[120,DECK,61.55],{s:1.4});
 put('gmFrank',80,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:-5},[116.85,DECK,61.2],{s:1.2});
 put('gmPolice',81,{L:'belly',R:'point',lift:0.45,expr:'calm',headTilt:5},[123.2,DECK,61.2],{s:1.2});
 break;}
case 'gmcancel':{
 put('gmMorganSuit',91,{L:'belly',R:'point',lift:0.45,expr:'stubborn',headTilt:6,tilt:2},[177.9,DECK,61.75],{s:1.5});
 put('gmClerk',92,{L:'cross',R:'cross',expr:'neutral',headTilt:shake},[180.35,DECK,59.9],{s:1.38});
 put('gmClerk2',93,{L:'cheek',R:'belly',expr:'tired',headTilt:-shake},[182.55,DECK,61.3],{s:1.28});
 put('passenger',94,{L:'cross',R:'cross',expr:'neutral',headTilt:5},[183.15,DECK,60.2],{s:1.08});
 break;}
case 'gmsignal':{
 put('gmMorganSuit',101,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:5},[-2.2,DECK,121.55],{s:1.45});
 put('gmDriver',102,{L:'point',R:'belly',lift:0.45,expr:'shock',headTilt:shake},[-3.15,DECK,120.9],{s:1.15});
 put('gmLady',103,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:6},[-0.35,DECK,121.15],{s:1.22});
 put('gmPolice',104,{L:'belly',R:'point',lift:0.5,expr:'calm',headTilt:-5},[0.3,DECK,120.3],{s:1.15});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
