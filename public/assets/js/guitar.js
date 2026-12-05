import {T,$,createTeardown} from './core.js';
import {studio} from './studio.js';
const order=['body','top','neck','tuners','pickups','bridge','tailpiece','strings','controls','wiring','selector'];
const td=createTeardown({order,envPanels:[[0,20,20,30,0xffffff,3],[-20,5,10,15,0xffddbb,2],[20,0,-10,20,0xaacaff,2]],key:{intensity:2.5,pos:[10,15,20],shadow:{left:-15,right:15,top:15,bottom:-15,near:1,far:100}},rim:{color:0xaaccff,intensity:2,pos:[-10,5,-10]},view:{az:0.08,el:0.04,d:29,t:[0,3.3,0]},limits:{dMin:5,dMax:65,elMin:-1.4,elMax:1.4},homeT:()=>new T.Vector3(0,3.3,0),homeD:e=>29+e*14,focusD:()=>14,labels:'column',work:()=>td.setFocus('pickups'),tour:[{az:.2,el:.15,d:29,e:0,f:null,c:'Assembled guitar'},{az:.5,el:.2,d:41,e:1,f:null,c:'Illustrative component separation'}],step(){},pose(){},ui,idleMs:60000});
const {part,mesh}=td;
const P=(id,name,off,info)=>part(id,name,off,info,()=>info);
const metal={color:0xd8d9dc,metalness:.88,roughness:.27},dark={color:0x241713,roughness:.48},cream={color:0xd9c49b,roughness:.45};
const box=(p,w,h,d,x,y,z,m)=>{const r=Math.min(w,h,d)*.18;const sh=new T.Shape();sh.moveTo(-w/2+r,-h/2);sh.lineTo(w/2-r,-h/2);sh.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);sh.lineTo(w/2,h/2-r);sh.quadraticCurveTo(w/2,h/2,w/2-r,h/2);sh.lineTo(-w/2+r,h/2);sh.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);sh.lineTo(-w/2,-h/2+r);sh.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return mesh(p,new T.ExtrudeGeometry(sh,{depth:d-2*r,bevelEnabled:true,bevelSize:r*.35,bevelThickness:r,bevelSegments:3,curveSegments:8}).translate(x,y,z-d/2+r),m)};
const taper=(p,y0,y1,w0,w1,z,depth,m)=>{const sh=new T.Shape();sh.moveTo(-w0/2,y0);sh.lineTo(w0/2,y0);sh.lineTo(w1/2,y1);sh.lineTo(-w1/2,y1);sh.closePath();return mesh(p,new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:4}).translate(0,0,z),m)};
const cyl=(p,r,h,x,y,z,m)=>mesh(p,new T.CylinderGeometry(r,r,h,32).rotateX(Math.PI/2).translate(x,y,z),m);
const body=P('body','Mahogany body / maple top',[-3,0,0],'Set-neck solid body; separation is illustrative, not a service procedure.');
const shape=new T.Shape();
// Front silhouette traced proportionally from the supplied reference.
// Proportional outline based on the supplied top-view engineering drawing.
shape.moveTo(0,-4.05);
shape.bezierCurveTo(-2.05,-4.05,-3.05,-2.85,-3.05,-1.15);
shape.bezierCurveTo(-3.05,.05,-2.45,.65,-1.91,1.15);
shape.bezierCurveTo(-1.35,1.65,-1.92,2.05,-2.02,2.48);
shape.bezierCurveTo(-2.18,3.24,-1.12,3.72,-.57,3.72);
shape.lineTo(.57,3.72);
shape.bezierCurveTo(.65,2.76,1.18,2.35,1.68,2.45);
shape.bezierCurveTo(2.05,2.52,2.18,3.0,2.33,2.78);
shape.bezierCurveTo(2.65,2.22,1.85,1.48,1.83,.94);
shape.bezierCurveTo(1.8,.38,3.05,-.15,3.05,-1.15);
shape.bezierCurveTo(3.05,-2.85,2.05,-4.05,0,-4.05);shape.closePath();
const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');const grad=g.createRadialGradient(512,510,80,512,510,520);grad.addColorStop(0,'#f3bc65');grad.addColorStop(.52,'#e38b39');grad.addColorStop(.83,'#b51e19');grad.addColorStop(1,'#681018');g.fillStyle=grad;g.fillRect(0,0,1024,1024);for(let y=0;y<1024;y++){const a=.045+.035*Math.sin(y*.11+Math.sin(y*.027)*2);g.fillStyle='rgba(73,28,8,'+a+')';g.fillRect(0,y,1024,1)}for(let i=0;i<300;i++){g.strokeStyle='rgba(65,25,8,.07)';g.beginPath();g.moveTo(0,i*4);g.bezierCurveTo(300,i*4+15,700,i*4-12,1024,i*4);g.stroke()}const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
// Routed pickup openings in the maple cap; dimensions are illustrative.
for(const y of [.45,2.35]){const h=new T.Path();h.moveTo(-.84,y-.34);h.lineTo(-.84,y+.34);h.lineTo(.84,y+.34);h.lineTo(.84,y-.34);h.closePath();shape.holes.push(h)}
const geo=new T.ExtrudeGeometry(shape,{depth:.65,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:4,steps:1});const uv=geo.attributes.uv,pos=geo.attributes.position;for(let i=0;i<uv.count;i++){const x=pos.getX(i),y=pos.getY(i);uv.setXY(i,(x+3.2)/6.4,(y+4.2)/8.1);if(pos.getZ(i)>.3){const arch=Math.max(0,1-(x*x/9.5)-(y*y/18));pos.setZ(i,pos.getZ(i)+.28*arch)}}pos.needsUpdate=true;geo.computeVertexNormals();const backShape=shape.clone();backShape.holes=[];const cavity=new T.Path();cavity.absellipse(1.75,-1.65,.85,1.03,0,Math.PI*2,true);backShape.holes.push(cavity);const mahogany=new T.ExtrudeGeometry(backShape,{depth:.57,bevelEnabled:true,bevelSize:.10,bevelThickness:.10,bevelSegments:5,steps:1});mesh(body,mahogany,{color:0x54261b,roughness:.32});const floor=new T.Shape();floor.absellipse(1.75,-1.65,.85,1.03,0,Math.PI*2,false);mesh(body,new T.ExtrudeGeometry(floor,{depth:.09,bevelEnabled:false}).translate(0,0,.48),{color:0x54261b,roughness:.48});geo.translate(0,0,.53);geo.scale(1,1,.57);geo.translate(0,0,.37);const maple=P('top','Carved maple cap',[0,0,2],'Maple cap bonded to mahogany; separation illustrates construction, not a service procedure.');const top=mesh(maple,geo,{map:tex,roughness:.24,metalness:0});const oldMaterial=top.material;const oldIndex=maple.mats.indexOf(oldMaterial);if(oldIndex>=0)maple.mats.splice(oldIndex,1);oldMaterial.dispose();top.material=new T.MeshPhysicalMaterial({map:tex,roughness:.24,clearcoat:1,clearcoatRoughness:.14});maple.mats.push(top.material);top.material.userData.op=1;top.material.userData.tr=false;
const neck=P('neck','Set neck and fretboard',[0,3,-1],'Mahogany neck with rosewood-style fretboard and 22 frets.');taper(neck,2.85,8.85,1.12,.73,.02,.48,dark);taper(neck,2.05,8.85,1.16,.76,.52,.09,{color:0x503022,roughness:.58});for(let i=1;i<=22;i++)box(neck,.76+.40*(9.4*(1-Math.pow(2,-i/12))/6.0),.025,.035,0,8.85-9.4*(1-Math.pow(2,-i/12)),.65,metal);const hs=new T.Shape();hs.moveTo(-.38,8.85);hs.quadraticCurveTo(-.42,9.15,-.73,9.38);hs.lineTo(-.85,10.95);hs.quadraticCurveTo(-.4,10.85,0,11.12);hs.quadraticCurveTo(.4,10.85,.85,10.95);hs.lineTo(.73,9.38);hs.quadraticCurveTo(.42,9.15,.38,8.85);hs.closePath();mesh(neck,new T.ExtrudeGeometry(hs,{depth:.32,bevelEnabled:true,bevelSize:.055,bevelThickness:.055,bevelSegments:3}),{color:0x141313,roughness:.25});for(const i of [3,5,7,9,12,15,17,19,21]){const y=8.85-9.4*(1-Math.pow(2,-(i-.5)/12));const inlay=new T.Shape();inlay.moveTo(-.33,y-.12);inlay.lineTo(.33,y-.12);inlay.lineTo(.23,y+.12);inlay.lineTo(-.23,y+.12);inlay.closePath();mesh(neck,new T.ShapeGeometry(inlay).translate(0,0,.62),{color:0xe1d9c7,metalness:.15,roughness:.3})}box(neck,.79,.13,.12,0,8.85,.65,cream);
const tuners=P('tuners','Tuning machines',[2,2,1],'Six geared tuning machines.');for(let i=0;i<6;i++){let x=i<3?-.9:.9,y=9.4+(i%3)*.55;cyl(tuners,.17,.45,x,y,.3,metal);box(tuners,.35,.25,.2,x*1.3,y,.3,{color:0xe8d6a0,roughness:.32})}
const pickups=P('pickups','Humbucker pickups',[2,0,3],'Dual-coil magnetic pickups reduce common-mode hum.');for(const y of [.45,2.35]){box(pickups,1.9,.85,.13,0,y,.76,cream);box(pickups,1.65,.65,.2,0,y,.9,metal);for(let i=0;i<6;i++)cyl(pickups,.045,.05,(i-2.5)*.24,y,1.03,dark)}
const guard=new T.Shape();guard.moveTo(.58,2.85);guard.quadraticCurveTo(1.02,2.7,1.12,1.45);guard.lineTo(2.02,-.55);guard.quadraticCurveTo(2.12,-.83,1.76,-.8);guard.lineTo(.88,-.64);guard.lineTo(.88,.12);guard.lineTo(.58,.12);guard.closePath();mesh(maple,new T.ExtrudeGeometry(guard,{depth:.045,bevelEnabled:true,bevelSize:.025,bevelThickness:.015,bevelSegments:3}).translate(0,0,.82),cream);
const bridge=P('bridge','Tune-o-matic bridge',[0,-1,3],'Adjustable saddles set string intonation.');box(bridge,1.9,.23,.25,0,-.55,.92,metal);for(let i=0;i<6;i++)box(bridge,.15,.3,.1,(i-2.5)*.24,-.55,1.08,metal);
const tail=P('tailpiece','Stopbar tailpiece',[0,-2,3],'Anchors the strings.');box(tail,1.9,.28,.3,0,-1.35,.9,metal);
const strings=P('strings','Six strings',[0,0,4],'Steel strings shown at illustrative gauges.');for(let i=0;i<6;i++){const x=(i-2.5)*.22,nutX=(i-2.5)*.12,postX=i<3?-.9:.9,postY=9.4+(i%3)*.55;const pts=[new T.Vector3(x,-1.35,1.12),new T.Vector3(x,-.55,1.18),new T.Vector3(nutX,8.85,.77),new T.Vector3(postX,postY,.56)];for(let j=0;j<pts.length-1;j++)mesh(strings,new T.TubeGeometry(new T.LineCurve3(pts[j],pts[j+1]),8,.009+i*.002,8,false),metal)}
const controls=P('controls','Volume and tone controls',[3,-2,2],'Two volume and two tone controls.');for(let i=0;i<4;i++)cyl(controls,.26,.24,1.5+(i%2)*.65,-1.2-Math.floor(i/2)*.7,.9,{color:0x9b6825,roughness:.3});
const wiring=P('wiring','Control wiring',[3,-1,-2],'Illustrative wiring harness with four potentiometers and simplified connections.');for(let i=0;i<4;i++){let x=1.5+(i%2)*.65,y=-1.2-Math.floor(i/2)*.7;cyl(wiring,.22,.2,x,y,-.2,metal);mesh(wiring,new T.TubeGeometry(new T.LineCurve3(new T.Vector3(x,y,-.3),new T.Vector3(0,.5,-.3)),16,.025,8,false),{color:i%2?0xc64c30:0x242424})}const selector=P('selector','Pickup selector',[-2,2,2],'Three-way pickup selection.');cyl(selector,.22,.10,-1.55,1.9,.92,metal);cyl(selector,.075,.32,-1.55,1.9,1.05,cream);
/* caption: the tour's words while touring, otherwise what to do next */
function ui(){const S=td.S,p=S.focus&&td.parts[S.focus];
  $('#capb').textContent=S.touring?'Tour':p?p.name:S.e>.5?'Taken apart':'Guitar';
  $('#caps').textContent=S.touring?S.tourCap:p?p.info:S.e>.5?'Every component floats free. Click one to isolate it, or press E to put it back.':'Drag to orbit, scroll to zoom, click a part. Take it apart to see how it fits together.'}
// Engineering illustration: preserve interactive geometry, replace imitation photographic materials.
for(const p of Object.values(td.parts)){
  for(const m of p.mats){m.map=null;m.color.setHex(p.id==='top'?0xe5ded0:p.id==='body'?0xb5ac9d:p.id==='neck'?0x85827c:0xc7cbd0);m.metalness=0;m.roughness=.88;if('clearcoat' in m)m.clearcoat=0;m.needsUpdate=true}
  const meshes=[];p.g.traverse(o=>{if(o.isMesh)meshes.push(o)});
  for(const o of meshes){const edges=new T.LineSegments(new T.EdgesGeometry(o.geometry,28),new T.LineBasicMaterial({color:0x35383d,transparent:true,opacity:.65}));edges.userData.engineeringOutline=true;o.add(edges)}
}
document.documentElement.classList.add('guitar-art');
studio(td);
td.start();
