// Annie Edson Taylor 805f 26.82s VO. Living check CLEAR d.29 Apr 1921.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=805,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:149,light:'day',drift:.7},{id:'claimed',a:150,b:254,light:'day',drift:.5},
{id:'cat',a:255,b:344,light:'day',drift:.6},{id:'pump',a:345,b:449,light:'day',drift:.6},
{id:'adrift',a:450,b:509,light:'day',drift:.6},{id:'falls',a:510,b:614,light:'day',drift:.5},
{id:'found',a:615,b:674,light:'day',drift:.6},{id:'fortune',a:675,b:734,light:'golden',drift:.4},
{id:'photos',a:735,b:804,light:'golden',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[8];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=770,JAM_F=770;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a5a6a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
golden:{az:238,el:26,sky:'#a8a0b8',ground:'#5a5a44',hemi:1.7,sun:'#ffc890',sunI:1.8,fog:'#e0c8a8',fogNear:45,fogFar:300,skyTop:'#5a7ab0',skyHor:'#f4d8a8',sat:1.1,waterDeep:'#2a5a78',waterShal:'#6aa8b8',glint:'#ffe0b0',vig:.22,shadowExt:55}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const ST={hook:[0,0],claimed:[60,0],cat:[120,0],pump:[180,0],adrift:[0,60],falls:[60,60],found:[120,60],fortune:[180,60],photos:[0,120]};
const CAMS={};
for(const S of SHOTS){const[sx,sz]=ST[S.id];
 CAMS[S.id]=[{f:S.a,pos:[sx+.7,5.6,sz+12.6],look:[sx,4.9,sz-1],fov:50},{f:S.b,pos:[sx-.5,5.3,sz+11.8],look:[sx-.1,4.8,sz-1],fov:49}];}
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
 put('annie',401,{L:'hang',R:'point',expr:'grin'},[-1.55,DECK,1.45],{s:1.28});
 put('friendM',402,{L:'hip',R:'wave',wv:f*.4,expr:'grin'},[2.6,DECK,1.1],{s:1.08,flip:true});
 put('passengerF',403,{L:'cheek',R:'hang',expr:'shock'},[-2.6,DECK,.8],{s:1.02});break;
case 'claimed':
 put('annie',404,{L:'cheek',R:'belly',expr:'grin'},[58.35,DECK,1.5],{s:1.28});
break;
case 'cat':
 put('annie',407,{L:'cheek',R:'point',expr:u<.4?'shock':'grin'},[118.35,DECK,1.45],{s:1.26});
 put('friendM2',408,{L:'point',R:'cheek',expr:u<.4?'shock':'grin'},[122.15,DECK,1.2],{s:1.08,flip:true});break;
case 'pump':
 put('annie',409,{L:'hang',R:'wave',wv:f*.4,expr:'nervous'},[177.8,DECK,1.45],{s:1.26});
 put('friendM',410,{L:'reach',R:'reach',lift:.35+Math.sin(f*.55)*.25,expr:'calm',bob:q(Math.abs(Math.sin(f*.55))*.06,3)},[182.0,DECK,1.3],{s:1.1,flip:true});
 put('friendM2',411,{L:'point',R:'reach',lift:.5,expr:'nervous'},[178.95,DECK,.7],{s:1.0,flip:true});break;
case 'adrift':{const bobY=1.28+Math.sin(f*.1)*.06;
 put('friendM',412,{L:'wave',R:'hang',wv:f*.45,expr:'nervous',bob:0},[-2.35,bobY,61.55],{s:1.08,blob:false});
 put('friendM2',413,{L:'hang',R:'point',expr:'shock',bob:0},[-1.15,bobY,61.45],{s:1.0,blob:false});break;}
case 'falls':
 put('passengerF',414,{L:'cheek',R:'point',expr:'shock'},[57.65,DECK,61.5],{s:1.05});
 put('friendM',415,{L:'point',R:'cheek',expr:'shock'},[62.35,DECK,61.4],{s:1.05,flip:true});break;
case 'found':
 put('annie',416,{L:'hang',R:'wave',wv:f*.4,expr:'grin',bandage:true},[118.45,DECK,61.5],{s:1.26});
 put('friendM',417,{L:'reach',R:'reach',lift:.3,expr:'grin'},[121.95,DECK,61.25],{s:1.08,flip:true});
 put('passengerF',418,{L:'cheek',R:'hang',expr:'grin'},[122.65,DECK,60.7],{s:1.0,flip:true});break;
case 'fortune':
 put('annie',419,{L:'hang',R:'cheek',expr:'sad'},[178.35,DECK,61.6],{s:1.26});
 put('passenger',420,{L:'hang',R:'hang',expr:'calm'},[181.85,DECK,61.75],{s:1.0,flip:true});break;
case 'photos':
 put('annie',421,{L:'hang',R:'wave',wv:f*.45,expr:'grin'},[-1.45,DECK,121.5],{s:1.28});
 put('passengerF',422,{L:'wave',R:'hang',wv:f*.4,expr:'grin'},[1.35,DECK,121.25],{s:1.05,flip:true});
 put('friendM',423,{L:'reach',R:'reach',lift:.4,expr:'calm'},[2.65,DECK,120.7],{s:1.02,flip:true});
 put('passenger',424,{L:'hang',R:'wave',wv:f*.35+2,expr:'grin'},[-2.65,DECK,120.85],{s:1.0});break;
default:break;}
return out;};
export const fxAt=()=>[];
