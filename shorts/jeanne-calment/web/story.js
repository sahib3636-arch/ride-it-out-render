// Jeanne Calment viager, Arles 1965-1997. 896f 29.85s VO, 78 words. Living check CLEAR (d.4 Aug 1997).
// S1 street/drapery 0-134 | S2 90 cake/portraits 135-234 | S3 signing 235-309
// S4 envelopes/calendar 310-424 | S5 window watering/key 425-499 | S6 nursing 1985 500-614
// S7 empty law office 1995 615-679 | S8 120 cake 680-739 | S9 family pays 1997 740-824
// S10 empty apartment/key 825-895. Diegetic: DRAPERIE 1965 90 2,500 F 1985 1995 120 1997.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=896,DECK=2;
export const SHOTS=[
{id:'street',a:0,b:134,light:'day',drift:.5},{id:'cake90',a:135,b:234,light:'office',drift:.45},
{id:'signing',a:235,b:309,light:'office',drift:.45},{id:'envelopes',a:310,b:424,light:'office',drift:.5},
{id:'window',a:425,b:499,light:'day',drift:.5},{id:'nursing',a:500,b:614,light:'office',drift:.45},
{id:'lawoffice',a:615,b:679,light:'sombre',drift:.4},{id:'cake120',a:680,b:739,light:'office',drift:.45},
{id:'familypay',a:740,b:824,light:'office',drift:.45},{id:'emptyapt',a:825,b:895,light:'day',drift:.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=880,JAM_F=880;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.55,sunI:2.2,sky:'#bcd2ec',ground:'#8a7a52',fog:'#c8d4dc',skyTop:'#4a86c8',skyHor:'#e8ecd8',sat:1.1,vig:.2},
office:{...base,az:215,el:42,hemi:2.4,sun:'#ffe4bc',sunI:1.85,sky:'#cbb894',ground:'#5a4a38',fog:'#c4b294',skyTop:'#7a8aa6',skyHor:'#eedcb8',sat:1.06,vig:.24},
sombre:{...base,az:205,el:40,hemi:2.15,sun:'#e8d8c0',sunI:1.65,sky:'#9aa8b8',ground:'#5a6258',fog:'#aeb6b4',skyTop:'#5a708c',skyHor:'#d8dcd4',sat:.95,vig:.3}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
// Stations: street(0,0) cake90(60,0) signing(120,0) envelopes(180,0) window(0,60)
// nursing(60,60) lawoffice(120,60) cake120(180,60) familypay(0,120) emptyapt(60,120)
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('street',0,134,0,5.1,10.2,-0.05,4.55,-1.6);
cam('cake90',135,234,60,4.7,8.2,59.95,4.25,-1.1);
cam('signing',235,309,120,4.65,7.9,119.95,4.2,-1.0);
cam('envelopes',310,424,180,4.7,8.2,179.95,4.25,-1.1);
cam('window',425,499,0,5.0,70.0,-0.05,4.5,58.5);
cam('nursing',500,614,60,4.7,68.2,59.95,4.25,58.9);
cam('lawoffice',615,679,120,4.65,68.2,119.95,4.2,58.9);
cam('cake120',680,739,180,4.7,68.2,179.95,4.25,58.9);
cam('familypay',740,824,0,4.7,128.2,-0.05,4.25,118.9);
cam('emptyapt',825,895,60,4.75,128.4,59.95,4.3,118.8);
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
case 'street':{
 const rx=-2.3+smooth(u)*1.5;
 put('raffray',101,{L:'belly',R:'point',expr:'calm',headTilt:-5,walk:u<0.85,step,sw:q(Math.sin(f*.35),2)},[rx,DECK,0.65],{s:1.3});
 put('jeanne',102,{L:'belly',R:'wave',expr:'calm',wv:q(f*.28,2)},[1.55,DECK+3.05,-4.15],{s:0.82,shadow:false});
 const wx=3.1-smooth(u)*2.2;
 put('familyF',103,{L:'swing',R:'swing',expr:'neutral',walk:true,step:q(((f+18)%36)/36,3),sw:q(Math.sin(f*.35+2),2)},[wx,DECK,1.15],{s:1.14});
 break;}
case 'cake90':
 put('jeanne',201,{L:'belly',R:'wave',expr:'calm',wv:q(f*.25,2)},[58.7,DECK,1.6],{s:1.28});
 break;
case 'signing':
 put('raffray',301,{L:'write',R:'write',expr:'calm',headTilt:7},[118.7,DECK,1.6],{s:1.3});
 put('jeanne',302,{L:'belly',R:'belly',expr:'calm',headTilt:4},[121.3,DECK,1.6],{s:1.26});
 break;
case 'envelopes':
 put('raffrayOld',401,{L:'belly',R:'reach',expr:'neutral',headTilt:5},[178.7,DECK,1.6],{s:1.28});
 put('jeanne',402,{L:'reach',R:'belly',expr:'calm'},[181.3,DECK,1.6],{s:1.26});
 break;
case 'window':
 put('jeanne',501,{L:'reach',R:'reach',expr:'calm',headTilt:6},[1.55,DECK+3.05,55.85],{s:0.82,shadow:false});
 put('raffrayOld',502,{L:'belly',R:'point',expr:'neutral',headTilt:-7},[-0.85,DECK,60.65],{s:1.3});
 put('familyM',503,{L:'swing',R:'belly',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.35),2)},[-3.0+smooth(u)*1.4,DECK,61.25],{s:1.12});
 break;
case 'nursing':
 put('jeanneOld',601,{L:'belly',R:'wave',expr:'calm',wv:q(f*.22,2)},[58.75,DECK,61.6],{s:1.22});
 put('nurseJC',602,{L:'belly',R:'reach',expr:'calm'},[61.3,DECK,61.6],{s:1.26});
 break;
case 'lawoffice':
 put('familyF',701,{L:'belly',R:'belly',expr:'sad',headTilt:8},[121.35,DECK,61.6],{s:1.24});
 put('familyM',702,{L:'hang',R:'belly',expr:'sad',headTilt:7},[118.65,DECK,61.6],{s:1.22});
 break;
case 'cake120':
 put('jeanneOld',801,{L:'wave',R:'wave',expr:'calm',wv:q(f*.3,2)},[178.65,DECK,61.65],{s:1.28});
 put('nurseJC',802,{L:'up',R:'up',expr:'calm'},[180.8,DECK,61.2],{s:1.14});
 put('familyF',803,{L:'up',R:'wave',expr:'calm',wv:q(f*.3+1,2)},[181.35,DECK,61.65],{s:1.14});
 break;
case 'familypay':
 put('familyM',901,{L:'belly',R:'reach',expr:'neutral',headTilt:5},[-1.35,DECK,121.6],{s:1.28});
 put('familyF',902,{L:'belly',R:'belly',expr:'neutral'},[-0.35,DECK,121.3],{s:1.18});
 put('jeanneOld',903,{L:'reach',R:'belly',expr:'calm'},[1.3,DECK,121.6],{s:1.26});
 break;
case 'emptyapt':
 break;
default:break;}
return out;};
export const fxAt=()=>[];
