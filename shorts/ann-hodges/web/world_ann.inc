// ---- Ann Hodges world ----
const ahWall=texM(P.plaster(8,36),3,2,'#e6d2ac'),ahWall2=texM(P.plaster(18,30),3,2,'#d8c09a'),
 ahFloor=texM(P.planks(1),4,3,'#9a7448'),ahWood=toon({color:'#7a5230'}),ahWoodD=toon({color:'#54381e'}),
 ahCouch=toon({color:'#7a4a5a'}),ahCouch2=toon({color:'#8a5a6a'}),ahCream=toon({color:'#f0e4c4'}),
 ahRock=toon({color:'#4a423c'}),ahRockL=toon({color:'#6a6058'}),ahBrick=texM(P.brickWall(41),2,2,'#b8a090'),
 ahGrass=texM(P.grass(6),26,26,'#8aa860'),ahDirt=texM(P.dirt(7),8,18,'#c0a070'),
 ahHouse=texM(P.plaster(8,36),3,2,'#e8dcc0'),ahRoof=texM(P.roof(9),3,2,'#7a4a3a'),
 ahGlass=new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:0.18,fog:true,depthWrite:false,side:THREE.DoubleSide}),
 ahGlow=new THREE.MeshBasicMaterial({color:'#ffb060',transparent:true,opacity:.85,fog:false,depthWrite:false}),
 ahFire=new THREE.MeshBasicMaterial({color:'#ff8a30',transparent:true,opacity:.9,fog:false,depthWrite:false}),
 ahBruise=toon({color:'#7a4a8a'}),ahMoney=toon({color:'#7ab86a'}),ahPaper=toon({color:'#f4efe2'});
const smokesAll=[],motesAll2=[],curtainsAll=[],birdsAll=[],leavesAll=[],flamesAll=[],glowsAll=[];
const meteorite=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const m=add(new THREE.DodecahedronGeometry(.34,0),ahRock,0,0,0,g);m.scale.set(1.15,.85,.9);m.rotation.set(.5,.8,.3);
 for(const[px,py,pz,pr]of[[.16,.14,.24,.09],[-.18,.05,.26,.07],[.02,-.16,.25,.08],[-.08,.22,.18,.06]])
  add(new THREE.SphereGeometry(pr,9,7),ahRockL,px,py,pz,g,{cast:false});
 return g;};
const radio=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(1.05,1.65,.55,1),ahWood,0,.92,0,g);
 add(tbox(1.18,.12,.66,1),ahWoodD,0,1.8,0,g,{cast:false});
 add(tbox(1.18,.14,.66,1),ahWoodD,0,.07,0,g,{cast:false});
 for(const lx of[-.42,.42])add(tbox(.1,.18,.1,1),ahWoodD,lx,-.02,.18,g,{cast:false});
 // speaker grille: arched panel + vertical slats
 add(tbox(.78,.85,.06,1),toon({color:'#c8a878'}),0,1.28,.3,g,{cast:false});
 for(let i=0;i<6;i++)add(tbox(.055,.8,.04,1),ahWoodD,-.3+i*.12,1.28,.34,g,{cast:false});
 const arch=add(new THREE.CylinderGeometry(.39,.39,.05,20,1,false,0,Math.PI),toon({color:'#c8a878'}),0,1.7,.3,g,{cast:false});arch.rotation.x=Math.PI/2;arch.rotation.z=0;
 // glowing dial + knobs
 const dial=add(tbox(.62,.2,.05,1),ahGlow.clone(),0,.68,.31,g,{cast:false});dial.userData.ndSkip=true;glowsAll.push(dial);
 for(const kx of[-.28,0,.28]){const k=add(new THREE.CylinderGeometry(.075,.075,.07,14),ahWoodD,kx,.38,.32,g,{cast:false});k.rotation.x=Math.PI/2;}
 strut([.35,1.85,0],[1.05,2.9,-.15],.018,pgIron,g);
 add(new THREE.SphereGeometry(.045,8,6),pgIron,1.05,2.9,-.15,g,{cast:false});
 return g;};
const couch=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(3.3,.55,1.25,1),ahCouch,0,.42,0,g);
 add(tbox(3.3,1.05,.32,1),ahCouch2,0,1.05,-.52,g);
 for(const sd of[-1,1]){add(tbox(.42,.85,1.25,1),ahCouch,sd*1.62,.78,0,g);
  const arm=add(new THREE.CylinderGeometry(.21,.21,1.25,12),ahCouch2,sd*1.62,1.22,0,g,{cast:false});arm.rotation.x=Math.PI/2;}
 for(const cx of[-.82,.82])add(tbox(1.5,.22,1.05,1),ahCouch2,cx,.78,.05,g,{cast:false});
 for(const lx of[-1.45,1.45])for(const lz of[-.45,.45])add(tbox(.12,.18,.12,1),ahWoodD,lx,.09,lz,g,{cast:false});
 // cushions
 for(const[cx,col]of[[-1.15,'#c8a24a'],[1.18,'#5a7a6a']]){const c=add(tbox(.55,.55,.16,1),toon({color:col}),cx,1.05,-.3,g,{cast:false});c.rotation.z=cx<0?.18:-.15;}
 return g;};
const quilts=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 const cols=['#b85a6a','#e8dcc0','#5a7a9a','#c8a24a','#7a9a5a','#d88a5a'];
 for(let r=0;r<2;r++)for(let i=0;i<5;i++){
  const q=add(tbox(.52,.13,.62,1),toon({color:cols[(i+r*3)%6]}),-.55+i*.53,.98+r*.1,.12-r*.18,g,{cast:false});
  q.rotation.z=(i%2?.04:-.03);q.rotation.x=r?-.12:.05;}
 const drape=add(tbox(2.75,.4,.1,1),toon({color:'#a84a5a'}),.5,.6,.48,g,{cast:false});drape.rotation.x=.08;
 for(let i=0;i<5;i++)add(tbox(.5,.36,.04,1),toon({color:cols[(i+2)%6]}),-.55+i*.53,.6,.54,g,{cast:false});
 return g;};
const interior=(p,{hole=false,fire=true}={})=>{
 ground(p,15,16,ahFloor,0,0,DECK);
 add(tbox(15,6.6,.35,2),ahWall,0,DECK+3.3,-5.0,p);
 for(const sd of[-1,1])add(tbox(.35,6.6,15,2),ahWall2,sd*6.4,DECK+3.3,.3,p);
 add(tbox(15,.3,16,2),ahCream,0,DECK+6.45,.2,p,{cast:false});
 for(const bx of[-4,4])add(tbox(.32,.38,15,1),ahWoodD,bx,DECK+6.12,.2,p,{cast:false});
 if(hole){const h=add(new THREE.CylinderGeometry(.85,.85,.08,18),pgDark,.7,DECK+6.28,-.6,p,{cast:false});h.userData.ndSkip=true;
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2,pl=add(tbox(.85,.07,.22,1),ahWood,.7+Math.cos(a)*.95,DECK+6.18-Math.abs(Math.sin(a))*.12,-.6+Math.sin(a)*.8,p,{cast:false});
   pl.rotation.set(Math.sin(a)*.5,a,Math.cos(a)*.45);}}
 const rug=add(new THREE.PlaneGeometry(7.5,4.6),texM(P.rugPattern(40),2,1),0,DECK+.03,1.7,p,{cast:false});rug.rotation.x=-Math.PI/2;
 // window left-back with curtains
 add(tbox(2.3,3.2,.12,1),ahWoodD,-3.7,DECK+3.6,-4.8,p,{cast:false});
 const win=add(tbox(2.0,2.9,.06,1),pgWinDay,-3.7,DECK+3.6,-4.72,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(.09,2.9,.05,1),ahWoodD,-3.7,DECK+3.6,-4.66,p,{cast:false});
 add(tbox(2.0,.09,.05,1),ahWoodD,-3.7,DECK+3.6,-4.66,p,{cast:false});
 for(const sd of[-1,1]){const cur=new THREE.Group();cur.position.set(-3.7+sd*1.28,DECK+5.25,-4.6);p.add(cur);
  add(tbox(.58,3.3,.09,1),toon({color:'#8a5a6a'}),0,-1.65,0,cur,{cast:false});
  add(tbox(.58,.35,.1,1),toon({color:'#c8a24a'}),0,-.2,0,cur,{cast:false});
  cur.userData.phase=sd;curtainsAll.push(cur);}
 // fireplace + chimney breast right-back
 add(tbox(2.2,6.3,.7,2),ahBrick,3.9,DECK+3.15,-4.65,p);
 add(tbox(1.25,1.35,.18,1),pgDark,3.9,DECK+.75,-4.25,p,{cast:false});
 add(tbox(2.5,.18,.95,1),ahWoodD,3.9,DECK+1.62,-4.55,p,{cast:false});
 for(let i=0;i<3;i++){const log=add(new THREE.CylinderGeometry(.09,.09,.85,8),ahWoodD,3.9,DECK+.22+i*.13,-4.18,p,{cast:false});log.rotation.z=Math.PI/2;log.rotation.y=i*.3-.3;}
 if(fire)for(let i=0;i<4;i++){const fl=add(new THREE.ConeGeometry(.17-i*.02,.62,9),ahFire.clone(),3.68+i*.15,DECK+.55,-4.15,p,{cast:false});
  fl.userData.ndSkip=true;fl.userData.phase=i*1.4;flamesAll.push(fl);}
 // mantel clock (no numerals), vase, framed pictures
 add(tbox(.62,.5,.14,1),ahWoodD,3.35,DECK+2.0,-4.5,p,{cast:false});
 const face=add(new THREE.CylinderGeometry(.19,.19,.05,20),ahCream,3.35,DECK+2.02,-4.4,p,{cast:false});face.rotation.x=Math.PI/2;
 strut([3.35,DECK+2.02,-4.36],[3.35,DECK+2.16,-4.36],.018,pgDark,p);
 strut([3.35,DECK+2.02,-4.36],[3.46,DECK+1.97,-4.36],.018,pgDark,p);
 add(new THREE.CylinderGeometry(.13,.19,.45,10),toon({color:'#5a7a8a'}),4.55,DECK+1.95,-4.55,p,{cast:false});
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.09,8,6),toon({color:'#e8a8b8'}),4.42+i*.09,DECK+2.28+(i%2)*.1,-4.55,p,{cast:false});
 for(const[px,py,col]of[[.1,4.15,'#7a9ab8'],[1.75,3.9,'#a8b87a']]){
  add(tbox(1.25,1.55,.1,1),frameGoldMat,px,DECK+py,-4.8,p,{cast:false});
  add(tbox(1.05,1.35,.05,1),toon({color:col}),px,DECK+py,-4.73,p,{cast:false});
  const sun2=add(new THREE.SphereGeometry(.2,12,9),toon({color:'#f2d24a'}),px+.25,DECK+py+.35,-4.68,p,{cast:false});sun2.scale.z=.25;
  const hill2=add(new THREE.SphereGeometry(.48,12,9),toon({color:'#5a8a4a'}),px-.15,DECK+py-.5,-4.68,p,{cast:false});hill2.scale.set(1.05,.34,.25);}
 // door back-left, bookshelf right wall, plant, side table + lamp
 add(tbox(1.05,2.5,.12,1),ahWoodD,-5.6,DECK+1.25,-4.8,p,{cast:false});
 add(new THREE.SphereGeometry(.06,8,6),brassMat,-5.25,DECK+1.25,-4.7,p,{cast:false});
 const shelf=new THREE.Group();shelf.position.set(5.9,DECK,-1.6);shelf.rotation.y=-.35;p.add(shelf);
 add(tbox(1.5,2.6,.4,1),ahWoodD,0,1.3,0,shelf);
 const bookCols=['#b84a4a','#4a6ab8','#5a9a5a','#c8a24a','#8a5aa8','#d87a4a'];
 for(let sh=0;sh<3;sh++){add(tbox(1.34,.07,.44,1),ahWood,0,.55+sh*.75,.02,shelf,{cast:false});
  for(let i=0;i<7;i++)add(tbox(.13,.52,.3,1),toon({color:bookCols[(i+sh*2)%6]}),-.55+i*.18,.85+sh*.75,.05,shelf,{cast:false});}
 add(new THREE.CylinderGeometry(.3,.24,.5,12),toon({color:'#a85a3a'}),-5.5,DECK+.25,1.8,p,{cast:false});
 for(let i=0;i<6;i++){const lf=add(new THREE.ConeGeometry(.13,.85,7),leafMat,-5.5+Math.sin(i*2.1)*.24,DECK+.85,1.8+Math.cos(i*2.1)*.24,p,{cast:false});
  lf.rotation.set(Math.cos(i)*.45,0,Math.sin(i)*.45);}
 add(tbox(1.0,.1,.8,1),ahWood,3.15,DECK+.78,1.35,p);
 for(const lx of[-.4,.4])for(const lz of[-.3,.3])add(tbox(.09,.78,.09,1),ahWoodD,3.15+lx,DECK+.39,1.35+lz,p,{cast:false});
 add(new THREE.CylinderGeometry(.05,.09,.62,9),brassMat,3.15,DECK+1.14,1.35,p,{cast:false});
 const shade=add(new THREE.CylinderGeometry(.26,.38,.45,14,1,true),toon({color:'#e8c88a'}),3.15,DECK+1.62,1.35,p,{cast:false});
 const bulb=add(new THREE.SphereGeometry(.13,10,8),ahGlow.clone(),3.15,DECK+1.55,1.35,p,{cast:false});bulb.userData.ndSkip=true;glowsAll.push(bulb);
 // pendant lamp (swings gently)
 const pend=new THREE.Group();pend.position.set(0,DECK+6.3,-1.4);p.add(pend);
 add(new THREE.CylinderGeometry(.03,.03,1.0,7),pgIron,0,-.5,0,pend,{cast:false});
 add(new THREE.CylinderGeometry(.18,.42,.4,14,1,true),toon({color:'#5a7a6a'}),0,-1.15,0,pend,{cast:false});
 const pb=add(new THREE.SphereGeometry(.12,10,8),ahGlow.clone(),0,-1.28,0,pend,{cast:false});pb.userData.ndSkip=true;glowsAll.push(pb);
 curtainsAll.push(pend);pend.userData.phase=3;
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.55,fog:false}),
  -3+i*.65,DECK+2.0+(i%3)*.8,-1.5+(i%4)*.9,p,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}
 return p;};
const exterior=(p,{hole=false}={})=>{
 ground(p,90,70,ahGrass,0,-18,DECK);
 ground(p,3.2,26,ahDirt,0,2,DECK+.02);
 hill(p,-16,-30,15,8,pgHill);hill(p,4,-33,17,9.5,pgHillF);hill(p,18,-29,13,7,pgHill);
 // house with porch
 const h=new THREE.Group();h.position.set(0,DECK,-3.6);p.add(h);
 add(tbox(7.4,3.5,3.6,2),ahHouse,0,1.75,0,h);
 gableRoof(7.9,1.9,4.1,ahRoof,0,3.5,0,h,ahHouse);
 add(tbox(.62,1.7,.62,1),ahBrick,2.55,4.9,-.4,h,{cast:false});
 add(tbox(.78,.18,.78,1),pgRockD,2.55,5.8,-.4,h,{cast:false});
 if(hole){const hd=add(new THREE.CylinderGeometry(.8,.8,.09,18),pgDark,-.9,4.62,1.05,h,{cast:false});
  hd.rotation.x=.42;hd.userData.ndSkip=true;
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2,pl=add(tbox(.8,.07,.2,1),ahWood,-.9+Math.cos(a)*.9,4.55+Math.sin(a)*.22,1.15+Math.sin(a)*.55,h,{cast:false});
   pl.rotation.set(.4+Math.sin(a)*.4,a,Math.cos(a)*.5);}}
 // porch: deck, posts, roof, steps, rail
 add(tbox(7.6,.22,2.0,2),pgWood,0,.18,2.75,h);
 for(const px of[-3.5,-1.2,1.2,3.5])add(tbox(.16,2.55,.16,1),ahWoodD,px,1.5,3.62,h,{cast:false});
 const proof=add(tbox(7.9,.14,2.3,1),ahRoof,0,2.86,2.8,h);proof.rotation.x=.14;
 for(const sd of[-1,1]){add(tbox(2.1,.08,.08,1),ahWoodD,sd*2.35,.95,3.62,h,{cast:false});
  for(let i=0;i<5;i++)add(tbox(.06,.62,.06,1),ahWoodD,sd*(1.45+i*.45),.62,3.62,h,{cast:false});}
 for(let i=0;i<3;i++)add(tbox(1.7,.14,.42,1),pgWood,0,.3-i*.13,3.95+i*.4,h,{cast:false});
 // door + windows with shutters/curtains
 add(tbox(1.05,2.35,.12,1),toon({color:'#5a6a7a'}),0,1.42,1.86,h);
 add(tbox(.62,.72,.06,1),pgWinDay,0,1.95,1.94,h,{cast:false}).userData.ndSkip=true;
 add(new THREE.SphereGeometry(.06,8,6),brassMat,.38,1.35,1.96,h,{cast:false});
 for(const wx of[-2.45,2.45]){add(tbox(1.25,1.45,.1,1),ahWoodD,wx,1.95,1.84,h,{cast:false});
  const win=add(tbox(1.05,1.25,.06,1),pgWinDay,wx,1.95,1.9,h,{cast:false});win.userData.ndSkip=true;
  add(tbox(.07,1.25,.05,1),ahWoodD,wx,1.95,1.95,h,{cast:false});
  add(tbox(1.05,.07,.05,1),ahWoodD,wx,1.95,1.95,h,{cast:false});
  for(const sd of[-1,1])add(tbox(.34,1.45,.07,1),toon({color:'#5a7a5a'}),wx+sd*.82,1.95,1.86,h,{cast:false});
  add(tbox(1.35,.16,.3,1),ahWood,wx,1.12,1.95,h,{cast:false});
  for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.09,8,6),toon({color:i%2?'#e86a8a':'#f2d24a'}),wx-.45+i*.3,1.28,2.0,h,{cast:false});}
 const gw=add(new THREE.CylinderGeometry(.36,.36,.08,18),pgWinDay,0,4.25,2.08,h,{cast:false});gw.rotation.x=Math.PI/2;gw.userData.ndSkip=true;
 // porch chair, plant pots, hanging plant
 add(tbox(.72,.1,.65,1),ahWood,-2.9,.72,2.9,h,{cast:false});
 add(tbox(.72,.95,.1,1),ahWood,-2.9,1.2,2.6,h,{cast:false});
 for(const lx of[-.3,.3])for(const lz of[-.25,.25])add(tbox(.08,.72,.08,1),ahWoodD,-2.9+lx,.36,2.9+lz,h,{cast:false});
 for(const px of[-3.3,3.3]){add(new THREE.CylinderGeometry(.26,.2,.42,11),toon({color:'#a85a3a'}),px,.5,3.35,h,{cast:false});
  for(let i=0;i<5;i++)add(new THREE.SphereGeometry(.15,9,7),leafMat,px+Math.sin(i*2.4)*.17,.82+(i%2)*.1,3.35+Math.cos(i*2.4)*.17,h,{cast:false});}
 // trees, bushes, fence, mailbox, power pole, car
 leafy(p,-6.3,-4.5,1.25);leafy(p,6.6,-5.2,1.1);pine(p,-8.6,-8,1.35);pine(p,8.9,-8.5,1.2);leafy(p,-5.2,-10,1.0);
 for(const[bx,bz,br]of[[-4.4,-.6,.62],[4.5,-.7,.58],[-3.9,2.2,.48],[4.1,2.4,.52],[-6.8,.8,.7],[7.0,.6,.66]]){
  const b=add(new THREE.SphereGeometry(br,12,9),leafMat,bx,DECK+br*.72,bz,p,{cast:false});b.scale.y=.78;
  for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.07,7,6),toon({color:'#e86a8a'}),bx+Math.sin(i*2.7)*br*.7,DECK+br*.95,bz+br*.55,p,{cast:false});}
 fence(p,-5.6,3.4,5.5,.25);fence(p,5.7,3.4,5.5,-.25);
 add(tbox(.12,1.05,.12,1),ahWoodD,-2.35,DECK+.52,5.6,p,{cast:false});
 add(tbox(.72,.42,.45,1),toon({color:'#4a6a8a'}),-2.35,DECK+1.22,5.6,p,{cast:false});
 const mbTop=add(new THREE.CylinderGeometry(.23,.23,.72,12,1,false,0,Math.PI),toon({color:'#5a7a9a'}),-2.35,DECK+1.43,5.6,p,{cast:false});
 mbTop.rotation.z=Math.PI/2;mbTop.rotation.y=Math.PI/2;
 add(tbox(.05,.34,.05,1),pgRed,-1.95,DECK+1.35,5.82,p,{cast:false});
 add(tbox(.2,.13,.04,1),pgRed,-1.86,DECK+1.5,5.82,p,{cast:false});
 add(new THREE.CylinderGeometry(.11,.15,6.4,9),ahWoodD,6.9,DECK+3.2,1.2,p,{cast:false});
 add(tbox(1.7,.12,.12,1),ahWoodD,6.9,DECK+5.85,1.2,p,{cast:false});
 strut([6.15,DECK+5.85,1.2],[2.6,DECK+5.1,-2.2],.02,pgDark,p);
 strut([7.65,DECK+5.85,1.2],[10.5,DECK+5.6,-3],.02,pgDark,p);
 // 1950s car right
 const car=new THREE.Group();car.position.set(5.15,DECK,4.9);car.rotation.y=-.32;p.add(car);
 const carBody=add(new THREE.SphereGeometry(1,16,12),toon({color:'#4a7a8a'}),0,.62,0,car);carBody.scale.set(1.85,.52,.78);
 add(tbox(1.75,.62,1.28,1),toon({color:'#5a8a9a'}),-.12,1.12,0,car);
 for(const wx of[-.62,.38]){const win=add(tbox(.78,.46,.05,1),pgWinDay,wx,1.16,.66,car,{cast:false});win.userData.ndSkip=true;}
 for(const[wx,wz]of[[-1.2,.72],[1.2,.72],[-1.2,-.72],[1.2,-.72]]){
  const wh=add(new THREE.CylinderGeometry(.36,.36,.2,18),pgDark,wx,.36,wz,car,{cast:false});wh.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.16,.16,.22,14),toon({color:'#d8d8d0'}),wx,.36,wz,car,{cast:false});hub.rotation.x=Math.PI/2;}
 for(const sd of[-1,1])add(new THREE.SphereGeometry(.11,10,8),pgWin,1.82,.72,sd*.42,car,{cast:false}).userData.ndSkip=true;
 add(tbox(.14,.16,1.15,1),toon({color:'#c8ccd2'}),1.9,.42,0,car,{cast:false});
 flowers(p,16,5.2);tufts(p,22,6.5,3);
 for(const[bx,by,bz,bs]of[[-4.2,7.6,-9,.85],[3.8,8.3,-11,.7],[.5,9.0,-14,.6]]){
  const bd=bird(p,bx,DECK+by,bz,bs);bd.userData={x0:bx,y0:DECK+by,phase:bx};birdsAll.push(bd);}
 const smoke=makeSmoke(p,[[2.55,DECK+6.15,-4.0,1.0],[2.3,DECK+6.9,-4.0,1.35],[2.0,DECK+7.7,-4.0,1.7]]);
 smokesAll.push(smoke);
 return h;};
const tableSet=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(2.7,.14,1.35,1),ahWood,0,.98,0,g);
 add(tbox(2.85,.08,1.5,1),ahWoodD,0,1.08,0,g,{cast:false});
 for(const lx of[-1.2,1.2])for(const lz of[-.52,.52])add(tbox(.12,.98,.12,1),ahWoodD,lx,.49,lz,g,{cast:false});
 for(const[cx,ry]of[[-1.75,.5],[1.75,-.5],[0,0]]){
  const ch=new THREE.Group();ch.position.set(cx,0,ry?0:-1.05);ch.rotation.y=ry;g.add(ch);
  add(tbox(.68,.1,.62,1),ahWood,0,.62,0,ch,{cast:false});
  add(tbox(.68,.95,.09,1),ahWood,0,1.12,-.28,ch,{cast:false});
  for(const lx of[-.28,.28])for(const lz of[-.24,.24])add(tbox(.08,.62,.08,1),ahWoodD,lx,.31,lz,ch,{cast:false});}
 return g;};

// S1 nap
const gNap=grp(0,0);let quilt1;
{interior(gNap);couch(gNap,-.35,-.05);quilt1=quilts(gNap,-.35,.35);radio(gNap,1.92,.65);
 add(tbox(.85,.5,.6,1),ahWood,2.15,DECK+.25,1.15,gNap,{cast:false});
 add(tbox(.7,.12,.5,1),toon({color:'#8a4a5a'}),2.15,DECK+.56,1.15,gNap,{cast:false});}
// S2 fireball exterior
const gFire=grp(60,0);let fireball2,trail2,debris2=[];
{exterior(gFire,{hole:true});
 for(const px of[-.85,.85])add(tbox(.12,1.5,.12,1),ahWoodD,px,DECK+.45,5.15,gFire,{cast:false});
 wallSign('30 NOV 1954',2.1,.56,0,DECK+1.32,5.25,gFire);
 fireball2=new THREE.Group();gFire.add(fireball2);
 const core=add(new THREE.SphereGeometry(.42,16,12),new THREE.MeshBasicMaterial({color:'#fff2c8',fog:false}),0,0,0,fireball2,{cast:false});core.userData.ndSkip=true;
 const mid=add(new THREE.SphereGeometry(.62,16,12),new THREE.MeshBasicMaterial({color:'#ff9a30',transparent:true,opacity:.75,fog:false,depthWrite:false}),0,0,0,fireball2,{cast:false});mid.userData.ndSkip=true;
 const rockCore=add(new THREE.DodecahedronGeometry(.3,0),ahRock,0,0,.18,fireball2,{cast:false});rockCore.rotation.set(.5,.8,.3);
 trail2=new THREE.Group();gFire.add(trail2);
 for(let i=0;i<9;i++){const t=add(new THREE.SphereGeometry(.5-i*.035,12,9),
  new THREE.MeshBasicMaterial({color:i<3?'#ff8a30':'#c8b8a8',transparent:true,opacity:.62-i*.055,fog:false,depthWrite:false}),
  0,0,0,trail2,{cast:false});t.userData.ndSkip=true;t.userData.i=i;}
 for(let i=0;i<12;i++){const d=add(new THREE.DodecahedronGeometry(.09+(i%3)*.045,0),i%2?ahWood:ahRockL,0,0,0,gFire,{cast:false});
  d.userData={a:i/12*Math.PI*2,sp:.7+(i%4)*.28};debris2.push(d);}
 const dust=makeSmoke(gFire,[[-.9,DECK+5.3,-2.4,1.3],[-.5,DECK+6.0,-2.4,1.7]]);smokesAll.push(dust);}
// S3 chimney thought
const gChim=grp(120,0);let dust3=[];
{interior(gChim,{hole:true});couch(gChim,-.2,-1.5);radio(gChim,-3.15,-.7);
 const dust=makeSmoke(gChim,[[.2,DECK+4.6,-1.2,1.7],[1.1,DECK+3.9,-.7,1.4],[-.7,DECK+4.0,-.8,1.3],[.6,DECK+3.2,-.2,1.1]]);
 smokesAll.push(dust);
 for(let i=0;i<16;i++){const d=add(new THREE.SphereGeometry(.045+(i%3)*.02,7,6),
  new THREE.MeshBasicMaterial({color:'#e8dcc4',transparent:true,opacity:.8,fog:false}),
  -.8+((i*37)%100)/100*2.6,DECK+5.4,-1+((i*53)%100)/100*1.4,gChim,{cast:false});
  d.userData.ndSkip=true;d.userData={x0:d.position.x,z0:d.position.z,phase:(i*.17)%1};dust3.push(d);}
 for(let i=0;i<6;i++){const pl=add(tbox(.75,.08,.24,1),ahWood,-1.2+i*.48,DECK+.08,.9+(i%3)*.55,gChim,{cast:false});pl.rotation.y=i*.65;}}
// S4 bounce
const gBounce=grp(180,0);let rock4,quilt4;
{interior(gBounce,{hole:true});couch(gBounce,-.35,-.05);quilt4=quilts(gBounce,-.35,.35);radio(gBounce,1.92,.65);
 rock4=meteorite(gBounce,1.92,DECK+2.1,.65,1.05);
 const dust=makeSmoke(gBounce,[[.5,DECK+4.8,-1.0,1.4],[1.2,DECK+4.0,-.5,1.1]]);smokesAll.push(dust);}
// S5 bruise stand/walk
const gBruise=grp(0,60);let bruise5;
{interior(gBruise,{hole:true});couch(gBruise,-.6,-2.1);quilts(gBruise,-.6,-1.7);radio(gBruise,-3.6,-.9);
 meteorite(gBruise,2.5,DECK+.32,1.55,.95);
 bruise5=add(new THREE.SphereGeometry(.17,14,10),ahBruise,0,0,0,gBruise,{cast:false});
 bruise5.scale.set(.8,1.15,.25);bruise5.userData.ndSkip=true;
 const bruiseIn=add(new THREE.SphereGeometry(.12,12,9),toon({color:'#9a6aaa'}),0,.04,.05,bruise5,{cast:false});
 bruiseIn.scale.set(.8,1.2,.3);}
// S6 crowds
const gCrowds=grp(60,60);
{exterior(gCrowds,{hole:true});
 // porch bunting (animated via curtainsAll rotation)
 for(let i=0;i<7;i++){const bt=new THREE.Group();bt.position.set(-3+i,DECK+2.72,-.75);gCrowds.add(bt);
  const tri=new THREE.Shape();tri.moveTo(-.3,0);tri.lineTo(.3,0);tri.lineTo(0,-.55);tri.closePath();
  const m=new THREE.Mesh(new THREE.ShapeGeometry(tri),toon({color:['#b84a4a','#f2d24a','#4a7ab8','#5a9a5a'][i%4]}));
  m.castShadow=false;bt.add(m);bt.userData.phase=i*.7;curtainsAll.push(bt);}
 meteorite(gCrowds,-1.9,DECK+.62,-.55,.9);
 add(tbox(.8,.62,.7,1),ahWood,-1.9,DECK+.31,-.55,gCrowds,{cast:false});}
// S7 landlady claims
const gLand=grp(120,60);
{exterior(gLand,{hole:true});
 add(tbox(1.05,.78,.85,1),ahWood,-.55,DECK+.39,.95,gLand);
 meteorite(gLand,-.55,DECK+1.08,.95,1.05);
 add(tbox(.72,.06,.52,1),ahPaper,.25,DECK+.82,1.15,gLand,{cast:false}).rotation.y=.3;
 crate(gLand,3.3,DECK,2.6,.85,.25);barrel(gLand,-3.5,2.4,.9);}
// S8 settle $500
const gSettle=grp(180,60);let money8;
{interior(gSettle);couch(gSettle,-.4,-2.6);radio(gSettle,-3.7,-1.1);
 const tbl=tableSet(gSettle,0,1.05);
 meteorite(gSettle,1.05,DECK+1.38,1.0,.8);
 for(const[px,pz,ry]of[[-.75,1.25,.25],[.15,.82,-.18],[.72,1.38,.4]]){
  const pp=add(tbox(.68,.035,.5,1),ahPaper,px,DECK+1.16,pz,gSettle,{cast:false});pp.rotation.y=ry;
  for(let i=0;i<3;i++)add(tbox(.5,.012,.045,1),toon({color:'#8a8a92'}),px,DECK+1.19,pz-.13+i*.13,gSettle,{cast:false}).rotation.y=ry;}
 money8=new THREE.Group();money8.position.set(-.15,DECK+1.18,1.28);gSettle.add(money8);
 for(let i=0;i<5;i++){const bill=add(tbox(.72,.045,.36,1),i%2?ahMoney:toon({color:'#9ac88a'}),0,i*.05,0,money8,{cast:false});bill.rotation.y=(i-2)*.07;}
 add(tbox(.16,.3,.4,1),toon({color:'#c8a24a'}),0,.1,0,money8,{cast:false});
 wallSign('$500',1.0,.42,.35,DECK+1.52,1.86,gSettle);}
// S9 alone porch
const gAlone=grp(0,120);let leaves9=[];
{exterior(gAlone,{hole:true});
 add(tbox(1.0,.74,.82,1),ahWood,.78,DECK+.37,.55,gAlone);
 meteorite(gAlone,.78,DECK+1.04,.55,1.05);
 const chair=new THREE.Group();chair.position.set(-2.35,DECK,1.5);chair.rotation.y=.45;gAlone.add(chair);
 add(tbox(.72,.1,.65,1),ahWood,0,.62,0,chair,{cast:false});
 add(tbox(.72,.95,.1,1),ahWood,0,1.1,-.28,chair,{cast:false});
 for(const lx of[-.3,.3])for(const lz of[-.25,.25])add(tbox(.08,.62,.08,1),ahWoodD,lx,.31,lz,chair,{cast:false});
 for(let i=0;i<14;i++){const lf=add(new THREE.ConeGeometry(.11,.3,6),toon({color:['#c87a3a','#d8a84a','#a85a3a'][i%3]}),
  -4+((i*41)%100)/100*8,DECK+.25,2.5+((i*29)%100)/100*3,gAlone,{cast:false});
  lf.rotation.set(i,i*1.3,0);lf.userData={x0:lf.position.x,z0:lf.position.z,phase:i*.63};leaves9.push(lf);}}
// S10 museum
const gMuseum=grp(60,120);let spark10=[];
{ground(gMuseum,15,16,pgMarble,0,0,DECK);
 add(tbox(15,6.6,.35,2),texM(P.plaster(18,30),3,2,'#cbb894'),0,DECK+3.3,-5.0,gMuseum);
 for(const sd of[-1,1])add(tbox(.35,6.6,15,2),ahWall2,sd*6.4,DECK+3.3,.3,gMuseum);
 add(tbox(15,.3,16,2),ahCream,0,DECK+6.45,.2,gMuseum,{cast:false});
 for(const bx of[-4,4])add(tbox(.32,.38,15,1),ahWoodD,bx,DECK+6.12,.2,gMuseum,{cast:false});
 const rug=add(new THREE.PlaneGeometry(6.5,4.2),texM(P.rugPattern(40),2,1),0,DECK+.03,1.2,gMuseum,{cast:false});rug.rotation.x=-Math.PI/2;
 for(const sd of[-1,1]){add(new THREE.CylinderGeometry(.36,.42,5.7,16),pgMarble,sd*4.6,DECK+2.85,-2.7,gMuseum);
  add(tbox(1.0,.36,1.0,1),pgMarble,sd*4.6,DECK+5.85,-2.7,gMuseum,{cast:false});
  add(tbox(1.0,.36,1.0,1),pgMarble,sd*4.6,DECK+.18,-2.7,gMuseum,{cast:false});
  add(tbox(1.05,3.5,.09,1),curtainMat,sd*5.3,DECK+3.7,-4.78,gMuseum,{cast:false});
  add(tbox(1.05,.42,.1,1),goldMat,sd*5.3,DECK+5.55,-4.76,gMuseum,{cast:false});}
 for(const[px,col]of[[-2.9,'#7a9ab8'],[2.9,'#a8b87a']]){
  add(tbox(1.7,2.2,.1,1),frameGoldMat,px,DECK+3.95,-4.8,gMuseum,{cast:false});
  add(tbox(1.45,1.95,.05,1),toon({color:col}),px,DECK+3.95,-4.73,gMuseum,{cast:false});
  const orb=add(new THREE.SphereGeometry(.34,14,10),toon({color:'#e8e0cc'}),px,DECK+4.25,-4.66,gMuseum,{cast:false});orb.scale.z=.28;
  const arc=add(new THREE.TorusGeometry(.58,.045,8,28),goldMat,px,DECK+4.25,-4.64,gMuseum,{cast:false});arc.rotation.x=.5;arc.scale.y=.55;}
 // side pedestals with other exhibits (vase, fossil shell)
 for(const sd of[-1,1]){add(tbox(.95,1.25,.95,1),pgMarble,sd*3.55,DECK+.62,.7,gMuseum);
  add(tbox(1.1,.14,1.1,1),ahWoodD,sd*3.55,DECK+1.32,.7,gMuseum,{cast:false});}
 add(new THREE.CylinderGeometry(.22,.34,.72,14),toon({color:'#7a4a6a'}),-3.55,DECK+1.75,.7,gMuseum,{cast:false});
 const shell=add(new THREE.SphereGeometry(.36,16,12),toon({color:'#e8d8b8'}),3.55,DECK+1.68,.7,gMuseum,{cast:false});shell.scale.set(1,.72,.55);
 for(let i=0;i<4;i++){const rib=add(new THREE.TorusGeometry(.3-i*.045,.028,7,22),toon({color:'#c8b090'}),3.55,DECK+1.68,.92,gMuseum,{cast:false});rib.scale.y=.72;}
 // central pedestal + glass case + meteorite + label
 add(tbox(1.55,1.45,1.25,1),pgMarble,0,DECK+.72,.35,gMuseum);
 add(tbox(1.75,.16,1.45,1),ahWoodD,0,DECK+1.52,.35,gMuseum,{cast:false});
 add(tbox(1.35,.18,1.05,1),curtainMat,0,DECK+1.68,.35,gMuseum,{cast:false});
 meteorite(gMuseum,0,DECK+2.08,.35,1.25);
 const glass=add(tbox(1.5,1.25,1.2,1),ahGlass,0,DECK+2.22,.35,gMuseum,{cast:false});glass.userData.ndSkip=true;
 for(const ex of[-.75,.75])for(const ez of[-.25,.95])add(tbox(.06,1.25,.06,1),brassMat,ex,DECK+2.22,ez,gMuseum,{cast:false});
 add(tbox(1.56,.07,1.26,1),brassMat,0,DECK+2.87,.35,gMuseum,{cast:false});
 wallSign('ANN HODGES',1.65,.5,0,DECK+1.02,1.02,gMuseum);
 // bench, rope barrier, spotlights
 add(tbox(2.6,.14,.75,1),ahWood,0,DECK+.62,3.35,gMuseum);
 for(const lx of[-1.1,1.1])add(tbox(.12,.62,.6,1),ahWoodD,lx,DECK+.31,3.35,gMuseum,{cast:false});
 for(const px of[-2.1,2.1]){add(new THREE.CylinderGeometry(.05,.07,1.0,10),brassMat,px,DECK+.5,2.15,gMuseum,{cast:false});
  add(new THREE.SphereGeometry(.1,10,8),goldMat,px,DECK+1.05,2.15,gMuseum,{cast:false});}
 strut([-2.1,DECK+1.0,2.15],[0,DECK+.78,2.3],.035,curtainMat,gMuseum);
 strut([0,DECK+.78,2.3],[2.1,DECK+1.0,2.15],.035,curtainMat,gMuseum);
 for(const sx of[-1.6,0,1.6]){add(new THREE.CylinderGeometry(.09,.14,.34,11),pgIron,sx,DECK+5.85,-.4,gMuseum,{cast:false}).rotation.x=.7;
  const beam=add(new THREE.ConeGeometry(.85,3.4,18,1,true),
   new THREE.MeshBasicMaterial({color:'#ffe8b8',transparent:true,opacity:.13,fog:false,depthWrite:false,side:THREE.DoubleSide}),
   sx*.55,DECK+4.15,0,gMuseum,{cast:false});beam.userData.ndSkip=true;beam.rotation.z=sx*.14;}
 for(let i=0;i<9;i++){const sp=add(new THREE.SphereGeometry(.05,7,6),
  new THREE.MeshBasicMaterial({color:'#ffe89a',transparent:true,opacity:.7,fog:false}),0,0,0,gMuseum,{cast:false});
  sp.userData.ndSkip=true;sp.userData.phase=i*.7;spark10.push(sp);}
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.55,fog:false}),
  -3+i*.65,DECK+2.4+(i%3)*.8,-1+(i%4)*.8,gMuseum,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}}
const pgGroups={nap:gNap,fireball:gFire,chimney:gChim,bounce:gBounce,bruise:gBruise,crowds:gCrowds,landlady:gLand,settle:gSettle,alone:gAlone,museum:gMuseum};
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;

