import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const $=id=>document.getElementById(id);
const QS=new URLSearchParams(location.search);
const TS=3;               // taille d'une case (m)
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const V3=THREE.Vector3;

/* ---------------- renderer ---------------- */
const canvas=$('gl');
const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
let DPR=Math.min(devicePixelRatio||1,1.75);R.setPixelRatio(DPR);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const scene=new THREE.Scene();
const SKY=new THREE.Color('#a9d4f0');scene.background=SKY;scene.fog=new THREE.Fog('#bfdcef',70,230);
const cam=new THREE.PerspectiveCamera(55,1,0.1,400);
function resize(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:50;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
const hemi=new THREE.HemisphereLight('#fff4dc','#5a6a3a',1.35);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff0d2',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const SC=26;Object.assign(sun.shadow.camera,{left:-SC,right:SC,top:SC,bottom:-SC,near:1,far:120});sun.shadow.bias=-0.0005;sun.shadow.normalBias=0.04;
scene.add(sun,sun.target);
// sky dome gradient
{const g=new THREE.SphereGeometry(380,24,12);const c=[];const top=new THREE.Color('#5aa7e8'),bot=new THREE.Color('#d9eef8');const p=g.attributes.position;for(let i=0;i<p.count;i++){const t=Math.max(0,p.getY(i)/380);const col=bot.clone().lerp(top,Math.pow(t,0.6));c.push(col.r,col.g,col.b)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false})))}

/* ---------------- loading ---------------- */
const TOWN=['wall-wood','wall-wood-doorway-round','wall-wood-window-shutters','wall-wood-window-glass','wall','wall-doorway-round','wall-window-shutters','wall-window-glass','pillar-wood','pillar-stone','planks','road','fountain-round','fountain-center','stall','stall-red','stall-stool','lantern','cart','cart-high','tree-high-round','tree-crooked','fence','fence-gate','hedge','banner-red','banner-green','chimney','rock-large','rock-wide','windmill','wheel','overhang','poles','stairs-wood','wall-wood-door'];
const FOREST=['Tree_1_A_Color1','Tree_1_B_Color1','Tree_2_A_Color1','Tree_2_C_Color1','Tree_3_A_Color1','Tree_4_A_Color1','Tree_4_B_Color1','Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1','Bush_4_A_Color1','Rock_1_A_Color1','Rock_2_A_Color1','Rock_3_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1'];
const FURN=['table_medium','table_medium_long','chair_A_wood','chair_B_wood','chair_stool_wood','shelf_A_big','shelf_B_large_decorated','bed_single_A','bed_double_A','rug_rectangle_A','rug_oval_A','cabinet_medium_decorated','lamp_standing','book_set','pictureframe_large_A','table_small','anvil','grindstone','hammer','tongs','bucket_metal','lantern','torch','table_round_A','stew_pot','jar_A_large','jar_B_medium','jar_C_small','jar_D_large','plate','crate_carrots','kitchencounter_straight_A','food_dinner','Fuel_A_Barrel','Fuel_A_Barrels','Iron_Bars_Stack_Small','Wood_Log_Stack','Pallet_Wood_Covered_A','Textiles_Stack_Large_Colored'];
const CHARS=['Knight','Barbarian','Mage','Rogue','Rogue_Hooded'];
const ANIMS=['General','MovementBasic','Simulation','Tools'];
const M={},CH={},CLIPS={};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
async function loadAll(){const jobs=[];
 for(const n of TOWN)jobs.push(['assets/town/'+n+'.glb',g=>M[n]=g.scene]);
 for(const n of FOREST)jobs.push(['assets/forest/'+n+'.glb',g=>M[n]=g.scene]);
 for(const n of FURN)jobs.push(['assets/furn/'+n+'.glb',g=>M[n]=g.scene]);
 for(const n of CHARS)jobs.push(['assets/chars/'+n+'.glb',g=>CH[n]=g.scene]);
 for(const n of ANIMS)jobs.push(['assets/anims/'+n+'.glb',g=>{for(const a of g.animations)CLIPS[a.name]=a}]);
 let done=0;const tot=jobs.length;
 await Promise.all(jobs.map(([u,f])=>new Promise(res=>loader.load(u,g=>{f(g);done++;$('lfill').style.width=(done/tot*100)+'%';$('lpct').textContent=Math.round(done/tot*100)+' %';res()},undefined,e=>{console.warn('miss',u);done++;res()}))));
 for(const k in M)M[k].traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
}

/* ---------------- static batching ---------------- */
const STATIC=new THREE.Group();scene.add(STATIC);
const batches=new Map();
const FURNSET=new Set(FURN);
function addStatic(name,x,y,z,ry=0,s=1,sy){const src=M[name];if(FURNSET.has(name)){s*=0.66;if(sy)sy*=0.66}if(!src){console.warn('no',name);return}
 src.updateMatrixWorld(true);const mat=new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),ry),new V3(s,sy||s,s));
 src.traverse(o=>{if(!o.isMesh)return;const m=o.material;const key=m.uuid;let b=batches.get(key);if(!b){b={mat:m,geos:[]};batches.set(key,b)}
  const g=o.geometry.clone();for(const k of Object.keys(g.attributes)){const at=g.attributes[k];if(!(at.array instanceof Float32Array)||at.isInterleavedBufferAttribute){const n=at.count,is=at.itemSize,f=new Float32Array(n*is);for(let i=0;i<n;i++){f[i*is]=at.getX(i);if(is>1)f[i*is+1]=at.getY(i);if(is>2)f[i*is+2]=at.getZ(i);if(is>3)f[i*is+3]=at.getW(i)}g.setAttribute(k,new THREE.BufferAttribute(f,is))}}g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(mat,o.matrixWorld));b.geos.push(g)})}
function flushStatic(group=STATIC){for(const[k,b]of batches){const keep=['position','normal','uv'];const gs=b.geos.map(g=>{for(const a of Object.keys(g.attributes))if(!keep.includes(a))g.deleteAttribute(a);if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));return g.index?g.toNonIndexed():g});
  const merged=mergeGeometries(gs,false);if(!merged)continue;const mesh=new THREE.Mesh(merged,b.mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh)}batches.clear()}

/* ---------------- colliders ---------------- */
const BOX=[];// {x0,z0,x1,z1}
function boxW(x0,z0,x1,z1){BOX.push({x0:Math.min(x0,x1),z0:Math.min(z0,z1),x1:Math.max(x0,x1),z1:Math.max(z0,z1)})}
const CIRC=[];function circ(x,z,r){CIRC.push({x,z,r})}
function collide(p,r){for(const b of BOX){const cx=Math.max(b.x0,Math.min(p.x,b.x1)),cz=Math.max(b.z0,Math.min(p.z,b.z1));const dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;if(d2<r*r){if(d2>1e-6){const d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r}else{// inside: push out shortest
   const l=p.x-b.x0,rr=b.x1-p.x,t=p.z-b.z0,bb=b.z1-p.z,m=Math.min(l,rr,t,bb);if(m===l)p.x=b.x0-r;else if(m===rr)p.x=b.x1+r;else if(m===t)p.z=b.z0-r;else p.z=b.z1+r}}}
 for(const c of CIRC){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),rr=c.r+r;if(d<rr&&d>1e-4){p.x=c.x+dx/d*rr;p.z=c.z+dz/d*rr}}
 const d=Math.hypot(p.x,p.z);if(d>205){p.x*=205/d;p.z*=205/d}}

/* ---------------- terrain ---------------- */
function noise(x,z){return Math.sin(x*0.05)*Math.cos(z*0.043)+0.5*Math.sin(x*0.11+z*0.07)+0.25*Math.cos(x*0.23-z*0.19)}
function groundY(x,z){const d=Math.hypot(x,z);const t=Math.max(0,Math.min(1,(d-85)/60));return t*t*(noise(x*0.6,z*0.6)*3.5+3.5)}
{const S=520,N=130;const g=new THREE.PlaneGeometry(S,S,N,N);g.rotateX(-Math.PI/2);const p=g.attributes.position,c=[];
 const A=new THREE.Color('#79b04f'),B=new THREE.Color('#5f9a3f'),C=new THREE.Color('#9cbf5c'),D=new THREE.Color('#8a7a4a');
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,groundY(x,z));const n=noise(x*1.7,z*1.7);const col=A.clone().lerp(n>0?C:B,Math.abs(n)*0.5);
  // dirt around town paths
  const dd=Math.min(Math.abs(z),Math.abs(x));if(dd<5&&Math.hypot(x,z)<120&&Math.hypot(x,z)>60)col.lerp(D,0.65*(1-dd/5));c.push(col.r,col.g,col.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.receiveShadow=true;scene.add(m)}
// water (pond)
const POND={x:62,z:52,r:11};
{const g=new THREE.CircleGeometry(POND.r,40);g.rotateX(-Math.PI/2);const w=new THREE.Mesh(g,new THREE.MeshPhongMaterial({color:'#3f8fc4',shininess:90,specular:'#cfefff',transparent:true,opacity:0.88}));w.position.set(POND.x,groundY(POND.x,POND.z)+0.06,POND.z);scene.add(w);circ(POND.x,POND.z,POND.r-0.6)
 const sand=new THREE.Mesh(new THREE.RingGeometry(POND.r-0.4,POND.r+1.6,40).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:'#cdb98a'}));sand.position.set(POND.x,groundY(POND.x,POND.z)+0.03,POND.z);sand.receiveShadow=true;scene.add(sand)}

/* ---------------- town building ---------------- */
const BUILD=[];// {name,x0,z0,x1,z1,roof}
const SEATS=[];// {x,z,ry,y,taken}
const PLACES=[];// {name,x0,z0,x1,z1}
function wallPiece(kind,i){return kind}
// edge placement: cell center (cx,cz) in metres, side: 'e','w','n','s'
const SIDE_RY={e:0,n:Math.PI/2,w:Math.PI,s:-Math.PI/2};
function house(o){const{x0,z0,w,d,style='wood',door,win=[],floors=1,roof='#c9503c',name,open=[]}=o;
 const H=TS*floors,x1=x0+w*TS,z1=z0+d*TS;
 const pieces=style==='wood'?{wall:'wall-wood',door:'wall-wood-doorway-round',win:'wall-wood-window-shutters',win2:'wall-wood-window-glass',pil:'pillar-wood'}:{wall:'wall',door:'wall-doorway-round',win:'wall-window-shutters',win2:'wall-window-glass',pil:'pillar-stone'};
 const edges=[];for(let i=0;i<w;i++){edges.push(['n',i]);edges.push(['s',i])}for(let j=0;j<d;j++){edges.push(['w',j]);edges.push(['e',j])}
 for(const[side,i]of edges){if(open.some(e=>e[0]===side&&e[1]===i))continue;
  let cx,cz;if(side==='n'){cx=x0+(i+0.5)*TS;cz=z0+0.5*TS}else if(side==='s'){cx=x0+(i+0.5)*TS;cz=z1-0.5*TS}else if(side==='w'){cx=x0+0.5*TS;cz=z0+(i+0.5)*TS}else{cx=x1-0.5*TS;cz=z0+(i+0.5)*TS}
  for(let f=0;f<floors;f++){let p=pieces.wall;const isDoor=f===0&&door&&door[0]===side&&door[1]===i;if(isDoor)p=pieces.door;else if(win.some(e=>e[0]===side&&e[1]===i))p=f?pieces.win2:pieces.win;else if(f>0&&(i%2===1))p=pieces.win2;
   addStatic(p,cx,f*TS,cz,SIDE_RY[side],TS);
   if(!isDoor){// collider: thin box along edge
    if(side==='n')boxW(cx-TS/2,z0-0.25,cx+TS/2,z0+0.25);else if(side==='s')boxW(cx-TS/2,z1-0.25,cx+TS/2,z1+0.25);else if(side==='w')boxW(x0-0.25,cz-TS/2,x0+0.25,cz+TS/2);else boxW(x1-0.25,cz-TS/2,x1+0.25,cz+TS/2)}
   else{const a=0.95;if(side==='n'||side==='s'){const zz=side==='n'?z0:z1;boxW(cx-TS/2,zz-0.25,cx-TS/2+a,zz+0.25);boxW(cx+TS/2-a,zz-0.25,cx+TS/2,zz+0.25)}else{const xx=side==='w'?x0:x1;boxW(xx-0.25,cz-TS/2,xx+0.25,cz-TS/2+a);boxW(xx-0.25,cz+TS/2-a,xx+0.25,cz+TS/2)}}}}
 for(const[x,z]of[[x0,z0],[x1,z0],[x0,z1],[x1,z1]])for(let f=0;f<floors;f++)addStatic(pieces.pil,x,f*TS,z,0,TS);
 // floor
 for(let i=0;i<w;i++)for(let j=0;j<d;j++)addStatic('planks',x0+(i+0.5)*TS,0.04,z0+(j+0.5)*TS,(i+j)%2?0:Math.PI/2,TS,1);
 // roof
 const rg=makeRoof(x0,z0,x1,z1,H,roof,style);scene.add(rg);
 BUILD.push({name,x0,z0,x1,z1,roof:rg});return{x0,z0,x1,z1,H}}
const WALLCOL={wood:'#e9e1d0',stone:'#d8d3c8'};
function makeRoof(x0,z0,x1,z1,H,col,style){const g=new THREE.Group();const ov=0.6;const alongX=(x1-x0)>=(z1-z0);
 const L=alongX?x1-x0:z1-z0,W=alongX?z1-z0:x1-x0;const rise=W*0.42;
 const mat=new THREE.MeshLambertMaterial({color:col}),trim=new THREE.MeshLambertMaterial({color:'#7a4a22'}),gab=new THREE.MeshLambertMaterial({color:WALLCOL[style]||'#e9e1d0'});
 const half=W/2+ov,slope=Math.hypot(half,rise+ov*rise/(W/2));
 for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(L+ov*2,0.28,Math.hypot(W/2+ov,rise+ov*rise/(W/2))),mat);const ang=Math.atan2(rise,W/2);p.rotation.x=s*ang;p.position.set(0,H+rise/2-0.08-ov*rise/(W/2)/2,s*(W/4+ov/2)*1);
  // correct: center of slope
  p.position.z=s*((W/2+ov)/2);p.position.y=H+rise-((W/2+ov)/2)*Math.tan(ang)+0.12;p.castShadow=true;p.receiveShadow=true;g.add(p)}
 const ridge=new THREE.Mesh(new THREE.BoxGeometry(L+ov*2+0.1,0.3,0.3),trim);ridge.position.set(0,H+rise+0.2,0);g.add(ridge);
 // gables
 const sh=new THREE.Shape();sh.moveTo(-W/2,0);sh.lineTo(W/2,0);sh.lineTo(0,rise);sh.closePath();const gg=new THREE.ShapeGeometry(sh);
 for(const s of[-1,1]){const m=new THREE.Mesh(gg,gab);m.rotation.y=Math.PI/2;m.position.set(s*L/2,H,0);if(s<0)m.rotation.y=-Math.PI/2;m.material.side=THREE.DoubleSide;m.castShadow=true;g.add(m);
  const b1=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,Math.hypot(W/2,rise)*2),trim);}
 // eave beam
 for(const s of[-1,1]){const b=new THREE.Mesh(new THREE.BoxGeometry(L+0.4,0.35,0.35),trim);b.position.set(0,H+0.1,s*W/2);g.add(b)}
 if(!alongX)g.rotation.y=Math.PI/2;g.position.set((x0+x1)/2,0,(z0+z1)/2);
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return g}

/* ---------------- layout ---------------- */
function layout(){
 // roads (stone tiles)
 const roadSet=new Set();const road=(x,z)=>{const k=x+','+z;if(roadSet.has(k))return;roadSet.add(k);addStatic('road',x,0.02,z,0,TS,1)};
 for(let x=-64.5;x<=64.5;x+=TS)for(const z of[-1.5,1.5])road(x,z);
 for(let z=-58.5;z<=52.5;z+=TS)for(const x of[-1.5,1.5])road(x,z);
 for(let x=-10.5;x<=10.5;x+=TS)for(let z=-10.5;z<=10.5;z+=TS)road(x,z);
 // little lanes to doors
 const lane=(x,z0,z1)=>{for(let z=z0;z<=z1;z+=TS)road(x,z)};
 // fountain
 addStatic('fountain-round',0,0.03,0,0,TS);addStatic('fountain-center',0,0.03,0,0,TS);circ(0,0,3.3);
 // ===== buildings =====
 const tav=house({name:'La Taverne du Sanglier',x0:-28.5,z0:-22.5,w:5,d:4,floors:2,style:'stone',door:['s',2],win:[['s',0],['s',1],['s',3],['s',4],['w',1],['e',1],['n',1],['n',3]],roof:'#b8452f'});
 lane(-16.5,-7.5,-4.5);
 addStatic('banner-red',-16.5+2.4,3.3,-9.6,0,TS);addStatic('banner-green',-16.5-2.4,3.3,-9.6,0,TS);
 addStatic('chimney',-25.5,6,-19.5,0,TS);
 const h1=house({name:'Maison de Berthe',x0:-25.5,z0:8.5,w:3,d:3,door:['n',1],win:[['n',0],['n',2],['w',1],['e',1]],roof:'#2f8f7a'});lane(-16.5,4.5,7.5);
 const h2=house({name:'Maison du meunier',x0:-45.5,z0:8.5,w:4,d:3,style:'stone',door:['n',1],win:[['n',3],['e',1],['w',1],['s',1],['s',2]],roof:'#c9503c'});lane(-40.5,4.5,7.5);
 const pot=house({name:'Échoppe d\'Elwyn',x0:14.5,z0:8.5,w:3,d:3,door:['n',1],win:[['n',0],['n',2],['e',1]],roof:'#7a52b8'});lane(19,4.5,7.5);
 const h3=house({name:'Maison de Pierrick',x0:29.5,z0:8.5,w:3,d:4,style:'stone',door:['n',1],win:[['n',0],['e',1],['e',2],['w',2]],roof:'#2f6f9a'});lane(34,4.5,7.5);
 const h4=house({name:'Maison de Lise',x0:29.5,z0:-21.5,w:4,d:3,door:['s',1],win:[['s',0],['s',3],['n',1],['n',2],['e',1]],roof:'#d0873a'});lane(35.5,-7.5,-4.5);
 const h5=house({name:'Maison du garde',x0:5.5,z0:-38.5,w:3,d:3,style:'stone',door:['w',1],win:[['n',1],['s',1],['e',1]],roof:'#8f3a3a'});
 const h6=house({name:'Maison d\'Anselme',x0:-14.5,z0:24.5,w:3,d:3,door:['e',1],win:[['n',1],['s',1],['w',1]],roof:'#3f7f4a'});
 // forge: open workshop
 forge(14.5,-20.5);
 // interiors
 tavernInside(tav);homeInside(h1,1);homeInside(h2,2);homeInside(h3,3);homeInside(h4,4);homeInside(h5,5);homeInside(h6,6);potionInside(pot);
 // market stalls at plaza
 for(const[x,z,r,n]of[[8,-8,Math.PI*0.75,'stall'],[-8,8,-Math.PI*0.25,'stall-red'],[8.5,8.5,Math.PI*0.25,'stall'],[-8.5,-8.5,-Math.PI*0.75,'stall-red']]){addStatic(n,x,0.03,z,r,TS);circ(x,z,1.4)}
 addStatic('stall-red',19,0.03,6.2,Math.PI/2,TS);circ(19,6.2,1.6);
 for(const[x,z]of[[19.8,5.6],[18.6,6.8],[19.3,6.5]])addStatic(pick(['jar_A_large','jar_B_medium','jar_C_small','jar_D_large']),x,1.12,z,rnd(0,6),1.3);
 // crates/barrels on plaza
 for(const[x,z,n]of[[10.5,-11,'Fuel_A_Barrels'],[-11,10.5,'crate_carrots'],[11,10,'Textiles_Stack_Large_Colored'],[-11,-10.5,'Pallet_Wood_Covered_A']]){addStatic(n,x,0.03,z,rnd(0,6),1.2);circ(x,z,0.9)}
 addStatic('cart',-6,0.03,13,0.4,TS);circ(-6,13,1.6);addStatic('cart-high',46,0.03,-7,1.2,TS);circ(46,-7,1.8);
 // lanterns along roads
 for(let x=-60;x<=60;x+=12){if(Math.abs(x)<13)continue;addStatic('lantern',x,0,-4.2,0,TS*0.6);addStatic('lantern',x+6,0,4.2,0,TS*0.6);circ(x,-4.2,0.3);circ(x+6,4.2,0.3)}
 for(let z=-54;z<=48;z+=12){if(Math.abs(z)<13)continue;addStatic('lantern',-4.2,0,z,0,TS*0.6);circ(-4.2,z,0.3)}
 for(const[x,z]of[[12.5,12.5],[-12.5,12.5],[12.5,-12.5],[-12.5,-12.5]]){addStatic('lantern',x,0,z,0,TS*0.6);circ(x,z,0.3)}
 // fences around gardens
 const fenceLine=(x0,z0,x1,z1)=>{const n=Math.round(Math.hypot(x1-x0,z1-z0)/TS);const ang=Math.atan2(-(z1-z0),x1-x0);for(let i=0;i<n;i++){const t=(i+0.5)/n;addStatic(i===Math.floor(n/2)?'fence-gate':'fence',x0+(x1-x0)*t,0,z0+(z1-z0)*t,ang+Math.PI/2,TS)}};
 fenceLine(-26.5,19,-26.5,31);fenceLine(-26.5,31,-16.5,31);
 fenceLine(29,22,29,31);fenceLine(29,31,39.5,31);
 // hedges & town trees
 for(const[x,z]of[[-34,-6],[-37,-6],[24,-6.5],[27,-6.5],[-30,6],[44,6],[48,6],[-48,-6]])addStatic('hedge',x,0,z,0,TS);
 for(const[x,z,n]of[[-8,-20,'tree-high-round'],[8,22,'tree-high-round'],[-38,-10,'tree-crooked'],[42,22,'tree-high-round'],[-20,40,'tree-high-round'],[24,32,'tree-crooked'],[-52,20,'tree-high-round'],[52,-14,'tree-high-round']]){addStatic(n,x,0,z,rnd(0,6),TS*1.1);circ(x,z,0.8)}
 // windmill on the hill
 const wmx=-62,wmz=-52;addStatic('windmill',wmx,groundY(wmx,wmz)-0.3,wmz,0.6,TS*1.6);circ(wmx,wmz,4.5);
 PLACES.push({name:'Le moulin',x0:wmx-12,z0:wmz-12,x1:wmx+12,z1:wmz+12});
 PLACES.push({name:'L\'étang',x0:POND.x-16,z0:POND.z-16,x1:POND.x+16,z1:POND.z+16});
 PLACES.push({name:'Place du marché',x0:-12,z0:-12,x1:12,z1:12});
 // woodcutter camp
 addStatic('Wood_Log_Stack',-72,groundY(-72,38),38,0.3,1.6);circ(-72,38,1.4);addStatic('Wood_Log_Stack',-74,groundY(-74,41),41,1.3,1.6);
 PLACES.push({name:'Le camp du bûcheron',x0:-84,z0:28,x1:-62,z1:50});
 flushStatic();
}
function forge(x0,z0){const w=3,d=3,x1=x0+w*TS,z1=z0+d*TS;
 for(let i=0;i<w;i++){addStatic('wall',x0+(i+0.5)*TS,0,z0+0.5*TS,Math.PI/2,TS);boxW(x0+i*TS,z0-0.25,x0+(i+1)*TS,z0+0.25)}
 addStatic('wall',x0+0.5*TS,0,z0+1.5*TS,Math.PI,TS);boxW(x0-0.25,z0+TS,x0+0.25,z0+2*TS);
 addStatic('wall',x0+0.5*TS,0,z0+0.5*TS,Math.PI,TS);boxW(x0-0.25,z0,x0+0.25,z0+TS);
 addStatic('wall',x1-0.5*TS,0,z0+0.5*TS,0,TS);boxW(x1-0.25,z0,x1+0.25,z0+TS);
 for(const[x,z]of[[x0,z0],[x1,z0],[x0,z1],[x1,z1],[x0,z0+TS*2],[x1,z0+TS]])addStatic('pillar-stone',x,0,z,0,TS);
 for(const[x,z]of[[x0,z1],[x1,z1]])circ(x,z,0.35);
 for(let i=0;i<w;i++)for(let j=0;j<d;j++)addStatic('road',x0+(i+0.5)*TS,0.03,z0+(j+0.5)*TS,0,TS,1);
 const rg=makeRoof(x0,z0,x1,z1,TS,'#5a4a42','stone');scene.add(rg);BUILD.push({name:'La forge de Bram',x0,z0,x1,z1,roof:rg,open:true});
 // hearth
 const hx=x0+1.5,hz=z0+1.4;addStatic('chimney',hx,0,hz,0,TS*0.9);boxW(hx-1.4,hz-1.4,hx+1.4,hz+1.4);
 const fire=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.5,0.4),new THREE.MeshBasicMaterial({color:'#ff7a1a'}));fire.position.set(hx,0.9,hz+1.0);scene.add(fire);FX.fire=fire;
 const pl=new THREE.PointLight('#ff8a3a',30,14,1.6);pl.position.set(hx,1.6,hz+1.6);scene.add(pl);FX.forgeLight=pl;
 // anvil & tools
 ANVIL.set(x0+5,0,z0+5.2);addStatic('anvil',ANVIL.x,0,ANVIL.z,Math.PI/2,1.4);circ(ANVIL.x,ANVIL.z,0.6);
 addStatic('grindstone',x0+7.6,0,z0+2.2,0,1.3);circ(x0+7.6,z0+2.2,0.7);
 addStatic('Iron_Bars_Stack_Small',x0+7.8,0,z0+4.6,0.4,1.2);addStatic('Fuel_A_Barrel',x0+8,0,z0+6.8,0,1.2);circ(x0+8,z0+6.8,0.6);
 addStatic('bucket_metal',x0+3.4,0,z0+5.8,0,1.2);addStatic('tongs',ANVIL.x+0.5,0.95,ANVIL.z+0.2,0.3,1);
 addStatic('Wood_Log_Stack',x0+1.2,0,z0+7.4,0,1.1);circ(x0+1.2,z0+7.4,0.8);
}
const ANVIL=new V3();const FX={};
function homeInside(h,k){const{x0,z0,x1,z1}=h;const cx=(x0+x1)/2,cz=(z0+z1)/2;
 const bed=k%2?'bed_double_A':'bed_single_A';addStatic(bed,x0+1.6,0.06,z1-1.8,0,1.5);boxW(x0+0.4,z1-3.4,x0+2.8,z1-0.4);
 addStatic('table_medium',cx+1.5,0.06,cz-0.5,0,1.5);boxW(cx+0.7,cz-1.1,cx+2.3,cz+0.1);
 addStatic('chair_A_wood',cx+1.5,0.06,cz-1.6,0,1.5);addStatic('chair_A_wood',cx+1.5,0.06,cz+0.7,Math.PI,1.5);
 SEATS.push({x:cx+1.5,z:cz-1.6,ry:0,y:0.06},{x:cx+1.5,z:cz+0.7,ry:Math.PI,y:0.06});
 addStatic(k%2?'rug_oval_A':'rug_rectangle_A',cx-0.8,0.08,cz+0.6,0,1.5);
 addStatic(k%3?'shelf_B_large_decorated':'shelf_A_big',x1-0.6,0.06,z0+1.4,-Math.PI/2,1.4);boxW(x1-1.1,z0+0.4,x1-0.3,z0+2.4);
 addStatic('cabinet_medium_decorated',x0+0.7,0.06,z0+1.2,Math.PI/2,1.4);boxW(x0+0.3,z0+0.4,x0+1.2,z0+2.0);
 addStatic('lamp_standing',x1-0.7,0.06,z1-0.7,0,1.4);addStatic('food_dinner',cx+1.5,1.13,cz-0.5,0,1.2);
}
function tavernInside(t){const{x0,z0,x1,z1}=t;
 // bar along north wall
 for(let i=0;i<4;i++){addStatic('kitchencounter_straight_A',x0+4+i*1.95,0.06,z0+3.2,Math.PI,1.6)}boxW(x0+3,z0+2.4,x0+11.8,z0+4);
 for(let i=0;i<4;i++){addStatic('chair_stool_wood',x0+4.3+i*2,0.06,z0+5.3,0,1.5);SEATS.push({x:x0+4.3+i*2,z:z0+5.3,ry:Math.PI,y:0.06,stool:1})}
 addStatic('Fuel_A_Barrels',x0+1.3,0.06,z0+1.3,0,1.4);addStatic('Fuel_A_Barrel',x0+12.8,0.06,z0+1.2,0,1.4);addStatic('Fuel_A_Barrel',x0+13.6,0.06,z0+2.2,0,1.4);boxW(x0+12,z0+0.3,x0+14.6,z0+3);boxW(x0+0.3,z0+0.3,x0+2.4,z0+2.4);
 addStatic('shelf_B_large_decorated',x0+7.5,0.06,z0+0.6,0,1.6);
 for(const[x,z]of[[x0+3.5,z0+8.5],[x0+8,z0+7.5],[x0+12,z0+9]]){addStatic('table_round_A',x,0.06,z,0,1.0);circ(x,z,0.8);
  for(let a=0;a<3;a++){const ang=a/3*Math.PI*2+0.4,sx=x+Math.cos(ang)*1.45,sz=z+Math.sin(ang)*1.45,ry=Math.atan2(x-sx,z-sz);addStatic('chair_B_wood',sx,0.06,sz,ry,1.5);SEATS.push({x:sx,z:sz,ry,y:0.06,table:[x,z]})}
  addStatic(pick(['jar_C_small','plate','food_dinner']),x+0.2,0.7,z-0.1,0,1.1)}
 addStatic('stew_pot',x0+2.2,0.06,z1-1.6,0,1.6);circ(x0+2.2,z1-1.6,0.7);
 addStatic('rug_rectangle_A',x0+7.5,0.08,z0+6,Math.PI/2,2.2);
 for(const[x,z]of[[x0+0.8,z1-0.8],[x1-0.8,z1-0.8]])addStatic('lamp_standing',x,0.06,z,0,1.5);
 const tl=new THREE.PointLight('#ffb060',18,16,1.5);tl.position.set((x0+x1)/2,4,(z0+z1)/2);scene.add(tl);
 TAV.set(x0,z0,0);TAV2.set(x1,z1,0)}
const TAV=new V3(),TAV2=new V3();
function potionInside(h){const{x0,z0,x1,z1}=h;homeInside(h,9);
 addStatic('table_medium_long',x0+4.5,0.06,z0+1.4,0,1.5);boxW(x0+2.6,z0+0.6,x0+6.4,z0+2.2);
 for(let i=0;i<5;i++)addStatic(pick(['jar_A_large','jar_B_medium','jar_C_small','jar_D_large']),x0+3+i*0.8,1.12,z0+1.4,rnd(0,6),1.2)}

/* ---------------- forest (instanced) ---------------- */
function instanced(name,list){const src=M[name];if(!src)return;src.updateMatrixWorld(true);
 src.traverse(o=>{if(!o.isMesh)return;const im=new THREE.InstancedMesh(o.geometry,o.material,list.length);const m=new THREE.Matrix4();
  list.forEach((t,i)=>{m.compose(new V3(t[0],t[1],t[2]),new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),t[3]),new V3(t[4],t[4],t[4]));im.setMatrixAt(i,m.clone().multiply(o.matrixWorld))});
  im.castShadow=name.startsWith('Tree');im.receiveShadow=true;im.frustumCulled=false;scene.add(im)})}
function forest(){const trees=['Tree_1_A_Color1','Tree_1_B_Color1','Tree_2_A_Color1','Tree_2_C_Color1','Tree_3_A_Color1','Tree_4_A_Color1','Tree_4_B_Color1'];const T={},Bs={};
 const ok=(x,z)=>{if(Math.hypot(x-POND.x,z-POND.z)<POND.r+3)return false;if(Math.abs(x)<5&&Math.abs(z)<130)return false;if(Math.abs(z)<5&&Math.abs(x)<130)return false;if(Math.hypot(x+62,z+52)<10)return false;if(Math.hypot(x+72,z-39)<9)return false;return true};
 let n=0;while(n<900){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*190+28;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(!ok(x,z))continue;const inTown=Math.abs(x)<56&&Math.abs(z)<44;if(inTown&&Math.random()<0.93)continue;const dens=r<80?0.35:1;if(Math.random()>dens)continue;
  const k=pick(trees);(T[k]=T[k]||[]).push([x,groundY(x,z)-0.1,z,rnd(0,6),rnd(1.1,1.8)]);if(r<205)circ(x,z,0.55);n++}
 for(const k in T)instanced(k,T[k]);
 const small=['Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1','Bush_4_A_Color1','Rock_1_A_Color1','Rock_2_A_Color1','Rock_3_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1'];
 for(let i=0;i<1400;i++){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*200+14;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(!ok(x,z))continue;if(Math.abs(x)<44&&Math.abs(z)<40&&Math.random()<0.6)continue;const k=pick(small);(Bs[k]=Bs[k]||[]).push([x,groundY(x,z),z,rnd(0,6),k.startsWith('Grass')?rnd(1,1.6):rnd(0.9,1.6)])}
 for(const k in Bs)instanced(k,Bs[k])}

/* ---------------- characters ---------------- */
const WEAP=/sword|shield|axe|staff|wand|crossbow|dagger|spellbook|knife|bow|mug|Book|Throwable/i;
function makeChar(type,{keep=[],scale=1,hideHelmet=false}={}){const c=SU.clone(CH[type]);c.scale.setScalar(scale);
 c.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false}if(o.isMesh&&WEAP.test(o.name)&&!keep.includes(o.name))o.visible=false;if(hideHelmet&&/Helmet|Hat|Hood/i.test(o.name)&&o.isMesh)o.visible=false});
 const bones={};c.traverse(o=>{if(o.name&&!bones[o.name])bones[o.name]=o});return{root:c,bones}}
function attach(ch,model,bone='handslotr',s=1,pos=[0,0,0],rot=[0,0,0]){const m=M[model].clone(true);m.scale.setScalar(s);m.position.set(...pos);m.rotation.set(...rot);ch.b[bone].add(m);return m}
class Actor{constructor(type,opt={}){const c=makeChar(type,opt);this.o=c.root;this.b=c.bones;scene.add(this.o);this.mx=new THREE.AnimationMixer(this.o);this.acts={};this.cur=null;this.pos=this.o.position;this.ry=0;this.name=opt.name||'';this.look=0;this.lookW=0;this.speed=0}
 act(n){if(!this.acts[n]){const c=CLIPS[n];if(!c){console.warn('clip',n);return null}this.acts[n]=this.mx.clipAction(c)}return this.acts[n]}
 play(n,fade=0.3,{once=false,ts=1}={}){const a=this.act(n);if(!a||this.cur===n&&!once)return;const prev=this.cur?this.acts[this.cur]:null;a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=once;a.timeScale=ts;a.enabled=true;a.setEffectiveWeight(1);a.play();if(prev&&prev!==a)prev.crossFadeTo(a,fade,false);this.cur=n;return a}
 clipLen(n){return CLIPS[n]?CLIPS[n].duration:1}
 update(dt){this.mx.update(dt);this.o.rotation.y=this.ry;
  // head tracking toward player
  const h=this.b.head;if(h&&this.lookW>0.001){const dx=player.pos.x-this.pos.x,dz=player.pos.z-this.pos.z;let a=Math.atan2(dx,dz)-this.ry;a=Math.atan2(Math.sin(a),Math.cos(a));a=Math.max(-1.1,Math.min(1.1,a));this.look+=(a-this.look)*Math.min(1,dt*5);h.rotateY(this.look*this.lookW)}}
 faceTo(x,z,dt,k=6){const t=Math.atan2(x-this.pos.x,z-this.pos.z);let d=t-this.ry;d=Math.atan2(Math.sin(d),Math.cos(d));this.ry+=d*Math.min(1,dt*k);return Math.abs(d)}}

/* ---------------- NPC behaviours ---------------- */
const NPCS=[];
function near(a,r){return Math.hypot(a.pos.x-player.pos.x,a.pos.z-player.pos.z)<r}
class Walker{constructor(a,path,{walk='Walking_A',spd=1.3,pauseP=0.35,run=false}={}){this.a=a;this.path=path;this.i=0;this.walk=walk;this.spd=spd;this.pauseP=pauseP;this.state='walk';this.t=0;this.greeted=-99;this.run=run;a.pos.set(path[0][0],0,path[0][1]);a.play(walk)}
 update(dt,now){const a=this.a;a.lookW+=((near(a,7)?1:0)-a.lookW)*Math.min(1,dt*3);
  if(this.state==='walk'){if(!this.run&&near(a,4.2)&&now-this.greeted>25){this.greeted=now;this.state='greet';this.t=0;a.play('Idle_A',0.25);return}
   const[tx,tz]=this.path[this.i];const dx=tx-a.pos.x,dz=tz-a.pos.z,d=Math.hypot(dx,dz);if(d<0.3){this.i=(this.i+1)%this.path.length;if(!this.run&&Math.random()<this.pauseP){this.state='pause';this.t=0;this.dur=rnd(3,7);this.fid=pick(['Idle_B','Idle_A','scratch','Cheering','look']);a.play(this.fid==='scratch'||this.fid==='look'?'Idle_A':this.fid,0.35)}return}
   a.faceTo(tx,tz,dt,5);a.pos.x+=Math.sin(a.ry)*this.spd*dt;a.pos.z+=Math.cos(a.ry)*this.spd*dt;a.play(this.walk,0.3)}
  else if(this.state==='pause'){this.t+=dt;if(this.fid==='scratch')a.scratch=Math.max(0,Math.sin(Math.min(1,this.t/this.dur)*Math.PI))>0.2?1:0;if(this.fid==='look')a.ry+=Math.sin(this.t*1.3)*dt*0.8;if(this.t>this.dur){a.scratch=0;this.state='walk';a.play(this.walk,0.4)}}
  else if(this.state==='greet'){this.t+=dt;const d=a.faceTo(player.pos.x,player.pos.z,dt,6);if(this.t>0.35&&!this.waved){this.waved=1;a.play('Waving',0.25,{once:true});say(a,pick(['Bonjour !','Salut l\'ami !','Belle journée !','Bienvenue à Pierrefeu !','Hé, bonjour !']))}
   if(this.t>0.35+a.clipLen('Waving')+0.3){this.waved=0;this.state='walk';a.play(this.walk,0.4)}}}}
class Station{constructor(a,x,z,ry,seq,{greet=true,line,lookR=6}={}){this.a=a;a.pos.set(x,0,z);a.ry=ry;this.ry0=ry;this.seq=seq;this.k=0;this.t=0;this.greet=greet;this.line=line;this.lookR=lookR;this.greeted=-99;this.state='work';a.play(seq[0][0],0)}
 update(dt,now){const a=this.a;a.lookW+=((near(a,this.lookR)?0.9:0)-a.lookW)*Math.min(1,dt*3);this.t+=dt;
  if(this.state==='work'){if(this.greet&&near(a,4)&&now-this.greeted>30){this.greeted=now;this.state='greet';this.t=0;a.play('Waving',0.3,{once:true});if(this.line)say(a,this.line);return}
   const[n,dur,extra]=this.seq[this.k];if(extra==='scratch')a.scratch=this.t>0.4&&this.t<dur-0.4?1:0;if(extra==='drink')a.drink=this.t>0.3&&this.t<dur-0.3?1:0;
   if(this.t>dur){this.t=0;a.scratch=0;a.drink=0;this.k=(this.k+1)%this.seq.length;const nx=this.seq[this.k];a.play(nx[0],0.35,{once:!!nx[3]})}
   a.ry+=(this.ry0-a.ry)*Math.min(1,dt*2)}
  else{a.faceTo(player.pos.x,player.pos.z,dt,5);if(this.t>a.clipLen('Waving')+0.2){this.state='work';this.t=0;a.play(this.seq[this.k][0],0.4)}}}}

/* procedural gestures: scratch head / drink (raise right arm) */
const Q=new THREE.Quaternion(),E=new THREE.Euler();
function gestures(a,dt){a.scrW=(a.scrW||0)+(((a.scratch||0)?1:0)-(a.scrW||0))*Math.min(1,dt*6);a.drW=(a.drW||0)+(((a.drink||0)?1:0)-(a.drW||0))*Math.min(1,dt*5);
 const ua=a.b['upperarmr'],la=a.b['lowerarmr'],hd=a.b.head;if(!ua||!la)return;
 if(a.scrW>0.01){const w=a.scrW,t=performance.now()/1000;Q.setFromEuler(E.set(-0.5,0,-2.4));ua.quaternion.slerp(Q,w);Q.setFromEuler(E.set(0,0,-2.2+Math.sin(t*14)*0.25));la.quaternion.slerp(Q,w);if(hd){hd.rotateZ(0.18*w)}}
 if(a.drW>0.01){const w=a.drW;Q.setFromEuler(E.set(-1.1,0,-0.6));ua.quaternion.slerp(Q,w);Q.setFromEuler(E.set(0,0,-2.3));la.quaternion.slerp(Q,w);if(hd)hd.rotateX(-0.25*w)}}

/* speech bubbles */
const bubbles=[];
function say(a,txt){const d=document.createElement('div');d.className='hud';d.style.cssText='background:#fff8e6;border:2px solid #7a4a22;border-radius:12px;padding:4px 9px;font-weight:900;font-size:13px;color:#4a2a10;white-space:nowrap;transform:translate(-50%,-100%);transition:opacity .4s';d.textContent=txt;document.body.appendChild(d);bubbles.push({a,d,t:0})}
function updBubbles(dt){const v=new V3();for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.t+=dt;v.copy(b.a.pos);v.y+=2.55;v.project(cam);const vis=v.z<1;b.d.style.left=((v.x+1)/2*innerWidth)+'px';b.d.style.top=((1-v.y)/2*innerHeight)+'px';b.d.style.display=vis?'block':'none';if(b.t>2.6)b.d.style.opacity=0;if(b.t>3){b.d.remove();bubbles.splice(i,1)}}}

/* ---------------- populate ---------------- */
let player;const TALK=[];
function populate(){
 player=new Actor('Knight',{keep:['1H_Sword','Round_Shield']});player.pos.set(0,0,30);player.ry=Math.PI;player.play('Idle_A',0);
 // blacksmith
 const bram=new Actor('Barbarian',{name:'Bram'});attach(bram,'hammer','handslotr',1.0,[0,0,0],[0,0,0]);
 NPCS.push(new Station(bram,ANVIL.x,ANVIL.z-1.05,0,[['Hammering',6],['Idle_A',2.5],['Idle_B',3,'scratch'],['Hammering',7],['Interact',2.2]],{line:'Bienvenue à la forge !'}));
 TALK.push({a:bram,who:'Bram le forgeron',lines:['Le feu est chaud, l\'acier est prêt. Tu veux que j\'affûte ta lame ?'],opts:[['Affûter mon épée (10 or)',()=>{if(gold>=10){gold-=10;upd();return'Et voilà ! Elle coupe comme au premier jour.'}return'Il te manque quelques pièces, l\'ami.'}],['Au revoir',null]]});
 // potion seller
 const elwyn=new Actor('Mage',{name:'Elwyn'});
 NPCS.push(new Station(elwyn,19,7.9,Math.PI,[['Idle_A',4],['Interact',2.5],['Idle_B',3],['Use_Item',2.6,null,true],['Idle_A',3,'scratch']],{line:'Potions fraîches !'}));
 TALK.push({a:elwyn,who:'Elwyn l\'herboriste',lines:['Des potions, des élixirs, des remèdes… Qu\'est-ce qui te ferait plaisir ?'],opts:[['Potion de soin (8 or)',()=>buy(8,'soin')],['Potion de vigueur (12 or)',()=>buy(12,'vigueur')],['Rien, merci',null]]});
 // barkeeper
 const tx=TAV.x,tz=TAV.z;const bar=new Actor('Rogue_Hooded',{name:'Mireille'});
 NPCS.push(new Station(bar,tx+7.5,tz+2.2,0,[['Working_A',5],['Idle_A',3],['Interact',2.4],['Idle_B',3,'scratch']],{line:'Une chope, voyageur ?'}));
 TALK.push({a:bar,who:'Mireille la tavernière',lines:['Bienvenue au Sanglier ! La bière est fraîche et le ragoût mijote.'],opts:[['Une bière (3 or)',()=>{if(gold<3)return'Pas d\'or, pas de bière !';gold-=3;upd();setTimeout(()=>playerDrink(),300);return'Et une chope, une !'}],['Des nouvelles ?',()=>pick(['On dit qu\'un loup rôde près de l\'étang.','Le meunier cherche de l\'aide pour ses sacs.','Bram forge la meilleure lame du royaume.'])],['Au revoir',null]]});
 // tavern drinkers (seated)
 const tSeats=SEATS.filter(s=>s.table);const types=['Rogue','Barbarian','Mage','Knight','Rogue_Hooded'];
 for(let i=0;i<5;i++){const s=tSeats[i*2%tSeats.length];s.taken=1;const a=new Actor(types[i%5],{hideHelmet:true});attach(a,'jar_C_small','handslotr',0.9,[0,0.05,0],[0,0,0]);
  const seq=[['Sit_Chair_Idle',rnd(3,5)],['Sit_Chair_Idle',3.2,'drink'],['Sit_Chair_Idle',rnd(2,4)],['Sit_Chair_Idle',2.6,'scratch'],['Sit_Chair_Idle',3,'drink']];
  const st=new Station(a,s.x,s.z,s.ry,seq,{greet:false,lookR:5});a.pos.y=s.y;st.k=i%seq.length;NPCS.push(st)}
 // tavern: standing drinker & dancer
 {const a=new Actor('Barbarian',{});attach(a,'jar_C_small','handslotr',0.9);NPCS.push(new Station(a,tx+12.6,tz+5.6,-Math.PI/2,[['Idle_A',4],['Idle_A',3,'drink'],['Idle_B',3],['Cheering',2.6]],{greet:false}));SEATS.find(s=>s.stool&&Math.abs(s.x-(tx+12.3))<0.5);}
 {const a=new Actor('Rogue',{});NPCS.push(new Station(a,tx+7.5,tz+9.8,Math.PI,[['Cheering',3],['Cheering',3],['Idle_B',2],['Waving',2.4]],{greet:false}))}
 // stool at bar
 {const s=SEATS.filter(s=>s.stool)[1];s.taken=1;const a=new Actor('Mage',{});attach(a,'jar_C_small','handslotr',0.9);const st=new Station(a,s.x,s.z,s.ry,[['Sit_Chair_Idle',4],['Sit_Chair_Idle',3,'drink'],['Sit_Chair_Idle',5]],{greet:false});a.pos.y=0.12;NPCS.push(st)}
 // villagers walking
 const loops=[
  [[-20,-3],[20,-3],[30,-3],[30,3],[0,4.5],[-30,3]],
  [[0,40],[0,14],[11,11],[11,-11],[-11,-11],[-11,11],[0,14]],
  [[-50,2],[-10,2],[-10,-10],[10,-10],[10,2],[50,2],[50,-2],[-50,-2]],
  [[2,-50],[2,-14],[-12,-12],[-12,12],[2,14],[2,45],[-2,45],[-2,-50]],
  [[45,-3],[60,-3],[60,3],[25,3],[25,-3]],
  [[-40,3],[-40,6],[-16,6],[-16,-6],[-40,-6]]];
 const vt=['Rogue','Rogue_Hooded','Mage','Barbarian','Rogue','Mage'];const wk=['Walking_A','Walking_B','Walking_C','Walking_A','Walking_B','Walking_C'];
 loops.forEach((p,i)=>{const a=new Actor(vt[i],{name:'Villageois'});NPCS.push(new Walker(a,p,{walk:wk[i],spd:rnd(1.1,1.5)}))});
 // kid running around plaza
 {const a=new Actor('Rogue',{scale:0.72});NPCS.push(new Walker(a,[[7,7],[7,-7],[-7,-7],[-7,7]],{walk:'Running_A',spd:3.6,run:true}))}
 // two chatting on plaza
 {const a=new Actor('Barbarian',{});const b=new Actor('Rogue_Hooded',{});NPCS.push(new Station(a,-5,-6,Math.atan2(1.6,0),[['Interact',2.4],['Idle_A',3],['Idle_B',2.5,'scratch'],['Cheering',2.5],['Idle_A',3]],{line:'Oh, bonjour !'}));NPCS.push(new Station(b,-5,-4.4,Math.PI,[['Idle_A',3],['Interact',2.4],['Cheering',2.5],['Idle_B',3],['Idle_A',2.4]],{greet:false}))}
 // sitting on stool by stall, lying under tree, sitting on floor
 {const a=new Actor('Mage',{});addStatic('stall-stool',-9.5,0.03,6.2,0,TS);NPCS.push(new Station(a,-9.5,6.2,Math.PI*0.75,[['Sit_Chair_Idle',6],['Sit_Chair_Idle',3,'scratch'],['Sit_Chair_Idle',5]],{greet:false}));a.pos.y=0.55}
 {const a=new Actor('Rogue',{});NPCS.push(new Station(a,8.8,23.5,2.2,[['Lie_Idle',30]],{greet:false,lookR:0}))}
 {const a=new Actor('Rogue_Hooded',{});NPCS.push(new Station(a,-21,38.5,0.5,[['Sit_Floor_Idle',8],['Sit_Floor_Idle',4,'scratch'],['Sit_Floor_Idle',8]],{greet:false}))}
 // woodcutter
 {const a=new Actor('Barbarian',{});attach(a,'hammer','handslotr',1.0);const x=-70,z=36;NPCS.push(new Station(a,x,z,0.6,[['Chopping',8],['Idle_A',2],['Idle_B',3,'scratch'],['Chopping',8]],{line:'Fais attention aux copeaux !'}));a.pos.y=groundY(x,z)}
 // fisherman
 {const a=new Actor('Knight',{hideHelmet:true});const x=POND.x-POND.r-0.6,z=POND.z;NPCS.push(new Station(a,x,z,Math.PI/2,[['Fishing_Idle',12],['Idle_B',3,'scratch'],['Fishing_Idle',12]],{line:'Chut… ça mord !'}));a.pos.y=groundY(x,z)}
 // guard at east gate
 {const a=new Actor('Knight',{keep:['1H_Sword','Badge_Shield']});NPCS.push(new Station(a,58,5,-Math.PI/2,[['Idle_A',6],['Idle_B',4,'scratch'],['Idle_A',6]],{line:'Halte ! Ah, c\'est toi. Passe.'}))}
 // carpenter/sweeper near house
 {const a=new Actor('Rogue',{});NPCS.push(new Station(a,-30,5.5,0,[['Working_B',6],['Idle_A',2],['Working_A',5]],{line:'Belle maison, hein ?'}))}
 flushStatic();
}

/* ---------------- player ---------------- */
let gold=25;const pots={soin:0,vigueur:0};
function upd(){$('gold').textContent=gold+' or';const t=[pots.soin?pots.soin+' soin':'',pots.vigueur?pots.vigueur+' vigueur':''].filter(Boolean).join(' · ');$('pots').style.display=t?'block':'none';$('pots').textContent='Potions : '+t}
function buy(c,k){if(gold<c)return'Hélas, tu n\'as pas assez d\'or.';gold-=c;pots[k]++;upd();return'Merci ! Prends-en soin, elle est précieuse.'}
let pState='free',pT=0,seat=null;
function playerDrink(){if(pState!=='free')return;pState='anim';pT=player.clipLen('Use_Item');player.play('Use_Item',0.2,{once:true})}
const input={x:0,y:0,run:false};let camYaw=0,camPitch=0.42,camDist=7.5;
function updatePlayer(dt){const p=player;
 if(pState==='sit'){p.play('Sit_Chair_Idle',0.4);if(Math.hypot(input.x,input.y)>0.5){pState='free';p.pos.y=0;}return}
 if(pState==='anim'){pT-=dt;if(pT<=0)pState='free';return}
 const m=Math.hypot(input.x,input.y);
 if(m>0.08){const run=input.run||m>0.92;const sp=run?5.6:2.3;const ang=Math.atan2(input.x,-input.y)+camYaw+Math.PI;
  let d=ang-p.ry;d=Math.atan2(Math.sin(d),Math.cos(d));p.ry+=d*Math.min(1,dt*10);
  const k=Math.min(1,m)*sp;p.pos.x+=Math.sin(ang)*k*dt;p.pos.z+=Math.cos(ang)*k*dt;collide(p.pos,0.42);
  p.play(run?'Running_A':'Walking_A',0.22);const a=p.acts[p.cur];if(a)a.timeScale=run?1:Math.max(0.6,m*1.15)}
 else p.play('Idle_A',0.3);
 p.pos.y=groundY(p.pos.x,p.pos.z)}

/* ---------------- input ---------------- */
const touches={};let lastWave=0;
canvas.addEventListener('pointerdown',e=>{const left=e.clientX<innerWidth*0.5;touches[e.pointerId]={left,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY};if(left){const s=$('stick');s.style.display='block';s.style.left=(e.clientX-60)+'px';s.style.top=(e.clientY-60)+'px'}canvas.setPointerCapture(e.pointerId);$('hint').style.opacity=0});
canvas.addEventListener('pointermove',e=>{const t=touches[e.pointerId];if(!t)return;const dx=e.clientX-t.x,dy=e.clientY-t.y;t.x=e.clientX;t.y=e.clientY;
 if(t.left){let sx=(t.x-t.x0)/55,sy=(t.y-t.y0)/55;const l=Math.hypot(sx,sy);if(l>1){sx/=l;sy/=l}input.x=sx;input.y=sy;$('knob').style.transform='translate('+sx*34+'px,'+sy*34+'px)'}
 else{camYaw-=dx*0.008;camPitch=Math.max(0.12,Math.min(1.15,camPitch+dy*0.005))}});
const up=e=>{const t=touches[e.pointerId];if(!t)return;if(t.left){input.x=input.y=0;$('stick').style.display='none';$('knob').style.transform=''}delete touches[e.pointerId]};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
const K={};addEventListener('keydown',e=>{K[e.key.toLowerCase()]=1});addEventListener('keyup',e=>{K[e.key.toLowerCase()]=0});
$('bRun').onclick=()=>{input.run=!input.run;$('bRun').textContent=input.run?'Marcher':'Courir'};
$('bWave').onclick=()=>{if(pState!=='free')return;pState='anim';pT=player.clipLen('Waving');player.play('Waving',0.2,{once:true});
 for(const n of NPCS)if(near(n.a,9)&&n.state!=='greet'&&n.a.cur!=='Lie_Idle'&&!n.a.cur?.startsWith('Sit')){n.greeted=-99;if(n instanceof Walker){n.state='greet';n.t=0}else{n.state='greet';n.t=0;n.a.play('Waving',0.3,{once:true})}}};
let talkTarget=null,seatTarget=null;
$('bTalk').onclick=()=>{if(talkTarget)openTalk(talkTarget)};
$('bSit').onclick=()=>{if(pState==='sit'){pState='free';player.pos.y=0;return}if(!seatTarget)return;pState='sit';player.pos.set(seatTarget.x,seatTarget.y+(seatTarget.stool?0.12:0),seatTarget.z);player.ry=seatTarget.ry;player.play('Sit_Chair_Idle',0.3)};
function openTalk(t){const d=$('dlg');d.style.display='block';$('dWho').textContent=t.who;$('dTxt').textContent=t.lines[0];const o=$('dOpts');o.innerHTML='';
 for(const[l,f]of t.opts){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{if(!f){d.style.display='none';return}$('dTxt').textContent=f()};o.appendChild(b)}
 t.a.play('Interact',0.3,{once:true})}

/* ---------------- minimap ---------------- */
const mc=$('mapc').getContext('2d');let mapBase=null;
function drawMapBase(){const c=document.createElement('canvas');c.width=c.height=600;const x=c.getContext('2d');const S=600/260,o=300;x.fillStyle='#6f9f4a';x.fillRect(0,0,600,600);
 x.fillStyle='#4f7f35';for(let i=0;i<500;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*120+30;x.beginPath();x.arc(o+Math.cos(a)*r*S,o+Math.sin(a)*r*S,2.4,0,7);x.fill()}
 x.fillStyle='#cfc6b0';x.fillRect(o-66*S,o-3*S,132*S,6*S);x.fillRect(o-3*S,o-60*S,6*S,114*S);x.fillRect(o-12*S,o-12*S,24*S,24*S);
 x.fillStyle='#4f9fd8';x.beginPath();x.arc(o+POND.x*S,o+POND.z*S,POND.r*S,0,7);x.fill();
 for(const b of BUILD){x.fillStyle='#a8553a';x.fillRect(o+b.x0*S,o+b.z0*S,(b.x1-b.x0)*S,(b.z1-b.z0)*S)}mapBase=c}
function drawMap(){if(!mapBase)drawMapBase();const S=600/260,o=300;mc.save();mc.clearRect(0,0,236,236);mc.translate(118,118);mc.rotate(camYaw-Math.PI);const z=1.25;mc.drawImage(mapBase,-(o+player.pos.x*S)*z,-(o+player.pos.z*S)*z,600*z,600*z);mc.restore();
 mc.fillStyle='#ffd23a';mc.strokeStyle='#4a2a10';mc.lineWidth=3;mc.beginPath();mc.moveTo(118,104);mc.lineTo(108,126);mc.lineTo(118,121);mc.lineTo(128,126);mc.closePath();mc.save();mc.translate(118,118);mc.rotate(-(player.ry-camYaw));mc.translate(-118,-118);mc.fill();mc.stroke();mc.restore()}

/* ---------------- main loop ---------------- */
const clock=new THREE.Clock();let fpsA=60,lastPlace='',sparkT=0;const sparks=[];
const camPos=new V3(),camTgt=new V3();
function inside(){for(const b of BUILD)if(player.pos.x>b.x0&&player.pos.x<b.x1&&player.pos.z>b.z0&&player.pos.z<b.z1)return b;return null}
function tick(){const dt=Math.min(0.05,clock.getDelta());const now=clock.elapsedTime;
 if(K.w||K.z||K.arrowup)input.y=-1;else if(K.s||K.arrowdown)input.y=1;else if(!Object.values(touches).some(t=>t.left))input.y=0;
 if(K.a||K.q||K.arrowleft)input.x=-1;else if(K.d||K.arrowright)input.x=1;else if(!Object.values(touches).some(t=>t.left))input.x=0;
 updatePlayer(dt);player.update(dt);
 for(const n of NPCS){const far=Math.hypot(n.a.pos.x-player.pos.x,n.a.pos.z-player.pos.z)>70;n.update(dt,now);if(far&&Math.random()<0.6){n.a.o.visible=false;continue}n.a.o.visible=true;n.a.update(dt);gestures(n.a,dt)}
 // roofs & camera
 const inB0=inside();const inB=inB0&&!inB0.open?inB0:null;for(const b of BUILD){b.roof.visible=b!==inB}
 const tDist=inB?(inB.x1-inB.x0>12?10:8.5):7.5,tPitch=inB?1.22:camPitch;camDist+=(tDist-camDist)*Math.min(1,dt*3);
 const cp=tPitch;camTgt.set(player.pos.x,player.pos.y+1.5,player.pos.z);camPos.set(camTgt.x+Math.sin(camYaw)*Math.cos(cp)*camDist,camTgt.y+Math.sin(cp)*camDist,camTgt.z+Math.cos(camYaw)*Math.cos(cp)*camDist);
 camPos.y=Math.max(camPos.y,groundY(camPos.x,camPos.z)+0.6);cam.position.lerp(camPos,Math.min(1,dt*8));cam.lookAt(camTgt);
 sun.position.set(player.pos.x+30,60,player.pos.z+22);sun.target.position.set(player.pos.x,0,player.pos.z);
 // place name
 let pl='Pierrefeu';if(inB0)pl=inB0.name;else{for(const p of PLACES)if(player.pos.x>p.x0&&player.pos.x<p.x1&&player.pos.z>p.z0&&player.pos.z<p.z1)pl=p.name;if(Math.hypot(player.pos.x,player.pos.z)>80&&pl==='Pierrefeu')pl='La grande forêt'}
 if(pl!==lastPlace){lastPlace=pl;$('place').textContent=pl}
 // interaction targets
 talkTarget=null;let bd=4.2;for(const t of TALK){const d=Math.hypot(t.a.pos.x-player.pos.x,t.a.pos.z-player.pos.z);if(d<bd){bd=d;talkTarget=t}}
 $('bTalk').classList.toggle('hide',!talkTarget);if(!talkTarget)$('dlg').style.display='none';
 seatTarget=null;if(pState!=='sit'){let sd=1.6;for(const s of SEATS){if(s.taken)continue;const d=Math.hypot(s.x-player.pos.x,s.z-player.pos.z);if(d<sd){sd=d;seatTarget=s}}}
 $('bSit').classList.toggle('hide',!seatTarget&&pState!=='sit');$('bSit').textContent=pState==='sit'?'Se lever':'S\'asseoir';
 // forge fx
 if(FX.fire){const f=0.75+0.25*Math.sin(now*13)*Math.sin(now*7.3);FX.forgeLight.intensity=24+14*f;FX.fire.material.color.setHSL(0.07,1,0.45+0.1*f)}
 if(NPCS[0]&&NPCS[0].a.cur==='Hammering'){sparkT-=dt;if(sparkT<=0){sparkT=CLIPS.Hammering.duration/ (CLIPS.Hammering.duration>1.2?2:1);if(near(NPCS[0].a,30))for(let i=0;i<10;i++)spark()}}
 updSparks(dt);updBubbles(dt);
 R.render(scene,cam);drawMap();
 fpsA=fpsA*0.95+(1/Math.max(dt,0.001))*0.05;if(QS.has('fps'))$('fps').textContent=Math.round(fpsA)+' fps';
 requestAnimationFrame(tick)}
const spGeo=new THREE.SphereGeometry(0.035,4,3),spMat=new THREE.MeshBasicMaterial({color:'#ffcf5a'});
function spark(){const m=new THREE.Mesh(spGeo,spMat);m.position.set(ANVIL.x,1.05,ANVIL.z);scene.add(m);sparks.push({m,v:new V3(rnd(-2,2),rnd(1.5,3.5),rnd(-2,2)),t:0})}
function updSparks(dt){for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.t+=dt;s.v.y-=9*dt;s.m.position.addScaledVector(s.v,dt);if(s.t>0.6||s.m.position.y<0){scene.remove(s.m);sparks.splice(i,1)}}}

/* ---------------- boot ---------------- */
(async()=>{await loadAll();layout();forest();populate();upd();
 $('lpct').textContent='Prêt !';const go=$('go');go.style.display='block';
 const start=()=>{$('load').style.display='none';clock.getDelta();setTimeout(()=>$('hint').style.opacity=0,7000)};
 go.onclick=start;if(QS.has('auto'))start();
 window.__G={player,NPCS,cam,input,set yaw(v){camYaw=v},set pitch(v){camPitch=v},R,scene};
 requestAnimationFrame(tick);window.done=1})();
