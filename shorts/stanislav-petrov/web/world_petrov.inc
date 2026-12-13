// ---- Stanislav Petrov world ----
// Serpukhov-15 bunker, 26 Sep 1983. 10 shots, 79-word VO. Stations 60-grid:
// satellite(0,0) bunker(60,0) console(120,0) report(180,0) judged(0,60)
// radar(60,60) phone(120,60) dawn(180,60) sunlight(0,120) questioned(60,120).
// Diegetic text: "26 SEP 1983" calendar only.
const spPlank=texM(P.planks(1),2,2,'#9a7a52'),spPlankD=texM(P.planks(1),2,2,'#6e5236'),
spWall=texM(P.plaster(8,34),3,2,'#b8bca4'),spWall2=texM(P.plaster(18,30),3,2,'#9aa08c'),
spFloor=texM(P.stone(4),9,7,'#5c665e'),spMetal=toon({color:'#5a6a5e'}),spMetalD=toon({color:'#3e4c42'}),
spDark=toon({color:'#23262c'}),spIron=toon({color:'#4a4a4e'}),spCream=toon({color:'#f0e6cc'}),
spWhite=toon({color:'#f6f2e6'}),spRed=toon({color:'#b8282b'}),spOlive=toon({color:'#6a6e4e'}),
spTrunk=toon({color:'#4a3828'}),spScreen=new THREE.MeshBasicMaterial({color:'#16283a',fog:true}),
spScreenGrn=new THREE.MeshBasicMaterial({color:'#12301e',fog:true}),
spBlip=new THREE.MeshBasicMaterial({color:'#ff4030',fog:false,transparent:true,opacity:.95}),
spAmber=new THREE.MeshBasicMaterial({color:'#ffb040',fog:true}),
spGreenL=new THREE.MeshBasicMaterial({color:'#50e080',fog:true}),
spWinWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
spStar=new THREE.MeshBasicMaterial({color:'#f4f6ff',fog:false}),
spCloud=new THREE.MeshBasicMaterial({color:'#eef2f8',transparent:true,opacity:.96,fog:true}),
spCloudD=new THREE.MeshBasicMaterial({color:'#c8d4e4',transparent:true,opacity:.95,fog:true}),
spEarth=toon({color:'#2a5a8a'}),spEarthL=toon({color:'#4a7a5a'}),spEarthIce=toon({color:'#e8eef4'}),
spDyn={blips:{},lights:[],sweeps:[],sats:[],clouds:[],glints:[],signs:{},glows:{}};
const spStars=(p,seed=1,n=80)=>{for(let i=0;i<n;i++){
 const x=Math.sin(i*12.9898+seed*7)*14,y=DECK+2.5+((i*37+seed*11)%80)/7,z=-17-((i*13)%10);
 const s=add(new THREE.SphereGeometry(0.045+(i%3)*0.025,6,5),spStar,x,y,z,p,{cast:false});
 s.userData.ndSkip=true;s.receiveShadow=false;}};
const spEarthBall=(p,x,y,z,r=9)=>{
 const e=add(new THREE.SphereGeometry(r,28,20),spEarth,x,y,z,p,{cast:false});
 for(const[cx,cy,cr,cm]of[[-.38,.42,.30,spEarthL],[.22,.55,.24,spEarthL],[.5,.05,.27,spEarthL],
   [-.15,.02,.2,spEarthL],[.05,-.42,.3,spEarthL],[-.55,-.25,.22,spEarthL]]){
  const c=add(new THREE.SphereGeometry(cr*r,14,10),cm,x+cx*r,y+cy*r,z+r*0.86,p,{cast:false});
  c.scale.z=0.28;}
 for(let i=0;i<10;i++){const a=i*2.4,cx=Math.sin(a*3.1)*r*0.72,cy=Math.cos(a*2.3)*r*0.6;
  const cl=add(new THREE.SphereGeometry(r*(0.13+(i%3)*0.035),11,8),spCloud,x+cx,y+cy,z+r*0.94,p,{cast:false});
  cl.scale.set(1.45,0.34,0.3);cl.userData.ndSkip=true;cl.userData.baseX=x+cx;cl.userData.ph=i*1.37;
  spDyn.clouds.push(cl);}
 return e;};
const spSatellite=(p,x,y,z,s=1)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.55,0.65,2.3,14),toon({color:'#c8c4b4'}),0,0,0,g).rotation.z=0.5;
 add(new THREE.CylinderGeometry(0.68,0.68,0.5,14),spIron,-0.55,0.62,0,g).rotation.z=0.5;
 const dish=add(new THREE.ConeGeometry(0.95,0.55,18,1,true),spWhite,0.75,-0.85,0.25,g,{cast:false});
 dish.rotation.z=-2.25;dish.rotation.x=0.4;
 strut([0.45,-0.55,0.15],[1.05,-1.05,0.35],0.045,spIron,g);
 add(new THREE.SphereGeometry(0.14,9,7),spRed,1.08,-1.08,0.36,g,{cast:false});
 for(const sx of[-1,1]){
  strut([sx*0.35,0.25,0],[sx*1.65,0.72,0],0.06,spIron,g);
  const panel=add(tbox(2.15,1.15,0.09,1),toon({color:'#2a4a7a'}),sx*2.75,1.0,0,g);
  panel.rotation.z=0.28;
  for(let i=0;i<4;i++){const cell=add(tbox(0.44,0.95,0.04,1),toon({color:'#3a6aa8'}),
    sx*2.75+(i-1.5)*0.52,1.0+(i-1.5)*0.145*sx,0.07,g,{cast:false});cell.rotation.z=0.28;}}
 strut([0.2,0.85,0],[0.75,1.85,0],0.04,spIron,g);
 const beacon=add(new THREE.SphereGeometry(0.13,9,7),spBlip.clone(),0.78,1.92,0,g,{cast:false});
 beacon.userData.ndSkip=true;spDyn.lights.push(beacon);
 g.userData.baseY=y;spDyn.sats.push(g);return g;};
const spConsole=(p,x,z,ry=0,seed=1)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(2.5,1.05,0.95,1),spMetal,0,0.55,0,g);
 const top=add(tbox(2.5,0.85,0.16,1),spMetalD,0,1.42,-0.42,g,{cast:false});top.rotation.x=-0.32;
 const scr=add(new THREE.PlaneGeometry(1.25,0.62),seed%2?spScreenGrn:spScreen,-0.48,1.46,-0.31,g,{cast:false});
 scr.rotation.x=-0.32;scr.userData.ndSkip=true;
 for(let i=0;i<3;i++){const ln=add(tbox(0.9-i*0.18,0.055,0.03,1),spGreenL,-0.48,1.32+i*0.17,-0.27,g,{cast:false});
  ln.rotation.x=-0.32;ln.userData.ndSkip=true;}
 for(let r=0;r<3;r++)for(let c=0;c<5;c++){
  const lamp=add(new THREE.SphereGeometry(0.055,7,6),
   (r+c+seed)%3?spAmber.clone():spGreenL.clone(),0.42+c*0.19,1.24+r*0.21,-0.3,g,{cast:false});
  lamp.userData.ndSkip=true;lamp.userData.ph=(r*5+c+seed*3)*0.83;spDyn.lights.push(lamp);}
 for(let c=0;c<8;c++)add(tbox(0.2,0.07,0.2,1),c%3?spDark:spRed,-0.95+c*0.27,1.11,0.18,g,{cast:false});
 add(tbox(0.55,0.32,0.42,1),spDark,0.82,1.24,0.22,g,{cast:false}); // desk phone block
 add(new THREE.CylinderGeometry(0.05,0.05,0.42,8),spDark,0.82,1.46,0.22,g,{cast:false}).rotation.z=Math.PI/2;
 const pp=add(new THREE.PlaneGeometry(0.6,0.8),spCream,-0.75,1.09,0.25,g,{cast:false});
 pp.rotation.x=-Math.PI/2;pp.rotation.z=0.2;
 return g;};
const spChair=(p,x,z,ry=0)=>{
 const ch=new THREE.Group();ch.position.set(x,DECK,z);ch.rotation.y=ry;p.add(ch);
 add(tbox(0.95,0.12,0.9,1),spPlankD,0,0.92,0,ch);
 for(const[lx,lz]of[[-0.4,-0.38],[0.4,-0.38],[-0.4,0.38],[0.4,0.38]])
  add(tbox(0.11,0.92,0.11,1),spTrunk,lx,0.46,lz,ch,{cast:false});
 add(tbox(0.95,1.15,0.11,1),spPlankD,0,1.65,-0.42,ch,{cast:false});
 add(tbox(0.8,0.3,0.06,1),spPlank,0,1.85,-0.36,ch,{cast:false});return ch;};
const spBigScreen=(p,id,blipCount=5,clear=false)=>{
 const g=new THREE.Group();g.position.set(0,DECK+3.9,-4.05);p.add(g);
 add(tbox(6.6,3.5,0.22,1),spMetalD,0,0,-0.12,g,{cast:false});
 const scr=add(new THREE.PlaneGeometry(6.15,3.05),spScreen,0,0,0.02,g,{cast:false});
 scr.userData.ndSkip=true;
 // map landmasses (abstract continents) + grid
 for(const[cx,cy,cw,chh]of[[-1.95,0.55,1.7,1.05],[1.75,0.72,2.0,1.15],[0.1,-0.75,1.5,0.75],
   [-2.3,-0.85,1.1,0.6],[2.45,-0.7,1.15,0.7]]){
  for(const[ox,oy,os]of[[0,0,1],[-0.45,0.28,0.62],[0.5,0.22,0.7],[-0.3,-0.35,0.66],[0.42,-0.3,0.58],[0.05,0.48,0.5]]){
   const land=add(new THREE.SphereGeometry(0.62,13,9),new THREE.MeshBasicMaterial({color:'#2e5a44',fog:true}),
    cx+ox*cw*0.62,cy+oy*chh*0.72,0.05,g,{cast:false});
   land.scale.set(cw*os,chh*os,0.12);land.userData.ndSkip=true;}}
 for(let i=0;i<5;i++){const gl=add(tbox(6.15,0.025,0.02,1),new THREE.MeshBasicMaterial({color:'#2a4a66',fog:true}),
   0,-1.2+i*0.6,0.06,g,{cast:false});gl.userData.ndSkip=true;}
 for(let i=0;i<7;i++){const gl=add(tbox(0.025,3.05,0.02,1),new THREE.MeshBasicMaterial({color:'#2a4a66',fog:true}),
   -2.7+i*0.9,0,0.06,g,{cast:false});gl.userData.ndSkip=true;}
 const list=[];
 if(!clear)for(let i=0;i<blipCount;i++){
  const bx=-2.25+(i%3)*0.55+Math.floor(i/3)*0.3,by=0.75-Math.floor(i/3)*0.55-(i%2)*0.18;
  const ring=add(new THREE.TorusGeometry(0.21,0.035,7,20),spBlip.clone(),bx,by,0.1,g,{cast:false});
  ring.userData.ndSkip=true;ring.userData.ph=i*1.13;
  const dot=add(new THREE.SphereGeometry(0.085,9,7),spBlip.clone(),bx,by,0.1,g,{cast:false});
  dot.userData.ndSkip=true;dot.userData.ph=i*1.13;
  // arc toward the right landmass
  for(let k=1;k<=4;k++){const t=k/5,ax=bx+(1.9-bx)*t,ay=by+(0.35-by)*t+Math.sin(t*Math.PI)*0.55;
   const seg=add(new THREE.SphereGeometry(0.045,7,5),spAmber.clone(),ax,ay,0.09,g,{cast:false});
   seg.userData.ndSkip=true;seg.userData.ph=i+k*0.4;list.push(seg);}
  list.push(ring,dot);}
 spDyn.blips[id]=list;
 const glow=add(new THREE.PlaneGeometry(7.6,4.3),wallGlowMat,0,0,0.35,g,{cast:false});
 glow.userData.ndSkip=true;spDyn.glows[id]=glow;
 return g;};
const spBunker=(p,id,opts={})=>{
 ground(p,13,11,spFloor,0,-0.3,DECK);
 const rug=ground(p,7,4.8,texM(P.rugPattern(40),1,1),0,0.2,DECK+0.025);rug.receiveShadow=true;
 add(tbox(13,6.8,0.35,2),spWall,0,DECK+3.4,-4.4,p);
 add(tbox(0.35,6.8,10.8,2),spWall2,-6.1,DECK+3.4,-0.2,p);
 add(tbox(0.35,6.8,10.8,2),spWall2,6.1,DECK+3.4,-0.2,p);
 add(tbox(13,0.35,10.8,2),spMetalD,0,DECK+6.75,-0.2,p);
 for(let i=0;i<4;i++)add(tbox(13,0.28,0.32,1),spIron,0,DECK+6.45,-3.6+i*2.3,p,{cast:false});
 add(tbox(13,1.1,0.12,1),spMetal,0,DECK+0.55,-4.18,p,{cast:false});
 // ceiling light strips
 for(const lx of[-3.4,0,3.4]){const tube=add(tbox(2.6,0.1,0.34,1),spWinWarm,lx,DECK+6.5,0.4,p,{cast:false});
  tube.userData.ndSkip=true;
  add(tbox(2.8,0.08,0.5,1),spIron,lx,DECK+6.58,0.4,p,{cast:false});}
 // pipes + cable runs along the back wall
 strut([-6,DECK+6.05,-4.15],[6,DECK+6.05,-4.15],0.09,spIron,p);
 strut([-6,DECK+5.78,-4.15],[6,DECK+5.78,-4.15],0.055,spDark,p);
 for(const px of[-5.2,-1.8,1.8,5.2])strut([px,DECK+6.05,-4.15],[px,DECK+4.9,-4.15],0.045,spIron,p);
 spBigScreen(p,id,opts.blips??5,opts.clear);
 // side wall boards: map + chart + clock + calendar
 const map=add(new THREE.PlaneGeometry(2.3,1.7),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#b9c4a8',fog:true}),-4.85,DECK+3.6,-4.18,p,{cast:false});
 map.userData.ndSkip=true;
 add(tbox(2.5,1.9,0.08,1),spTrunk,-4.85,DECK+3.6,-4.24,p,{cast:false});
 const clock=add(new THREE.CylinderGeometry(0.5,0.5,0.12,22),spCream,4.95,DECK+5.5,-4.15,p,{cast:false});
 clock.rotation.x=Math.PI/2;
 strut([4.95,DECK+5.5,-4.06],[4.95,DECK+5.86,-4.06],0.035,spDark,p); // just past midnight
 strut([4.95,DECK+5.5,-4.06],[5.08,DECK+5.82,-4.06],0.035,spDark,p);
 if(opts.calendar)wallSign('26 SEP 1983',1.65,0.5,3.05,DECK+1.95,-4.16,p);
 // cabinets, crates, extinguisher, coat stand
 for(const[cx,ry]of[[-5.35,0.1],[5.4,-0.08]]){
  const cab=new THREE.Group();cab.position.set(cx,DECK,-2.7);cab.rotation.y=ry;p.add(cab);
  add(tbox(1.3,3.1,0.95,1),spMetal,0,1.55,0,cab);
  for(let i=0;i<4;i++){add(tbox(1.08,0.6,0.05,1),spMetalD,0,0.5+i*0.72,0.5,cab,{cast:false});
   add(tbox(0.4,0.07,0.06,1),spIron,0,0.5+i*0.72,0.55,cab,{cast:false});}}
 crate(p,-5.1,DECK,1.6,0.95,0.35);crate(p,5.2,DECK,1.8,0.9,-0.3);barrel(p,5.55,0.35,0.88);
 const ext=add(new THREE.CylinderGeometry(0.2,0.2,0.85,12),spRed,-4.35,DECK+0.45,0.9,p);
 add(new THREE.CylinderGeometry(0.07,0.1,0.3,8),spIron,-4.35,DECK+1.0,0.9,p,{cast:false});
 const stand=new THREE.Group();stand.position.set(-5.5,DECK,2.9);p.add(stand);
 add(new THREE.CylinderGeometry(0.07,0.1,3.3,8),spTrunk,0,1.65,0,stand);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;strut([0,3.05,0],[Math.cos(a)*0.55,3.4,Math.sin(a)*0.55],0.04,spTrunk,stand);}
 add(new THREE.ConeGeometry(0.55,1.7,10),toon({color:'#4a5a3e'}),0.42,2.15,0.2,stand,{cast:false});
 // consoles row + chairs
 spConsole(p,-2.9,-0.9,0.1,1);spConsole(p,0.1,-1.15,0,2);spConsole(p,3.1,-0.9,-0.1,3);
 spChair(p,-2.9,0.55,Math.PI);spChair(p,3.1,0.55,Math.PI);
 return p;};
// S1 — satellite over Earth, five red blips below
const gSat=grp(0,0);
{spStars(gSat,11,95);
 spEarthBall(gSat,0,DECK-11.8,-16,11.5);
 spSatellite(gSat,0.15,DECK+5.15,-3.4,0.74);
 // five missile blips rising from the surface, with trails
 const list=[];
 for(let i=0;i<5;i++){const bx=-2.7+i*1.35,by=DECK+0.85+((i*7)%3)*0.42;
  const dot=add(new THREE.SphereGeometry(0.16,10,8),spBlip.clone(),bx,by,-5.6,gSat,{cast:false});
  dot.userData.ndSkip=true;dot.userData.ph=i*1.13;list.push(dot);
  const ring=add(new THREE.TorusGeometry(0.34,0.05,7,20),spBlip.clone(),bx,by,-5.6,gSat,{cast:false});
  ring.userData.ndSkip=true;ring.userData.ph=i*1.13;list.push(ring);
  strut([bx-0.55,by-1.15,-5.8],[bx-0.08,by-0.12,-5.65],0.05,spAmber,gSat);}
 spDyn.blips.satellite=list;}
// S2 — bunker wide, calendar, duty officer arrives at console
const gBunker=grp(60,0);
{spBunker(gBunker,'bunker',{calendar:true,blips:1});}
// S3 — Petrov at the console, screen behind
const gConsole=grp(120,0);
{spBunker(gConsole,'console',{blips:5});}
// S4 — report it / leaders decide: phone close, screen, operators
const gReport=grp(180,0);
{spBunker(gReport,'report',{blips:5});}
// S5 — judged it false / massive: close on Petrov, huge empty screen
const gJudged=grp(0,60);
{spBunker(gJudged,'judged',{blips:5});}
// S6 — ground radar showed nothing: empty green scope
const gRadar=grp(60,60);
{spBunker(gRadar,'radar',{blips:5});
 // radar scope on a stand, centre-right foreground
 const scope=new THREE.Group();scope.position.set(1.55,DECK,1.15);scope.rotation.y=-0.22;gRadar.add(scope);
 add(tbox(1.7,1.9,0.7,1),spMetal,0,1.15,0,scope);
 const face=add(new THREE.CircleGeometry(0.78,28),spScreenGrn,0,2.55,0.37,scope,{cast:false});
 face.userData.ndSkip=true;
 for(const rr of[0.26,0.5,0.74]){const ring=add(new THREE.TorusGeometry(rr,0.022,6,32),
   new THREE.MeshBasicMaterial({color:'#2e8a4e',fog:true}),0,2.55,0.39,scope,{cast:false});
  ring.userData.ndSkip=true;}
 strut([-0.78,2.55,0.39],[0.78,2.55,0.39],0.018,new THREE.MeshBasicMaterial({color:'#2e8a4e',fog:true}),scope);
 strut([0,1.77,0.39],[0,3.33,0.39],0.018,new THREE.MeshBasicMaterial({color:'#2e8a4e',fog:true}),scope);
 const sweep=new THREE.Group();sweep.position.set(0,2.55,0.41);scope.add(sweep);
 const blade=add(tbox(0.09,0.76,0.02,1),new THREE.MeshBasicMaterial({color:'#7dffb0',fog:false,transparent:true,opacity:.9}),
   0,0.38,0,sweep,{cast:false});
 blade.userData.ndSkip=true;spDyn.sweeps.push(sweep);
 add(new THREE.SphereGeometry(0.07,9,7),spGreenL,0,2.55,0.42,scope,{cast:false}).userData.ndSkip=true;
 for(let c=0;c<5;c++){const lamp=add(new THREE.SphereGeometry(0.06,7,6),spGreenL.clone(),
   -0.55+c*0.27,1.55,0.37,scope,{cast:false});
  lamp.userData.ndSkip=true;lamp.userData.ph=c*0.9;spDyn.lights.push(lamp);}}
// S7 — he reported a false alarm: phone to ear
const gPhone=grp(120,60);
{spBunker(gPhone,'phone',{blips:5});}
// S8 — no missiles arrived: clear screen, dawn at the vent window
const gDawn=grp(180,60);
{spBunker(gDawn,'dawn',{clear:true});
 // small high window with dawn light + firs outside
 const winG=new THREE.Group();winG.position.set(-3.25,DECK+2.35,-4.16);winG.scale.setScalar(0.82);gDawn.add(winG);
 add(tbox(2.1,1.7,0.14,1),spTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(1.85,1.45),
  new THREE.MeshBasicMaterial({color:'#f2c890',fog:true}),0,0,0.09,winG,{cast:false});
 pane.userData.ndSkip=true;
 const dsun=add(new THREE.CircleGeometry(0.3,18),spWinWarm,-0.45,0.28,0.12,winG,{cast:false});
 dsun.userData.ndSkip=true;
 for(const[fx,fs]of[[-0.65,0.55],[0.05,0.75],[0.68,0.5]]){
  const fir=add(new THREE.ConeGeometry(0.34*fs+0.18,1.35*fs+0.5,8),
   new THREE.MeshBasicMaterial({color:'#2e4a3a',fog:true}),fx,-0.42,0.12,winG,{cast:false});
  fir.userData.ndSkip=true;}
 add(tbox(0.08,1.45,0.06,1),spTrunk,0,0,0.14,winG,{cast:false});
 add(tbox(1.85,0.08,0.06,1),spTrunk,0,0.1,0.14,winG,{cast:false});}
// S9 — sunlight off high clouds fooled the satellites
const gSun=grp(0,120);
{spStars(gSun,33,40);
 spEarthBall(gSun,0,DECK-12.2,-16.5,11.5);
 spSatellite(gSun,0.85,DECK+5.7,-3.8,0.74);
 // bright cloud bank below the satellite
 for(let i=0;i<13;i++){const x=-8.5+i*1.45+Math.sin(i*6.3)*0.7,z=-5.5-(i%3)*1.7;
  const c=add(new THREE.SphereGeometry(1.55+(i%3)*0.5,13,9),i%2?spCloud:spCloudD,
   x,DECK+0.7+((i*29)%10)/16,z,gSun,{cast:false});
  c.scale.y=0.42;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*1.71;spDyn.clouds.push(c);}
 for(let i=0;i<7;i++){const x=-7+i*2.3+Math.cos(i*5.1)*0.8;
  const c=add(new THREE.SphereGeometry(2.1+(i%3)*0.6,13,9),spCloudD,x,DECK-0.5,-9.5-(i%2)*2,gSun,{cast:false});
  c.scale.y=0.38;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*2.39;spDyn.clouds.push(c);}
 // sun disc + rays top-left, glint beam to the satellite
 const sunDisc=add(new THREE.CircleGeometry(1.25,28),new THREE.MeshBasicMaterial({color:'#fff0bc',fog:false}),
  -4.15,DECK+8.35,-15,gSun,{cast:false});
 sunDisc.userData.ndSkip=true;
 const sunGlow=add(new THREE.CircleGeometry(2.3,28),new THREE.MeshBasicMaterial({color:'#ffe8a8',transparent:true,opacity:.35,fog:false,depthWrite:false}),
  -4.15,DECK+8.35,-15.3,gSun,{cast:false});
 sunGlow.userData.ndSkip=true;
 for(let i=0;i<5;i++){const ray=strut([-4.15,DECK+8.35,-14.8],
   [-1.5+i*1.15,DECK+1.35+((i*7)%3)*0.35,-6.2],0.045,
   new THREE.MeshBasicMaterial({color:'#ffe9a8',transparent:true,opacity:.55,fog:false,depthWrite:false}),gSun);
  ray.userData.ndSkip=true;ray.userData.ph=i*0.8;spDyn.glints.push(ray);}
 // glint flashes on the cloud tops
 for(let i=0;i<6;i++){const gx=-3.6+i*1.5,gy=DECK+1.65+((i*11)%3)*0.3;
  const star=add(new THREE.SphereGeometry(0.17,8,6),
   new THREE.MeshBasicMaterial({color:'#fff6d8',fog:false,transparent:true,opacity:.95}),gx,gy,-5.2,gSun,{cast:false});
  star.scale.set(1,2.1,0.4);star.userData.ndSkip=true;star.userData.ph=i*1.05;spDyn.glints.push(star);}}
// S10 — questioned hard, no reward: plain office, empty medal case
const gQuest=grp(60,120);
{ground(gQuest,12.5,11,spPlankD,0,-0.3,DECK);
 const rug=ground(gQuest,6.2,4.4,texM(P.rugPattern(40),1,1),0,-0.2,DECK+0.025);rug.receiveShadow=true;
 add(tbox(12.5,6.6,0.35,2),spWall,0,DECK+3.3,-4.3,gQuest);
 add(tbox(0.35,6.6,10.5,2),spWall2,-5.9,DECK+3.3,-0.2,gQuest);
 add(tbox(0.35,6.6,10.5,2),spWall2,5.9,DECK+3.3,-0.2,gQuest);
 add(tbox(12.5,0.35,10.5,2),spPlankD,0,DECK+6.55,-0.2,gQuest);
 for(let i=0;i<4;i++)add(tbox(12.5,0.3,0.34,1),spTrunk,0,DECK+6.3,-3.6+i*2.3,gQuest,{cast:false});
 add(tbox(12.5,1.15,0.12,1),spPlankD,0,DECK+0.58,-4.08,gQuest,{cast:false});
 // grey window
 const winG=new THREE.Group();winG.position.set(3.4,DECK+3.9,-4.08);gQuest.add(winG);
 add(tbox(2.4,3.0,0.14,1),spTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.1,2.7),new THREE.MeshBasicMaterial({color:'#aebbc4',fog:true}),0,0,0.09,winG,{cast:false});
 pane.userData.ndSkip=true;
 for(const[fx,fs]of[[-0.6,0.6],[0.15,0.8],[0.75,0.55]]){
  const fir=add(new THREE.ConeGeometry(0.4*fs+0.2,1.6*fs+0.6,8),
   new THREE.MeshBasicMaterial({color:'#43584a',fog:true}),fx,-0.8,0.12,winG,{cast:false});
  fir.userData.ndSkip=true;}
 add(tbox(0.09,2.7,0.06,1),spTrunk,0,0,0.14,winG,{cast:false});
 add(tbox(2.1,0.09,0.06,1),spTrunk,0,0.2,0.14,winG,{cast:false});
 for(const sx of[-1,1])add(tbox(0.5,3.15,0.12,1),toon({color:'#5a4a3a'}),sx*1.36,0.05,0.16,winG,{cast:false});
 // map + clock + picture
 const map=add(new THREE.PlaneGeometry(2.6,1.95),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#b9c4a8',fog:true}),-3.1,DECK+4.1,-4.1,gQuest,{cast:false});
 map.userData.ndSkip=true;
 add(tbox(2.8,2.15,0.08,1),spTrunk,-3.1,DECK+4.1,-4.16,gQuest,{cast:false});
 const clock=add(new THREE.CylinderGeometry(0.5,0.5,0.12,22),spCream,0.3,DECK+5.35,-4.05,gQuest,{cast:false});
 clock.rotation.x=Math.PI/2;
 strut([0.3,DECK+5.35,-3.96],[0.3,DECK+5.68,-3.96],0.035,spDark,gQuest);
 strut([0.3,DECK+5.35,-3.96],[0.55,DECK+5.2,-3.96],0.035,spDark,gQuest);
 // long desk, papers, lamp, phone, empty open medal case
 const desk=new THREE.Group();desk.position.set(0.2,DECK,-1.15);gQuest.add(desk);
 add(tbox(4.4,0.16,1.7,1),spPlankD,0,1.28,0,desk);
 for(const[lx,lz]of[[-2.0,-0.7],[2.0,-0.7],[-2.0,0.7],[2.0,0.7]])
  add(tbox(0.16,1.28,0.16,1),spTrunk,lx,0.64,lz,desk);
 add(tbox(1.2,1.0,1.45,1),spPlank,-1.5,0.72,0,desk,{cast:false});
 add(tbox(1.2,1.0,1.45,1),spPlank,1.5,0.72,0,desk,{cast:false});
 for(let i=0;i<5;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?spCream:spWhite,
   -1.35+i*0.55,1.375,-0.12+(i%2)*0.32,desk,{cast:false});
  pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-2)*0.16;}
 const lampBase=add(new THREE.CylinderGeometry(0.24,0.3,0.12,12),spIron,-1.85,1.42,-0.4,desk,{cast:false});
 strut([-1.85,1.48,-0.4],[-1.55,2.25,-0.25],0.05,spIron,desk);
 const shade=add(new THREE.ConeGeometry(0.46,0.52,16,1,true),toon({color:'#3a6a4a'}),-1.48,2.38,-0.2,desk,{cast:false});
 shade.rotation.z=0.32;
 const bulb=add(new THREE.SphereGeometry(0.17,11,9),spWinWarm,-1.4,2.24,-0.16,desk,{cast:false});
 bulb.userData.ndSkip=true;
 add(tbox(0.5,0.3,0.4,1),spDark,1.75,1.51,-0.45,desk,{cast:false});
 add(new THREE.CylinderGeometry(0.06,0.06,0.4,8),spDark,1.75,1.72,-0.45,desk,{cast:false}).rotation.z=Math.PI/2;
 for(let i=0;i<3;i++)add(tbox(0.62-i*0.07,0.15,0.45,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),
   1.15,1.44+i*0.16,0.45,desk,{cast:false}).rotation.y=i*0.14;
 // the empty medal case, open, centre desk — the kicker
 const mcase=new THREE.Group();mcase.position.set(0.15,1.36,0.42);mcase.rotation.y=-0.15;desk.add(mcase);
 add(tbox(0.78,0.13,0.62,1),toon({color:'#5a2a2a'}),0,0.065,0,mcase,{cast:false});
 add(tbox(0.66,0.05,0.5,1),toon({color:'#8a3a3a'}),0,0.145,0,mcase,{cast:false});
 const lid=add(tbox(0.78,0.62,0.09,1),toon({color:'#5a2a2a'}),0,0.36,-0.36,mcase,{cast:false});
 lid.rotation.x=-0.5;
 const lidIn=add(tbox(0.64,0.48,0.04,1),toon({color:'#8a3a3a'}),0,0.37,-0.315,mcase,{cast:false});
 lidIn.rotation.x=-0.5;
 spChair(gQuest,-2.6,0.15,0.9);spChair(gQuest,2.9,-2.3,Math.PI+0.1);
 const cab=new THREE.Group();cab.position.set(-5.05,DECK,-2.6);cab.rotation.y=0.12;gQuest.add(cab);
 add(tbox(1.35,3.1,0.95,1),spMetal,0,1.55,0,cab);
 for(let i=0;i<4;i++){add(tbox(1.12,0.6,0.05,1),spMetalD,0,0.5+i*0.72,0.5,cab,{cast:false});
  add(tbox(0.42,0.07,0.06,1),spIron,0,0.5+i*0.72,0.55,cab,{cast:false});}
 const stove=new THREE.Group();stove.position.set(5.0,DECK,-2.9);gQuest.add(stove);
 add(new THREE.CylinderGeometry(0.62,0.68,1.5,14),spDark,0,0.85,0,stove);
 const sdoor=add(tbox(0.55,0.62,0.08,1),spWinWarm,0,0.8,0.64,stove,{cast:false});sdoor.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.17,0.17,4.6,10),spIron,0,3.85,0,stove,{cast:false});
 crate(gQuest,4.75,DECK,1.15,0.95,-0.3);barrel(gQuest,-4.6,2.7,0.88);}
const spGroups={satellite:gSat,bunker:gBunker,console:gConsole,report:gReport,judged:gJudged,
radar:gRadar,phone:gPhone,dawn:gDawn,sunlight:gSun,questioned:gQuest};

const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;
