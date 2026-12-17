// Grace Darling, Farne Islands 7 Sept 1838. 879f 29.31s VO, 79 words. Living check CLEAR (d.1842 aged 26).
// S1 row 0-158 | S2 wreck 159-330 | S3 window 331-402 | S4 lifeboat 403-462
// S5 launch 463-532 | S6 mile 533-602 | S7 reef 603-705 | S8 nine 706-805 | S9 museum 806-878.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=879,DECK=2;
export const SHOTS=[
{id:'row',a:0,b:158,light:'storm',drift:1.8},{id:'wreck',a:159,b:330,light:'storm',drift:1.6},
{id:'window',a:331,b:402,light:'night',drift:1.2},{id:'lifeboat',a:403,b:462,light:'storm',drift:1.6},
{id:'launch',a:463,b:532,light:'dawn',drift:1.6},{id:'mile',a:533,b:602,light:'storm',drift:1.8},
{id:'reef',a:603,b:705,light:'dawn',drift:1.5},{id:'nine',a:706,b:805,light:'night',drift:1.3},
{id:'museum',a:806,b:878,light:'day',drift:1.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[8];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=900,JAM_F=900;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
storm:{...base,az:115,el:30,hemi:2.7,sun:'#c8d4e4',sunI:1.55,sky:'#9aa8b8',ground:'#4a5a5e',fog:'#a8b4bc',skyTop:'#4a5e74',skyHor:'#c8c4b4',sat:1.02,vig:.3},
dawn:{...base,az:100,el:28,hemi:2.6,sun:'#ffd8a8',sunI:1.95,sky:'#c8d4e4',ground:'#6a6a5e',fog:'#d0c8b4',skyTop:'#5a7aa8',skyHor:'#f0cfa4',sat:1.08,vig:.24},
night:{...base,az:215,el:35,hemi:2.7,sun:'#ffb060',sunI:1.5,sky:'#8a7a68',ground:'#3e3228',fog:'#6a5a48',skyTop:'#2e3448',skyHor:'#7a6a58',sat:1.06,vig:.32},
day:{...base,hemi:2.6,sunI:2.15,sky:'#c4d8ec',ground:'#8a7a62',fog:'#d8dcc8',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=58)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.7],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('row',0,158,0,5.9,13.2,-0.05,4.55,-0.8);
cam('wreck',159,330,60,6.0,14.2,59.95,4.65,-1.0);
cam('window',331,402,120,5.6,12.2,119.95,4.5,-0.6);
cam('lifeboat',403,462,180,5.9,13.6,179.95,4.6,-0.8);
cam('launch',463,532,0,5.9,73.2,-0.05,4.6,59.0);
cam('mile',533,602,60,6.1,73.6,59.95,4.7,58.8);
cam('reef',603,705,120,5.9,73.1,119.95,4.6,59.0);
cam('nine',706,805,180,5.7,72.6,179.95,4.55,58.8);
cam('museum',806,878,0,5.9,134.4,-0.05,4.65,118.9);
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
const warm=(S.light==='night');
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:warm?'#ffe9cf':'#fff6e6',...extra}));};
const rowBob=q(0.05*Math.sin(f*0.16),3), rowTilt=q(5*Math.sin(f*0.16+0.7),1);
const wave=q(0.55+0.4*Math.sin(f*.45),2);
switch(S.id){
case 'row':
 put('grace',101,{L:'belly',R:'belly',expr:'sad',bob:rowBob,tilt:rowTilt,headTilt:-5},[-1.05,DECK+0.55,0.55],{s:1.28,blob:false});
 put('william',102,{L:'belly',R:'belly',expr:'sad',bob:q(0.05*Math.sin(f*0.16+0.4),3),tilt:q(5*Math.sin(f*0.16+1.1),1),headTilt:6},[1.15,DECK+0.55,0.45],{s:1.3,blob:false});
 break;
case 'wreck':
 put('survivor1',201,{L:'up',R:'belly',lift:wave,expr:'shock',headTilt:-8},[57.9,DECK+1.75,-1.1],{s:1.02,blob:false});
 put('sarah',202,{L:'cheek',R:'up',lift:q(0.5+0.25*Math.sin(f*.6),2),expr:'sad',headTilt:7},[59.15,DECK+1.95,-1.3],{s:1.05,blob:false});
 put('survivor2',203,{L:'belly',R:'up',lift:wave,expr:'shock',headTilt:5},[60.5,DECK+1.85,-1.2],{s:1.02,blob:false});
 put('survivor5',204,{L:'up',R:'up',lift:q(0.55+0.2*Math.sin(f*.55+2),2),expr:'sad',headTilt:-6},[61.8,DECK+1.65,-1.0],{s:0.98,blob:false});
 break;
case 'window':
 put('graceNight',301,{L:'belly',R:'point',lift:q(0.4+0.1*Math.sin(f*.5),2),expr:'shock',headTilt:-6},[119.35,DECK,1.55],{s:1.32});
 put('mother',302,{L:'cheek',R:'belly',expr:'sad',headTilt:6},[121.95,DECK,0.7],{s:1.18});
 break;
case 'lifeboat':
 put('crew1',401,{L:'up',R:'belly',lift:q(0.5+0.18*Math.sin(f*.6),2),expr:'shock',headTilt:-7},[177.25,DECK+0.55,1.9],{s:1.26});
 put('crew2',402,{L:'belly',R:'cheek',expr:'sad',headTilt:8,tilt:4},[182.8,DECK+0.55,1.9],{s:1.26});
 put('survivor6',403,{L:'belly',R:'point',lift:0.42,expr:'sad',headTilt:-5},[176.35,DECK+0.55,-0.4],{s:1.12});
 break;
case 'launch':{
 const slide=smooth(clamp((u-0.1)/0.8));
 put('grace',501,{L:'belly',R:'belly',expr:'sad',bob:rowBob,tilt:rowTilt,headTilt:-5},[-1.15+slide*0.9,DECK+0.75-slide*0.35,60.55],{s:1.24,blob:false});
 put('william',502,{L:'belly',R:'belly',expr:'sad',bob:q(0.05*Math.sin(f*0.16+0.4),3),tilt:q(5*Math.sin(f*0.16+1.1),1),headTilt:6},[0.95+slide*0.9,DECK+0.75-slide*0.35,60.45],{s:1.26,blob:false});
 put('mother',503,{L:'belly',R:'up',lift:wave,expr:'sad',headTilt:5},[2.95,DECK+0.55,56.95],{s:1.14});
 break;}
case 'mile':
 put('grace',601,{L:'belly',R:'belly',expr:'sad',bob:rowBob,tilt:rowTilt,headTilt:-5},[58.95,DECK+0.5,60.45],{s:1.2,blob:false});
 put('william',602,{L:'belly',R:'belly',expr:'sad',bob:q(0.05*Math.sin(f*0.16+0.4),3),tilt:q(5*Math.sin(f*0.16+1.1),1),headTilt:6},[61.05,DECK+0.5,60.35],{s:1.22,blob:false});
 break;
case 'reef':{
 const step=smooth(clamp((u-0.15)/0.65));
 put('grace',701,{L:'belly',R:'belly',expr:'sad',bob:q(0.035*Math.sin(f*0.16),3),tilt:q(3.5*Math.sin(f*0.16+0.7),1),headTilt:-6},[118.45,DECK+0.55,60.55],{s:1.26,blob:false});
 put('william',702,{L:'belly',R:'point',lift:q(0.42+0.14*Math.sin(f*.45),2),expr:'sad',headTilt:6},[120.3,DECK+0.55,60.45],{s:1.28,blob:false});
 put('sarah',703,{L:'cheek',R:'belly',expr:'sad',headTilt:7,tilt:q(-4+step*4,1)},[122.15-step*1.15,DECK+1.25-step*0.7,59.7],{s:1.14,blob:false});
 put('survivor1',704,{L:'up',R:'belly',lift:wave,expr:'sad',headTilt:-6},[123.25,DECK+1.35,58.9],{s:1.02,blob:false});
 put('survivor2',705,{L:'belly',R:'up',lift:wave,expr:'sad',headTilt:5},[121.55,DECK+1.45,58.7],{s:1.0,blob:false});
 break;}
case 'nine':{
 const names=['sarah','survivor1','survivor2','survivor3','survivor4','survivor5','survivor6','survivor7','survivor8'];
 names.forEach((n,i)=>{const col=i%5,row=Math.floor(i/5);
  put(n,801+i,{L:'cross',R:'cross',expr:i%3?'tired':'sad',headTilt:(i%2?6:-6)},[177.7+col*1.15+(row?0.57:0),DECK,60.7-row*1.4],{s:1.02-row*0.06});});
 put('grace',815,{L:'belly',R:'point',lift:q(0.42+0.12*Math.sin(f*.5),2),expr:'neutral',headTilt:-4},[177.05,DECK,61.7],{s:1.22});
 put('mother',816,{L:'belly',R:'belly',expr:'neutral',headTilt:5},[182.95,DECK,61.6],{s:1.18});
 break;}
case 'museum':
 put('curator',901,{L:'belly',R:'point',lift:q(0.45+0.14*Math.sin(f*.45),2),expr:'neutral',headTilt:-4},[-3.05,DECK,121.5],{s:1.26});
 put('gdVisitorF',902,{L:'cheek',R:'belly',expr:'shock',headTilt:5},[2.85,DECK,121.9],{s:1.24});
 put('gdVisitor',903,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:-5},[3.45,DECK,120.7],{s:1.08});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
