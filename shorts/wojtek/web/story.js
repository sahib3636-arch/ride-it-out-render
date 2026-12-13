// Wojtek the soldier bear — Polish 22nd Artillery Supply Company, 1942-47.
// 917f 30.56s VO, 79 words. Living check CLEAR (Wojtek d. 2 Dec 1963).
// S1 hook camp 0-80 | S2 Iran trade 81-185 | S3 goods+cub sack 186-260
// S4 named WOJTEK 261-324 | S5 troop ship 325-406 | S6 enlisted stamp 407-485
// S7 Monte Cassino abbey/cannon 486-557 | S8 carry crate march 558-629
// S9 corporal salute 630-692 | S10 insignia badge 693-775
// S11 Edinburgh Zoo gate 776-856 | S12 enclosure 857-916. All >=60f.
// Diegetic text: WOJTEK chalkboard, 1944 calendar, EDINBURGH ZOO gate sign.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=917,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:80,light:'day',drift:.7},{id:'trade',a:81,b:185,light:'iran',drift:.6},
{id:'goods',a:186,b:260,light:'iran',drift:.5},{id:'named',a:261,b:324,light:'day',drift:.55},
{id:'ship',a:325,b:406,light:'sea',drift:.65},{id:'enlist',a:407,b:485,light:'office',drift:.45},
{id:'cassino',a:486,b:557,light:'italy',drift:.6},{id:'carry',a:558,b:629,light:'italy',drift:.55},
{id:'corporal',a:630,b:692,light:'day',drift:.5},{id:'insignia',a:693,b:775,light:'day',drift:.5},
{id:'zoogate',a:776,b:856,light:'zoo',drift:.55},{id:'enclosure',a:857,b:916,light:'zoo',drift:.5}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[11];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=900,JAM_F=900;
const base={az:205,el:48,hemi:1.9,sun:'#ffe8c0',sunI:1.7,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
day:{...base,az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,sky:'#bcd2ec',ground:'#6a7a4a',fog:'#b8c8a8',skyTop:'#4a7ab8',skyHor:'#dce8c8',sat:1.08,vig:.22},
iran:{...base,az:230,el:55,hemi:2.05,sun:'#ffe0a8',sunI:1.9,sky:'#d8c8a0',ground:'#8a6a44',fog:'#d8bc8c',skyTop:'#5a8ac0',skyHor:'#f0dcae',sat:1.1,vig:.24},
sea:{...base,az:200,el:46,hemi:1.95,sun:'#fff0cc',sunI:1.75,sky:'#a8c8e4',ground:'#3a6a8a',fog:'#a8c4d4',skyTop:'#3e72b0',skyHor:'#d4e6ee',sat:1.08,vig:.22},
office:{...base,az:215,el:42,hemi:1.95,sun:'#ffe4bc',sunI:1.5,sky:'#cbb894',ground:'#5a4a38',fog:'#b8a888',skyTop:'#6a7a96',skyHor:'#e8d8b8',sat:1.05,vig:.26},
italy:{...base,az:225,el:48,hemi:1.95,sun:'#ffe8c0',sunI:1.7,sky:'#b8c4c8',ground:'#6a6250',fog:'#c0b498',skyTop:'#5a7a9e',skyHor:'#e4d8b4',sat:1.06,vig:.26},
zoo:{...base,az:210,el:48,hemi:2.0,sun:'#fff0cc',sunI:1.75,sky:'#bcd8c0',ground:'#5a7a44',fog:'#b4c8a4',skyTop:'#4e84b8',skyHor:'#dcecc8',sat:1.09,vig:.22}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
// Stations: row0 hook(0,0) trade(60,0) goods(120,0) named(180,0);
// row60 ship(0,60) enlist(60,60) cassino(120,60) carry(180,60);
// row120 corporal(0,120) insignia(60,120) zoogate(120,120) enclosure(180,120).
const CAMS={};
CAMS.hook=[{f:0,pos:[0.55,4.85,8.90],look:[-0.1,4.24,-2],fov:55},{f:80,pos:[-0.45,4.70,8.30],look:[-0.1,4.19,-2],fov:54}];
CAMS.trade=[{f:81,pos:[60.6,4.90,9.30],look:[59.9,4.24,-2],fov:55},{f:185,pos:[59.5,4.75,8.70],look:[59.9,4.19,-2],fov:54}];
CAMS.goods=[{f:186,pos:[120.45,4.60,8.15],look:[119.95,4.14,-1.5],fov:54},{f:260,pos:[119.65,4.48,7.75],look:[119.95,4.09,-1.5],fov:53}];
CAMS.named=[{f:261,pos:[180.55,4.80,8.90],look:[179.9,4.19,-2],fov:55},{f:324,pos:[179.55,4.65,8.40],look:[179.9,4.14,-2],fov:54}];
CAMS.ship=[{f:325,pos:[0.7,5.80,70.60],look:[-0.2,5.09,58],fov:55},{f:406,pos:[-0.6,5.55,69.70],look:[-0.2,4.99,58],fov:54}];
CAMS.enlist=[{f:407,pos:[60.45,4.65,69.50],look:[59.9,4.19,58],fov:54},{f:485,pos:[59.65,4.52,69.00],look:[59.9,4.14,58],fov:53}];
CAMS.cassino=[{f:486,pos:[120.65,5.15,69.70],look:[119.9,4.54,57],fov:55},{f:557,pos:[119.5,4.95,69.00],look:[119.9,4.44,57],fov:54}];
CAMS.carry=[{f:558,pos:[180.55,4.80,68.90],look:[179.9,4.19,58],fov:55},{f:629,pos:[179.5,4.65,68.30],look:[179.9,4.14,58],fov:54}];
CAMS.corporal=[{f:630,pos:[0.5,4.75,128.70],look:[-0.05,4.19,118],fov:54},{f:692,pos:[-0.4,4.62,128.20],look:[-0.05,4.14,118],fov:53}];
CAMS.insignia=[{f:693,pos:[60.5,4.75,128.80],look:[59.9,4.24,118],fov:54},{f:775,pos:[59.55,4.62,128.30],look:[59.9,4.19,118],fov:53}];
CAMS.zoogate=[{f:776,pos:[120.6,4.90,129.30],look:[119.9,4.29,118],fov:55},{f:856,pos:[119.5,4.75,128.70],look:[119.9,4.24,118],fov:54}];
CAMS.enclosure=[{f:857,pos:[180.5,4.75,128.80],look:[179.9,4.14,118],fov:54},{f:916,pos:[179.55,4.62,128.30],look:[179.9,4.09,118],fov:53}];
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
const B=(o,pos,extra={})=>({key:'wojtek'+JSON.stringify(o),draw:p=>extra.T.wojtekFront(p,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff4dc',...extra}));};
const bear=(seed,o,pos,extra={})=>{const id=idl(f,seed);
 out.push(B({seed,blink:blinkAt(f,seed),bob:q(id.bob*1.4,3),tilt:q(id.tilt*.7,1),wv:q(f*.28,2),...o},pos,{T,tint:'#fff4dc',...extra}));};
const step=q((f%36)/36,3);
switch(S.id){
case 'hook':
 bear(101,{pose:'attention',helmet:true},[0,DECK,0.55],{s:1.42});
 put('pol1',102,{L:'hang',R:'salute',expr:'calm'},[-1.5,DECK,0.35],{s:1.24});
 put('pol2',103,{L:'salute',R:'hang',expr:'calm'},[1.5,DECK,0.35],{s:1.24});
 break;
case 'trade':
 put('pol1',201,{L:'belly',R:'reach',expr:'neutral'},[58.45,DECK,1.05],{s:1.26});
 put('local1',202,{L:'reach',R:'belly',expr:'neutral'},[61.75,DECK,0.95],{s:1.26});
 bear(203,{pose:'cub',sack:true},[60.85,DECK,1.25],{s:0.95});
 put('pol2',204,{L:'hang',R:'point',expr:'shock'},[57.95,DECK,-0.9],{s:1.14});
 put('pol3',205,{L:'point',R:'hang',expr:'neutral'},[62.3,DECK,-0.9],{s:1.14});
 break;
case 'goods':
 bear(301,{pose:'cub',sack:true},[121.05,DECK,1.3],{s:1.08});
 put('pol1',302,{L:'belly',R:'point',expr:'shock',headTilt:4},[118.55,DECK,0.85],{s:1.24});
 put('local1',303,{L:'point',R:'belly',expr:'neutral'},[121.95,DECK,0.35],{s:1.24});
 break;
case 'named':
 bear(401,{pose:'cub'},[180,DECK,0.8],{s:1.02});
 put('pol1',402,{L:'hang',R:'point',expr:'calm'},[178.35,DECK,0.35],{s:1.24});
 put('pol2',403,{L:'point',R:'hang',expr:'shock'},[181.45,DECK,0.35],{s:1.24});
 put('pol3',404,{L:'upHand',R:'upHand',expr:'calm'},[177.35,DECK,-1.6],{s:1.12});
 break;
case 'ship':
 bear(501,{pose:'wave'},[-0.55,DECK+2.07,61.28],{s:1.18,blob:false});
 put('pol1',502,{L:'hang',R:'wave',expr:'calm',wv:q(f*.28,2)},[1.05,DECK+2.07,61.28],{s:1.14,blob:false});
 put('pol2',503,{L:'wave',R:'hang',expr:'neutral',wv:q(f*.28+1,2)},[-2.05,DECK+2.07,61.28],{s:1.14,blob:false});
 break;
case 'enlist':{
 const dip=smooth(clamp((u-.45)/.18))-smooth(clamp((u-.72)/.18));
 bear(601,{pose:'paw'},[61.6,DECK,60.5],{s:1.32,flip:true});
 put('polOfficer',602,{L:'belly',R:'write',expr:'stubborn',headTilt:6},[58.4,DECK,60.45],{s:1.28});
 break;}
case 'cassino':
 bear(701,{pose:'carry',crate:true,walk:true,step},[119.55,DECK,60.55],{s:1.32});
 put('pol1',702,{L:'belly',R:'belly',expr:'stubborn'},[118.55,DECK,60.35],{s:1.22});
 put('pol2',703,{L:'point',R:'hang',expr:'shock'},[121.6,DECK,60.25],{s:1.22});
 break;
case 'carry':{
 const x=179.1+smooth(u)*1.7;
 bear(801,{pose:'carry',crate:true,walk:true,step},[x,DECK,60.6],{s:1.38});
 put('pol1',802,{L:'swing',R:'swing',expr:'stubborn',walk:true,step,sw:q(Math.sin(f*.35),2)},[178.3+smooth(u)*1.1,DECK,60.3],{s:1.22});
 put('pol3',803,{L:'swing',R:'swing',expr:'neutral',walk:true,step:q((step+.5)%1,3),sw:q(Math.sin(f*.35+3),2)},[181.65,DECK,60.15],{s:1.2});
 break;}
case 'corporal':
 bear(901,{pose:'salute',helmet:true,stripes:true},[0,DECK,120.55],{s:1.42});
 put('polOfficer',902,{L:'hang',R:'salute',expr:'calm'},[-1.45,DECK,120.35],{s:1.26});
 put('pol1',903,{L:'salute',R:'hang',expr:'calm'},[1.45,DECK,120.35],{s:1.24});
 break;
case 'insignia':
 bear(1001,{pose:'attention',stripes:true},[58.35,DECK,120.5],{s:1.24});
 put('pol1',1002,{L:'hang',R:'point',expr:'shock'},[62.0,DECK,120.35],{s:1.24});
 break;
case 'zoogate':{
 const x=118.9+smooth(u)*1.9;
 bear(1101,{pose:'march',walk:true,step},[x,DECK,120.6],{s:1.34});
 put('pol1',1102,{L:'hang',R:'wave',expr:'sad',wv:q(f*.28,2)},[118.35,DECK,120.35],{s:1.24});
 put('keeper',1103,{L:'point',R:'hang',expr:'calm'},[121.75,DECK,120.3],{s:1.22});
 break;}
case 'enclosure':
 bear(1201,{pose:'sit'},[180,DECK,120.6],{s:1.36});
 put('keeper',1202,{L:'belly',R:'point',expr:'calm'},[178.5,DECK,120.35],{s:1.22});
 put('pol1',1203,{L:'hang',R:'wave',expr:'sad',wv:q(f*.28,2)},[181.55,DECK,120.3],{s:1.22});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
