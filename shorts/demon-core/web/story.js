// Demon core / Louis Slotin — Los Alamos 1945-46. 901f 30.02s VO. Living check CLEAR (Slotin d.1946, Daghlian d.1945).
// Shots (all >= 64f): S1 hook 0-164 | S2 bricks 165-254 | S3 hospital25 255-318
// S4 demo 319-487 | S5 slip 488-584 | S6 knock 585-712 | S7 hospital9 713-779 | S8 remote 780-900.
// Diegetic texts: "14 lb" (S1), "25" (S3), "9" (S7). Max 1/frame.
// Stations DECK=2: hook(0,0) bricks(60,0) hosp25(120,0) demo(180,0)
// slip(0,60) knock(60,60) hosp9(120,60) remote(180,60). Cameras are WORLD coords,
// all inside the rooms (near walls local z=+9, i.e. world z 9 / 69).
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=901,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:164,light:'lab',drift:.7},{id:'bricks',a:165,b:254,light:'nightlab',drift:.5},
{id:'hosp25',a:255,b:318,light:'hosp',drift:.5},{id:'demo',a:319,b:487,light:'lab',drift:.5},
{id:'slip',a:488,b:584,light:'nightlab',drift:.6},{id:'knock',a:585,b:712,light:'lab',drift:.5},
{id:'hosp9',a:713,b:779,light:'hospdusk',drift:.5},{id:'remote',a:780,b:900,light:'foundry',drift:.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=545,JAM_F=545;
export const LIGHTS={
lab:{az:205,el:45,sky:'#c8c4b0',ground:'#5a5548',hemi:1.9,sun:'#ffe8c0',sunI:1.7,fog:'#c8c0a8',fogNear:40,fogFar:260,skyTop:'#6a7a8a',skyHor:'#e8dcc0',sat:1.06,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.2,shadowExt:40},
nightlab:{az:200,el:38,sky:'#7a7a72',ground:'#3a3a34',hemi:1.55,sun:'#ffd8a0',sunI:1.5,fog:'#5a5a52',fogNear:35,fogFar:240,skyTop:'#2a3040',skyHor:'#8a8a7a',sat:1.05,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.26,shadowExt:40},
hosp:{az:205,el:42,sky:'#d8d4c4',ground:'#6a6558',hemi:1.9,sun:'#fff0d0',sunI:1.6,fog:'#d8d0bc',fogNear:40,fogFar:260,skyTop:'#7a90a8',skyHor:'#f0e4c4',sat:1.04,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.2,shadowExt:40},
hospdusk:{az:225,el:28,sky:'#b0a4a0',ground:'#544c48',hemi:1.65,sun:'#ffb080',sunI:1.5,fog:'#b8a898',fogNear:38,fogFar:250,skyTop:'#4a4a6a',skyHor:'#e8b088',sat:1.05,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.24,shadowExt:40},
foundry:{az:200,el:40,sky:'#8a7a68',ground:'#443a30',hemi:1.65,sun:'#ffc080',sunI:1.8,fog:'#6a5a4a',fogNear:35,fogFar:240,skyTop:'#3a3230',skyHor:'#c89a6a',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.25,shadowExt:40}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
CAMS.hook=[{f:0,pos:[0,4.35,6.3],look:[0,3.6,-1],fov:54},{f:164,pos:[0.5,4.2,5.9],look:[0,3.6,-1],fov:53}];
CAMS.bricks=[{f:165,pos:[59.4,4.35,6.1],look:[60.2,3.6,-1],fov:54},{f:254,pos:[60.1,4.2,5.7],look:[60.2,3.6,-1],fov:53}];
CAMS.hosp25=[{f:255,pos:[120,4.3,6.2],look:[120,3.45,-1],fov:54},{f:318,pos:[119.5,4.15,5.9],look:[120,3.45,-1],fov:53}];
CAMS.demo=[{f:319,pos:[180,4.5,6.6],look:[180,3.6,-1.2],fov:55},{f:487,pos:[179.5,4.35,6.2],look:[180,3.6,-1.2],fov:54}];
CAMS.slip=[{f:488,pos:[-0.3,4.35,65.2],look:[-0.2,3.65,58.8],fov:52},{f:584,pos:[0.1,4.25,64.8],look:[-0.2,3.65,58.8],fov:51}];
CAMS.knock=[{f:585,pos:[60,4.5,66.6],look:[60,3.6,58.6],fov:55},{f:712,pos:[59.5,4.35,66.2],look:[60,3.6,58.6],fov:54}];
CAMS.hosp9=[{f:713,pos:[120,4.3,66.2],look:[120,3.45,59],fov:54},{f:779,pos:[120.5,4.15,65.9],look:[120,3.45,59],fov:53}];
CAMS.remote=[{f:780,pos:[180,4.5,66.8],look:[180,3.65,58.6],fov:55},{f:900,pos:[179.5,4.35,66.4],look:[180,3.65,58.6],fov:54}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;
// blue-flash camera flash at the slip (f545) + brick drop (f232)
c.flash=(f>=545&&f<552)?0.55*(1-(f-545)/7):(f>=232&&f<237)?0.35*(1-(f-232)/5):0;
return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
brickK:smooth((f-216)/16),
glowK:S.id==='bricks'?(f<232?0:Math.max(0,1-(f-232)/22)*0.9)
 :S.id==='slip'?(f<540?0:f<552?(f-540)/12:Math.max(0.25,1-(f-552)/40))
 :S.id==='knock'?Math.max(0,0.55-(f-585)/90):0,
closeK:S.id==='demo'?0.55*uOf(f):S.id==='slip'?0.55+0.45*smooth((f-524)/16):S.id==='knock'?1:0,
slipK:smooth((f-512)/16),
knockK:smooth((f-605)/18),
armK:smooth((f-798)/72),
meltK:smooth((f-848)/48),
needleK:S.id==='demo'?0.3+0.7*uOf(f):S.id==='slip'?1:S.id==='knock'?Math.max(0.15,1-(f-585)/100):0.25+0.1*Math.sin(f*.3),
windK:Math.sin(f*.07)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
const RL=(T,who,o,pos,extra={})=>({key:'lie'+who+JSON.stringify(o),draw:p=>T.lieFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
const colleagues=(cx,cz,expr,spread=0)=>{const cast=[['colleague',401],['civA',402],['juror',403],['passenger',404],['townM2',405],['polidori',406],['workB',407]];
 cast.forEach(([who,seed],i)=>{const dx=[-2.6,-1.75,-0.95,0.95,1.75,2.6,0][i];
  const z=cz+(i===6?-1.2:(i%2)*0.45);
  put(who,seed,{L:expr==='shock'?'cheek':'hang',R:expr==='shock'?'cheek':'hang',expr},[cx+dx*(1+spread),DECK,z],{s:0.92});});};
switch(S.id){
case 'hook':
 put('daghlian',101,{L:'hang',R:'hang',expr:'sad'},[-1.14,DECK,0.75],{s:1.14});
 put('slotin',102,{L:'hang',R:'hang',expr:'sad'},[1.14,DECK,0.75],{s:1.14});
 break;
case 'bricks':{
 const dropped=f>=232;
 put('daghlian',201,{L:dropped?'upHand':'hang',R:dropped?'upHand':'reach',expr:dropped?'shock':'neutral'},
  [58.95-(dropped?smooth((f-232)/12)*0.55:0),DECK,0.65],{s:1.14});
 break;}
case 'hosp25':
 out.push(RL(T,'daghlian',{seed:301,expr:'sad'},[119.55,1.3,-0.9],{s:1.55,blob:false,tint:'#fff0c8'}));
 put('nurse',302,{L:'hang',R:'belly',expr:'sad'},[121.2,DECK,0.9],{s:1.1});
 break;
case 'demo':
 put('slotin',4010,{L:'hang',R:'reach',expr:'neutral',headTilt:6},[181.3,DECK,0.65],{s:1.14});
 colleagues(180,-3.4,'neutral');
 break;
case 'slip':{
 const slipped=f>=528;
 put('slotin',501,{L:slipped?'upHand':'hang',R:slipped?'upHand':'reach',expr:slipped?'shock':'neutral',headTilt:6},[1.12,DECK,60.1],{s:1.14});
 put('colleague',502,{L:'hang',R:'hang',expr:slipped?'shock':'neutral'},[-2.5,DECK,56.9],{s:0.98});
 put('civA',503,{L:'hang',R:'hang',expr:slipped?'shock':'neutral'},[-1.35,DECK,56.5],{s:0.98});
 break;}
case 'knock':{
 const knocked=f>=623;
 put('slotin',601,{L:knocked?'cheek':'upHand',R:knocked?'cheek':'reach',expr:knocked?'sad':'shock'},
  [58.95,DECK,60.75],{s:1.14});
 colleagues(60,56.6,knocked?'neutral':'shock',knocked?0.06:0.14);
 break;}
case 'hosp9':
 out.push(RL(T,'slotin',{seed:701,expr:'sad'},[119.55,1.3,59.1],{s:1.55,blob:false,tint:'#fff0c8'}));
 put('nurse',702,{L:'hang',R:'belly',expr:'sad'},[121.2,DECK,60.9],{s:1.1});
 break;
case 'remote':
 put('scientist',801,{L:'hang',R:'reach',expr:'neutral'},[181.65,DECK,59.5],{s:1.08});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
