// Stanislav Petrov — Serpukhov-15 false alarm, 26 Sep 1983. 892f 29.73s VO.
// Living check CLEAR (d. 19 May 2017).
// S1 satellite 0-116 | S2 bunker 117-193 | S3 console 194-333 | S4 report 334-444
// S5 judged 445-525 | S6 radar 526-600 | S7 phone 601-660 | S8 dawn 661-721
// S9 sunlight 722-806 | S10 questioned 807-891.
// Diegetic text: "26 SEP 1983" calendar (S2) only.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=892,DECK=2;
export const SHOTS=[
{id:'satellite',a:0,b:116,light:'space',drift:.7},{id:'bunker',a:117,b:193,light:'bunker',drift:.55},
{id:'console',a:194,b:333,light:'bunker',drift:.5},{id:'report',a:334,b:444,light:'alert',drift:.5},
{id:'judged',a:445,b:525,light:'alert',drift:.4},{id:'radar',a:526,b:600,light:'bunker',drift:.45},
{id:'phone',a:601,b:660,light:'bunker',drift:.4},{id:'dawn',a:661,b:721,light:'dawnIn',drift:.5},
{id:'sunlight',a:722,b:806,light:'sunSpace',drift:.65},{id:'questioned',a:807,b:891,light:'office',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=875,JAM_F=875;
const base={az:205,el:48,hemi:1.85,sun:'#ffe8c0',sunI:1.7,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
space:{...base,az:225,el:38,hemi:1.6,sun:'#c8d8f4',sunI:1.25,sky:'#7a8eb8',ground:'#2a3040',fog:'#141e34',skyTop:'#060c1e',skyHor:'#24365c',sat:1.08,vig:.28,fogNear:42,fogFar:260},
bunker:{...base,az:215,el:42,hemi:1.95,sun:'#ffe4bc',sunI:1.45,sky:'#c8ccb4',ground:'#4a5044',fog:'#8a9078',skyTop:'#3c4454',skyHor:'#8a9078',sat:1.05,vig:.24,fogNear:34,fogFar:200},
alert:{...base,az:230,el:34,hemi:1.9,sun:'#ffb888',sunI:1.5,sky:'#d8bfa4',ground:'#54463a',fog:'#7a5c4a',skyTop:'#2c2434',skyHor:'#7a5040',sat:1.1,vig:.3,fogNear:32,fogFar:190},
dawnIn:{...base,az:235,el:30,hemi:1.95,sun:'#ffd8a8',sunI:1.6,sky:'#d8cbb0',ground:'#5a5040',fog:'#b09a7c',skyTop:'#5a6c8c',skyHor:'#eec898',sat:1.06,vig:.22},
sunSpace:{...base,az:235,el:44,hemi:2.0,sun:'#fff0cc',sunI:1.85,sky:'#bcd2ec',ground:'#4a5a74',fog:'#7c94b8',skyTop:'#16294e',skyHor:'#8fb0d8',sat:1.08,vig:.24,fogNear:46,fogFar:300,sunDisc:'#fff2cc',sunSize:.012},
office:{...base,az:215,el:40,hemi:1.85,sun:'#ffe0b8',sunI:1.5,sky:'#cbb894',ground:'#5a4a38',fog:'#b8a888',skyTop:'#6a7a96',skyHor:'#e8d8b8',sat:1.05,vig:.26}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
CAMS.satellite=[{f:0,pos:[0.6,5.9,8.6],look:[-0.2,4.9,-3],fov:55},{f:116,pos:[-0.5,5.6,8.0],look:[-0.2,4.8,-3],fov:54}];
CAMS.bunker=[{f:117,pos:[60.5,4.85,9.5],look:[59.9,3.95,-3],fov:55},{f:193,pos:[59.7,4.7,9.0],look:[59.9,3.9,-3],fov:54}];
CAMS.console=[{f:194,pos:[120.45,4.7,8.1],look:[119.9,3.9,-2.5],fov:54},{f:333,pos:[119.7,4.58,7.7],look:[119.9,3.85,-2.5],fov:53}];
CAMS.report=[{f:334,pos:[180.45,4.75,8.5],look:[179.9,3.95,-2.5],fov:54},{f:444,pos:[179.7,4.62,8.1],look:[179.9,3.9,-2.5],fov:53}];
CAMS.judged=[{f:445,pos:[0.4,4.7,67.3],look:[-0.05,3.95,58],fov:53},{f:525,pos:[-0.32,4.58,66.9],look:[-0.05,3.9,58],fov:52}];
CAMS.radar=[{f:526,pos:[60.45,4.8,68.9],look:[59.9,3.95,58.5],fov:54},{f:600,pos:[59.7,4.68,68.5],look:[59.9,3.9,58.5],fov:53}];
CAMS.phone=[{f:601,pos:[120.4,4.7,67.4],look:[119.95,3.95,58],fov:53},{f:660,pos:[119.7,4.6,67.0],look:[119.95,3.9,58],fov:52}];
CAMS.dawn=[{f:661,pos:[180.45,4.85,69.0],look:[179.9,4.0,58],fov:54},{f:721,pos:[179.7,4.72,68.6],look:[179.9,3.95,58],fov:53}];
CAMS.sunlight=[{f:722,pos:[0.6,5.8,128.8],look:[-0.2,4.9,117],fov:55},{f:806,pos:[-0.5,5.55,128.2],look:[-0.2,4.8,117],fov:54}];
CAMS.questioned=[{f:807,pos:[60.45,4.8,128.7],look:[59.95,3.95,118],fov:54},{f:891,pos:[59.7,4.68,128.3],look:[59.95,3.9,118],fov:53}];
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
switch(S.id){
case 'satellite':
 break;
case 'bunker':{
 const k=smooth(u);
 put('petrov',201,{L:'hang',R:'hang',expr:'neutral',headTilt:3},
   [60-2.25+k*2.2,DECK,1.9-k*1.15],{s:1.16});
 put('operator1',202,{L:'point',R:'hang',expr:'neutral'},[58.3,DECK,0.62],{s:1.08});
 put('operator2',203,{L:'hang',R:'point',expr:'neutral'},[61.7,DECK,0.62],{s:1.08});
 break;}
case 'console':
 put('petrov',301,{L:'belly',R:'point',expr:'shock',headTilt:-5},[119.85,DECK,0.35],{s:1.2});
 put('operator1',302,{L:'point',R:'hang',expr:'shock'},[118.3,DECK,0.62],{s:1.06});
 put('operator2',303,{L:'hang',R:'cheek',expr:'shock'},[121.7,DECK,0.62],{s:1.06});
 break;
case 'report':
 put('petrov',401,{L:'belly',R:'reach',expr:'stubborn',headTilt:-3},[179.55,DECK,0.35],{s:1.2});
 put('operator1',402,{L:'point',R:'hang',expr:'shock'},[178.3,DECK,0.62],{s:1.06});
 put('operator2',403,{L:'hang',R:'point',expr:'shock'},[181.7,DECK,0.62],{s:1.06});
 break;
case 'judged':
 put('petrov',501,{L:'belly',R:'cheek',expr:'stubborn',headTilt:-7},[-0.15,DECK,60.55],{s:1.34});
 put('operator1',502,{L:'hang',R:'hang',expr:'sad'},[-1.7,DECK,60.62],{s:1.0});
 put('operator2',503,{L:'hang',R:'hang',expr:'sad'},[1.7,DECK,60.62],{s:1.0});
 break;
case 'radar':
 put('petrov',601,{L:'belly',R:'point',expr:'stubborn',headTilt:-4},[59.15,DECK,60.5],{s:1.18});
 put('operator1',602,{L:'point',R:'hang',expr:'neutral'},[58.3,DECK,60.62],{s:1.05});
 put('operator2',603,{L:'hang',R:'point',expr:'neutral'},[61.7,DECK,60.62],{s:1.05});
 break;
case 'phone':
 put('petrov',701,{L:'belly',R:'cheek',expr:'calm',headTilt:-2},[119.9,DECK,60.5],{s:1.3});
 put('operator1',702,{L:'hang',R:'hang',expr:'neutral'},[118.3,DECK,60.62],{s:1.02});
 put('operator2',703,{L:'hang',R:'hang',expr:'neutral'},[121.7,DECK,60.62],{s:1.02});
 break;
case 'dawn':
 put('petrov',801,{L:'hang',R:'hang',expr:'calm',headTilt:-6},[179.9,DECK,60.45],{s:1.2});
 put('operator1',802,{L:'hang',R:'hang',expr:'calm'},[178.3,DECK,60.62],{s:1.05});
 put('operator2',803,{L:'hang',R:'hang',expr:'calm'},[181.7,DECK,60.62],{s:1.05});
 break;
case 'sunlight':
 break;
case 'questioned':
 put('petrov',901,{L:'belly',R:'belly',expr:'sad',headTilt:6},[58.35,DECK,120.55],{s:1.16});
 put('superior',902,{L:'cross',R:'cross',expr:'stubborn'},[61.7,DECK,120.4],{s:1.14});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
