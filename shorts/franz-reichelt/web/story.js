// Franz Reichelt, Paris 1912. 877f 29.23s VO, 79 words. Living check CLEAR (d.4 Feb 1912).
// S1 permit 0-112 | S2 jumped instead 113-175 | S3 tailor 176-261 | S4 dummy drops 262-381
// S5 broken leg 382-487 | S6 arrives 488-586 | S7 stop him 587-650 | S8 leap 651-735
// S9 limp cutaway 736-819 | S10 permit DUMMY 820-876. Diegetic: DUMMY, 4 FEB 1912, 57 m, 1911.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=877,DECK=2;
export const SHOTS=[
{id:'permit',a:0,b:112,light:'office',drift:.5},{id:'instead',a:113,b:175,light:'day',drift:.6},
{id:'tailor',a:176,b:261,light:'office',drift:.5},{id:'dummy',a:262,b:381,light:'day',drift:.55},
{id:'leg',a:382,b:487,light:'day',drift:.5},{id:'arrive',a:488,b:586,light:'day',drift:.6},
{id:'stop',a:587,b:650,light:'day',drift:.55},{id:'leap',a:651,b:735,light:'day',drift:.6},
{id:'limp',a:736,b:819,light:'sombre',drift:.45},{id:'permitclose',a:820,b:876,light:'office',drift:.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=850,JAM_F=850;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,sky:'#bcd2ec',ground:'#6a7a4a',fog:'#b8c8d8',skyTop:'#4a7ab8',skyHor:'#dce8ee',sat:1.08,vig:.22},
office:{...base,az:215,el:42,hemi:1.95,sun:'#ffe4bc',sunI:1.5,sky:'#cbb894',ground:'#5a4a38',fog:'#b8a888',skyTop:'#6a7a96',skyHor:'#e8d8b8',sat:1.05,vig:.26},
sombre:{...base,az:205,el:40,hemi:1.75,sun:'#e8d8c0',sunI:1.35,sky:'#9aa8b8',ground:'#5a6258',fog:'#a8b0b4',skyTop:'#5a708c',skyHor:'#d4d8d4',sat:.94,vig:.32}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
// Stations: permit(0,0) instead(60,0) tailor(120,0) dummy(180,0)
// leg(0,60) arrive(60,60) stop(120,60) leap(180,60) limp(0,120) permitclose(60,120)
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
cam('permit',0,112,0,4.65,7.4,-0.05,4.2,-1.2);
cam('instead',113,175,60,4.95,9.2,59.95,4.4,-1.6);
cam('tailor',176,261,120,4.6,7.4,119.95,4.2,-1.2);
cam('dummy',262,381,180,5.05,9.0,179.9,4.55,-1.6);
cam('leg',382,487,0,4.65,67.6,-0.05,4.2,58.8);
cam('arrive',488,586,60,4.95,69.7,59.95,4.4,58.4);
cam('stop',587,650,120,4.8,68.2,119.95,4.35,58.8);
cam('leap',651,735,180,5.0,69.2,179.95,4.45,58.4);
cam('limp',736,819,0,5.0,129.0,-0.05,4.45,118.4);
cam('permitclose',820,876,60,4.6,127.3,59.95,4.15,118.6,54);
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
const suit=(seed,o,pos,extra={})=>{const id=idl(f,seed);const oo={seed,blink:blinkAt(f,seed),bob:id.bob,flap:q(f*.22+seed,2),...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)};
out.push({key:'franzSuit'+JSON.stringify(oo),draw:p=>T.franzFront(p,oo),x:pos[0],y:pos[1],z:pos[2],tint:'#fff4dc',...extra});};
const step=q((f%36)/36,3);
switch(S.id){
case 'permit':
 put('franz',101,{L:'belly',R:'point',expr:'calm'},[-1.42,DECK,0.85],{s:1.26});
 put('police',102,{L:'belly',R:'write',expr:'stubborn',headTilt:5},[1.42,DECK,0.7],{s:1.28});
 put('dummy',103,{L:'hang',R:'hang',expr:'faint'},[2.75,DECK,-1.5],{s:1.08});
 break;
case 'instead':
 suit(201,{suit:'open',L:'upHand',R:'upHand',expr:'stubborn'},[60,DECK,0.4],{s:1.34});
 put('onlooker1',202,{L:'cheek',R:'cheek',expr:'shock'},[57.9,DECK,-0.7],{s:1.14});
 put('press',203,{L:'belly',R:'point',expr:'shock'},[62.15,DECK,-0.7],{s:1.14});
 break;
case 'tailor':
 put('franz',301,{L:'write',R:'write',expr:'calm',headTilt:7},[118.75,DECK,0.75],{s:1.28});
 put('dummy',302,{L:'hang',R:'hang',expr:'faint'},[121.35,DECK,0.95],{s:1.16});
 put('onlooker2',303,{L:'belly',R:'point',expr:'neutral'},[119.95,DECK,-1.7],{s:1.1});
 break;
case 'dummy':{
 // first dummy descends slowly canopy-open, second drops limp and fast
 const second=u>=0.55, uu=second?(u-0.55)/0.45:u/0.55;
 const y=DECK+3.55-(second?uu*uu*3.3:smooth(uu)*2.45);
 suit(401,{who:'dummy',suit:second?'limp':'open',L:'upHand',R:'upHand',expr:'faint',tilt:second?uu*14:0},[179.15,y,0.35],{s:1.02,blob:false});
 put('franz',402,{L:'belly',R:'point',expr:second?'shock':'calm'},[181.65,DECK,0.7],{s:1.24});
 put('onlooker1',403,{L:'cheek',R:'hang',expr:second?'shock':'neutral'},[177.75,DECK,0.45],{s:1.16});
 break;}
case 'leg':
 put('franz',501,{L:'hang',R:'reach',expr:'sad',headTilt:4},[-0.35,DECK,60.7],{s:1.3});
 put('onlooker2',502,{L:'cheek',R:'belly',expr:'shock'},[1.55,DECK,60.45],{s:1.2});
 put('onlooker1',503,{L:'belly',R:'point',expr:'neutral'},[-1.95,DECK,60.1],{s:1.14});
 break;
case 'arrive':{
 const x=58.85+smooth(u)*1.9;
 suit(601,{suit:'worn',L:'swing',R:'swing',expr:'stubborn',walk:true,step,sw:q(Math.sin(f*.35),2)},[x,DECK,60.65],{s:1.32});
 put('press',602,{L:'belly',R:'point',expr:'shock'},[57.85,DECK,60.3],{s:1.16});
 put('onlooker2',603,{L:'cheek',R:'cheek',expr:'shock'},[62.2,DECK,60.25],{s:1.16});
 put('police',604,{L:'hang',R:'point',expr:'stubborn'},[62.35,DECK,59.0],{s:1.1});
 break;}
case 'stop':
 suit(701,{suit:'worn',L:'hip',R:'hip',expr:'stubborn'},[120,DECK,60.55],{s:1.34});
 put('onlooker1',702,{L:'reach',R:'upHand',expr:'shock',wv:q(f*.4,2)},[118.15,DECK,60.35],{s:1.22});
 put('onlooker2',703,{L:'upHand',R:'reach',expr:'shock',wv:q(f*.4+2,2)},[121.85,DECK,60.35],{s:1.22});
 put('police',704,{L:'hang',R:'point',expr:'stubborn'},[122.65,DECK,59.2],{s:1.1});
 break;
case 'leap':{
 const k=smooth(clamp((u-0.35)/0.6));
 suit(801,{suit:'open',L:'upHand',R:'upHand',expr:'stubborn',tilt:k*7},[180+k*0.55,DECK+0.25+k*0.75-k*k*0.55,60.9+k*0.7],{s:1.36,blob:false});
 put('onlooker1',802,{L:'cheek',R:'cheek',expr:'shock'},[178.05,DECK,60.2],{s:1.16});
 put('press',803,{L:'belly',R:'point',expr:'shock'},[182.0,DECK,60.15],{s:1.16});
 break;}
case 'limp':{
 const y=DECK+2.35-smooth(u)*1.55;
 suit(901,{suit:'limp',L:'upHand',R:'upHand',expr:'shock',tilt:q(Math.sin(f*.07)*5,1)},[0,y,120.6],{s:1.38,blob:false});
 put('press',902,{L:'belly',R:'point',expr:'shock'},[-2.15,DECK,120.3],{s:1.12});
 put('onlooker2',903,{L:'cheek',R:'cheek',expr:'sad'},[2.2,DECK,120.3],{s:1.12});
 break;}
case 'permitclose':
 put('police',1001,{L:'belly',R:'point',expr:'sad',headTilt:5},[58.5,DECK,120.5],{s:1.2});
 put('dummy',1002,{L:'hang',R:'hang',expr:'faint'},[61.55,DECK,120.35],{s:1.14});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
