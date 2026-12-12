// Hiroo Onoda — Lubang Island 1944-1974. 920f 30.66s VO. Living check CLEAR (d.2014).
// S1 hook 0-160 | S2 arrival 161-321 | S3 leaflet 322-460 | S4 food/fire 461-612
// S5 alone 613-686 | S6 Suzuki 687-774 | S7 refusal 775-857 | S8 relief 858-919.
// Diegetic text: "1944" (S2) "1972" (S5) "1974" (S6) only.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=920,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:160,light:'jungle',drift:.7},{id:'arrival',a:161,b:321,light:'coast',drift:.6},
{id:'leaflet',a:322,b:460,light:'jungle',drift:.5},{id:'food',a:461,b:612,light:'camp',drift:.5},
{id:'alone',a:613,b:686,light:'dusk',drift:.5},{id:'suzuki',a:687,b:774,light:'morning',drift:.6},
{id:'refusal',a:775,b:857,light:'jungle',drift:.5},{id:'relief',a:858,b:919,light:'field',drift:.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[7];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=900,JAM_F=900;
const base={az:205,el:48,hemi:1.85,sun:'#ffe8c0',sunI:1.7,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
jungle:{...base,sky:'#b8d0a8',ground:'#3a4a2e',fog:'#a8c098',skyTop:'#4a7ab0',skyHor:'#d8e8c0',sat:1.08,vig:.22},
coast:{...base,az:215,el:52,sky:'#c8e0f0',ground:'#8a7a58',fog:'#c8dde8',skyTop:'#3a7ac0',skyHor:'#e8f0d8',sat:1.08,vig:.18,sunDisc:'#fff2cc',sunSize:.012},
camp:{...base,az:230,el:34,sky:'#c8b898',ground:'#4a3e2c',fog:'#c0aa84',skyTop:'#5a7aa8',skyHor:'#f0d8a8',sat:1.07,vig:.24,sun:'#ffd8a0'},
dusk:{...base,az:245,el:22,sky:'#a898b0',ground:'#3e362e',fog:'#b09888',skyTop:'#3e4a72',skyHor:'#f0a868',sat:1.06,vig:.27,sun:'#ffb080',hemi:1.6,sunDisc:'#ffb060',sunSize:.02},
morning:{...base,az:195,el:44,sky:'#c0dcb0',ground:'#42522f',fog:'#b4d0a4',skyTop:'#4a86c4',skyHor:'#e4f0c8',sat:1.09,vig:.2},
field:{...base,az:200,el:50,sky:'#c4e2f2',ground:'#5a6a42',fog:'#c2dcc8',skyTop:'#3f82c8',skyHor:'#eef4d8',sat:1.08,vig:.18,sunDisc:'#fff2cc',sunSize:.012}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
CAMS.hook=[{f:0,pos:[0.4,4.6,7.0],look:[-0.2,3.7,-2],fov:54},{f:160,pos:[-0.3,4.45,6.5],look:[-0.2,3.65,-2],fov:53}];
CAMS.arrival=[{f:161,pos:[60.5,4.7,7.3],look:[59.8,3.6,-3],fov:55},{f:321,pos:[59.6,4.5,6.8],look:[59.8,3.55,-3],fov:54}];
CAMS.leaflet=[{f:322,pos:[120,4.6,7.2],look:[120,3.7,-2],fov:55},{f:460,pos:[120.6,4.45,6.7],look:[120,3.65,-2],fov:54}];
CAMS.food=[{f:461,pos:[180.4,4.7,7.4],look:[179.8,3.6,-2.5],fov:55},{f:612,pos:[179.7,4.5,6.9],look:[179.8,3.55,-2.5],fov:54}];
CAMS.alone=[{f:613,pos:[-0.4,4.55,67.0],look:[0.2,3.65,58],fov:54},{f:686,pos:[0.3,4.4,66.5],look:[0.2,3.6,58],fov:53}];
CAMS.suzuki=[{f:687,pos:[60.4,4.6,67.2],look:[59.8,3.65,58],fov:55},{f:774,pos:[59.7,4.45,66.7],look:[59.8,3.6,58],fov:54}];
CAMS.refusal=[{f:775,pos:[120,4.55,66.6],look:[120,3.7,58.5],fov:52},{f:857,pos:[120.5,4.4,66.2],look:[120,3.65,58.5],fov:51}];
CAMS.relief=[{f:858,pos:[180.3,4.7,67.4],look:[179.9,3.65,58],fov:55},{f:919,pos:[179.8,4.5,66.9],look:[179.9,3.6,58],fov:54}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=smooth((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
leafK:S.id==='leaflet'?smooth((f-330)/90):0,
boatK:Math.sin(f*.06),waveK:(f%90)/90,birdK:(f%240)/240,windK:Math.sin(f*.07)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff4dc',...extra}));};
const walkIn=(x0,x1,f0,f1)=>{const k=smooth((f-f0)/(f1-f0));const w=walk(f,f0,1.05,0.8);
 return{x:lerp(x0,x1,k),step:q(w.phase,2),walking:f>f0&&f<f1-4};};
switch(S.id){
case 'hook':
 put('onodaOld',101,{L:'hang',R:'hang',expr:'stubborn',rifle:true},[-0.85,DECK,0.4],{s:1.22});
 break;
case 'arrival':{
 const w=walkIn(63.2,60.9,175,300);
 put('onodaYoung',201,{L:'swing',R:'swing',expr:'neutral',walk:w.walking,step:w.step,sw:q(Math.sin(f*.22),2),rifle:!w.walking},[w.x,DECK,0.9],{s:1.18});
 put('comrade1',202,{L:'hang',R:'point',expr:'neutral'},[58.6,DECK,-0.6],{s:1.05});
 put('comrade2',203,{L:'belly',R:'belly',expr:'neutral',basket:true},[57.9,DECK,0.7],{s:1.02});
 break;}
case 'leaflet':{
 const caught=f>=405;
 put('onodaYoung',301,{L:caught?'belly':'upHand',R:caught?'belly':'reach',expr:caught?'stubborn':'shock',headTilt:caught?8:-6},[118.9,DECK,0.5],{s:1.16});
 put('comrade1',302,{L:'hang',R:'point',expr:'shock',headTilt:-8},[120.15,DECK,-0.5],{s:1.08});
 put('comrade2',303,{L:'cheek',R:'hang',expr:'shock'},[121.25,DECK,0.4],{s:1.1});
 put('comrade3',304,{L:'hang',R:'hang',expr:'sad'},[119.55,DECK,-1.7],{s:0.98});
 break;}
case 'food':
 put('onodaYoung',401,{L:'belly',R:'belly',expr:'sad'},[178.75,DECK,0.6],{s:1.14});
 put('comrade1',402,{L:'belly',R:'belly',expr:'tired'},[180.95,DECK,0.5],{s:1.1});
 put('comrade2',403,{L:'hang',R:'hang',expr:'sad'},[181.95,DECK,-1.3],{s:1.0});
 put('comrade3',404,{L:'hang',R:'cheek',expr:'sad'},[177.9,DECK,-1.2],{s:1.0});
 break;
case 'alone':
 put('onodaOld',501,{L:'hang',R:'hang',expr:'sad',rifle:true,headTilt:6},[0.55,DECK,60.3],{s:1.18});
 break;
case 'suzuki':{
 const w=walkIn(62.55,61.15,695,760);
 put('onodaOld',601,{L:'hang',R:f<745?'point':'hang',expr:f<745?'shock':'stubborn',rifle:true},[58.95,DECK,60.3],{s:1.16});
 put('suzuki',602,{L:'swing',R:w.walking?'swing':'upHand',expr:'neutral',walk:w.walking,step:w.step,sw:q(Math.sin(f*.22+1),2)},[w.x,DECK,60.5],{s:1.14});
 break;}
case 'refusal':
 put('onodaOld',701,{L:'cross',R:'cross',expr:'stubborn',rifle:true},[119.15,DECK,60.2],{s:1.2});
 put('suzuki',702,{L:'hang',R:'reach',expr:'sad'},[121.05,DECK,60.4],{s:1.14});
 break;
case 'relief':{
 const saluted=f>=884;
 put('onodaOld',801,{L:'hang',R:saluted?'salute':'hang',expr:'sad',sword:saluted,headTilt:saluted?10:0},[178.95,DECK,60.3],{s:1.16});
 put('taniguchi',802,{L:'hang',R:saluted?'salute':'reach',expr:'sad',headTilt:saluted?8:0},[180.95,DECK,60.3],{s:1.14});
 put('suzuki',803,{L:'hang',R:'hang',expr:'sad'},[182.05,DECK,59.2],{s:1.0});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
