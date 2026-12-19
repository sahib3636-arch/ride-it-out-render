// Kon-Tiki 1947. 901f 30.04s VO, 80 words. Living check CLEAR (Heyerdahl d.2002).
// ktdock 0-135 | ktsail 136-280 | ktdrift 281-375 | ktdays 376-440 | ktstorm 441-525
// ktlorita 526-590 | ktlogs 591-680 | ktreef 681-770 | ktwade 771-835 | ktmuseum 836-900.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=901,DECK=2;
export const SHOTS=[
{id:'ktdock',a:0,b:135,light:'day',drift:1.6},{id:'ktsail',a:136,b:280,light:'day',drift:1.6},
{id:'ktdrift',a:281,b:375,light:'day',drift:1.6},{id:'ktdays',a:376,b:440,light:'warm',drift:1.5},
{id:'ktstorm',a:441,b:525,light:'dusk',drift:1.8},{id:'ktlorita',a:526,b:590,light:'dusk',drift:1.4},
{id:'ktlogs',a:591,b:680,light:'day',drift:1.6},{id:'ktreef',a:681,b:770,light:'day',drift:1.7},
{id:'ktwade',a:771,b:835,light:'day',drift:1.5},{id:'ktmuseum',a:836,b:900,light:'warm',drift:1.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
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
cam('ktdock',0,135,0,4.95,12.2,-0.05,3.72,-1.0,52);
cam('ktsail',136,280,60,4.95,12.4,59.95,3.72,-1.0,52);
cam('ktdrift',281,375,120,4.95,12.8,119.95,3.72,-1.2,52);
cam('ktdays',376,440,180,4.95,12.4,179.95,3.72,-1.0,52);
cam('ktstorm',441,525,0,4.95,72.4,0.0,3.72,58.9,52);
cam('ktlorita',526,590,60,4.95,72.2,59.95,3.72,59.0,52);
cam('ktlogs',591,680,120,4.95,72.0,119.95,3.72,59.1,52);
cam('ktreef',681,770,180,4.95,72.6,179.95,3.72,58.9,52);
cam('ktwade',771,835,0,4.95,132.2,0.0,3.72,118.9,52);
CAMS.ktmuseum=[{f:836,pos:[60.5,4.95,130.6],look:[60.0,3.8,118.9],fov:52},
{f:900,pos:[59.6,5.3,132.4],look:[60.0,3.72,118.9],fov:54}];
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
const CREW=['ktCrew1','ktCrew2','ktCrew3','ktCrew4','ktCrew5'];
switch(S.id){
case 'ktdock':{
 put('thor',11,{L:'belly',R:'point',lift:0.4,expr:'stubborn',headTilt:4},[0,DECK,1.55],{s:1.42});
 put('ktExpert1',12,{L:'cross',R:'cross',expr:'stubborn',headTilt:shake},[-1.85,DECK,1.9],{s:1.3});
 put('ktExpert2',13,{L:'cheek',R:'belly',expr:'shock',headTilt:-shake},[1.9,DECK,1.9],{s:1.28});
 put('ktExpert3',14,{L:'belly',R:'point',lift:0.3,expr:'stubborn',headTilt:q(Math.sin(f*.5+2)*9,1)},[-2.85,DECK,0.7],{s:1.12});
 put('ktCrew1',15,{L:'reach',R:'reach',lift:0.3,expr:'neutral',headTilt:-5},[2.85,DECK,0.7],{s:1.1});
 break;}
case 'ktsail':{
 put('thor',21,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:4,bob},[59.15,DECK+0.58,1.15],{s:1.34,blob:false});
 CREW.forEach((nm,i)=>{const px=[57.95,58.55,60.35,60.95,61.75][i],pz=[0.55,-0.5,0.35,-0.65,0.5][i];
  put(nm,220+i,{L:i%2?'up':'reach',R:i%2?'reach':'up',lift:wave,expr:'calm',
   headTilt:(i%2?6:-6),bob:q(Math.sin(f*.1+i*1.4)*0.06,3)},[px,DECK+0.58,pz],{s:1.18,blob:false});});
 break;}
case 'ktdrift':{
 put('thor',31,{L:'point',R:'belly',lift:0.35,expr:'calm',headTilt:q(Math.sin(f*.2)*5,1),bob},[119.2,DECK+0.58,0.9],{s:1.3,blob:false});
 put('ktCrew2',32,{L:'reach',R:'reach',lift:0.45,expr:'strain',headTilt:-6,bob},[121.35,DECK+0.58,-0.2],{s:1.16,blob:false});
 put('ktCrew3',33,{L:'reach',R:'belly',lift:0.5,expr:'neutral',headTilt:6,bob},[118.15,DECK+0.58,-0.35],{s:1.14,blob:false});
 put('ktCrew4',34,{L:'belly',R:'cheek',expr:'calm',headTilt:-5,bob},[120.55,DECK+0.58,0.75],{s:1.16,blob:false});
 break;}
case 'ktdays':{
 put('thor',41,{L:'write',R:'write',expr:'calm',headTilt:7,bob},[179.25,DECK+0.58,0.95],{s:1.32,blob:false});
 put('ktCrew1',42,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-6,bob},[180.95,DECK+0.58,0.45],{s:1.18,blob:false});
 put('ktCrew5',43,{L:'cross',R:'cross',expr:'tired',headTilt:q(Math.sin(f*.15)*7,1),bob},[178.1,DECK+0.58,-0.1],{s:1.14,blob:false});
 put('ktCrew3',44,{L:'reach',R:'reach',lift:0.4,expr:'neutral',headTilt:5,bob},[181.8,DECK+0.58,-0.55],{s:1.1,blob:false});
 break;}
case 'ktstorm':{
 const t=smooth(clamp((u-0.25)/0.65));
 const sway=q(Math.sin(f*.14)*8,1);
 put('thor',51,{L:'reach',R:'reach',lift:0.65,expr:'strain',headTilt:sway,tilt:sway,bob},[-0.75,DECK+0.62,61.15],{s:1.36,blob:false});
 put('ktCrew1',52,{L:'reach',R:'reach',lift:0.6,expr:'strain',headTilt:-sway,tilt:q(Math.sin(f*.14+1.5)*7,1),bob},[0.35,DECK+0.62,60.85],{s:1.2,blob:false});
 put('ktCrew2',53,{L:'reach',R:'belly',lift:0.55,expr:'shock',headTilt:sway,bob},[-1.8,DECK+0.62,60.6],{s:1.14,blob:false});
 put('ktCrew4',54,{L:'up',R:'up',lift:wave,expr:'shock',headTilt:q(Math.sin(f*.4)*9,1),
  bob:q(Math.sin(f*.22)*0.14,3)},
  [lerp(2.62,1.72,t),lerp(DECK-0.55,DECK+0.1,t),61.35],{s:1.22,blob:false});
 break;}
case 'ktlorita':{
 put('thor',61,{L:'cheek',R:'point',lift:0.4,expr:'sad',headTilt:q(Math.sin(f*.25)*6,1),bob},[59.35,DECK+0.58,60.95],{s:1.34,blob:false});
 put('ktCrew3',62,{L:'cheek',R:'belly',expr:'sad',headTilt:-7,bob},[60.85,DECK+0.58,60.55],{s:1.18,blob:false});
 put('ktCrew5',63,{L:'cross',R:'cross',expr:'sad',headTilt:6,bob},[58.1,DECK+0.58,60.35],{s:1.12,blob:false});
 break;}
case 'ktlogs':{
 put('thor',71,{L:'point',R:'reach',lift:0.35,expr:'calm',headTilt:8,bob},[119.25,DECK+0.52,61.15],{s:1.34,blob:false});
 put('ktCrew1',72,{L:'reach',R:'reach',lift:0.5,expr:'strain',headTilt:9,bob},[120.75,DECK+0.52,60.75],{s:1.18,blob:false});
 put('ktCrew2',73,{L:'cheek',R:'point',lift:0.4,expr:'shock',headTilt:-8,bob},[118.05,DECK+0.52,60.5],{s:1.14,blob:false});
 break;}
case 'ktreef':{
 const jolt=q(Math.sin(f*.6)*4,1);
 put('thor',81,{L:'up',R:'reach',lift:0.7,expr:'shock',headTilt:jolt,tilt:q(6+jolt,1),bob},[179.35,DECK+0.72,60.95],{s:1.34,blob:false});
 put('ktCrew1',82,{L:'reach',R:'reach',lift:0.6,expr:'strain',headTilt:-jolt,tilt:q(7-jolt,1),bob},[180.85,DECK+0.72,60.55],{s:1.18,blob:false});
 put('ktCrew3',83,{L:'up',R:'cheek',lift:wave,expr:'shock',headTilt:jolt,tilt:q(5+jolt,1),bob},[178.15,DECK+0.72,60.45],{s:1.14,blob:false});
 put('ktCrew5',84,{L:'reach',R:'belly',lift:0.5,expr:'strain',headTilt:-6,tilt:6,bob},[181.75,DECK+0.66,59.9],{s:1.08,blob:false});
 break;}
case 'ktwade':{
 const t=smooth(clamp((u-0.05)/0.85));
 const names=['thor',...CREW];
 names.forEach((nm,i)=>{const col=i%3,row=Math.floor(i/3);
  const px=[-1.75,0,1.75][col]+(row?0.45:-0.2);
  const pz=lerp(119.15-row*0.95,121.55-row*0.95,t);
  put(nm,900+i,{L:'swing',R:i===0?'up':'swing',sw:q(Math.sin(f*.42+i*1.7),2),
   lift:i===0?wave:0,expr:'calm',headTilt:(i%2?5:-5),
   bob:q(Math.abs(Math.sin(f*.42+i*1.7))*0.055,3)},
   [px,DECK+0.02,pz],{s:i===0?1.4:1.24,blob:false});});
 break;}
case 'ktmuseum':{
 put('ktVis1',101,{L:'belly',R:'point',lift:0.45,expr:'shock',headTilt:-6},[58.15,DECK,120.95],{s:1.26});
 put('ktVis2',102,{L:'cheek',R:'belly',expr:'neutral',headTilt:5},[59.35,DECK,121.15],{s:1.3});
 put('ktVis3',103,{L:'belly',R:'up',lift:wave,expr:'calm',headTilt:-5},[60.95,DECK,121.05],{s:1.28});
 put('ktVis4',104,{L:'cross',R:'cross',expr:'stubborn',headTilt:q(Math.sin(f*.4)*7,1)},[62.1,DECK,120.9],{s:1.2});
 put('ktCrew2',105,{L:'point',R:'belly',lift:0.4,expr:'calm',headTilt:5},[57.25,DECK,120.55],{s:1.1});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
