// Iroquois Theatre fire / Eddie Foy — 30 Dec 1903, Chicago. 935f 31.17s VO. Living check CLEAR (Foy d. 1928).
// Shots (all >= 60f): S1 facade 0-144 | S2 interior 145-304 | S3 backstage 305-450 | S4 stage 451-557
// S5 fireball 558-668 | S6 corridor 669-773 | S7 lobby 774-865 | S8 aftermath 866-934.
// Diegetic texts: "ABSOLUTELY FIREPROOF" (S1 banner), "602" (S1 tally), "1,700" (S2 house board). Max 1/frame.
// Stations DECK=2: facade(0,0) interior(60,0) backstage(120,0) stage(180,0)
// fireball(0,60) corridor(60,60) lobby(120,60) aftermath(180,60)
// Foy is the stage comedian (red coat, moustache, tie); the audience are period crowd outfits, seated.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=935,DECK=2;
export const SHOTS=[
{id:'facade',a:0,b:144,light:'day',drift:.7},{id:'interior',a:145,b:304,light:'interior',drift:.5},
{id:'backstage',a:305,b:450,light:'backstage',drift:.5},{id:'stage',a:451,b:557,light:'stage',drift:.5},
{id:'fireball',a:558,b:668,light:'fire',drift:.6},{id:'corridor',a:669,b:773,light:'corridor',drift:.5},
{id:'lobby',a:774,b:865,light:'lobby',drift:.5},{id:'aftermath',a:866,b:934,light:'dusk',drift:.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=882,JAM_F=882;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#3a5a6a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#3a80c0',skyHor:'#cfe8f2',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.18,shadowExt:55},
interior:{az:200,el:40,sky:'#c8a878',ground:'#5a4a3a',hemi:1.9,sun:'#ffd8a0',sunI:1.6,fog:'#c8a888',fogNear:40,fogFar:260,skyTop:'#8a6a4a',skyHor:'#e8d0a0',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.22,shadowExt:40},
backstage:{az:200,el:35,sky:'#6a4a34',ground:'#3a2a20',hemi:1.6,sun:'#ffb060',sunI:1.5,fog:'#4a3628',fogNear:35,fogFar:240,skyTop:'#2a1a12',skyHor:'#7a5a3a',sat:1.05,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.28,shadowExt:40},
stage:{az:205,el:42,sky:'#c8a878',ground:'#5a4a3a',hemi:1.9,sun:'#ffd8a0',sunI:1.8,fog:'#c8a888',fogNear:40,fogFar:260,skyTop:'#8a6a4a',skyHor:'#e8d0a0',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.22,shadowExt:40},
fire:{az:200,el:38,sky:'#8a4a28',ground:'#3a2418',hemi:1.7,sun:'#ff9a40',sunI:2.2,fog:'#5a3020',fogNear:35,fogFar:240,skyTop:'#3a2018',skyHor:'#c86a30',sat:1.1,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.25,shadowExt:40},
corridor:{az:200,el:40,sky:'#7a6a58',ground:'#4a3a2a',hemi:1.6,sun:'#ffd8a0',sunI:1.4,fog:'#6a5a48',fogNear:35,fogFar:240,skyTop:'#4a3a2a',skyHor:'#c8b098',sat:1.05,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.25,shadowExt:40},
lobby:{az:205,el:45,sky:'#c8b898',ground:'#5a4a3a',hemi:1.9,sun:'#ffe8c0',sunI:1.9,fog:'#d8c8a8',fogNear:40,fogFar:260,skyTop:'#7a8ab0',skyHor:'#f0e0b8',sat:1.08,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.2,shadowExt:40},
dusk:{az:230,el:22,sky:'#5a4a5a',ground:'#3a322e',hemi:1.6,sun:'#ff8a50',sunI:1.5,fog:'#5a4a44',fogNear:40,fogFar:280,skyTop:'#2a2a4a',skyHor:'#c86a4a',sat:1.06,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',vig:.25,shadowExt:55}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const ST={facade:[0,0],interior:[60,0],backstage:[120,0],stage:[180,0],fireball:[0,60],corridor:[60,60],lobby:[120,60],aftermath:[180,60]};
const CAMS={};
// per-shot cameras: [start key, end key]
CAMS.facade=[{f:0,pos:[0.5,5.5,16],look:[0,6,-8],fov:58},{f:144,pos:[-0.5,5.2,15],look:[0.5,6.2,-8],fov:57}];
CAMS.interior=[{f:145,pos:[56,5.2,11.5],look:[57,3.8,-5],fov:55},{f:304,pos:[64,5.2,11.5],look:[63,3.8,-5],fov:55}];
CAMS.backstage=[{f:305,pos:[120,3,9],look:[119,5,-6.5],fov:55},{f:450,pos:[120,3.5,8.5],look:[119,8,-6.5],fov:54}];
CAMS.stage=[{f:451,pos:[180,4.5,9],look:[180,3.8,-3],fov:50},{f:557,pos:[180,4,7.5],look:[180,3.8,-3],fov:49}];
CAMS.fireball=[{f:558,pos:[0,5,70],look:[0,4.5,52],fov:48},{f:668,pos:[0,5.5,73],look:[0,4,52],fov:55}];
CAMS.corridor=[{f:669,pos:[52,4.5,65.5],look:[52,3.5,56],fov:54},{f:773,pos:[68,4.5,65.5],look:[68,3.5,56],fov:54}];
CAMS.lobby=[{f:774,pos:[117,5,68],look:[120,3.5,52],fov:52},{f:865,pos:[123,5,68],look:[120,3.5,52],fov:52}];
CAMS.aftermath=[{f:866,pos:[180.5,5.5,74],look:[180,5,52],fov:55},{f:934,pos:[180.5,6.5,77],look:[180,5.5,52],fov:56}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;
c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
flameK:S.id==='backstage'?smooth((f-305)/145):0,
fireK:S.id==='fireball'?smooth((f-558)/50):0,
doorK:S.id==='fireball'?smooth((f-558)/45):S.id==='lobby'?smooth((f-774)/60):0,
windK:Math.sin(f*.07)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
// seated crowd: y=DECK+0.45, s 0.55 (kids 0.42) — seat backs hide the legs
const crowd=(baseX,baseZ,rows,seed0,tint)=>{rows.forEach((row,ri)=>{row.forEach(([dx,outfit,sc,expr,arms],ci)=>{
  put(outfit,seed0+ri*10+ci,{L:arms?arms[0]:'hang',R:arms?arms[1]:'hang',expr:expr||'neutral'},[baseX+dx,DECK+0.45,baseZ],{s:sc||0.55,tint:tint||'#fff0c8'});});});};
switch(S.id){
case 'interior':
 // seat rows at local z -1, 2, 5 (station x 60): seated crowd, seat backs hide legs
 crowd(60,-1,[[[-7.8,'civA',0.6],[-5.2,'child',0.45],[-2.6,'passengerF',0.6],[0,'civB',0.6],[2.6,'mary',0.6],[5.2,'townM',0.6],[7.8,'child',0.45]]],100);
 crowd(60,2,[[[-5.2,'civC',0.6],[-2.6,'neighbourF',0.6],[0,'passenger',0.6],[2.6,'townF',0.6],[5.2,'civA',0.6]]],120);
 crowd(60,5,[[[-2.6,'child',0.45,'neutral',['hang','point']],[0,'civB',0.6],[2.6,'passengerF',0.6]]],140);
 // orchestra pit musicians (standing, behind their stands at local z -5.6)
 put('musician',151,{L:'hang',R:'hang',expr:'neutral'},[55,DECK,-6],{s:0.85});
 put('civA',152,{L:'hang',R:'hang',expr:'neutral'},[60,DECK,-6],{s:0.85});
 put('townM',153,{L:'hang',R:'hang',expr:'neutral'},[65,DECK,-6],{s:0.85});
 break;
case 'backstage':
 put('worker',201,{L:'hang',R:'point',expr:'shock'},[121.5,DECK,-1],{s:1.0});
 break;
case 'stage':
 put('foy',301,{L:'up',R:'up',expr:'calm'},[180,DECK+1,-3],{s:1.0});
 put('musician',302,{L:'hang',R:'hang',expr:'neutral'},[177,DECK,4],{s:0.85});
 put('civA',303,{L:'hang',R:'hang',expr:'neutral'},[180,DECK,4],{s:0.85});
 put('townM',304,{L:'hang',R:'hang',expr:'neutral'},[183,DECK,4],{s:0.85});
 break;
case 'fireball':
 // station (0,60): seat rows at local z 2, 5, 8 -> world z 62, 65, 68; dark silhouettes, shocked
 crowd(0,62,[[[-7.2,'civA',0.55,'shock'],[-4.8,'child',0.42,'shock'],[-2.4,'passengerF',0.55,'shock'],[0,'civB',0.55,'shock'],[2.4,'mary',0.55,'shock'],[4.8,'townM',0.55,'shock'],[7.2,'child',0.42,'shock']]],400,'#5a4a4a');
 crowd(0,65,[[[-6,'civC',0.55,'shock'],[-3,'schoolgirl',0.55,'shock'],[0,'passenger',0.55,'shock'],[3,'townF',0.55,'shock'],[6,'civA',0.55,'shock']]],420,'#5a4a4a');
 crowd(0,68,[[[-4.8,'civB',0.55,'shock'],[0,'passengerF',0.55,'shock'],[4.8,'townM',0.55,'shock']]],440,'#5a4a4a');
 break;
case 'corridor':
 // a fleeing usher runs down the corridor as the camera pans
 put('rescuer',501,{L:'hang',R:'hang',expr:'shock'},[50+u*18,DECK,58],{s:1.0});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
