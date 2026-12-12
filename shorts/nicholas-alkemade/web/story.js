// Nicholas Alkemade — Lancaster rear gunner, March 1944. 888f 29.60s VO.
// Living check CLEAR (d. 22 June 1987).
// S1 fall 0-152 | S2 Lancaster+fighter 153-257 | S3 turret interior 258-352
// S4 jump 353-460 | S5 wake snow 461-543 | S6 firs 544-598 | S7 crew 599-662
// S8 knee 663-732 | S9 interrogation 733-820 | S10 certificate 821-887.
// Diegetic text: "18,000 ft" (S1) "1944" (S2) only.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=888,DECK=2;
export const SHOTS=[
{id:'fall',a:0,b:152,light:'night',drift:.8},{id:'lancaster',a:153,b:257,light:'night',drift:.6},
{id:'turret',a:258,b:352,light:'fireIn',drift:.45},{id:'jump',a:353,b:460,light:'night',drift:.7},
{id:'wake',a:461,b:543,light:'dawnSnow',drift:.5},{id:'firs',a:544,b:598,light:'snowDay',drift:.5},
{id:'crew',a:599,b:662,light:'dawnSnow',drift:.45},{id:'knee',a:663,b:732,light:'snowDay',drift:.5},
{id:'interrogate',a:733,b:820,light:'office',drift:.45},{id:'certificate',a:821,b:887,light:'office',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=870,JAM_F=870;
const base={az:205,el:48,hemi:1.85,sun:'#ffe8c0',sunI:1.7,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
night:{...base,az:225,el:38,hemi:1.55,sun:'#b8c8e8',sunI:1.15,sky:'#5a6e9a',ground:'#2a3040',fog:'#2c3852',skyTop:'#101c38',skyHor:'#3c4e72',sat:1.05,vig:.26,fogNear:38,fogFar:230},
fireIn:{...base,az:230,el:30,hemi:1.95,sun:'#ffb060',sunI:1.5,sky:'#d8b898',ground:'#5a4636',fog:'#4a3428',skyTop:'#241a2e',skyHor:'#5a3a2c',sat:1.08,vig:.3,fogNear:30,fogFar:180},
dawnSnow:{...base,az:235,el:26,hemi:1.75,sun:'#ffd8b0',sunI:1.55,sky:'#c8d4e4',ground:'#7a8698',fog:'#b8c4d4',skyTop:'#5a7aa8',skyHor:'#f0c8a0',sat:1.04,vig:.22,sunDisc:'#ffd8a0',sunSize:.016},
snowDay:{...base,az:210,el:44,hemi:1.9,sun:'#fff0d8',sunI:1.7,sky:'#d4e2f0',ground:'#8a96a8',fog:'#c4d2e0',skyTop:'#4a7ab8',skyHor:'#e4ecf4',sat:1.05,vig:.18,sunDisc:'#fff2cc',sunSize:.012},
office:{...base,az:215,el:40,hemi:1.8,sun:'#ffe0b8',sunI:1.5,sky:'#cbb894',ground:'#5a4a38',fog:'#b8a888',skyTop:'#6a7a96',skyHor:'#e8d8b8',sat:1.06,vig:.24}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
// stations: S1(0,0) S2(60,0) S3(120,0) S4(180,0) S5(0,60) S6(60,60) S7(120,60) S8(180,60) S9(0,120) S10(60,120)
CAMS.fall=[{f:0,pos:[0.5,5.6,7.6],look:[-0.2,4.6,-2],fov:55},{f:152,pos:[-0.4,5.3,7.1],look:[-0.2,4.5,-2],fov:54}];
CAMS.lancaster=[{f:153,pos:[60.4,5.05,10.9],look:[59.9,4.35,-3],fov:56},{f:257,pos:[59.6,4.9,10.4],look:[59.9,4.3,-3],fov:55}];
CAMS.turret=[{f:258,pos:[120.3,4.8,8.3],look:[120.0,3.9,-2],fov:54},{f:352,pos:[119.7,4.65,7.9],look:[120.0,3.85,-2],fov:53}];
CAMS.jump=[{f:353,pos:[180.4,5.3,9.7],look:[179.9,4.45,-2.5],fov:55},{f:460,pos:[179.7,5.1,9.2],look:[179.9,4.35,-2.5],fov:54}];
CAMS.wake=[{f:461,pos:[-0.4,4.6,67.2],look:[0.1,3.7,58],fov:54},{f:543,pos:[0.3,4.45,66.7],look:[0.1,3.65,58],fov:53}];
CAMS.firs=[{f:544,pos:[60.4,4.8,67.4],look:[59.9,3.8,58],fov:55},{f:598,pos:[59.7,4.6,66.9],look:[59.9,3.75,58],fov:54}];
CAMS.crew=[{f:599,pos:[120,4.85,70.3],look:[120,3.9,58],fov:55},{f:662,pos:[120.5,4.7,69.8],look:[120,3.85,58],fov:54}];
CAMS.knee=[{f:663,pos:[180.3,4.5,66.8],look:[179.9,3.65,58.5],fov:53},{f:732,pos:[179.8,4.4,66.4],look:[179.9,3.6,58.5],fov:52}];
CAMS.interrogate=[{f:733,pos:[-0.3,4.8,129.2],look:[0.15,3.9,118],fov:54},{f:820,pos:[0.3,4.65,128.8],look:[0.15,3.85,118],fov:53}];
CAMS.certificate=[{f:821,pos:[60.3,4.75,129.0],look:[60.0,3.9,118.5],fov:53},{f:887,pos:[59.8,4.65,128.6],look:[60.0,3.85,118.5],fov:52}];
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=smooth((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.13*S.drift*Math.sin((f-S.a)*.075),c.pos[1]+.055*Math.sin((f-S.a)*.09),c.pos[2]];
c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11),
boatK:Math.sin(f*.06),waveK:(f%90)/90,birdK:(f%240)/240,windK:Math.sin(f*.07),
fadeK:S.id==='crew'?smooth((f-615)/40):0};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff4dc',...extra}));};
switch(S.id){
case 'fall':{
 // tumbling fall: drifts down-frame and rolls, arms flailing up
 const y=3.95-u*1.05+Math.sin(f*.11)*.12, x=-0.25+Math.sin(f*.045)*.55;
 put('alkemade',101,{L:'upHand',R:'upHand',expr:'shock',headTilt:-8},[x,y,0.2],{s:1.28,roll:q(.55*Math.sin(f*.05)+.25,3),shadow:false,blob:false});
 break;}
case 'lancaster':
 break; // planes only; gunner is inside the turret
case 'turret':
 put('alkemade',301,{L:'hang',R:'point',expr:'shock',headTilt:-6},[118.9,DECK,0.55],{s:1.18});
 break;
case 'jump':{
 const k=smooth(u);
 put('alkemade',401,{L:'upHand',R:'upHand',expr:'shock',headTilt:-10},
   [180.55+k*1.45,5.3-k*2.55,0.4],{s:1.16,roll:q(.4*k+.15*Math.sin(f*.08),3),shadow:false,blob:false});
 break;}
case 'wake':{
 const awake=f>=495;
 put('alkemade',501,{L:'hang',R:awake?'cheek':'hang',expr:awake?'shock':'faint',headTilt:awake?-6:10},
   [-0.35,DECK-0.62,60.4],{s:1.2});
 break;}
case 'firs':
 put('alkemade',601,{L:'hang',R:'point',expr:'shock',headTilt:-14,kneeBandage:true},[59.15,DECK,60.4],{s:1.18});
 break;
case 'crew':{
 const fade=worldAt(f).fadeK;
 const crew=[['alkemade',701,-2.22,0.5,1],['crew1',702,-1.48,-0.45,0],['crew2',703,-0.74,0.55,1],
  ['crew3',704,0,0.1,0],['crew4',705,0.74,0.55,1],['crew5',706,1.48,-0.45,0],['crew6',707,2.22,0.5,1]];
 for(const[who,seed,dx,dz,survives]of crew)
  put(who,seed,{L:'hang',R:'hang',expr:'sad',headTilt:5},[120+dx,DECK,60+dz],
   {s:1.0,alpha:survives?1:q(1-fade*.86,3),tint:survives?'#fff4dc':'#c8ccd4'});
 break;}
case 'knee':
 put('alkemade',801,{L:'belly',R:'belly',expr:'sad',headTilt:9,kneeBandage:true},[179.15,DECK-0.34,60.45],{s:1.22});
 put('guard',802,{L:'hang',R:'hang',expr:'neutral'},[181.05,DECK,59.6],{s:1.1});
 break;
case 'interrogate':
 put('alkemade',901,{L:'belly',R:'belly',expr:'sad',headTilt:6,kneeBandage:true},[-1.62,DECK,120.5],{s:1.14});
 put('interrogator',902,{L:'cross',R:'cross',expr:'stubborn'},[1.95,DECK,118.55],{s:1.12});
 break;
case 'certificate':{
 const handed=f>=848;
 put('alkemade',1001,{L:'belly',R:'belly',expr:handed?'calm':'sad',cert:handed,kneeBandage:true},[58.95,DECK,120.45],{s:1.16});
 put('interrogator',1002,{L:'hang',R:handed?'hang':'reach',expr:'calm'},[61.95,DECK,118.75],{s:1.12});
 put('guard',1003,{L:'hang',R:'hang',expr:'neutral'},[62.72,DECK,118.1],{s:0.95});
 break;}
default:break;}
return out;};
export const fxAt=()=>[];
