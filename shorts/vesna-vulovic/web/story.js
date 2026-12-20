// Vesna Vulovic, JAT Flight 367, 26 Jan 1972. 798f 26.60s VO, 77 words.
// Living check CLEAR (Vulovic d.23 Dec 2016).
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=798,DECK=2;
export const SHOTS=[
{id:'vvhook',a:0,b:159,light:'day',drift:1.6},{id:'vvplane',a:160,b:313,light:'day',drift:1.5},
{id:'vvtail',a:314,b:446,light:'day',drift:1.5},{id:'vvhonke',a:447,b:551,light:'day',drift:1.5},
{id:'vvcoma',a:552,b:614,light:'warm',drift:1.4},{id:'vvwalk',a:615,b:674,light:'day',drift:1.5},
{id:'vvlondon',a:675,b:734,light:'day',drift:1.5},{id:'vvcert',a:735,b:797,light:'warm',drift:1.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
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
cam('vvhook',0,159,0,5.15,11.4,-0.05,3.72,-1.0,52);
cam('vvplane',160,313,60,5.3,13.6,59.95,4.15,-1.1,52);
cam('vvtail',314,446,120,5.15,13.2,119.95,3.95,-1.0,52);
cam('vvhonke',447,551,180,4.95,12.6,179.95,3.72,-1.0,52);
cam('vvcoma',552,614,0,5.15,71.6,0.0,3.72,59.0,52);
cam('vvwalk',615,674,60,5.15,71.6,59.95,3.72,59.0,52);
cam('vvlondon',675,734,120,5.05,72.8,119.95,3.85,58.9,52);
cam('vvcert',735,797,180,5.15,71.6,179.95,3.72,59.0,52);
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
case 'vvhook':{
 put('vvVesna',11,{L:'reach',R:'reach',lift:0.42,expr:'calm',headTilt:5,tilt:2},[0,DECK,2.05],{s:1.68});
 put('vvPass1',12,{L:'belly',R:'cheek',expr:'neutral',headTilt:-5},[-2.85,DECK-0.35,1.0],{s:1.18});
 put('vvPass2',13,{L:'cross',R:'cross',expr:'calm',headTilt:shake},[2.75,DECK-0.35,1.0],{s:1.18});
 put('vvPass3',14,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:6},[-2.2,DECK-0.55,-2.05],{s:1.0});
 put('vvPass2',15,{L:'cheek',R:'belly',expr:'tired',headTilt:-6},[3.2,DECK-0.55,-2.05],{s:1.0});
 break;}
case 'vvplane':{break;}
case 'vvtail':{
 const t=clamp((f-314)/92),e=t*t;
 const tx=120+0.6+Math.sin(t*9.4)*(1-t)*1.5;
 const ty=DECK+4.6-e*3.2;
 put('vvVesna',21,{L:'up',R:'reach',lift:wave,expr:'shock',headTilt:shake,tilt:14},[tx+1.0,ty-1.05,0.9],{s:1.12});
 break;}
case 'vvhonke':{
 const t=clamp(0.04+u*0.9);
 put('vvBruno',31,{...walk(0),expr:'stubborn',headTilt:6,tilt:3},[lerp(177.2,179.7,t),DECK,1.9],{s:1.5});
 put('vvVesna',32,{L:'up',R:'up',lift:wave,expr:'strain',headTilt:shake,tilt:38},[181.65,DECK-0.2,1.5],{s:1.18});
 break;}
case 'vvcoma':{
 put('vvVesnaGown',41,{L:'belly',R:'belly',expr:'faint',headTilt:4,tilt:76,bob:0},[-0.35,DECK+0.95,61.95],{s:1.15});
 put('nurse',42,{L:'reach',R:'belly',lift:0.4,expr:'sad',headTilt:-5},[-2.35,DECK,61.95],{s:1.42});
 put('vvDoctor',43,{L:'point',R:'belly',lift:0.45,expr:'calm',headTilt:shake},[2.4,DECK,61.95],{s:1.45});
 break;}
case 'vvwalk':{
 const t=clamp(0.05+u*0.9);
 put('vvVesnaGown',51,{...walk(0),expr:'strain',headTilt:5,tilt:3},[lerp(57.8,62.0,t),DECK,61.45],{s:1.58});
 put('vvPhysio',52,{...walk(9),expr:'calm',headTilt:-4},[lerp(56.9,61.1,t),DECK,60.55],{s:1.3});
 put('nurse',53,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:6},[62.75,DECK,61.2],{s:1.2});
 break;}
case 'vvlondon':{
 const t=clamp(0.05+u*0.9);
 put('vvVesna85',61,{...walk(0),expr:'calm',headTilt:5},[lerp(117.8,121.9,t),DECK,61.75],{s:1.45});
 put('vvCrowd1',62,{L:'up',R:'reach',lift:wave,expr:'calm',headTilt:6},[117.0,DECK,61.1],{s:1.18});
 put('vvCrowd2',63,{L:'belly',R:'point',lift:0.45,expr:'shock',headTilt:shake},[123.1,DECK,61.2],{s:1.22});
 put('vvCrowd3',64,{L:'cross',R:'cross',expr:'neutral',headTilt:-5},[119.2,DECK,60.35],{s:1.05});
 break;}
case 'vvcert':{
 put('vvVesna85',71,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:5,tilt:-3},[178.55,DECK+0.55,62.05],{s:1.55});
 put('vvPaul',72,{L:'reach',R:'reach',lift:0.55,expr:'calm',headTilt:-5,tilt:3},[181.5,DECK+0.55,62.05],{s:1.58});
 put('vvCrowd1',73,{L:'up',R:'up',lift:wave,expr:'calm',headTilt:6},[176.6,DECK,61.9],{s:1.12});
 put('vvCrowd2',74,{L:'belly',R:'up',lift:wave,expr:'shock',headTilt:shake},[183.5,DECK,61.9],{s:1.14});
 put('vvCrowd3',75,{L:'cross',R:'up',lift:wave,expr:'neutral',headTilt:-6},[180.05,DECK-0.15,62.25],{s:1.0});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
