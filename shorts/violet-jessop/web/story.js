// Violet Jessop 992f 33.08s VO. Living check CLEAR d.1971.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=992,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:119,light:'day',drift:.7},{id:'collision',a:120,b:269,light:'day',drift:.6},
{id:'afloat',a:270,b:329,light:'day',drift:.6},{id:'iceberg',a:330,b:434,light:'night',drift:.5},
{id:'lifeboat',a:435,b:494,light:'night',drift:.5},{id:'britannic',a:495,b:644,light:'aegean',drift:.6},
{id:'sinking',a:645,b:719,light:'aegean',drift:.6},{id:'propellers',a:720,b:824,light:'aegean',drift:.7},
{id:'decades',a:825,b:914,light:'golden',drift:.6},{id:'coda',a:915,b:991,light:'golden',drift:.4}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=960,JAM_F=960;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a5a6a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
aegean:{az:195,el:58,sky:'#a8d0e8',ground:'#3a6a7a',hemi:2.0,sun:'#ffffff',sunI:2.1,fog:'#d8ecf4',fogNear:60,fogFar:340,skyTop:'#2f7fc4',skyHor:'#e6f2f8',sat:1.12,waterDeep:'#1f6a8a',waterShal:'#4aa8c0',glint:'#fff',vig:.14,shadowExt:55},
night:{az:230,el:38,sky:'#5a6a9a',ground:'#22304a',hemi:1.45,sun:'#b8c8ff',sunI:1.25,fog:'#2a3858',fogNear:40,fogFar:280,skyTop:'#101c3c',skyHor:'#3a4c78',sat:1.05,waterDeep:'#12263e',waterShal:'#2a4a6a',glint:'#cfe0ff',vig:.3,shadowExt:50},
golden:{az:238,el:26,sky:'#a8a0b8',ground:'#5a5a44',hemi:1.7,sun:'#ffc890',sunI:1.8,fog:'#e0c8a8',fogNear:45,fogFar:300,skyTop:'#5a7ab0',skyHor:'#f4d8a8',sat:1.1,waterDeep:'#2a5a78',waterShal:'#6aa8b8',glint:'#ffe0b0',vig:.22,shadowExt:55}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={
hook:[{f:0,pos:[.7,5.6,12.6],look:[0,4.9,-1],fov:50},{f:119,pos:[-.5,5.3,11.8],look:[-.1,4.8,-1],fov:49}],
collision:[{f:120,pos:[60.7,5.7,13.0],look:[60,5.0,-1],fov:50},{f:269,pos:[59.5,5.4,12.2],look:[60,4.9,-1],fov:49}],
afloat:[{f:270,pos:[120.7,5.6,12.8],look:[120,4.9,-1],fov:50},{f:329,pos:[119.6,5.35,12.1],look:[120,4.85,-1],fov:49}],
iceberg:[{f:330,pos:[180.7,5.7,13.0],look:[180,5.0,-1],fov:50},{f:434,pos:[179.5,5.4,12.2],look:[180,4.9,-1],fov:49}],
lifeboat:[{f:435,pos:[.7,5.5,12.8],look:[0,4.8,59],fov:50},{f:494,pos:[-.5,5.25,12.1],look:[0,4.7,59],fov:49}],
britannic:[{f:495,pos:[60.7,5.7,73.0],look:[60,5.0,59],fov:50},{f:644,pos:[59.5,5.4,72.2],look:[60,4.9,59],fov:49}],
sinking:[{f:645,pos:[120.7,5.6,72.8],look:[120,4.9,59],fov:50},{f:719,pos:[119.6,5.35,72.1],look:[120,4.85,59],fov:49}],
propellers:[{f:720,pos:[180.7,5.6,72.9],look:[180,4.9,59],fov:50},{f:824,pos:[179.5,5.35,72.1],look:[180,4.85,59],fov:49}],
decades:[{f:825,pos:[.7,5.6,132.8],look:[0,4.9,119],fov:50},{f:914,pos:[-.5,5.35,132.1],look:[0,4.85,119],fov:49}],
coda:[{f:915,pos:[60.6,5.5,132.4],look:[60,4.9,119],fov:49},{f:991,pos:[60.1,5.3,131.5],look:[60.05,4.85,119.4],fov:47}]};
// fix lifeboat cam z (station 0,60)
CAMS.lifeboat=[{f:435,pos:[.7,5.5,72.8],look:[0,4.8,59],fov:50},{f:494,pos:[-.5,5.25,72.1],look:[0,4.7,59],fov:49}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
switch(S.id){
case 'hook':
 put('violet',301,{L:'belly',R:'belly',basket:true,expr:'grin'},[-1.15,DECK,1.35],{s:1.28});
 put('passengerF',302,{L:'wave',R:'hang',wv:f*.4,expr:'grin'},[1.7,DECK,1.15],{s:1.1,flip:true});
 put('officer',303,{L:'hip',R:'point',expr:'calm'},[2.55,DECK,.55],{s:1.05,flip:true});
 put('passenger',304,{L:'hang',R:'wave',wv:f*.35+2,expr:'grin'},[-2.55,DECK,.7],{s:1.02});break;
case 'collision':
 put('violet',305,{L:'cheek',R:'point',expr:u<.42?'nervous':'shock'},[58.55,DECK,1.4],{s:1.24});
 put('officer',306,{L:'point',R:'point',expr:'shock'},[61.95,DECK,1.25],{s:1.12,flip:true});
 put('sailor',307,{L:'cheek',R:'hang',expr:'shock'},[57.35,DECK,.8],{s:1.0});break;
case 'afloat':
 put('violet',308,{L:'hang',R:'wave',wv:f*.45,expr:'grin'},[118.75,DECK,1.35],{s:1.24});
 put('passengerF',309,{L:'wave',R:'hang',wv:f*.4+1,expr:'grin'},[121.75,DECK,1.2],{s:1.08,flip:true});
 put('officer',310,{L:'hip',R:'wave',wv:f*.35,expr:'calm'},[122.75,DECK,.65],{s:1.0,flip:true});break;
case 'iceberg':
 put('violet',311,{L:'cheek',R:'point',expr:'shock',tilt:q(-3-u*4,1)},[178.65,DECK,1.4],{s:1.24});
 put('passengerF',312,{L:'cheek',R:'cheek',expr:'shock',tilt:q(-3-u*4,1)},[181.6,DECK,1.25],{s:1.1,flip:true});
 put('officer',313,{L:'point',R:'point',expr:'shock',tilt:q(-3-u*4,1)},[182.35,DECK,.65],{s:1.02,flip:true});break;
case 'lifeboat':{const bobY=DECK-.45+Math.sin(f*.09)*.07;
 put('violet',314,{L:'hang',R:'wave',wv:f*.4,expr:'nervous',bob:0},[-.95,bobY,61.55],{s:1.18,blob:false});
 put('passengerF',315,{L:'cheek',R:'hang',expr:'sad',bob:0},[.85,bobY,61.5],{s:1.05,flip:true,blob:false});
 put('passenger',316,{L:'hang',R:'point',expr:'shock',bob:0},[1.95,bobY-.05,61.35],{s:.98,blob:false});
 put('child',317,{L:'cheek',R:'hang',expr:'sad',bob:0},[-2.0,bobY-.02,61.4],{s:.85,blob:false});break;}
case 'britannic':
 put('violetNurse',318,{L:'belly',R:'belly',basket:true,expr:u<.5?'calm':'shock'},[58.75,DECK,61.35],{s:1.24});
 put('nurse2',319,{L:'cheek',R:'point',expr:u<.5?'calm':'shock'},[61.85,DECK,61.2],{s:1.08,flip:true});
 put('officer',320,{L:'hip',R:'point',expr:u<.5?'calm':'shock'},[62.8,DECK,60.65],{s:1.0,flip:true});break;
case 'sinking':{const bobY=DECK-.55+Math.sin(f*.1)*.06;
 put('violetNurse',321,{L:'point',R:'hang',expr:'nervous',bob:0},[118.9,bobY,61.55],{s:1.16,blob:false});
 put('nurse2',322,{L:'cheek',R:'hang',expr:'sad',bob:0},[120.85,bobY,61.5],{s:1.02,flip:true,blob:false});
 put('passenger',323,{L:'hang',R:'point',expr:'shock',bob:0},[121.95,bobY-.05,61.35],{s:.95,blob:false});break;}
case 'propellers':{
 // jump arc u .28-.52 from boat (left) to water (right of centre), then bob with bandage
 const jt=clamp((u-.28)/.24), je=smooth(jt);
 const vx=180-1.55+je*2.35, vy=jt<1?DECK-.55+Math.sin(jt*Math.PI)*1.55-je*.95:DECK-1.5+Math.sin(f*.11)*.09;
 put('violetNurse',324,{L:jt<1?'reach':'wave',R:jt<1?'reach':'cheek',wv:f*.45,expr:jt<1?'shock':'nervous',bandage:jt>=1,bob:0,tilt:q(jt<1?Math.sin(jt*Math.PI)*-14:Math.sin(f*.1)*3,1)},[vx,vy,61.65],{s:1.18,blob:false});
 const bobY=DECK-.55+Math.sin(f*.1+2)*.06;
 put('nurse2',325,{L:'cheek',R:'point',expr:'shock',bob:0},[177.95,bobY,61.5],{s:1.0,blob:false});
 put('passenger',326,{L:'point',R:'point',expr:'shock',bob:0},[182.45,DECK-.6+Math.sin(f*.09)*.06,61.45],{s:.95,flip:true,blob:false});break;}
case 'decades':
 put('violetOld',327,{L:'belly',R:'belly',basket:true,expr:'grin'},[-1.25,DECK,121.35],{s:1.24});
 put('passengerF',328,{L:'wave',R:'hang',wv:f*.4,expr:'grin'},[1.75,DECK,121.2],{s:1.08,flip:true});
 put('passenger',329,{L:'hang',R:'wave',wv:f*.35+2,expr:'grin'},[2.5,DECK,120.65],{s:1.0,flip:true});
 put('officer',330,{L:'hip',R:'point',expr:'calm'},[-2.55,DECK,120.75],{s:1.0});break;
case 'coda':
 put('violetOld',331,{L:'hang',R:'wave',wv:f*.45,expr:'grin'},[59.15,DECK,121.4],{s:1.3});
 put('passengerF',332,{L:'reach',R:'reach',lift:.2,expr:'grin'},[61.95,DECK,121.2],{s:1.08,flip:true});
 put('officer',333,{L:'reach',R:'hang',lift:.15,expr:'grin'},[57.55,DECK,120.85],{s:1.02});break;
default:break;}
return out;};
export const fxAt=()=>[];
