// Bobby Leach 990f 32.99s. No gore bandage/blanket only.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS=30,TOTAL=990,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:134,light:'day',drift:.6},{id:'launch',a:135,b:208,light:'day',drift:.5},
{id:'falls',a:209,b:332,light:'day',drift:.7},{id:'rescue',a:333,b:473,light:'day',drift:.5},
{id:'hospital',a:474,b:583,light:'office',drift:.4},{id:'tour',a:584,b:650,light:'museum',drift:.5},
{id:'auckland',a:651,b:755,light:'warm',drift:.6},{id:'slip',a:756,b:842,light:'warm',drift:.4},
{id:'hospital2',a:843,b:929,light:'office',drift:.4},{id:'empty',a:930,b:989,light:'museum',drift:.3}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[9];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=959,JAM_F=959;
export const LIGHTS={
day:{az:205,el:52,sky:'#92b8d8',ground:'#8a9a5a',hemi:1.9,sun:'#fff4d8',sunI:2,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.18,shadowExt:55},
warm:{az:235,el:38,sky:'#a8b4c8',ground:'#9a8a62',hemi:1.8,sun:'#ffe0b0',sunI:1.9,fog:'#e0d4b8',fogNear:50,fogFar:300,skyTop:'#5a94c4',skyHor:'#f0dcb4',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:.2,shadowExt:50},
office:{az:160,el:42,sky:'#8a7a62',ground:'#5a4a38',hemi:1.65,sun:'#ffd9a0',sunI:1.6,fog:'#8a7a62',fogNear:8,fogFar:60,skyTop:'#4a5a72',skyHor:'#d8b890',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:.3,shadowExt:14},
museum:{az:170,el:45,sky:'#9a8a72',ground:'#6a5a44',hemi:1.75,sun:'#ffe8c0',sunI:1.7,fog:'#a89880',fogNear:10,fogFar:70,skyTop:'#3a4662',skyHor:'#c8b898',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:.28,shadowExt:16}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={
hook:[{f:0,pos:[.3,4.15,10.2],look:[0,3.85,0],fov:47},{f:134,pos:[-.3,4.0,9.6],look:[0,3.85,0],fov:46}],
launch:[{f:135,pos:[60.2,4.1,10.4],look:[60,3.7,-.5],fov:47},{f:208,pos:[59.8,3.95,9.9],look:[60,3.7,-.5],fov:46}],
falls:[{f:209,pos:[120.3,7.4,11.5],look:[120,6.0,-4],fov:52},{f:332,pos:[119.7,4.3,10.8],look:[120,3.5,-3],fov:50}],
rescue:[{f:333,pos:[180.2,4.1,10.6],look:[180,3.7,-.5],fov:47},{f:473,pos:[179.8,3.95,10.1],look:[180,3.7,-.5],fov:46}],
hospital:[{f:474,pos:[.2,4.45,68.9],look:[0,3.85,58],fov:47},{f:583,pos:[-.2,4.3,68.4],look:[0,3.85,58],fov:46}],
tour:[{f:584,pos:[60.2,4.35,68.6],look:[60,3.9,58],fov:47},{f:650,pos:[59.8,4.2,68.1],look:[60,3.9,58],fov:46}],
auckland:[{f:651,pos:[120.2,4.1,70.6],look:[120,3.7,59.5],fov:47},{f:755,pos:[119.8,3.95,70.1],look:[120,3.7,59.5],fov:46}],
slip:[{f:756,pos:[180.2,3.25,70.2],look:[180,3.0,60.5],fov:47},{f:842,pos:[179.8,3.15,69.7],look:[180,3.0,60.5],fov:46}],
hospital2:[{f:843,pos:[.2,4.45,128.9],look:[0,3.85,118],fov:47},{f:929,pos:[-.2,4.3,128.4],look:[0,3.85,118],fov:46}],
empty:[{f:930,pos:[60.1,4.35,127.9],look:[60,3.85,118],fov:46},{f:989,pos:[59.9,4.55,130.2],look:[60,3.85,118],fov:48}]};
export const camAt=f=>{const S=shotAt(f),K=CAMS[S.id];let c;
if(f<=K[0].f)c={...K[0]};else if(f>=K[1].f)c={...K[1]};
else{const t=clamp((f-K[0].f)/(K[1].f-K[0].f));c={pos:lerp3(K[0].pos,K[1].pos,t),look:lerp3(K[0].look,K[1].look,t),fov:lerp(K[0].fov,K[1].fov,t),roll:0};}
c.pos=[c.pos[0]+.12*S.drift*Math.sin((f-S.a)*.07),c.pos[1]+.05*Math.sin((f-S.a)*.09),c.pos[2]];c.roll=0;c.flash=0;return c;};
export const dofAt=f=>{const C=camAt(f);return{focus:Math.hypot(C.pos[0]-C.look[0],C.pos[1]-C.look[1],C.pos[2]-C.look[2]),cinf:0};};
export const worldAt=f=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),flickerK:.75+.25*Math.sin(f*.9)*Math.sin(f*.37+1.3),swayK:Math.sin(f*.05),shimmerK:Math.sin(f*.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:p=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{const S=shotAt(f),out=[],u=uOf(f);
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
switch(S.id){
case 'hook':put('bobby',61,{L:'cross',R:'cross',expr:'calm',headTilt:-2},[0,DECK,1.6],{s:1.38});break;
case 'launch':{const c=clamp(u*1.4);
put('bobby',62,{L:'reach',R:'reach',lift:.3,expr:'calm',tilt:6},[58.95+c*.75,DECK+c*.8,1.1],{s:1.25,blob:false});
put('rescuer',63,{L:'reach',R:'hang',lift:.2,expr:'calm'},[58.35,DECK,2.4],{s:1});
put('visitor',64,{L:'wave',R:'hang',wv:f*.4,expr:'calm'},[61.95,DECK,2.5],{s:1,flip:true});
put('visitorF',65,{L:'hang',R:'wave',wv:f*.4+2,expr:'calm'},[61.35,DECK,3.5],{s:.95,flip:true});
put('crowdM',66,{L:'hip',R:'point',expr:'calm'},[58.2,DECK,-.4],{s:.95});break;}
case 'rescue':{const e=clamp((u-.45)/.3);
if(e>0)put('bobby',67,{bandage:true,L:'wave',R:'wave',wv:f*.45,expr:'calm'},[180.5,DECK+.7+e*1.05,.4],{s:1.22,blob:false});
put('rescuer',68,{L:'reach',R:'reach',lift:q(.2+.25*Math.sin(f*.35),2),expr:'squint',tilt:12},[178.35,DECK,2.1],{s:1.05});
put('rescuer2',69,{L:'reach',R:'reach',lift:q(.2+.25*Math.sin(f*.35+1),2),expr:'squint',tilt:12},[178.95,DECK,3.2],{s:1});
put('visitor',70,{L:'wave',R:'wave',wv:f*.5,expr:'calm'},[182.05,DECK,2.4],{s:1,flip:true});
put('visitorF',71,{L:'wave',R:'hang',wv:f*.5+1.5,expr:'calm'},[181.65,DECK,3.6],{s:.95,flip:true});break;}
case 'hospital':
put('bobby',72,{bandage:true,L:'hang',R:'hang',expr:'tired',headTilt:6},[-1.15,DECK+.48,59.3],{s:1.12,blob:false});
put('nurse',73,{L:'reach',R:'hang',lift:.15,expr:'calm',headTilt:6},[1.85,DECK,61.3],{s:1.08,flip:true});
put('doctor',74,{L:'point',R:'hang',expr:'squint',headTilt:4},[-1.85,DECK,61.3],{s:1.08});break;
case 'tour':
put('bobby',75,{L:'point',R:'wave',wv:f*.35,expr:'calm'},[58.7,DECK+.85,58.7],{s:1.3,blob:false});
put('visitor',76,{L:'wave',R:'hang',wv:f*.45,expr:'calm'},[57.7,DECK,62.2],{s:.92});
put('visitorF',77,{L:'hang',R:'wave',wv:f*.45+2,expr:'calm'},[62.35,DECK,62.4],{s:.92,flip:true});
put('visitor2',78,{L:'hip',R:'wave',wv:f*.4+1,expr:'calm'},[59,DECK,63.1],{s:.88});
put('crowdF',79,{L:'wave',R:'hang',wv:f*.42+3,expr:'calm'},[61.3,DECK,63.2],{s:.88,flip:true});break;
case 'auckland':{const w=walk(f,651,.85,.75),w2=walk(f,640,.9,.8),w3=walk(f,660,.8,.8);
put('bobbyOld',80,{walk:true,step:q(w.phase,3),lift:40,L:'swing',R:'reach',expr:'calm',sw:q(Math.sin(w.phase*6.28)*.45,2),bob:q(Math.abs(Math.sin(w.phase*6.28))*.035,3)},[118.2+w.dist*.8,DECK,61.6],{s:1.25,yaw:.35});
put('crowdM',81,{walk:true,step:q(w2.phase,3),lift:40,L:'swing',R:'swing',expr:'calm',sw:q(Math.sin(w2.phase*6.28)*.5,2),bob:q(Math.abs(Math.sin(w2.phase*6.28))*.03,3)},[122.6-w2.dist*.6,DECK,62.6],{s:.95,flip:true,yaw:-.35});
put('crowdF',82,{walk:true,step:q(w3.phase,3),lift:40,L:'swing',R:'swing',expr:'calm',sw:q(Math.sin(w3.phase*6.28)*.5,2),bob:q(Math.abs(Math.sin(w3.phase*6.28))*.03,3)},[117.4+w3.dist*.55,DECK,63.3],{s:.9,yaw:.3});break;}
case 'slip':{const sl=clamp((u-.28)/.32),fl=sl*sl;
put('bobbyOld',83,{L:sl>.05?'upHand':'swing',R:sl>.05?'up':'reach',expr:sl>.05?'shock':'calm',headTilt:sl*-10,tilt:sl*18,bob:q(Math.sin(sl*Math.PI)*.22,3)},[178.6+sl*.85,DECK-fl*.55,61.9],{s:1.3,roll:fl*40,blob:false});
put('crowdM',84,{L:'point',R:'hang',expr:u>.35?'shock':'calm',headTilt:8},[181.55,DECK,62.4],{s:1,flip:true});
put('crowdF',85,{L:'temple',R:'temple',expr:u>.35?'shock':'calm'},[178.5,DECK,62.4],{s:.95});break;}
case 'hospital2':{const fl=clamp((u-.55)/.3);
if(fl<1)put('bobbyOld',86,{bandage:true,L:'hang',R:'hang',expr:'tired',headTilt:8},[-1.15,DECK+.48-fl*.2,119.3],{s:1.12,blob:false,alpha:1-fl*.85});
put('nurse',87,{L:'hang',R:'hang',expr:'sad',headTilt:12},[1.85,DECK,121.3],{s:1.08,flip:true});
put('doctor',88,{L:'hang',R:'hip',expr:'sad',headTilt:10},[-1.85,DECK,121.3],{s:1.08});break;}
default:break;}
return out;};
export const fxAt=()=>[];
