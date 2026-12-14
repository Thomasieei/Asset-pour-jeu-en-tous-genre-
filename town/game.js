import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const $=id=>document.getElementById(id);
const QS=new URLSearchParams(location.search);
const TS=3;               // taille d'une case
const CS=0.833;           // échelle des personnages et meubles KayKit (porte = 1,4 x personnage)
const FK={jar_A_large:0.55,jar_B_medium:0.6,jar_C_small:0.75,jar_D_large:0.55,table_round_A:0.8,lamp_standing:0.8,anvil:1.0,chair_stool_wood:1.2,kitchencounter_straight_A:1,table_medium_long:1,stew_pot:0.9,axe:1};
const KP={lantern:1.8,'stall-red':2.0,stall:2.0,'stall-stool':2.0,cart:2.3,'cart-high':2.3,hedge:3,'fountain-round':2.4,'fountain-center':2.4,'banner-red':3.4,'banner-green':3.4};
const NAT={Walking_A:0.75,Walking_B:0.86,Walking_C:0.49,Running_A:1.82,Running_B:1.7};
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
function resize(){const w=innerWidth,h=Math.max(canvas.clientHeight||0,innerHeight);R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:50;cam.updateProjectionMatrix()}
addEventListener('resize',resize);if(window.visualViewport)visualViewport.addEventListener('resize',resize);setInterval(resize,1000);resize();
const hemi=new THREE.HemisphereLight('#fff4dc','#5a6a3a',1.35);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff0d2',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const SC=26;Object.assign(sun.shadow.camera,{left:-SC,right:SC,top:SC,bottom:-SC,near:1,far:120});sun.shadow.bias=-0.0005;sun.shadow.normalBias=0.04;
scene.add(sun,sun.target);
// sky dome gradient
{const g=new THREE.SphereGeometry(380,24,12);const c=[];const top=new THREE.Color('#5aa7e8'),bot=new THREE.Color('#d9eef8');const p=g.attributes.position;for(let i=0;i<p.count;i++){const t=Math.max(0,p.getY(i)/380);const col=bot.clone().lerp(top,Math.pow(t,0.6));c.push(col.r,col.g,col.b)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false})))}

/* ---------------- loading ---------------- */
const TOWN=['wall-wood','wall-wood-doorway-round','wall-wood-window-shutters','wall-wood-window-glass','wall','wall-doorway-round','wall-window-shutters','wall-window-glass','pillar-wood','pillar-stone','planks','road','fountain-round','fountain-center','stall','stall-red','stall-stool','lantern','cart','cart-high','tree-high-round','tree-crooked','fence','fence-gate','hedge','banner-red','banner-green','chimney','rock-large','rock-wide','windmill','wheel','overhang','poles','stairs-wood','wall-wood-door'];
const FOREST=['Tree_1_A_Color1','Tree_1_B_Color1','Tree_2_A_Color1','Tree_2_C_Color1','Tree_3_A_Color1','Tree_4_A_Color1','Tree_4_B_Color1','Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1','Bush_4_A_Color1','Rock_1_A_Color1','Rock_2_A_Color1','Rock_3_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1'];
const FURN=['axe','table_medium','table_medium_long','chair_A_wood','chair_B_wood','chair_stool_wood','shelf_A_big','shelf_B_large_decorated','bed_single_A','bed_double_A','rug_rectangle_A','rug_oval_A','cabinet_medium_decorated','lamp_standing','book_set','pictureframe_large_A','table_small','anvil','grindstone','hammer','tongs','bucket_metal','lantern','torch','table_round_A','stew_pot','jar_A_large','jar_B_medium','jar_C_small','jar_D_large','plate','crate_carrots','kitchencounter_straight_A','food_dinner','Fuel_A_Barrel','Fuel_A_Barrels','Iron_Bars_Stack_Small','Wood_Log_Stack','Pallet_Wood_Covered_A','Textiles_Stack_Large_Colored'];
const CHARS=['Knight','Barbarian','Mage','Rogue','Rogue_Hooded'];
const ANIMS=['General','MovementBasic','Simulation','Tools'];
const M={},CH={},CLIPS={},IMG={};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
async function loadAll(){const groups=['chars','anims','town','furn','forest'];if(window.PACKS){Object.assign(IMG,window.PACKS.ui);const parse=b=>new Promise((res,rej)=>loader.parse(b,'',res,rej));const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};let n=0;const tot=groups.reduce((t,g)=>t+Object.keys(window.PACKS[g]).length,0);for(const g of groups)for(const[k,v]of Object.entries(window.PACKS[g])){try{const gl=await parse(b64(v));if(g==='chars')CH[k]=gl.scene;else if(g==='anims'){for(const a of gl.animations)CLIPS[a.name]=a}else M[k]=gl.scene}catch(e){console.warn('bad',k)}n++;if(n%8===0){$('lfill').style.width=(n/tot*100)+'%';$('lpct').textContent=Math.round(n/tot*100)+' %';await new Promise(r=>setTimeout(r,0))}}for(const k in M)M[k].traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return}let got=0;const est=5.6e6;
 const ui=await (await fetch('pack/ui.json')).json();Object.assign(IMG,ui);
 const parse=b=>new Promise((res,rej)=>loader.parse(b,'',res,rej));
 const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
 const data={};
 await Promise.all(groups.map(async g=>{const r=await fetch('pack/'+g+'.json');const rd=r.body.getReader();const parts=[];for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$('lfill').style.width=Math.min(95,got/est*100)+'%';$('lpct').textContent=(got/1e6).toFixed(1)+' Mo'}
  const txt=new TextDecoder().decode(await new Blob(parts).arrayBuffer());data[g]=JSON.parse(txt)}));
 $('lpct').textContent='Construction du village…';
 for(const g of groups)for(const[n,s]of Object.entries(data[g])){try{const gl=await parse(b64(s));if(g==='chars')CH[n]=gl.scene;else if(g==='anims'){for(const a of gl.animations)CLIPS[a.name]=a}else M[n]=gl.scene}catch(e){console.warn('bad',n,e)}}
 $('lfill').style.width='100%';
 for(const k in M)M[k].traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
}
/* ---------------- static batching ---------------- */
const STATIC=new THREE.Group();scene.add(STATIC);
const batches=new Map();
const FURNSET=new Set(FURN);
function addStatic(name,x,y,z,ry=0,s=1,sy){const src=M[name];if(FURNSET.has(name)){s=CS*(FK[name]||1);sy=undefined}else if(KP[name]){s=KP[name];sy=undefined}if(!src){console.warn('no',name);return}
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
 BUILD.push({name,x0,z0,x1,z1,roof:rg});return{x0,z0,x1,z1,H,door}}
const WALLCOL={wood:'#e9e1d0',stone:'#d8d3c8'};
function makeRoof(x0,z0,x1,z1,H,col,style){const g=new THREE.Group();const ov=0.75;const alongX=(x1-x0)>=(z1-z0);
 const L=alongX?x1-x0:z1-z0,W=alongX?z1-z0:x1-x0;const rise=W*(W>10?0.42:0.58);
 const mat=new THREE.MeshLambertMaterial({color:col}),trim=new THREE.MeshLambertMaterial({color:'#7a4a22'}),gab=new THREE.MeshLambertMaterial({color:WALLCOL[style]||'#e9e1d0'});
 const half=W/2+ov,slope=Math.hypot(half,rise+ov*rise/(W/2));
 for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(L+ov*2,0.34,Math.hypot(W/2+ov,rise+ov*rise/(W/2))),mat);const ang=Math.atan2(rise,W/2);p.rotation.x=s*ang;p.position.set(0,H+rise/2-0.08-ov*rise/(W/2)/2,s*(W/4+ov/2)*1);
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
 addStatic('fountain-round',0,0.03,0,0,TS);addStatic('fountain-center',0,0.03,0,0,TS);circ(0,0,2.6);
 // ===== buildings =====
 const tav=house({name:'La Taverne du Sanglier',x0:-28.5,z0:-22.5,w:5,d:4,floors:2,style:'stone',door:['s',2],win:[['s',0],['s',1],['s',3],['s',4],['w',1],['e',1],['n',1],['n',3]],roof:'#b8452f'});
 lane(-21,-9,-4.5);
 addStatic('banner-red',-16.5+2.6,2.9,-10.25,0,TS);addStatic('banner-green',-16.5-2.6,2.9,-10.25,0,TS);
 addStatic('chimney',-25.5,8.2,-19.5,0,TS);
 const h1=house({name:'Maison d\'Elio',x0:-25.5,z0:8.5,w:3,d:3,door:['n',1],win:[['n',0],['n',2],['w',1],['e',1]],roof:'#2f8f7a'});lane(-21,4.5,7.5);
 const h2=house({name:'Maison du meunier',x0:-45.5,z0:8.5,w:4,d:3,style:'stone',door:['n',1],win:[['n',3],['e',1],['w',1],['s',1],['s',2]],roof:'#c9503c'});lane(-40.5,4.5,7.5);
 const pot=house({name:'Échoppe d\'Elwyn',x0:14.5,z0:8.5,w:3,d:3,door:['n',1],win:[['n',0],['n',2],['e',1]],roof:'#7a52b8'});lane(19,4.5,7.5);
 const h3=house({name:'Maison de Pierrick',x0:29.5,z0:8.5,w:3,d:4,style:'stone',door:['n',1],win:[['n',0],['e',1],['e',2],['w',2]],roof:'#2f6f9a'});lane(34,4.5,7.5);
 const h4=house({name:'Maison de Lise',x0:29.5,z0:-21.5,w:4,d:3,door:['s',1],win:[['s',0],['s',3],['n',1],['n',2],['e',1]],roof:'#d0873a'});lane(35.5,-7.5,-4.5);
 const h5=house({name:'Maison du garde',x0:5.5,z0:-38.5,w:3,d:3,style:'stone',door:['w',1],win:[['n',1],['s',1],['e',1]],roof:'#8f3a3a'});
 const h6=house({name:'Maison d\'Anselme',x0:-14.5,z0:24.5,w:3,d:3,door:['e',1],win:[['n',1],['s',1],['w',1]],roof:'#3f7f4a'});road(4.5,-34);road(-4.5,29);
 // forge: open workshop
 forge(14.5,-20.5);
 // interiors
 tavernInside(tav);homeInside(h1,1);homeInside(h2,2);homeInside(h3,3);homeInside(h4,4);homeInside(h5,5);homeInside(h6,6);potionInside(pot);
 // market stalls at plaza
 for(const[x,z,r,n]of[[8,-8,Math.PI*0.75,'stall'],[-8,8,-Math.PI*0.25,'stall-red'],[8.5,8.5,Math.PI*0.25,'stall'],[-8.5,-8.5,-Math.PI*0.75,'stall-red']]){addStatic(n,x,0.03,z,r,TS);circ(x,z,1.4)}
 addStatic('stall-red',19,0.03,6.2,Math.PI/2,TS);circ(19,6.2,1.6);
 for(const[x,z]of[[19.25,5.3],[19.0,6.9],[19.1,6.1]])addStatic(pick(['jar_A_large','jar_B_medium','jar_C_small','jar_D_large']),x,0.74,z,rnd(0,6),1);
 // crates/barrels on plaza
 for(const[x,z,n]of[[10.5,-11,'Fuel_A_Barrels'],[-11,10.5,'crate_carrots'],[11,10,'Textiles_Stack_Large_Colored'],[-11,-10.5,'Pallet_Wood_Covered_A']]){addStatic(n,x,0.03,z,rnd(0,6),1.2);circ(x,z,0.9)}
 for(const[x,z]of[[-12.8,-5],[-12.8,5],[12.8,-5],[12.8,5],[-5,-12.8],[5,-12.8],[-5,12.8],[5,12.8]]){for(let i=0;i<3;i++)addStatic(pick(['Bush_1_A_Color1','Bush_2_A_Color1','Bush_4_A_Color1']),x+(Math.abs(x)>12?0:(i-1)*1.2),0,z+(Math.abs(z)>12?0:(i-1)*1.2),rnd(0,6),0.75)}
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
 for(const[x,z]of[[-34,-6],[-37,-6],[24,-6.5],[27,-6.5],[-30,6],[44,6],[48,6],[-48,-6]])for(let i=0;i<3;i++)addStatic(pick(['Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1']),x+(i-1)*1.3,0,z,rnd(0,6),0.8);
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
 addStatic('bucket_metal',x0+3.4,0,z0+5.8,0,1.2);
 addStatic('Wood_Log_Stack',x0+1.2,0,z0+7.4,0,1.1);circ(x0+1.2,z0+7.4,0.8);
}
const ANVIL=new V3();const FX={};
// aménagement intérieur dans un repère local : l'avant (porte) en -z, le fond en +z
function frame(h){const{x0,z0,x1,z1,door}=h;const cx=(x0+x1)/2,cz=(z0+z1)/2;const side=door[0];const ns=side==='n'||side==='s';const W=ns?x1-x0:z1-z0,D=ns?z1-z0:x1-x0;
 const doorX=(door[1]+0.5)*TS-W/2;const dx=side==='s'||side==='e'?-doorX:doorX;
 const map={n:(lx,lz)=>[cx+lx,cz+lz],s:(lx,lz)=>[cx-lx,cz-lz],w:(lx,lz)=>[cx+lz,cz-lx],e:(lx,lz)=>[cx-lz,cz+lx]}[side];const rot={n:0,s:Math.PI,w:Math.PI/2,e:-Math.PI/2}[side];
 return{W,D,doorX:side==='n'||side==='w'?doorX:-doorX,
  put(n,lx,lz,ry=0,y=0.06){const[x,z]=map(lx,lz);addStatic(n,x,y,z,ry+rot,1)},
  box(ax,az,bx,bz){const[a,b]=map(ax,az),[c,d]=map(bx,bz);boxW(a,b,c,d)},
  seat(lx,lz,ry){const[x,z]=map(lx,lz);SEATS.push({x,z,ry:ry+rot,y:0.06})},
  pt(lx,lz){return map(lx,lz)}}}
const LAYOUTS=[
 f=>{const{W,D}=f;const L=-W/2,Rr=W/2,B=D/2,F=-D/2;
  f.put('bed_double_A',L+1.4,B-1.5,Math.PI);f.box(L+0.3,B-2.9,L+2.6,B-0.2);
  f.put('table_small',L+3.0,B-0.6,0);f.put('book_set',L+3.0,B-0.6,0,0.62);
  f.put('cabinet_medium_decorated',Rr-0.6,B-1.4,-Math.PI/2);f.box(Rr-1.1,B-2.3,Rr-0.2,B-0.5);
  f.put('table_medium',Rr-2.2,F+2.6,0);f.box(Rr-3,F+2.1,Rr-1.4,F+3.1);f.put('food_dinner',Rr-2.2,F+2.6,0,0.82);
  f.put('chair_A_wood',Rr-2.2,F+1.7,0);f.seat(Rr-2.2,F+1.7,0);f.put('chair_A_wood',Rr-2.2,F+3.5,Math.PI);f.seat(Rr-2.2,F+3.5,Math.PI);
  f.put('rug_rectangle_A',-0.4,0.6,Math.PI/2,0.07);f.put('lamp_standing',L+0.5,F+0.6,0);f.put('Fuel_A_Barrel',L+0.6,F+1.8,0);f.box(L+0.2,F+1.4,L+1,F+2.2)},
 f=>{const{W,D}=f;const L=-W/2,Rr=W/2,B=D/2,F=-D/2;
  f.put('bed_single_A',Rr-0.9,B-1.4,Math.PI);f.box(Rr-1.7,B-2.8,Rr-0.2,B-0.2);
  f.put('shelf_A_big',L+0.45,0.4,Math.PI/2);f.box(L+0.2,-0.6,L+0.8,1.4);
  f.put('table_medium',L+2.4,B-1.6,0);f.box(L+1.6,B-2.1,L+3.2,B-1.1);f.put('plate',L+2.4,B-1.6,0,0.82);
  f.put('chair_B_wood',L+2.4,B-2.5,0);f.seat(L+2.4,B-2.5,0);
  f.put('rug_oval_A',0.3,-0.3,0,0.07);f.put('lamp_standing',Rr-0.5,F+0.6,0);
  f.put('Wood_Log_Stack',Rr-0.9,F+1.3,0);f.box(Rr-1.6,F+0.6,Rr-0.2,F+2)},
 f=>{const{W,D}=f;const L=-W/2,Rr=W/2,B=D/2,F=-D/2;
  f.put('bed_single_A',L+0.9,B-1.4,Math.PI);f.box(L+0.2,B-2.8,L+1.7,B-0.2);f.put('bed_single_A',L+2.5,B-1.4,Math.PI);f.box(L+1.8,B-2.8,L+3.3,B-0.2);
  f.put('shelf_B_large_decorated',Rr-0.45,F+2.2,-Math.PI/2);f.box(Rr-0.8,F+1.1,Rr-0.2,F+3.3);
  f.put('table_medium_long',Rr-2.4,B-1.5,0);f.box(Rr-3.8,B-2,Rr-1,B-1);f.put('food_dinner',Rr-2.9,B-1.5,0,0.82);f.put('jar_C_small',Rr-1.8,B-1.5,0,0.82);
  for(const xx of[Rr-3.2,Rr-1.6]){f.put('chair_A_wood',xx,B-2.4,0);f.seat(xx,B-2.4,0)}
  f.put('rug_rectangle_A',0,-0.2,0,0.07);f.put('Fuel_A_Barrels',L+0.8,F+0.8,0);f.box(L+0.1,F+0.1,L+1.6,F+1.6)}];
function homeInside(h,k){LAYOUTS[k%LAYOUTS.length](frame(h))}
function tavernInside(t){const{x0,z0,x1,z1}=t;
 // bar along north wall
 for(let i=0;i<4;i++){addStatic('kitchencounter_straight_A',x0+4+i*1.95,0.06,z0+3.2,Math.PI,1.6)}boxW(x0+3,z0+2.4,x0+11.8,z0+4);
 for(let i=0;i<4;i++){addStatic('chair_stool_wood',x0+4.3+i*2,0.06,z0+5.3,0,1.5);SEATS.push({x:x0+4.3+i*2,z:z0+5.3,ry:Math.PI,y:0.06,stool:1})}
 addStatic('Fuel_A_Barrels',x0+1.3,0.06,z0+1.3,0,1.4);addStatic('Fuel_A_Barrel',x0+12.8,0.06,z0+1.2,0,1.4);addStatic('Fuel_A_Barrel',x0+13.6,0.06,z0+2.2,0,1.4);boxW(x0+12,z0+0.3,x0+14.6,z0+3);boxW(x0+0.3,z0+0.3,x0+2.4,z0+2.4);
 addStatic('shelf_B_large_decorated',x0+7.5,0.06,z0+0.6,0,1.6);addStatic('shelf_A_big',x0+5,0.06,z0+0.6,0,1);addStatic('shelf_A_big',x0+10,0.06,z0+0.6,0,1);
 for(let i=0;i<9;i++)addStatic(pick(['jar_C_small','jar_C_small','plate','jar_B_medium']),x0+3.8+i*0.95,0.84,z0+3.3+rnd(-0.2,0.2),rnd(0,6),1);
 for(const[x,z]of[[x0+3.5,z0+8.5],[x0+8,z0+7.5],[x0+12,z0+9]]){addStatic('table_round_A',x,0.06,z,0,1.0);circ(x,z,0.8);
  for(let a=0;a<3;a++){const ang=a/3*Math.PI*2+0.4,sx=x+Math.cos(ang)*1.45,sz=z+Math.sin(ang)*1.45,ry=Math.atan2(x-sx,z-sz);addStatic('chair_B_wood',sx,0.06,sz,ry,1.5);SEATS.push({x:sx,z:sz,ry,y:0.06,table:[x,z]})}
  addStatic(pick(['jar_C_small','plate','food_dinner']),x+0.2,0.68,z-0.1,0,1.1)}
 addStatic('stew_pot',x0+2.2,0.06,z1-1.6,0,1.6);circ(x0+2.2,z1-1.6,0.7);
 addStatic('rug_rectangle_A',x0+7.5,0.08,z0+6,Math.PI/2,2.2);
 for(const[x,z]of[[x0+0.8,z1-0.8],[x1-0.8,z1-0.8]])addStatic('lamp_standing',x,0.06,z,0,1.5);
 const tl=new THREE.PointLight('#ffb060',18,16,1.5);tl.position.set((x0+x1)/2,4,(z0+z1)/2);scene.add(tl);
 TAV.set(x0,z0,0);TAV2.set(x1,z1,0)}
const TAV=new V3(),TAV2=new V3();
function potionInside(h){const f=frame(h);const{W,D}=f;const L=-W/2,Rr=W/2,B=D/2;
 f.put('table_medium_long',0,B-1.6,Math.PI);f.box(-1.4,B-2.1,1.4,B-1.1);
 for(let i=0;i<6;i++)f.put(pick(['jar_A_large','jar_B_medium','jar_C_small','jar_D_large']),-1.1+i*0.45,B-1.6,rnd(0,6),0.82);
 f.put('shelf_B_large_decorated',L+0.45,0.5,Math.PI/2);f.box(L+0.2,-0.6,L+0.8,1.6);f.put('shelf_A_big',Rr-0.45,0.5,-Math.PI/2);f.box(Rr-0.8,-0.6,Rr-0.2,1.6);
 f.put('stew_pot',L+1.2,B-0.9,0);f.box(L+0.6,B-1.5,L+1.8,B-0.3);f.put('rug_oval_A',0,-0.4,0,0.07);f.put('lamp_standing',Rr-0.6,B-0.6,0)}
/* ---------------- forest (instanced) ---------------- */
const FT=[];const FTMAP={};
function instanced(name,list){const src=M[name];if(!src)return;src.updateMatrixWorld(true);const isT=name.startsWith('Tree');
 src.traverse(o=>{if(!o.isMesh)return;const im=new THREE.InstancedMesh(o.geometry,o.material,list.length);const m=new THREE.Matrix4();
  list.forEach((t,i)=>{m.compose(new V3(t[0],t[1],t[2]),new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),t[3]),new V3(t[4],t[4],t[4]));const mm=m.clone().multiply(o.matrixWorld);im.setMatrixAt(i,mm);if(isT){const key=name+':'+i;let e=FTMAP[key];if(!e){e=FTMAP[key]={x:t[0],z:t[2],r:1.9*t[4],parts:[],hid:false};FT.push(e)}e.parts.push([im,i,mm])}});
  im.castShadow=name.startsWith('Tree');im.receiveShadow=true;im.frustumCulled=false;scene.add(im)})}
function forest(){const trees=['Tree_1_A_Color1','Tree_1_B_Color1','Tree_2_A_Color1','Tree_2_C_Color1','Tree_3_A_Color1','Tree_4_A_Color1','Tree_4_B_Color1'];const T={},Bs={};
 const segD=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)};
 const ok=(x,z)=>{if(x>GROVE.x-19&&x<GROVE.x+19&&z>GROVE.z-15&&z<GROVE.z+15)return false;if(Math.hypot(x-RAVINE.x,z-RAVINE.z)<16)return false;{const pts=[[GROVE.x,GROVE.z],...CHASE,[RAVINE.x,RAVINE.z]];for(let i=0;i<pts.length-1;i++)if(segD(x,z,pts[i],pts[i+1])<5)return false}if(Math.hypot(x-CAMP.x,z-CAMP.z)<9)return false;if(BUILD.some(b=>x>b.x0-1.2&&x<b.x1+1.2&&z>b.z0-1.2&&z<b.z1+1.2))return false;if(Math.hypot(x-POND.x,z-POND.z)<POND.r+3)return false;if(Math.abs(x)<5&&Math.abs(z)<130)return false;if(Math.abs(z)<5&&Math.abs(x)<130)return false;if(Math.hypot(x+62,z+52)<10)return false;if(Math.hypot(x+72,z-39)<9)return false;return true};
 let n=0;while(n<900){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*190+28;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(!ok(x,z))continue;const inTown=Math.abs(x)<56&&Math.abs(z)<44;if(inTown&&Math.random()<0.93)continue;const dens=r<80?0.35:1;if(Math.random()>dens)continue;
  const k=pick(trees);(T[k]=T[k]||[]).push([x,groundY(x,z)-0.1,z,rnd(0,6),rnd(1.1,1.8)]);if(r<205)circ(x,z,0.55);n++}
 for(const k in T)instanced(k,T[k]);
 const small=['Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1','Bush_4_A_Color1','Rock_1_A_Color1','Rock_2_A_Color1','Rock_3_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1','Grass_1_A_Color1','Grass_2_A_Color1'];
 for(let i=0;i<1400;i++){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*200+14;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(!ok(x,z))continue;if(Math.abs(x)<44&&Math.abs(z)<40&&Math.random()<0.6)continue;const k=pick(small);(Bs[k]=Bs[k]||[]).push([x,groundY(x,z),z,rnd(0,6),k.startsWith('Grass')?rnd(1,1.6):rnd(0.9,1.6)])}
 // village : herbe, buissons le long des murs, caisses près des portes
 const onRoad=(x,z)=>(Math.abs(z)<3.4&&Math.abs(x)<67)||(Math.abs(x)<3.4&&z>-61&&z<55)||(Math.abs(x)<12.5&&Math.abs(z)<12.5);
 const inBld=(x,z,m=0.6)=>BUILD.some(b=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m);
 for(let i=0;i<900;i++){const x=rnd(-60,60),z=rnd(-48,46);if(onRoad(x,z)||inBld(x,z)||Math.hypot(x-POND.x,z-POND.z)<POND.r+2)continue;const k=pick(['Grass_1_A_Color1','Grass_2_A_Color1','Grass_1_A_Color1']);(Bs[k]=Bs[k]||[]).push([x,0,z,rnd(0,6),rnd(0.8,1.3)])}
 const VB={};for(const b of BUILD){if(b.open)continue;const per=[];for(let x=b.x0+1;x<b.x1-0.5;x+=rnd(1.4,2.6)){per.push([x,b.z0-0.9],[x,b.z1+0.9])}for(let z=b.z0+1;z<b.z1-0.5;z+=rnd(1.6,2.8)){per.push([b.x0-0.9,z],[b.x1+0.9,z])}
  for(const[x,z]of per){if(onRoad(x,z)||Math.random()<0.45)continue;let nearDoor=false;if(nearDoor)continue;const k=pick(['Bush_1_A_Color1','Bush_2_A_Color1','Bush_3_A_Color1','Bush_4_A_Color1']);(VB[k]=VB[k]||[]).push([x,0,z,rnd(0,6),rnd(0.55,0.85)])}}
 for(const k in Bs)instanced(k,Bs[k]);for(const k in VB)instanced(k,VB[k])}

/* ---------------- characters ---------------- */
const WEAP=/sword|shield|axe|staff|wand|crossbow|dagger|spellbook|knife|bow|mug|Book|Throwable/i;
function makeChar(type,{keep=[],scale=1,hideHelmet=false}={}){const c=SU.clone(CH[type]);c.scale.setScalar(scale*CS);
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
class Walker{constructor(a,path,{walk='Walking_A',ts=1.2,pauseP=0.35,run=false,kid=1}={}){this.a=a;this.path=path;this.i=0;this.walk=walk;this.ts=ts;this.spd=(NAT[walk]||0.8)*CS*kid*ts;this.pauseP=pauseP;this.state='walk';this.t=0;this.greeted=-99;this.run=run;a.pos.set(path[0][0],0,path[0][1]);a.play(walk,0,{ts})}
 update(dt,now){const a=this.a;a.lookW+=((near(a,7)?1:0)-a.lookW)*Math.min(1,dt*3);
  if(this.state==='walk'){if(!this.run&&near(a,4.2)&&now-this.greeted>25){this.greeted=now;this.state='greet';this.t=0;a.play('Idle_A',0.25);return}
   const[tx,tz]=this.path[this.i];const dx=tx-a.pos.x,dz=tz-a.pos.z,d=Math.hypot(dx,dz);if(d<0.3){this.i=(this.i+1)%this.path.length;if(!this.run&&Math.random()<this.pauseP){this.state='pause';this.t=0;this.dur=rnd(3,7);this.fid=pick(['Idle_B','Idle_A','scratch','Cheering','look']);a.play(this.fid==='scratch'||this.fid==='look'?'Idle_A':this.fid,0.35)}return}
   a.faceTo(tx,tz,dt,5);a.pos.x+=Math.sin(a.ry)*this.spd*dt;a.pos.z+=Math.cos(a.ry)*this.spd*dt;a.play(this.walk,0.3,{ts:this.ts})}
  else if(this.state==='pause'){this.t+=dt;if(this.fid==='scratch')a.scratch=Math.max(0,Math.sin(Math.min(1,this.t/this.dur)*Math.PI))>0.2?1:0;if(this.fid==='look')a.ry+=Math.sin(this.t*1.3)*dt*0.8;if(this.t>this.dur){a.scratch=0;this.state='walk';a.play(this.walk,0.4,{ts:this.ts})}}
  else if(this.state==='greet'){this.t+=dt;const d=a.faceTo(player.pos.x,player.pos.z,dt,6);if(this.t>0.35&&!this.waved){this.waved=1;a.play('Waving',0.25,{once:true});say(a,pick(['Bonjour !','Salut l\'ami !','Belle journée !','Bienvenue à Pierrefeu !','Hé, bonjour !']))}
   if(this.t>0.35+a.clipLen('Waving')+0.3){this.waved=0;this.state='walk';a.play(this.walk,0.4,{ts:this.ts})}}}}
class Station{constructor(a,x,z,ry,seq,{greet=true,line,lookR=6}={}){this.a=a;a.pos.set(x,0,z);a.ry=ry;this.ry0=ry;this.seq=seq;this.k=0;this.t=0;this.greet=greet;this.line=line;this.lookR=lookR;this.greeted=-99;this.state='work';a.play(seq[0][0],0)}
 update(dt,now){const a=this.a;a.lookW+=((near(a,this.lookR)?0.9:0)-a.lookW)*Math.min(1,dt*3);this.t+=dt;
  if(this.state==='work'){if(this.greet&&near(a,4)&&now-this.greeted>30){this.greeted=now;this.state='greet';this.t=0;a.play('Waving',0.3,{once:true});if(this.line)say(a,this.line);return}
   const[n,dur,extra]=this.seq[this.k];if(extra==='scratch')a.scratch=this.t>0.4&&this.t<dur-0.4?1:0;if(extra==='drink')a.drink=this.t>0.3&&this.t<dur-0.3?1:0;
   if(this.t>dur){this.t=0;a.scratch=0;a.drink=0;this.k=(this.k+1)%this.seq.length;const nx=this.seq[this.k];a.play(nx[0],0.35,{once:!!nx[3]})}
   a.ry+=(this.ry0-a.ry)*Math.min(1,dt*2)}
  else{a.faceTo(player.pos.x,player.pos.z,dt,5);if(this.t>a.clipLen('Waving')+0.2){this.state='work';this.t=0;a.play(this.seq[this.k][0],0.4)}}}}

/* gestes procéduraux par cinématique inverse : se gratter la tête, boire */
const _v1=new V3(),_v2=new V3(),_v3=new V3(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_hp=new V3(),_fw=new V3(),_rt=new V3(),_tg=new V3(),_mid=new V3();
function ccd(chain,eff,target,it){for(let k=0;k<it;k++)for(const b of chain){b.updateMatrixWorld(true);eff.getWorldPosition(_v1);b.getWorldPosition(_v2);const a=_v1.sub(_v2).normalize(),t=_v3.copy(target).sub(_v2).normalize();_q.setFromUnitVectors(a,t);b.getWorldQuaternion(_q2);_q2.premultiply(_q);b.parent.getWorldQuaternion(_q3);b.quaternion.copy(_q3.invert().multiply(_q2))}}
function gestures(a,dt){a.scrW=(a.scrW||0)+(((a.scratch||0)?1:0)-(a.scrW||0))*Math.min(1,dt*5);a.drW=(a.drW||0)+(((a.drink||0)?1:0)-(a.drW||0))*Math.min(1,dt*4);
 const w=Math.max(a.scrW,a.drW);if(w<0.01)return;const ua=a.b.upperarmr,la=a.b.lowerarmr,hand=a.b.handr,head=a.b.head;if(!ua||!la||!hand||!head)return;
 a.o.updateMatrixWorld(true);const q0=ua.quaternion.clone(),q1=la.quaternion.clone();head.getWorldPosition(_hp);const s=a.o.scale.x;
 _fw.set(Math.sin(a.ry),0,Math.cos(a.ry));_rt.set(-Math.cos(a.ry),0,Math.sin(a.ry));const t=performance.now()/1000;
 if(a.scrW>=a.drW){_mid.copy(_hp).addScaledVector(_rt,0.7*s).addScaledVector(_fw,0.35*s);_mid.y-=0.1*s;ccd([la,ua],hand,_mid,5);
  _tg.copy(_hp).addScaledVector(_rt,0.5*s).addScaledVector(_fw,(0.08+Math.sin(t*16)*0.06)*s);_tg.y+=(0.3+Math.sin(t*9)*0.04)*s}
 else{_tg.copy(_hp).addScaledVector(_fw,0.42*s).addScaledVector(_rt,0.12*s);_tg.y+=0.18*s}
 ccd([la,ua],hand,_tg,10);ua.quaternion.copy(q0.slerp(ua.quaternion,w));la.quaternion.copy(q1.slerp(la.quaternion,w))}

/* speech bubbles */
const bubbles=[];
function say(a,txt){const d=document.createElement('div');d.className='hud';d.style.cssText='background:#fff8e6;border:2px solid #7a4a22;border-radius:12px;padding:4px 9px;font-weight:900;font-size:13px;color:#4a2a10;white-space:nowrap;transform:translate(-50%,-100%);transition:opacity .4s';d.textContent=txt;document.body.appendChild(d);bubbles.push({a,d,t:0})}
function updBubbles(dt){const v=new V3();for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.t+=dt;v.copy(b.a.pos);v.y+=2.55;v.project(cam);const vis=v.z<1;b.d.style.left=((v.x+1)/2*innerWidth)+'px';b.d.style.top=((1-v.y)/2*innerHeight)+'px';b.d.style.display=vis?'block':'none';if(b.t>2.6)b.d.style.opacity=0;if(b.t>3){b.d.remove();bubbles.splice(i,1)}}}

/* ---------------- populate ---------------- */
let player;const TALK=[];
function populate(){
 player=new Actor('Barbarian',{hideHelmet:true});player.axe=attach(player,'axe','handslotr',1.0);player.pos.set(0,0,30);player.ry=Math.PI;player.play('Idle_A',0);
 // blacksmith
 const bram=new Actor('Knight',{name:'Bram',hideHelmet:true});attach(bram,'hammer','handslotr',1.0,[0,0,0],[0,0,0]);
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
 for(let i=0;i<5;i++){const s=tSeats[i*2%tSeats.length];s.taken=1;const a=new Actor(types[i%5],{hideHelmet:true});attach(a,'jar_C_small','handslotr',0.6,[0,0.05,0],[0,0,0]);
  const seq=[['Sit_Chair_Idle',rnd(3,5)],['Sit_Chair_Idle',3.2,'drink'],['Sit_Chair_Idle',rnd(2,4)],['Sit_Chair_Idle',2.6,'scratch'],['Sit_Chair_Idle',3,'drink']];
  const st=new Station(a,s.x,s.z,s.ry,seq,{greet:false,lookR:5});a.pos.y=s.y;st.k=i%seq.length;NPCS.push(st)}
 // tavern: standing drinker & dancer
 {const a=new Actor('Barbarian',{});attach(a,'jar_C_small','handslotr',0.6);NPCS.push(new Station(a,tx+12.6,tz+5.6,-Math.PI/2,[['Idle_A',4],['Idle_A',3,'drink'],['Idle_B',3],['Cheering',2.6]],{greet:false}));SEATS.find(s=>s.stool&&Math.abs(s.x-(tx+12.3))<0.5);}
 {const a=new Actor('Rogue',{});NPCS.push(new Station(a,tx+7.5,tz+9.8,Math.PI,[['Cheering',3],['Cheering',3],['Idle_B',2],['Waving',2.4]],{greet:false}))}
 // stool at bar
 {const s=SEATS.filter(s=>s.stool)[1];s.taken=1;const a=new Actor('Mage',{});attach(a,'jar_C_small','handslotr',0.6);const st=new Station(a,s.x,s.z,s.ry,[['Sit_Chair_Idle',4],['Sit_Chair_Idle',3,'drink'],['Sit_Chair_Idle',5]],{greet:false});a.pos.y=0.05;NPCS.push(st)}
 // villagers walking
 const loops=[
  [[-20,-3],[20,-3],[30,-3],[30,3],[0,4.5],[-30,3]],
  [[0,40],[0,14],[11,11],[11,-11],[-11,-11],[-11,11],[0,14]],
  [[-50,2],[-10,2],[-10,-10],[10,-10],[10,2],[50,2],[50,-2],[-50,-2]],
  [[2,-50],[2,-14],[-12,-12],[-12,12],[2,14],[2,45],[-2,45],[-2,-50]],
  [[45,-3],[60,-3],[60,3],[25,3],[25,-3]],
  [[-40,3],[-40,6],[-16,6],[-16,-6],[-40,-6]]];
 const vt=['Rogue','Rogue_Hooded','Mage','Barbarian','Rogue','Mage'];const wk=['Walking_A','Walking_B','Walking_C','Walking_A','Walking_B','Walking_C'];
 loops.forEach((p,i)=>{const a=new Actor(vt[i],{name:'Villageois'});NPCS.push(new Walker(a,p,{walk:wk[i],ts:wk[i]==='Walking_C'?rnd(1.5,1.7):rnd(1.1,1.35)}))});
 // kid running around plaza
 {const a=new Actor('Rogue',{scale:0.72});NPCS.push(new Walker(a,[[6.5,6.5],[6.5,-6.5],[-6.5,-6.5],[-6.5,6.5]],{walk:'Running_A',ts:1.25,kid:0.72,run:true}))}
 // two chatting on plaza
 {const a=new Actor('Barbarian',{});const b=new Actor('Rogue_Hooded',{});NPCS.push(new Station(a,-5,-6,0,[['Interact',2.4],['Idle_A',3],['Idle_B',2.5,'scratch'],['Cheering',2.5],['Idle_A',3]],{line:'Oh, bonjour !'}));NPCS.push(new Station(b,-5,-4.4,Math.PI,[['Idle_A',3],['Interact',2.4],['Cheering',2.5],['Idle_B',3],['Idle_A',2.4]],{greet:false}))}
 // sitting on stool by stall, lying under tree, sitting on floor
 {const a=new Actor('Mage',{});addStatic('stall-stool',-9.5,0.03,6.2,0,TS);NPCS.push(new Station(a,-9.5,6.2,Math.PI*0.75,[['Sit_Chair_Idle',6],['Sit_Chair_Idle',3,'scratch'],['Sit_Chair_Idle',5],['Sit_Chair_Idle',4,'drink']],{greet:false}));attach(a,'jar_C_small','handslotr',0.6);a.pos.y=0.06}
 {const a=new Actor('Rogue',{});NPCS.push(new Station(a,8.8,23.5,2.2,[['Lie_Idle',30]],{greet:false,lookR:0}))}
 {const a=new Actor('Rogue_Hooded',{});NPCS.push(new Station(a,-21,38.5,0.5,[['Sit_Floor_Idle',8],['Sit_Floor_Idle',4,'scratch'],['Sit_Floor_Idle',8]],{greet:false}))}
 // woodcutter
 
 // fisherman
 {const a=new Actor('Knight',{hideHelmet:true});{const rod=new THREE.Group();const st=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.035,3.2,6),new THREE.MeshLambertMaterial({color:'#7a4a22'}));st.position.y=1.5;rod.add(st);const ln=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.006,2.6,3),new THREE.MeshBasicMaterial({color:'#eeeeee'}));ln.position.set(0,1.6,0.0);rod.add(ln);rod.rotation.x=0.2;a.b.handslotr.add(rod)}const x=POND.x-POND.r-0.6,z=POND.z;NPCS.push(new Station(a,x,z,Math.PI/2,[['Fishing_Idle',12],['Idle_B',3,'scratch'],['Fishing_Idle',12]],{line:'Chut… ça mord !'}));a.pos.y=groundY(x,z)}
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
function playerDrink(){if(pState!=='free')return;pState='anim';pT=3.2;player.play('Idle_A',0.2);if(!player.mug){player.mug=attach(player,'jar_C_small','handslotr',0.6)}player.mug.visible=true;player.drink=1;setTimeout(()=>{player.drink=0},2600);setTimeout(()=>{if(player.mug)player.mug.visible=false},3200)}
const input={x:0,y:0,run:false};let camUser=0;let camYaw=0,camPitch=0.42,camDist=7.5;
function updatePlayer(dt){const p=player;
 if(pState==='talk'||pState==='cine'){const a=p.acts[p.cur];if(a&&a.loop===THREE.LoopOnce&&a.isRunning())return;if(!(p.cur||'').startsWith('Sit'))p.play('Idle_A',0.3);return}
 if(pState==='sit'){p.play('Sit_Chair_Idle',0.4);if(Math.hypot(input.x,input.y)>0.5){pState='free';p.pos.y=0;}return}
 if(pState==='anim'){pT-=dt;if(pT<=0)pState='free';return}
 const m=Math.hypot(input.x,input.y);
 if(m>0.08){const mm=Math.min(1,m);const run=input.run||mm>=0.45;const sp=input.run?6:run?4.2+1.8*(mm-0.45)/0.55:1.3+1.9*mm/0.45;const ts=Math.min(run?2.3:2.1,sp/((run?NAT.Running_A:NAT.Walking_A)*CS));const ang=Math.atan2(-input.x,-input.y)+camYaw+Math.PI;
  let d=ang-p.ry;d=Math.atan2(Math.sin(d),Math.cos(d));p.ry+=d*Math.min(1,dt*10);
  if(camUser<=0&&pState==='free'){let want=p.ry+Math.PI;let dd=want-camYaw;dd=Math.atan2(Math.sin(dd),Math.cos(dd));const fw=Math.max(0,-input.y)/Math.max(m,0.01);if(Math.abs(dd)<2.4)camYaw+=dd*Math.min(1,dt*1.1*fw*Math.min(1,m))}
  const k=sp;p.pos.x+=Math.sin(ang)*k*dt;p.pos.z+=Math.cos(ang)*k*dt;collide(p.pos,0.36);
  p.play(run?'Running_A':'Walking_A',0.22);const a=p.acts[p.cur];if(a)a.timeScale=ts;
  p.stepT=(p.stepT||0)-dt;if(p.stepT<=0){p.stepT=(run?0.8:1.07)/ts/2;const inB=inside();SFX.play(inB?pick(['stepw1','stepw2']):pick(['stepg1','stepg2']),run?0.35:0.22,rnd(0.9,1.1))}}
 else p.play('Idle_A',0.3);
 p.pos.y=groundY(p.pos.x,p.pos.z)}

/* ---------------- input ---------------- */
const touches={};let lastWave=0;
const STK={r:52};function stickHome(){const s=$('stick');s.style.left=(Math.max(18,(window.visualViewport?0:0)+18)+parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sal')||0))+'px';s.style.top=(innerHeight-120-22)+'px';s.classList.add('idle')}
stickHome();addEventListener('resize',stickHome);
canvas.addEventListener('pointerdown',e=>{const left=e.clientX<innerWidth*0.45;touches[e.pointerId]={left,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY};if(left){const s=$('stick');s.classList.remove('idle');s.style.left=(e.clientX-60)+'px';s.style.top=(e.clientY-60)+'px'}canvas.setPointerCapture(e.pointerId);$('hint').style.opacity=0});
canvas.addEventListener('pointermove',e=>{const t=touches[e.pointerId];if(!t)return;const dx=e.clientX-t.x,dy=e.clientY-t.y;t.x=e.clientX;t.y=e.clientY;
 if(t.left){let sx=(t.x-t.x0)/STK.r,sy=(t.y-t.y0)/STK.r;let l=Math.hypot(sx,sy);if(l>1){t.x0+=(sx/l)*(l-1)*STK.r*0.5;t.y0+=(sy/l)*(l-1)*STK.r*0.5;sx/=l;sy/=l;l=1}
  const dz=0.15,k=l<dz?0:(l-dz)/(1-dz)/l;input.x=sx*k;input.y=sy*k;$('knob').style.transform='translate('+sx*36+'px,'+sy*36+'px)';$('knob').classList.toggle('run',Math.hypot(input.x,input.y)>=0.45);const s=$('stick');s.style.left=(t.x0-60)+'px';s.style.top=(t.y0-60)+'px'}
 else{camYaw-=dx*0.007;camPitch=Math.max(0.15,Math.min(1.1,camPitch+dy*0.004));camUser=1.5}});
const up=e=>{const t=touches[e.pointerId];if(!t)return;if(t.left){input.x=input.y=0;$('knob').style.transform='';$('knob').classList.remove('run');stickHome()}delete touches[e.pointerId]};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
const K={};addEventListener('keydown',e=>{K[e.key.toLowerCase()]=1});addEventListener('keyup',e=>{K[e.key.toLowerCase()]=0});
$('bRun').onclick=()=>{input.run=!input.run;$('bRun').textContent=input.run?'Marcher':'Courir'};
$('bWave').onclick=()=>{if(pState!=='free')return;pState='anim';pT=player.clipLen('Waving');player.play('Waving',0.2,{once:true});
 for(const n of NPCS)if(near(n.a,9)&&n.state!=='greet'&&n.a.cur!=='Lie_Idle'&&!n.a.cur?.startsWith('Sit')){n.greeted=-99;if(n instanceof Walker){n.state='greet';n.t=0}else{n.state='greet';n.t=0;n.a.play('Waving',0.3,{once:true})}}};
let talkTarget=null,seatTarget=null;
$('bTalk').onclick=()=>{if(talkTarget)openTalk(talkTarget)};
$('bSit').onclick=()=>{if(pState==='sit'){pState='free';player.pos.y=0;return}if(!seatTarget)return;pState='sit';player.pos.set(seatTarget.x,seatTarget.y+(seatTarget.stool?0.05:0),seatTarget.z);player.ry=seatTarget.ry;player.play('Sit_Chair_Idle',0.3)};
function openTalk(t){const d=$('dlg');d.style.display='block';$('dWho').textContent=t.who;$('dTxt').textContent=t.lines[0];const o=$('dOpts');o.innerHTML='';
 for(const[l,f]of t.opts){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{if(!f){d.style.display='none';return}$('dTxt').textContent=f()};o.appendChild(b)}
 t.a.play('Interact',0.3,{once:true})}

/* ---------------- arbres qui cachent le joueur ---------------- */
const ZERO=new THREE.Matrix4().makeScale(0,0,0);const occIM=new Set();
function occTest(x,z,r,c,t){const ax=c.x,az=c.z,bx=t.x,bz=t.z,dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz||1;let u=((x-ax)*dx+(z-az)*dz)/L2;if(u>0.93)return false;u=Math.max(-0.15,u);const px=ax+dx*u,pz=az+dz*u;return Math.hypot(x-px,z-pz)<r&&Math.hypot(x-bx,z-bz)>1.4}
function occlude(c,t){const R2=(Math.hypot(c.x-t.x,c.z-t.z)+4)**2;
 for(const e of FT){const ddx=e.x-t.x,ddz=e.z-t.z;const d2=ddx*ddx+ddz*ddz;const want=d2<R2&&occTest(e.x,e.z,e.r,c,t);if(want!==e.hid){e.hid=want;for(const[im,i,mm]of e.parts){im.setMatrixAt(i,want?ZERO:mm);occIM.add(im)}}}
 for(const im of occIM)im.instanceMatrix.needsUpdate=true;occIM.clear();
 for(const tr of TREES){if(!tr.o||tr.state!=='up')continue;const ddx=tr.x-t.x,ddz=tr.z-t.z;const want=ddx*ddx+ddz*ddz<R2&&occTest(tr.x,tr.z,1.9*tr.s,c,t);tr.o.visible=!want}}

/* ---------------- HUD layout ---------------- */
const SLOTS=[[0,0,84],[0,100,72],[96,0,66],[92,92,60],[0,180,58]];let hudKey='';
function layoutHUD(){const dlg=$('dlg').style.display==='block';const busy=dlg||pState==='talk'||pState==='cine';
 const ids=['bChop','bTalk','bSit','bPow','bWave'];const vis=ids.filter(i=>{const b=$(i);if(b.classList.contains('hide'))return false;const d=b.style.display;if(i==='bChop'||i==='bPow')return d==='flex';return d!=='none'});
 if(!vis.includes('bWave')&&false)vis.push('bWave');
 const key=busy+'|'+vis.join(',')+'|'+innerWidth+'x'+innerHeight;if(key===hudKey)return;hudKey=key;
 $('act').classList.toggle('off',busy);$('stick').classList.toggle('off',busy);
 vis.forEach((id,i)=>{const b=$(id),s=SLOTS[Math.min(i,SLOTS.length-1)];b.style.right=s[0]+'px';b.style.bottom=s[1]+'px';b.style.width=b.style.height=s[2]+'px';const sv=b.querySelector('svg');if(sv)sv.style.width=sv.style.height=(s[2]*0.6)+'px'})}
if(!document.getElementById('inv').contains($('logs')))$('inv').appendChild($('logs'));

/* ---------------- minimap ---------------- */
const mc=$('mapc').getContext('2d');let mapBase=null;
function drawMapBase(){const c=document.createElement('canvas');c.width=c.height=600;const x=c.getContext('2d');const S=600/260,o=300;x.fillStyle='#6f9f4a';x.fillRect(0,0,600,600);
 x.fillStyle='#4f7f35';for(let i=0;i<500;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*120+30;x.beginPath();x.arc(o+Math.cos(a)*r*S,o+Math.sin(a)*r*S,2.4,0,7);x.fill()}
 x.fillStyle='#cfc6b0';x.fillRect(o-66*S,o-3*S,132*S,6*S);x.fillRect(o-3*S,o-60*S,6*S,114*S);x.fillRect(o-12*S,o-12*S,24*S,24*S);
 x.fillStyle='#4f9fd8';x.beginPath();x.arc(o+POND.x*S,o+POND.z*S,POND.r*S,0,7);x.fill();
 for(const b of BUILD){x.fillStyle='#a8553a';x.fillRect(o+b.x0*S,o+b.z0*S,(b.x1-b.x0)*S,(b.z1-b.z0)*S)}mapBase=c}
function drawMap(){if(!mapBase)drawMapBase();const S=600/260,o=300;mc.save();mc.clearRect(0,0,236,236);mc.translate(118,118);mc.rotate(camYaw-Math.PI);const z=1.25;mc.drawImage(mapBase,-(o+player.pos.x*S)*z,-(o+player.pos.z*S)*z,600*z,600*z);mc.restore();
 if(markerPos){const S2=600/260*1.25;let dx=(markerPos.x-player.pos.x)*S2,dz=(markerPos.z-player.pos.z)*S2;const r=camYaw-Math.PI;const ca=Math.cos(r),sa=Math.sin(r);let mx=dx*ca-dz*sa,mz=dx*sa+dz*ca;const l=Math.hypot(mx,mz);if(l>100){mx*=100/l;mz*=100/l}mc.fillStyle='#ffd23a';mc.strokeStyle='#4a2a10';mc.lineWidth=3;mc.beginPath();mc.arc(118+mx,118+mz,8,0,7);mc.fill();mc.stroke()}
 mc.fillStyle='#ffd23a';mc.strokeStyle='#4a2a10';mc.lineWidth=3;mc.beginPath();mc.moveTo(118,104);mc.lineTo(108,126);mc.lineTo(118,121);mc.lineTo(128,126);mc.closePath();mc.save();mc.translate(118,118);mc.rotate(-(player.ry-camYaw));mc.translate(-118,-118);mc.fill();mc.stroke();mc.restore()}

/* ---------------- main loop ---------------- */
const clock=new THREE.Clock();let fpsA=60,lastPlace='',sparkT=0;const sparks=[];
const camPos=new V3(),camTgt=new V3();let camF=1;
function inside(){for(const b of BUILD)if(player.pos.x>b.x0&&player.pos.x<b.x1&&player.pos.z>b.z0&&player.pos.z<b.z1)return b;return null}
let TSCALE=+QS.get('ts')||1;
function tick(){const dt=Math.min(0.07,clock.getDelta())*TSCALE;const now=clock.elapsedTime;camUser=Math.max(0,camUser-dt);layoutHUD();
 if(K.w||K.z||K.arrowup)input.y=-1;else if(K.s||K.arrowdown)input.y=1;else if(!Object.values(touches).some(t=>t.left))input.y=0;
 if(K.a||K.q||K.arrowleft)input.x=-1;else if(K.d||K.arrowright)input.x=1;else if(!Object.values(touches).some(t=>t.left))input.x=0;
 updatePlayer(dt);player.update(dt);gestures(player,dt);
 for(const n of NPCS){const far=Math.hypot(n.a.pos.x-player.pos.x,n.a.pos.z-player.pos.z)>70;n.update(dt,now);if(far&&Math.random()<0.6){n.a.o.visible=false;continue}n.a.o.visible=true;n.a.update(dt);gestures(n.a,dt)}
 // roofs & camera
 const inB0=inside();const inB=inB0&&!inB0.open?inB0:null;for(const b of BUILD){b.roof.visible=b!==inB&&!(window.__CAMO&&__CAMO.noroof)}
 const tDist=inB?(inB.x1-inB.x0>12?8:7):(innerWidth<innerHeight?9.5:7.5),tPitch=inB?1.22:camPitch;camDist+=(tDist-camDist)*Math.min(1,dt*3);
 const cp=tPitch;camTgt.set(player.pos.x,player.pos.y+1.5,player.pos.z);camPos.set(camTgt.x+Math.sin(camYaw)*Math.cos(cp)*camDist,camTgt.y+Math.sin(cp)*camDist,camTgt.z+Math.cos(camYaw)*Math.cos(cp)*camDist);
 if(!inB){const dx=camPos.x-camTgt.x,dy=camPos.y-camTgt.y,dz=camPos.z-camTgt.z;let f=1;for(let k=1;k<=24;k++){const t=k/24,x=camTgt.x+dx*t,y=camTgt.y+dy*t,z=camTgt.z+dz*t;let hit=false;if(y<TS*2.2)for(const b of BOX){if(x>b.x0-0.3&&x<b.x1+0.3&&z>b.z0-0.3&&z<b.z1+0.3){hit=true;break}}if(!hit)for(const b of BUILD){if(x>b.x0-1.1&&x<b.x1+1.1&&z>b.z0-1.1&&z<b.z1+1.1&&y>TS-0.6){hit=true;break}}if(hit){f=Math.max(0.25,(k-1.5)/24);break}}camF=f<camF?f:camF+(f-camF)*Math.min(1,dt*1.5);camPos.set(camTgt.x+dx*camF,camTgt.y+dy*camF,camTgt.z+dz*camF)}else camF=1;
 occlude(camPos,camTgt);
 camPos.y=Math.max(camPos.y,groundY(camPos.x,camPos.z)+0.6);if(window.__CAMO){cam.position.set(...__CAMO.p);cam.lookAt(...__CAMO.t)}else{cam.position.lerp(camPos,Math.min(1,dt*8));cam.lookAt(camTgt)}
 sun.position.set(player.pos.x+30,60,player.pos.z+22);sun.target.position.set(player.pos.x,0,player.pos.z);
 // place name
 let pl='Pierrefeu';if(inB0)pl=inB0.name;else{for(const p of PLACES)if(player.pos.x>p.x0&&player.pos.x<p.x1&&player.pos.z>p.z0&&player.pos.z<p.z1)pl=p.name;if(Math.hypot(player.pos.x,player.pos.z)>80&&pl==='Pierrefeu')pl='La grande forêt'}
 if(pl!==lastPlace){lastPlace=pl;$('place').textContent=pl}
 // interaction targets
 talkTarget=null;let bd=4.2;for(const t of TALK){const d=Math.hypot(t.a.pos.x-player.pos.x,t.a.pos.z-player.pos.z);if(d<bd){bd=d;talkTarget=t}}
 {let nn=false;for(const n of NPCS)if(near(n.a,7)){nn=true;break}$('bWave').classList.toggle('hide',!nn||pState!=='free')}
 $('bTalk').classList.toggle('hide',!talkTarget);if(!talkTarget&&pState!=='talk')$('dlg').style.display='none';if(talkTarget)$('bTalk').textContent='Parler';
 seatTarget=null;if(pState!=='sit'){let sd=1.6;for(const s of SEATS){if(s.taken)continue;const d=Math.hypot(s.x-player.pos.x,s.z-player.pos.z);if(d<sd){sd=d;seatTarget=s}}}
 $('bSit').classList.toggle('hide',!seatTarget&&pState!=='sit');$('bSit').textContent=pState==='sit'?'Se lever':'S\'asseoir';
 // forge fx
 if(FX.fire){const f=0.75+0.25*Math.sin(now*13)*Math.sin(now*7.3);FX.forgeLight.intensity=24+14*f;FX.fire.material.color.setHSL(0.07,1,0.45+0.1*f)}
 if(NPCS[0]&&NPCS[0].a.cur==='Hammering'){sparkT-=dt;if(sparkT<=0){sparkT=CLIPS.Hammering.duration/ (CLIPS.Hammering.duration>1.2?2:1);if(near(NPCS[0].a,30)){for(let i=0;i<10;i++)spark();SFX.at('anvil',ANVIL.x,ANVIL.z,0.7,rnd(0.95,1.05))}}}
 updSparks(dt);updBubbles(dt);storyUpdate(dt);
 R.render(scene,cam);drawMap();
 fpsA=fpsA*0.95+(1/Math.max(dt,0.001))*0.05;if(QS.has('fps'))$('fps').textContent=Math.round(fpsA)+' fps';
 requestAnimationFrame(tick)}
const spGeo=new THREE.SphereGeometry(0.035,4,3),spMat=new THREE.MeshBasicMaterial({color:'#ffcf5a'});
function spark(){const m=new THREE.Mesh(spGeo,spMat);m.position.set(ANVIL.x,1.05,ANVIL.z);scene.add(m);sparks.push({m,v:new V3(rnd(-2,2),rnd(1.5,3.5),rnd(-2,2)),t:0})}
function updSparks(dt){for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.t+=dt;s.v.y-=9*dt;s.m.position.addScaledVector(s.v,dt);if(s.t>0.6||s.m.position.y<0){scene.remove(s.m);sparks.splice(i,1)}}}



/* ================= SON ================= */
const SFX={ctx:null,buf:{},on:true,last:{},
 async init(){if(this.ctx)return;try{const C=window.AudioContext||window.webkitAudioContext;this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=this.on?0.85:0;this.master.connect(this.ctx.destination);
  const data=window.PACKS?window.PACKS.sfx:await (await fetch('pack/sfx.json')).json();for(const[k,v]of Object.entries(data)){const bin=atob(v),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);this.ctx.decodeAudioData(u.buffer,b=>this.buf[k]=b,()=>{})}
  this.amb()}catch(e){this.ctx=null}},
 set(on){this.on=on;if(this.master)this.master.gain.setTargetAtTime(on?0.85:0,this.ctx.currentTime,0.05);$('snd').textContent=on?'Son : oui':'Son : non'},
 play(k,vol=1,rate=1,gap=0){if(!this.ctx||!this.on)return;const b=this.buf[k];if(!b)return;const t=this.ctx.currentTime;if(gap&&this.last[k]&&t-this.last[k]<gap)return;this.last[k]=t;const s=this.ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;const g=this.ctx.createGain();g.gain.value=vol;s.connect(g);g.connect(this.master);s.start()},
 at(k,x,z,vol=1,rate=1,gap=0){const d=Math.hypot(x-player.pos.x,z-player.pos.z);if(d>35)return;this.play(k,vol*Math.max(0,1-d/35),rate,gap)},
 noise(dur){const c=this.ctx,b=c.createBuffer(1,c.sampleRate*dur,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;return b},
 whoosh(big=1){if(!this.ctx||!this.on)return;const c=this.ctx,t=c.currentTime,s=c.createBufferSource();s.buffer=this.noise(0.7);const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(2600*big,t+0.35);f.frequency.exponentialRampToValueAtTime(600,t+0.65);const g=c.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.7,t+0.08);g.gain.exponentialRampToValueAtTime(0.0001,t+0.65);s.connect(f);f.connect(g);g.connect(this.master);s.start(t);this.play('slice',0.5,0.7)},
 rumble(dur=2.2){if(!this.ctx||!this.on)return;const c=this.ctx,t=c.currentTime,s=c.createBufferSource();s.buffer=this.noise(dur);const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=140;const g=c.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(1.4,t+0.4);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(f);f.connect(g);g.connect(this.master);s.start(t)},
 growl(){if(!this.ctx||!this.on)return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o2.type='square';o.frequency.setValueAtTime(95,t);o.frequency.linearRampToValueAtTime(60,t+1.3);o2.frequency.setValueAtTime(48,t);const l=c.createOscillator(),lg=c.createGain();l.frequency.value=13;lg.gain.value=18;l.connect(lg);lg.connect(o.frequency);f.type='lowpass';f.frequency.value=700;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.45,t+0.15);g.gain.exponentialRampToValueAtTime(0.0001,t+1.5);o.connect(f);o2.connect(f);f.connect(g);g.connect(this.master);[o,o2,l].forEach(x=>{x.start(t);x.stop(t+1.6)})},
 chime(n=6){if(!this.ctx||!this.on)return;const c=this.ctx,t=c.currentTime;const notes=[523,659,784,1047,1319,1568,2093];for(let i=0;i<n;i++){const o=c.createOscillator(),g=c.createGain();o.type=i%2?'sine':'triangle';o.frequency.value=notes[i%notes.length];const st=t+i*0.11;g.gain.setValueAtTime(0.0001,st);g.gain.exponentialRampToValueAtTime(0.22,st+0.02);g.gain.exponentialRampToValueAtTime(0.0001,st+1.6);o.connect(g);g.connect(this.master);o.start(st);o.stop(st+1.7)}
  const s=c.createBufferSource();s.buffer=this.noise(2);const f=c.createBiquadFilter();f.type='highpass';f.frequency.value=6000;const g=c.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.12,t+0.5);g.gain.exponentialRampToValueAtTime(0.0001,t+2);s.connect(f);f.connect(g);g.connect(this.master);s.start(t)},
 amb(){setInterval(()=>{if(!this.ctx||!this.on||document.hidden)return;const out=!inside();if(out&&Math.random()<0.6){const c=this.ctx,t=c.currentTime,n=2+(Math.random()*4|0),base=2400+Math.random()*1800;for(let i=0;i<n;i++){const o=c.createOscillator(),g=c.createGain();o.type='sine';const st=t+i*0.13;o.frequency.setValueAtTime(base,st);o.frequency.exponentialRampToValueAtTime(base*1.35,st+0.07);g.gain.setValueAtTime(0.0001,st);g.gain.exponentialRampToValueAtTime(0.035,st+0.02);g.gain.exponentialRampToValueAtTime(0.0001,st+0.1);o.connect(g);g.connect(this.master);o.start(st);o.stop(st+0.12)}}},2300)}};
document.addEventListener('visibilitychange',()=>{if(SFX.ctx){document.hidden?SFX.ctx.suspend():SFX.ctx.resume()}});

/* ================= CHAPITRE 1 : LA LAME DE VENT ================= */
const ST={step:'wake',logs:0,power:false,flags:{},hp:100,rentPaid:false};
const SAVEK='pierrefeu_ch1';
function saveST(){try{localStorage.setItem(SAVEK,JSON.stringify({step:ST.step,logs:ST.logs,power:ST.power,flags:ST.flags,gold,mastery:ST.mastery||0}))}catch(e){}}
function loadST(){if(QS.has('new'))return null;try{const d=JSON.parse(localStorage.getItem(SAVEK)||'null');return d}catch(e){return null}}
const HOME={x:-21,z:13};const CAMP={x:-70,z:38};const GROVE={x:-80,z:58};const RAVINE={x:-118,z:96};
const CHASE=[[-84,64],[-96,74],[-107,85],[-116,93]];
let gaspard=null,mother=null,lina=null,boss=null,deadTree=null,lootBag=null,shake=0;
const TREES=[];const WINDS=[];const FALLS=[];const LOGFX=[];const MINIONS=[];
const camShake=new V3();

/* --- dialogues --- */
let dq=[],dqDone=null;
function dialog(lines,done){dq=lines.slice();dqDone=done||null;pState='talk';input.x=input.y=0;nextLine()}
function nextLine(){const d=$('dlg');const L=dq.shift();if(!L){d.style.display='none';pState='free';const f=dqDone;dqDone=null;if(f)f();return}
 d.style.display='block';$('dWho').textContent=L.who||'Elio';$('dWho').style.background=L.think?'#4a6a8a':'#7a4a22';$('dTxt').innerHTML='';const t=document.createElement('span');t.textContent=L.text;if(L.think)t.style.fontStyle='italic';$('dTxt').appendChild(t);
 const o=$('dOpts');o.innerHTML='';
 if(L.choices){for(const[lab,f]of L.choices){const b=document.createElement('button');b.textContent=lab;b.onclick=e=>{e.stopPropagation();f()};o.appendChild(b)}}
 else{const b=document.createElement('button');b.textContent='Continuer ▸';b.onclick=e=>{e.stopPropagation();SFX.play('click',0.4);nextLine()};o.appendChild(b)}
 if(L.anim&&L.actor)L.actor.play(L.anim,0.25,{once:true})}
let thinkTO=0;
function think(t,dur=3.2){const e=$('think');e.textContent=t;e.style.opacity=1;clearTimeout(thinkTO);thinkTO=setTimeout(()=>e.style.opacity=0,dur*1000)}
function big(t,dur=1.6){const e=$('big');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),dur*1000)}
function objective(t){$('obj').style.display=t?'block':'none';$('objT').textContent=t||''}
let markerPos=null,markerTxt='';
function mark(x,z,txt){markerPos=x===null?null:new V3(x,0,z);markerTxt=txt||''}
function updMarker(){const m=$('marker');if(!markerPos){m.style.display='none';return}const d=Math.hypot(markerPos.x-player.pos.x,markerPos.z-player.pos.z);
 const v=markerPos.clone();v.y=groundY(v.x,v.z)+3.2;v.project(cam);const on=v.z<1&&Math.abs(v.x)<1.2&&Math.abs(v.y)<1.2;
 let x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;if(!on||v.z>=1){const a=Math.atan2(markerPos.x-cam.position.x,markerPos.z-cam.position.z)-camYaw-Math.PI;x=innerWidth/2+Math.sin(a)*innerWidth*0.4;y=innerHeight*0.32}x=Math.max(120,Math.min(innerWidth-140,x));y=Math.max(150,Math.min(innerHeight-230,y));
 x=Math.max(30,Math.min(innerWidth-30,x));y=Math.max(70,Math.min(innerHeight-90,y));m.style.display=d<3?'none':'block';m.style.left=x+'px';m.style.top=y+'px';$('mkT').textContent=(markerTxt?markerTxt+' · ':'')+Math.round(d)+' m'}
function updLogs(){$('logs').style.display='flex';$('logN').textContent=ST.logs+' bûches';if(ST.step==='chop')objective('Coupe du bois pour Gaspard : '+Math.min(ST.logs,60)+'/60')}

/* --- arbres à couper --- */
function plantGrove(){const kinds=['Tree_1_A_Color1','Tree_2_A_Color1','Tree_3_A_Color1','Tree_4_A_Color1'];let n=0,guard=0;
 while(n<30&&guard++<2000){const x=GROVE.x+rnd(-15,15),z=GROVE.z+rnd(-11,11);if(Math.hypot(x-CAMP.x,z-CAMP.z)<7)continue;if(TREES.some(t=>Math.hypot(t.x-x,t.z-z)<3.4))continue;
  const k=pick(kinds);const o=M[k].clone(true);const s=rnd(1.15,1.5);o.scale.setScalar(s);o.position.set(x,groundY(x,z)-0.05,z);o.rotation.y=rnd(0,6);scene.add(o);
  const c={x,z,r:0.55};CIRC.push(c);TREES.push({o,x,z,s,k,hp:3,c,state:'up',t:0});n++}}
function treeRegrow(tr){tr.state='up';tr.hp=3;tr.o.visible=true;tr.o.quaternion.set(0,0,0,1);tr.o.rotation.y=rnd(0,6);tr.o.scale.setScalar(0.01);tr.grow=0;tr.c.r=0.55;tr.o.position.y=groundY(tr.x,tr.z)-0.05}
function fellTree(tr,dirx,dirz,yieldN,delay=0){if(tr.state!=='up')return;tr.state='falling';tr.t=-delay;tr.c.r=0;const ax=new V3(dirz,0,-dirx).normalize();tr.axis=ax;tr.q0=tr.o.quaternion.clone();tr.yield=yieldN;FALLS.push(tr)}
function updTrees(dt){for(let i=FALLS.length-1;i>=0;i--){const tr=FALLS[i];tr.t+=dt;if(tr.t<0)continue;const p=Math.min(1,tr.t/1.1);const e=p*p;
  tr.o.quaternion.copy(tr.q0).premultiply(new THREE.Quaternion().setFromAxisAngle(tr.axis,e*Math.PI*0.48));
  if(tr.t<0.05&&!tr.cr){tr.cr=1;SFX.at('creak',tr.x,tr.z,0.6,rnd(0.8,1.1),0.1)}
  if(p>=1&&!tr.landed){tr.landed=1;tr.cr=0;SFX.at('fall',tr.x,tr.z,1,rnd(0.85,1.05),0.08);shake=Math.max(shake,0.18);for(let k=0;k<8;k++)dust(tr.x+tr.axis.z*3*rnd(0.3,1),tr.z-tr.axis.x*3*rnd(0.3,1));spawnLogs(tr,tr.yield)}
  if(tr.t>2.4){tr.o.position.y-=dt*1.5;if(tr.t>3.4){tr.o.visible=false;tr.state='down';tr.landed=0;FALLS.splice(i,1);tr.regrowAt=clock.elapsedTime+40}}}
 for(const tr of TREES){if(tr.state==='down'&&clock.elapsedTime>tr.regrowAt&&Math.hypot(tr.x-player.pos.x,tr.z-player.pos.z)>12)treeRegrow(tr);if(tr.grow!==undefined&&tr.state==='up'){tr.grow=Math.min(1,tr.grow+dt*0.8);tr.o.scale.setScalar(tr.s*(tr.grow<1?tr.grow*tr.grow*(3-2*tr.grow):1));if(tr.grow>=1)delete tr.grow}
  if(tr.shk>0){tr.shk-=dt;tr.o.rotation.z=Math.sin(tr.shk*60)*0.03*tr.shk*4}}}
const logGeo=new THREE.CylinderGeometry(0.16,0.16,0.9,7);logGeo.rotateZ(Math.PI/2);const logMat=new THREE.MeshLambertMaterial({color:'#9a6232'});
function spawnLogs(tr,n){const vis=Math.min(n,10);for(let i=0;i<vis;i++){const m=new THREE.Mesh(logGeo,logMat);m.castShadow=true;const x=tr.x+tr.axis.z*rnd(0.5,4),z=tr.z-tr.axis.x*rnd(0.5,4);m.position.set(x,groundY(x,z)+0.3,z);m.rotation.y=rnd(0,6);scene.add(m);LOGFX.push({m,t:-i*0.07-0.4,v:new V3(rnd(-1,1),rnd(3,5),rnd(-1,1)),each:n/vis})}}
function updLogFx(dt){for(let i=LOGFX.length-1;i>=0;i--){const L=LOGFX[i];L.t+=dt;if(L.t<0){L.m.position.addScaledVector(L.v,dt*0.4);continue}
  const tgt=player.pos.clone();tgt.y+=1.2;const d=tgt.sub(L.m.position);const k=Math.min(1,dt*(4+L.t*10));L.m.position.addScaledVector(d,k);L.m.rotation.x+=dt*8;
  if(d.length()<0.5||L.t>1.6){scene.remove(L.m);LOGFX.splice(i,1);SFX.play('log',0.35,rnd(1,1.4),0.05);ST.logs+=Math.round(L.each);updLogs();popLog()}}}
let popT=0;function popLog(){const e=$('logs');e.style.transform='scale(1.15)';clearTimeout(popT);popT=setTimeout(()=>e.style.transform='',120)}
const dustGeo=new THREE.SphereGeometry(0.35,6,4);const DUST=[];
function dust(x,z,col='#c9b79a'){const m=new THREE.Mesh(dustGeo,new THREE.MeshLambertMaterial({color:col,transparent:true,opacity:0.8}));m.position.set(x,groundY(x,z)+0.3,z);scene.add(m);DUST.push({m,t:0,v:new V3(rnd(-1,1),rnd(0.5,1.5),rnd(-1,1))})}
function updDust(dt){for(let i=DUST.length-1;i>=0;i--){const d=DUST[i];d.t+=dt;d.m.position.addScaledVector(d.v,dt);d.m.scale.setScalar(1+d.t*2);d.m.material.opacity=0.8*(1-d.t/1.2);if(d.t>1.2){scene.remove(d.m);DUST.splice(i,1)}}}
const chipMat=new THREE.MeshLambertMaterial({color:'#e2b77a'});const chipGeo=new THREE.BoxGeometry(0.12,0.05,0.08);
function chips(x,y,z){for(let i=0;i<10;i++){const m=new THREE.Mesh(chipGeo,chipMat);m.position.set(x,y,z);scene.add(m);DUST.push({m,t:0.6,v:new V3(rnd(-3,3),rnd(1,4),rnd(-3,3))})}}

/* --- coupe en rythme --- */
let chopTree=null,needle=0,needleDir=1;
function nearestTree(r){let b=null,bd=r;for(const t of TREES){if(t.state!=='up'||t.grow!==undefined)continue;const d=Math.hypot(t.x-player.pos.x,t.z-player.pos.z);if(d<bd){bd=d;b=t}}return b}
function chopHit(){if(!chopTree||pState!=='free')return;const tr=chopTree;player.faceTo(tr.x,tr.z,1,99);
 const q=needle;let pow=0,txt='';if(q>0.44&&q<0.56){pow=2;txt='Parfait !'}else if(q>0.34&&q<0.66){pow=1;txt='Bien'}else{pow=0;txt='Raté'}
 pState='anim';pT=0.55;player.play('Chop',0.12,{once:true,ts:1.4});
 setTimeout(()=>{tr.shk=0.25;chips(tr.x,groundY(tr.x,tr.z)+1.0,tr.z);SFX.play(pow?'chop':'thud',pow?1:0.6,rnd(0.9,1.1));if(pow)SFX.play(pick(['wood1','wood2']),0.5,rnd(0.9,1.1));if(pow){tr.hp-=pow;if(tr.hp<=0){const dx=tr.x-player.pos.x,dz=tr.z-player.pos.z,l=Math.hypot(dx,dz)||1;fellTree(tr,dx/l,dz/l,6);think(pick(['Et un de plus…','Allez, encore.','Mes bras me tuent.','Pense au loyer, Elio.']),2.2)}}},260);
 const e=$('big');e.style.fontSize='34px';big(txt,0.6);setTimeout(()=>e.style.fontSize='',700)}
function updTiming(dt){const show=(ST.step==='chop'||ST.step==='free'||ST.step==='tryPower'||ST.step==='report'||ST.step==='home')&&pState!=='talk';chopTree=show?nearestTree(2.4):null;
 $('bChop').style.display=chopTree?'flex':'none';$('timing').style.display=chopTree?'block':'none';
 if(chopTree){needle+=needleDir*dt*0.8;if(needle>1){needle=1;needleDir=-1}if(needle<0){needle=0;needleDir=1}$('tneedle').style.left=(needle*100)+'%'}}

/* --- Lame de Vent --- */
let powCd=0;const POWCD=1.3;
const windMat=new THREE.MeshBasicMaterial({color:'#7fe8ff',transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false});const windCore=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.95,side:THREE.DoubleSide,depthWrite:false});const coreGeo=new THREE.RingGeometry(1.25,1.45,32,1,-1.0,2.0);coreGeo.rotateX(-Math.PI/2);coreGeo.rotateY(Math.PI/2);
const windGeo=new THREE.RingGeometry(1.0,1.7,32,1,-1.15,2.3);windGeo.rotateX(-Math.PI/2);windGeo.rotateY(Math.PI/2);
function powLv(){const m=ST.mastery||0;return m>=30?3:m>=10?2:1}
const POWNAME=['','Lame de Vent','Croissant double','Tempête de lames'];
function crescent(off,big,delay){setTimeout(()=>{const g=new THREE.Group();for(let k=0;k<3;k++){const m=new THREE.Mesh(windGeo,windMat.clone());m.position.z=-k*0.5;m.scale.setScalar(1-k*0.12);m.material.opacity=0.9-k*0.25;g.add(m)}{const c=new THREE.Mesh(coreGeo,windCore.clone());c.position.y=0.02;g.add(c)}for(let k=0;k<2;k++){const m=new THREE.Mesh(windGeo,windMat.clone());m.rotation.z=0.12*(k?1:-1);m.position.y=k?0.35:-0.35;m.material.opacity=0.5;g.add(m)}
  const a=player.ry+off,fx=Math.sin(a),fz=Math.cos(a);g.position.set(player.pos.x+fx*1.2,player.pos.y+1.0,player.pos.z+fz*1.2);g.rotation.y=a;g.scale.setScalar(big);scene.add(g);WINDS.push({g,dx:fx,dz:fz,t:0,big,hit:new Set()})},delay)}
function castWind(){if(!ST.power||powCd>0||pState==='talk'||pState==='cine'||pState==='sit')return;powCd=POWCD;const lv=powLv();
 pState='anim';pT=0.5;player.play(lv>=3?'Melee_2H_Attack_Spin':'Melee_2H_Attack_Slice',0.1,{once:true,ts:1.3});
 setTimeout(()=>{SFX.whoosh(1+0.2*lv);shake=Math.max(shake,0.08*lv)},200);
 if(lv===1)crescent(0,1,200);else if(lv===2){crescent(-0.16,1.1,200);crescent(0.16,1.1,330)}else{crescent(-0.35,1.3,200);crescent(0,1.45,260);crescent(0.35,1.3,320)}
 ST.mastery=(ST.mastery||0)+1;updPowBadge();const nl=powLv();if(nl>lv)setTimeout(()=>evolve(nl),1400);saveST()}
function updPowBadge(){let b=$('bPow').querySelector('.lv');if(!b){b=document.createElement('span');b.className='lv';b.style.cssText='position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);background:#123848;color:#bff6ff;border-radius:8px;padding:1px 7px;font-size:11px;font-weight:900;white-space:nowrap';$('bPow').appendChild(b)}
 const m=ST.mastery||0,lv=powLv(),nxt=lv===1?10:lv===2?30:null;b.textContent='Nv '+lv+(nxt?' · '+m+'/'+nxt:'')}
function evolve(lv){if(pState==='talk')return setTimeout(()=>evolve(lv),1500);ST.evolving=1;pState='cine';const B=$('book');B.style.display='flex';const img=$('bookImg');img.src=IMG['012_spellbook_open'];img.style.transform='scale(1.1)';$('rays').style.opacity=1;
 $('bookT').querySelector('small').textContent='LA LAME DE VENT ÉVOLUE';$('bookT').querySelector('h2').textContent=POWNAME[lv].toUpperCase();$('bookT').querySelector('p').textContent=lv===2?'Deux croissants de vent jaillissent à chaque coup.':'Une tempête de trois lames géantes. Plus rien ne te résiste.';
 $('bookT').classList.add('on');$('bookGo').textContent='Super !';$('bookGo').style.display='inline-block';SFX.chime(7);burstRunes(B)}
function updWinds(dt){for(let i=WINDS.length-1;i>=0;i--){const w=WINDS[i];w.t+=dt;const sp=17;w.g.position.x+=w.dx*sp*dt;w.g.position.z+=w.dz*sp*dt;const sc=(1+w.t*1.8)*(w.big||1);w.g.scale.set(sc,1,sc);w.g.position.y=groundY(w.g.position.x,w.g.position.z)+1.0;
  w.g.children.forEach((m,k)=>{if(m.userData.o0===undefined)m.userData.o0=m.material.opacity;m.material.opacity=Math.max(0,m.userData.o0*(1-Math.pow(w.t/1.0,2)))});if(Math.random()<0.7)dust(w.g.position.x+rnd(-1,1)*sc,w.g.position.z+rnd(-1,1)*sc,'#e9fbff');
  const R=1.7*sc;let felled=0;
  for(const tr of TREES){if(tr.state!=='up'||w.hit.has(tr))continue;const dx=tr.x-w.g.position.x,dz=tr.z-w.g.position.z;if(Math.hypot(dx,dz)<R){w.hit.add(tr);felled++;fellTree(tr,w.dx,w.dz,25,0.05*felled)}}
  if(felled>=2&&!ST.flags.wow){ST.flags.wow=1;setTimeout(()=>think('Une rangée entière… d\'un seul coup ?! C\'est… incroyable.',3.5),900)}
  for(const mn of MINIONS){if(mn.dead||w.hit.has(mn))continue;if(Math.hypot(mn.a.pos.x-w.g.position.x,mn.a.pos.z-w.g.position.z)<R){w.hit.add(mn);hurtMinion(mn,w.dx,w.dz)}}
  if(w.t>1.0){scene.remove(w.g);WINDS.splice(i,1)}}
 powCd=Math.max(0,powCd-dt);$('bPow').querySelector('.cd').style.setProperty('--p',(powCd/POWCD*100)+'%')}

/* --- monstres --- */
function makeSkel(type,scale,tint){const a=new Actor(type,{scale});if(tint)a.o.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color=new THREE.Color(tint)}});return a}
function spawnMinion(x,z){const a=makeSkel(pick(['Skeleton_Minion','Skeleton_Warrior']),1,null);a.pos.set(x,groundY(x,z),z);a.play('Skeletons_Idle',0);const mn={a,hp:2,home:[x,z],st:'idle',t:rnd(0,3),atk:0};MINIONS.push(mn);return mn}
function hurtMinion(mn,dx,dz){mn.hp-=2;SFX.at('bone',mn.a.pos.x,mn.a.pos.z,1,mn.hp<=0?0.7:1);mn.a.pos.x+=dx*1.5;mn.a.pos.z+=dz*1.5;if(mn.hp<=0){mn.dead=true;mn.a.play('Skeletons_Death',0.1,{once:true});setTimeout(()=>{fade(mn.a.o,()=>{scene.remove(mn.a.o);mn.gone=1})},1400);const g=rnd(3,8)|0;gold+=g;upd();say(player,'+'+g+' or');setTimeout(()=>{if(MINIONS.filter(m=>!m.dead).length<3){const p=pick([[-100,30],[-95,-20],[-60,85],[90,70],[100,-40],[-120,10]]);spawnMinion(p[0]+rnd(-6,6),p[1]+rnd(-6,6))}},30000)}else mn.a.play('Hit_A',0.1,{once:true})}
function fade(o,done){const mats=[];o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.material.transparent=true;mats.push(m.material)}});let t=0;const iv=setInterval(()=>{t+=0.05;for(const m of mats)m.opacity=1-t;o.position.y-=0.03;if(t>=1){clearInterval(iv);done&&done()}},40)}
function updMinions(dt){if(ST.step!=='free')return;for(const mn of MINIONS){if(mn.dead){if(!mn.gone)mn.a.update(dt);continue}const a=mn.a;const d=Math.hypot(player.pos.x-a.pos.x,player.pos.z-a.pos.z);
  if(d<16&&ST.hp>0){a.faceTo(player.pos.x,player.pos.z,dt,6);if(d>1.5){a.pos.x+=Math.sin(a.ry)*1.6*dt;a.pos.z+=Math.cos(a.ry)*1.6*dt;a.play('Skeletons_Walking',0.25,{ts:1.4})}else{mn.atk-=dt;if(mn.atk<=0){mn.atk=1.6;a.play('Melee_1H_Attack_Chop',0.15,{once:true});setTimeout(()=>{if(!mn.dead&&Math.hypot(player.pos.x-a.pos.x,player.pos.z-a.pos.z)<2)hurtPlayer(9)},450)}}}
  else if(a.cur!=='Hit_A')a.play('Skeletons_Idle',0.4);
  a.pos.y=groundY(a.pos.x,a.pos.z);if(d<60)a.update(dt)}}
function hurtPlayer(n){SFX.play('punch',0.8,rnd(0.9,1.1));ST.hp=Math.max(0,ST.hp-n);$('hpw').style.display='block';$('hpf').style.width=ST.hp+'%';const f=$('flash');f.style.opacity=1;setTimeout(()=>f.style.opacity=0,180);shake=Math.max(shake,0.15);
 if(pState==='free'){pState='anim';pT=0.35;player.play('Hit_A',0.08,{once:true})}
 if(ST.hp<=0&&ST.step==='free'){pState='cine';big('K.O.',2);setTimeout(()=>{player.pos.set(HOME.x+1,0,HOME.z+2);ST.hp=100;$('hpf').style.width='100%';const lost=Math.min(gold,5);gold-=lost;upd();pState='free';think('Ma mère m\'a ramené à la maison… J\'ai perdu '+lost+' pièces.',4)},2200)}}

/* --- le gardien des racines (boss du chapitre) --- */
function bossAwaken(){const x=player.pos.x+Math.sin(player.ry)*-7+3,z=player.pos.z+Math.cos(player.ry)*-7;boss=makeSkel('Skeleton_Warrior',1.35,'#7fae6a');boss.pos.set(x,groundY(x,z),z);boss.faceTo(player.pos.x,player.pos.z,1,99);
 boss.play('Skeletons_Awaken_Floor',0,{once:true});SFX.rumble(2.6);for(let k=0;k<14;k++)setTimeout(()=>dust(x+rnd(-1.5,1.5),z+rnd(-1.5,1.5),'#6b5a3a'),k*80);shake=0.5;return boss}

/* --- ravin, arbre mort, sac --- */
function buildRavine(){const y=groundY(RAVINE.x,RAVINE.z);
 const gap=new THREE.Mesh(new THREE.PlaneGeometry(40,7).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#120c08'}));gap.position.set(RAVINE.x-4,y+0.05,RAVINE.z+7);gap.rotation.y=0.6;scene.add(gap);
 for(let i=0;i<10;i++){const x=RAVINE.x-14+i*3.2,z=RAVINE.z+3.2+Math.sin(i)*0.8;const r=M[pick(['Rock_1_A_Color1','Rock_2_A_Color1','Rock_3_A_Color1'])].clone(true);r.scale.setScalar(rnd(1.2,2));r.position.set(x,groundY(x,z),z);r.rotation.y=rnd(0,6);scene.add(r)}
 const t=M['Tree_2_C_Color1'].clone(true);t.scale.setScalar(2.0);t.position.set(RAVINE.x+4,y,RAVINE.z-1);t.rotation.z=0.18;scene.add(t);t.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color=new THREE.Color('#b89a7a')}});deadTree=t;circ(RAVINE.x+4,RAVINE.z-1,0.7)}
function dropBag(x,z){const g=new THREE.Group();const sack=new THREE.Mesh(new THREE.SphereGeometry(0.42,14,10),new THREE.MeshLambertMaterial({color:'#8a5a2a'}));sack.scale.set(1,0.85,1);sack.position.y=0.38;g.add(sack);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.2,0.28,10),new THREE.MeshLambertMaterial({color:'#7a4a22'}));neck.position.y=0.82;g.add(neck);const tie=new THREE.Mesh(new THREE.TorusGeometry(0.15,0.04,6,12),new THREE.MeshLambertMaterial({color:'#e2c27a'}));tie.rotation.x=Math.PI/2;tie.position.y=0.74;g.add(tie);
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.9,6,16,1,true),new THREE.MeshBasicMaterial({color:'#ffe08a',transparent:true,opacity:0.25,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=3;g.add(beam);
 g.position.set(x,groundY(x,z),z);scene.add(g);g.traverse(o=>{if(o.isMesh&&o!==beam)o.castShadow=true});lootBag={g,beam,x,z};return lootBag}
function openLoot(){const L=$('loot');pState='cine';L.style.display='flex';SFX.play('leather');setTimeout(()=>SFX.play('coins'),500);
 L.innerHTML='<svg class="bag" viewBox="0 0 120 120"><ellipse cx="60" cy="112" rx="40" ry="6" fill="rgba(0,0,0,.35)"/><path d="M28 54 Q20 108 60 110 Q100 108 92 54 Q84 40 60 42 Q36 40 28 54Z" fill="#9a6232" stroke="#4a2a10" stroke-width="4"/><path d="M44 44 Q60 30 76 44" fill="#c08850" stroke="#4a2a10" stroke-width="4"/><rect x="44" y="40" width="32" height="8" rx="4" fill="#e2c27a" stroke="#4a2a10" stroke-width="3"/><circle cx="60" cy="36" r="10" fill="#ffe08a" opacity=".8"><animate attributeName="r" values="6;14;6" dur="1.4s" repeatCount="indefinite"/></circle></svg><div class="items"></div><p style="color:#ffe9b8;margin-top:14px;font-weight:700">Touche le livre</p>';
 const it=L.querySelector('.items');
 const a=document.createElement('div');a.className='it';a.style.animationDelay='.5s';a.innerHTML='<div style="font-size:30px;line-height:70px;height:70px">12</div>pièces d\'or';it.appendChild(a);
 const b=document.createElement('div');b.className='it glow';b.style.animationDelay='.9s';const im=new Image();im.src=IMG['011_spellbook_closed'];b.appendChild(im);b.appendChild(document.createTextNode('Grimoire ancien'));it.appendChild(b);
 gold+=12;upd();b.onclick=()=>{L.style.display='none';bookScene()}}
function bookScene(){const B=$('book');B.style.display='flex';const img=$('bookImg');img.src=IMG['011_spellbook_closed'];img.style.transform='scale(.2)';$('bookT').classList.remove('on');$('bookGo').style.display='none';$('rays').style.opacity=0;
 requestAnimationFrame(()=>{img.style.transform='scale(1)'});
 setTimeout(()=>{img.classList.add('shake');SFX.play('flip',0.8);SFX.rumble(1.2)},900);
 setTimeout(()=>{SFX.play('bookOpen');SFX.chime(7);img.classList.remove('shake');img.src=IMG['012_spellbook_open'];img.style.transform='scale(1.25)';$('rays').style.opacity=1;burstRunes(B)},2100);
 setTimeout(()=>{$('bookT').classList.add('on')},2900);
 setTimeout(()=>{$('bookGo').style.display='inline-block'},3800)}
function burstRunes(B){for(let i=0;i<46;i++){const r=document.createElement('div');r.className='rune';B.appendChild(r);const a=Math.random()*Math.PI*2,d=rnd(120,Math.max(innerWidth,innerHeight)*0.6);const dur=rnd(900,1800);
  r.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(.2)`,opacity:0}],{duration:dur,easing:'cubic-bezier(.1,.7,.3,1)'});setTimeout(()=>r.remove(),dur)}
 // runes converge toward bottom (Elio's hand)
 setTimeout(()=>{for(let i=0;i<20;i++){const r=document.createElement('div');r.className='rune';B.appendChild(r);const sx=rnd(-1,1)*innerWidth*0.4,sy=rnd(-1,1)*innerHeight*0.3;r.animate([{transform:`translate(${sx}px,${sy}px)`,opacity:0},{opacity:1,offset:.3},{transform:`translate(0px,${innerHeight*0.45}px) scale(.3)`,opacity:0}],{duration:1400,delay:i*40,easing:'ease-in'});setTimeout(()=>r.remove(),2400)}},1500)}


/* --- affiche de l'armée --- */
let poster=null,posterReady=false;
function buildPoster(){if(poster)return;const x=-7,z=-12.6;const g=new THREE.Group();const wood=new THREE.MeshLambertMaterial({color:'#7a4a22'});
 for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(0.16,2.6,0.16),wood);p.position.set(sx*0.9,1.3,0);p.castShadow=true;g.add(p)}
 const board=new THREE.Mesh(new THREE.BoxGeometry(2.1,1.5,0.1),wood);board.position.set(0,1.75,0);board.castShadow=true;g.add(board);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(2.4,0.12,0.5),new THREE.MeshLambertMaterial({color:'#8f3a3a'}));roof.position.set(0,2.62,0.05);g.add(roof);
 const c=document.createElement('canvas');c.width=512;c.height=640;const x2=c.getContext('2d');x2.fillStyle='#efe0bc';x2.fillRect(0,0,512,640);x2.strokeStyle='#8a6a3a';x2.lineWidth=10;x2.strokeRect(14,14,484,612);
 x2.fillStyle='#a32222';x2.fillRect(40,40,432,120);x2.fillStyle='#ffe9b8';x2.font='900 52px Georgia,serif';x2.textAlign='center';x2.fillText('L\'ARMÉE',256,100);x2.font='900 34px Georgia,serif';x2.fillText('DU ROYAUME RECRUTE',256,142);
 x2.save();x2.translate(256,290);x2.strokeStyle='#5a4a3a';x2.lineWidth=14;x2.lineCap='round';for(const s of[-1,1]){x2.save();x2.rotate(s*0.7);x2.beginPath();x2.moveTo(0,-95);x2.lineTo(0,85);x2.stroke();x2.beginPath();x2.moveTo(-30,55);x2.lineTo(30,55);x2.stroke();x2.restore()}x2.fillStyle='#d4a72c';x2.beginPath();x2.arc(0,0,34,0,7);x2.fill();x2.restore();
 x2.fillStyle='#3a2412';x2.font='700 30px Georgia,serif';x2.fillText('Épreuve de sélection',256,450);x2.font='26px Georgia,serif';x2.fillText('à la prochaine lune nouvelle',256,490);x2.fillText('Se présenter au capitaine',256,540);x2.fillText('à la caserne de Hautval',256,575);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.44),new THREE.MeshLambertMaterial({map:tex}));pl.position.set(0,1.75,0.06);g.add(pl);
 g.position.set(x,0,z);scene.add(g);boxW(x-1.1,z-0.2,x+1.1,z+0.2);poster={g,x,z:z+1.2};
 const r1=new Actor('Rogue',{});NPCS.push(new Station(r1,x-0.9,z+2.2,Math.PI,[['Idle_A',4],['Idle_B',3,'scratch'],['Interact',2.4]],{greet:false}));
 const r2=new Actor('Barbarian',{hideHelmet:true});NPCS.push(new Station(r2,x+1,z+2.4,Math.PI*1.1,[['Idle_A',5],['Cheering',2.5],['Idle_A',3]],{line:'T\'as vu ? L\'armée recrute !'}))}
function readPoster(){dialog([{who:'Affiche',text:'L\'ARMÉE DU ROYAUME RECRUTE. Épreuve de sélection à la prochaine lune nouvelle. Se présenter au capitaine, à la caserne de Hautval.'},{who:'Elio',think:1,text:'L\'armée… Quitter Gaspard. Changer les choses, pour de vrai.'},{who:'Elio',think:1,text:'Mais il faudra de l\'argent pour le voyage. Et maman… qui s\'occupera d\'elle ?'},{who:'Elio',think:1,text:'(Chapitre 2 : en préparation.)'}])}

/* --- étapes --- */
function setStep(s){if(s!=='flee')input.run=false;if(s!=='wake'&&s!==ST.step)SFX.play('confirm',0.45);ST.step=s;saveST();({
 wake(){objective(null);mark(null)},
 gaspard(){objective('Va au camp de bûcheron, à l\'ouest');mark(CAMP.x+2,CAMP.z,'Camp de bûcheron')},
 chop(){updLogs();mark(GROVE.x,GROVE.z,'Les arbres');think('Approche-toi d\'un arbre et frappe quand l\'aiguille est dans le vert.',5)},
 flee(){objective('FUIS !');mark(CHASE[0][0],CHASE[0][1],'Fuis')},
 ravine(){objective('Tu es acculé…');mark(null)},
 loot(){objective('Ramasse le sac du monstre');mark(lootBag.x,lootBag.z,'Sac')},
 tryPower(){$('bPow').style.display='flex';objective('Retourne au bosquet et essaie la Lame de Vent sur les arbres');mark(GROVE.x,GROVE.z,'Bosquet');$('hpw').style.display='block'},
 report(){objective('Rapporte le bois à Gaspard ('+ST.logs+' bûches)');mark(gaspard.pos.x,gaspard.pos.z,'Gaspard')},
 home(){objective('Rentre à la maison payer le loyer');mark(HOME.x,HOME.z-4,'Maison')},
 free(){objective(null);mark(null);$('bPow').style.display='flex';$('hpw').style.display='block';buildPoster()}
 }[s]||(()=>{}))()}
let flowT=0,chaseI=0,bossState='',hitCd=0;
function storyUpdate(dt){flowT+=dt;updTrees(dt);updLogFx(dt);updDust(dt);updWinds(dt);updTiming(dt);updMinions(dt);updMarker();
 if(lootBag){lootBag.beam.material.opacity=0.18+0.12*Math.sin(clock.elapsedTime*4);lootBag.g.rotation.y+=dt}
 // camera shake
 if(shake>0){shake=Math.max(0,shake-dt*0.6);cam.position.x+=rnd(-1,1)*shake;cam.position.y+=rnd(-1,1)*shake}
 const P=player.pos,dist=(x,z)=>Math.hypot(x-P.x,z-P.z);
 if(ST.step==='gaspard'&&dist(gaspard.pos.x,gaspard.pos.z)<4.5&&pState==='free'){gaspard.faceTo(P.x,P.z,1,99);
  dialog([{who:'Gaspard',text:'T\'es en retard, Elio. Encore.',actor:gaspard,anim:'Interact'},{who:'Gaspard',text:'Soixante bûches avant ce soir. Pas une de moins. Sinon, pas un sou.'},{who:'Elio',text:'Soixante ? Hier c\'était cinquante…'},{who:'Gaspard',text:'Et demain ce sera soixante-dix. Au boulot.'},{who:'Elio',think:1,text:'Toujours le même refrain… Pense au loyer. Pense à maman.'}],()=>setStep('chop'))}
 if(ST.step==='chop'&&ST.logs>=18&&pState==='free'&&!FALLS.length&&!LOGFX.length){setStep('flee');pState='cine';input.x=input.y=0;
  shake=0.35;think('… Le sol tremble ?',1.6);
  setTimeout(()=>{const b=bossAwaken();window.__CAMO={p:[P.x+(b.pos.x-P.x)*0.3+3,P.y+2.4,P.z+(b.pos.z-P.z)*0.3+3],t:[b.pos.x,b.pos.y+1.4,b.pos.z]}},1200);
  setTimeout(()=>{boss.play('Skeletons_Taunt',0.2,{once:true});shake=0.3;SFX.growl()},1200+boss_len('Skeletons_Awaken_Floor')*1000);
  setTimeout(()=>{window.__CAMO=null;think('Qu\'est-ce que… c\'est quoi, ce truc ?!',2.4)},1200+boss_len('Skeletons_Awaken_Floor')*1000+1800);
  setTimeout(()=>{big('FUIS !',1.6);pState='free';input.run=true;$('bRun').textContent='Marcher';bossState='chase';chaseI=0},1200+boss_len('Skeletons_Awaken_Floor')*1000+3000)}
 if(boss&&bossState==='chase'){const t=CHASE[Math.min(chaseI,CHASE.length-1)];mark(t[0],t[1],'Fuis');if(dist(t[0],t[1])<5){chaseI++;think(['Cours… ne te retourne pas…','Mes jambes… je tiens plus…','Le ravin ! Non… c\'est un cul-de-sac !'][Math.min(chaseI-1,2)]||'',2.6);
   if(chaseI>=CHASE.length){bossState='corner';setStep('ravine');pState='cine';input.run=false}}
  boss.faceTo(P.x,P.z,dt,5);const d=dist(boss.pos.x,boss.pos.z);const sp=d>14?3.4:2.2;boss.pos.x+=Math.sin(boss.ry)*sp*dt;boss.pos.z+=Math.cos(boss.ry)*sp*dt;boss.pos.y=groundY(boss.pos.x,boss.pos.z);boss.play('Skeletons_Walking',0.3,{ts:1.7});
  hitCd-=dt;if(d<1.7&&hitCd<=0){hitCd=1.4;boss.play('Melee_1H_Attack_Chop',0.1,{once:true});hurtPlayer(7);P.x+=Math.sin(boss.ry)*2;P.z+=Math.cos(boss.ry)*2;think('Aïe !',1)}}
 if(boss&&bossState==='corner'){const tx=RAVINE.x+4+Math.sin(0.6)*0,tz=RAVINE.z-5;boss.faceTo(tx,tz,dt,4);const d=Math.hypot(tx-boss.pos.x,tz-boss.pos.z);
  if(d>0.6){const sp2=d>8?5:2.4;boss.pos.x+=Math.sin(boss.ry)*sp2*dt;boss.pos.z+=Math.cos(boss.ry)*sp2*dt;boss.pos.y=groundY(boss.pos.x,boss.pos.z);boss.play('Skeletons_Walking',0.3,{ts:1.4})}
  else if(!ST.flags.cornered){ST.flags.cornered=1;boss.faceTo(P.x,P.z,1,99);boss.play('Skeletons_Taunt',0.2,{once:true});SFX.growl();player.faceTo(boss.pos.x,boss.pos.z,1,99);
   window.__CAMO={p:[P.x+3,P.y+3,P.z+3.5],t:[boss.pos.x,boss.pos.y+1.2,boss.pos.z]};
   setTimeout(()=>{dialog([{who:'Elio',think:1,text:'Le vieil arbre mort… il penche juste au-dessus de lui.'},{who:'Elio',think:1,text:'Si je frappe le tronc au bon endroit…'}],()=>{pState='cine';$('bChop').style.display='flex';$('bChop').textContent='Frapper le tronc';ST.flags.awaitTrunk=1})},1600)}}
 if(ST.flags.awaitTrunk){$('bChop').style.display='flex'}
 if(ST.step==='loot'&&lootBag&&dist(lootBag.x,lootBag.z)<2.2&&pState==='free'){$('bTalk').classList.remove('hide');$('bTalk').textContent='Ramasser';lootReady=true}else lootReady=false;
 if(poster&&dist(poster.x,poster.z)<2.6&&pState==='free'){$('bTalk').classList.remove('hide');$('bTalk').textContent='Lire';posterReady=true}else posterReady=false;
 if(ST.step==='tryPower'&&ST.logs>=60&&pState==='free'&&!LOGFX.length){setTimeout(()=>{if(ST.step==='tryPower_wait'){think(ST.logs>=200?'Plus de '+ST.logs+' bûches… Gaspard va en tomber à la renverse.':'Soixante, c\'est fait. Et ça m\'a pris dix secondes.',3.5);setStep('report')}},1200);ST.step='tryPower_wait'}
 if(ST.step==='report')objective('Rapporte le bois à Gaspard ('+ST.logs+' bûches)');
 if(ST.step==='report'&&dist(gaspard.pos.x,gaspard.pos.z)<4.5&&pState==='free'){gaspard.faceTo(P.x,P.z,1,99);reportScene()}
 if(ST.step==='home'&&dist(mother.pos.x,mother.pos.z)<3.5&&pState==='free')homeScene();
 if(gaspard){gaspard.update(dt);gaspard.pos.y=groundY(gaspard.pos.x,gaspard.pos.z)}
 if(boss&&!boss.gone){boss.update(dt)}}
function boss_len(n){return CLIPS[n]?CLIPS[n].duration:1.5}
let lootReady=false;
function trunkStrike(){ST.flags.awaitTrunk=0;$('bChop').textContent='Couper';$('bChop').style.display='none';player.faceTo(RAVINE.x+4,RAVINE.z-1,1,99);player.play('Chop',0.1,{once:true,ts:1.2});
 setTimeout(()=>{SFX.play('chop');SFX.play('creak',0.9,0.7);shake=0.3;chips(RAVINE.x+4,groundY(RAVINE.x,RAVINE.z)+1,RAVINE.z-1);
  // l'arbre tombe sur le monstre
  const t0=performance.now();const q0=deadTree.quaternion.clone();const dx=boss.pos.x-(RAVINE.x+4),dz=boss.pos.z-(RAVINE.z-1);const l=Math.hypot(dx,dz)||1;const ax=new V3(dz/l,0,-dx/l);
  const iv=setInterval(()=>{const p=Math.min(1,(performance.now()-t0)/900);deadTree.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(ax,p*p*1.35));if(p>=1){clearInterval(iv);shake=0.6;SFX.play('fall',1,0.8);SFX.play('bone',1,0.6);for(let k=0;k<16;k++)dust(boss.pos.x+rnd(-2,2),boss.pos.z+rnd(-2,2),'#8a7a5a');
    boss.play('Skeletons_Death',0.05,{once:true});think('… Je… je l\'ai eu ?',2.5);
    setTimeout(()=>{fade(boss.o,()=>{scene.remove(boss.o);boss.gone=1;dropBag(boss.pos.x,boss.pos.z);window.__CAMO=null;pState='free';setStep('loot');think('Il a laissé quelque chose…',2.5)})},1500)}},16)},350)}
function reportScene(){dialog([{who:'Gaspard',text:'Alors, gamin, tu… Qu… QUOI ?',actor:gaspard,anim:'Interact'},{who:'Gaspard',text:ST.logs+' bûches ?! En une journée ? Comment t\'as fait ça ?!'},
 {who:'Elio',think:1,text:'Qu\'est-ce que je lui dis ?',choices:[
  ['Dire la vérité',()=>{ST.flags.choice='verite';dq=[{who:'Elio',text:'Un monstre m\'a attaqué dans la forêt. J\'ai trouvé un grimoire… et maintenant, je lance des lames de vent.'},{who:'Gaspard',text:'*éclate de rire* Des lames de vent ! T\'as abusé de la bière de Mireille, toi. Tiens, ta paie, et va dormir.'},{who:'Elio',think:1,text:'Il me prend pour un fou… Demain, tout le village va le savoir.'}];pay(30)}],
  ['Mentir',()=>{ST.flags.choice='mensonge';dq=[{who:'Elio',text:'J\'ai trouvé une nouvelle façon d\'affûter ma hache. C\'est tout.'},{who:'Gaspard',text:'Hm. Parfait. Alors demain, ce sera cent vingt bûches. Et après-demain, deux cents.'},{who:'Elio',think:1,text:'Super… Je viens de me creuser ma propre tombe.'}];pay(35)}],
  ['Rester mystérieux',()=>{ST.flags.choice='mystere';dq=[{who:'Elio',text:'… Disons que j\'ai bien dormi.'},{who:'Gaspard',text:'*le fixe longuement* … Je sais pas ce que tu caches, gamin. Mais je vais le découvrir.'},{who:'Gaspard',text:'Tiens. Une prime. Et ne crois pas que je vais te lâcher des yeux.'},{who:'Elio',think:1,text:'Il va me surveiller… Il faudra être prudent.'}];pay(45)}]]}],()=>{})}
function pay(n){SFX.play('coins');gold+=n;upd();say(player,'+'+n+' or');dqDone=()=>{think('Assez pour le loyer… et peut-être des bottes pour Lina.',3.5);setStep('home')};nextLine()}
function homeScene(){mother.faceTo(player.pos.x,player.pos.z,1,99);dialog([{who:'Maman',text:'*tousse* Elio ? Tu rentres tôt… Et cet or ?'},{who:'Elio',text:'Le loyer, maman. Quarante pièces. Tout est là.'},{who:'Lina',text:'Grand frère ! T\'as l\'air… différent. Tu brilles un peu, non ?',actor:lina,anim:'Cheering'},{who:'Elio',think:1,text:'Je ne peux rien leur dire. Pas encore.'},{who:'Maman',text:'Merci, mon grand. Repose-toi un peu, ce soir.'}],()=>{gold=Math.max(0,gold-40);ST.rentPaid=true;upd();setStep('free');endCard()})}
function endCard(){const E=$('endc');E.style.display='flex';E.innerHTML='<h2>Fin du chapitre 1</h2><p style="font-size:20px;color:#9ff0ff;font-weight:900">La Lame de Vent</p><p>Le loyer est payé. Mais une affiche vient d\'apparaître sur la place du marché : <b>l\'armée du royaume recrute</b>…</p><p style="opacity:.75">Tu peux continuer à explorer : des squelettes rôdent dans la forêt. Ta Lame de Vent grandira à force de t\'en servir.</p><button class="ovbtn" id="endGo">Continuer à explorer</button><button class="ovbtn" id="endNew" style="background:#e9dcc0;margin-top:10px;font-size:14px">Rejouer le chapitre</button>';
 $('endGo').onclick=()=>{E.style.display='none';for(const p of[[-100,30],[-95,-20],[-60,85],[90,70]])spawnMinion(p[0],p[1])};$('endNew').onclick=()=>{try{localStorage.removeItem(SAVEK)}catch(e){}location.reload()}}

/* --- mise en place --- */
function storyInit(){$('snd').onclick=()=>{SFX.init();SFX.set(!SFX.on)};$('logImg').src=IMG['030_Wood_Log_A'];plantGrove();buildRavine();
 // famille
 const seat=SEATS.find(s=>s.x>-25.5&&s.x<-16.5&&s.z>8.5&&s.z<17.5&&!s.taken);if(seat)seat.taken=1;
 mother=new Actor('Rogue',{name:'Maman'});const ms=seat||{x:HOME.x-2,z:HOME.z+2,ry:0,y:0.06};NPCS.push(new Station(mother,ms.x,ms.z,ms.ry,[['Sit_Chair_Idle',5],['Sit_Chair_Idle',3,'scratch'],['Sit_Chair_Idle',6]],{greet:false,lookR:5}));mother.pos.y=ms.y;
 lina=new Actor('Rogue_Hooded',{name:'Lina',scale:0.78});NPCS.push(new Station(lina,HOME.x+1.2,HOME.z+0.5,Math.PI,[['Idle_A',3],['Idle_B',3],['Cheering',2.5],['Idle_A',3,'scratch']],{greet:false,lookR:6}));
 // Gaspard
 gaspard=new Actor('Mage',{name:'Gaspard',hideHelmet:true});gaspard.pos.set(CAMP.x+1,groundY(CAMP.x+1,CAMP.z-1),CAMP.z-1);gaspard.ry=0.8;gaspard.play('Idle_A',0);
 TALK.push({a:gaspard,who:'Gaspard',lines:['Qu\'est-ce que tu fais planté là ? Au boulot !'],opts:[['J\'y vais',null]]});
 $('bChop').onclick=()=>{if(ST.flags.awaitTrunk)trunkStrike();else chopHit()};
 $('bPow').onclick=castWind;
 const tb=$('bTalk').onclick;$('bTalk').onclick=()=>{if(posterReady){readPoster();return}if(lootReady){lootReady=false;$('bTalk').classList.add('hide');scene.remove(lootBag.g);lootBag=null;openLoot();return}tb()};
 $('bookGo').onclick=()=>{if($('book').style.display==='none')return;$('book').style.display='none';if(ST.evolving){ST.evolving=0;pState='free';think('Encore plus fort… Je n\'en reviens pas.',3);return}ST.power=true;pState='free';setStep('tryPower');updPowBadge();think('Ce pouvoir… Je le sens, là, dans ma main. Il faut que j\'essaie.',4)};
 // reprise
 const sv=loadST();
 if(sv&&sv.step&&sv.step!=='wake'){gold=sv.gold??gold;ST.logs=sv.logs||0;ST.power=!!sv.power;ST.flags=sv.flags||{};ST.mastery=sv.mastery||0;upd();if(ST.power)updPowBadge();
  if(['free','home','report'].includes(sv.step)&&ST.power){player.pos.set(HOME.x,0,HOME.z-5);setStep(sv.step==='free'?'free':sv.step);if(sv.step==='free')for(const p of[[-100,30],[-95,-20],[-60,85],[90,70]])spawnMinion(p[0],p[1]);if(ST.logs)updLogs();return}
  if(ST.power){player.pos.set(GROVE.x+6,0,GROVE.z+6);setStep('tryPower');updLogs();return}
  ST.logs=0;player.pos.set(CAMP.x+4,0,CAMP.z+3);setStep('chop');return}
 // matin
 gold=12;upd();player.pos.set(HOME.x+2.2,0,HOME.z+2.6);player.ry=Math.PI;camYaw=0;ST.intro=1}
function storyStart(){if(!ST.intro)return;ST.intro=0;
 setTimeout(()=>{dialog([{who:'Lina',text:'Elio ! Debout ! Tu vas encore être en retard chez Gaspard !',actor:lina,anim:'Waving'},{who:'Maman',text:'*tousse* … Le propriétaire est passé ce matin. Le loyer, c\'est dans trois jours, mon grand.'},{who:'Elio',text:'Je sais, maman. Je m\'en occupe.'},{who:'Elio',think:1,text:'Quarante pièces… et j\'en ai douze. Il faut absolument que Gaspard me paie ce soir.'}],()=>setStep('gaspard'))},900)}

/* ---------------- boot ---------------- */
(async()=>{await loadAll();layout();forest();populate();upd();storyInit();
 $('lpct').textContent='Prêt !';const go=$('go');go.style.display='block';
 const start=()=>{SFX.init();$('load').style.display='none';clock.getDelta();storyStart();setTimeout(()=>$('hint').style.opacity=0,7000)};
 go.onclick=start;if(QS.has('auto'))start();
 window.__G={set ts(v){TSCALE=v},get camYaw(){return camYaw},get gaspard(){return gaspard},get mother(){return mother},get bag(){return lootBag},scene,setNeedle(v){needle=v;needleDir=0},ST,TREES,setStep,castWind,chopHit,get boss(){return boss},get pState(){return pState},set pState(v){pState=v},nextLine,player,NPCS,cam,input,set yaw(v){camYaw=v},set pitch(v){camPitch=v},R,scene};
 requestAnimationFrame(tick);window.done=1})();
