// ---- Nicholas Alkemade world ----
// RAF Lancaster rear gunner, March 1944. 10 shots, 80-word VO. Stations 60-grid:
// fall(0,0) lancaster(60,0) turret(120,0) jump(180,0) wake(0,60) firs(60,60)
// crew(120,60) knee(180,60) interrogate(0,120) certificate(60,120).
// Diegetic text: "18,000 ft" (S1) "1944" (S2) only.
const naSnow=texM(P.snowGround(71),22,22,'#eef2f8'),naSnowD=texM(P.snowGround(72),22,22,'#d8e2ee'),
naPlank=texM(P.planks(1),2,2,'#9a7a52'),naPlankD=texM(P.planks(1),2,2,'#6e5236'),
naWall=texM(P.plaster(8,34),3,2,'#d8c8a8'),naWall2=texM(P.plaster(18,30),3,2,'#c4b294'),
naMetal=toon({color:'#6a7a6e'}),naMetalD=toon({color:'#4c5a50'}),naCamo=toon({color:'#4a5240'}),
naCamo2=toon({color:'#5a5a44'}),naDark=toon({color:'#23262c'}),naIron=toon({color:'#4a4a4e'}),
naGlass=new THREE.MeshBasicMaterial({color:'#a8c8dc',transparent:true,opacity:.45,fog:true,depthWrite:false,side:THREE.DoubleSide}),
naWinWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
naCream=toon({color:'#f0e6cc'}),naWhite=toon({color:'#f6f2e6'}),naRed=toon({color:'#b8282b'}),
naOlive=toon({color:'#6a6e4e'}),naChar=toon({color:'#1e1a16'}),naTrunk=toon({color:'#4a3828'}),
naFir=toon({color:'#2e4e34'}),naFir2=toon({color:'#3a5f3e'}),naFirD=toon({color:'#243e2a'}),
naHillS=toon({color:'#c8d4e2'}),naHillF=toon({color:'#5a6e62'}),
naCloud=new THREE.MeshBasicMaterial({color:'#8fa2c0',transparent:true,opacity:.92,fog:true}),
naCloudD=new THREE.MeshBasicMaterial({color:'#5c6e8e',transparent:true,opacity:.95,fog:true}),
naStar=new THREE.MeshBasicMaterial({color:'#f4f6ff',fog:false}),
naMoon=new THREE.MeshBasicMaterial({color:'#f2ecd8',fog:false}),
naTracer=new THREE.MeshBasicMaterial({color:'#ffb040',transparent:true,opacity:.9,fog:false,depthWrite:false}),
naBeam=new THREE.MeshBasicMaterial({color:'#cfe0f4',transparent:true,opacity:.055,fog:false,depthWrite:false,side:THREE.DoubleSide}),
naWind=new THREE.MeshBasicMaterial({color:'#dce8f8',transparent:true,opacity:.34,fog:false,depthWrite:false}),
naSnowFlake=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.95,fog:true,depthWrite:false}),
naDyn={flames:{},smoke:{},props:[],clouds:[],snow:{},wind:{},tracers:[],planes:{},signs:{},beams:[],lampGlow:null};
const naStars=(p,seed=1,n=70)=>{
 for(let i=0;i<n;i++){const x=Math.sin(i*12.9898+seed*7)*13,y=DECK+4.5+((i*37+seed*11)%70)/7,z=-16-((i*13)%10);
  const s=add(new THREE.SphereGeometry(0.045+(i%3)*0.025,6,5),naStar,x,y,z,p,{cast:false});
  s.userData.ndSkip=true;s.receiveShadow=false;}};
const naMoonDisc=(p,x,y,z,r=1.15)=>{
 const glow=add(new THREE.CircleGeometry(r*1.7,24),new THREE.MeshBasicMaterial({color:'#d8e0f0',transparent:true,opacity:.28,fog:false,depthWrite:false}),x,y,z-0.2,p,{cast:false});
 glow.userData.ndSkip=true;
 const m=add(new THREE.CircleGeometry(r,28),naMoon,x,y,z,p,{cast:false});m.userData.ndSkip=true;
 for(const[cx,cy,cr]of[[-.35,.25,.22],[.3,-.15,.16],[.05,.45,.12]]){
  const c=add(new THREE.CircleGeometry(cr*r,14),new THREE.MeshBasicMaterial({color:'#d8d0ba',fog:false}),x+cx*r,y+cy*r,z+0.02,p,{cast:false});c.userData.ndSkip=true;}
 return m;};
const naCloudSea=(p,seed=1,y=DECK-0.9)=>{
 ground(p,90,60,naCloudD,0,-16,y-0.25);
 for(let i=0;i<22;i++){const x=-13+(i%8)*3.7+Math.sin(i*7+seed)*1.1,z=-4-Math.floor(i/8)*4.5-Math.abs(Math.cos(i*5+seed))*2;
  const c=add(new THREE.SphereGeometry(1.7+(i%3)*0.55,12,9),i%2?naCloud:naCloudD,x,y+((i*29)%10)/22,z,p,{cast:false});
  c.scale.y=0.3;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*1.31;naDyn.clouds.push(c);}
}
const naCloudHorizon=(p,y)=>{
 for(let i=0;i<10;i++){const x=-14+i*3.0+Math.sin(i*5.1)*0.9;
  const c=add(new THREE.SphereGeometry(2.4+(i%3)*0.7,12,9),i%2?naCloudD:naCloud,x,y+0.28,-13-(i%2)*2.5,p,{cast:false});
  c.scale.y=0.34;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*2.39;naDyn.clouds.push(c);}};
const naCloudFg=(p,y)=>{
 for(let i=0;i<9;i++){const x=-9+i*2.3+Math.sin(i*6.3)*0.8,z=2.2-(i%3)*1.1;
  const c=add(new THREE.SphereGeometry(1.9+(i%3)*0.6,12,9),i%2?naCloud:naCloudD,x,y-0.55,z,p,{cast:false});
  c.scale.y=0.3;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*1.73;naDyn.clouds.push(c);}};
const naWindStreaks=(p,id,n=14)=>{
 const list=[];
 for(let i=0;i<n;i++){const x=-4.6+(i%7)*1.5+Math.sin(i*9)*0.4,z=-1.5+(i%3)*1.3;
  const w=add(tbox(0.03,0.8+(i%3)*0.3,0.03,1),naWind,x,DECK+4.6,z,p,{cast:false});
  w.userData={x0:x,z0:z,ph:(i*0.173)%1,sp:0.55+(i%4)*0.13};w.userData.ndSkip=true;list.push(w);}
 naDyn.wind[id]=list;};
// Lancaster, side view, nose left (-x), tail right (+x). Length ~11*s.
const naLancaster=(p,x,y,z,s=0.68,fighter=false)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const bodyMat=fighter?toon({color:'#4c5058'}):naCamo;
 const fus=add(new THREE.CylinderGeometry(fighter?0.72:1.02,fighter?0.5:0.78,fighter?7.2:10.6,16),bodyMat,0,0,0,g);
 fus.rotation.z=Math.PI/2;
 const nose=add(new THREE.SphereGeometry(fighter?0.72:1.0,16,12),bodyMat,fighter?-3.6:-5.3,0,0,g);nose.scale.x=1.25;
 if(!fighter){const gl=add(new THREE.SphereGeometry(0.82,14,10),naGlass,-5.55,-0.18,0.35,g,{cast:false});gl.scale.set(1.1,0.85,0.8);gl.userData.ndSkip=true;}
 const cock=add(tbox(fighter?1.7:2.0,0.62,0.95,1),naGlass,fighter?-1.1:-3.5,fighter?0.72:0.95,0,g,{cast:false});cock.userData.ndSkip=true;
 add(tbox(fighter?1.9:2.2,0.16,1.05,1),naMetalD,fighter?-1.1:-3.5,(fighter?0.72:0.95)+0.38,0,g,{cast:false});
 // wing sweeping toward +z (camera) and back, slight dihedral
 const wing=add(tbox(fighter?1.7:2.2,0.18,fighter?6.4:8.2,1),fighter?bodyMat:naCamo2,fighter?-0.4:-0.9,-0.25,0,g);
 wing.rotation.x=0.1;
 // engines + spinning props on the near wing
 const engZ=fighter?[0]:[1.55,2.95];
 for(const ez of engZ){
  const nac=add(new THREE.CylinderGeometry(0.46,0.4,2.3,12),naMetalD,(fighter?-0.4:-0.9)-0.7,-0.32,ez,g);
  nac.rotation.z=Math.PI/2;
  const prop=new THREE.Group();prop.position.set((fighter?-0.4:-0.9)-1.95,-0.32,ez);g.add(prop);
  for(let i=0;i<3;i++){const bl=add(tbox(0.07,2.05,0.24,1),naDark,0,0,0,prop,{cast:false});bl.rotation.x=i*Math.PI/3;}
  const disc=add(new THREE.CircleGeometry(1.08,24),new THREE.MeshBasicMaterial({color:'#c8d4e4',transparent:true,opacity:.16,fog:true,depthWrite:false,side:THREE.DoubleSide}),0,0,0,prop,{cast:false});
  disc.rotation.y=Math.PI/2;disc.userData.ndSkip=true;
  add(new THREE.SphereGeometry(0.2,10,8),naIron,0,0,0,prop,{cast:false});
  naDyn.props.push(prop);}
 if(!fighter)for(const ez of[-1.55,-2.95]){
  const nac=add(new THREE.CylinderGeometry(0.46,0.4,2.3,12),naMetalD,-1.6,-0.32,ez,g);nac.rotation.z=Math.PI/2;}
 // tail fin + tailplane + rear turret with twin guns
 const fin=add(tbox(1.7,2.3,0.18,1),bodyMat,fighter?3.3:4.9,1.25,0,g);fin.rotation.z=-0.32;
 add(tbox(1.5,0.16,fighter?3.2:4.4,1),bodyMat,fighter?3.4:5.0,0.35,0,g,{cast:false});
 if(!fighter){
  const tur=add(new THREE.SphereGeometry(0.78,16,12),naGlass,5.75,0.12,0.15,g,{cast:false});tur.userData.ndSkip=true;
  const ring=add(new THREE.TorusGeometry(0.78,0.07,8,22),naMetalD,5.55,0.12,0.15,g,{cast:false});ring.rotation.y=Math.PI/2;
  for(const gy of[-0.18,0.42])strut([5.9,gy,0.3],[7.5,gy+0.12,0.42],0.055,naDark,g);
  // roundel + windows + bomb-bay doors on the near side
  for(const[rr,cc]of[[0.55,'#2a4a8a'],[0.37,'#e8e4d8'],[0.19,'#b8282b']]){
   const c=add(new THREE.CircleGeometry(rr,22),new THREE.MeshBasicMaterial({color:cc,fog:true}),2.05,0.05,0.9,g,{cast:false});c.userData.ndSkip=true;}
  for(let i=0;i<6;i++){const w=add(new THREE.CircleGeometry(0.14,12),naWinWarm,-2.9+i*0.78,0.48,0.95,g,{cast:false});w.userData.ndSkip=true;}
  add(tbox(3.4,0.5,0.08,1),naMetalD,-0.6,-0.78,0.72,g,{cast:false}).rotation.x=0.5;
  // exhaust stubs + aerial mast + wire
  for(const ez of engZ)strut([-1.9,-0.62,ez+0.3],[-0.9,-0.78,ez+0.42],0.09,naIron,g);
  strut([-2.9,1.25,0],[-2.9,2.15,0],0.045,naDark,g);
  strut([-2.9,2.12,0],[4.6,2.2,0],0.02,naDark,g);
 }
 return g;};
const naFirTree=(p,x,z,s=1,broken=false)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.13*s,0.24*s,(broken?3.4:5.6)*s,8),naTrunk,0,(broken?1.7:2.8)*s,0,g);
 const crown=new THREE.Group();crown.position.set(0,(broken?2.2:2.4)*s,0);g.add(crown);
 const tiers=broken?3:4;
 for(let i=0;i<tiers;i++){const r=(1.55-i*0.34)*s,yy=i*1.05*s;
  add(new THREE.ConeGeometry(r,1.7*s,10),i%2?naFir2:naFir,0,yy+0.8*s,0,crown,{cast:false});
  const cap=add(new THREE.ConeGeometry(r*0.72,0.55*s,10),naWhite,0,yy+1.28*s,0,crown,{cast:false});cap.scale.y=0.55;}
 if(broken){
  // snapped top leaning, broken branches hanging at angles
  const top=add(new THREE.CylinderGeometry(0.07*s,0.13*s,2.0*s,7),naTrunk,0.75*s,4.15*s,0,g);
  top.rotation.z=0.85;
  const tc=add(new THREE.ConeGeometry(0.85*s,1.9*s,9),naFirD,1.65*s,4.5*s,0,g,{cast:false});tc.rotation.z=0.85;
  for(const[bx,by,rz]of[[-1.15,3.3,1.15],[1.2,2.7,-1.3],[-1.3,2.15,0.95],[1.05,3.85,-0.8]]){
   const br=add(new THREE.CylinderGeometry(0.05*s,0.09*s,1.7*s,6),naTrunk,bx*s,by*s,0.25,g,{cast:false});
   br.rotation.z=rz;
   const nd=add(new THREE.ConeGeometry(0.5*s,1.15*s,8),naFir2,(bx+Math.sign(bx)*0.75)*s,(by-0.55)*s,0.25,g,{cast:false});
   nd.rotation.z=rz*0.8;}
 }
 bareTrees.push(crown);return g;};
const naSnowScene=(p,seed=1)=>{
 ground(p,95,70,naSnowD,0,-15,DECK-0.05);
 ground(p,34,24,naSnow,0,-3,DECK);
 hill(p,-19,-34,24,11,naHillS);hill(p,19,-38,28,13,naHillS);hill(p,0,-48,36,15,naHillF);
 for(const[x,z,s]of[[-11,-13,1.5],[-6.5,-14.5,1.7],[0,-15.5,1.6],[6.5,-14.5,1.75],[11,-13,1.5],[-14.5,-7,1.3],[14.5,-7,1.35]])
  naFirTree(p,x,z,s);
 for(const[x,z,s]of[[-8.2,-6,1.12],[8.4,-6.5,1.18],[-11.5,-2.5,0.98],[12,-2,1.02]])
  naFirTree(p,x,z,s);
 // snow drifts + rocks + fallen branches
 for(let i=0;i<12;i++){const x=Math.sin(i*11.3+seed*3)*10.5,z=1.6-Math.abs(Math.cos(i*6.1+seed))*8;
  if(Math.abs(x)<3.2&&z>-3.5)continue;
  const d=add(new THREE.SphereGeometry(0.9+(i%3)*0.4,11,8),naWhite,x,DECK+0.08,z,p,{cast:false});d.scale.y=0.34;}
 for(let i=0;i<6;i++)rock(p,Math.sin(i*8.4+seed)*9,DECK+0.16,-2-i*1.3,0.3+(i%3)*0.13,naSnowD);
 for(let i=0;i<7;i++){const bx=Math.sin(i*9.7+seed)*8.5,bz=-1-Math.abs(Math.cos(i*4.9+seed))*5.5;
  if(Math.abs(bx)<2.8&&bz>-3)continue;
  strut([bx,DECK+0.14,bz],[bx+1.1,DECK+0.3,bz+0.4],0.055,naTrunk,p);
  const nd=add(new THREE.ConeGeometry(0.34,0.95,7),naFir2,bx+1.25,DECK+0.3,bz+0.45,p,{cast:false});nd.rotation.z=1.25;}
 return p;};
const naSnowfall=(p,id,n=42)=>{
 const list=[];
 for(let i=0;i<n;i++){const x=-7+((i*37)%140)/10,z=-5+((i*23)%80)/10;
  const fl=add(new THREE.SphereGeometry(0.028+(i%3)*0.012,6,5),naSnowFlake,x,DECK+3,z,p,{cast:false});
  fl.userData={x0:x,z0:z,ph:(i*0.618)%1,sp:0.1+(i%4)*0.028};fl.userData.ndSkip=true;fl.receiveShadow=false;list.push(fl);}
 naDyn.snow[id]=list;};
const naParachutePack=(p,x,y,z,s=1,charred=false)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const pack=add(new THREE.SphereGeometry(0.52,13,10),charred?naChar:naOlive,0,0.3,0,g);
 pack.scale.set(1.15,0.72,0.85);
 add(tbox(1.05,0.14,0.72,1),charred?naChar:toon({color:'#7a7e5c'}),0,0.62,0,g,{cast:false});
 for(const sx of[-0.3,0.3])add(tbox(0.13,0.78,0.9,1),charred?toon({color:'#2e2822'}):naTrunk,sx,0.34,0,g,{cast:false});
 add(tbox(0.3,0.2,0.08,1),naIron,0,0.42,0.46,g,{cast:false}); // buckle / ripcord housing
 if(!charred)strut([-0.5,0.55,0.3],[-0.78,0.82,0.4],0.03,naCream,g);
 if(!charred)strut([0.5,0.55,-0.2],[0.76,0.8,-0.3],0.03,naCream,g);
 if(charred)for(let i=0;i<5;i++){const e=add(new THREE.SphereGeometry(0.09,7,6),toon({color:'#3a332c'}),Math.sin(i*7)*0.42,0.62+(i%2)*0.1,Math.cos(i*5)*0.3,g,{cast:false});e.scale.y=0.5;}
 return g;};

// S1 — fall hook: tumbling airman, starry sky, moon, cloud sea, burning bomber far above
const gFall=grp(0,0);
{naStars(gFall,11,80);naMoonDisc(gFall,4.6,DECK+8.6,-20,1.25);
 naCloudSea(gFall,11,DECK-0.15);naCloudFg(gFall,DECK-0.15);naCloudHorizon(gFall,DECK-0.15);
 const far=naLancaster(gFall,-2.4,DECK+8.15,-13,0.4);far.rotation.z=0.14;
 naDyn.planes.far=far;
 naDyn.flames.fall=makeFlames(gFall,[[-3.3,DECK+8.0,-12.6,0.85],[-1.8,DECK+7.9,-12.8,0.65]]);
 naDyn.smoke.fall=makeSmoke(gFall,[[-2.2,DECK+9.3,-13,1.9],[-1.2,DECK+10.4,-13.5,2.4]]);
 naWindStreaks(gFall,'fall',16);
 naDyn.signs.fall=billboard(skyTitle('18,000 ft'),5.6,1.4,-3.1,DECK+6.15,-15);}
// S2 — night fighter sets the Lancaster ablaze: tracers, searchlights, town lights below
const gLanc=grp(60,0);
{naStars(gLanc,22,75);naMoonDisc(gLanc,-5.2,DECK+9.0,-21,1.1);
 naCloudSea(gLanc,22,DECK-0.85);naCloudFg(gLanc,DECK-0.85);naCloudHorizon(gLanc,DECK-0.85);
 // town lights far below through the cloud gaps
 for(let i=0;i<26;i++){const x=-11+((i*41)%220)/10,z=-9-((i*17)%60)/10;
  const tl=add(new THREE.SphereGeometry(0.07,6,5),naWinWarm,x,DECK-0.95,z,gLanc,{cast:false});tl.userData.ndSkip=true;}
 const lanc=naLancaster(gLanc,-0.18,DECK+3.15,-2.2,0.54);lanc.rotation.z=-0.05;
 naDyn.planes.lanc=lanc;
 const fight=naLancaster(gLanc,2.95,DECK+5.6,-5.0,0.42,true);fight.rotation.z=0.1;fight.rotation.y=0.35;
 naDyn.planes.fight=fight;
 // tracer streams from fighter toward the Lancaster wing
 for(let i=0;i<7;i++){
  const t=strut([2.05-i*0.1,DECK+5.3-i*0.27,-4.2+i*0.14],[-0.6-i*0.3,DECK+3.6-i*0.2,-2.4+i*0.1],0.035,naTracer.clone(),gLanc);
  t.userData.ndSkip=true;t.userData.ph=i*0.9;naDyn.tracers.push(t);}
 naDyn.flames.lancaster=makeFlames(gLanc,[[-1.95,DECK+2.8,-0.7,0.95],[-0.8,DECK+2.7,-0.35,0.8],[0.75,DECK+3.05,-1.9,0.7],[2.2,DECK+3.35,-2.1,0.55]]);
 naDyn.smoke.lancaster=makeSmoke(gLanc,[[0.2,DECK+4.9,-2.4,2.1],[1.7,DECK+6.1,-2.8,2.6],[3.2,DECK+7.2,-3.2,3.0]]);
 // searchlight beams sweeping up from below
 for(const[bx,tilt]of[[-4.5,0.42],[3.8,-0.36]]){
  const beam=add(new THREE.ConeGeometry(1.0,15,18,1,true),naBeam,bx,DECK+4.6,-11,gLanc,{cast:false});
  beam.rotation.z=tilt;beam.userData={baseTilt:tilt,ph:bx};beam.userData.ndSkip=true;beam.receiveShadow=false;
  naDyn.beams.push(beam);}
 naWindStreaks(gLanc,'lancaster',10);
 naDyn.signs.lancaster=billboard(skyTitle('1944'),4.2,1.05,63.5,DECK+8.7,-15);}
// S3 — fuselage interior: turret, burning parachute behind it, ribs, ammo, bottles
const gTurret=grp(120,0);
{ // complete interior: floor, back wall, side walls, ceiling, fuselage ribs
 ground(gTurret,11.5,10,texM(P.stone(4),9,7,'#626e62'),0,-0.5,DECK);
 for(let i=0;i<7;i++)add(tbox(11.5,0.05,0.14,1),naIron,0,DECK+0.03,-4+i*1.25,gTurret,{cast:false});
 add(tbox(11.5,6.4,0.35,2),naMetal,0,DECK+3.2,-4.1,gTurret); // back wall
 add(tbox(0.35,6.4,9.5,2),naMetalD,-5.2,DECK+3.2,-0.2,gTurret);
 add(tbox(0.35,6.4,9.5,2),naMetalD,5.2,DECK+3.2,-0.2,gTurret);
 add(tbox(11.5,0.35,9.5,2),naMetalD,0,DECK+6.35,-0.2,gTurret); // ceiling
 for(let i=0;i<5;i++){ // fuselage ring ribs
  const rib=add(new THREE.TorusGeometry(4.95,0.1,8,30,Math.PI),naIron,0,DECK+0.55,-3.4+i*1.8,gTurret,{cast:false});}
 for(const sx of[-4.6,-2.3,0,2.3,4.6])strut([sx,DECK+5.9,-4],[sx,DECK+5.9,3.6],0.055,naIron,gTurret); // stringers
 // portholes with firelit / night glass
 for(const[px,py,warm]of[[-3.7,4.6,1],[-1.6,5.0,0],[0.6,5.0,1],[4.1,4.7,0]]){
  const ring=add(new THREE.TorusGeometry(0.42,0.07,8,20),naIron,px,DECK+py,-3.9,gTurret,{cast:false});
  const gl=add(new THREE.CircleGeometry(0.4,20),warm?naWinWarm:new THREE.MeshBasicMaterial({color:'#2c3e5e',fog:true}),px,DECK+py,-3.91,gTurret,{cast:false});
  gl.userData.ndSkip=true;}
 // rear turret (right): dome, frame, seat, twin guns, ammo feed
 const tur=new THREE.Group();tur.position.set(2.5,DECK,-1.7);gTurret.add(tur);
 add(new THREE.CylinderGeometry(1.05,1.2,1.5,16),naMetalD,0,0.75,0,tur);
 const dome=add(new THREE.SphereGeometry(1.12,18,13),naGlass,0,1.95,0,tur,{cast:false});dome.userData.ndSkip=true;
 for(let i=0;i<4;i++){const fr=add(new THREE.TorusGeometry(1.12,0.05,6,24,Math.PI),naIron,0,1.95,0,tur,{cast:false});fr.rotation.y=i*Math.PI/4;}
 const hring=add(new THREE.TorusGeometry(1.12,0.06,8,26),naIron,0,1.95,0,tur,{cast:false});hring.rotation.x=Math.PI/2;
 add(tbox(0.85,0.16,0.8,1),naOlive,0,1.35,-0.15,tur,{cast:false}); // seat
 add(tbox(0.85,1.0,0.14,1),naOlive,0,1.9,-0.55,tur,{cast:false});
 for(const gx of[-0.32,0.32]){strut([gx,2.25,0.4],[gx,2.5,2.6],0.06,naDark,tur);
  add(tbox(0.34,0.42,0.9,1),naMetalD,gx,2.1,0.15,tur,{cast:false});}
 // the parachute, stowed behind the turret, alight on its shelf
 add(tbox(2.3,0.16,1.5,1),naPlankD,0.72,DECK+1.02,-2.75,gTurret);
 for(const[lx,lz]of[[-0.25,-3.35],[1.7,-3.35],[-0.25,-2.15],[1.7,-2.15]])
  add(tbox(0.13,1.02,0.13,1),naIron,lx,DECK+0.51,lz,gTurret,{cast:false});
 naParachutePack(gTurret,0.72,DECK+1.1,-2.75,1.18,false);
 naDyn.flames.turret=makeFlames(gTurret,[[0.72,DECK+1.72,-2.7,0.95],[0.2,DECK+1.58,-2.45,0.65],[1.3,DECK+1.62,-2.95,0.7],[-3.9,DECK+0.25,-3.3,0.75]]);
 naDyn.smoke.turret=makeSmoke(gTurret,[[0.8,DECK+3.8,-2.8,1.9],[-0.2,DECK+5.0,-3.0,2.4],[-3.8,DECK+2.3,-3.4,1.7]]);
 // wall equipment: chart, first-aid box, fire axe, harness, pipes
 const chart=add(new THREE.PlaneGeometry(1.5,1.1),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c2cdb2',fog:true}),-1.85,DECK+4.35,-3.9,gTurret,{cast:false});
 chart.userData.ndSkip=true;
 add(tbox(1.66,1.26,0.07,1),naIron,-1.85,DECK+4.35,-3.96,gTurret,{cast:false});
 add(tbox(0.85,0.85,0.22,1),naWhite,-3.15,DECK+3.35,-3.85,gTurret,{cast:false});
 add(tbox(0.48,0.15,0.06,1),naRed,-3.15,DECK+3.35,-3.71,gTurret,{cast:false});
 add(tbox(0.15,0.48,0.06,1),naRed,-3.15,DECK+3.35,-3.71,gTurret,{cast:false});
 strut([-1.15,DECK+2.55,-3.85],[-0.95,DECK+3.85,-3.85],0.05,naPlankD,gTurret);
 add(tbox(0.5,0.34,0.1,1),naRed,-0.9,DECK+3.95,-3.85,gTurret,{cast:false}).rotation.z=0.5;
 for(const hx of[-4.7,4.7]){strut([hx,DECK+5.5,-3.85],[hx,DECK+3.4,-3.85],0.07,naIron,gTurret);
  add(new THREE.TorusGeometry(0.22,0.05,7,16),naIron,hx,DECK+3.25,-3.8,gTurret,{cast:false});}
 strut([-5.0,DECK+5.85,-3.85],[5.0,DECK+5.85,-3.85],0.09,naIron,gTurret);
 // spare packs, ammo boxes + belt, oxygen bottles, extinguisher, cables, crates
 naParachutePack(gTurret,-3.3,DECK+0.05,-2.9,1.05,false);
 naParachutePack(gTurret,-2.15,DECK+0.05,-3.25,0.95,false);
 for(let i=0;i<4;i++)add(tbox(0.95,0.5,0.62,1),naOlive,4.35,DECK+0.25+(i>1?0.52:0),-3.1+(i%2)*0.85,gTurret,{cast:false});
 for(let i=0;i<9;i++){const bx=2.35+Math.sin(i*0.7)*0.35,by=DECK+0.35+i*0.19;
  add(tbox(0.3,0.13,0.2,1),i%2?naIron:toon({color:'#b08a4a'}),bx,by,-1.15,gTurret,{cast:false}).rotation.z=Math.cos(i*0.7)*0.5;}
 for(let i=0;i<3;i++){const bot=add(new THREE.CylinderGeometry(0.24,0.24,1.5,12),toon({color:'#3a6a4a'}),-4.55+i*0.58,DECK+0.78,-3.55,gTurret);
  add(new THREE.SphereGeometry(0.16,10,8),naIron,-4.55+i*0.58,DECK+1.6,-3.55,gTurret,{cast:false});}
 const ext=add(new THREE.CylinderGeometry(0.2,0.2,0.85,12),naRed,-3.85,DECK+0.45,0.9,gTurret);
 add(new THREE.CylinderGeometry(0.07,0.1,0.3,8),naIron,-3.85,DECK+1.0,0.9,gTurret,{cast:false});
 strut([-4.9,DECK+5.6,-3.8],[4.9,DECK+5.2,-3.8],0.04,naDark,gTurret);
 strut([-4.9,DECK+5.2,1.5],[-1,DECK+5.75,-3.8],0.035,naDark,gTurret);
 crate(gTurret,-4.3,DECK,-0.9,1.05,0.3);crate(gTurret,4.55,DECK,0.7,0.95,-0.25);
 barrel(gTurret,-4.5,1.9,0.9);
 // fire glow wash on the back wall
 const glow=add(new THREE.PlaneGeometry(5.6,3.8),wallGlowMat,0.7,DECK+2.9,-3.86,gTurret,{cast:false});
 glow.userData.ndSkip=true;naDyn.lampGlow=glow;}
// S4 — jump: tail section, open turret, airman falling away into the night
const gJump=grp(180,0);
{naStars(gJump,44,80);naMoonDisc(gJump,-5.4,DECK+8.8,-21,1.15);
 naCloudSea(gJump,44,DECK-0.95);naCloudFg(gJump,DECK-0.95);naCloudHorizon(gJump,DECK-0.95);
 const tail=naLancaster(gJump,-1.35,DECK+4.35,-2.6,0.64);tail.rotation.z=-0.09;
 naDyn.planes.tail=tail;
 naDyn.flames.jump=makeFlames(gJump,[[-3.6,DECK+4.05,-1.3,1.0],[-1.9,DECK+3.9,-1.0,0.85],[-0.2,DECK+4.3,-2.2,0.72],[1.25,DECK+4.6,-2.4,0.58]]);
 naDyn.smoke.jump=makeSmoke(gJump,[[-2.2,DECK+6.1,-2.6,2.4],[-0.4,DECK+7.4,-3.0,2.9],[1.3,DECK+8.3,-3.4,3.2]]);
 naWindStreaks(gJump,'jump',14);}
// S5 — wake in deep snow among firs at dawn
const gWake=grp(0,60);
{naSnowScene(gWake,55);naSnowfall(gWake,'wake',40);
 naFirTree(gWake,-4.3,-3.6,1.28);naFirTree(gWake,4.6,-4.1,1.34);naFirTree(gWake,-6.2,-1.2,1.0);
 // body hollow: crater ring of thrown-up snow + broken branches around him
 const ring=add(new THREE.TorusGeometry(1.42,0.25,10,24),naWhite,-0.35,DECK+0.13,0.45,gWake,{cast:false});
 ring.rotation.x=Math.PI/2;ring.scale.y=1;ring.scale.z=0.55;
 const hollow=add(new THREE.CylinderGeometry(1.35,1.5,0.22,20),naSnowD,-0.35,DECK+0.1,0.45,gWake,{cast:false});
 for(let i=0;i<8;i++){const a=i*Math.PI/4+0.4;
  strut([-0.35+Math.cos(a)*1.15,DECK+0.22,0.45+Math.sin(a)*0.95],
        [-0.35+Math.cos(a)*2.0,DECK+0.42,0.45+Math.sin(a)*1.6],0.05,naTrunk,gWake);
  const nd=add(new THREE.ConeGeometry(0.17,0.58,7),naFir2,-0.35+Math.cos(a)*2.15,DECK+0.4,0.45+Math.sin(a)*1.72,gWake,{cast:false});
  nd.rotation.z=Math.cos(a)*1.2;}
 // snapped branch stubs on the near firs + a fallen trunk
 const log=add(new THREE.CylinderGeometry(0.3,0.38,4.6,9),naTrunk,3.9,DECK+0.32,1.3,gWake);
 log.rotation.z=Math.PI/2;log.rotation.y=-0.4;
 const logSnow=add(tbox(4.3,0.16,0.5,1),naWhite,3.9,DECK+0.6,1.3,gWake,{cast:false});
 logSnow.rotation.y=-0.4;}
// S6 — fir trees broke his fall: shattered fir, branch pile, looking up
const gFirs=grp(60,60);
{naSnowScene(gFirs,66);naSnowfall(gFirs,'firs',44);
 naFirTree(gFirs,2.65,-3.5,1.18,true); // the shattered fir
 naFirTree(gFirs,-4.6,-3.9,1.3);naFirTree(gFirs,5.1,-4.6,1.25);naFirTree(gFirs,-6.4,-1.0,1.0);
 // pile of broken branches he came through
 for(let i=0;i<9;i++){const bx=0.7+Math.sin(i*8.3)*1.5,bz=0.9-Math.abs(Math.cos(i*5.7))*1.6;
  strut([bx,DECK+0.18+(i%3)*0.13,bz],[bx+1.25,DECK+0.34+(i%3)*0.13,bz+0.45],0.06,naTrunk,gFirs);
  const nd=add(new THREE.ConeGeometry(0.2,0.66,8),i%2?naFirD:naFir,bx+1.45,DECK+0.36+(i%3)*0.13,bz+0.5,gFirs,{cast:false});
  nd.rotation.z=1.3;}
 const ring=add(new THREE.TorusGeometry(1.18,0.23,10,22),naWhite,1.1,DECK+0.12,0.35,gFirs,{cast:false});
 ring.rotation.x=Math.PI/2;ring.scale.z=0.55;}
// S7 — seven crew, four fade: snow clearing, wrecked tail behind
const gCrew=grp(120,60);
{naSnowScene(gCrew,77);naSnowfall(gCrew,'crew',36);
 naFirTree(gCrew,-5.0,-4.2,1.32);naFirTree(gCrew,5.2,-4.4,1.3);
 // burnt tail section half-buried in snow behind the crew
 const wreck=new THREE.Group();wreck.position.set(0.4,DECK+0.25,-9.6);wreck.scale.setScalar(0.88);wreck.rotation.z=0.16;wreck.rotation.y=-0.22;gCrew.add(wreck);
 const wf=add(new THREE.CylinderGeometry(1.05,0.82,7.6,15),naChar,0,1.15,0,wreck);wf.rotation.z=Math.PI/2;
 const fin=add(tbox(1.7,2.5,0.18,1),naChar,3.35,2.6,0,wreck);fin.rotation.z=-0.3;
 add(tbox(1.5,0.16,4.2,1),naChar,3.45,1.5,0,wreck,{cast:false});
 const wtur=add(new THREE.SphereGeometry(0.8,15,11),naMetalD,4.05,1.25,0.15,wreck);
 for(const gy of[0.95,1.55])strut([4.2,gy,0.3],[5.7,gy+0.1,0.42],0.055,naDark,wreck);
 const wsnow=add(new THREE.SphereGeometry(1.1,13,9),naWhite,-1.2,1.95,0,wreck,{cast:false});wsnow.scale.set(2.6,0.42,1.0);
 const wsnow2=add(new THREE.SphereGeometry(0.9,12,8),naWhite,2.6,2.0,0.2,wreck,{cast:false});wsnow2.scale.set(1.8,0.4,0.95);
 naDyn.smoke.crew=makeSmoke(gCrew,[[-0.6,DECK+4.2,-9.8,2.0],[0.9,DECK+5.5,-10.2,2.5]]);
 for(let i=0;i<7;i++){const fp=add(new THREE.CylinderGeometry(0.13,0.13,0.035,10),naSnowD,-2.4+i*0.8,DECK+0.03,1.85,gCrew,{cast:false});fp.scale.z=1.5;}}
// S8 — burns and a sprained knee: log seat, medical crate, crutch, guard, hut
const gKnee=grp(180,60);
{naSnowScene(gKnee,88);naSnowfall(gKnee,'knee',40);
 naFirTree(gKnee,-5.2,-4.4,1.3);naFirTree(gKnee,5.4,-4.0,1.26);
 // guard post hut with warm window, fence, lantern
 const hut=new THREE.Group();hut.position.set(-4.15,DECK,-5.6);hut.rotation.y=0.34;gKnee.add(hut);
 add(tbox(3.9,2.5,3.1,2),naPlank,0,1.25,0,hut);
 gableRoof(4.7,1.4,3.8,naPlankD,0,2.5,0,hut,naPlank);
 const hw=add(tbox(0.85,0.95,0.08,1),naWinWarm,0.85,1.5,1.58,hut,{cast:false});hw.userData.ndSkip=true;
 add(tbox(0.07,0.95,0.05,1),naTrunk,0.85,1.5,1.64,hut,{cast:false});
 add(tbox(0.95,2.05,0.1,1),naPlankD,-0.9,1.03,1.58,hut,{cast:false});
 add(tbox(0.42,1.15,0.42,1),naSnowD,1.25,3.6,-0.4,hut,{cast:false});
 fence(gKnee,4.6,2.9,6,-0.12);fence(gKnee,-4.8,3.1,5,0.15);
 // log seat + snow cap
 const log=add(new THREE.CylinderGeometry(0.34,0.4,3.1,10),naTrunk,-0.85,DECK+0.34,-0.05,gKnee);
 log.rotation.z=Math.PI/2;
 add(tbox(2.9,0.15,0.48,1),naWhite,-0.85,DECK+0.64,-0.05,gKnee,{cast:false});
 // medical crate with red cross, bandage rolls, bottle
 const med=new THREE.Group();med.position.set(0.75,DECK,0.95);med.rotation.y=-0.25;gKnee.add(med);
 add(tbox(1.05,0.72,0.72,1),naWhite,0,0.36,0,med);
 add(tbox(0.52,0.17,0.06,1),naRed,0,0.38,0.38,med,{cast:false});
 add(tbox(0.17,0.52,0.06,1),naRed,0,0.38,0.38,med,{cast:false});
 for(let i=0;i<3;i++){const roll=add(new THREE.CylinderGeometry(0.14,0.14,0.3,11),naCream,-0.3+i*0.32,0.88,0.1,med,{cast:false});roll.rotation.x=Math.PI/2;}
 add(new THREE.CylinderGeometry(0.11,0.13,0.42,10),toon({color:'#7a4a2a'}),0.42,0.93,-0.18,med,{cast:false});
 // crutch leaning on the log
 strut([-2.15,DECK+0.05,0.6],[-1.85,DECK+1.95,0.12],0.05,naPlankD,gKnee);
 add(tbox(0.62,0.11,0.14,1),naPlankD,-1.83,DECK+2.0,0.1,gKnee,{cast:false}).rotation.z=0.18;
 strut([-1.95,DECK+1.45,0.24],[-1.7,DECK+1.5,0.04],0.04,naPlankD,gKnee);
 // lantern on a post
 add(tbox(0.14,2.7,0.14,1),naTrunk,3.15,DECK+1.35,-1.9,gKnee);
 const lant=add(tbox(0.42,0.55,0.42,1),naWinWarm,3.15,DECK+2.85,-1.9,gKnee,{cast:false});lant.userData.ndSkip=true;
 add(tbox(0.58,0.12,0.58,1),naMetalD,3.15,DECK+3.18,-1.9,gKnee,{cast:false});
 crate(gKnee,3.7,DECK,-0.5,0.95,0.4);barrel(gKnee,-3.5,-1.6,0.92);}
// office builder for S9/S10 (complete room: walls, ceiling, floor, window, map, desk)
const naOffice=(p,seed,dawn)=>{
 ground(p,12.5,11,naPlankD,0,-0.3,DECK);
 const rug=ground(p,6.4,4.6,texM(P.rugPattern(40),1,1),0,-0.4,DECK+0.025);rug.receiveShadow=true;
 add(tbox(12.5,6.6,0.35,2),naWall,0,DECK+3.3,-4.3,p); // back wall
 add(tbox(0.35,6.6,10.5,2),naWall2,-5.9,DECK+3.3,-0.2,p);
 add(tbox(0.35,6.6,10.5,2),naWall2,5.9,DECK+3.3,-0.2,p);
 add(tbox(12.5,0.35,10.5,2),naPlankD,0,DECK+6.55,-0.2,p); // ceiling
 for(let i=0;i<4;i++)add(tbox(12.5,0.3,0.34,1),naTrunk,0,DECK+6.3,-3.6+i*2.3,p,{cast:false}); // beams
 add(tbox(12.5,1.15,0.12,1),naPlankD,0,DECK+0.58,-4.08,p,{cast:false}); // wainscot
 // window (right of back wall): night/dawn pane, firs + snow outside, curtains
 const winG=new THREE.Group();winG.position.set(3.1,DECK+3.85,-4.08);p.add(winG);
 add(tbox(2.5,3.1,0.14,1),naTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.2,2.8),
  new THREE.MeshBasicMaterial({color:dawn?'#c8d8e8':'#26354f',fog:true}),0,0,0.09,winG,{cast:false});
 pane.userData.ndSkip=true;
 for(const[fx,fy,fs]of[[-0.65,-0.75,0.62],[0.15,-0.95,0.8],[0.8,-0.7,0.55]]){
  const fir=add(new THREE.ConeGeometry(0.42*fs+0.25,1.7*fs+0.7,8),new THREE.MeshBasicMaterial({color:dawn?'#3a5a44':'#16222e',fog:true}),fx,fy,0.12,winG,{cast:false});
  fir.userData.ndSkip=true;}
 const sillSnow=add(tbox(2.3,0.22,0.3,1),naWhite,0,-1.32,0.14,winG,{cast:false});
 add(tbox(0.09,2.8,0.06,1),naTrunk,0,0,0.14,winG,{cast:false});
 add(tbox(2.2,0.09,0.06,1),naTrunk,0,0.25,0.14,winG,{cast:false});
 for(const sx of[-1,1]){const cur=add(tbox(0.52,3.25,0.12,1),toon({color:'#6a3a3a'}),sx*1.42,0.05,0.16,winG,{cast:false});}
 strut([-1.75,1.72,0.16],[1.75,1.72,0.16],0.045,naIron,winG);
 if(!dawn)for(let i=0;i<9;i++){const st=add(new THREE.SphereGeometry(0.03,5,4),naStar,-0.95+(i%3)*0.85,0.75+Math.floor(i/3)*0.5,0.13,winG,{cast:false});st.userData.ndSkip=true;}
 // wall map with pins (left), framed picture, clock
 const map=add(new THREE.PlaneGeometry(2.7,2.0),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c2cdb2',fog:true}),-2.95,DECK+4.15,-4.1,p,{cast:false});
 map.userData.ndSkip=true;
 add(tbox(2.9,2.2,0.08,1),naTrunk,-2.95,DECK+4.15,-4.16,p,{cast:false});
 for(const[px,py]of[[-3.55,4.5],[-2.65,4.85],[-2.3,3.85]]){
  const pin=add(new THREE.SphereGeometry(0.07,8,6),naRed,px,DECK+py,-4.02,p,{cast:false});pin.userData.ndSkip=true;}
 const pic=add(tbox(1.35,1.05,0.09,1),toon({color:'#c9a227'}),0.15,DECK+4.9,-4.1,p,{cast:false});
 const picIn=add(new THREE.PlaneGeometry(1.12,0.84),new THREE.MeshBasicMaterial({color:'#7a8a6a',fog:true}),0.15,DECK+4.9,-4.04,p,{cast:false});
 picIn.userData.ndSkip=true;
 for(const[hx,hy,hr,hc]of[[-0.25,-0.18,0.34,'#4a6a44'],[0.3,-0.22,0.28,'#5a7a4e']]){
  const hh=add(new THREE.CircleGeometry(hr,16),new THREE.MeshBasicMaterial({color:hc,fog:true}),0.15+hx,DECK+4.9+hy,-4.02,p,{cast:false});hh.userData.ndSkip=true;}
 const psun=add(new THREE.CircleGeometry(0.11,14),naWinWarm,0.48,DECK+5.18,-4.02,p,{cast:false});psun.userData.ndSkip=true;
 const clock=add(new THREE.CylinderGeometry(0.52,0.52,0.12,22),naCream,5.05,DECK+5.35,-4.05,p,{cast:false});
 clock.rotation.x=Math.PI/2;
 strut([5.05,DECK+5.35,-3.96],[5.05,DECK+5.68,-3.96],0.035,naDark,p);
 strut([5.05,DECK+5.35,-3.96],[5.3,DECK+5.2,-3.96],0.035,naDark,p);
 // desk with lamp, papers, ink, books, telephone, charred parachute
 const desk=new THREE.Group();desk.position.set(-0.35,DECK,-0.85);p.add(desk);
 add(tbox(3.6,0.16,1.6,1),naPlankD,0,1.28,0,desk);
 for(const[lx,lz]of[[-1.65,-0.65],[1.65,-0.65],[-1.65,0.65],[1.65,0.65]])
  add(tbox(0.16,1.28,0.16,1),naTrunk,lx,0.64,lz,desk);
 add(tbox(1.15,1.0,1.4,1),naPlank,-1.15,0.72,0,desk,{cast:false}); // drawer block
 for(let i=0;i<3;i++){add(tbox(0.95,0.24,0.05,1),naPlankD,-1.15,0.42+i*0.32,0.72,desk,{cast:false});
  add(new THREE.SphereGeometry(0.05,8,6),naIron,-1.15,0.42+i*0.32,0.78,desk,{cast:false});}
 const lampBase=add(new THREE.CylinderGeometry(0.24,0.3,0.12,12),naIron,-1.35,1.42,-0.35,desk,{cast:false});
 strut([-1.35,1.48,-0.35],[-1.05,2.25,-0.2],0.05,naIron,desk);
 const shade=add(new THREE.ConeGeometry(0.46,0.52,16,1,true),toon({color:'#3a6a4a'}),-0.98,2.38,-0.16,desk,{cast:false});
 shade.rotation.z=0.32;
 const bulb=add(new THREE.SphereGeometry(0.17,11,9),naWinWarm,-0.9,2.24,-0.13,desk,{cast:false});bulb.userData.ndSkip=true;
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?naCream:naWhite,-0.25+i*0.42,1.375,-0.15+(i%2)*0.3,desk,{cast:false});
  pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-1.5)*0.22;}
 add(new THREE.CylinderGeometry(0.11,0.13,0.2,10),naDark,0.55,1.46,-0.5,desk,{cast:false}); // ink
 for(let i=0;i<3;i++)add(tbox(0.62-i*0.07,0.15,0.45,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),1.42,1.44+i*0.16,0.42,desk,{cast:false}).rotation.y=i*0.14;
 add(tbox(0.5,0.3,0.4,1),naDark,-0.62,1.51,-0.5,desk,{cast:false}); // telephone
 add(new THREE.CylinderGeometry(0.06,0.06,0.4,8),naDark,-0.62,1.72,-0.5,desk,{cast:false}).rotation.z=Math.PI/2;
 naParachutePack(desk,0.35,1.36,0.3,0.82,true); // the burnt parachute, as evidence
 // chairs, filing cabinet, stove with pipe, coat stand, crates
 for(const[cx,cz,ry]of[[-2.85,-0.35,0.85],[1.7,-2.15,Math.PI+0.15]]){
  const ch=new THREE.Group();ch.position.set(cx,DECK,cz);ch.rotation.y=ry;p.add(ch);
  add(tbox(0.95,0.12,0.9,1),naPlankD,0,0.92,0,ch);
  for(const[lx,lz]of[[-0.4,-0.38],[0.4,-0.38],[-0.4,0.38],[0.4,0.38]])
   add(tbox(0.11,0.92,0.11,1),naTrunk,lx,0.46,lz,ch,{cast:false});
  add(tbox(0.95,1.15,0.11,1),naPlankD,0,1.65,-0.42,ch,{cast:false});
  add(tbox(0.8,0.3,0.06,1),naPlank,0,1.85,-0.36,ch,{cast:false});}
 const cab=new THREE.Group();cab.position.set(-5.05,DECK,-2.6);cab.rotation.y=0.12;p.add(cab);
 add(tbox(1.35,3.1,0.95,1),naMetal,0,1.55,0,cab);
 for(let i=0;i<4;i++){add(tbox(1.12,0.6,0.05,1),naMetalD,0,0.5+i*0.72,0.5,cab,{cast:false});
  add(tbox(0.42,0.07,0.06,1),naIron,0,0.5+i*0.72,0.55,cab,{cast:false});}
 const stove=new THREE.Group();stove.position.set(5.0,DECK,-2.9);p.add(stove);
 add(new THREE.CylinderGeometry(0.62,0.68,1.5,14),naDark,0,0.85,0,stove);
 const sdoor=add(tbox(0.55,0.62,0.08,1),naWinWarm,0,0.8,0.64,stove,{cast:false});sdoor.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.17,0.17,4.6,10),naIron,0,3.85,0,stove,{cast:false});
 for(const[lx,lz]of[[-0.42,-0.42],[0.42,-0.42],[-0.42,0.42],[0.42,0.42]])
  add(tbox(0.11,0.35,0.11,1),naIron,lx,0.17,lz,stove,{cast:false});
 for(let i=0;i<4;i++){const fw=add(new THREE.CylinderGeometry(0.11,0.11,1.05,7),naTrunk,4.05,DECK+0.16+(i>1?0.24:0),-1.75+(i%2)*0.27,p,{cast:false});
  fw.rotation.x=Math.PI/2;}
 const stand=new THREE.Group();stand.position.set(-5.15,DECK,1.35);p.add(stand);
 add(new THREE.CylinderGeometry(0.07,0.1,3.3,8),naTrunk,0,1.65,0,stand);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;strut([0,3.05,0],[Math.cos(a)*0.55,3.4,Math.sin(a)*0.55],0.04,naTrunk,stand);}
 const coat=add(new THREE.ConeGeometry(0.55,1.7,10),toon({color:'#5a5e52'}),0.42,2.15,0.2,stand,{cast:false});
 crate(p,4.75,DECK,1.15,0.95,-0.3);barrel(p,-4.6,2.7,0.88);
 return desk;};
// S9 — interrogation: desk, charred parachute, doubted
const gInter=grp(0,120);
{naOffice(gInter,99,false);
 naDyn.smoke.interrogate=makeSmoke(gInter,[[5.0,DECK+5.9,-2.9,1.9]]);}
// S10 — certificate: dawn window, paper handed over
const gCert=grp(60,120);
{const desk=naOffice(gCert,111,true);
 // certificate waiting on the desk until handed over (actor draws the held copy)
 const cert=add(new THREE.PlaneGeometry(0.95,1.25),naCream,-0.55,1.385,0.32,desk,{cast:false});
 cert.rotation.x=-Math.PI/2;cert.rotation.z=-0.18;
 const seal=add(new THREE.CylinderGeometry(0.14,0.14,0.03,14),naRed,-0.28,1.4,0.62,desk,{cast:false});
 naDyn.smoke.certificate=makeSmoke(gCert,[[5.0,DECK+5.9,-2.9,1.9]]);}
const naGroups={fall:gFall,lancaster:gLanc,turret:gTurret,jump:gJump,wake:gWake,firs:gFirs,
crew:gCrew,knee:gKnee,interrogate:gInter,certificate:gCert};

const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;
