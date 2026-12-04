/* Watch teardown: a 40 mm automatic with a 21-jewel movement. Units: millimetres.
   The hands show the visitor's local time; the movement is laid out for clarity. */
import {T,$,PI,TAU,fmt,sm,pad,fitCanvas,readouts,noiseBuffer,createTeardown} from './core.js';
import {studio,classic} from './studio.js';
/* ---------- movement timing ---------- */
const BPS=7,AMP=280*PI/180,RMAX=72;             // 7 beats a second (3.5 Hz), ±280° swing, 72 h reserve
const now0=new Date(),day0=new Date(now0.getFullYear(),now0.getMonth(),now0.getDate());
const M={t:0,clock:now0.getHours()*3600+now0.getMinutes()*60+now0.getSeconds()+now0.getMilliseconds()/1000,
  dayOff:0,R:58,rotV:0,rotA:0,rotIdle:0,windA:0,beats:0,rpm:0,crown:0,crownMsg:0};
const PH=[
 {n:'Free swing',c:'#6b93ff',w:'balance',t:'The balance swings freely on its hairspring. The escape wheel is locked and the whole gear train waits.'},
 {n:'Unlocking',c:'#f2b134',w:'escapement',t:'The roller pin on the balance flicks the pallet fork, sliding a ruby pallet off the escape wheel tooth.'},
 {n:'Impulse',c:'#ff6a1a',w:'escapement',t:'The freed escape wheel tooth pushes the pallet, and the fork gives the balance a small kick to keep it swinging.'},
 {n:'Lock',c:'#a3a8af',w:'train',t:'The other pallet catches the next tooth. The gear train has moved one step, and the seconds hand 1/7 of a second.'}];
const phaseOf=u=>u>=.44&&u<.48?PH[1]:u>=.48&&u<.56?PH[2]:u>=.56&&u<.6?PH[3]:PH[0];
const watchSec=()=>M.clock+M.t;                 // seconds since local midnight of day0
const tau=()=>watchSec()*BPS;                   // beats
function stepPos(){const x=tau()-.48,m=Math.floor(x);return m+sm((x-m)/.08)}  // escapement steps, smooth during impulse
function dateNow(){const d=new Date(day0);d.setDate(d.getDate()+Math.floor(watchSec()/86400)+M.dayOff);return d}
function balAngle(){return M.R>0?AMP*Math.min(1,M.R/4)*Math.cos(PI*tau()):0}
function fmtTime(s){s=((s%86400)+86400)%86400;const st=Math.floor(s*BPS)/BPS;return `${pad(Math.floor(st/3600))}:${pad(Math.floor(st%3600/60))}:${pad(Math.floor(st%60))}`}

/* ---------- teardown shell ---------- */
const order=['strap','case','crystal','hands','dial','date','plate','barrel','train','escapement','balance','bridges','rotor','caseback'];
const big=['strap','case','caseback','crystal','dial'];
const td=createTeardown({
  order,speed:1,exposure:1.08,fov:32,near:1,far:2000,
  envRadius:80,envSky:0x23272e,envBlur:.03,hemi:[0xe4ebff,0x1d2026,.55],
  envPanels:[[0,60,0,90,0xffffff,2.8],[60,15,30,34,0xffe7cc,2.2],[-60,10,-20,40,0xa8c8ff,1.6],[0,-50,40,50,0x8a94a3,.9]],
  key:{intensity:2.1,pos:[40,90,60],bias:-.0003,shadow:{left:-60,right:60,top:60,bottom:-60,near:10,far:260}},
  rim:{color:0x9ab8ff,intensity:1.2,pos:[-50,-30,-50]},
  view:{az:.55,el:.62,d:105,t:[0,0,0]},limits:{dMin:22,dMax:240,elMin:-1.5,elMax:1.5},glass:.07,
  homeT:e=>new T.Vector3(0,e*-8,0),homeD:e=>105+e*112,focusD:id=>id==='strap'?110:big.includes(id)?75:48,
  labels:'column',labelFloat:['strap'],tourMs:7500,
  work:()=>{const x=tau(),u=x-Math.floor(x);if(td.S.spd===1)td.setSpeed(.01);td.setFocus(phaseOf(u).w)},
  keys:(e,k)=>{if(k==='c'){td.input();setCrown((M.crown+1)%3)}else if(k==='w'){td.input();wind()}else if(e.key==='ArrowLeft')stepBy(-1);else if(e.key==='ArrowRight')stepBy(1)},
  onAudio:ac=>{snd.noise=noiseBuffer(ac,.03,3)},
  tour:[
   {az:.55,el:.62,d:105,e:0,f:null,s:1,c:'A 40 mm steel automatic with a 21-jewel movement, set to your local time.'},
   {az:.25,el:1.05,d:60,e:0,f:'hands',s:1,c:'Three blued steel hands. The seconds hand jumps 7 times a second, so it looks like a sweep.'},
   {az:.7,el:.22,d:215,e:1,f:null,s:.1,c:'Taken apart, every layer is still connected in time, slowed down ten times here.'},
   {az:.4,el:-.75,d:52,e:1,f:'balance',s:.01,c:'The balance swings ±280° on its hairspring, 3.5 times a second. Here it’s slowed 100 times.'},
   {az:1.2,el:-.6,d:44,e:1,f:'escapement',s:.01,c:'Each swing, the pallet fork unlocks the escape wheel, which kicks the balance and lets the train move one step.'},
   {az:-.6,el:-.5,d:52,e:1,f:'barrel',s:.1,c:'The mainspring in the barrel stores up to 72 hours of power and unwinds slowly through the gear train.'},
   {az:.9,el:-.7,d:70,e:1,f:'rotor',s:1,act:'wind',c:'Move your wrist and the rotor spins, winding the mainspring in either direction.'},
   {az:.9,el:1.1,d:55,e:0,f:'date',s:1,c:'Around midnight the date wheel clicks forward one of its 31 days.'}],
  onTourStart:()=>{if(M.crown)setCrown(0)},
  onTourStep:s=>{td.setSpeed(s.s);if(s.act==='wind')setTimeout(()=>{if(td.S.touring)wind()},900)},
  step:simStep,pose,ui
});
const {part,mesh,grp,S}=td;
const snd={noise:null};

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
  if('letterSpacing' in g)g.letterSpacing=`${.12*s}px`;g.fillText('AUTOMATIC',0,6.3*s);if(!classic()){g.font=`600 ${1.05*s}px Georgia,serif`;g.fillText('ESTRADA DESIGNS',0,-5.5*s);}g.font=`500 ${.55*s}px Barlow,Arial,sans-serif`;g.fillText('SWISS MADE',0,14.3*s);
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

const W=[]; // wheel positions (x,z) used by bridges and jewels
// crystal
const crystal=part('crystal','Sapphire crystal',[0,40,0],'Scratch-resistant sapphire, very nearly as hard as diamond. It sits in the bezel over the dial and hands.',
  ()=>`Clear view of ${fmtTime(watchSec())}<small>Domed edge, flat top</small>`);
mesh(crystal,ycyl(17.9,1.1,96).translate(0,4.05,0),GLASS);
mesh(crystal,new T.TorusGeometry(17.9,.12,8,96).rotateX(PI/2).translate(0,4.6,0),{color:0xffffff,metalness:0,roughness:.05,transparent:true,opacity:.35,depthWrite:false});
// case
const cs=part('case','Case and crown',[0,0,0],'Polished stainless steel, 40 mm across and 9.35 mm thick. The crown at 3 o’clock winds the movement and sets the date and time.',
  ()=>`Crown in position ${M.crown}: ${['winding','date setting','time setting'][M.crown]}<small>Pull the crown to change position</small>`);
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
  ()=>`Mainspring ${fmt(M.R/RMAX*100)}% wound · ${fmt(M.R,1)} h left<small>Fully wound it runs up to 72 hours</small>`);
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
  ()=>`${fmt(M.beats)} beats since you arrived<small>Escape wheel: 20 teeth, half a tooth per beat</small>`);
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
  ()=>`${fmt(Math.abs(M.rpm))} rpm ${M.rpm>2?'clockwise':M.rpm<-2?'anticlockwise':'(resting)'}<small>Press “Wind it” to flick your wrist</small>`);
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

/* ---------- page controls ---------- */
const CROWN=[['−1 beat','+1 beat','Pushed in: turning the crown winds the mainspring.'],['−1 day','+1 day','Pulled to the first click: turning the crown quick-sets the date.'],['−1 min','+1 min','Pulled to the second click: the seconds stop so you can set the time exactly.']];
function setCrown(c){M.crown=c;$('#bk').textContent=CROWN[c][0];$('#fw').textContent=CROWN[c][1];$('#crown').textContent=c===2?'Push the crown in':'Pull the crown';
  $('#crown').classList.toggle('on',c>0);$('#crown').setAttribute('aria-pressed',c>0);M.crownMsg=performance.now()}
$('#crown').addEventListener('click',()=>{td.input();setCrown((M.crown+1)%3)});
function stepBy(d){td.input();if(M.crown===0){td.setPlay(false);M.t+=d/BPS}else if(M.crown===1)M.dayOff+=d;else M.t+=d*60}
$('#bk').addEventListener('click',()=>stepBy(-1));$('#fw').addEventListener('click',()=>stepBy(1));
function wind(){M.rotV+=(Math.random()<.5?-1:1)*(10+Math.random()*6)}
$('#wind').addEventListener('click',()=>{td.input();wind()});
$('#tod').addEventListener('input',e=>{td.input();const now=((watchSec()%86400)+86400)%86400,want=+e.target.value*60+(now%60);M.t+=want-now});
let tock=false;
function tick(){const ac=S.ac;if(!S.sound||!ac||!snd.noise)return;tock=!tock;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=snd.noise;f.type='bandpass';f.frequency.value=tock?3200:4100;f.Q.value=4;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.7,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.03);
  s.connect(f).connect(g).connect(ac.destination);s.start(t)}

/* ---------- simulation ---------- */
let lastStep=Math.floor(tau()-.52);
function simStep(rdt,now,raw){
  // in real time the watch keeps the true wall-clock time, even after a slow frame or a hidden tab
  const dt=S.play?(S.spd===1?Math.min(raw,86400):rdt*S.spd):0,runs=dt>0&&M.crown!==2&&M.R>0;
  if(runs){M.t+=dt;M.R=Math.max(0,M.R-dt/3600)}
  // rotor: flicks decay, gentle idle wrist motion; every turn winds the spring
  const pdt=S.play?rdt*S.spd:0;
  M.rotV*=Math.exp(-pdt*.55);M.rotIdle=.22*Math.sin(now/1000*.8);
  const dA=M.rotV*pdt;M.rotA+=dA;M.R=Math.min(RMAX,M.R+Math.abs(dA)/TAU*.35);M.windA+=Math.abs(dA)*.12;M.rpm=M.rotV/TAU*60;
  const st=Math.floor(tau()-.52);if(st!==lastStep){const n=st-lastStep;if(n>0&&n<50){M.beats+=n;tick()}lastStep=st}}

/* ---------- pose: move every part to the current time ---------- */
function pose(rdt){const e=S.e;
  for(const s of strap.sides)s.g.position.z=s.sz*14*e;
  const ws=watchSec(),sp=stepPos();
  const secs=(Math.floor(sp)+sm(sp-Math.floor(sp)))/BPS+.52/BPS;
  hands.s.rotation.y=-(secs/60)*TAU;hands.m.rotation.y=-(ws/3600)*TAU;hands.h.rotation.y=-(ws/43200)*TAU;
  CW.rotation.y=-(ws/3600)*TAU;TW.rotation.y=(ws/450)*TAU;FW.rotation.y=-(secs/60)*TAU;EW.rotation.y=(sp/40)*TAU;
  const m=Math.floor(tau()-.48),fr=(tau()-.48)-m,side=(m%2+2)%2?1:-1;esc.forkIn.rotation.y=.16*(side*(2*sm(fr/.12)-1));
  const imp=fr<.08?Math.sin(fr/.08*PI):0;for(const pm of esc.pal)pm.material.emissiveIntensity=1+imp*6;
  const ba=balAngle();bal.w.rotation.y=ba;bal.hs.rotation.y=ba*.18;bal.hs.scale.set(1+ba/AMP*.05,1,1+ba/AMP*.05);
  barrel.drum.rotation.y=-(ws/25200)*TAU;barrel.spring.rotation.y=M.R*.9;barrel.ratchet.rotation.y=-M.windA;
  rot.spin.rotation.y=M.rotA+M.rotIdle;
  // date wheel: today's date sits under the window at 3 o'clock
  const dn=dateNow().getDate(),target=-(PI/2-(dn-1)*TAU/31);
  if(dw.shown!==dn){if(dw.shown<0)dw.rot=target;dw.shown=dn}
  let dd=target-dw.rot;dd=Math.atan2(Math.sin(dd),Math.cos(dd));dw.rot+=dd*(1-Math.exp(-rdt*5));dw.ring.rotation.y=dw.rot;
  cs.crown.position.x=20+M.crown*1.1;
  hint.style.opacity=e>.3?0:1}

/* ---------- readouts ---------- */
const hint=$('#hint');
const RD=readouts($('#dl'),[['t','Watch time'],['a','Balance angle'],['b','Beats since you arrived'],['w','Mainspring wound'],['r','Power reserve left'],['o','Rotor'],['c','Crown'],['d','Next date change']]);
const bc=$('#bal');let lastPhase=null;
function drawBal(){const {g:bx,w,h}=fitCanvas(bc),t1=tau(),span=4,X=b=>(b-(t1-span))/span*(w-12)+4,Y=a=>h/2-a/AMP*(h/2-10);
  bx.fillStyle='rgba(255,106,26,.22)';for(let k=Math.floor(t1-span);k<=t1;k++){const a=X(k+.48),b=X(k+.56);if(b>4)bx.fillRect(Math.max(4,a),0,b-Math.max(4,a),h)}
  bx.strokeStyle='#2a2f37';bx.lineWidth=1;bx.beginPath();bx.moveTo(0,h/2);bx.lineTo(w,h/2);bx.stroke();
  bx.fillStyle='#9aa1a9';bx.font='12px Barlow,sans-serif';bx.fillText('+280°',4,12);bx.fillText('−280°',4,h-3);
  const amp=M.R>0?Math.min(1,M.R/4):0;bx.strokeStyle='#6b93ff';bx.lineWidth=2;bx.beginPath();
  for(let i=0;i<=120;i++){const b=t1-span+span*i/120,a=AMP*amp*Math.cos(PI*b);i?bx.lineTo(X(b),Y(a)):bx.moveTo(X(b),Y(a))}bx.stroke();
  bx.beginPath();bx.fillStyle='#fff';bx.arc(X(t1),Y(balAngle()),5,0,7);bx.fill();bx.lineWidth=2;bx.strokeStyle='#111';bx.stroke()}
function ui(now){const x=tau(),u=x-Math.floor(x),ph=phaseOf(u);
  $('#cur').style.left=`calc(${u*100}% - 1px)`;
  if(ph!==lastPhase){lastPhase=ph;$('#ph').textContent=ph.n;$('#ph').style.color=ph.c;$('#pt').textContent=ph.t}
  const ws=watchSec(),left=86400-(((ws%86400)+86400)%86400);
  RD.t.textContent=fmtTime(ws);RD.a.textContent=fmt(balAngle()*180/PI)+'°';RD.b.textContent=fmt(M.beats);
  RD.w.textContent=fmt(M.R/RMAX*100)+'%';RD.r.textContent=fmt(M.R,1)+' h';RD.o.textContent=fmt(Math.abs(M.rpm))+' rpm';
  RD.c.textContent=['Pushed in','Date setting','Time setting'][M.crown];RD.d.textContent=`${Math.floor(left/3600)} h ${pad(Math.floor(left%3600/60))} min`;
  const gz=$('#gauge');gz.value=M.R;gz.textContent=fmt(M.R)+' h';
  const showCrown=M.crownMsg>0&&now-M.crownMsg<4500;
  $('#capb').textContent=S.touring?'Tour':showCrown?'Crown':ph.n;$('#capb').style.color=S.touring?'#6b93ff':showCrown?'#ece8e1':ph.c;
  $('#caps').textContent=S.touring?S.tourCap:showCrown?CROWN[M.crown][2]:ph.t;
  if(document.activeElement!==$('#tod')){const mm=Math.floor((((ws%86400)+86400)%86400)/60);$('#tod').value=mm;$('#todo').textContent=`${pad(Math.floor(mm/60))}:${pad(mm%60)}`}
  drawBal()}

studio(td);
td.start();
