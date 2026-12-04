/* Watch teardown: interactive 3D automatic watch. Requires three.js r160 (assets/three.min.js). Units: millimetres. */
{
const T=THREE,$=s=>document.querySelector(s),PI=Math.PI,TAU=2*PI;
const BPS=7,AMP=280*PI/180,RMAX=72;
const fmt=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const pad=n=>String(n).padStart(2,'0');

/* ---------- state ---------- */
const now0=new Date();
const day0=new Date(now0.getFullYear(),now0.getMonth(),now0.getDate());
const S={t:0,spd:1,play:true,e:0,eGoal:0,focus:null,crown:0,
  clock:now0.getHours()*3600+now0.getMinutes()*60+now0.getSeconds()+now0.getMilliseconds()/1000,
  dayOff:0,R:58,rotV:0,rotA:0,rotIdle:0,windA:0,beats:0,rpm:0};
const PH=[
 {n:'Free swing',c:'#6b93ff',w:'balance',t:'The balance swings freely on its hairspring. The escape wheel is locked and the whole gear train waits.'},
 {n:'Unlocking',c:'#f2b134',w:'escapement',t:'The roller pin on the balance flicks the pallet fork, sliding a ruby pallet off the escape wheel tooth.'},
 {n:'Impulse',c:'#ff6a1a',w:'escapement',t:'The freed escape wheel tooth pushes the pallet, and the fork gives the balance a small kick to keep it swinging.'},
 {n:'Lock',c:'#a3a8af',w:'train',t:'The other pallet catches the next tooth. The gear train has moved one step, and the seconds hand 1/7 of a second.'}];
function phaseOf(u){return u>=.44&&u<.48?PH[1]:u>=.48&&u<.56?PH[2]:u>=.56&&u<.6?PH[3]:PH[0]}
const watchSec=()=>S.clock+S.t;               // seconds since local midnight of day0
const tau=()=>watchSec()*BPS;                  // beats
function stepPos(){const x=tau()-.48,m=Math.floor(x);return m+sm((x-m)/.08)} // escapement steps, smooth during impulse
function dateNow(){const d=new Date(day0);d.setDate(d.getDate()+Math.floor(watchSec()/86400)+S.dayOff);return d}

/* ---------- renderer & scene ---------- */
const cv=$('#cv'),stage=$('#stage');
const rn=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
rn.setPixelRatio(Math.min(devicePixelRatio,2));rn.shadowMap.enabled=true;rn.shadowMap.type=T.PCFSoftShadowMap;
rn.toneMapping=T.ACESFilmicToneMapping;rn.toneMappingExposure=1.08;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(32,1,1,2000);
{const pm=new T.PMREMGenerator(rn),es=new T.Scene();
 es.add(new T.Mesh(new T.SphereGeometry(80,32,16),new T.MeshBasicMaterial({side:T.BackSide,color:0x23272e})));
 [[0,60,0,90,0xffffff,2.8],[60,15,30,34,0xffe7cc,2.2],[-60,10,-20,40,0xa8c8ff,1.6],[0,-50,40,50,0x8a94a3,.9]].forEach(([x,y,z,s,c,k])=>{const m=new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)});
 sc.environment=pm.fromScene(es,.03).texture}
sc.add(new T.HemisphereLight(0xe4ebff,0x1d2026,.55));
const key=new T.DirectionalLight(0xffffff,2.1);key.position.set(40,90,60);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:10,far:260});key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0003;sc.add(key);
const rim=new T.DirectionalLight(0x9ab8ff,1.2);rim.position.set(-50,-30,-50);sc.add(rim);

/* ---------- textures ---------- */
function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const dialTex=canvasTex(2048,2048,(g,W)=>{const s=W/34,c=W/2;g.translate(c,c);
  g.save();g.beginPath();g.arc(0,0,17*s,0,TAU);g.clip();
  const gr=g.createRadialGradient(-4*s,-5*s,1,0,0,17*s);gr.addColorStop(0,'#f4f5f6');gr.addColorStop(1,'#d3d6da');g.fillStyle=gr;g.fillRect(-c,-c,W,W);
  g.lineWidth=2.2;for(const a of [PI/3,-PI/3]){g.save();g.rotate(a);for(let x=-c*1.5;x<c*1.5;x+=11){g.strokeStyle=(Math.round(x/11)%2)?'rgba(255,255,255,.55)':'rgba(70,74,80,.09)';g.beginPath();g.moveTo(x,-c*1.5);g.lineTo(x,c*1.5);g.stroke()}g.restore()}
  g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.arc(0,0,14.6*s,0,TAU);g.fill();
  g.restore();
  g.strokeStyle='#2a2c30';for(let i=0;i<60;i++){const a=i*TAU/60,r1=15.1*s,r2=(i%5?15.6:15.9)*s;g.lineWidth=i%5?3:6;g.beginPath();g.moveTo(Math.sin(a)*r1,-Math.cos(a)*r1);g.lineTo(Math.sin(a)*r2,-Math.cos(a)*r2);g.stroke()}
  g.beginPath();g.lineWidth=2.5;g.arc(0,0,15.1*s,0,TAU);g.stroke();
  g.fillStyle='#2a2c30';g.textAlign='center';g.textBaseline='middle';g.font=`600 ${.95*s}px Barlow,Arial,sans-serif`;
  for(let i=5;i<=60;i+=5){const a=i*TAU/60;g.save();g.translate(Math.sin(a)*16.45*s,-Math.cos(a)*16.45*s);g.rotate(a);g.fillText(String(i),0,0);g.restore()}
  g.fillStyle='#16181b';g.font=`700 ${3.7*s}px Georgia,"Times New Roman",serif`;
  for(let n=1;n<=12;n++){const a=n*TAU/12,r=(n===3?12.6:12.0)*s;g.fillText(String(n),Math.sin(a)*r,-Math.cos(a)*r+.15*s)}
  g.font=`500 ${.95*s}px Barlow,Arial,sans-serif`;g.fillStyle='#3a3d42';
  if('letterSpacing' in g)g.letterSpacing=`${.12*s}px`;g.fillText('AUTOMATIC',0,6.3*s);g.font=`500 ${.55*s}px Barlow,Arial,sans-serif`;g.fillText('SWISS MADE',0,14.3*s);
  // date window: frame, then cut out so the date ring shows through
  const wx=8.6*s,ww=3.3*s,wh=2.7*s;g.fillStyle='#8a8e94';g.fillRect(wx-ww/2-.25*s,-wh/2-.25*s,ww+.5*s,wh+.5*s);g.clearRect(wx-ww/2,-wh/2,ww,wh)});
const dateTex=canvasTex(1024,1024,(g,W)=>{const s=W/22.4,c=W/2;g.translate(c,c);
  g.fillStyle='#f6f5f1';g.beginPath();g.arc(0,0,11.2*s,0,TAU);g.arc(0,0,7.0*s,0,TAU,true);g.fill();
  g.fillStyle='#141518';g.textAlign='center';g.textBaseline='middle';g.font=`600 ${2.0*s}px Barlow,Arial,sans-serif`;
  for(let d=1;d<=31;d++){const a=(d-1)*TAU/31;g.save();g.translate(Math.sin(a)*8.6*s,-Math.cos(a)*8.6*s);g.rotate(a-PI/2);g.fillText(String(d),0,.1*s);g.restore()}});
const cdg=canvasTex(512,512,(g,W)=>{for(let x=-W;x<W*2;x+=48){const gr=g.createLinearGradient(x,0,x+48,0);gr.addColorStop(0,'#9ea3a9');gr.addColorStop(.5,'#eef0f2');gr.addColorStop(1,'#9ea3a9');g.fillStyle=gr;g.save();g.translate(W/2,W/2);g.rotate(.35);g.translate(-W/2,-W/2);g.fillRect(x,-W,48,W*3);g.restore()}});
cdg.wrapS=cdg.wrapT=T.RepeatWrapping;cdg.repeat.set(.06,.06);
const perl=canvasTex(512,512,(g,W)=>{g.fillStyle='#b9bdc2';g.fillRect(0,0,W,W);for(let y=0;y<W+40;y+=34)for(let x=(y/34%2)*17;x<W+40;x+=34){const gr=g.createRadialGradient(x-6,y-6,2,x,y,24);gr.addColorStop(0,'#eef0f2');gr.addColorStop(.6,'#b5b9be');gr.addColorStop(1,'rgba(150,155,160,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,24,0,TAU);g.fill()}});
perl.wrapS=perl.wrapT=T.RepeatWrapping;perl.repeat.set(2.4,2.4);
const croc=canvasTex(512,512,(g,W)=>{g.fillStyle='#24140e';g.fillRect(0,0,W,W);for(let y=0;y<W;y+=40)for(let x=(y/40%2)*28;x<W+60;x+=56){const l=Math.random()*10;g.fillStyle=`rgb(${62+l},${38+l*.6},${27+l*.4})`;g.beginPath();g.roundRect(x-24,y+3,50,34,11);g.fill()}});
croc.wrapS=croc.wrapT=T.RepeatWrapping;croc.repeat.set(.09,.03);

/* ---------- materials & geometry helpers ---------- */
const POL={color:0xe4e7ea,metalness:1,roughness:.14},BRU={color:0xc9cdd2,metalness:1,roughness:.36},
  BLUE={color:0x2a55d6,metalness:.85,roughness:.22},BRASS={color:0xdcb867,metalness:1,roughness:.28},
  RHOD={color:0xffffff,metalness:1,roughness:.3,map:cdg},RUBY={color:0xc0142e,metalness:.1,roughness:.12,emissive:0x3a0008},
  GLASS={color:0xe3f0ff,metalness:0,roughness:.03,transparent:true,opacity:.13,depthWrite:false},
  LEATHER={color:0xc9b3a6,map:croc,bumpMap:croc,bumpScale:.05,roughness:.55,metalness:0},STITCH={color:0xeadcc1,roughness:.85,metalness:0};
const ycyl=(r,h,s=48)=>new T.CylinderGeometry(r,r,h,s);
const lathe=(pts,s=96)=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),s);
function flat(shape,h){return new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:10}).rotateX(-PI/2).translate(0,-h/2,0)}
function gear(r,teeth,h,{spokes=0,hub=.7,saw=false}={}){const d=Math.min(.42,r*.11),s=new T.Shape(),p=TAU/teeth;
  for(let i=0;i<teeth;i++){const a=i*p,pt=(rr,aa)=>[Math.cos(aa)*rr,Math.sin(aa)*rr];
    const q=saw?[pt(r-d*1.6,a),pt(r,a+p*.55),pt(r-d*.4,a+p*.62),pt(r-d*1.6,a+p*.7)]:[pt(r-d,a),pt(r-d*.2,a+p*.15),pt(r,a+p*.3),pt(r,a+p*.45),pt(r-d*.2,a+p*.6),pt(r-d,a+p*.75)];
    q.forEach(([x,y],j)=>i||j?s.lineTo(x,y):s.moveTo(x,y))}
  s.closePath();
  if(spokes){const rw=r-d-Math.max(.35,r*.12),gap=Math.min(.35,.9/r);for(let k=0;k<spokes;k++){const a0=k*TAU/spokes+gap,a1=(k+1)*TAU/spokes-gap,ph=new T.Path();
    ph.absarc(0,0,rw,a0,a1,false);ph.lineTo(Math.cos(a1)*hub*1.6,Math.sin(a1)*hub*1.6);ph.absarc(0,0,hub*1.6,a1,a0,true);ph.closePath();s.holes.push(ph)}}
  else{const ph=new T.Path();ph.absarc(0,0,hub*.45,0,TAU,true);s.holes.push(ph)}
  return flat(s,h)}
class Spiral extends T.Curve{constructor(r0,r1,turns){super();Object.assign(this,{r0,r1,turns})}getPoint(t,o=new T.Vector3()){const r=this.r0+(this.r1-this.r0)*t,a=this.turns*TAU*t;return o.set(Math.cos(a)*r,0,Math.sin(a)*r)}}

/* ---------- parts ---------- */
const parts={},pick=[],ids=[];
function part(id,name,off,info,now){const g=new T.Group();sc.add(g);const p={id,name,g,off:new T.Vector3(...off),info,now,mats:[],fade:1};parts[id]=p;ids.push(id);return p}
function mesh(p,geo,o,par,cast=true){const m=new T.MeshStandardMaterial(o);m.userData.op=o.opacity??1;m.userData.tr=!!o.transparent;p.mats.push(m);
  const me=new T.Mesh(geo,m);me.castShadow=cast&&!o.transparent;me.receiveShadow=true;me.userData.part=p.id;pick.push(me);(par||p.g).add(me);return me}
const grp=(par,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);par.add(g);return g};

const W=[]; // wheel positions (x,z) used by bridges and jewels
// crystal
const crystal=part('crystal','Sapphire crystal',[0,40,0],'Scratch-resistant sapphire, very nearly as hard as diamond. It sits in the bezel over the dial and hands.',
  ()=>`Clear view of ${fmtTime(watchSec())}<small>Domed edge, flat top</small>`);
mesh(crystal,ycyl(17.9,1.1,96).translate(0,4.05,0),GLASS);
mesh(crystal,new T.TorusGeometry(17.9,.12,8,96).rotateX(PI/2).translate(0,4.6,0),{color:0xffffff,metalness:0,roughness:.05,transparent:true,opacity:.35,depthWrite:false});
// case
const cs=part('case','Case and crown',[0,0,0],'Polished stainless steel, 40 mm across and 9.35 mm thick. The crown at 3 o’clock winds the movement and sets the date and time.',
  ()=>`Crown in position ${S.crown}: ${['winding','date setting','time setting'][S.crown]}<small>Pull the crown to change position</small>`);
mesh(cs,lathe([[17.9,-3.9],[19.6,-3.9],[20.05,-3.4],[20.05,2.3],[19.5,3.35],[18.5,3.95],[17.95,3.95],[17.95,3.4],[17.9,-3.9]]),{...POL,side:T.DoubleSide});
for(const sx of [-1,1])for(const sz of [-1,1]){const l=mesh(cs,new T.BoxGeometry(2.5,3.4,8.4),POL);l.position.set(sx*11.75,-.5,sz*19.3);l.rotation.x=sz*-.13}
cs.crown=grp(cs.g,20,0,0);
mesh(cs,new T.CylinderGeometry(.55,.55,2.4,16).rotateZ(PI/2).translate(.6,0,0),BRU,cs.crown);
mesh(cs,new T.CylinderGeometry(2.6,2.6,2.5,30).rotateZ(PI/2).translate(2.6,0,0),{...POL,flatShading:true},cs.crown);
mesh(cs,new T.CylinderGeometry(2.1,2.1,.2,30).rotateZ(PI/2).translate(3.9,0,0),BRU,cs.crown);
// hands
const hands=part('hands','Blued hands',[0,29,0],'Blued steel: heated until the surface turns a deep blue, which also helps it resist rust. The seconds hand jumps 7 times a second.',
  ()=>`Showing ${fmtTime(watchSec())}<small>Hour hand: 1 turn in 12 h · minute: 1 turn an hour</small>`);
function hand(len,w,tail){const s=new T.Shape();s.moveTo(0,-tail);s.lineTo(w*.5,-tail*.4);s.lineTo(w*.5,len*.22);s.lineTo(w*.18,len*.86);s.lineTo(0,len);s.lineTo(-w*.18,len*.86);s.lineTo(-w*.5,len*.22);s.lineTo(-w*.5,-tail*.4);s.closePath();
  const c=new T.Path();c.absarc(0,0,.18,0,TAU,true);s.holes.push(c);return flat(s,.14)}
hands.h=grp(hands.g,0,1.5,0);hands.m=grp(hands.g,0,1.8,0);hands.s=grp(hands.g,0,2.1,0);
mesh(hands,hand(9,1.5,1.3),BLUE,hands.h);mesh(hands,ycyl(1.1,.16,32),BLUE,hands.h);
mesh(hands,hand(14.3,1.25,1.5),BLUE,hands.m);mesh(hands,ycyl(.85,.16,32),BLUE,hands.m);
mesh(hands,new T.BoxGeometry(.24,.1,19.6).translate(0,0,-5.6),BLUE,hands.s);mesh(hands,ycyl(.75,.14,28).translate(0,0,3.4),BLUE,hands.s);mesh(hands,ycyl(.5,.22,24),BLUE,hands.s);
mesh(hands,ycyl(.32,1.0,16).translate(0,1.7,0),BRU);
// dial
const dial=part('dial','Barleycorn dial',[0,19,0],'Silver “barleycorn” dial with painted Arabic numerals, a railroad minute track and a date window at 3 o’clock.',
  ()=>`Date window shows ${dateNow().getDate()}<small>The numeral 3 steps aside for the window</small>`);
mesh(dial,new T.CircleGeometry(17.05,128).rotateX(-PI/2).translate(0,1.06,0),{color:0xffffff,map:dialTex,metalness:.35,roughness:.42,alphaTest:.5});
mesh(dial,new T.CylinderGeometry(17.05,17.05,.35,96,1,true).translate(0,.88,0),{color:0xcfd3d7,metalness:.6,roughness:.35});
for(const a of [.6,3.7])mesh(dial,ycyl(.25,1.2,10).translate(Math.cos(a)*13.5,.1,Math.sin(a)*13.5),BRASS);
// date wheel
const dw=part('date','Date wheel',[0,10,0],'A ring printed 1 to 31. Around midnight a finger driven by the hour wheel pushes it forward one day.',
  ()=>{const s=watchSec()%86400,left=86400-((s+86400)%86400);return `Showing ${dateNow().getDate()} · next change in ${Math.floor(left/3600)} h ${pad(Math.floor(left%3600/60))} min<small>Pull the crown once to quick-set the date</small>`});
dw.ring=grp(dw.g,0,.74,0);
mesh(dw,new T.RingGeometry(7.0,11.2,124).rotateX(-PI/2),{color:0xffffff,map:dateTex,metalness:0,roughness:.6,side:T.DoubleSide},dw.ring);
mesh(dw,gear(7.0,62,.12,{hub:6.3}).translate(0,-.08,0),{...BRU,color:0xbfc3c8},dw.ring);
dw.shown=-1;dw.rot=0;
// main plate
const plate=part('plate','Main plate',[0,1,0],'The foundation of the movement. Every wheel pivots between this plate and a bridge, in synthetic ruby jewels that barely wear.',
  ()=>`21 jewels hold the pivots<small>Movement: 25.6 mm across, 3.85 mm thick</small>`);
mesh(plate,ycyl(12.8,.8,96).translate(0,.2,0),{color:0xffffff,map:perl,metalness:1,roughness:.34});
// barrel
const barrel=part('barrel','Mainspring barrel',[0,-12,0],'A coiled mainspring inside a toothed drum. As it unwinds it turns the whole gear train; the rotor winds it back up.',
  ()=>`Mainspring ${fmt(S.R/RMAX*100)}% wound · ${fmt(S.R,1)} h left<small>Fully wound it runs up to 72 hours</small>`);
const BP=[-5.6,-3.6];W.push(BP);
barrel.drum=grp(barrel.g,BP[0],-1.6,BP[1]);
mesh(barrel,gear(5.0,72,.5,{hub:4.2}).translate(0,-.65,0),BRASS,barrel.drum);
mesh(barrel,new T.CylinderGeometry(4.75,4.75,1.6,64,1,true),{...BRASS,side:T.DoubleSide},barrel.drum);
mesh(barrel,ycyl(4.75,.12,64).translate(0,.78,0),BRASS,barrel.drum);
barrel.spring=mesh(barrel,new T.TubeGeometry(new Spiral(.9,4.4,9),500,.07,5),{color:0x8aa0c8,metalness:.9,roughness:.3},barrel.drum);barrel.spring.position.y=-.2;
mesh(barrel,ycyl(.7,1.5,20).translate(0,0,0),BRU,barrel.drum);
barrel.ratchet=grp(barrel.g,BP[0],-3.38,BP[1]);
mesh(barrel,gear(3.2,48,.3,{hub:.8}),BRU,barrel.ratchet);
// gear train
const train=part('train','Gear train',[0,-19,0],'Steps the mainspring’s slow, strong pull up into fast, gentle motion: the centre wheel turns once an hour, the fourth wheel once a minute.',
  ()=>`Fourth wheel ${fmt((watchSec()%60))} s into its minute<small>Centre wheel: 1 turn an hour · drives the minute hand</small>`);
function wheel(p,x,y,z,r,teeth,spokes,mat=BRASS){const g=grp(p.g,x,y,z);const sp=grp(g);mesh(p,gear(r,teeth,.22,{spokes,hub:.55}),mat,sp);
  mesh(p,new T.CylinderGeometry(.6,.6,.5,12).translate(0,-.45,0),BRU,sp);mesh(p,ycyl(.16,3.1,10).translate(0,-1.75-y,0),BRU,sp);W.push([x,z]);return sp}
const CW=wheel(train,0,-.45,0,4.6,80,4),TW=wheel(train,4.9,-1.2,-3.9,3.6,70,4),FW=wheel(train,6.3,-1.75,2.4,3.0,64,4);
// escapement
const esc=part('escapement','Escapement',[0,-26,0],'The escape wheel and pallet fork. They release the gear train one step per beat and give the balance a small push each time.',
  ()=>`${fmt(S.beats)} beats since you arrived<small>Escape wheel: 20 teeth, half a tooth per beat</small>`);
const EP=[4.6,6.0],PP=[2.2,7.4];
const EW=wheel(esc,EP[0],-2.15,EP[1],2.05,20,5,BRU);
EW.children[0].geometry.dispose();EW.children[0].geometry=gear(2.05,20,.2,{spokes:5,hub:.45,saw:true});
const FB=Math.atan2(-(EP[1]-PP[1]),EP[0]-PP[0]);
esc.fork=grp(esc.g,PP[0],-2.15,PP[1]);esc.forkIn=grp(esc.fork);esc.fork.rotation.y=FB;
mesh(esc,new T.BoxGeometry(1.9,.18,.32).translate(.9,0,0),BRU,esc.forkIn);
mesh(esc,new T.BoxGeometry(.3,.18,3.0).translate(1.85,0,0),BRU,esc.forkIn);
esc.pal=[mesh(esc,new T.BoxGeometry(.7,.2,.3).translate(2.25,0,-1.35),RUBY,esc.forkIn),mesh(esc,new T.BoxGeometry(.7,.2,.3).translate(2.25,0,1.35),RUBY,esc.forkIn)];
mesh(esc,new T.BoxGeometry(3.2,.18,.3).translate(-1.6,0,0),BRU,esc.forkIn);
for(const z of [-.32,.32])mesh(esc,new T.BoxGeometry(.6,.18,.14).translate(-3.35,0,z),BRU,esc.forkIn);
mesh(esc,ycyl(.14,2.6,8).translate(0,.95,0),BRU,esc.forkIn);W.push(PP);
// balance
const bal=part('balance','Balance and hairspring',[0,-33,0],'The heartbeat: a wheel on a coiled hairspring swinging back and forth 3.5 times a second. Everything else just counts its swings.',
  ()=>`Swinging ±280° at 3.5 Hz · now ${fmt(balAngle()*180/PI)}°<small>Each half swing is one beat: 7 a second, 25,200 an hour</small>`);
const BL=[-1.6,7.9];W.push(BL);
bal.w=grp(bal.g,BL[0],-1.85,BL[1]);
mesh(bal,lathe([[4.0,-.25],[4.6,-.25],[4.6,.25],[4.0,.25],[4.0,-.25]],80),BRASS,bal.w);
for(let k=0;k<3;k++){const a=k*TAU/3;const s=mesh(bal,new T.BoxGeometry(.45,.2,4.1).translate(0,0,2.05),BRASS,bal.w);s.rotation.y=a}
for(let k=0;k<4;k++){const a=k*TAU/4+.4;mesh(bal,ycyl(.32,.5,10).translate(Math.cos(a)*4.3,0,Math.sin(a)*4.3),{...BRASS,color:0xf0cf86},bal.w)}
mesh(bal,ycyl(.2,2.8,10).translate(0,.05,0),BRU,bal.w);
mesh(bal,ycyl(.9,.18,24).translate(0,-.5,0),BRU,bal.w);mesh(bal,ycyl(.16,.4,8).translate(.75,-.6,0),RUBY,bal.w);
bal.hs=grp(bal.g,BL[0],-2.35,BL[1]);
mesh(bal,new T.TubeGeometry(new Spiral(.55,3.4,12),700,.045,4),{color:0x9db4d8,metalness:.9,roughness:.25},bal.hs);
// bridges
const br=part('bridges','Bridges',[0,-41,0],'Hold the top pivots of the wheels. Shown with a striped finish, ruby jewels and blued screws.',
  ()=>`${W.length} pivots in jewels on this side<small>Remove the bridges and the wheels lift out</small>`);
const BY=-3.0,BH=.6;
const slab=(a,b,w)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);const m=mesh(br,new T.BoxGeometry(L,BH,w),RHOD);m.position.set((a[0]+b[0])/2,BY,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(dz,dx)};
const pad2=(p,r)=>{const m=mesh(br,ycyl(r,BH,40),RHOD);m.position.set(p[0],BY,p[1])};
pad2(BP,5.4);slab(BP,[0,0],3.4);pad2([0,0],2.3);                    // barrel bridge
slab([4.9,-3.9],[6.3,2.4],3.0);slab([6.3,2.4],EP,2.6);pad2([4.9,-3.9],1.8);pad2(EP,1.6);  // train bridge
const cock=BL.map(v=>v*1.55);slab(BL,cock,2.4);pad2(BL,2.3);         // balance cock
slab(PP,[PP[0]*1.4,PP[1]*1.4],1.4);pad2(PP,1.0);                   // pallet bridge
for(const p of W){const j=mesh(br,ycyl(.42,.66,16),RUBY);j.position.set(p[0],BY,p[1])}
for(const p of [[BP[0]-3.6,BP[1]-2.8],[BP[0]+3.2,BP[1]+3.6],[7.6,-1.6],[3.4,8.2],cock,[PP[0]*1.4,PP[1]*1.4]]){const s=mesh(br,ycyl(.5,.7,16),BLUE);s.position.set(p[0],BY-.08,p[1])}
// rotor
const rot=part('rotor','Rotor',[0,-49,0],'A weighted half-disc that spins as your wrist moves and winds the mainspring in either direction.',
  ()=>`${fmt(Math.abs(S.rpm))} rpm ${S.rpm>2?'clockwise':S.rpm<-2?'anticlockwise':'(resting)'}<small>Press “Wind it” to flick your wrist</small>`);
rot.spin=grp(rot.g,0,-3.75,0);
{const s=new T.Shape();s.moveTo(12.4,0);s.absarc(0,0,12.4,0,PI,false);s.lineTo(-2.1,0);s.absarc(0,0,2.1,PI,0,true);s.closePath();
 mesh(rot,flat(s,.45),{...RHOD,map:cdg},rot.spin);
 const r2=new T.Shape();r2.moveTo(12.4,0);r2.absarc(0,0,12.4,0,PI,false);r2.lineTo(-10.6,0);r2.absarc(0,0,10.6,PI,0,true);r2.closePath();
 mesh(rot,flat(r2,.6).translate(0,-.15,0),BRU,rot.spin)}
mesh(rot,ycyl(2.1,.9,40),BRU,rot.spin);mesh(rot,ycyl(1.3,1.0,32),BRASS,rot.spin);
// caseback
const cb=part('caseback','Sapphire caseback',[0,-57,0],'A sapphire window in a steel back, so you can watch the rotor and movement at work.',
  ()=>`Water-resistant to 3 bar with the crown pushed in<small>Opens with a case wrench</small>`);
mesh(cb,lathe([[13.3,-4.75],[19.4,-4.75],[19.85,-4.35],[19.7,-3.9],[13.3,-3.9],[13.3,-4.75]]),POL);
mesh(cb,ycyl(13.4,.3,96).translate(0,-4.45,0),GLASS);
for(let k=0;k<6;k++){const a=k*TAU/6;mesh(cb,new T.BoxGeometry(1.6,.3,.6).translate(0,-4.8,0).rotateY(a).translate(Math.cos(a)*18.2,0,-Math.sin(a)*18.2),BRU)}
// strap
const strap=part('strap','Strap and clasp',[0,-4,0],'Brown alligator leather, 21 mm wide at the lugs, held on by spring bars and closed with a folding clasp.',
  ()=>`21 mm at the lugs, tapering to 18 mm<small>Quick to swap: push the spring bars in</small>`);
strap.sides=[1,-1].map(sz=>{const g=grp(strap.g);const R=17,N=30,ph=2.7,zc=sz*21.6,yc=-.9-R;
  mesh(strap,new T.CylinderGeometry(.45,.45,21.8,12).rotateZ(PI/2).translate(0,-.9,zc),BRU,g);
  for(let i=0;i<N;i++){const a=(i+.5)/N*ph,len=R*ph/N+.16,w=21-3*(i/N),th=3.3-.8*(i/N);
    const y=yc+R*Math.cos(a),z=zc+sz*R*Math.sin(a);const sg=grp(g,0,y,z);sg.rotation.x=sz>0?a:-a;
    mesh(strap,new T.BoxGeometry(w,th,len),LEATHER,sg);
    for(const sx of [-1,1])mesh(strap,new T.BoxGeometry(.24,.1,len*.55),STITCH,sg,false).position.set(sx*(w/2-.9),th/2+.03,0);
    if(sz<0&&i===N-1){const c=mesh(strap,new T.BoxGeometry(18.5,1.4,8),POL,sg);c.position.y=-th/2-.9}}
  return {g,sz}});

/* ---------- camera orbit ---------- */
const cur={az:.55,el:.62,d:105,t:new T.Vector3(0,0,0)},goal={az:.55,el:.62,d:105,t:new T.Vector3(0,0,0)};
let last=performance.now(),lastIn=performance.now(),touring=false,tStep=0,tAt=0;
const ptr=new Map();let down=null,pinch=0;
function input(){lastIn=performance.now();if(touring)stopTour()}
stage.addEventListener('pointerdown',e=>{input();stage.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);down={m:0}});
stage.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const [px,py]=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)goal.d=cur.d=Math.min(240,Math.max(22,cur.d*pinch/d));pinch=d;return}
  const dx=e.clientX-px,dy=e.clientY-py;if(down)down.m+=Math.abs(dx)+Math.abs(dy);
  goal.az=cur.az-=dx*.008;goal.el=cur.el=Math.min(1.5,Math.max(-1.5,cur.el+dy*.006))});
function up(e){ptr.delete(e.pointerId);pinch=0;if(down&&down.m<6&&e.type==='pointerup')clickPick(e);down=null}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
stage.addEventListener('wheel',e=>{e.preventDefault();input();goal.d=Math.min(240,Math.max(22,goal.d*Math.exp(e.deltaY*.001)))},{passive:false});
const rc=new T.Raycaster(),mv=new T.Vector2();
function clickPick(e){const r=stage.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);rc.setFromCamera(mv,cam);
  const h=rc.intersectObjects(pick.filter(m=>parts[m.userData.part].fade>.5),false)[0];setFocus(h?(S.focus===h.object.userData.part?null:h.object.userData.part):null)}

/* ---------- UI ---------- */
const order=['strap','case','crystal','hands','dial','date','plate','barrel','train','escapement','balance','bridges','rotor','caseback'];
$('#plist').innerHTML=order.map(i=>`<button class="b" data-p="${i}">${parts[i].name}</button>`).join('')+'<button class="b" data-p="">Show all</button>';
$('#plist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();setFocus(b.dataset.p||null)});
const labels={};for(const i of order){const d=document.createElement('div');d.className='lbl';d.textContent=parts[i].name;$('#labels').append(d);labels[i]=d}
const box=new T.Box3(),vc=new T.Vector3();
const partCenter=id=>{box.setFromObject(parts[id].g);return box.getCenter(new T.Vector3())};
const homeT=()=>new T.Vector3(0,S.eGoal*-8,0),homeD=()=>105+S.eGoal*112;
function setFocus(id){S.focus=id;for(const b of document.querySelectorAll('#plist .b'))b.classList.toggle('on',(b.dataset.p||null)===id);
  const pd=$('#pd');if(!id){pd.innerHTML='<h3>Pick a part</h3><p>Click any part in the watch or in this list to isolate it. Everything else turns to glass so you can watch that one piece work.</p>';goal.d=homeD();goal.t.copy(homeT());return}
  const p=parts[id];pd.innerHTML='<h3></h3><p></p><div id="pnow"></div>';pd.querySelector('h3').textContent=p.name;pd.querySelector('p').textContent=p.info;
  goal.t.copy(partCenter(id));goal.d=id==='strap'?110:id==='case'||id==='caseback'||id==='crystal'||id==='dial'?75:48}
function setExplode(v){S.eGoal=v;$('#ex').value=Math.round(v*100);$('#exo').textContent=Math.round(v*100)+'%';$('#exp').textContent=v>.5?'Put back':'Take apart';
  if(!S.focus){goal.d=homeD();goal.t.copy(homeT())}}
$('#ex').addEventListener('input',e=>{input();setExplode(e.target.value/100)});
$('#exp').addEventListener('click',()=>{input();setExplode(S.eGoal>.5?0:1)});
function setSpeed(v){S.spd=v;for(const x of $('#spd').children)x.classList.toggle('on',+x.dataset.s===v)}
$('#spd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();setSpeed(+b.dataset.s)});
const setPlay=v=>{S.play=v;$('#play').textContent=v?'Pause':'Play'};
$('#play').addEventListener('click',()=>{input();setPlay(!S.play)});
const CROWN=[['−1 beat','+1 beat','Pushed in: turning the crown winds the mainspring.'],['−1 day','+1 day','Pulled to the first click: turning the crown quick-sets the date.'],['−1 min','+1 min','Pulled to the second click: the seconds stop so you can set the time exactly.']];
function setCrown(c){S.crown=c;$('#bk').textContent=CROWN[c][0];$('#fw').textContent=CROWN[c][1];$('#crown').textContent=c===2?'Push the crown in':'Pull the crown';$('#crown').classList.toggle('on',c>0);crownMsg=performance.now()}
let crownMsg=0;
$('#crown').addEventListener('click',()=>{input();setCrown((S.crown+1)%3)});
function step(d){input();if(S.crown===0){setPlay(false);S.t+=d/BPS}else if(S.crown===1)S.dayOff+=d;else S.t+=d*60}
$('#bk').addEventListener('click',()=>step(-1));$('#fw').addEventListener('click',()=>step(1));
function wind(){S.rotV+=(Math.random()<.5?-1:1)*(10+Math.random()*6)}
$('#wind').addEventListener('click',()=>{input();wind()});
$('#tod').addEventListener('input',e=>{input();const cur=((watchSec()%86400)+86400)%86400,want=+e.target.value*60+(cur%60);S.t+=want-cur});
$('#work').addEventListener('click',()=>{input();const u=tau()-Math.floor(tau());if(S.spd===1)setSpeed(.01);setFocus(phaseOf(u).w)});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.key!==' ')return;const k=e.key.toLowerCase();
  if(k===' '){e.preventDefault();input();setPlay(!S.play)}else if(k==='e'){input();setExplode(S.eGoal>.5?0:1)}else if(k==='c'){input();setCrown((S.crown+1)%3)}
  else if(k==='w'){input();wind()}else if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1);else if(e.key==='Escape'){input();setFocus(null)}});
function fmtTime(s){s=((s%86400)+86400)%86400;const st=Math.floor(s*BPS)/BPS;return `${pad(Math.floor(st/3600))}:${pad(Math.floor(st%3600/60))}:${pad(Math.floor(st%60))}`}

/* ---------- sound ---------- */
let ac=null,noise=null,sndOn=false;
$('#snd').addEventListener('click',()=>{input();try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();const n=Math.floor(ac.sampleRate*.03);noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3}
  ac.resume();sndOn=!sndOn;$('#snd').textContent=sndOn?'Sound on':'Sound off';$('#snd').classList.toggle('on',sndOn)}catch(_){$('#snd').textContent='No audio'}});
let tock=false;
function tick(){if(!sndOn||!ac)return;tock=!tock;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noise;f.type='bandpass';f.frequency.value=tock?3200:4100;f.Q.value=4;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.7,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.03);
  s.connect(f).connect(g).connect(ac.destination);s.start(t)}

/* ---------- tour ---------- */
const TOUR=[
 {az:.55,el:.62,d:105,e:0,f:null,s:1,c:'A 40 mm steel automatic with a 21-jewel movement, set to your local time.'},
 {az:.25,el:1.05,d:60,e:0,f:'hands',s:1,c:'Three blued steel hands. The seconds hand jumps 7 times a second, so it looks like a sweep.'},
 {az:.7,el:.22,d:215,e:1,f:null,s:.1,c:'Taken apart, every layer is still connected in time, slowed down ten times here.'},
 {az:.4,el:-.75,d:52,e:1,f:'balance',s:.01,c:'The balance swings ±280° on its hairspring, 3.5 times a second. Here it’s slowed 100 times.'},
 {az:1.2,el:-.6,d:44,e:1,f:'escapement',s:.01,c:'Each swing, the pallet fork unlocks the escape wheel, which kicks the balance and lets the train move one step.'},
 {az:-.6,el:-.5,d:52,e:1,f:'barrel',s:.1,c:'The mainspring in the barrel stores up to 72 hours of power and unwinds slowly through the gear train.'},
 {az:.9,el:-.7,d:70,e:1,f:'rotor',s:1,act:'wind',c:'Move your wrist and the rotor spins, winding the mainspring in either direction.'},
 {az:.9,el:1.1,d:55,e:0,f:'date',s:1,c:'Around midnight the date wheel clicks forward one of its 31 days.'}];
let tourCap='';
function runStep(i){tStep=i%TOUR.length;tAt=performance.now();const s=TOUR[tStep];setExplode(s.e);setSpeed(s.s);setFocus(s.f);
  goal.az=s.az+Math.round((cur.az-s.az)/TAU)*TAU;goal.el=s.el;goal.d=s.d;tourCap=s.c;if(s.act==='wind')setTimeout(()=>{if(touring)wind()},900)}
function startTour(){touring=true;$('#tourtag').style.display='block';$('#tour').classList.add('on');setPlay(true);if(S.crown)setCrown(0);runStep(0)}
function stopTour(){touring=false;$('#tourtag').style.display='none';$('#tour').classList.remove('on')}
$('#tour').addEventListener('click',e=>{e.stopPropagation();if(touring){stopTour();lastIn=performance.now()}else startTour()});

/* ---------- readouts ---------- */
const DL=[['t','Watch time'],['a','Balance angle'],['b','Beats since you arrived'],['w','Mainspring wound'],['r','Power reserve left'],['o','Rotor'],['c','Crown'],['d','Next date change']];
$('#dl').innerHTML=DL.map(([k,t])=>`<dt>${t}</dt><dd id="r${k}"></dd>`).join('');
const RD={};for(const [k] of DL)RD[k]=document.getElementById('r'+k);
const bc=$('#bal'),bx=bc.getContext('2d');
function balAngle(){return S.R>0?AMP*Math.min(1,S.R/4)*Math.cos(PI*tau()):0}
function drawBal(){const w=bc.clientWidth,h=bc.clientHeight,dp=devicePixelRatio||1;if(bc.width!==Math.round(w*dp)){bc.width=Math.round(w*dp);bc.height=Math.round(h*dp)}
  bx.setTransform(dp,0,0,dp,0,0);bx.clearRect(0,0,w,h);const t1=tau(),span=4,X=b=>(b-(t1-span))/span*(w-12)+4,Y=a=>h/2-a/AMP*(h/2-10);
  bx.fillStyle='rgba(255,106,26,.22)';for(let k=Math.floor(t1-span);k<=t1;k++){const a=X(k+.48),b=X(k+.56);if(b>4)bx.fillRect(Math.max(4,a),0,b-Math.max(4,a),h)}
  bx.strokeStyle='#2a2f37';bx.lineWidth=1;bx.beginPath();bx.moveTo(0,h/2);bx.lineTo(w,h/2);bx.stroke();
  bx.fillStyle='#9aa1a9';bx.font='12px Barlow,sans-serif';bx.fillText('+280°',4,12);bx.fillText('−280°',4,h-3);
  const amp=S.R>0?Math.min(1,S.R/4):0;bx.strokeStyle='#6b93ff';bx.lineWidth=2;bx.beginPath();
  for(let i=0;i<=120;i++){const b=t1-span+span*i/120,a=AMP*amp*Math.cos(PI*b);i?bx.lineTo(X(b),Y(a)):bx.moveTo(X(b),Y(a))}bx.stroke();
  bx.beginPath();bx.fillStyle='#fff';bx.arc(X(t1),Y(balAngle()),5,0,7);bx.fill();bx.lineWidth=2;bx.strokeStyle='#111';bx.stroke()}
let lastUI=0,lastPhase=null;
function ui(now){if(now-lastUI<70)return;lastUI=now;const tt=tau(),u=tt-Math.floor(tt),ph=phaseOf(u);
  $('#cur').style.left=`calc(${u*100}% - 1px)`;
  if(ph!==lastPhase){lastPhase=ph;$('#ph').textContent=ph.n;$('#ph').style.color=ph.c;$('#pt').textContent=ph.t}
  const ws=watchSec(),left=86400-(((ws%86400)+86400)%86400);
  RD.t.textContent=fmtTime(ws);RD.a.textContent=fmt(balAngle()*180/PI)+'°';RD.b.textContent=fmt(S.beats);
  RD.w.textContent=fmt(S.R/RMAX*100)+'%';RD.r.textContent=fmt(S.R,1)+' h';RD.o.textContent=fmt(Math.abs(S.rpm))+' rpm';
  RD.c.textContent=['Pushed in','Date setting','Time setting'][S.crown];RD.d.textContent=`${Math.floor(left/3600)} h ${pad(Math.floor(left%3600/60))} min`;
  $('#gauge').style.width=(S.R/RMAX*100)+'%';
  const showCrown=now-crownMsg<4500&&crownMsg>0;
  $('#capb').textContent=touring?'Tour':showCrown?'Crown':ph.n;$('#capb').style.color=touring?'#6b93ff':showCrown?'#ece8e1':ph.c;
  $('#caps').textContent=touring?tourCap:showCrown?CROWN[S.crown][2]:ph.t;
  if(document.activeElement!==$('#tod')){const m=Math.floor((((ws%86400)+86400)%86400)/60);$('#tod').value=m;$('#todo').textContent=`${pad(Math.floor(m/60))}:${pad(m%60)}`}
  const pn=document.getElementById('pnow');if(pn&&S.focus)pn.innerHTML=parts[S.focus].now();drawBal()}

/* ---------- frame ---------- */
const ro=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;rn.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();lastUI=0});ro.observe(stage);
const hint=$('#hint');let firstFrame=true,lastStep=Math.floor(tau()-.52);
function frame(now){const rdt=Math.min(.05,(now-last)/1000);last=now;
  const runs=S.play&&S.crown!==2&&S.R>0,dt=S.play?rdt*S.spd:0;
  if(runs){S.t+=dt;S.R=Math.max(0,S.R-dt/3600)}
  /* rotor: flicks decay, gentle idle wrist motion; every turn winds the spring */
  S.rotV*=Math.exp(-dt*.55);S.rotIdle=.22*Math.sin(now/1000*.8);
  const dA=S.rotV*dt;S.rotA+=dA;S.R=Math.min(RMAX,S.R+Math.abs(dA)/TAU*.35);S.windA+=Math.abs(dA)*.12;S.rpm=S.rotV/TAU*60;
  /* beats */
  const st=Math.floor(tau()-.52);if(st!==lastStep){const n=st-lastStep;if(n>0&&n<50){S.beats+=n;tick()}lastStep=st}
  if(!touring&&now-lastIn>15000)startTour();
  if(touring&&now-tAt>7500)runStep(tStep+1);
  S.e+=(S.eGoal-S.e)*(1-Math.exp(-rdt*3));const e=S.e;
  for(const id of ids){const q=parts[id];q.g.position.copy(q.off).multiplyScalar(e);
    const want=!S.focus||S.focus===id?1:.07,nf=q.fade+(want-q.fade)*(1-Math.exp(-rdt*6));
    if(Math.abs(nf-q.fade)>.0005||firstFrame){q.fade=nf;for(const m of q.mats){m.opacity=m.userData.op*nf;const tr=m.userData.tr||nf<.99;if(tr!==m.transparent){m.transparent=tr;m.needsUpdate=true}m.depthWrite=!tr}}}
  for(const s of strap.sides)s.g.position.z=s.sz*14*e;
  /* time-driven motion */
  const ws=watchSec(),sp=stepPos();
  const secs=(Math.floor(sp)+sm(sp-Math.floor(sp)))/BPS+.52/BPS;
  hands.s.rotation.y=-(secs/60)*TAU;hands.m.rotation.y=-(ws/3600)*TAU;hands.h.rotation.y=-(ws/43200)*TAU;
  CW.rotation.y=-(ws/3600)*TAU;TW.rotation.y=(ws/450)*TAU;FW.rotation.y=-(secs/60)*TAU;EW.rotation.y=(sp/40)*TAU;
  const m=Math.floor(tau()-.48),fr=(tau()-.48)-m,side=(m%2+2)%2?1:-1;esc.forkIn.rotation.y=.16*(side*(2*sm(fr/.12)-1));
  const imp=fr<.08?Math.sin(fr/.08*PI):0;for(const pm of esc.pal)pm.material.emissiveIntensity=1+imp*6;
  const ba=balAngle();bal.w.rotation.y=ba;bal.hs.rotation.y=ba*.18;bal.hs.scale.set(1+ba/AMP*.05,1,1+ba/AMP*.05);
  barrel.drum.rotation.y=-(ws/25200)*TAU;barrel.spring.rotation.y=S.R*.9;barrel.ratchet.rotation.y=-S.windA;
  rot.spin.rotation.y=S.rotA+S.rotIdle;
  /* date wheel: current date sits under the window at 3 o'clock */
  const dn=dateNow().getDate(),target=-(PI/2-(dn-1)*TAU/31);
  if(dw.shown!==dn){if(dw.shown<0)dw.rot=target;dw.shown=dn}
  let dd=target-dw.rot;dd=Math.atan2(Math.sin(dd),Math.cos(dd));dw.rot+=dd*(1-Math.exp(-rdt*5));dw.ring.rotation.y=dw.rot;
  cs.crown.position.x=20+S.crown*1.1;
  /* camera */
  if(S.focus)goal.t.lerp(partCenter(S.focus),touring?1:.08);
  const k=1-Math.exp(-rdt*2.6),asp=cam.aspect<1.1?Math.sqrt(1.1/cam.aspect):1;
  cur.az+=(goal.az-cur.az)*k;cur.el+=(goal.el-cur.el)*k;cur.d+=(goal.d-cur.d)*k;cur.t.lerp(goal.t,k);
  if(touring)goal.az+=rdt*.05;
  const dd2=cur.d*asp;cam.position.set(cur.t.x+dd2*Math.cos(cur.el)*Math.sin(cur.az),cur.t.y+dd2*Math.sin(cur.el),cur.t.z+dd2*Math.cos(cur.el)*Math.cos(cur.az));cam.lookAt(cur.t);
  rn.render(sc,cam);
  /* labels */
  const Wd=stage.clientWidth,Hd=stage.clientHeight;
  const L=[];let colX=0;
  for(const id of order){const d=labels[id],show=(e>.55&&!S.focus)||S.focus===id;d.classList.toggle('on',show);d.classList.toggle('f',S.focus===id);
    if(show&&id!=='strap'){box.setFromObject(parts[id].g);box.getCenter(vc);vc.project(cam);const y=(-vc.y*.5+.5)*Hd;
      vc.set(box.max.x,box.getCenter(new T.Vector3()).y,box.getCenter(new T.Vector3()).z).project(cam);const x=(vc.x*.5+.5)*Wd;colX=Math.max(colX,x);L.push({d,x,y})}
    else if(show){box.setFromObject(parts[id].g);box.getCenter(vc);vc.project(cam);d.style.transform=`translate(${(vc.x*.5+.5)*Wd}px,${(-vc.y*.5+.5)*Hd}px) translate(-50%,-50%)`}}
  L.sort((a,b)=>a.y-b.y);if(L.length)L[0].y=Math.max(L[0].y,46);for(let i=1;i<L.length;i++)L[i].y=Math.max(L[i].y,L[i-1].y+27);
  const col=L.length>1?Math.min(colX+14,Wd-170):null;
  for(const l of L)l.d.style.transform=`translate(${col??l.x+10}px,${l.y}px) translate(0,-50%)`;
  hint.style.opacity=e>.3?0:1;
  ui(now);
  if(firstFrame){firstFrame=false;$('#load').remove()}
  requestAnimationFrame(frame)}
setFocus(null);requestAnimationFrame(frame);
}
