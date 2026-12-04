/* Four-stroke teardown — interactive 3D engine simulator. Requires three.js r160 (assets/three.min.js). */
{
const T=THREE,$=s=>document.querySelector(s),D2R=Math.PI/180,PI=Math.PI;
const R=3.2,L=11,BORE=7.7,HY=17.9,TOPY=R+L;
const A=PI*(BORE/2)**2,VD=A*2*R,VC=VD/9.5,VB=VC+VD;
const pist=th=>R*Math.cos(th)+Math.sqrt(L*L-(R*Math.sin(th))**2);
const vol=p=>VC+A*(TOPY-pist(p*D2R));
const win=(p,o,d,m)=>{const x=((p-o)%720+720)%720;return x<d?m*Math.sin(PI*x/d):0};
const liftI=p=>win(p,710,230,.9),liftE=p=>win(p,500,230,.9);
const burn=p=>p<350||p>=540?0:1-Math.exp(-5*((p-350)/50)**3);
function pres(p){
  if(p<180)return .95;
  const mot=.95*(VB/vol(p))**1.32;
  if(p<350)return mot;
  if(p<540){let v=mot*(1+3*burn(p));if(p>495){const t=(p-495)/45;v=v*(1-t)+1.15*t}return v}
  if(p<690)return 1.15;
  return 1.15-.2*(p-690)/30;
}
let PMAX=0,PMAXA=0,WORK=0;
for(let p=0;p<720;p+=.25){const v=pres(p);if(v>PMAX){PMAX=v;PMAXA=p}WORK+=pres(p+.125)*(vol(p+.25)-vol(p))}
WORK*=.1; // bar·cc -> J
const PH=[
 {n:'Intake',c:'#4fa3ff',t:'The piston falls and the open intake valve draws in fresh air and fuel.',w:'intake'},
 {n:'Compression',c:'#f2b134',t:'Both valves are shut. The rising piston squeezes the charge into a tenth of its volume.',w:'piston'},
 {n:'Power',c:'#ff6a1a',t:'The spark lights the charge. Pressure shoves the piston down and the crank turns.',w:'crank'},
 {n:'Exhaust',c:'#a3a8af',t:'The exhaust valve opens and the rising piston pushes the burnt gas out.',w:'exhaust'}];
const phaseOf=p=>PH[Math.floor(p/180)%4];

/* renderer & scene */
const cv=$('#cv'),stage=$('#stage');
const rn=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
rn.setPixelRatio(Math.min(devicePixelRatio,2));rn.shadowMap.enabled=true;rn.shadowMap.type=T.PCFSoftShadowMap;
rn.toneMapping=T.ACESFilmicToneMapping;rn.toneMappingExposure=1.05;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.5,500);
const pm=new T.PMREMGenerator(rn),es=new T.Scene();
es.add(new T.Mesh(new T.SphereGeometry(60,32,16),new T.MeshBasicMaterial({side:T.BackSide,color:0x2a2e35})));
[[0,45,0,70,0xffffff,2.6],[45,12,22,26,0xffe2c4,2],[-45,8,-12,30,0x9cc4ff,1.4]].forEach(([x,y,z,s,c,k])=>{const m=new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)});
sc.environment=pm.fromScene(es,.04).texture;
sc.add(new T.HemisphereLight(0xdfe6ff,0x20232a,.6));
const key=new T.DirectionalLight(0xffffff,2.2);key.position.set(25,48,30);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-34,right:34,top:44,bottom:-24,near:1,far:140});key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0004;sc.add(key);
const rim=new T.DirectionalLight(0x88aaff,1.1);rim.position.set(-30,20,-30);sc.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(240,240),new T.ShadowMaterial({opacity:.38}));floor.rotation.x=-PI/2;floor.position.y=-10.5;floor.receiveShadow=true;sc.add(floor);
const grid=new T.GridHelper(120,40,0x3a4049,0x262a31);grid.position.y=-10.49;grid.material.transparent=true;grid.material.opacity=.45;sc.add(grid);

/* parts */
const parts={},pick=[];
const zc=(r,h,s=32)=>new T.CylinderGeometry(r,r,h,s).rotateX(PI/2);
const STEEL={color:0xc3c8cf,metalness:.9,roughness:.28},DARK={color:0x5f656d,metalness:.8,roughness:.45},
      ALU={color:0xd9dcdf,metalness:.55,roughness:.38},ROD={color:0x9aa1a9,metalness:.85,roughness:.35};
function part(id,name,off,info,now){const g=new T.Group();sc.add(g);const p={id,name,g,off:new T.Vector3(...off),info,now,mats:[],fade:1,want:1};parts[id]=p;return p}
function mesh(p,geo,o,par){const m=new T.MeshStandardMaterial(o);m.userData.op=o.opacity??1;m.userData.tr=!!o.transparent;p.mats.push(m);
  const me=new T.Mesh(geo,m);me.castShadow=!o.transparent;me.receiveShadow=true;me.userData.part=p.id;pick.push(me);(par||p.g).add(me);return me}

const S={phi:0,rpm:1200,spd:.025,play:true,e:0,eGoal:0,focus:null};
const fmt=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const pspeed=p=>{const th=p*D2R;return (pist(th+.001)-pist(th-.001))/.002*S.rpm*2*PI/60*.01};

const crank=part('crank','Crankshaft',[0,-3,0],'Turns the piston’s straight-line push into rotation. The offset pin swings a 64 mm circle; that diameter is the stroke.',
  ()=>`Crank at ${fmt(S.phi%360)}°<small>Counterweights opposite the pin balance the swinging rod</small>`);
crank.spin=new T.Group();crank.g.add(crank.spin);
mesh(crank,zc(1.1,4.2).translate(0,0,4.2),STEEL,crank.spin);
mesh(crank,zc(1.1,3.2).translate(0,0,-3.6),STEEL,crank.spin);
for(const z of [-1.6,1.6]){mesh(crank,new T.BoxGeometry(2.6,R+1.2,.8).translate(0,R/2,z),STEEL,crank.spin);
  mesh(crank,new T.CylinderGeometry(3.2,3.2,.8,40,1,false,-PI/2,PI).rotateX(PI/2).translate(0,0,z),DARK,crank.spin)}
mesh(crank,zc(1,2.4).translate(0,R,0),STEEL,crank.spin);
mesh(crank,zc(.9,.5,18).translate(0,0,5.6),{...DARK,flatShading:true},crank.spin);

const fly=part('flywheel','Flywheel',[0,-3,-7],'A heavy disc that stores energy from each power stroke and spends it carrying the engine through the other three.',
  ()=>`Spinning at ${fmt(S.rpm)} rpm<small>Only one stroke in four pushes; the flywheel smooths the gaps</small>`);
fly.spin=new T.Group();fly.g.add(fly.spin);
mesh(fly,zc(6,1,72).translate(0,0,-5.8),DARK,fly.spin);
mesh(fly,zc(1.6,1.8).translate(0,0,-5.8),STEEL,fly.spin);
for(let i=0;i<4;i++){const a=i*PI/2+PI/4;mesh(fly,zc(1.1,1.04,28).translate(Math.cos(a)*3.4,Math.sin(a)*3.4,-5.8),{color:0x24272c,metalness:.3,roughness:.8},fly.spin)}
mesh(fly,new T.BoxGeometry(.7,1.2,1.06).translate(0,5.3,-5.8),{color:0xff6a1a,metalness:.2,roughness:.5},fly.spin);

const rod=part('rod','Connecting rod',[0,0,6],'Links the piston to the crank pin. It swings side to side as the crank turns, which is why piston motion is not a pure sine wave.',
  ()=>{const th=S.phi*D2R,a=Math.asin(R*Math.sin(th)/L)/D2R;return `Leaning ${fmt(Math.abs(a),1)}° off vertical<small>Peak lean is ${fmt(Math.asin(R/L)/D2R,1)}° at mid-stroke</small>`});
rod.arm=new T.Group();rod.g.add(rod.arm);
mesh(rod,new T.BoxGeometry(1,L-2.2,.9).translate(0,L/2,0),ROD,rod.arm);
mesh(rod,zc(1.55,1.1,36),ROD,rod.arm);mesh(rod,zc(1,1,28).translate(0,L,0),ROD,rod.arm);

const piston=part('piston','Piston',[0,4,10],'An aluminium plug sealed by three rings. Gas pressure on its crown is the force that runs the whole engine.',
  ()=>{const v=pspeed(S.phi),h=(pist(S.phi*D2R)-(L-R))*10;return `${fmt(h,1)} mm above bottom, ${v>0?'rising':'falling'} at ${fmt(Math.abs(v),1)} m/s<small>Load on the crown now: ${fmt(pres(S.phi)*A*1e-2,1)} kN</small>`});
piston.slide=new T.Group();piston.g.add(piston.slide);
mesh(piston,new T.CylinderGeometry(3.82,3.82,5.4,56).translate(0,.5,0),ALU,piston.slide);
for(const y of [2.7,2.2,1.7])mesh(piston,new T.TorusGeometry(3.83,.07,8,72).rotateX(PI/2).translate(0,y,0),DARK,piston.slide);
mesh(piston,zc(.85,7.3),STEEL,piston.slide);

const cyl=part('cylinder','Cylinder',[0,3,-13],'The bore the piston slides in. Fins shed heat to the air; here the wall is glass so you can see inside.',
  ()=>`Volume above the piston: ${fmt(vol(S.phi))} cc<small>Swept ${fmt(VD)} cc + chamber ${fmt(VC,1)} cc</small>`);
mesh(cyl,new T.CylinderGeometry(3.95,3.95,HY-5,56,1,true).translate(0,(HY+5)/2,0),{color:0xa9c4dd,metalness:.1,roughness:.1,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false});
for(let y=6.2;y<17;y+=1.8)mesh(cyl,new T.RingGeometry(4,5.8,56).rotateX(-PI/2).translate(0,y,0),{color:0x8a9099,metalness:.4,roughness:.6,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false});

const head=part('head','Cylinder head',[0,6,0],'Caps the cylinder and forms the combustion chamber. It holds the valves, the spark plug and the camshafts.',
  ()=>`Chamber pressure ${fmt(pres(S.phi),1)} bar<small>Peak in this model: ${fmt(PMAX)} bar at ${fmt(PMAXA-360)}° after top centre</small>`);
const hg=new T.BoxGeometry(10.5,3.2,9).translate(0,HY+1.6,0);
mesh(head,hg,{color:0x8d939b,metalness:.5,roughness:.5,transparent:true,opacity:.26,depthWrite:false});
{const lm=new T.LineBasicMaterial({color:0xcfd5dc,transparent:true,opacity:.5});lm.userData.op=.5;lm.userData.tr=true;head.mats.push(lm);head.g.add(new T.LineSegments(new T.EdgesGeometry(hg),lm))}

class Helix extends T.Curve{getPoint(t,o=new T.Vector3()){const a=t*PI*2*6;return o.set(Math.cos(a)*.62,t*3,Math.sin(a)*.62)}}
function valve(id,name,x,col,off,info,lf){
  const p=part(id,name,off,info,()=>{const l=lf(S.phi)*10;return `Lift ${fmt(l,1)} mm, ${l>.2?'open':'closed'}<small>Open for 230° of crank, pushed by its cam</small>`});
  p.lf=lf;p.v=new T.Group();p.v.position.set(x,HY,0);p.g.add(p.v);
  mesh(p,new T.CylinderGeometry(1.1,1.45,.3,40).translate(0,-.15,0),{color:0xc9bfa9,metalness:.85,roughness:.3},p.v);
  mesh(p,new T.CylinderGeometry(.2,.2,7,12).translate(0,3.5,0),STEEL,p.v);
  mesh(p,new T.CylinderGeometry(.75,.75,.25,24).translate(0,6.2,0),STEEL,p.v);
  p.spr=mesh(p,new T.TubeGeometry(new Helix(),220,.09,6),{color:col,metalness:.5,roughness:.4});p.spr.position.set(x,HY+3.2,0);
  return p}
const intake=valve('intake','Intake valve',-1.9,0x4fa3ff,[-3,10,2],'Opens to let the air-fuel charge in, then snaps shut on its spring so the charge can be compressed.',liftI);
const exhaust=valve('exhaust','Exhaust valve',1.9,0xff5a3c,[3,10,2],'Opens near the end of the power stroke to release the burnt gas. It runs far hotter than the intake.',liftE);

const cams=part('cams','Camshafts',[0,14,0],'Egg-shaped lobes push each valve open at the right moment. Driven at half crank speed, each valve opens once per two revolutions.',
  ()=>`Cam at ${fmt((S.phi/2)%360)}°, crank at ${fmt(S.phi%360)}°<small>One cam turn = one full four-stroke cycle</small>`);
function lobe(fn){const s=new T.Shape();for(let i=0;i<=180;i++){const b=i*2*D2R,ph=((2*(i*2+90))%720+720)%720,r=.7+fn(ph),x=Math.cos(b)*r,y=Math.sin(b)*r;i?s.lineTo(x,y):s.moveTo(x,y)}
  return new T.ExtrudeGeometry(s,{depth:1.1,bevelEnabled:false,curveSegments:4}).translate(0,0,-.55)}
cams.sh=[[-1.9,liftI],[1.9,liftE]].map(([x,fn])=>{const g=new T.Group();g.position.set(x,25.6,0);cams.g.add(g);
  mesh(cams,zc(.45,10.5,20).translate(0,0,.5),STEEL,g);mesh(cams,lobe(fn),{color:0xb4bac2,metalness:.9,roughness:.25},g);
  mesh(cams,zc(1.8,.5,30).translate(0,0,5.6),{...DARK,flatShading:true},g);return g});

const spark=part('spark','Spark plug',[0,11,5],'Fires a high-voltage spark across its gap a few degrees before top centre, starting the flame that burns the charge.',
  ()=>{const b=burn(S.phi);if(b>0)return `Charge ${fmt(b*100)}% burnt<small>Fired at 10° before top centre</small>`;const d=((350-S.phi)%720+720)%720;return `Next spark in ${fmt(d)}° of crank<small>Fires once every two revolutions</small>`});
spark.tipMat=null;
{const z=2.6;spark.tip=mesh(spark,new T.CylinderGeometry(.13,.13,.55,12).translate(0,HY-.2,z),{color:0xffffff,emissive:0xffa040,emissiveIntensity:0,metalness:.6,roughness:.3});
 mesh(spark,new T.CylinderGeometry(.5,.5,3.2,20).translate(0,HY+1.6,z),STEEL);
 mesh(spark,new T.CylinderGeometry(.78,.78,.8,6).translate(0,HY+3.6,z),STEEL);
 mesh(spark,new T.CylinderGeometry(.42,.52,2.6,24).translate(0,HY+5.3,z),{color:0xf2efe8,metalness:0,roughness:.3});
 mesh(spark,new T.CylinderGeometry(.2,.2,.7,12).translate(0,HY+6.9,z),STEEL)}

const timing=part('timing','Timing belt',[0,0,9],'Ties the camshafts to the crank. The cam sprockets have twice the teeth, so they turn at exactly half speed.',
  ()=>`Crank ${fmt(S.rpm)} rpm → cams ${fmt(S.rpm/2)} rpm<small>A slipped belt means valves meet piston</small>`);
{const P=[],r1=1.05,r2=1.95,cy=25.6;for(let a=180;a<=360;a+=20)P.push([Math.cos(a*D2R)*r1,Math.sin(a*D2R)*r1]);
 P.push([2,8.5],[3,17]);for(let a=0;a<=90;a+=15)P.push([1.9+Math.cos(a*D2R)*r2,cy+Math.sin(a*D2R)*r2]);P.push([0,cy+r2]);
 for(let a=90;a<=180;a+=15)P.push([-1.9+Math.cos(a*D2R)*r2,cy+Math.sin(a*D2R)*r2]);P.push([-3,17],[-2,8.5]);
 mesh(timing,new T.TubeGeometry(new T.CatmullRomCurve3(P.map(([x,y])=>new T.Vector3(x,y,5.6)),true),260,.14,6,true),{color:0x2b2e33,metalness:.1,roughness:.8})}

/* gas + flame light */
const gasM=new T.MeshBasicMaterial({color:0x4fa3ff,transparent:true,opacity:.35,depthWrite:false});
const gas=new T.Mesh(new T.CylinderGeometry(3.86,3.86,1,48).translate(0,.5,0),gasM);sc.add(gas);
const flame=new T.PointLight(0xff8a3a,0,40,2);flame.position.set(0,HY-1,0);sc.add(flame);
const cB=new T.Color(0x4fa3ff),cA=new T.Color(0xf2b134),cF=new T.Color(0xffe1a8),cR=new T.Color(0xff4a1a),cG=new T.Color(0x8a8f96);

/* camera orbit */
const cur={az:.75,el:.24,d:70,t:new T.Vector3(0,11.5,0)},goal={az:.75,el:.24,d:70,t:new T.Vector3(0,11.5,0)};
let last=performance.now(),lastIn=performance.now(),touring=false,tStep=0,tAt=0;
const ptr=new Map();let down=null,pinch=0;
function input(){lastIn=performance.now();if(touring)stopTour()}
stage.addEventListener('pointerdown',e=>{input();stage.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);down={x:e.clientX,y:e.clientY,m:0}});
stage.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const [px,py]=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)goal.d=cur.d=Math.min(140,Math.max(16,cur.d*pinch/d));pinch=d;return}
  const dx=e.clientX-px,dy=e.clientY-py;if(down)down.m+=Math.abs(dx)+Math.abs(dy);
  goal.az=cur.az-=dx*.008;goal.el=cur.el=Math.min(1.45,Math.max(-.25,cur.el+dy*.006))});
function up(e){ptr.delete(e.pointerId);pinch=0;if(down&&down.m<6&&e.type==='pointerup')clickPick(e);down=null}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
stage.addEventListener('wheel',e=>{e.preventDefault();input();goal.d=Math.min(140,Math.max(16,goal.d*Math.exp(e.deltaY*.001)))},{passive:false});
const rc=new T.Raycaster(),mv=new T.Vector2();
function clickPick(e){const r=stage.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);rc.setFromCamera(mv,cam);
  const h=rc.intersectObjects(pick.filter(m=>parts[m.userData.part].fade>.5),false)[0];setFocus(h?(S.focus===h.object.userData.part?null:h.object.userData.part):null)}

/* focus + UI */
const ids=['crank','rod','piston','cylinder','head','intake','exhaust','cams','spark','timing','flywheel'];
$('#plist').innerHTML=ids.map(i=>`<button class="b" data-p="${i}">${parts[i].name}</button>`).join('')+'<button class="b" data-p="">Show all</button>';
$('#plist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();setFocus(b.dataset.p||null)});
const labels={};for(const i of ids){const d=document.createElement('div');d.className='lbl';d.textContent=parts[i].name;$('#labels').append(d);labels[i]=d}
const box=new T.Box3(),vc=new T.Vector3();
function partCenter(id){box.setFromObject(parts[id].g);return box.getCenter(new T.Vector3())}
function setFocus(id){S.focus=id;for(const b of document.querySelectorAll('#plist .b'))b.classList.toggle('on',(b.dataset.p||null)===id);
  const pd=$('#pd');if(!id){pd.innerHTML='<h3>Pick a part</h3><p>Click any part in the engine or in this list to isolate it. Everything else turns to glass so you can watch that one piece work.</p>';goal.d=70+S.eGoal*30;goal.t.set(0,11.5+S.eGoal*9,0);return}
  const p=parts[id];pd.innerHTML=`<h3></h3><p></p><div id="pnow"></div>`;pd.querySelector('h3').textContent=p.name;pd.querySelector('p').textContent=p.info;
  goal.t.copy(partCenter(id));goal.d=Math.max(26,34+S.eGoal*10)}
function setExplode(v){S.eGoal=v;$('#ex').value=Math.round(v*100);$('#exo').textContent=Math.round(v*100)+'%';$('#exp').textContent=v>.5?'Put back':'Take apart';
  if(!S.focus){goal.d=70+v*30;goal.t.set(0,11.5+v*9,0)}}
$('#ex').addEventListener('input',e=>{input();setExplode(e.target.value/100)});
$('#exp').addEventListener('click',()=>{input();setExplode(S.eGoal>.5?0:1)});
$('#rpm').addEventListener('input',e=>{input();S.rpm=+e.target.value;$('#rpmo').textContent=fmt(S.rpm)+' rpm'});
$('#spd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();S.spd=+b.dataset.s;for(const x of $('#spd').children)x.classList.toggle('on',x===b)});
const setPlay=v=>{S.play=v;$('#play').textContent=v?'Pause':'Play'};
$('#play').addEventListener('click',()=>{input();setPlay(!S.play)});
const step=d=>{input();setPlay(false);S.phi=((S.phi+d)%720+720)%720};
$('#bk').addEventListener('click',()=>step(-5));$('#fw').addEventListener('click',()=>step(5));
$('#work').addEventListener('click',()=>{input();const w=workPart();setFocus(w)});
function workPart(){const p=S.phi;if(p>=330&&p<400)return 'spark';return phaseOf(p).w}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.key!==' ')return;if(e.key===' '){e.preventDefault();input();setPlay(!S.play)}
  else if(e.key==='e'||e.key==='E'){input();setExplode(S.eGoal>.5?0:1)}else if(e.key==='ArrowLeft')step(-5);else if(e.key==='ArrowRight')step(5);else if(e.key==='Escape'){input();setFocus(null)}});

/* sound */
let ac=null,noise=null,sndOn=false;
$('#snd').addEventListener('click',()=>{input();try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();const n=ac.sampleRate*.2;noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2}
  ac.resume();sndOn=!sndOn;$('#snd').textContent=sndOn?'Sound on':'Sound off';$('#snd').classList.toggle('on',sndOn)}catch(_){$('#snd').textContent='No audio'}});
function pop(){if(!sndOn||!ac)return;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),o=ac.createOscillator(),og=ac.createGain();
  s.buffer=noise;f.type='bandpass';f.frequency.value=220;f.Q.value=.7;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.9,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
  o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(40,t+.15);og.gain.setValueAtTime(.6,t);og.gain.exponentialRampToValueAtTime(.0001,t+.18);
  s.connect(f).connect(g).connect(ac.destination);o.connect(og).connect(ac.destination);s.start(t);o.start(t);o.stop(t+.2)}

/* tour */
const kN=fmt(PMAX*A*1e-2);
const TOUR=[
 {az:.75,el:.24,d:70,e:0,f:null,c:'A 298 cc single: one piston, four strokes, and one firing every two turns of the crank.'},
 {az:.25,el:.18,d:30,e:0,f:'intake',c:'Its cam lobe pushes the intake valve open while the falling piston draws the charge in.'},
 {az:-.6,el:.2,d:30,e:0,f:'spark',c:'Just before top centre the plug fires; the charge burns in about 50° of crank rotation.'},
 {az:1.25,el:.08,d:32,e:0,f:'piston',c:`Pressure peaks near ${fmt(PMAX)} bar, about ${kN} kN shoving on the piston crown.`},
 {az:.9,el:.1,d:34,e:0,f:'crank',c:'Rod and crank turn that shove into rotation; counterweights balance the swinging pin.'},
 {az:.6,el:.28,d:100,e:1,f:null,c:'Taken apart, every part keeps moving, so you can watch each one do its job.'},
 {az:-.9,el:.22,d:52,e:1,f:'cams',c:'The camshafts turn at half crank speed, so each valve opens once every two revolutions.'},
 {az:2.6,el:.22,d:50,e:0,f:'flywheel',c:'The flywheel stores the power stroke’s energy and carries the engine through the other three.'}];
let tourCap='';
function runStep(i){tStep=i%TOUR.length;tAt=performance.now();const s=TOUR[tStep];setExplode(s.e);setFocus(s.f);goal.az=s.az+Math.round((cur.az-s.az)/(2*PI))*2*PI;goal.el=s.el;goal.d=s.d;tourCap=s.c}
function startTour(){touring=true;$('#tourtag').style.display='block';$('#tour').classList.add('on');S.spd=.025;for(const x of $('#spd').children)x.classList.toggle('on',x.dataset.s==='0.025');setPlay(true);runStep(0)}
function stopTour(){touring=false;$('#tourtag').style.display='none';$('#tour').classList.remove('on')}
$('#tour').addEventListener('click',e=>{e.stopPropagation();if(touring){stopTour();lastIn=performance.now()}else startTour()});

/* readouts */
const DL=[['θ','Crank angle'],['φ','Cycle angle'],['h','Piston above bottom'],['v','Piston speed'],['V','Cylinder volume'],['P','Pressure'],['li','Intake lift'],['le','Exhaust lift'],['W','Indicated power'],['f','Firings per minute']];
$('#dl').innerHTML=DL.map(([k,t])=>`<dt>${t}</dt><dd id="r${k}"></dd>`).join('');
const RD={};for(const [k] of DL)RD[k]=document.getElementById('r'+k);
const pv=$('#pv'),px=pv.getContext('2d');
function drawPV(){const w=pv.clientWidth,h=pv.clientHeight,dp=devicePixelRatio||1;if(pv.width!==w*dp){pv.width=w*dp;pv.height=h*dp}
  px.setTransform(dp,0,0,dp,0,0);px.clearRect(0,0,w,h);const l=34,b=22,pw=w-l-8,ph=h-b-8,pmax=Math.ceil(PMAX/10)*10;
  const X=v=>l+v/(VB*1.04)*pw,Y=p=>8+ph-p/pmax*ph;
  px.strokeStyle='#2a2f37';px.fillStyle='#9aa1a9';px.font='12px Barlow,sans-serif';px.lineWidth=1;
  for(let p=0;p<=pmax;p+=pmax/4){px.beginPath();px.moveTo(l,Y(p));px.lineTo(w-8,Y(p));px.stroke();px.fillText(p,4,Y(p)+4)}
  px.fillText('volume →',w-62,h-6);px.fillText('bar',4,h-6);
  for(let q=0;q<4;q++){px.beginPath();px.strokeStyle=PH[q].c;px.lineWidth=2;for(let p=q*180;p<=q*180+180;p+=2){const x=X(vol(p)),y=Y(pres(p));p===q*180?px.moveTo(x,y):px.lineTo(x,y)}px.stroke()}
  px.beginPath();px.fillStyle='#fff';px.arc(X(vol(S.phi)),Y(pres(S.phi)),5,0,7);px.fill();px.lineWidth=2;px.strokeStyle='#111';px.stroke()}
let lastUI=0,lastPhase=null,firstFrame=true;
function ui(now){if(now-lastUI<70)return;lastUI=now;const p=S.phi,ph=phaseOf(p);
  $('#cur').style.left=`calc(${p/720*100}% - 1px)`;
  if(ph!==lastPhase){lastPhase=ph;$('#ph').textContent=ph.n;$('#ph').style.color=ph.c;$('#pt').textContent=ph.t}
  const v=pspeed(p);
  RD['θ'].textContent=fmt(p%360)+'°';RD['φ'].textContent=fmt(p)+'° / 720';RD.h.textContent=fmt((pist(p*D2R)-(L-R))*10,1)+' mm';
  RD.v.textContent=(v>0?'↑ ':'↓ ')+fmt(Math.abs(v),1)+' m/s';RD.V.textContent=fmt(vol(p))+' cc';RD.P.textContent=fmt(pres(p),1)+' bar';
  RD.li.textContent=fmt(liftI(p)*10,1)+' mm';RD.le.textContent=fmt(liftE(p)*10,1)+' mm';RD.W.textContent=fmt(WORK*S.rpm/120/1000,1)+' kW';RD.f.textContent=fmt(S.rpm/2);
  $('#capb').textContent=touring?'Tour':ph.n;$('#capb').style.color=touring?'#ff6a1a':ph.c;$('#caps').textContent=touring?tourCap:ph.t;
  const pn=document.getElementById('pnow');if(pn&&S.focus)pn.innerHTML=parts[S.focus].now();drawPV()}

/* frame */
const ro=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;rn.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();lastUI=0});ro.observe(stage);
let unwrapped=0;
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;
  if(S.play){const d=S.rpm/60*360*dt*S.spd,before=Math.floor((unwrapped-352)/720);unwrapped+=d;if(Math.floor((unwrapped-352)/720)>before)pop();S.phi=((S.phi+d)%720+720)%720}
  if(!touring&&now-lastIn>15000)startTour();
  if(touring&&now-tAt>7000)runStep(tStep+1);
  S.e+=(S.eGoal-S.e)*(1-Math.exp(-dt*3.2));const e=S.e;
  const p=S.phi,th=p*D2R,py=pist(th),cx=R*Math.sin(th),cy=R*Math.cos(th);
  for(const id of ids){const q=parts[id];q.g.position.copy(q.off).multiplyScalar(e);
    q.want=!S.focus||S.focus===id?1:.08;const nf=q.fade+(q.want-q.fade)*(1-Math.exp(-dt*6));
    if(Math.abs(nf-q.fade)>.0005||firstFrame){q.fade=nf;for(const m of q.mats){m.opacity=m.userData.op*nf;const tr=m.userData.tr||nf<.99;if(tr!==m.transparent){m.transparent=tr;m.needsUpdate=true}m.depthWrite=!tr}}}
  crank.spin.rotation.z=-th;fly.spin.rotation.z=-th;
  rod.arm.position.set(cx,cy,0);rod.arm.rotation.z=Math.atan2(-(0-cx),py-cy);
  piston.slide.position.y=py;
  for(const v of [intake,exhaust]){const l=v.lf(p);v.v.position.y=HY-l;v.spr.scale.y=(3-l)/3}
  for(const g of cams.sh)g.rotation.z=-(p/2)*D2R;
  /* gas */
  const crown=py+3.2,b=burn(p),fl=p>=348&&p<430?Math.exp(-(((p-362)/18)**2)):0;
  gas.position.y=crown;gas.scale.y=Math.max(.05,HY-crown);gas.visible=e<.04;
  let c,o;if(p<180){c=cB;o=.3}else if(p<350){c=cB.clone().lerp(cA,(p-180)/170);o=.3+.15*(p-180)/170}
  else if(p<540){c=cF.clone().lerp(cR,Math.min(1,(p-370)/120));o=.65-.35*Math.max(0,(p-380)/160)}else{c=cG;o=.3-.15*(p-540)/180}
  gasM.color.copy(c);gasM.opacity=o*Math.min(parts.piston.fade,parts.cylinder.fade>.5?1:parts.piston.fade);
  flame.intensity=fl*900*(e<.3?1:0);spark.tip.material.emissiveIntensity=p>=347&&p<358?8:fl*2;
  /* camera */
  if(S.focus&&!touring)goal.t.lerp(partCenter(S.focus),.08);else if(S.focus)goal.t.copy(partCenter(S.focus));
  const k=1-Math.exp(-dt*2.6),asp=cam.aspect<1.1?Math.sqrt(1.1/cam.aspect):1;cur.az+=(goal.az-cur.az)*k;cur.el+=(goal.el-cur.el)*k;cur.d+=(goal.d-cur.d)*k;cur.t.lerp(goal.t,k);
  if(touring)goal.az+=dt*.05;
  const dd=cur.d*asp;cam.position.set(cur.t.x+dd*Math.cos(cur.el)*Math.sin(cur.az),cur.t.y+dd*Math.sin(cur.el),cur.t.z+dd*Math.cos(cur.el)*Math.cos(cur.az));cam.lookAt(cur.t);
  rn.render(sc,cam);
  /* labels */
  const W=stage.clientWidth,H=stage.clientHeight;
  for(const id of ids){const d=labels[id],show=(e>.55&&(!S.focus||S.focus===id))||S.focus===id;d.classList.toggle('on',show);d.classList.toggle('f',S.focus===id);
    if(show){box.setFromObject(parts[id].g);box.getCenter(vc);vc.y=box.max.y+.6;vc.project(cam);d.style.transform=`translate(${(vc.x*.5+.5)*W}px,${(-vc.y*.5+.5)*H}px) translate(-50%,-100%)`}}
  ui(now);
  if(firstFrame){firstFrame=false;$('#load').remove()}
  requestAnimationFrame(frame)}
setFocus(null);requestAnimationFrame(frame);
}
