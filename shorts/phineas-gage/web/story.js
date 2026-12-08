// Phineas Gage — 899f, 29.96s Zeno VO, 80 words. Boundaries fixed by parent; every shot >=60f.
// Motion linear from shot start (no smootherstep freeze). No gore: rod never through head.
import { idle, blinkAt, q, walk } from './motion.js';
export const FPS = 30, TOTAL = 899, DECK = 2;
export const SHOTS = [
  { id:'rodsky', a:0, b:87, light:'day', drift:0.6 },
  { id:'cart', a:88, b:191, light:'day', drift:0.5 },
  { id:'hills', a:192, b:269, light:'day', drift:0.7 },
  { id:'packing', a:270, b:331, light:'day', drift:0.4 },
  { id:'rodarc', a:332, b:438, light:'day', drift:0.6 },
  { id:'field', a:439, b:498, light:'day', drift:0.5 },
  { id:'doctor', a:499, b:604, light:'warm', drift:0.5 },
  { id:'porch', a:605, b:687, light:'warm', drift:0.5 },
  { id:'office', a:688, b:760, light:'office', drift:0.4 },
  { id:'chile', a:761, b:838, light:'chile', drift:0.8 },
  { id:'museum', a:839, b:898, light:'museum', drift:0.4 },
];
export const shotAt = (f) => SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[SHOTS.length-1];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=(t)=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t, lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=869, JAM_F=STING_F;
export const LIGHTS={
 day:{az:205,el:52,sky:'#92b8d8',ground:'#8a9a5a',hemi:1.9,sun:'#fff4d8',sunI:2.0,fog:'#d0dee8',fogNear:55,fogFar:320,skyTop:'#4a90c8',skyHor:'#dcebf2',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:0.18,shadowExt:55},
 warm:{az:235,el:38,sky:'#a8b4c8',ground:'#9a8a62',hemi:1.8,sun:'#ffe0b0',sunI:1.9,fog:'#e0d4b8',fogNear:50,fogFar:300,skyTop:'#5a94c4',skyHor:'#f0dcb4',sat:1.08,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:0.2,shadowExt:50},
 office:{az:160,el:42,sky:'#8a7a62',ground:'#5a4a38',hemi:1.65,sun:'#ffd9a0',sunI:1.6,fog:'#8a7a62',fogNear:8,fogFar:60,skyTop:'#4a5a72',skyHor:'#d8b890',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:0.3,shadowExt:14},
 chile:{az:220,el:55,sky:'#98c0dc',ground:'#c0a070',hemi:1.95,sun:'#fff0c0',sunI:2.1,fog:'#e4d8bc',fogNear:55,fogFar:340,skyTop:'#3f8cc8',skyHor:'#f2e2bc',sat:1.1,waterDeep:'#2a5a78',waterShal:'#5a9ab8',glint:'#fff',vig:0.18,shadowExt:60},
 museum:{az:170,el:45,sky:'#9a8a72',ground:'#6a5a44',hemi:1.75,sun:'#ffe8c0',sunI:1.7,fog:'#a89880',fogNear:10,fogFar:70,skyTop:'#3a4662',skyHor:'#c8b898',sat:1.02,waterDeep:'#2a4a5a',waterShal:'#5a8aa8',glint:'#ffe0b0',vig:0.28,shadowExt:16},
};
export const lightFor=(S,f)=>({...LIGHTS[S.light]});
export const uOf=(f)=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={
 rodsky:[{f:0,pos:[-4.5,5.2,13],look:[0,7.5,-6],fov:54},{f:87,pos:[3.5,6.0,12],look:[1,7.0,-6],fov:54}],
 cart:[{f:88,pos:[60.1,4.05,12.4],look:[60,3.7,0],fov:45},{f:191,pos:[59.85,3.95,11.9],look:[60,3.7,0],fov:44}],
 hills:[{f:192,pos:[119.4,4.45,12.3],look:[120.6,3.5,-2],fov:46},{f:269,pos:[119.75,4.3,11.8],look:[120.6,3.5,-2],fov:45}],
 packing:[{f:270,pos:[180,12.5,9.8],look:[180,2.2,-1],fov:52},{f:331,pos:[179.4,11.8,9.0],look:[180,2.2,-1],fov:51}],
 rodarc:[{f:332,pos:[-1,5.2,76.5],look:[0.3,5.9,56],fov:55},{f:438,pos:[1.2,5.5,75.6],look:[0.3,5.8,56],fov:54}],
 field:[{f:439,pos:[60.25,4.1,70.9],look:[60.25,3.6,58.5],fov:43},{f:498,pos:[60.05,4.0,70.4],look:[60.25,3.6,58.5],fov:42}],
 doctor:[{f:499,pos:[120.15,4.35,72.3],look:[120.05,3.7,59.5],fov:48},{f:604,pos:[119.9,4.25,71.8],look:[120.05,3.7,59.5],fov:47}],
 porch:[{f:605,pos:[180.15,4.2,71.4],look:[180.1,3.85,59],fov:46},{f:687,pos:[179.9,4.1,70.9],look:[180.1,3.85,59],fov:45}],
 office:[{f:688,pos:[0.2,4.7,130.2],look:[0,3.7,118],fov:54},{f:760,pos:[-0.2,4.6,129.6],look:[0,3.7,118],fov:53}],
 chile:[{f:761,pos:[52,5.6,138.5],look:[61.5,3.7,120],fov:55},{f:838,pos:[56,5.4,137.5],look:[64.5,3.7,120],fov:54}],
 museum:[{f:839,pos:[120.2,4.8,132.5],look:[120,3.8,117],fov:52},{f:898,pos:[120,4.65,130.4],look:[120,3.8,117],fov:51}],
};
export const camAt=(f)=>{
 const S=shotAt(f),K=CAMS[S.id];let c;
 if(f<=K[0].f)c={...K[0]}; else if(f>=K[K.length-1].f)c={...K[K.length-1]};
 else for(let i=0;i<K.length-1;i++) if(f>=K[i].f&&f<=K[i+1].f){
   const t=clamp((f-K[i].f)/(K[i+1].f-K[i].f));
   c={pos:lerp3(K[i].pos,K[i+1].pos,t),look:lerp3(K[i].look,K[i+1].look,t),fov:lerp(K[i].fov,K[i+1].fov,t),roll:0};
 }
 c.pos=[c.pos[0]+0.12*(S.drift??0.5)*Math.sin((f-S.a)*0.07),c.pos[1]+0.05*Math.sin((f-S.a)*0.09),c.pos[2]];
 c.roll=c.roll||0;c.flash=0;return c;
};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const dofAt=(f)=>{const C=camAt(f);return{focus:dist(C.pos,C.look),cinf:0};};
export const worldAt=(f)=>{const S=shotAt(f);return{id:S.id,light:S.light,u:uOf(f),
 flickerK:0.75+0.25*Math.sin(f*0.9)*Math.sin(f*0.37+1.3),swayK:Math.sin(f*0.05),shimmerK:Math.sin(f*0.11)};};
const R=(T,who,o,pos,extra={})=>({key:who+JSON.stringify(o),draw:(p)=>T.romanFront(p,who,o),x:pos[0],y:pos[1],z:pos[2],...extra});
export const actorsAt=(f,T)=>{
 const S=shotAt(f),out=[],u=uOf(f);
 const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);
   out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,
     headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:'#fff0c8',...extra}));};
 switch(S.id){
  case 'cart':
   put('gage',31,{bandage:true,L:'point',R:'wave',wv:f*0.4,expr:'calm',headTilt:-3},[59.2,3.05,0.6],{s:1.12,blob:false});
   put('gworker1',32,{L:'hang',R:'point',expr:'shock',headTilt:-6},[61.65,DECK,2.5],{s:1.05,flip:true});
   put('gworker2',33,{L:'hip',R:'hang',expr:'shock'},[58.45,DECK,2.3],{s:1.0});
   put('gworker3',34,{L:'hang',R:'hip',expr:'sad',headTilt:6},[59.05,DECK,3.55],{s:0.95,flip:true});
   break;
  case 'hills':{
   const w=walk(f,180,0.9,0.8);
   put('gageHat',35,{L:'reach',R:'reach',lift:0.25,expr:'calm',tilt:8,bob:q(Math.abs(Math.sin(f*0.25))*0.04,3)},[121.45,DECK,-2.4],{s:1.08});
   put('gworker1',36,{walk:true,step:q(w.phase,3),lift:45,L:'swing',R:'swing',expr:'calm',sw:q(Math.sin(w.phase*6.28)*0.6,2),bob:q(Math.abs(Math.sin(w.phase*6.28))*0.04,3)},[118.35+w.dist*0.7,DECK,2.7],{s:1.02,yaw:0.5});
   put('gworker2',37,{L:'reach',R:'reach',lift:q(0.3+0.3*Math.sin(f*0.3),2),expr:'squint',tilt:10},[122.55,DECK,-0.4],{s:1.02,flip:true});
   put('gworker3',38,{L:'reach',R:'hang',lift:0.2,expr:'calm',tilt:6,bob:q(Math.abs(Math.sin(f*0.22+1))*0.03,3)},[118.35,DECK,-3.6],{s:0.98});
   break;}
  case 'packing':
   put('gworker1',39,{L:'hang',R:'hang',expr:u>0.8?'shock':'calm',headTilt:u>0.8?-8:8,tilt:u>0.8?10:4},[177.9,DECK,3.4],{s:0.95});
   put('gworker2',40,{L:'hip',R:'hang',expr:u>0.8?'shock':'calm',headTilt:u>0.8?-8:8,tilt:u>0.8?10:4},[182.1,DECK,3.4],{s:0.95,flip:true});
   break;
  case 'rodarc':
   put('gworker1',41,{L:'point',R:'point',expr:'shock',headTilt:-14,tilt:6},[-2.2,DECK,62.2],{s:1.05});
   put('gworker2',42,{L:'hang',R:'point',expr:'shock',headTilt:-14,tilt:10},[0.2,DECK,63.0],{s:1.05,flip:true});
   put('gworker3',43,{L:'hip',R:'hang',expr:'shock',headTilt:-12,tilt:14},[2.8,DECK,61.6],{s:1.0,flip:true});
   put('gageHat',44,{L:'hang',R:'hang',expr:'shock',headTilt:-10,tilt:8},[-3.9,DECK,60.8],{s:0.95});
   break;
  case 'doctor':
   put('gage',45,{bandage:true,L:'point',R:'wave',wv:f*0.35,expr:'calm',headTilt:-2},[118.9,2.08,60.8],{s:1.12,blob:false});
   put('doctor',46,{L:'reach',R:'reach',lift:0.15,expr:'squint',headTilt:8,tilt:10},[121.25,1.62,61.9],{s:1.05,flip:true,blob:false});
   put('gworker1',47,{L:'hip',R:'hang',expr:'sad'},[122.55,DECK,59.4],{s:0.95,flip:true});
   put('gworker2',48,{L:'hang',R:'hip',expr:'calm'},[118.3,DECK,62.8],{s:0.95});
   break;
  case 'porch':
   put('gage',49,{L:'hip',R:'hang',expr:'stubborn',headTilt:4},[178.3,2.85,58.8],{s:1.12,blob:false});
   put('friend1',50,{L:'hang',R:'point',expr:'squint',headTilt:10,tilt:6},[181.7,2.85,59.0],{s:1.05,flip:true,blob:false});
   put('friend2',51,{L:'hip',R:'hang',expr:'sad',headTilt:12,tilt:8},[182.45,2.85,58.4],{s:1.02,flip:true,blob:false});
   break;
  case 'office':{
   const shake=q(Math.sin(f*0.45)*14,1);
   put('boss',52,{L:'hang',R:'point',expr:'stubborn',headTilt:shake},[1.35,2.8,117.4],{s:1.18,blob:false});
   put('gage',53,{L:'belly',R:'belly',expr:'sad',headTilt:12,tilt:4},[-1.5,DECK,120.6],{s:1.1,yaw:u*0.9});
   break;}
  case 'chile':
   {const cx=58+u*7; put('gageHat',54,{L:'belly',R:'belly',expr:'calm',bob:q(Math.abs(Math.sin(f*0.6))*0.05,3)},[cx,4.32,121.15],{s:1.05,blob:false});}
   break;
  case 'museum':{
   const w1=walk(f,830,0.75,0.8),w2=walk(f,845,0.65,0.8);
   put('visitor',55,{walk:true,step:q(w1.phase,3),lift:40,L:'swing',R:'swing',expr:'calm',sw:q(Math.sin(w1.phase*6.28)*0.5,2),bob:q(Math.abs(Math.sin(w1.phase*6.28))*0.03,3)},[118.1+w1.dist*0.5,DECK,121.8],{s:0.98,yaw:0.4});
   put('visitorF',56,{walk:true,step:q(w2.phase,3),lift:40,L:'swing',R:'point',expr:'calm',sw:q(Math.sin(w2.phase*6.28)*0.5,2),bob:q(Math.abs(Math.sin(w2.phase*6.28))*0.03,3)},[122.0-w2.dist*0.42,DECK,120.8],{s:0.95,flip:true,yaw:-0.4});
   break;}
  default: break;
 }
 return out;
};
export const fxAt=(f,T)=>[];
