// Henry "Box" Brown 1848-49. 857f 28.58s VO, 78 words. Living check CLEAR (d.1897).
// S1 hook crate 0-132 | S2 wife+children sold 133-258 | S3 paid $86 259-384
// S4 lid nailed/stencil 385-446 | S5 dry goods transport 447-510 | S6 upside down 511-615
// S7 Philadelphia pry lid 616-696 | S8 rose/handshake 697-791 | S9 Box Brown 792-856.
import { idle, blinkAt, q } from './motion.js';
export const FPS=30,TOTAL=857,DECK=2;
export const SHOTS=[
{id:'hook',a:0,b:132,light:'fire',drift:2.2},{id:'sold',a:133,b:258,light:'dusk',drift:.65},
{id:'paid',a:259,b:384,light:'fire',drift:2.2},{id:'nailed',a:385,b:446,light:'fire',drift:2.0},
{id:'transport',a:447,b:510,light:'day',drift:.6},{id:'upside',a:511,b:615,light:'night',drift:2.2},
{id:'pry',a:616,b:696,light:'day',drift:2.0},{id:'rise',a:697,b:791,light:'day',drift:1.8},
{id:'known',a:792,b:856,light:'dawn',drift:1.6}];
export const shotAt=f=>SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[8];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const idl=(f,seed)=>{const o=idle(f,seed);return{bob:q(o.bob,3),tilt:q(o.tilt,1),headTilt:q(o.headTilt,1)};};
export const STING_F=830,JAM_F=830;
const base={az:215,el:50,hemi:2.0,sun:'#fff0cc',sunI:1.8,fogNear:45,fogFar:280,waterDeep:'#2a6a98',waterShal:'#5aaac8',glint:'#fff',shadowExt:45};
export const LIGHTS={
dusk:{...base,az:115,el:26,hemi:2.3,sun:'#ffc890',sunI:1.75,sky:'#b8c4dc',ground:'#5a4a3a',fog:'#c4b49a',skyTop:'#4a6a9c',skyHor:'#f0c8a0',sat:1.08,vig:.26},
fire:{...base,az:215,el:40,hemi:2.75,sun:'#ffb060',sunI:1.7,sky:'#e0c8a8',ground:'#5a4636',fog:'#9a7c60',skyTop:'#5a4638',skyHor:'#d8a878',sat:1.08,vig:.3},
night:{...base,az:215,el:35,hemi:2.6,sun:'#ffb060',sunI:1.45,sky:'#8a7a68',ground:'#3e3228',fog:'#6a5a48',skyTop:'#2e3448',skyHor:'#7a6a58',sat:1.05,vig:.34},
dawn:{...base,az:100,el:28,hemi:2.5,sun:'#ffd8a8',sunI:2.0,sky:'#c8d4e4',ground:'#7a6a58',fog:'#d8c8ae',skyTop:'#5a86bc',skyHor:'#f4d2a4',sat:1.1,vig:.22},
day:{...base,hemi:2.6,sunI:2.15,sky:'#c4d8ec',ground:'#8a7a62',fog:'#d8dcc8',skyTop:'#4a86c8',skyHor:'#f0ecd8',sat:1.08,vig:.2}};
export const lightFor=S=>({...LIGHTS[S.light]});
export const uOf=f=>{const S=shotAt(f);return clamp((f-S.a)/Math.max(1,S.b-S.a));};
const CAMS={};
const cam=(id,a,b,x,y,z,lx,ly,lz,fov=55)=>{CAMS[id]=[{f:a,pos:[x+.55,y,z],look:[lx,ly,lz],fov},{f:b,pos:[x-.5,y-.14,z-.6],look:[lx,ly-.05,lz],fov:fov-1}];};
// stations: hook(0,0) sold(60,0) paid(120,0) nailed(180,0) transport(0,60) upside(60,60) pry(120,60) rise(180,60) known(0,120)
cam('hook',0,132,0,4.65,9.9,-0.05,3.65,-0.8,58);
cam('sold',133,258,60,5.2,11.6,59.95,4.35,-1.0,58);
cam('paid',259,384,120,4.65,9.9,119.95,3.65,-0.8,58);
cam('nailed',385,446,180,4.5,9.3,179.95,3.55,-0.5,58);
cam('transport',447,510,0,5.1,71.1,-0.05,4.25,58.7,58);
cam('upside',511,615,60,4.55,68.7,59.95,3.55,58.9,58);
cam('pry',616,696,120,4.65,69.9,119.95,3.65,58.9,58);
cam('rise',697,791,180,4.7,69.9,179.95,3.7,58.9,58);
cam('known',792,856,0,4.7,129.9,-0.05,3.7,118.9,58);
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
const warm=(S.light==='fire'||S.light==='night');
const put=(who,seed,o,pos,extra={})=>{const id=idl(f,seed);out.push(R(T,who,{seed,blink:blinkAt(f,seed),bob:o.bob??id.bob,...o,headTilt:q(id.headTilt+(o.headTilt||0),1),tilt:q(id.tilt+(o.tilt||0),1)},pos,{tint:warm?'#ffe9cf':'#fff6e6',...extra}));};
const step=q((f%36)/36,3), hammer=q(0.25+0.45*Math.abs(Math.sin(f*.55)),2), wave=q(0.55+0.4*Math.sin(f*.45),2);
switch(S.id){
case 'hook': // Henry beside open crate centre, Samuel right, James left behind
 put('henry',101,{L:'belly',R:'point',lift:0.35,expr:'neutral',headTilt:-3},[-1.65,DECK,1.55],{s:1.32});
 put('samuel',102,{L:'belly',R:'belly',expr:'neutral',headTilt:4},[2.05,DECK,0.75],{s:1.22});
 put('jamesSmith',103,{L:'cross',R:'cross',expr:'neutral'},[-2.55,DECK,-0.55],{s:1.18});
 break;
case 'sold':{ // wagon carries Nancy + 3 children right/away; Henry foreground left reaches
 const wx=smooth(u)*2.6;
 put('henry',201,{L:'belly',R:'up',lift:wave,expr:'sad',headTilt:-5},[57.55,DECK,2.15],{s:1.34});
 put('nancy',202,{L:'belly',R:'up',lift:wave,expr:'sad',headTilt:5},[57.8+wx,DECK+1.48,-0.25],{s:1.02,blob:false});
 put('childA',203,{L:'belly',R:'belly',expr:'sad'},[58.55+wx,DECK+1.48,0.1],{s:0.68,blob:false});
 put('childB',204,{L:'belly',R:'up',lift:q(0.4+0.3*Math.sin(f*.5+1),2),expr:'sad'},[59.1+wx,DECK+1.48,-0.3],{s:0.58,blob:false});
 put('childC',205,{L:'belly',R:'belly',expr:'sad',headTilt:6},[58.25+wx,DECK+1.48,-0.85],{s:0.52,blob:false});
 put('driver',206,{L:'point',R:'point',lift:0.3,expr:'neutral'},[59.58+wx,DECK+1.42,-0.55],{s:0.98,blob:false});
 break;}
case 'paid': // Henry pays Samuel across table (coins/jar in world), James watches
 put('henry',301,{L:'belly',R:'point',lift:q(0.3+0.18*Math.sin(f*.4),2),expr:'neutral',headTilt:5},[118.25,DECK,1.35],{s:1.3});
 put('samuel',302,{L:'belly',R:'point',lift:q(0.3+0.18*Math.sin(f*.4+2),2),expr:'neutral',headTilt:-4},[122.05,DECK,1.15],{s:1.24});
 put('jamesSmith',303,{L:'belly',R:'belly',expr:'neutral'},[120.0,DECK,-1.15],{s:1.16});
 break;
case 'nailed': // helpers hammer lid (Henry inside, unseen); stencil crate centre
 put('samuel',401,{L:'belly',R:'point',lift:hammer,expr:'neutral',headTilt:9,tilt:4},[178.32,DECK,1.15],{s:1.26});
 put('jamesSmith',402,{L:'point',R:'belly',lift:q(0.25+0.45*Math.abs(Math.sin(f*.55+2.2)),2),expr:'neutral',headTilt:9,tilt:-4},[181.68,DECK,1.0],{s:1.22});
 break;
case 'transport':{ // porter + driver move crate cart among boxes; train/steamboat behind
 const t=smooth(u);
 put('porter',501,{L:'swing',R:'belly',expr:'neutral',walk:true,step,sw:q(Math.sin(f*.38),2)},[-2.55+t*1.8,DECK,61.7],{s:1.24});
 put('driver',502,{L:'belly',R:'point',lift:0.35,expr:'neutral',headTilt:-3},[2.4,DECK,61.3],{s:1.2});
 put('jamesSmith',503,{L:'belly',R:'up',lift:wave,expr:'neutral'},[-2.95,DECK,59.9],{s:1.14});
 break;}
case 'upside':{ // Brown upside down inside cutaway crate (card rolled), cramped, respectful
 const id=idl(f,601);
 out.push({key:'henryup'+q(Math.sin(f*.3),2),draw:p=>T.romanFront(p,'henryLight',{seed:601,blink:blinkAt(f,601),L:'belly',R:'belly',expr:'sad',headTilt:0,tilt:0,bob:0}),
  x:60.0,y:DECK+2.72+Math.sin(f*.42)*0.045,z:60.02,s:1.06,roll:Math.PI+Math.sin(f*.42)*0.035,blob:false,tint:'#ffe9cf'});
 put('porter',602,{L:'belly',R:'belly',expr:'neutral',headTilt:4},[57.85,DECK,60.9],{s:1.12});
 break;}
case 'pry':{ // McKim + two men pry lid; Henry begins to emerge late in shot
 const rise=smooth(clamp((u-0.55)/0.45));
 put('henry',701,{L:'belly',R:'belly',expr:'neutral',headTilt:-3},[120.0,DECK-0.55+rise*1.05,59.45],{s:1.18,blob:false});
 put('mckim',702,{L:'belly',R:'point',lift:q(0.3+0.3*Math.abs(Math.sin(f*.5)),2),expr:'shock',headTilt:8,tilt:4},[118.15,DECK,61.2],{s:1.24});
 put('phil1',703,{L:'point',R:'belly',lift:q(0.3+0.3*Math.abs(Math.sin(f*.5+2)),2),expr:'shock',headTilt:8,tilt:-4},[121.85,DECK,61.15],{s:1.22});
 put('phil2',704,{L:'belly',R:'belly',expr:'shock'},[122.65,DECK,59.15],{s:1.14});
 break;}
case 'rise':{ // Brown risen in/above crate, handshake with McKim, others applaud
 const bob=q(Math.sin(f*.35)*0.03,3);
 put('henry',801,{L:'belly',R:'point',lift:0.42,expr:'neutral',headTilt:-4,bob},[179.75,DECK+0.55,59.5],{s:1.26,blob:false});
 put('mckim',802,{L:'belly',R:'point',lift:q(0.42+0.08*Math.sin(f*.6),2),expr:'neutral',headTilt:4},[180.95,DECK,61.15],{s:1.26});
 put('phil1',803,{L:'up',R:'up',lift:q(0.5+0.35*Math.sin(f*.55),2),expr:'neutral'},[177.75,DECK,60.5],{s:1.2});
 put('phil2',804,{L:'up',R:'belly',lift:q(0.5+0.35*Math.sin(f*.55+2),2),expr:'neutral'},[182.7,DECK,59.3],{s:1.14});
 break;}
case 'known': // Henry "Box" Brown beside open crate under sign, men applaud
 put('henryFine',901,{L:'belly',R:'up',lift:wave,expr:'neutral',headTilt:-4},[-0.85,DECK,121.15],{s:1.36});
 put('mckim',902,{L:'up',R:'up',lift:q(0.5+0.35*Math.sin(f*.55+1),2),expr:'neutral'},[2.45,DECK,120.35],{s:1.18});
 put('phil1',903,{L:'up',R:'belly',lift:q(0.5+0.35*Math.sin(f*.55+3),2),expr:'neutral'},[-2.42,DECK,120.35],{s:1.16});
 break;
default:break;}
return out;};
export const fxAt=()=>[];
