// Mary Anning, Lyme Regis 1811-1823 + statue. 865f 28.84s VO, 79 words. Living check CLEAR (d.1847).
// S1 cliffs ichthyosaur 0-164 | S2 fossil stall 165-234 | S3 Joseph skull 1811 235-315
// S4 Mary spine 316-375 | S5 coins 376-455 | S6 beach 1823 456-519
// S7 plesiosaur wide 520-579 | S8 experts suspect/accept 580-659 | S9 paper blank 660-719
// S10 Geological Society door 720-779 | S11 bronze statue 780-864.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=865,DECK=2;
export const SHOTS=[
{id:'cliffs',a:0,b:164,light:'day',drift:.95},{id:'stall',a:165,b:234,light:'day',drift:.45},
{id:'joseph',a:235,b:315,light:'day',drift:.45},{id:'spine',a:316,b:375,light:'day',drift:.45},
{id:'coins',a:376,b:455,light:'office',drift:.45},{id:'beach23',a:456,b:519,light:'day',drift:.5},
{id:'plesio',a:520,b:579,light:'day',drift:.5},{id:'experts',a:580,b:659,light:'office',drift:.45},
{id:'paper',a:660,b:719,light:'office',drift:.4},{id:'door',a:720,b:779,light:'sombre',drift:.4},
{id:'statue',a:780,b:864,light:'day',drift:.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[10];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=850,JAM_F=850;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,hemi:2.55,sunI:2.2,sky:'#bcd2ec',ground:'#8a7a52',fog:'#c8d4dc',skyTop:'#4a86c8',skyHor:'#e8ecd8',sat:1.1,vig:.2},
office:{...base,az:215,el:42,hemi:2.4,sun:'#ffe4bc',sunI:1.85,sky:'#cbb894',ground:'#5a4a38',fog:'#c4b294',skyTop:'#7a8aa6',skyHor:'#eedcb8',sat:1.06,vig:.24},
sombre:{...base,az:205,el:40,hemi:2.15,sun:'#e8d8c0',sunI:1.65,sky:'#9aa8b8',ground:'#5a6258',fog:'#aeb6b4',skyTop:'#5a708c',skyHor:'#d8dcd4',sat:.95,vig:.3}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('cliffs',0,164,0,5.3,11.0,-0.05,4.5,-1.8);
cam('stall',165,234,60,4.9,9.6,59.95,4.4,-1.4);
cam('joseph',235,315,120,5.0,10.0,119.95,4.45,-1.6);
cam('spine',316,375,180,4.9,9.8,179.95,4.4,-1.5);
cam('coins',376,455,0,4.7,68.2,-0.05,4.25,58.9);
cam('beach23',456,519,60,5.1,70.6,59.95,4.5,58.2);
cam('plesio',520,579,120,5.3,71.2,119.95,4.55,58.0);
cam('experts',580,659,180,4.8,68.8,179.95,4.35,58.7);
cam('paper',660,719,0,4.7,128.2,-0.05,4.3,118.9);
cam('door',720,779,60,5.0,130.0,59.95,4.6,118.2);
cam('statue',780,864,120,5.2,129.9,119.95,4.75,118.2);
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
const step=q((f%36)/36,3), ham=q(Math.max(0,Math.sin(f*.55)),2);
switch(S.id){
case 'cliffs':
 put('maryYoung',101,{L:'belly',R:'reach',lift:ham,expr:'neutral',headTilt:6},[-1.25,DECK,1.35],{s:0.98});
 put('joseph',102,{L:'belly',R:'point',expr:'neutral',headTilt:-4},[1.3,DECK,0.9],{s:1.08});
 break;
case 'stall':
 put('motherMA',201,{L:'belly',R:'reach',expr:'calm'},[58.7,DECK,0.4],{s:1.18});
 put('maryYoung',202,{L:'belly',R:'belly',expr:'calm',headTilt:3},[59.75,DECK,0.5],{s:0.95});
 put('visitorM',203,{L:'belly',R:'reach',expr:'neutral',headTilt:5},[60.85,DECK,1.45],{s:1.22});
 put('visitorF',204,{L:'swing',R:'belly',expr:'neutral',walk:u<0.7,step,sw:q(Math.sin(f*.35),2)},[61.95-smooth(u)*0.18,DECK,2.15],{s:1.14});
 break;
case 'joseph':
 put('joseph',301,{L:'reach',R:'reach',lift:q(Math.max(0,Math.sin(f*.3)),2),expr:'neutral',headTilt:-6,tilt:-4},[118.75,DECK,1.15],{s:1.1});
 put('maryYoung',302,{L:'belly',R:'point',expr:'neutral',headTilt:-5},[121.35,DECK,1.3],{s:0.96});
 break;
case 'spine':
 put('maryYoung',401,{L:'belly',R:'reach',lift:q(0.35+0.3*Math.sin(f*.5),2),expr:'neutral',headTilt:8,tilt:3},[178.8,DECK,1.25],{s:0.98});
 put('motherMA',402,{L:'belly',R:'belly',expr:'calm'},[181.35,DECK,1.15],{s:1.16});
 break;
case 'coins':
 put('motherMA',501,{L:'belly',R:'reach',expr:'calm',headTilt:4},[-1.3,DECK,61.6],{s:1.2});
 put('buyerMA',502,{L:'belly',R:'reach',expr:'neutral',headTilt:5},[1.3,DECK,61.6],{s:1.26});
 put('maryYoung',503,{L:'belly',R:'belly',expr:'calm'},[-0.1,DECK,62.05],{s:0.95});
 break;
case 'beach23':
 put('maryAdult',601,{L:'belly',R:'reach',lift:ham,expr:'neutral',headTilt:6},[58.8,DECK,61.35],{s:1.2});
 break;
case 'plesio':
 put('maryAdult',701,{L:'belly',R:'point',expr:'calm',headTilt:-4},[121.45,DECK,61.15],{s:1.2});
 put('visitorM',702,{L:'belly',R:'belly',expr:'neutral',headTilt:-6},[118.6,DECK,61.5],{s:1.18});
 break;
case 'experts':{
 const accept=u>0.55;
 put('expert1',801,{L:'belly',R:'reach',lift:accept?0:0.45,expr:accept?'calm':'squint',headTilt:accept?q(Math.sin(f*.3)*4,1):7},[178.65,DECK,61.55],{s:1.24});
 put('expert2',802,{L:'cross',R:'cross',expr:accept?'calm':'squint',headTilt:accept?q(Math.sin(f*.3+1)*4,1):5},[181.4,DECK,61.55],{s:1.22});
 put('expert3',803,{L:'belly',R:'point',expr:accept?'calm':'neutral',headTilt:accept?q(Math.sin(f*.3+2)*4,1):6},[180.05,DECK,60.9],{s:1.12});
 break;}
case 'paper':
 put('expert1',901,{L:'belly',R:'point',expr:'neutral',headTilt:3},[-1.35,DECK,121.55],{s:1.22});
 put('expert2',902,{L:'belly',R:'belly',expr:'neutral'},[1.4,DECK,121.55],{s:1.2});
 break;
case 'door':
 put('maryAdult',1001,{L:'belly',R:'reach',lift:0.15,expr:'sad',headTilt:7},[60.0,DECK,121.65],{s:1.24});
 break;
case 'statue':
 put('statueMA',1101,{L:'belly',R:'belly',expr:'calm',bob:0,headTilt:0,tilt:0,blink:0},[120,DECK+1.25,119.2],{s:1.58,tint:'#c8a878'});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
