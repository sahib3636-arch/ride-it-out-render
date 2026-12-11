// ---- Iroquois Theatre world ----
// Iroquois Theatre fire, 30 Dec 1903, Chicago — Eddie Foy. 8 shots, 78-word VO.
// Stations DECK=2 (60-grid): facade(0,0) interior(60,0) backstage(120,0) stage(180,0)
// fireball(0,60) corridor(60,60) lobby(120,60) aftermath(180,60)
// Diegetic texts (only these): "ABSOLUTELY FIREPROOF" (S1 banner), "602" (S1 tally board),
// "1,700" (S2 house board). Max 1/frame.
const iqBrick=texM(P.brickWall(41),2,2),iqBrickD=texM(P.brickWall(41),2,2,'#8a6a5a'),
iqStone=texM(P.stone(4),3,2,'#c8b898'),iqPlaster=texM(P.plaster(8,36),3,2,'#d8c4a0'),
iqPlasterD=texM(P.plaster(18,30),3,2,'#b8a888'),iqWood=texM(P.planks(1),3,2,'#8a6a44'),
iqWoodD=texM(P.planks(1),3,2,'#5a4228'),iqStage=texM(P.planks(1),2,2,'#7a5a34'),
iqMarble=texM(P.marble(10),6,6,'#d8d0c0'),iqCobble=texM(P.cobbles(42),60,20),
iqSnow=toon({color:'#e8ecf0'}),iqGold=toon({color:'#c9a227'}),iqBrass=toon({color:'#b08a4a'}),
iqIron=toon({color:'#3f3f44'}),iqIronL=toon({color:'#6a6a70'}),
iqRed=toon({color:'#8a1e28'}),iqRedD=toon({color:'#5a141c'}),iqCurtain=toon({color:'#7a1e28'}),
iqCream=toon({color:'#f0e4c4'}),iqMuslin=toon({color:'#e8ddc0'}),
iqAsbestos=toon({color:'#9a9484'}),iqAsbestosD=toon({color:'#6a6458'}),
iqChar=toon({color:'#241c18'}),iqChar2=toon({color:'#3a2e26'}),
iqDark=toon({color:'#2b2430'}),iqWall=toon({color:'#c9b898'}),
iqWallD=toon({color:'#a89878'}),iqGreen=toon({color:'#3a5a3a'}),
iqSky=toon({color:'#5a6a8a'}),iqPalace=toon({color:'#a89a78'}),
iqLampWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
iqGlowWarm=new THREE.MeshBasicMaterial({color:'#ff9a30',transparent:true,opacity:0.5,fog:false,depthWrite:false}),
iqDayGlow=new THREE.MeshBasicMaterial({color:'#fff2d8',transparent:true,opacity:0.9,fog:false,depthWrite:false}),
iqFireGlow=new THREE.MeshBasicMaterial({color:'#ff7a20',transparent:true,opacity:0,fog:false,depthWrite:false,side:THREE.DoubleSide}),
iqDyn={flames:{},smoke:{},doors:[],fireball:null,fireGlow:null,curtain:null,spark:null};
const iqChair=(p,x,z,ry=0,mat=iqWoodD)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.9,0.08,0.9,1),mat,0,0.5,0,g,{cast:false});
 add(tbox(0.9,1.0,0.08,1),mat,0,1.0,-0.42,g,{cast:false});
 for(const[lx,lz]of[[-0.4,-0.4],[0.4,-0.4],[-0.4,0.4],[0.4,0.4]])add(tbox(0.08,0.5,0.08,1),mat,lx,0.25,lz,g,{cast:false});
 return g;};
const iqLamp=(p,x,z,lit=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.07,0.1,3.4,8),iqIron,0,1.7,0,g);
 add(tbox(0.5,0.6,0.5,1),iqIron,0,3.6,0,g,{cast:false});
 const bulb=add(tbox(0.34,0.4,0.34,1),lit?iqLampWarm:iqDark,0,3.6,0,g,{cast:false});bulb.userData.ndSkip=true;
 if(lit){const halo=add(new THREE.SphereGeometry(0.5,10,8),new THREE.MeshBasicMaterial({color:'#ffd880',transparent:true,opacity:0.12,fog:false,depthWrite:false}),0,3.6,0,g,{cast:false});halo.userData.ndSkip=true;}
 return g;};
const iqSconce=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(0.14,0.3,0.14,1),iqBrass,0,0,0,g,{cast:false});
 const fl=add(tbox(0.3,0.4,0.2,1),iqLampWarm,0,0.3,0,g,{cast:false});fl.userData.ndSkip=true;
 return g;};
const iqChandelier=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 strut([0,1.6,0],[0,0.4,0],0.04,iqIron,g);
 add(new THREE.TorusGeometry(0.9,0.07,8,24),iqGold,0,0,0,g).rotation.x=Math.PI/2;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;
  const c=add(new THREE.SphereGeometry(0.16,8,6),iqLampWarm,Math.cos(a)*0.9,0.15,Math.sin(a)*0.9,g,{cast:false});c.userData.ndSkip=true;}
 add(new THREE.SphereGeometry(0.3,10,8),iqGold,0,-0.25,0,g,{cast:false});
 return g;};
// theatre facade (shared by S1 day + S8 charred dusk). Front wall at z=-8.
const iqFacade=(p,charred=false)=>{
 const wall=charred?iqChar:iqBrick, trim=charred?iqChar2:iqStone;
 ground(p,44,22,iqCobble,0,2,DECK);
 // snow patches on the street (day) / slush + ash (charred)
 for(const[sx,sz,sw]of[[-9,4,5],[8,5,6],[-4,7,4],[11,-1,4],[-12,-2,5]]){
  const sn=add(new THREE.PlaneGeometry(sw,sw*0.6),charred?iqChar2:iqSnow,sx,DECK+0.03,sz,p,{cast:false});sn.rotation.x=-Math.PI/2;}
 add(tbox(18,10,1.2,2),wall,0,DECK+5,-8,p);
 add(tbox(6.5,7,1,2),charred?iqChar2:trim,-11.5,DECK+3.5,-8,p);
 add(tbox(6.5,7,1,2),charred?iqChar2:trim,11.5,DECK+3.5,-8,p);
 add(tbox(19.5,0.8,1.8,2),trim,0,DECK+10.2,-8,p,{cast:false});
 // entrance: dark recess + double doors (ajar + broken in the charred version)
 add(tbox(3.2,4.4,0.3,1),iqDark,0,DECK+2.2,-7.35,p,{cast:false});
 const dL=add(tbox(1.5,4.2,0.14,1),charred?iqChar2:iqWoodD,-0.78,DECK+2.1,-7.2,p);dL.rotation.y=charred?0.5:0.05;
 const dR=add(tbox(1.5,4.2,0.14,1),charred?iqChar2:iqWoodD,0.78,DECK+2.1,-7.2,p);dR.rotation.y=charred?-0.7:-0.05;
 for(const sx of[-0.78,0.78])add(new THREE.SphereGeometry(0.09,8,6),iqBrass,sx*0.55,DECK+2.1,-7.1,p,{cast:false});
 // marquee canopy over the entrance (collapsed/tilted when charred)
 const mq=add(tbox(8,0.3,2.6,1),charred?iqChar2:iqIron,0,DECK+4.6,-6.6,p,{cast:false});
 mq.rotation.z=charred?0.22:0; mq.position.y=charred?DECK+4.1:DECK+4.6;
 strut([-3.6,DECK+4.6,-6.2],[-3.6,DECK,-5.4],0.05,iqIron,p);
 strut([3.6,DECK+4.6,-6.2],[3.6,DECK,-5.4],0.05,iqIron,p);
 // banner + tally board
 const banner=wallSign('ABSOLUTELY FIREPROOF',13,1.5,0,DECK+7.9,-7.3,p);
 if(charred){banner.material.color.set('#5a4a3a');banner.rotation.z=0.08;banner.position.y=DECK+7.6;}
 const tally=wallSign('602',2.0,0.85,6.4,DECK+2.4,-7.3,p);
 if(charred)tally.material.color.set('#4a3a30');
 // poster boards flanking the entrance
 for(const sx of[-4.6,4.6]){
  add(tbox(1.8,2.4,0.12,1),charred?iqChar2:iqWood,sx,DECK+1.6,-7.3,p,{cast:false});
  add(tbox(1.5,2.1,0.06,1),charred?iqChar:iqCream,sx,DECK+1.6,-7.22,p,{cast:false});}
 // upper windows (dark + broken when charred)
 for(const wx of[-7.5,-4.5,4.5,7.5]){
  add(tbox(1.6,2.2,0.14,1),charred?iqChar2:iqStone,wx,DECK+6.2,-7.35,p,{cast:false});
  const wn=add(tbox(1.3,1.9,0.08,1),charred?iqDark:iqLampWarm,wx,DECK+6.2,-7.28,p,{cast:false});
  if(!charred)wn.userData.ndSkip=true;}
 // side windows on the wings
 for(const wx of[-11.5,11.5])for(const wy of[DECK+3,DECK+5.4]){
  add(tbox(1.4,1.6,0.12,1),charred?iqChar2:iqStone,wx,wy,-7.35,p,{cast:false});
  add(tbox(1.1,1.3,0.08,1),charred?iqDark:iqDark,wx,wy,-7.28,p,{cast:false});}
 // neighbouring buildings
 for(const bx of[-19,19]){
  add(tbox(8,8,6,2),charred?iqChar2:iqBrickD,bx,DECK+4,-10,p);
  for(const wy of[DECK+3,DECK+5.5,DECK+7])for(const wxx of[-2.2,0,2.2])
   add(tbox(1.2,1.4,0.1,1),iqDark,bx+wxx,wy,-6.9,p,{cast:false});}
 // bare winter trees + lamps along the street
 for(const[tx,tz]of[[-10,-2],[10,-3],[-13,3],[13,2]])bareTree(tx,tz,7,1,p);
 iqLamp(p,-6,2,0); iqLamp(p,6,2,0);
 if(charred){ // rubble + smoke wisps + the empty witness chair out front
  for(const[rx,rz,rs]of[[-3,-4,1.4],[2,-5,1.8],[-6,-6,1.1],[5,-4.5,0.9],[-1,-6.5,1.3],[7,-6,1.0]])rock(p,rx,DECK+0.3,rz,rs,iqChar2);
  const sm=makeSmoke(p,[[-2,DECK+6,-7,4],[3,DECK+5,-7,3.5],[0,DECK+8,-8,4.5]]);iqDyn.smoke.after=sm;
  iqChair(p,0.5,5.5,0.3);
  iqLamp(p,-6,2,1); iqLamp(p,6,2,1);}
 return p;};
// S1 — grand theatre facade, winter daylight, banner + tally
const gFacade=grp(0,0);
{iqFacade(gFacade,false);
 // a few pedestrians / a horse-drawn cab for street life (props only, no actors)
 for(const[hx,hz]of[[-8,6],[9,7]])barrel(gFacade,hx,hz,0.8);
 crate(gFacade,-7.5,DECK,6.5,0.9,0.4);}
// S2 — packed auditorium, matinee: rows of seats + crowd, stage + red curtain ahead
const gInterior=grp(60,0);
{ground(gInterior,30,24,iqWood,0,0,DECK);
 // side walls + ceiling + back wall (complete room)
 add(tbox(0.6,10,24,2),iqWall,-14,DECK+5,0,gInterior,{cast:false});
 add(tbox(0.6,10,24,2),iqWallD,14,DECK+5,0,gInterior,{cast:false});
 add(tbox(30,0.5,24,2),iqPlasterD,0,DECK+9.8,0,gInterior,{cast:false});
 add(tbox(30,10,0.6,2),iqWall,0,DECK+5,12,gInterior,{cast:false});
 // wall panels + sconces on both side walls
 for(const sz of[-8,-4,0,4,8])for(const sx of[-13.6,13.6]){
  add(tbox(0.12,3.2,2.2,1),iqGold,sx,DECK+4,sz,gInterior,{cast:false});
  iqSconce(gInterior,sx+(sx<0?0.25:-0.25),DECK+4.6,sz);}
 iqChandelier(gInterior,0,DECK+8.6,-2,1.2);
 // stage: raised platform, proscenium, closed red curtain, footlights
 add(tbox(24,1.0,5,2),iqStage,0,DECK+0.5,-9.5,gInterior);
 add(tbox(24,0.4,0.6,1),iqGold,0,DECK+1.2,-7.1,gInterior,{cast:false});
 for(const px of[-9.5,9.5])add(tbox(1.4,8.5,1.4,2),iqGold,px,DECK+4.2,-7.2,gInterior);
 add(tbox(21,1.6,0.8,1),iqGold,0,DECK+8.6,-7.2,gInterior,{cast:false});
 add(tbox(19,7.6,0.3,1),iqCurtain,0,DECK+4.8,-7.6,gInterior,{cast:false});
 for(let i=-4;i<=4;i++)add(tbox(0.5,7.6,0.1,1),iqRedD,i*2.1,DECK+4.8,-7.45,gInterior,{cast:false});
 // footlights along the stage front edge
 for(let i=-8;i<=8;i++){const fl=add(tbox(0.3,0.25,0.3,1),iqLampWarm,i*1.4,DECK+1.15,-7.0,gInterior,{cast:false});fl.userData.ndSkip=true;}
 // "1,700" house board on the side wall near the stage
 wallSign('1,700',2.6,0.9,0,DECK+8.6,-6.6,gInterior);
 // seat rows: 3 rows x 7 seats, seat backs toward camera (+z)
 const seatRow=(z)=>{for(let i=-3;i<=3;i++){const x=i*2.6;
  add(tbox(1.1,0.45,1.0,1),iqRedD,x,DECK+0.22,z,gInterior,{cast:false});
  add(tbox(1.1,0.8,0.18,1),iqRed,x,DECK+0.4,z+0.5,gInterior,{cast:false});
  add(tbox(0.08,0.45,0.08,1),iqIron,x-0.5,DECK+0.22,z+0.45,gInterior,{cast:false});}};
 seatRow(-1); seatRow(2); seatRow(5);
 // aisle carpet runner
 add(tbox(1.6,0.06,12,1),iqRedD,0,DECK+0.05,2.5,gInterior,{cast:false});
 // orchestra pit: lowered floor in front of the stage + music stands
 add(tbox(16,0.1,2.2,1),iqWoodD,0,DECK+0.05,-5.6,gInterior,{cast:false});
 for(const sx of[-5,-2.5,0,2.5,5]){strut([sx,DECK,-5.6],[sx,DECK+1.1,-5.6],0.03,iqIron,gInterior);
  add(tbox(0.6,0.45,0.05,1),iqWood,sx,DECK+1.2,-5.6,gInterior,{cast:false});}}

// S3 — fly loft backstage: hanging painted backdrops, muslin curtain, arc light, spark
const gBack=grp(120,0);
{ground(gBack,24,20,iqWood,0,0,DECK);
 add(tbox(0.6,11,20,2),iqBrick,-11,DECK+5.5,0,gBack,{cast:false});
 add(tbox(0.6,11,20,2),iqBrickD,11,DECK+5.5,0,gBack,{cast:false});
 add(tbox(23,11,0.6,2),iqBrick,0,DECK+5.5,-10,gBack,{cast:false});
 add(tbox(23,0.5,20,2),iqWoodD,0,DECK+10.8,0,gBack,{cast:false});
 // ceiling beams
 for(const bz of[-6,-2,2,6])add(tbox(22,0.4,0.5,1),iqWoodD,0,DECK+10.4,bz,gBack,{cast:false});
 // hanging painted backdrops (forest / street / sky / palace), on battens
 const bdCols=[['#5a7a4a','#3a5a34'],['#8a6a4a','#6a4a34'],['#5a6a8a','#3a4a6a'],['#a89a78','#8a7a58']];
 bdCols.forEach(([c1,c2],i)=>{const bx=-7.5+i*5;
  add(tbox(4.2,7.5,0.15,1),toon({color:c1}),bx,DECK+5.5,-6.5,gBack,{cast:false});
  add(tbox(4.2,0.25,0.2,1),iqWoodD,bx,DECK+9.4,-6.5,gBack,{cast:false});
  add(tbox(4.2,0.9,0.1,1),toon({color:c2}),bx,DECK+2.2,-6.4,gBack,{cast:false});
  strut([bx-1.8,DECK+9.5,-6.5],[bx-1.8,DECK+10.6,-6.5],0.03,iqIron,gBack);
  strut([bx+1.8,DECK+9.5,-6.5],[bx+1.8,DECK+10.6,-6.5],0.03,iqIron,gBack);
  // painted scenery on the canvas: tree cones / rooftops, so the backdrop reads painted, not blank
  add(new THREE.ConeGeometry(0.9,2.2,7),toon({color:c2}),bx-1.1,DECK+3.4,-6.35,gBack,{cast:false});
  add(new THREE.ConeGeometry(0.7,1.7,7),toon({color:c2}),bx+1.2,DECK+3.1,-6.35,gBack,{cast:false});
  add(tbox(1.6,1.4,0.1,1),toon({color:c2}),bx,DECK+2.6,-6.35,gBack,{cast:false});});
 // muslin curtain (centre-left) + arc light fixture + spark
 add(tbox(3.6,8.6,0.12,1),iqMuslin,-3,DECK+5.2,-6.5,gBack,{cast:false});
 add(tbox(3.6,0.3,0.2,1),iqWoodD,-3,DECK+9.6,-6.5,gBack,{cast:false});
 const arc=new THREE.Group();arc.position.set(1.5,DECK+7.5,-4.5);gBack.add(arc);
 add(new THREE.CylinderGeometry(0.35,0.5,0.9,10),iqBrass,0,0,0,arc).rotation.x=0.9;
 const arcLens=add(new THREE.SphereGeometry(0.3,10,8),iqLampWarm,0,-0.35,0.35,arc,{cast:false});arcLens.userData.ndSkip=true;
 strut([1.5,DECK+7.9,-4.5],[1.5,DECK+10.6,-4.5],0.04,iqIron,gBack);
 const spark=add(new THREE.SphereGeometry(0.22,10,8),new THREE.MeshBasicMaterial({color:'#fff2b0',fog:false}),-1.4,DECK+4.2,-6.3,gBack,{cast:false});spark.userData.ndSkip=true;iqDyn.spark=spark;
 // floor props: sandbags, crates, coiled rope, ladder
 for(const[sx,sz]of[[-8,3],[-7,3.6],[-8.2,4.2]])add(tbox(1.0,0.5,0.6,1),iqWoodD,sx,DECK+0.25,sz,gBack,{cast:false});
 crate(gBack,7,DECK,4,1.0,0.3); crate(gBack,8.2,DECK,3,0.8,-0.4);
 const rope=add(new THREE.TorusGeometry(0.5,0.14,8,18),toon({color:'#c9b078'}),6,DECK+0.15,5,gBack,{cast:false});rope.rotation.x=Math.PI/2;
 const lad=new THREE.Group();lad.position.set(9,DECK,-8);lad.rotation.z=0.28;lad.rotation.y=0.4;gBack.add(lad);
 for(const s of[-0.35,0.35])add(tbox(0.08,7,0.08,1),iqWoodD,s,3.5,0,lad,{cast:false});
 for(let i=0;i<6;i++)add(tbox(0.78,0.08,0.08,1),iqWoodD,0,0.6+i*1.1,0,lad,{cast:false});
 // flames climb the muslin curtain + backdrops, driven by flameK
 iqDyn.flames.back=makeFlames(gBack,[[-3,DECK+0.6,-6.3,1.6],[-2.2,DECK+1.2,-6.3,1.2],[-3.8,DECK+1.0,-6.3,1.0],[2,DECK+1.0,-6.3,1.4],[7,DECK+1.0,-6.3,1.2],[-7.5,DECK+1.0,-6.3,1.2]]);
 iqDyn.smoke.back=makeSmoke(gBack,[[-3,DECK+7,-6,4],[2,DECK+8,-6,4.5],[7,DECK+7.5,-6,3.5]]);}
// S4 — the stage: asbestos curtain jammed halfway, Foy urging calm, orchestra pit
const gStage=grp(180,0);
{ground(gStage,30,22,iqWood,0,0,DECK);
 add(tbox(0.6,11,22,2),iqWall,-14,DECK+5.5,0,gStage,{cast:false});
 add(tbox(0.6,11,22,2),iqWallD,14,DECK+5.5,0,gStage,{cast:false});
 add(tbox(30,0.5,22,2),iqPlasterD,0,DECK+10.8,0,gStage,{cast:false});
 // stage floor (raised) + painted forest backdrop + red legs
 add(tbox(24,1.0,10,2),iqStage,0,DECK+0.5,-3,gStage);
 add(tbox(20,8,0.3,1),toon({color:'#5a7a4a'}),0,DECK+5,-8.2,gStage,{cast:false});
 for(const[tx,ty]of[[-6,4.5],[6,5.5],[-2,6],[3,4]])add(new THREE.ConeGeometry(1.2,2.6,8),iqGreen,tx,DECK+ty,-8,gStage,{cast:false});
 for(const lx of[-8,8])add(tbox(1.6,8.5,0.4,1),iqCurtain,lx,DECK+4.5,-4,gStage,{cast:false});
 // proscenium arch + valance
 for(const px of[-10,10])add(tbox(1.6,9.5,1.6,2),iqGold,px,DECK+4.7,-1,gStage);
 add(tbox(22,1.8,1.2,1),iqGold,0,DECK+9.6,-1,gStage,{cast:false});
 add(tbox(20,1.4,0.3,1),iqRed,0,DECK+8.6,-1.4,gStage,{cast:false});
 // the asbestos curtain: jammed halfway down, gap beneath (driven by jamK tilt)
 const cur=new THREE.Group();cur.position.set(0,DECK+8.6,-1.2);gStage.add(cur);
 const curPanel=add(tbox(19,5.2,0.25,1),iqAsbestos,0,-2.6,0,cur,{cast:false});
 add(tbox(19,0.4,0.3,1),iqIron,0,-5.2,0,cur,{cast:false});
 for(let i=-4;i<=4;i++)add(tbox(0.3,5.2,0.06,1),iqAsbestosD,i*2.1,-2.6,0.16,cur,{cast:false});
 iqDyn.curtain=cur;
 // footlights + orchestra pit + music stands
 for(let i=-9;i<=9;i++){const fl=add(tbox(0.3,0.25,0.3,1),iqLampWarm,i*1.3,DECK+1.15,1.8,gStage,{cast:false});fl.userData.ndSkip=true;}
 add(tbox(18,0.1,2.4,1),iqWoodD,0,DECK+0.05,4.4,gStage,{cast:false});
 for(const sx of[-6,-3,0,3,6]){strut([sx,DECK,4.4],[sx,DECK+1.1,4.4],0.03,iqIron,gStage);
  add(tbox(0.6,0.45,0.05,1),iqWood,sx,DECK+1.2,4.4,gStage,{cast:false});}
 // side wall sconces
 for(const sx of[-13.6,13.6])for(const sz of[-6,0,4])iqSconce(gStage,sx+(sx<0?0.25:-0.25),DECK+5,sz);}
// S5 — stage doors swing open, fireball bursts over the front rows
const gFire=grp(0,60);
{ground(gFire,30,24,iqWood,0,0,DECK);
 add(tbox(0.6,11,24,2),iqWall,-14,DECK+5.5,0,gFire,{cast:false});
 add(tbox(0.6,11,24,2),iqWallD,14,DECK+5.5,0,gFire,{cast:false});
 add(tbox(30,0.5,24,2),iqPlasterD,0,DECK+10.8,0,gFire,{cast:false});
 // back wall of the stage with the stage doors (centre), proscenium columns
 add(tbox(30,11,0.6,2),iqBrick,0,DECK+5.5,-10,gFire,{cast:false});
 for(const px of[-10,10])add(tbox(1.6,9.5,1.6,2),iqGold,px,DECK+4.7,-7,gFire);
 add(tbox(22,1.8,1.2,1),iqGold,0,DECK+9.6,-7,gFire,{cast:false});
 // doorway glow behind the doors (bright orange, unlit)
 const glow=add(new THREE.PlaneGeometry(4.4,5.2),new THREE.MeshBasicMaterial({color:'#ff8a20',fog:false,transparent:true,opacity:1}),0,DECK+2.6,-9.7,gFire,{cast:false});glow.userData.ndSkip=true;iqDyn.doorGlow=glow;
 // two door panels, hinged at the sides, driven by doorK in worldState
 const mkDoor=(sx)=>{const g=new THREE.Group();g.position.set(sx*2.0,DECK,-9.6);gFire.add(g);
  add(tbox(2.0,5.0,0.16,1),iqWoodD,sx*1.0,2.5,0,g,{cast:false});return g;};
 iqDyn.doors=[mkDoor(-1),mkDoor(1)];
 // stage floor + front rows of seats with dark silhouetted heads
 add(tbox(24,1.0,4,2),iqStage,0,DECK+0.5,-8,gFire);
 const seatRowF=(z)=>{for(let i=-4;i<=4;i++){const x=i*2.4;
  add(tbox(1.1,0.45,1.0,1),iqRedD,x,DECK+0.22,z,gFire,{cast:false});
  add(tbox(1.1,0.95,0.18,1),iqRed,x,DECK+0.48,z+0.5,gFire,{cast:false});}};
 seatRowF(2); seatRowF(5); seatRowF(8);
 // the fireball: big crossed flame planes + radial glow, driven by fireK
 const fb=new THREE.Group();fb.position.set(0,DECK+3.2,-7.5);gFire.add(fb);
 const fbGlow=add(new THREE.PlaneGeometry(11,7),iqFireGlow,0,0,0.4,fb,{cast:false});fbGlow.userData.ndSkip=true;
 for(let j=0;j<3;j++){const m=new THREE.Mesh(new THREE.PlaneGeometry(7,4.5),flameMat());
  m.rotation.y=j*Math.PI/3;m.userData.ndSkip=true;m.userData.fbFlame=true;fb.add(m);}
 iqDyn.fireball=fb;
 iqDyn.smoke.fire=makeSmoke(gFire,[[0,DECK+7,-8,5],[-4,DECK+6,-8,4],[4,DECK+6.5,-8,4]]);}
// S6 — exit corridor: locked door, drapery-hidden door, iron accordion gate
const gCorr=grp(60,60);
{ground(gCorr,28,9,iqWood,0,0,DECK);
 add(tbox(28,3.6,0.6,2),iqWall,0,DECK+1.8,-4.2,gCorr,{cast:false});
 add(tbox(28,3.6,0.6,2),iqWallD,0,DECK+1.8,4.2,gCorr,{cast:false});
 add(tbox(28,0.4,9,2),iqPlasterD,0,DECK+3.7,0,gCorr,{cast:false});
 add(tbox(28,0.5,0.8,1),iqWoodD,0,DECK+0.25,-3.8,gCorr,{cast:false});
 add(tbox(28,0.5,0.8,1),iqWoodD,0,DECK+0.25,3.8,gCorr,{cast:false});
 // (a) locked door at x=-8: chain + padlock across it
 add(tbox(2.2,3.2,0.2,1),iqWoodD,-8,DECK+1.6,-3.9,gCorr,{cast:false});
 add(tbox(0.1,3.2,0.06,1),iqIron,-8,DECK+1.6,-3.75,gCorr,{cast:false});
 strut([-9,DECK+1.4,-3.7],[-7,DECK+2.2,-3.7],0.05,iqIron,gCorr);
 strut([-9,DECK+2.2,-3.7],[-7,DECK+1.4,-3.7],0.05,iqIron,gCorr);
 add(tbox(0.35,0.45,0.12,1),iqBrass,-8,DECK+1.8,-3.7,gCorr,{cast:false});
 // (b) door half-hidden behind heavy draperies at x=0
 add(tbox(2.2,3.2,0.2,1),iqWoodD,0,DECK+1.6,-3.9,gCorr,{cast:false});
 add(tbox(1.7,3.4,0.15,1),iqCurtain,-0.7,DECK+1.7,-3.7,gCorr,{cast:false});
 add(tbox(1.2,3.4,0.15,1),iqRedD,0.9,DECK+1.7,-3.7,gCorr,{cast:false});
 add(tbox(2.6,0.3,0.3,1),iqGold,0,DECK+3.5,-3.7,gCorr,{cast:false});
 // (c) iron accordion gate blocking a doorway at x=+8
 add(tbox(2.4,3.2,0.2,1),iqDark,8,DECK+1.6,-3.9,gCorr,{cast:false});
 for(let i=0;i<6;i++)add(tbox(0.09,3.1,0.09,1),iqIron,6.9+i*0.44,DECK+1.6,-3.7,gCorr,{cast:false});
 strut([6.9,DECK+0.6,-3.65],[9.1,DECK+2.6,-3.65],0.04,iqIronL,gCorr);
 strut([6.9,DECK+2.6,-3.65],[9.1,DECK+0.6,-3.65],0.04,iqIronL,gCorr);
 add(tbox(2.6,0.25,0.2,1),iqIron,8,DECK+3.2,-3.7,gCorr,{cast:false});
 // corridor props: sconces, bench, toppled chair, dropped papers + hat
 for(const sx of[-11,-4,4,11])iqSconce(gCorr,sx,DECK+2.2,-3.85);
 iqChair(gCorr,-4,2.6,0.5);
 const top=new THREE.Group();top.position.set(5,DECK+0.15,2.4);top.rotation.z=Math.PI/2;top.rotation.y=0.8;gCorr.add(top);
 add(tbox(0.9,0.08,0.9,1),iqWoodD,0,0.5,0,top,{cast:false});
 add(tbox(0.9,1.0,0.08,1),iqWoodD,0,1.0,-0.42,top,{cast:false});
 for(let i=0;i<5;i++){const pp=add(new THREE.PlaneGeometry(0.4,0.55),iqCream,[-6,-3,1,3.5,6][i],DECK+0.03,[-1,0.5,1.5,-0.5,0][i],gCorr,{cast:false});pp.rotation.x=-Math.PI/2;pp.rotation.z=i;}
 add(new THREE.CylinderGeometry(0.28,0.3,0.18,12),iqDark,-2,DECK+0.09,1.8,gCorr,{cast:false});}
// S7 — lobby: new exit door with push bar swinging outward to daylight
const gLobby=grp(120,60);
{ground(gLobby,26,18,iqMarble,0,0,DECK);
 add(tbox(0.6,8,18,2),iqWall,-12,DECK+4,0,gLobby,{cast:false});
 add(tbox(0.6,8,18,2),iqWallD,12,DECK+4,0,gLobby,{cast:false});
 add(tbox(10.7,8,0.6,2),iqWall,-7.35,DECK+4,-8,gLobby,{cast:false});
 add(tbox(10.7,8,0.6,2),iqWallD,7.35,DECK+4,-8,gLobby,{cast:false});
 add(tbox(2.6,3.6,0.6,2),iqWall,0,DECK+6.2,-8,gLobby,{cast:false}); // lintel over the exit doorway
 add(tbox(26,0.5,18,2),iqPlasterD,0,DECK+7.8,0,gLobby,{cast:false});
 // columns + rug + ceiling beams
 for(const[cx,cz]of[[-6,-3],[6,-3],[-6,3],[6,3]]){
  add(new THREE.CylinderGeometry(0.55,0.65,6,12),iqStone,cx,DECK+3,cz,gLobby);
  add(tbox(1.5,0.4,1.5,1),iqStone,cx,DECK+6.2,cz,gLobby,{cast:false});}
 add(tbox(8,0.08,5,1),iqRed,0,DECK+0.06,1,gLobby,{cast:false});
 for(const bz of[-5,0,5])add(tbox(24,0.4,0.5,1),iqWoodD,0,DECK+7.5,bz,gLobby,{cast:false});
 iqChandelier(gLobby,0,DECK+6.8,1,1.0);
 // the new exit door (centre of the back wall), hinged at the left, swings outward
 const doorGlow=add(new THREE.PlaneGeometry(3.4,4.4),iqDayGlow,0,DECK+2.2,-8.3,gLobby,{cast:false});doorGlow.userData.ndSkip=true;
 const dg=new THREE.Group();dg.position.set(-1.3,DECK,-7.7);gLobby.add(dg);
 add(tbox(2.6,4.4,0.18,1),iqWoodD,1.3,2.2,0,dg);
 const bar=add(new THREE.CylinderGeometry(0.06,0.06,2.2,8),iqBrass,1.3,2.1,0.18,dg);bar.rotation.z=Math.PI/2;
 add(tbox(0.5,0.5,0.1,1),iqGold,1.3,3.6,0.12,dg,{cast:false});
 iqDyn.lobbyDoor=dg;
 // daylight spill on the floor in front of the door
 const spill=add(new THREE.PlaneGeometry(4.5,3),iqDayGlow,0,DECK+0.05,-5.2,gLobby,{cast:false});spill.rotation.x=-Math.PI/2;spill.userData.ndSkip=true;iqDyn.doorSpill=spill;
 // lobby props: coat rack, potted plant, bench, sconces
 strut([-10,DECK,-6],[ -10,DECK+2.2,-6],0.05,iqWoodD,gLobby);
 for(const hy of[1.2,1.7,2.0])add(tbox(0.5,0.06,0.06,1),iqWoodD,-10,DECK+hy,-6,gLobby,{cast:false});
 add(new THREE.CylinderGeometry(0.5,0.4,0.7,10),iqRedD,10,DECK+0.35,-6,gLobby);
 add(new THREE.ConeGeometry(0.9,1.6,8),iqGreen,10,DECK+1.5,-6,gLobby,{cast:false});
 add(tbox(3,0.5,1,1),iqWoodD,-9,DECK+0.25,6,gLobby,{cast:false});
 for(const sx of[-11.6,11.6])for(const sz of[-5,0,5])iqSconce(gLobby,sx+(sx<0?0.25:-0.25),DECK+4.5,sz);}
// S8 — charred empty facade at dusk, single empty witness chair out front
const gAfter=grp(180,60);
{iqFacade(gAfter,true);
 for(const[rx,rz,rs]of[[-8,3,1.2],[9,5,1.5],[-4,-2,0.8]])rock(gAfter,rx,DECK+0.2,rz,rs,iqChar2);}
const iqGroups={facade:gFacade,interior:gInterior,backstage:gBack,stage:gStage,fireball:gFire,corridor:gCorr,lobby:gLobby,aftermath:gAfter};

const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;
