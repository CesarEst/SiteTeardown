/* Four-stroke teardown: a 298 cc single-cylinder engine. Units: centimetres. */
import {T,$,PI,fmt,fitCanvas,readouts,noiseBuffer,createTeardown} from './core.js';
import {studio} from './studio.js';

/* ---------- engine model ---------- */
const D2R=PI/180;
const R=3.2,L=11,BORE=7.7,HY=17.9,TOPY=R+L;          // crank radius, rod length, bore, head deck, top-centre pin height
const A=PI*(BORE/2)**2,VD=A*2*R,VC=VD/9.5,VB=VC+VD;   // piston area, swept, chamber, total volume (cc)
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
WORK*=.1; // bar·cc → J
const PH=[
 {n:'Intake',c:'#4fa3ff',t:'The piston falls and the open intake valve draws in fresh air and fuel.',w:'intake'},
 {n:'Compression',c:'#f2b134',t:'Both valves are shut. The rising piston squeezes the charge into a tenth of its volume.',w:'piston'},
 {n:'Power',c:'#ff6a1a',t:'The spark lights the charge. Pressure shoves the piston down and the crank turns.',w:'crank'},
 {n:'Exhaust',c:'#a3a8af',t:'The exhaust valve opens and the rising piston pushes the burnt gas out.',w:'exhaust'}];
const phaseOf=p=>PH[Math.floor(p/180)%4];
const M={phi:0,rpm:1200,unwrapped:0};
const pspeed=p=>{const th=p*D2R;return (pist(th+.001)-pist(th-.001))/.002*M.rpm*2*PI/60*.01};

/* ---------- teardown shell ---------- */
const order=['crank','rod','piston','cylinder','head','intake','exhaust','cams','spark','timing','flywheel'];
const td=createTeardown({
  order,speed:.025,exposure:1.05,fov:35,near:.5,far:500,
  envPanels:[[0,45,0,70,0xffffff,2.6],[45,12,22,26,0xffe2c4,2],[-45,8,-12,30,0x9cc4ff,1.4]],
  key:{intensity:2.2,pos:[25,48,30],shadow:{left:-34,right:34,top:44,bottom:-24,near:1,far:140}},
  rim:{color:0x88aaff,intensity:1.1,pos:[-30,20,-30]},
  view:{az:.75,el:.24,d:70,t:[0,11.5,0]},limits:{dMin:16,dMax:140,elMin:-.25,elMax:1.45},
  homeT:e=>new T.Vector3(0,11.5+e*9,0),homeD:e=>70+e*30,focusD:(id,e)=>Math.max(26,34+e*10),
  labels:'float',labelLift:.6,
  work:()=>{const p=M.phi;td.setFocus(p>=330&&p<400?'spark':phaseOf(p).w)},
  keys:(e,k)=>{if(e.key==='ArrowLeft')stepBy(-5);else if(e.key==='ArrowRight')stepBy(5)},
  onAudio:ac=>{snd.noise=noiseBuffer(ac,.2,2)},
  tour:[
   {az:.75,el:.24,d:70,e:0,f:null,c:'A 298 cc single: one piston, four strokes, and one firing every two turns of the crank.'},
   {az:.25,el:.18,d:30,e:0,f:'intake',c:'Its cam lobe pushes the intake valve open while the falling piston draws the charge in.'},
   {az:-.6,el:.2,d:30,e:0,f:'spark',c:'Just before top centre the plug fires; the charge burns in about 50° of crank rotation.'},
   {az:1.25,el:.08,d:32,e:0,f:'piston',c:`Pressure peaks near ${fmt(PMAX)} bar, about ${fmt(PMAX*A*1e-2)} kN shoving on the piston crown.`},
   {az:.9,el:.1,d:34,e:0,f:'crank',c:'Rod and crank turn that shove into rotation; counterweights balance the swinging pin.'},
   {az:.6,el:.28,d:100,e:1,f:null,c:'Taken apart, every part keeps moving, so you can watch each one do its job.'},
   {az:-.9,el:.22,d:52,e:1,f:'cams',c:'The camshafts turn at half crank speed, so each valve opens once every two revolutions.'},
   {az:2.6,el:.22,d:50,e:0,f:'flywheel',c:'The flywheel stores the power stroke’s energy and carries the engine through the other three.'}],
  onTourStart:()=>td.setSpeed(.025),
  step:simStep,pose,ui
});
const {part,mesh,grp,sc,S}=td;
const snd={noise:null};

/* ---------- workshop floor ---------- */
const floor=new T.Mesh(new T.PlaneGeometry(240,240),new T.ShadowMaterial({opacity:.38}));floor.rotation.x=-PI/2;floor.position.y=-10.5;floor.receiveShadow=true;sc.add(floor);
const grid=new T.GridHelper(120,40,0x3a4049,0x262a31);grid.position.y=-10.49;grid.material.transparent=true;grid.material.opacity=.45;sc.add(grid);

/* ---------- parts ---------- */
const zc=(r,h,s=32)=>new T.CylinderGeometry(r,r,h,s).rotateX(PI/2);
const STEEL={color:0xc3c8cf,metalness:.9,roughness:.28},DARK={color:0x5f656d,metalness:.8,roughness:.45},
      ALU={color:0xd9dcdf,metalness:.55,roughness:.38},ROD={color:0x9aa1a9,metalness:.85,roughness:.35};

const crank=part('crank','Crankshaft',[0,-3,0],'Turns the piston’s straight-line push into rotation. The offset pin swings a 64 mm circle; that diameter is the stroke.',
  ()=>`Crank at ${fmt(M.phi%360)}°<small>Counterweights opposite the pin balance the swinging rod</small>`);
crank.spin=grp(crank.g);
mesh(crank,zc(1.1,4.2).translate(0,0,4.2),STEEL,crank.spin);
mesh(crank,zc(1.1,3.2).translate(0,0,-3.6),STEEL,crank.spin);
for(const z of [-1.6,1.6]){mesh(crank,new T.BoxGeometry(2.6,R+1.2,.8).translate(0,R/2,z),STEEL,crank.spin);
  mesh(crank,new T.CylinderGeometry(3.2,3.2,.8,40,1,false,-PI/2,PI).rotateX(PI/2).translate(0,0,z),DARK,crank.spin)}
mesh(crank,zc(1,2.4).translate(0,R,0),STEEL,crank.spin);
mesh(crank,zc(.9,.5,18).translate(0,0,5.6),{...DARK,flatShading:true},crank.spin);

const fly=part('flywheel','Flywheel',[0,-3,-7],'A heavy disc that stores energy from each power stroke and spends it carrying the engine through the other three.',
  ()=>`Spinning at ${fmt(M.rpm)} rpm<small>Only one stroke in four pushes; the flywheel smooths the gaps</small>`);
fly.spin=grp(fly.g);
mesh(fly,zc(6,1,72).translate(0,0,-5.8),DARK,fly.spin);
mesh(fly,zc(1.6,1.8).translate(0,0,-5.8),STEEL,fly.spin);
for(let i=0;i<4;i++){const a=i*PI/2+PI/4;mesh(fly,zc(1.1,1.04,28).translate(Math.cos(a)*3.4,Math.sin(a)*3.4,-5.8),{color:0x24272c,metalness:.3,roughness:.8},fly.spin)}
mesh(fly,new T.BoxGeometry(.7,1.2,1.06).translate(0,5.3,-5.8),{color:0xff6a1a,metalness:.2,roughness:.5},fly.spin);

const rod=part('rod','Connecting rod',[0,0,6],'Links the piston to the crank pin. It swings side to side as the crank turns, which is why piston motion is not a pure sine wave.',
  ()=>{const a=Math.asin(R*Math.sin(M.phi*D2R)/L)/D2R;return `Leaning ${fmt(Math.abs(a),1)}° off vertical<small>Peak lean is ${fmt(Math.asin(R/L)/D2R,1)}° at mid-stroke</small>`});
rod.arm=grp(rod.g);
mesh(rod,new T.BoxGeometry(1,L-2.2,.9).translate(0,L/2,0),ROD,rod.arm);
mesh(rod,zc(1.55,1.1,36),ROD,rod.arm);mesh(rod,zc(1,1,28).translate(0,L,0),ROD,rod.arm);

const piston=part('piston','Piston',[0,4,10],'An aluminium plug sealed by three rings. Gas pressure on its crown is the force that runs the whole engine.',
  ()=>{const v=pspeed(M.phi),h=(pist(M.phi*D2R)-(L-R))*10;return `${fmt(h,1)} mm above bottom, ${v>0?'rising':'falling'} at ${fmt(Math.abs(v),1)} m/s<small>Load on the crown now: ${fmt(pres(M.phi)*A*1e-2,1)} kN</small>`});
piston.slide=grp(piston.g);
mesh(piston,new T.CylinderGeometry(3.82,3.82,5.4,56).translate(0,.5,0),ALU,piston.slide);
for(const y of [2.7,2.2,1.7])mesh(piston,new T.TorusGeometry(3.83,.07,8,72).rotateX(PI/2).translate(0,y,0),DARK,piston.slide);
mesh(piston,zc(.85,7.3),STEEL,piston.slide);

const cyl=part('cylinder','Cylinder',[0,3,-13],'The bore the piston slides in. Fins shed heat to the air; here the wall is glass so you can see inside.',
  ()=>`Volume above the piston: ${fmt(vol(M.phi))} cc<small>Swept ${fmt(VD)} cc + chamber ${fmt(VC,1)} cc</small>`);
mesh(cyl,new T.CylinderGeometry(3.95,3.95,HY-5,56,1,true).translate(0,(HY+5)/2,0),{color:0xa9c4dd,metalness:.1,roughness:.1,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false});
for(let y=6.2;y<17;y+=1.8)mesh(cyl,new T.RingGeometry(4,5.8,56).rotateX(-PI/2).translate(0,y,0),{color:0x8a9099,metalness:.4,roughness:.6,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false});

const head=part('head','Cylinder head',[0,6,0],'Caps the cylinder and forms the combustion chamber. It holds the valves, the spark plug and the camshafts.',
  ()=>`Chamber pressure ${fmt(pres(M.phi),1)} bar<small>Peak in this model: ${fmt(PMAX)} bar at ${fmt(PMAXA-360)}° after top centre</small>`);
const hg=new T.BoxGeometry(10.5,3.2,9).translate(0,HY+1.6,0);
mesh(head,hg,{color:0x8d939b,metalness:.5,roughness:.5,transparent:true,opacity:.26,depthWrite:false});
head.g.add(new T.LineSegments(new T.EdgesGeometry(hg),td.track(head,new T.LineBasicMaterial({color:0xcfd5dc,transparent:true,opacity:.5}))));

class Helix extends T.Curve{getPoint(t,o=new T.Vector3()){const a=t*PI*2*6;return o.set(Math.cos(a)*.62,t*3,Math.sin(a)*.62)}}
function valve(id,name,x,col,off,info,lf){
  const p=part(id,name,off,info,()=>{const l=lf(M.phi)*10;return `Lift ${fmt(l,1)} mm, ${l>.2?'open':'closed'}<small>Open for 230° of crank, pushed by its cam</small>`});
  p.lf=lf;p.v=grp(p.g,x,HY,0);
  mesh(p,new T.CylinderGeometry(1.1,1.45,.3,40).translate(0,-.15,0),{color:0xc9bfa9,metalness:.85,roughness:.3},p.v);
  mesh(p,new T.CylinderGeometry(.2,.2,7,12).translate(0,3.5,0),STEEL,p.v);
  mesh(p,new T.CylinderGeometry(.75,.75,.25,24).translate(0,6.2,0),STEEL,p.v);
  p.spr=mesh(p,new T.TubeGeometry(new Helix(),220,.09,6),{color:col,metalness:.5,roughness:.4});p.spr.position.set(x,HY+3.2,0);
  return p}
const intake=valve('intake','Intake valve',-1.9,0x4fa3ff,[-3,10,2],'Opens to let the air-fuel charge in, then snaps shut on its spring so the charge can be compressed.',liftI);
const exhaust=valve('exhaust','Exhaust valve',1.9,0xff5a3c,[3,10,2],'Opens near the end of the power stroke to release the burnt gas. It runs far hotter than the intake.',liftE);

const cams=part('cams','Camshafts',[0,14,0],'Egg-shaped lobes push each valve open at the right moment. Driven at half crank speed, each valve opens once per two revolutions.',
  ()=>`Cam at ${fmt((M.phi/2)%360)}°, crank at ${fmt(M.phi%360)}°<small>One cam turn = one full four-stroke cycle</small>`);
function lobe(fn){const s=new T.Shape();for(let i=0;i<=180;i++){const b=i*2*D2R,ph=((2*(i*2+90))%720+720)%720,r=.7+fn(ph),x=Math.cos(b)*r,y=Math.sin(b)*r;i?s.lineTo(x,y):s.moveTo(x,y)}
  return new T.ExtrudeGeometry(s,{depth:1.1,bevelEnabled:false,curveSegments:4}).translate(0,0,-.55)}
cams.sh=[[-1.9,liftI],[1.9,liftE]].map(([x,fn])=>{const g=grp(cams.g,x,25.6,0);
  mesh(cams,zc(.45,10.5,20).translate(0,0,.5),STEEL,g);mesh(cams,lobe(fn),{color:0xb4bac2,metalness:.9,roughness:.25},g);
  mesh(cams,zc(1.8,.5,30).translate(0,0,5.6),{...DARK,flatShading:true},g);return g});

const spark=part('spark','Spark plug',[0,11,5],'Fires a high-voltage spark across its gap a few degrees before top centre, starting the flame that burns the charge.',
  ()=>{const b=burn(M.phi);if(b>0)return `Charge ${fmt(b*100)}% burnt<small>Fired at 10° before top centre</small>`;const d=((350-M.phi)%720+720)%720;return `Next spark in ${fmt(d)}° of crank<small>Fires once every two revolutions</small>`});
{const z=2.6;spark.tip=mesh(spark,new T.CylinderGeometry(.13,.13,.55,12).translate(0,HY-.2,z),{color:0xffffff,emissive:0xffa040,emissiveIntensity:0,metalness:.6,roughness:.3});
 mesh(spark,new T.CylinderGeometry(.5,.5,3.2,20).translate(0,HY+1.6,z),STEEL);
 mesh(spark,new T.CylinderGeometry(.78,.78,.8,6).translate(0,HY+3.6,z),STEEL);
 mesh(spark,new T.CylinderGeometry(.42,.52,2.6,24).translate(0,HY+5.3,z),{color:0xf2efe8,metalness:0,roughness:.3});
 mesh(spark,new T.CylinderGeometry(.2,.2,.7,12).translate(0,HY+6.9,z),STEEL)}

const timing=part('timing','Timing belt',[0,0,9],'Ties the camshafts to the crank. The cam sprockets have twice the teeth, so they turn at exactly half speed.',
  ()=>`Crank ${fmt(M.rpm)} rpm → cams ${fmt(M.rpm/2)} rpm<small>A slipped belt means valves meet piston</small>`);
{const P=[],r1=1.05,r2=1.95,cy=25.6;for(let a=180;a<=360;a+=20)P.push([Math.cos(a*D2R)*r1,Math.sin(a*D2R)*r1]);
 P.push([2,8.5],[3,17]);for(let a=0;a<=90;a+=15)P.push([1.9+Math.cos(a*D2R)*r2,cy+Math.sin(a*D2R)*r2]);P.push([0,cy+r2]);
 for(let a=90;a<=180;a+=15)P.push([-1.9+Math.cos(a*D2R)*r2,cy+Math.sin(a*D2R)*r2]);P.push([-3,17],[-2,8.5]);
 mesh(timing,new T.TubeGeometry(new T.CatmullRomCurve3(P.map(([x,y])=>new T.Vector3(x,y,5.6)),true),260,.14,6,true),{color:0x2b2e33,metalness:.1,roughness:.8})}

/* charge in the cylinder + combustion light */
const gasM=new T.MeshBasicMaterial({color:0x4fa3ff,transparent:true,opacity:.35,depthWrite:false});
const gas=new T.Mesh(new T.CylinderGeometry(3.86,3.86,1,48).translate(0,.5,0),gasM);sc.add(gas);
const flame=new T.PointLight(0xff8a3a,0,40,2);flame.position.set(0,HY-1,0);sc.add(flame);
const cB=new T.Color(0x4fa3ff),cA=new T.Color(0xf2b134),cF=new T.Color(0xffe1a8),cR=new T.Color(0xff4a1a),cG=new T.Color(0x8a8f96),cTmp=new T.Color();

/* ---------- page controls ---------- */
$('#rpm').addEventListener('input',e=>{td.input();M.rpm=+e.target.value;$('#rpmo').textContent=fmt(M.rpm)+' rpm'});
function stepBy(d){td.input();td.setPlay(false);M.phi=((M.phi+d)%720+720)%720}
$('#bk').addEventListener('click',()=>stepBy(-5));$('#fw').addEventListener('click',()=>stepBy(5));
function pop(){const ac=S.ac;if(!S.sound||!ac||!snd.noise)return;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),o=ac.createOscillator(),og=ac.createGain();
  s.buffer=snd.noise;f.type='bandpass';f.frequency.value=220;f.Q.value=.7;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.9,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
  o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(40,t+.15);og.gain.setValueAtTime(.6,t);og.gain.exponentialRampToValueAtTime(.0001,t+.18);
  s.connect(f).connect(g).connect(ac.destination);o.connect(og).connect(ac.destination);s.start(t);o.start(t);o.stop(t+.2)}

/* ---------- simulation + pose ---------- */
function simStep(rdt){if(!S.play)return;const d=M.rpm/60*360*rdt*S.spd,before=Math.floor((M.unwrapped-352)/720);M.unwrapped+=d;if(Math.floor((M.unwrapped-352)/720)>before)pop();M.phi=((M.phi+d)%720+720)%720}
function pose(){const p=M.phi,th=p*D2R,py=pist(th),cx=R*Math.sin(th),cy=R*Math.cos(th),e=S.e;
  crank.spin.rotation.z=-th;fly.spin.rotation.z=-th;
  rod.arm.position.set(cx,cy,0);rod.arm.rotation.z=Math.atan2(cx,py-cy);
  piston.slide.position.y=py;
  for(const v of [intake,exhaust]){const l=v.lf(p);v.v.position.y=HY-l;v.spr.scale.y=(3-l)/3}
  for(const g of cams.sh)g.rotation.z=-(p/2)*D2R;
  const crown=py+3.2,fl=p>=348&&p<430?Math.exp(-(((p-362)/18)**2)):0;
  gas.position.y=crown;gas.scale.y=Math.max(.05,HY-crown);gas.visible=e<.04;
  let o;if(p<180){cTmp.copy(cB);o=.3}else if(p<350){cTmp.copy(cB).lerp(cA,(p-180)/170);o=.3+.15*(p-180)/170}
  else if(p<540){cTmp.copy(cF).lerp(cR,Math.min(1,Math.max(0,(p-370)/120)));o=.65-.35*Math.max(0,(p-380)/160)}else{cTmp.copy(cG);o=.3-.15*(p-540)/180}
  gasM.color.copy(cTmp);gasM.opacity=o*Math.min(td.parts.piston.fade,td.parts.cylinder.fade>.5?1:td.parts.piston.fade);
  flame.intensity=fl*900*(e<.3?1:0);spark.tip.material.emissiveIntensity=p>=347&&p<358?8:fl*2}

/* ---------- readouts ---------- */
const RD=readouts($('#dl'),[['th','Crank angle'],['ph','Cycle angle'],['h','Piston above bottom'],['v','Piston speed'],['V','Cylinder volume'],['P','Pressure'],['li','Intake lift'],['le','Exhaust lift'],['W','Indicated power'],['f','Firings per minute']]);
const pv=$('#pv');let lastPhase=null;
function drawPV(){const {g,w,h}=fitCanvas(pv),l=34,b=22,pw=w-l-8,ph=h-b-8,pmax=Math.ceil(PMAX/10)*10,X=v=>l+v/(VB*1.04)*pw,Y=p=>8+ph-p/pmax*ph;
  g.strokeStyle='#2a2f37';g.fillStyle='#9aa1a9';g.font='12px Barlow,sans-serif';g.lineWidth=1;
  for(let p=0;p<=pmax;p+=pmax/4){g.beginPath();g.moveTo(l,Y(p));g.lineTo(w-8,Y(p));g.stroke();g.fillText(p,4,Y(p)+4)}
  g.fillText('volume →',w-62,h-6);g.fillText('bar',4,h-6);
  for(let q=0;q<4;q++){g.beginPath();g.strokeStyle=PH[q].c;g.lineWidth=2;for(let p=q*180;p<=q*180+180;p+=2){const x=X(vol(p)),y=Y(pres(p));p===q*180?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()}
  g.beginPath();g.fillStyle='#fff';g.arc(X(vol(M.phi)),Y(pres(M.phi)),5,0,7);g.fill();g.lineWidth=2;g.strokeStyle='#111';g.stroke()}
function ui(){const p=M.phi,ph=phaseOf(p);
  $('#cur').style.left=`calc(${p/720*100}% - 1px)`;
  if(ph!==lastPhase){lastPhase=ph;$('#ph').textContent=ph.n;$('#ph').style.color=ph.c;$('#pt').textContent=ph.t}
  const v=pspeed(p);
  RD.th.textContent=fmt(p%360)+'°';RD.ph.textContent=fmt(p)+'° / 720';RD.h.textContent=fmt((pist(p*D2R)-(L-R))*10,1)+' mm';
  RD.v.textContent=(v>0?'↑ ':'↓ ')+fmt(Math.abs(v),1)+' m/s';RD.V.textContent=fmt(vol(p))+' cc';RD.P.textContent=fmt(pres(p),1)+' bar';
  RD.li.textContent=fmt(liftI(p)*10,1)+' mm';RD.le.textContent=fmt(liftE(p)*10,1)+' mm';RD.W.textContent=fmt(WORK*M.rpm/120/1000,1)+' kW';RD.f.textContent=fmt(M.rpm/2);
  $('#capb').textContent=S.touring?'Tour':ph.n;$('#capb').style.color=S.touring?'#ff6a1a':ph.c;$('#caps').textContent=S.touring?S.tourCap:ph.t;
  drawPV()}

studio(td);
td.start();
