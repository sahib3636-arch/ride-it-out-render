
// ---- Poon Lim world ----
const seaMat2=toon({color:'#2f6f96'}),seaDeepMat=toon({color:'#265a7c'}),waveMat=toon({color:'#4a90b4'}),
 foamMat2=new THREE.MeshBasicMaterial({color:'#eef6f8',transparent:true,opacity:.85,fog:true,depthWrite:false}),
 hullMat=toon({color:'#33383e'}),hullRedMat=toon({color:'#8a3430'}),superMat=toon({color:'#e8e2d2'}),
 funnelMat=toon({color:'#22242a'}),subMat=toon({color:'#4a545c'}),subDarkMat=toon({color:'#343c42'}),
 canvasMat=toon({color:'#d87830'}),lifeMat=toon({color:'#e86428'}),tinMat=toon({color:'#b8b0a0'}),
 chocMat=toon({color:'#5a3420'}),biscuitMat=toon({color:'#d8a860'}),limeMat=toon({color:'#7ab648'}),
 bottleMat=toon({color:'#3a7a4a'}),goldMat2=toon({color:'#e8b838'}),ribbonMat=toon({color:'#2a4a8a'}),
 fishMat=toon({color:'#8ab8c8'}),fish2Mat=toon({color:'#5a8aa8'}),gullWhiteMat=toon({color:'#f4f6f8'}),
 gullGreyMat=toon({color:'#c8d0d8'}),beakMat=toon({color:'#e8a028'}),palmMat=toon({color:'#3f7a3a'}),
 sandMat2=texM(P.sand(26),20,8,'#e8d8a8'),coastMat=toon({color:'#4a8a4c'}),coast2Mat=toon({color:'#5a9a54'});
const wavesAll=[],foamsAll=[],gullsAll=[],flagsAll=[],raftsAll=[],smokesAll=[],motesAll2=[],rainsAll=[],dripsAll=[];
const sea=(p,col=seaMat2)=>{const m=ground(p,180,95,col,0,-30,DECK);
 for(let i=0;i<34;i++){const x=-16+((i*37)%100)/100*32,z=4.5-((i*53)%100)/100*26;
  if(Math.abs(x)<3.4&&z>-4&&z<4)continue;
  const w=add(new THREE.SphereGeometry(.9+(i%3)*.35,12,8),i%2?waveMat:seaDeepMat,x,DECK-.32,z,p,{cast:false});
  w.scale.set(1.7,.42,.8);w.userData={y0:DECK-.32,phase:i*1.37};wavesAll.push(w);}
 for(let i=0;i<26;i++){const x=-14+((i*41)%100)/100*28,z=5-((i*29)%100)/100*24;
  if(Math.abs(x)<3&&z>-3.5&&z<4)continue;
  const fm=add(new THREE.CylinderGeometry(.3+(i%3)*.16,.3+(i%3)*.16,.05,12),foamMat2,x,DECK+.06,z,p,{cast:false});
  fm.userData.ndSkip=true;fm.userData.x0=x;fm.userData.phase=i*.53;foamsAll.push(fm);}
 return m;};
const gull=(p,x,y,z,s=1,fly=true)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(.34,12,9),gullWhiteMat,0,0,0,g,{cast:false});body.scale.set(1.35,.75,.8);
 add(new THREE.SphereGeometry(.2,10,8),gullWhiteMat,.42,.18,0,g,{cast:false});
 const beak=add(new THREE.ConeGeometry(.07,.34,8),beakMat,.68,.14,0,g,{cast:false});beak.rotation.z=-Math.PI/2;
 add(new THREE.SphereGeometry(.045,7,6),pgDark,.5,.26,.15,g,{cast:false});
 const tail=add(tbox(.42,.05,.3,1),gullGreyMat,-.5,.05,0,g,{cast:false});tail.rotation.z=.25;
 const wings=[];
 for(const sd of[-1,1]){const wg=new THREE.Group();wg.position.set(-.05,.16,sd*.12);g.add(wg);
  const w=add(new THREE.SphereGeometry(.52,12,8),sd<0?gullGreyMat:gullWhiteMat,-.08,0,sd*.48,wg,{cast:false});w.scale.set(1.15,.09,.5);w.rotation.y=sd*.3;
  wg.userData.side=sd;wings.push(wg);}
 g.userData={wings,fly,x0:x,y0:y,phase:Math.abs(x)*1.3+z};gullsAll.push(g);return g;};
const flag=(p,x,y,z,col='#b8282b',s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const f=add(tbox(.95*s,.55*s,.04,1),toon({color:col}),.48*s,0,0,g,{cast:false});f.userData.ndSkip=false;
 flagsAll.push(g);return g;};
const supplies=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 // biscuit tin open with biscuits
 add(new THREE.CylinderGeometry(.42,.42,.5,16),tinMat,-.75,.25,.15,g);
 add(new THREE.CylinderGeometry(.44,.44,.07,16),pgRed,-.75,.53,.15,g,{cast:false});
 for(let i=0;i<4;i++){const b=add(new THREE.CylinderGeometry(.16,.16,.06,12),biscuitMat,-.92+i*.13,.58,.15+(i%2)*.08,g,{cast:false});b.rotation.z=.3;}
 // chocolate bars
 for(let i=0;i<3;i++){const c=add(tbox(.62,.09,.34,1),chocMat,.05,.08+i*.1,.42,g,{cast:false});c.rotation.y=.18-i*.12;
  for(let k=0;k<3;k++)add(tbox(.05,.03,.3,1),pgDark,-.18+k*.18,.14+i*.1,.42,g,{cast:false});}
 // water can
 add(new THREE.CylinderGeometry(.3,.34,.72,14),toon({color:'#6a7a72'}),.72,.36,.1,g);
 add(new THREE.CylinderGeometry(.12,.12,.16,10),pgIron,.72,.8,.1,g,{cast:false});
 const hd=add(new THREE.TorusGeometry(.24,.035,7,16,Math.PI),pgIron,.72,.72,.1,g,{cast:false});
 // lime juice bottle + limes
 add(new THREE.CylinderGeometry(.17,.19,.62,12),bottleMat,1.25,.31,.35,g);
 add(new THREE.CylinderGeometry(.07,.1,.26,10),bottleMat,1.25,.74,.35,g,{cast:false});
 add(new THREE.CylinderGeometry(.08,.08,.08,10),biscuitMat,1.25,.9,.35,g,{cast:false});
 for(const[lx,lz]of[[1.05,.72],[1.32,.78],[1.18,.6]])add(new THREE.SphereGeometry(.13,10,8),limeMat,lx,.12,lz,g,{cast:false});
 // milk cans + pemmican block
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(.15,.15,.34,12),tinMat,-.25+i*.34,.17,-.35,g,{cast:false});
 add(tbox(.55,.28,.4,1),toon({color:'#9a6a44'}),.75,.14,-.42,g,{cast:false});
 return g;};
const raft=(p,x,z,s=1,withSupplies=true)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 for(let i=0;i<6;i++){const log=add(new THREE.CylinderGeometry(.21,.21,3.5,10),i%2?pgWood:pgWoodD,0,.18,-1.15+i*.46,g);
  log.rotation.z=Math.PI/2;}
 for(const zz of[-1.32,1.32])add(tbox(3.6,.42,.14,1),pgWoodD,0,.42,zz,g);
 for(const xx of[-1.72,1.72])add(tbox(.14,.42,2.7,1),pgWoodD,xx,.42,0,g);
 for(const xx of[-1.6,1.6])for(const zz of[-1.2,1.2])add(tbox(.13,.85,.13,1),pgWoodD,xx,.65,zz,g,{cast:false});
 // rope coil, oar, bucket
 const coil=add(new THREE.TorusGeometry(.34,.09,8,20),toon({color:'#c8a878'}),-1.25,.48,.85,g,{cast:false});coil.rotation.x=Math.PI/2;
 const oar=new THREE.Group();oar.position.set(1.35,.5,.75);oar.rotation.z=.5;oar.rotation.y=.4;g.add(oar);
 add(new THREE.CylinderGeometry(.045,.045,1.9,8),pgWood,0,0,0,oar,{cast:false}).rotation.z=Math.PI/2;
 add(tbox(.55,.05,.3,1),pgWood,.95,0,0,oar,{cast:false});
 add(new THREE.CylinderGeometry(.24,.19,.42,12),tinMat,1.3,.6,-.85,g,{cast:false});
 if(withSupplies)supplies(g,.55,.42,-.55,.68);
 g.userData={x0:x,z0:z,s};raftsAll.push(g);return g;};
const ship=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const sh=new THREE.Shape();sh.moveTo(-5.4,.15);sh.lineTo(4.2,.15);sh.lineTo(5.6,1.15);sh.lineTo(5.35,1.95);sh.lineTo(-5.15,1.95);sh.lineTo(-5.55,1.0);sh.closePath();
 const hull=add(new THREE.ExtrudeGeometry(sh,{depth:2.6,bevelEnabled:false}),hullMat,0,0,-1.3,g);
 add(tbox(10.6,.32,2.75,2),hullRedMat,-.1,.32,0,g,{cast:false});
 add(tbox(10.7,.16,2.8,2),pgWood,-.05,2.02,0,g);
 for(let i=0;i<9;i++){const ph=add(new THREE.CylinderGeometry(.13,.13,.06,12),pgWin,-4.3+i*1.05,1.35,1.34,g,{cast:false});ph.rotation.x=Math.PI/2;ph.userData.ndSkip=true;}
 // superstructure + bridge + funnel
 add(tbox(3.4,1.5,2.3,2),superMat,-.6,2.85,0,g);
 add(tbox(2.2,1.1,2.0,2),superMat,-.5,4.1,0,g);
 for(let i=0;i<5;i++){const win=add(tbox(.34,.42,.06,1),pgWinDay,-1.85+i*.62,4.25,1.03,g,{cast:false});win.userData.ndSkip=true;}
 for(let i=0;i<4;i++){const win=add(tbox(.4,.5,.06,1),pgWinDay,-1.95+i*.85,2.95,1.18,g,{cast:false});win.userData.ndSkip=true;}
 const fun=add(new THREE.CylinderGeometry(.55,.62,2.3,16),funnelMat,-2.35,4.6,0,g);
 add(new THREE.CylinderGeometry(.57,.57,.45,16),hullRedMat,-2.35,5.45,0,g,{cast:false});
 // masts + rigging + cargo booms
 for(const mx of[-4.2,3.4]){add(new THREE.CylinderGeometry(.07,.1,5.2,8),pgWoodD,mx,4.6,0,g);
  add(tbox(1.5,.07,.07,1),pgWoodD,mx,6.2,0,g,{cast:false});
  strut([mx,7.1,0],[mx+(mx<0?-1.2:1.4),2.1,0],.022,pgDark,g);
  strut([mx,7.1,0],[-.5,4.6,0],.022,pgDark,g);}
 flag(g,3.4,7.15,0,'#b8282b',.9);
 // lifeboat on davits, crates, barrels, vents
 const lb=new THREE.Group();lb.position.set(1.55,3.35,1.05);g.add(lb);
 const lbh=add(new THREE.SphereGeometry(1,14,9),superMat,0,0,0,lb);lbh.scale.set(1.55,.42,.5);
 add(tbox(2.7,.14,.8,1),pgWood,0,.3,0,lb,{cast:false});
 for(const dx of[-1.2,1.2])strut([dx,.3,0],[dx,1.15,-.35],.035,pgIron,lb);
 crate(g,-4.35,2.1,.75,.8,.2);crate(g,4.35,2.1,.7,.75,-.15);barrel(g,2.85,.85,.8,2.1);
 for(const vx of[-3.5,2.2]){add(new THREE.CylinderGeometry(.14,.14,1.15,10),superMat,vx,2.65,-.8,g,{cast:false});
  add(new THREE.SphereGeometry(.24,10,8),hullRedMat,vx,3.28,-.8,g,{cast:false});}
 const smoke=makeSmoke(g,[[-2.35,6.1,0,1.5],[-2.7,6.9,0,1.9],[-3.15,7.7,0,2.3]]);
 smokesAll.push(smoke);
 g.userData={x0:x,z0:z,s};return g;};
const submarine=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const hull=add(new THREE.CylinderGeometry(.78,.78,5.6,16),subMat,0,.45,0,g);hull.rotation.z=Math.PI/2;
 for(const sd of[-1,1]){const cap=add(new THREE.SphereGeometry(.78,14,10),subMat,sd*2.8,.45,0,g);cap.scale.set(.75,1,1);}
 add(tbox(5.2,.16,1.15,2),subDarkMat,0,1.18,0,g,{cast:false});
 // conning tower + periscope + rails
 add(tbox(1.35,1.05,.95,1),subDarkMat,-.55,1.72,0,g);
 add(tbox(1.5,.14,1.05,1),subMat,-.55,2.3,0,g,{cast:false});
 add(new THREE.CylinderGeometry(.055,.055,.95,8),pgIron,-.85,2.75,0,g,{cast:false});
 add(tbox(.42,.12,.12,1),pgIron,-.68,3.2,0,g,{cast:false});
 for(let i=0;i<7;i++)add(tbox(.05,.5,.05,1),pgIron,-2.4+i*.8,1.5,.52,g,{cast:false});
 add(tbox(5.0,.05,.05,1),pgIron,0,1.74,.52,g,{cast:false});
 // deck gun + bow planes
 add(new THREE.CylinderGeometry(.3,.36,.4,12),subDarkMat,1.45,1.42,0,g,{cast:false});
 const barrelGun=add(new THREE.CylinderGeometry(.07,.09,1.35,9),pgIron,1.95,1.72,0,g,{cast:false});barrelGun.rotation.z=Math.PI/2-.18;
 for(const sd of[-1,1]){const pl=add(tbox(.95,.08,.62,1),subDarkMat,2.55,.35,sd*.85,g,{cast:false});pl.rotation.x=sd*.2;}
 for(let i=0;i<6;i++){const ph=add(new THREE.CylinderGeometry(.09,.09,.05,10),pgDark,-2.1+i*.82,.72,.79,g,{cast:false});ph.rotation.x=Math.PI/2;}
 return g;};
const torpedo=(p)=>{const g=new THREE.Group();p.add(g);
 const body=add(new THREE.CylinderGeometry(.16,.16,1.25,12),toon({color:'#c8ccd2'}),0,0,0,g,{cast:false});body.rotation.z=Math.PI/2;
 const nose=add(new THREE.ConeGeometry(.16,.42,12),hullRedMat,.82,0,0,g,{cast:false});nose.rotation.z=-Math.PI/2;
 for(const sd of[-1,1])add(tbox(.3,.34,.04,1),pgIron,-.62,0,sd*.12,g,{cast:false});
 const wake=add(tbox(2.0,.05,.26,1),foamMat2,-1.6,0,0,g,{cast:false});wake.userData.ndSkip=true;
 const wake2=add(tbox(1.3,.04,.42,1),foamMat2,-1.25,-.02,0,g,{cast:false});wake2.userData.ndSkip=true;
 return g;};
const fish=(p,s=1,col=fishMat)=>{const g=new THREE.Group();g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(.42,14,10),col,0,0,0,g,{cast:false});body.scale.set(1.55,.72,.42);
 const tail=add(new THREE.ConeGeometry(.34,.55,4),col,-.78,0,0,g,{cast:false});tail.rotation.z=Math.PI/2;tail.scale.set(1,1,.28);
 const fin=add(new THREE.ConeGeometry(.2,.4,4),col,-.05,.34,0,g,{cast:false});fin.scale.z=.3;
 add(new THREE.SphereGeometry(.06,8,6),pgDark,.42,.12,.16,g,{cast:false});
 add(new THREE.SphereGeometry(.06,8,6),pgDark,.42,.12,-.16,g,{cast:false});
 return g;};
const palm=(p,x,z,s=1,y=DECK)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const trunk=add(new THREE.CylinderGeometry(.11,.19,3.4,8),pgTrunk,0,1.7,0,g);trunk.rotation.z=.12;
 const top=new THREE.Group();top.position.set(.42,3.45,0);g.add(top);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2;const fr=add(tbox(1.45,.06,.3,1),palmMat,Math.cos(a)*.65,.12-Math.abs(Math.sin(a))*.08,Math.sin(a)*.65,top,{cast:false});
  fr.rotation.y=-a;fr.rotation.z=-.62;}
 for(let i=0;i<3;i++)add(new THREE.SphereGeometry(.14,9,7),toon({color:'#6a4a2a'}),.15*(i-1),-.18,.12*(i%2),top,{cast:false});
 bareTrees.push(top);return g;};
const interior2=(p)=>{ground(p,14,16,pgWood,0,0,DECK);
 add(tbox(14,6.4,.35,2),pgWall2,0,DECK+3.2,-5.0,p);
 for(const sd of[-1,1])add(tbox(.35,6.4,14,2),pgWall,sd*6.2,DECK+3.2,.4,p);
 add(tbox(14,.3,15,2),pgCream,0,DECK+6.25,.2,p,{cast:false});
 for(const bx of[-3.8,3.8])add(tbox(.3,.36,14,1),pgWoodD,bx,DECK+5.98,.2,p,{cast:false});
 const rug=add(new THREE.PlaneGeometry(8,5),texM(P.rugPattern(40),2,1),0,DECK+.03,1.6,p,{cast:false});rug.rotation.x=-Math.PI/2;
 // tall window + curtains
 add(tbox(2.5,3.6,.12,1),pgWoodD,-3.6,DECK+3.5,-4.8,p,{cast:false});
 const win=add(tbox(2.2,3.3,.06,1),pgWinDay,-3.6,DECK+3.5,-4.72,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(.09,3.3,.05,1),pgWoodD,-3.6,DECK+3.5,-4.66,p,{cast:false});
 add(tbox(2.2,.09,.05,1),pgWoodD,-3.6,DECK+3.5,-4.66,p,{cast:false});
 for(const sd of[-1,1])add(tbox(.62,3.7,.1,1),curtainMat,-3.6+sd*1.42,DECK+3.45,-4.62,p,{cast:false});
 // portraits, banners, columns
 for(const[px,py]of[[3.7,3.9],[.2,4.35]]){add(tbox(1.7,2.15,.1,1),frameGoldMat,px,DECK+py,-4.8,p,{cast:false});
  const pic=add(tbox(1.45,1.9,.05,1),toon({color:'#6a7a8a'}),px,DECK+py,-4.73,p,{cast:false});pic.userData.ndSkip=true;
  const ph2=add(new THREE.SphereGeometry(.34,12,9),toon({color:'#e8c8a0'}),px,DECK+py+.38,-4.68,p,{cast:false});ph2.scale.z=.3;
  add(tbox(.85,.95,.05,1),toon({color:'#3a3a4a'}),px,DECK+py-.48,-4.68,p,{cast:false});}
 for(const sd of[-1,1]){add(tbox(1.05,3.4,.09,1),curtainMat,sd*5.15,DECK+3.6,-4.78,p,{cast:false});
  add(tbox(1.05,.4,.1,1),goldMat2,sd*5.15,DECK+5.45,-4.76,p,{cast:false});
  add(new THREE.CylinderGeometry(.34,.4,5.6,14),pgMarble,sd*4.55,DECK+2.8,-2.6,p);
  add(tbox(.95,.35,.95,1),pgMarble,sd*4.55,DECK+5.75,-2.6,p,{cast:false});
  add(tbox(.95,.35,.95,1),pgMarble,sd*4.55,DECK+.18,-2.6,p,{cast:false});}
 // chandelier
 const ch=new THREE.Group();ch.position.set(0,DECK+5.15,-1.2);p.add(ch);
 add(new THREE.CylinderGeometry(.035,.035,1.0,7),brassMat,0,.55,0,ch,{cast:false});
 const ring=add(new THREE.TorusGeometry(.85,.06,8,28),brassMat,0,0,0,ch,{cast:false});ring.rotation.x=Math.PI/2;
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(new THREE.CylinderGeometry(.045,.045,.34,8),pgCream,Math.cos(a)*.85,.2,Math.sin(a)*.85,ch,{cast:false});
  const fl=add(new THREE.SphereGeometry(.075,8,6),pgWin,Math.cos(a)*.85,.45,Math.sin(a)*.85,ch,{cast:false});fl.userData.ndSkip=true;}
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.6,fog:false}),
  -2.5+i*.55,DECK+2.2+(i%3)*.7,-1.5+(i%4)*.8,p,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}
 return ch;};

// S1 hook — tiny raft, huge ocean
const gHook=grp(0,0);let raft1;
{sea(gHook);raft1=raft(gHook,.35,.1,1.05);
 for(const px of[-.95,.95])add(tbox(.11,.95,.11,1),pgWoodD,.95+px*.82,DECK+.62,1.62,gHook,{cast:false});
 wallSign('133 DAYS',2.05,.58,.95,DECK+1.12,1.68,gHook);
 gull(gHook,-3.4,DECK+4.6,-6,.9);gull(gHook,3.8,DECK+5.3,-8,.75);gull(gHook,1.8,DECK+6.2,-12,.6);
 barrel(gHook,-3.6,2.8,.85,DECK-.25);}
// S2 steward on Benlomond deck
const gSteward=grp(60,0);let tray2,flag2;
{sea(gSteward);
 ground(gSteward,17,11,pgWood,0,.6,DECK+.02);
 // rail across back + sides
 for(let i=0;i<13;i++)add(tbox(.09,1.05,.09,1),pgIron,-6+i,DECK+.55,-3.1,gSteward,{cast:false});
 for(const ry of[.62,1.05])add(tbox(12.4,.07,.07,1),pgWoodD,0,DECK+ry,-3.1,gSteward,{cast:false});
 // superstructure, funnel, mast, lifeboat behind rail
 add(tbox(4.6,2.6,2.2,2),superMat,2.7,DECK+1.3,-5.2,gSteward);
 add(tbox(3.2,1.5,2.0,2),superMat,2.6,DECK+3.3,-5.2,gSteward);
 for(let i=0;i<5;i++){const win=add(tbox(.42,.55,.06,1),pgWinDay,1.35+i*.68,DECK+3.45,-4.18,gSteward,{cast:false});win.userData.ndSkip=true;}
 for(let i=0;i<4;i++){const win=add(tbox(.5,.65,.06,1),pgWinDay,1.25+i*.95,DECK+1.55,-4.08,gSteward,{cast:false});win.userData.ndSkip=true;}
 add(tbox(.95,2.1,.1,1),pgWoodD,.85,DECK+1.05,-4.08,gSteward,{cast:false});
 add(new THREE.CylinderGeometry(.62,.7,3.4,16),funnelMat,-2.9,DECK+2.9,-5.4,gSteward);
 add(new THREE.CylinderGeometry(.64,.64,.55,16),hullRedMat,-2.9,DECK+4.35,-5.4,gSteward,{cast:false});
 add(new THREE.CylinderGeometry(.08,.12,6.4,8),pgWoodD,-4.7,DECK+3.2,-4.6,gSteward);
 add(tbox(1.9,.08,.08,1),pgWoodD,-4.7,DECK+5.4,-4.6,gSteward,{cast:false});
 strut([-4.7,DECK+6.35,-4.6],[-1.2,DECK+2.2,-3.4],.025,pgDark,gSteward);
 strut([-4.7,DECK+6.35,-4.6],[2.6,DECK+4.1,-5.0],.025,pgDark,gSteward);
 flag2=flag(gSteward,-4.7,DECK+6.15,-4.6,'#b8282b',1.05);
 const lb=new THREE.Group();lb.position.set(4.55,DECK+2.15,-3.85);gSteward.add(lb);
 const lbh=add(new THREE.SphereGeometry(1,14,9),superMat,0,0,0,lb);lbh.scale.set(1.5,.42,.5);
 add(tbox(2.6,.14,.8,1),pgWood,0,.3,0,lb,{cast:false});
 for(const dx of[-1.15,1.15])strut([dx,.3,0],[dx,1.25,-.4],.04,pgIron,lb);
 crate(gSteward,-3.35,DECK,3.7,1.05,.25);crate(gSteward,3.45,DECK,3.8,1.0,-.2);barrel(gSteward,-4.0,1.6,.95);barrel(gSteward,4.1,1.3,.9);
 const coil=add(new THREE.TorusGeometry(.48,.13,8,22),toon({color:'#c8a878'}),2.9,DECK+.14,2.6,gSteward,{cast:false});coil.rotation.x=Math.PI/2;
 for(const vx of[-1.9,1.7]){add(new THREE.CylinderGeometry(.15,.15,1.25,10),superMat,vx,DECK+.65,-2.35,gSteward,{cast:false});
  add(new THREE.SphereGeometry(.26,10,8),hullRedMat,vx,DECK+1.36,-2.35,gSteward,{cast:false});}
 const smoke=makeSmoke(gSteward,[[-2.9,DECK+5.0,-5.4,1.4],[-3.3,DECK+5.8,-5.4,1.8]]);smokesAll.push(smoke);
 gull(gSteward,-3.6,DECK+5.6,-9,.8);gull(gSteward,4.2,DECK+6.3,-11,.65);
 // tray (animated to follow Poon)
 tray2=new THREE.Group();tray2.scale.setScalar(.72);gSteward.add(tray2);
 add(new THREE.CylinderGeometry(.62,.55,.07,20),tinMat,0,0,0,tray2,{cast:false});
 add(new THREE.CylinderGeometry(.17,.13,.3,12),pgWhite,-.28,.18,0,tray2,{cast:false});
 add(new THREE.CylinderGeometry(.15,.11,.24,12),pgWhite,.22,.15,.14,tray2,{cast:false});
 add(new THREE.SphereGeometry(.2,12,8),toon({color:'#c8ccd2'}),.05,.16,-.22,tray2,{cast:false}).scale.y=.72;
 add(tbox(.34,.07,.24,1),biscuitMat,-.05,.08,.3,tray2,{cast:false});}
// S3 submarine + torpedoes
const gSub=grp(120,0);let sub3,ship3,torp3a,torp3b;
{sea(gSub);sub3=submarine(gSub,-1.95,1.2,.78);ship3=ship(gSub,2.3,-6.8,.58);
 torp3a=torpedo(gSub);torp3a.scale.setScalar(1.5);torp3b=torpedo(gSub);torp3b.scale.setScalar(1.5);
 for(const px of[-.75,.75])add(tbox(.12,1.45,.12,1),pgWoodD,px,DECK+.42,4.7,gSub,{cast:false});
 wallSign('23 NOV 1942',1.95,.52,0,DECK+1.28,4.8,gSub);
 gull(gSub,-3.8,DECK+5.4,-9,.8);gull(gSub,4.0,DECK+6.0,-12,.65);}
// S4 sinking (tasteful, no bodies)
const gSink=grp(180,0);let ship4,ring4;
{sea(gSink);ship4=ship(gSink,.4,-6.8,.85);
 raft(gSink,2.9,1.4,.8,false);
 barrel(gSink,-3.3,2.4,.9,DECK-.3);
 for(const[dx,dz,ry]of[[-2.6,.6,.5],[2.2,3.4,-.4],[-1.8,4.2,.9]]){const pl=add(tbox(1.7,.12,.42,1),pgWood,dx,DECK+.1,dz,gSink,{cast:false});pl.rotation.y=ry;}
 ring4=new THREE.Group();ring4.position.set(-.4,DECK+.18,2.6);gSink.add(ring4);
 const ring=add(new THREE.TorusGeometry(.78,.21,10,26),lifeMat,0,0,0,ring4,{cast:false});ring.rotation.x=Math.PI/2;
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;add(tbox(.34,.24,.3,1),pgWhite,Math.cos(a)*.78,.05,Math.sin(a)*.78,ring4,{cast:false});}
 gull(gSink,-3.9,DECK+5.2,-10,.75);gull(gSink,3.9,DECK+5.9,-12,.6);}
// S5 swim to raft / haul aboard
const gRaft=grp(0,60);let raft5,wake5;
{sea(gRaft);raft5=raft(gRaft,.8,.1,1.08);
 barrel(gRaft,-3.5,3.0,.85,DECK-.25);
 for(const[dx,dz,ry]of[[-2.9,.2,.6],[3.4,3.6,-.5]]){const pl=add(tbox(1.6,.12,.4,1),pgWood,dx,DECK+.1,dz,gRaft,{cast:false});pl.rotation.y=ry;}
 wake5=new THREE.Group();gRaft.add(wake5);
 for(let i=0;i<3;i++){const r=add(new THREE.TorusGeometry(.65+i*.34,.045,7,30),foamMat2,0,0,0,wake5,{cast:false});
  r.rotation.x=Math.PI/2;r.userData.ndSkip=true;r.userData.phase=i*.33;}
 gull(gRaft,-3.6,DECK+4.9,-7,.85);gull(gRaft,3.7,DECK+5.6,-9,.7);}
// S6 supplies close-up
const gSup=grp(60,60);let raft6;
{sea(gSup);raft6=raft(gSup,.45,.1,1.18);
 supplies(gSup,1.2,DECK+.55,1.35,.95);
 gull(gSup,-3.7,DECK+5.0,-8,.8);gull(gSup,3.8,DECK+5.7,-10,.65);}
// S7 fishing
const gFish=grp(120,60);let raft7,fishSmall,fishBig,line7,splash7;
{sea(gFish);raft7=raft(gFish,-.35,.0,1.1);
 line7=add(new THREE.CylinderGeometry(.018,.018,1,6),pgDark,0,0,0,gFish,{cast:false});
 fishSmall=fish(gFish,.7,fishMat);fishBig=fish(gFish,1.0,fish2Mat);
 splash7=new THREE.Group();splash7.position.set(1.85,DECK+.12,1.7);gFish.add(splash7);
 for(let i=0;i<3;i++){const r=add(new THREE.TorusGeometry(.45+i*.3,.04,7,28),foamMat2,0,0,0,splash7,{cast:false});
  r.rotation.x=Math.PI/2;r.userData.ndSkip=true;r.userData.phase=i*.33;}
 const caught=fish(gFish,.5,fishMat);caught.position.set(-1.55,DECK+.68,1.05);caught.rotation.z=.25;
 gull(gFish,-3.8,DECK+5.1,-8,.8);gull(gFish,3.9,DECK+5.8,-11,.62);}
// S8 seagull + rain canopy
const gRain=grp(180,60);let raft8,gull8,canopy8,cup8;
{sea(gRain,seaDeepMat);raft8=raft(gRain,-.25,.0,1.12);
 canopy8=new THREE.Group();canopy8.position.set(.75,DECK,.15);gRain.add(canopy8);
 for(const[px,pz,ph]of[[-1.05,-.95,2.15],[1.05,-.95,1.75],[-1.05,.95,2.15],[1.05,.95,1.75]])
  add(new THREE.CylinderGeometry(.045,.045,ph,8),pgWoodD,px,ph/2+.4,pz,canopy8,{cast:false});
 const canvasTop=add(tbox(2.35,.06,2.15,1),canvasMat,0,2.42,0,canopy8);canvasTop.rotation.z=-.17;
 add(tbox(2.35,.16,.06,1),lifeMat,0,2.28,1.08,canopy8,{cast:false}).rotation.z=-.17;
 // lifejacket hanging on pole
 const lj=new THREE.Group();lj.position.set(1.08,1.5,1.02);lj.scale.setScalar(.82);canopy8.add(lj);
 add(tbox(.52,.72,.16,1),lifeMat,0,0,0,lj,{cast:false});
 add(tbox(.56,.14,.18,1),pgWhite,0,.08,0,lj,{cast:false});
 cup8=new THREE.Group();cup8.position.set(1.72,DECK+.5,1.5);gRain.add(cup8);
 add(new THREE.CylinderGeometry(.3,.23,.48,14),tinMat,0,.24,0,cup8,{cast:false});
 add(new THREE.CylinderGeometry(.27,.27,.05,14),toon({color:'#7ab8d8'}),0,.47,0,cup8,{cast:false});
 for(let i=0;i<4;i++){const d=add(new THREE.SphereGeometry(.055,8,6),
  new THREE.MeshBasicMaterial({color:'#bfe0f2',transparent:true,opacity:.9,fog:false}),1.72,DECK+2.1,1.5,gRain,{cast:false});
  d.userData.ndSkip=true;d.userData.phase=i*.25;dripsAll.push(d);}
 for(let i=0;i<7;i++){const rp=new THREE.Mesh(new THREE.PlaneGeometry(7.5,7.5),rainMat());
  rp.position.set(-3.6+i*1.2,DECK+3.6,-1.2+(i%3)*1.5);rp.userData.ndSkip=true;rp.userData.phase=i*.17;
  gRain.add(rp);rainsAll.push(rp);}
 gull8=gull(gRain,3.2,DECK+4.8,-1,.9);
 const gullSit=gull(gRain,-1.55,DECK+.78,1.15,.75,false);gullSit.rotation.y=.5;}
// S9 Brazilian fishing boat rescue
const gRescue=grp(0,120);let raft9,boat9;
{sea(gRescue);
 // green coast: sand strip, hills, palms
 ground(gRescue,90,7,sandMat2,0,-16.5,DECK+.12);
 hill(gRescue,-13,-24,13,7,coastMat);hill(gRescue,2,-26,15,8.5,coast2Mat);hill(gRescue,15,-24,12,6.5,coastMat);
 for(const[px,pz,ps]of[[-7.5,-14.5,1.55],[-4.8,-15.2,1.3],[5.2,-14.8,1.5],[8.1,-15.4,1.25],[.8,-15.6,1.35]])palm(gRescue,px,pz,ps,DECK+.15);
 raft9=raft(gRescue,-2.05,.9,.95);
 boat9=new THREE.Group();boat9.position.set(1.35,DECK,-.9);gRescue.add(boat9);
 const bsh=new THREE.Shape();bsh.moveTo(-2.9,.1);bsh.lineTo(2.2,.1);bsh.lineTo(3.15,1.0);bsh.lineTo(2.95,1.45);bsh.lineTo(-2.65,1.45);bsh.lineTo(-3.05,.85);bsh.closePath();
 add(new THREE.ExtrudeGeometry(bsh,{depth:1.9,bevelEnabled:false}),toon({color:'#7a4a2e'}),0,0,-.95,boat9);
 add(tbox(5.9,.18,2.05,2),pgWood,0,1.5,0,boat9);
 add(tbox(5.7,.3,1.95,2),toon({color:'#3a7a6a'}),-.05,.42,0,boat9,{cast:false});
 add(tbox(1.7,1.25,1.55,1),superMat,-1.75,2.2,0,boat9);
 const broof=add(tbox(1.95,.14,1.8,1),hullRedMat,-1.75,2.9,0,boat9,{cast:false});broof.rotation.z=.06;
 for(let i=0;i<2;i++){const win=add(tbox(.42,.5,.06,1),pgWinDay,-2.15+i*.8,2.35,.8,boat9,{cast:false});win.userData.ndSkip=true;}
 add(new THREE.CylinderGeometry(.06,.09,4.6,8),pgWoodD,.75,3.7,0,boat9);
 strut([.75,5.95,0],[2.85,1.65,0],.022,pgDark,boat9);
 strut([.75,5.95,0],[-2.5,2.95,0],.022,pgDark,boat9);
 flag(boat9,.75,5.8,0,'#3a9a4a',.95);
 // net draped, crates, barrels, coiled rope, fish baskets
 const net=add(tbox(1.5,1.05,.06,1),toon({color:'#c8b898'}),2.15,1.05,1.02,boat9,{cast:false});net.rotation.z=.12;
 for(let i=0;i<4;i++)add(tbox(1.5,.045,.03,1),pgDark,2.15,.68+i*.26,1.07,boat9,{cast:false});
 crate(boat9,2.55,1.59,-.55,.72,.2);barrel(boat9,-2.65,.62,.75,1.59);
 const coil=add(new THREE.TorusGeometry(.4,.11,8,20),toon({color:'#c8a878'}),1.65,1.68,-.55,boat9,{cast:false});coil.rotation.x=Math.PI/2;
 raftsAll.push(boat9);boat9.userData={x0:1.35,z0:-.9,s:1};
 for(const px of[-.8,.8])add(tbox(.12,1.5,.12,1),pgWoodD,px,DECK+.45,4.8,gRescue,{cast:false});
 wallSign('5 APR 1943',1.9,.54,0,DECK+1.3,4.9,gRescue);
 gull(gRescue,-4.0,DECK+5.3,-9,.8);gull(gRescue,4.2,DECK+6.0,-11,.65);}
// S10 medal palace
const gMedal=grp(60,120);let medal10,spark10;
{interior2(gMedal);
 // throne chair right, side table with cushion centre
 add(tbox(1.15,.16,1.05,1),curtainMat,3.15,DECK+.78,-2.7,gMedal);
 add(tbox(1.15,2.3,.16,1),curtainMat,3.15,DECK+1.9,-3.18,gMedal);
 add(tbox(1.35,.32,.2,1),goldMat2,3.15,DECK+3.15,-3.18,gMedal,{cast:false});
 add(new THREE.SphereGeometry(.2,12,9),goldMat2,3.15,DECK+3.48,-3.18,gMedal,{cast:false});
 for(const lx of[-.45,.45])for(const lz of[-.4,.4])add(tbox(.11,.78,.11,1),pgWoodD,3.15+lx,DECK+.39,-2.7+lz,gMedal,{cast:false});
 add(tbox(1.25,.12,.95,1),pgWoodD,.15,DECK+.92,1.15,gMedal);
 for(const lx of[-.5,.5])for(const lz of[-.35,.35])add(tbox(.1,.92,.1,1),pgWoodD,.15+lx,DECK+.46,1.15+lz,gMedal,{cast:false});
 const cushion=add(new THREE.SphereGeometry(.48,14,10),curtainMat,.15,DECK+1.06,1.15,gMedal,{cast:false});cushion.scale.set(1.15,.38,.85);
 // medal: gold disc + ribbon (animated cushion -> chest)
 medal10=new THREE.Group();gMedal.add(medal10);
 const disc=add(new THREE.CylinderGeometry(.155,.155,.06,24),goldMat2,0,0,0,medal10,{cast:false});disc.rotation.x=Math.PI/2;
 const discIn=add(new THREE.CylinderGeometry(.105,.105,.075,24),toon({color:'#c8922a'}),0,0,0,medal10,{cast:false});discIn.rotation.x=Math.PI/2;
 add(new THREE.SphereGeometry(.045,10,8),pgRed,0,0,.05,medal10,{cast:false});
 const rib=add(tbox(.18,.26,.04,1),ribbonMat,0,.24,-.02,medal10,{cast:false});
 add(tbox(.18,.08,.045,1),goldMat2,0,.41,-.02,medal10,{cast:false});
 spark10=[];
 for(let i=0;i<8;i++){const sp=add(new THREE.SphereGeometry(.045,7,6),
  new THREE.MeshBasicMaterial({color:'#ffe89a',transparent:true,opacity:0,fog:false}),0,0,0,gMedal,{cast:false});
  sp.userData.ndSkip=true;sp.userData.phase=i*.79;spark10.push(sp);}
 crate(gMedal,-3.9,DECK,2.6,.8,.2);
 const vase=add(new THREE.CylinderGeometry(.17,.25,.58,10),toon({color:'#7a4a6a'}),-3.7,DECK+1.2,-2.3,gMedal,{cast:false});
 add(tbox(1.0,.12,.85,1),pgWood,-3.7,DECK+.88,-2.3,gMedal);
 for(let i=0;i<5;i++)add(new THREE.SphereGeometry(.1,8,6),toon({color:'#e8a8b8'}),-3.88+i*.09,DECK+1.66+(i%2)*.13,-2.3,gMedal,{cast:false});}
const pgGroups={hook:gHook,steward:gSteward,sub:gSub,sinking:gSink,raft:gRaft,supplies:gSup,fishing:gFish,rain:gRain,rescue:gRescue,medal:gMedal};

// unused in this short; kept so renderFrame helmetState() has a target
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;

