// ---- Hiroo Onoda world ----
// Lubang Island 1944-1974. 8 shots, 80-word VO. Stations 60-grid:
// hook(0,0) arrival(60,0) leaflet(120,0) food(180,0) alone(0,60) suzuki(60,60)
// refusal(120,60) relief(180,60). Diegetic text: years 1944/1972/1974 only.
const hoGrass=texM(P.grass(6),26,26,'#7aa653'),hoGrassD=texM(P.grass(6),26,26,'#55763c'),
hoDirt=texM(P.dirt(7),14,14,'#8a6f4a'),hoSand=texM(P.sand(26),24,24,'#e6d29c'),
hoThatch=texM(P.thatch(64),2,2),hoPlank=texM(P.planks(1),2,2,'#9a7a52'),
hoPlankD=texM(P.planks(1),2,2,'#6e5236'),hoStone=texM(P.stone(4),3,2,'#a89a80'),
hoTrunk=toon({color:'#5a4230'}),hoTrunkD=toon({color:'#42301f'}),
hoLeaf=toon({color:'#3f7a34'}),hoLeaf2=toon({color:'#579544'}),hoLeaf3=toon({color:'#2e5f2c'}),
hoLeaf4=toon({color:'#74aa4c'}),hoBush=toon({color:'#4a8438'}),
hoHill=toon({color:'#4c7a3e'}),hoHillF=toon({color:'#6b9a58'}),
hoSea=toon({color:'#2e7aa8'}),hoSeaD=toon({color:'#22648e'}),
hoFoam=new THREE.MeshBasicMaterial({color:'#f2f8f2',transparent:true,opacity:.85,fog:true,depthWrite:false}),
hoCream=toon({color:'#f0e6cc'}),hoWhite=toon({color:'#f6f2e6'}),
hoDark=toon({color:'#2b2620'}),hoIron=toon({color:'#4a4a4e'}),
hoBanana=toon({color:'#e8c93a'}),hoCoco=toon({color:'#6a4a2c'}),
hoRice=toon({color:'#e8ddc2'}),hoPot=toon({color:'#3c3c40'}),
hoWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
hoDyn={leaflets:[],flames:{},smoke:{},boat:null,waves:[],birds:[],signs:[]};
// palm: leaning segmented trunk + frond crown (sways via bareTrees)
const hoPalm=(p,x,z,s=1,lean=0.18)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 let px=0,py=0;
 for(let i=0;i<5;i++){const seg=add(new THREE.CylinderGeometry(0.13*s,0.17*s,1.25*s,7),hoTrunk,px,py+0.6*s,0,g);
  seg.rotation.z=lean;px+=Math.sin(lean)*1.2*s;py+=Math.cos(lean)*1.2*s;}
 const crown=new THREE.Group();crown.position.set(px,py+0.15*s,0);g.add(crown);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;
  const fr=add(new THREE.SphereGeometry(1.35*s,9,7),i%2?hoLeaf2:hoLeaf4,Math.cos(a)*1.15*s,0.32*s-Math.abs(Math.sin(a))*0.15*s,Math.sin(a)*1.15*s,crown,{cast:false});
  fr.scale.set(1,0.16,0.34);fr.rotation.y=-a;fr.rotation.z=Math.cos(a)*-0.38;}
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(0.17*s,8,7),hoCoco,Math.sin(i*1.7)*0.3*s,-0.18*s,Math.cos(i*1.7)*0.3*s,crown,{cast:false});
 bareTrees.push(crown);return g;};
// broad jungle tree: tall trunk, buttress roots, layered canopy blobs
const hoTree=(p,x,z,s=1,mat=hoLeaf)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.2*s,0.38*s,4.6*s,8),hoTrunk,0,2.3*s,0,g);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;
  const root=add(tbox(0.16*s,1.5*s,0.7*s,1),hoTrunkD,Math.cos(a)*0.42*s,0.55*s,Math.sin(a)*0.42*s,g,{cast:false});
  root.rotation.y=-a;root.rotation.z=Math.cos(a)*0.35;}
 const sway=new THREE.Group();sway.position.set(0,4.4*s,0);g.add(sway);
 const blobs=[[0,1.3,0,2.2,mat],[1.4,0.7,0.4,1.5,hoLeaf2],[-1.3,0.8,-0.4,1.6,hoLeaf3],
  [0.3,2.5,-0.5,1.4,hoLeaf4],[-0.6,0.4,1.0,1.2,mat],[0.9,1.9,0.7,1.1,hoLeaf2]];
 for(const[bx,by,bz,br,bm]of blobs){const b=add(new THREE.SphereGeometry(br*s,11,9),bm,bx*s,by*s,bz*s,sway,{cast:false});b.scale.y=0.82;}
 // hanging vines
 for(let i=0;i<3;i++){const vx=(i-1)*1.1*s;
  strut([vx,0.6*s,0.5*s],[vx+0.2*s,-1.7*s,0.6*s],0.035*s,hoLeaf3,sway);
}
 bareTrees.push(sway);return g;};
// undergrowth: bushes, ferns, grass tufts, rocks, fallen log, flowers
const hoUnder=(p,seed=1,spread=9)=>{
 for(let i=0;i<14;i++){const x=Math.sin(i*12.9+seed*3)*spread,z=-2.5-Math.abs(Math.cos(i*7.7+seed))*6.5;
  if(Math.abs(x)<3.4&&z>-4.5)continue;
  const b=add(new THREE.SphereGeometry(0.55+(i%3)*0.22,9,7),i%2?hoBush:hoLeaf3,x,DECK+0.42,z,p,{cast:false});b.scale.y=0.72;}
 for(let i=0;i<16;i++){const x=Math.sin(i*9.1+seed)*spread*0.95,z=1.8-Math.abs(Math.cos(i*5.3+seed*2))*7;
  if(Math.abs(x)<2.6&&z>-2)continue;
  const fern=add(new THREE.ConeGeometry(0.42,0.85,7),i%2?hoLeaf2:hoLeaf4,x,DECK+0.4,z,p,{cast:false});fern.scale.z=0.6;}
 tufts(p,12,spread,seed);
 for(let i=0;i<8;i++){const fx=Math.sin(i*9.3+seed)*spread*0.8,fz=-3.5-Math.abs(Math.cos(i*5.1+seed))*4;
  add(new THREE.SphereGeometry(0.07,7,6),toon({color:['#e86a8a','#f2d24a','#ffffff','#c96ad8'][i%4]}),fx,DECK+0.24,fz,p,{cast:false});
  add(new THREE.CylinderGeometry(0.018,0.018,0.24,5),hoLeaf3,fx,DECK+0.12,fz,p,{cast:false});}
 for(let i=0;i<6;i++)rock(p,Math.sin(i*8.4+seed)*spread*0.85,DECK+0.18,-1-i*1.15,0.32+(i%3)*0.14,hoStone);
 const log=add(new THREE.CylinderGeometry(0.3,0.36,4.4,9),hoTrunkD,-spread*0.62,DECK+0.3,-3.4,p);
 log.rotation.z=Math.PI/2;log.rotation.y=0.35;
 add(new THREE.SphereGeometry(0.5,8,6),hoBush,-spread*0.62+1.6,DECK+0.55,-3.1,p,{cast:false}).scale.y=0.6;};
// complete jungle station: ground, clearing, hills, layered trees, canopy frame
const hoJungle=(p,seed=1,clearMat=hoDirt)=>{
 ground(p,90,70,hoGrass,0,-12,DECK-0.02);
 const cl=ground(p,17,15,clearMat,0,-1.5,DECK);cl.receiveShadow=true;
 hill(p,-16,-30,20,11,hoHillF);hill(p,15,-34,24,13,hoHill);hill(p,0,-44,30,15,hoHillF);
 for(const[x,z,s]of[[-11,-13,1.5],[-6,-15,1.7],[0,-16,1.6],[6,-15,1.75],[11,-13,1.5],[-14,-7,1.3],[14,-7,1.35]])
  hoTree(p,x,z,s,x%2?hoLeaf:hoLeaf3);
 for(const[x,z,s,l]of[[-8.5,-6,1.15,0.22],[8.5,-6.5,1.2,-0.2],[-12,-2,1.0,0.3],[12.5,-1,1.05,-0.28]])
  hoPalm(p,x,z,s,l);
 hoTree(p,-7.5,-4.5,1.05);hoTree(p,7.8,-5,1.1,hoLeaf3);
 // overhead canopy framing the top corners (never centre-frame)
 for(const sx of[-1,1])for(let i=0;i<3;i++){
  const b=add(new THREE.SphereGeometry(2.3-i*0.4,10,8),i%2?hoLeaf3:hoLeaf,sx*(6.8-i*0.7),DECK+8.6+i*0.5,-3.5-i,p,{cast:false});
  b.scale.y=0.62;bareTrees.push(b);}
 hoUnder(p,seed);
 // dirt path into the trees
 const path=ground(p,2.2,13,hoDirt,2.8,-6,DECK+0.015);path.rotation.z=0.12;
 return p;};
// bamboo hut on stilts: walls, thatch roof, doorway, warm window, ladder, props
const hoHut=(p,x,z,ry=0.25,s=1)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;g.scale.setScalar(s);p.add(g);
 for(const[lx,lz]of[[-1.7,-1.2],[1.7,-1.2],[-1.7,1.2],[1.7,1.2]])
  add(new THREE.CylinderGeometry(0.11,0.13,1.1,7),hoTrunkD,lx,0.55,lz,g);
 add(tbox(4.0,0.18,3.0,1),hoPlankD,0,1.15,0,g); // floor
 add(tbox(4.0,2.3,0.22,2),hoPlank,0,2.35,-1.4,g); // back wall
 add(tbox(0.22,2.3,3.0,2),hoPlank,-1.95,2.35,0,g);
 add(tbox(0.22,2.3,3.0,2),hoPlank,1.95,2.35,0,g);
 add(tbox(1.25,2.3,0.22,2),hoPlank,-1.38,2.35,1.4,g); // front wall left of door
 add(tbox(1.05,2.3,0.22,2),hoPlank,1.48,2.35,1.4,g); // front wall right
 add(tbox(1.45,0.55,0.22,1),hoPlank,0.1,3.25,1.4,g); // lintel
 add(tbox(1.3,2.05,0.1,1),hoDark,0.1,2.2,1.32,g,{cast:false}); // dark doorway
 const win=add(tbox(0.85,0.85,0.08,1),hoWarm,1.48,2.65,1.53,g,{cast:false});win.userData.ndSkip=true;
 add(tbox(0.07,0.85,0.05,1),hoTrunkD,1.48,2.65,1.58,g,{cast:false});
 add(tbox(0.85,0.07,0.05,1),hoTrunkD,1.48,2.65,1.58,g,{cast:false});
 gableRoof(4.9,1.55,3.9,hoThatch,0,3.5,0,g,hoPlank);
 // porch, ladder, hanging bananas, firewood, water jar
 add(tbox(2.6,0.14,1.1,1),hoPlankD,0.1,1.18,1.95,g);
 for(let i=0;i<4;i++)add(tbox(0.85,0.08,0.3,1),hoPlankD,0.1,0.25+i*0.3,2.75-i*0.16,g,{cast:false});
 for(const sx of[-0.42,0.62])strut([sx,0.05,2.95],[sx,1.25,2.3],0.05,hoTrunkD,g);
 for(let i=0;i<4;i++){const fw=add(new THREE.CylinderGeometry(0.11,0.11,1.1,7),hoTrunk,2.5,0.16+(i>1?0.24:0),0.9+(i%2)*0.26,g,{cast:false});
  fw.rotation.x=Math.PI/2;}
 const jar=add(new THREE.SphereGeometry(0.42,11,9),toon({color:'#8a5a3a'}),-2.45,0.42,1.5,g);jar.scale.y=1.1;
 add(new THREE.CylinderGeometry(0.2,0.26,0.25,10),toon({color:'#75492e'}),-2.45,0.92,1.5,g,{cast:false});
 return g;};
// campfire: stone ring, logs, dynamic flames + smoke, cooking pot on tripod
const hoFire=(p,x,z,id,s=1)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.85*s,0.95*s,0.12,14),hoDark,0,0.06,0,g,{cast:false});
 for(let i=0;i<9;i++){const a=i*Math.PI*2/9;
  rock(g,Math.cos(a)*0.85*s,0.16,Math.sin(a)*0.85*s,0.2*s,hoStone);}
 for(let i=0;i<4;i++){const lg=add(new THREE.CylinderGeometry(0.09*s,0.11*s,1.15*s,7),hoTrunkD,0,0.2,0,g,{cast:false});
  lg.rotation.z=Math.PI/2.3;lg.rotation.y=i*Math.PI/4;}
 for(const a of[0.4,2.5,4.6])strut([Math.cos(a)*0.95*s,0,Math.sin(a)*0.95*s],[0,1.75*s,0],0.045*s,hoTrunkD,g);
 const pot=add(new THREE.CylinderGeometry(0.42*s,0.34*s,0.5*s,13),hoPot,0,1.05*s,0,g);
 add(new THREE.CylinderGeometry(0.44*s,0.44*s,0.08,13),hoIron,0,1.33*s,0,g,{cast:false});
 strut([0,1.75*s,0],[0,1.32*s,0],0.03,hoIron,g);
 hoDyn.flames[id]=makeFlames(p,[[x,DECK+0.18,z,1.15*s],[x-0.4*s,DECK+0.15,z+0.25*s,0.75*s],[x+0.42*s,DECK+0.15,z-0.2*s,0.7*s]]);
 hoDyn.smoke[id]=makeSmoke(p,[[x,DECK+2.6*s,z,2.4*s],[x+0.7*s,DECK+4.3*s,z-0.5,3.0*s]]);
 // log benches + kettle + enamel mugs
 for(const[bx,bz,ry]of[[-1.9,0.9,0.5],[1.95,0.8,-0.45],[0,-2.0,0]]){
  const bench=add(new THREE.CylinderGeometry(0.26,0.3,2.3,9),hoTrunk,bx,0.28,bz,g);bench.rotation.z=Math.PI/2;bench.rotation.y=ry;}
 add(new THREE.SphereGeometry(0.24,10,8),hoIron,1.35,0.26,1.25,g,{cast:false});
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.09,0.075,0.16,9),hoWhite,-1.2+i*0.35,0.6,1.05,g,{cast:false});
 return g;};
// food piles: bananas, coconuts, rice sack, woven basket
const hoFood=(p,x,z)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 const mat=add(new THREE.CylinderGeometry(1.05,1.05,0.07,16),toon({color:'#b8924e'}),0,0.05,0,g,{cast:false});
 for(let i=0;i<7;i++){const bn=add(new THREE.CylinderGeometry(0.085,0.06,0.62,6),hoBanana,-0.55+(i%4)*0.2,0.2+Math.floor(i/4)*0.16,-0.35+(i%2)*0.2,g,{cast:false});
  bn.rotation.z=1.15-i*0.16;bn.rotation.y=i*0.5;}
 for(let i=0;i<6;i++)add(new THREE.SphereGeometry(0.24,10,8),hoCoco,0.45+(i%3)*0.42,0.24+Math.floor(i/3)*0.34,0.28-(i%2)*0.3,g,{cast:false});
 const sack=add(new THREE.SphereGeometry(0.55,12,10),hoRice,-0.15,0.42,0.75,g);sack.scale.set(1,0.82,1);
 add(new THREE.CylinderGeometry(0.2,0.3,0.3,10),hoRice,-0.15,0.92,0.75,g,{cast:false});
 const tie=add(new THREE.TorusGeometry(0.22,0.045,6,14),hoTrunkD,-0.15,0.8,0.75,g,{cast:false});tie.rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.48,0.36,0.55,12),toon({color:'#a8763a'}),1.15,0.3,-0.55,g);
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(0.16,8,7),hoBanana,0.95+(i%2)*0.35,0.66,-0.7+Math.floor(i/2)*0.3,g,{cast:false});
 return g;};
// year sign on a post (diegetic text, years only)
const hoYear=(p,text,x,z,ry=0)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.16,2.5,0.16,1),hoTrunkD,0,1.25,0,g);
 add(tbox(1.55,0.78,0.12,1),hoPlankD,0,2.25,0,g);
 wallSign(text,1.35,0.6,0,2.25,0.09,g);
 rock(g,0.35,0.14,0.3,0.28,hoStone);rock(g,-0.4,0.12,-0.2,0.22,hoStone);
 return g;};
// white paper sheets scattered on the ground (leaflets / photos, no text)
const hoPapers=(p,spots)=>{
 for(const[px,pz,ry]of spots){const m=add(new THREE.PlaneGeometry(0.55,0.75),hoWhite,px,DECK+0.035,pz,p,{cast:false});
  m.rotation.x=-Math.PI/2;m.rotation.z=ry;}};

// S1 — hook: lone old soldier, hut, fire, jungle closing in
const gHook=grp(0,0);
{hoJungle(gHook,11);
 hoHut(gHook,-3.05,-4.8,0.3,1.05);
 hoFire(gHook,1.7,-1.6,'hook',0.9);
 hoFood(gHook,-1.95,-1.1);
 crate(gHook,3.4,DECK,-3.6,1.0,0.4);barrel(gHook,4.3,-2.6,0.95);
 // spare rifle leaning on a stump + bedroll + machete in a log
 add(new THREE.CylinderGeometry(0.42,0.5,0.75,10),hoTrunk,2.9,DECK+0.37,0.6,gHook);
 strut([2.75,DECK+0.05,0.75],[3.05,DECK+1.9,0.55],0.05,hoTrunkD,gHook);
 strut([3.05,DECK+1.85,0.55],[3.14,DECK+2.45,0.5],0.028,hoIron,gHook);
 const roll=add(new THREE.CylinderGeometry(0.3,0.3,1.7,10),toon({color:'#7a7a52'}),-1.9,DECK+0.3,1.7,gHook);
 roll.rotation.z=Math.PI/2;roll.rotation.y=0.3;
 hoPapers(gHook,[[1.1,0.9,0.5],[-0.2,1.3,-0.4]]);}
// S2 — arrival: beach, boat, sea, island hills, 1944 sign
const gArrival=grp(60,0);
{ground(gArrival,100,80,hoGrassD,0,-18,DECK-0.06);
 ground(gArrival,60,26,hoSand,0,-2,DECK);
 const sea=ground(gArrival,110,42,hoSea,0,-30,DECK+0.32);
 ground(gArrival,110,10,hoSeaD,0,-44,DECK+0.34);
 hill(gArrival,-24,-52,22,12,hoHillF);hill(gArrival,26,-56,26,14,hoHill);hill(gArrival,2,-68,34,16,hoHillF);
 for(let i=0;i<5;i++){const wv=ground(gArrival,16-i*1.5,0.55,hoFoam,-9+i*4.5,-12.5-i*2.6,DECK+0.4+i*0.012);
  wv.userData.baseZ=-12.5-i*2.6;wv.userData.phase=i*1.3;hoDyn.waves.push(wv);}
 // boat bobbing at the shore (dynamic)
 const boat=new THREE.Group();boat.position.set(-3.3,DECK+0.55,-10.5);boat.rotation.y=0.5;gArrival.add(boat);
 const hull=add(new THREE.SphereGeometry(1,16,10),hoPlankD,0,0,0,boat);hull.scale.set(3.4,0.85,1.15);
 add(tbox(5.6,0.35,1.7,2),hoPlank,0,0.55,0,boat);
 add(tbox(5.9,0.22,0.25,1),hoTrunkD,0,0.78,0.85,boat,{cast:false});
 add(tbox(5.9,0.22,0.25,1),hoTrunkD,0,0.78,-0.85,boat,{cast:false});
 const bow=add(new THREE.ConeGeometry(0.85,1.9,4),hoPlankD,3.9,0.25,0,boat);bow.rotation.z=-Math.PI/2;bow.rotation.y=Math.PI/4;bow.scale.z=0.75;
 add(new THREE.CylinderGeometry(0.09,0.12,4.6,8),hoTrunkD,-0.4,2.8,0,boat);
 const sailShape=new THREE.Shape();sailShape.moveTo(0,0);sailShape.lineTo(0,3.4);sailShape.lineTo(2.5,0.25);sailShape.closePath();
 const sail=new THREE.Mesh(new THREE.ShapeGeometry(sailShape),new THREE.MeshToonMaterial({color:'#e8ddc2',side:THREE.DoubleSide,gradientMap:grad}));
 sail.position.set(-0.32,1.05,0);sail.castShadow=true;boat.add(sail);
 strut([-0.4,5.05,0],[3.6,0.9,0],0.03,hoDark,boat);strut([-0.4,5.05,0],[-3.2,0.9,0],0.03,hoDark,boat);
 crate(boat,1.5,0.7,0,0.8,0.2);crate(boat,-1.9,0.7,0.2,0.7,-0.3);barrel(boat,0.4,0.1,0.75,0.7);
 hoDyn.boat=boat;
 for(const[x,z,s,l]of[[-8,-4,1.2,0.25],[8.5,-4.5,1.25,-0.22],[-11.5,-1,1.0,0.32],[12,-0.5,1.05,-0.3],[-6.5,-7.5,0.95,0.18],[7,-8,1.0,-0.18]])
  hoPalm(gArrival,x,z,s,l);
 hoTree(gArrival,-9.5,-9,1.25);hoTree(gArrival,10,-9.5,1.3,hoLeaf3);
 hoUnder(gArrival,22,10);
 hoYear(gArrival,'1944',2.25,-3.6,-0.15);
 crate(gArrival,-3.2,DECK,-3.4,1.05,0.3);crate(gArrival,-2.2,DECK,-3.9,0.85,-0.2);
 barrel(gArrival,5.3,-3.8,1.0);barrel(gArrival,6.2,-3.1,0.9);
 // footprints path + coiled rope + oars
 for(let i=0;i<7;i++){const fp=add(new THREE.CylinderGeometry(0.16,0.16,0.03,10),hoDirt,1.8-i*0.55,DECK+0.03,-6.5+i*1.15,gArrival,{cast:false});fp.scale.z=1.5;}
 const rope=add(new THREE.TorusGeometry(0.55,0.13,8,20),toon({color:'#b89a62'}),-2.7,DECK+0.14,1.6,gArrival,{cast:false});rope.rotation.x=Math.PI/2;
 strut([4.9,DECK+0.1,-5.8],[6.3,DECK+0.75,-6.6],0.05,hoPlankD,gArrival);
 add(tbox(0.34,0.06,0.9,1),hoPlank,6.45,DECK+0.82,-6.75,gArrival,{cast:false}).rotation.y=0.6;}
// S3 — leaflet: four soldiers, papers fluttering down (dynamic)
const gLeaflet=grp(120,0);
{hoJungle(gLeaflet,33);
 hoHut(gLeaflet,4.4,-5.2,-0.35,0.95);
 hoFire(gLeaflet,-3.4,-2.4,'leaflet',0.8);
 hoFood(gLeaflet,3.1,-1.4);
 crate(gLeaflet,-4.6,DECK,-4.8,1.0,-0.3);barrel(gLeaflet,5.6,-3.4,0.95);
 for(let i=0;i<9;i++){
  const lf=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.85),
   new THREE.MeshBasicMaterial({color:'#f6f0dc',side:THREE.DoubleSide,fog:true}));
  lf.userData={x0:-3.5+i*0.95,z0:-3.2+(i%3)*1.5,ph:i*1.37,sp:0.75+(i%4)*0.14};
  lf.position.set(lf.userData.x0,DECK+7,lf.userData.z0);
  lf.castShadow=true;gLeaflet.add(lf);hoDyn.leaflets.push(lf);}
 hoPapers(gLeaflet,[[-1.6,1.8,0.4],[0.6,2.3,-0.7],[2.2,1.6,0.9],[-2.8,0.9,-0.3]]);}
// S4 — food fire, four men, village huts far behind the trees
const gFood=grp(180,0);
{hoJungle(gFood,44);
 hoFire(gFood,0.1,-0.9,'food',1.1);
 hoFood(gFood,-2.9,-2.2);hoFood(gFood,3.2,-2.5);
 hoHut(gFood,-5.2,-6.4,0.4,0.9);
 // distant village: small huts + smoke column, far right background
 for(const[vx,vz,vs]of[[5.6,-13.5,0.72],[8.6,-15.5,0.8],[3.2,-16,0.62]]){
  const vh=new THREE.Group();vh.position.set(vx,DECK,vz);vh.scale.setScalar(vs);gFood.add(vh);
  add(tbox(3.6,2.2,2.8,2),hoPlank,0,1.4,0,vh,{cast:false});
  gableRoof(4.4,1.5,3.5,hoThatch,0,2.5,0,vh,hoPlank);
  const vw=add(tbox(0.7,0.7,0.08,1),hoWarm,0.7,1.6,1.45,vh,{cast:false});vw.userData.ndSkip=true;}
 hoDyn.smoke.village=makeSmoke(gFood,[[6.4,DECK+5.4,-14,3.2],[7.2,DECK+7.6,-14.5,4.0]]);
 crate(gFood,4.9,DECK,-4.6,1.0,0.5);barrel(gFood,-4.4,-3.8,0.95);
 // overturned basket + spilled rice on the path (the raids, shown quietly)
 const ob=add(new THREE.CylinderGeometry(0.5,0.38,0.6,12),toon({color:'#a8763a'}),2.7,DECK+0.34,1.9,gFood);
 ob.rotation.z=1.9;
 const spill=add(new THREE.SphereGeometry(0.55,10,7),hoRice,3.45,DECK+0.1,2.15,gFood,{cast:false});spill.scale.y=0.28;}
// S5 — alone 1972: dusk hut, three empty bedrolls, small fire
const gAlone=grp(0,60);
{hoJungle(gAlone,55);
 hoHut(gAlone,-3.1,-4.6,0.32,1.05);
 hoFire(gAlone,2.4,-1.8,'alone',0.8);
 hoYear(gAlone,'1972',2.35,-3.8,-0.2);
 for(let i=0;i<3;i++){const br=add(new THREE.CylinderGeometry(0.3,0.3,1.8,10),
   toon({color:['#7a7a52','#6a6a48','#82825c'][i]}),-2.3+i*1.2,DECK+0.26,0.95,gAlone);
  br.rotation.z=Math.PI/2;br.rotation.y=0.15*i;
  add(tbox(0.5,0.14,0.45,1),hoCream,-2.95+i*1.2,DECK+0.3,0.95,gAlone,{cast:false});}
 hoFood(gAlone,-3.2,-0.9);
 crate(gAlone,4.4,DECK,-0.4,0.95,0.4);
 // tally-mark post: years scratched as rows of notches (no numerals)
 const tp=new THREE.Group();tp.position.set(-4.9,DECK,-1.5);gAlone.add(tp);
 add(tbox(0.3,3.1,0.3,1),hoTrunkD,0,1.55,0,tp);
 for(let r=0;r<9;r++)for(let i=0;i<4;i++)
  add(tbox(0.2,0.045,0.04,1),hoCream,-0.07+i*0.0,2.75-r*0.26,0.17,tp,{cast:false}).rotation.z=(i-1.5)*0.12;}
// S6 — Suzuki finds him, 1974 sign, morning clearing
const gSuzuki=grp(60,60);
{hoJungle(gSuzuki,66);
 hoHut(gSuzuki,-4.2,-4.8,0.4,0.95);
 hoFire(gSuzuki,-2.7,-2.5,'suzuki',0.75);
 hoYear(gSuzuki,'1974',2.4,-3.9,-0.18);
 hoFood(gSuzuki,-3.8,-0.7);
 crate(gSuzuki,5.2,DECK,-0.5,0.95,-0.4);barrel(gSuzuki,-5.6,-1.7,0.9);
 // Suzuki's dropped backpack + camera on the path
 const bp=add(new THREE.SphereGeometry(0.55,12,10),toon({color:'#4a6a8a'}),3.6,DECK+0.5,1.7,gSuzuki);
 bp.scale.set(0.9,1.15,0.7);
 add(tbox(0.7,0.5,0.25,1),toon({color:'#3a5a76'}),3.6,DECK+0.62,2.1,gSuzuki,{cast:false});
 add(tbox(0.42,0.3,0.3,1),hoDark,2.75,DECK+0.2,2.25,gSuzuki,{cast:false});
 add(new THREE.CylinderGeometry(0.11,0.13,0.22,12),hoIron,2.75,DECK+0.24,2.47,gSuzuki,{cast:false}).rotation.x=Math.PI/2;}
// S7 — refusal: closer hut clearing, leaflets/photos on the ground between them
const gRefusal=grp(120,60);
{hoJungle(gRefusal,77);
 hoHut(gRefusal,0.4,-5.3,0.06,1.12);
 hoFire(gRefusal,-3.9,-1.9,'refusal',0.8);
 hoFood(gRefusal,3.9,-1.5);
 hoPapers(gRefusal,[[-0.1,1.9,0.3],[0.6,2.3,-0.5],[-0.7,2.4,0.8],[0.2,1.4,-0.2],[1.3,1.8,0.6]]);
 crate(gRefusal,-4.8,DECK,0.1,1.0,0.3);barrel(gRefusal,5.0,0.3,0.95);
 // stacked supply tins + folded blanket by the hut steps
 for(let i=0;i<4;i++)add(new THREE.CylinderGeometry(0.17,0.17,0.34,11),hoIron,-2.2+(i%2)*0.4,DECK+0.17+Math.floor(i/2)*0.36,-2.5,gRefusal,{cast:false});
 add(tbox(1.15,0.3,0.8,1),toon({color:'#8a6a6a'}),2.6,DECK+0.15,-2.7,gRefusal,{cast:false});}
// S8 — relief: bright field clearing, table, flag-less parade ground, birds
const gRelief=grp(180,60);
{ground(gRelief,100,80,hoGrass,0,-16,DECK-0.02);
 const cl=ground(gRelief,22,18,hoDirt,0,-1,DECK);cl.receiveShadow=true;
 hill(gRelief,-20,-34,24,12,hoHillF);hill(gRelief,20,-38,28,14,hoHill);hill(gRelief,0,-48,36,16,hoHillF);
 for(const[x,z,s]of[[-12,-13,1.5],[-6.5,-14,1.7],[6.5,-14,1.75],[12,-13,1.5],[-15,-7,1.3],[15,-7,1.35]])
  hoTree(gRelief,x,z,s,x%2?hoLeaf:hoLeaf3);
 for(const[x,z,s,l]of[[-9,-6,1.15,0.22],[9,-6,1.2,-0.2],[-13,-2,1.0,0.3],[13.5,-1,1.05,-0.28]])
  hoPalm(gRelief,x,z,s,l);
 for(const sx of[-1,1])for(let i=0;i<3;i++){
  const b=add(new THREE.SphereGeometry(2.3-i*0.4,10,8),i%2?hoLeaf3:hoLeaf,sx*(7.2-i*0.7),DECK+8.8+i*0.5,-3.5-i,gRelief,{cast:false});
  b.scale.y=0.62;bareTrees.push(b);}
 // village huts behind + fence + well
 hoHut(gRelief,-4.9,-8.8,0.5,0.85);hoHut(gRelief,5.1,-9.2,-0.45,0.8);
 fence(gRelief,-4.2,2.7,6,0.15);fence(gRelief,4.4,3.0,6,-0.12);
 const well=new THREE.Group();well.position.set(-3.5,DECK,-2.6);gRelief.add(well);
 add(new THREE.CylinderGeometry(0.85,0.95,0.9,14),hoStone,0,0.45,0,well);
 add(new THREE.CylinderGeometry(0.7,0.7,0.12,14),hoSeaD,0,0.86,0,well,{cast:false});
 for(const sx of[-0.85,0.85])add(tbox(0.14,2.1,0.14,1),hoTrunkD,sx,1.05,0,well);
 gableRoof(2.3,0.7,1.7,hoThatch,0,2.1,0,well,hoPlank);
 strut([0,2.0,0],[0,1.15,0],0.03,hoDark,well);
 add(new THREE.CylinderGeometry(0.24,0.19,0.36,11),hoPlankD,0,0.98,0,well,{cast:false});
 // relief table with documents + ink pot (the order, on paper)
 const tbl=new THREE.Group();tbl.position.set(0.05,DECK,-1.9);gRelief.add(tbl);
 add(tbox(2.5,0.14,1.15,1),hoPlank,0,1.02,0,tbl);
 for(const[lx,lz]of[[-1.1,-0.45],[1.1,-0.45],[-1.1,0.45],[1.1,0.45]])
  add(tbox(0.13,1.02,0.13,1),hoTrunkD,lx,0.51,lz,tbl);
 const doc=add(new THREE.PlaneGeometry(0.85,1.1),hoWhite,-0.45,1.1,0,tbl,{cast:false});
 doc.rotation.x=-Math.PI/2;doc.rotation.z=0.15;
 const doc2=add(new THREE.PlaneGeometry(0.85,1.1),hoCream,0.55,1.1,0.08,tbl,{cast:false});
 doc2.rotation.x=-Math.PI/2;doc2.rotation.z=-0.1;
 add(new THREE.CylinderGeometry(0.11,0.13,0.2,10),hoDark,1.0,1.19,-0.32,tbl,{cast:false});
 crate(gRelief,4.7,DECK,-0.7,0.95,0.4);barrel(gRelief,-4.3,0.5,0.92);
 hoUnder(gRelief,88,10);
 for(let i=0;i<3;i++){const bd=bird(gRelief,-8+i*3.2,DECK+11.5+i*0.8,-24-i*3,0.95);
  bd.userData={x0:-8+i*3.2,ph:i*2.1};hoDyn.birds.push(bd);}}
const hoGroups={hook:gHook,arrival:gArrival,leaflet:gLeaflet,food:gFood,alone:gAlone,suzuki:gSuzuki,refusal:gRefusal,relief:gRelief};

const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;

