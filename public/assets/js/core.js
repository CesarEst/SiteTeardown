/* Teardowns: shared runtime for the 3D teardown pages.
   Viewer (renderer, lights, environment), orbit camera, part registry with explode and
   glass isolation, picking, labels, focus panel, explode / play / speed controls,
   guided tour with idle start, sound toggle, keyboard, and the frame loop.
   Each page supplies its model and simulation through createTeardown(cfg). */
import * as T from '../vendor/three.module.min.js';
export {T};

export const $=s=>document.querySelector(s);
export const PI=Math.PI,TAU=2*PI;
export const fmt=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
export const sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export const pad=n=>String(n).padStart(2,'0');

/** Size a 2D canvas to its CSS box at device pixel ratio; returns {g,w,h}. */
export function fitCanvas(c){const w=c.clientWidth,h=c.clientHeight,dp=devicePixelRatio||1;
  if(c.width!==Math.round(w*dp)||c.height!==Math.round(h*dp)){c.width=Math.round(w*dp);c.height=Math.round(h*dp)}
  const g=c.getContext('2d');g.setTransform(dp,0,0,dp,0,0);g.clearRect(0,0,w,h);return {g,w,h}}

/** Build a <dl> of readouts; returns {key: <dd>} for fast updates. */
export function readouts(dl,rows){dl.innerHTML=rows.map(([k,t])=>`<dt>${t}</dt><dd data-k="${k}"></dd>`).join('');
  const o={};for(const d of dl.querySelectorAll('dd'))o[d.dataset.k]=d;return o}

/** A white noise buffer that decays to silence, for clicks and thumps. */
export function noiseBuffer(ac,seconds,power){const n=Math.floor(ac.sampleRate*seconds),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**power;return b}

export function createTeardown(cfg){
  const stage=$('#stage'),cv=$('#cv');
  /* ---------- viewer ---------- */
  const rn=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  rn.setPixelRatio(Math.min(devicePixelRatio,2));rn.shadowMap.enabled=true;rn.shadowMap.type=T.PCFSoftShadowMap;
  rn.toneMapping=T.ACESFilmicToneMapping;rn.toneMappingExposure=cfg.exposure??1.05;
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(cfg.fov??35,1,cfg.near??.5,cfg.far??500);
  {const pm=new T.PMREMGenerator(rn),es=new T.Scene(),r=cfg.envRadius??60;
    es.add(new T.Mesh(new T.SphereGeometry(r,32,16),new T.MeshBasicMaterial({side:T.BackSide,color:cfg.envSky??0x2a2e35})));
    for(const [x,y,z,s,c,k] of cfg.envPanels){const m=new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)}
    sc.environment=pm.fromScene(es,cfg.envBlur??.04).texture;pm.dispose()}
  sc.add(new T.HemisphereLight(...(cfg.hemi??[0xdfe6ff,0x20232a,.6])));
  const key=new T.DirectionalLight(0xffffff,cfg.key.intensity);key.position.set(...cfg.key.pos);key.castShadow=true;
  Object.assign(key.shadow.camera,cfg.key.shadow);key.shadow.mapSize.set(2048,2048);key.shadow.bias=cfg.key.bias??-.0004;sc.add(key);
  const rim=new T.DirectionalLight(cfg.rim.color,cfg.rim.intensity);rim.position.set(...cfg.rim.pos);sc.add(rim);

  /* ---------- parts ---------- */
  const parts={},ids=[],pick=[];
  function part(id,name,off,info,now){const g=new T.Group();sc.add(g);const p={id,name,g,off:new T.Vector3(...off),info,now,mats:[],fade:1};parts[id]=p;ids.push(id);return p}
  function track(p,m){m.userData.op=m.opacity??1;m.userData.tr=!!m.transparent;p.mats.push(m);return m}
  function mesh(p,geo,o,par,cast=true){const m=track(p,new T.MeshStandardMaterial(o));
    const me=new T.Mesh(geo,m);me.castShadow=cast&&!o.transparent;me.receiveShadow=true;me.userData.part=p.id;pick.push(me);(par||p.g).add(me);return me}
  const grp=(par,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);par.add(g);return g};

  /* ---------- state ---------- */
  const S={e:0,eGoal:0,focus:null,play:true,spd:cfg.speed??1,touring:false,tourCap:'',sound:false,ac:null};
  const lim=Object.assign({dMin:16,dMax:140,elMin:-.25,elMax:1.45},cfg.limits);
  const cur={...cfg.view,t:new T.Vector3(...cfg.view.t)},goal={...cfg.view,t:new T.Vector3(...cfg.view.t)};
  let last=performance.now(),lastIn=performance.now(),tStep=0,tAt=0;
  function input(){lastIn=performance.now();if(S.touring)stopTour()}

  /* ---------- orbit + picking ---------- */
  const ptr=new Map();let down=null,pinch=0;
  stage.addEventListener('pointerdown',e=>{input();stage.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);down={m:0}});
  stage.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const [px,py]=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)goal.d=cur.d=Math.min(lim.dMax,Math.max(lim.dMin,cur.d*pinch/d));pinch=d;return}
    const dx=e.clientX-px,dy=e.clientY-py;if(down)down.m+=Math.abs(dx)+Math.abs(dy);
    goal.az=cur.az-=dx*.008;goal.el=cur.el=Math.min(lim.elMax,Math.max(lim.elMin,cur.el+dy*.006))});
  function up(e){ptr.delete(e.pointerId);pinch=0;if(down&&down.m<6&&e.type==='pointerup')clickPick(e);down=null}
  stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
  stage.addEventListener('wheel',e=>{e.preventDefault();input();goal.d=Math.min(lim.dMax,Math.max(lim.dMin,goal.d*Math.exp(e.deltaY*.001)))},{passive:false});
  const rc=new T.Raycaster(),mv=new T.Vector2();
  function clickPick(e){const r=stage.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);rc.setFromCamera(mv,cam);
    const h=rc.intersectObjects(pick.filter(m=>parts[m.userData.part].fade>.5),false)[0];setFocus(h?(S.focus===h.object.userData.part?null:h.object.userData.part):null)}

  /* ---------- focus panel + labels ---------- */
  const order=cfg.order,pd=$('#pd'),pdEmpty=pd.innerHTML;
  const labels={};
  function buildPartsUI(){ // parts exist only after the page has built its model
    $('#plist').innerHTML=order.map(i=>`<button type="button" class="b" data-p="${i}" aria-pressed="false">${parts[i].name}</button>`).join('')+'<button type="button" class="b" data-p="">Show all</button>';
    $('#plist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();setFocus(b.dataset.p||null)});
    for(const i of order){const d=document.createElement('div');d.className='lbl';d.textContent=parts[i].name;$('#labels').append(d);labels[i]=d}}
  const box=new T.Box3(),vc=new T.Vector3();
  const partCenter=id=>{box.setFromObject(parts[id].g);return box.getCenter(new T.Vector3())};
  function setFocus(id){S.focus=id;for(const b of document.querySelectorAll('#plist .b')){const on=(b.dataset.p||null)===id;b.classList.toggle('on',on);if(b.dataset.p)b.setAttribute('aria-pressed',on)}
    if(!id){pd.innerHTML=pdEmpty;goal.d=cfg.homeD(S.eGoal);goal.t.copy(cfg.homeT(S.eGoal));return}
    const p=parts[id];pd.innerHTML='<h3></h3><p></p><div id="pnow" aria-live="off"></div>';pd.querySelector('h3').textContent=p.name;pd.querySelector('p').textContent=p.info;
    goal.t.copy(partCenter(id));goal.d=cfg.focusD(id,S.eGoal)}
  function placeLabels(){const W=stage.clientWidth,H=stage.clientHeight,col=cfg.labels==='column',L=[];let colX=0;
    for(const id of order){const d=labels[id],show=(S.e>.55&&(!S.focus||(!col&&S.focus===id)))||S.focus===id;d.classList.toggle('on',show);d.classList.toggle('f',S.focus===id);if(!show)continue;
      box.setFromObject(parts[id].g);box.getCenter(vc);
      if(col&&!(cfg.labelFloat||[]).includes(id)){vc.project(cam);const y=(-vc.y*.5+.5)*H;const c=box.getCenter(new T.Vector3());vc.set(box.max.x,c.y,c.z).project(cam);const x=(vc.x*.5+.5)*W;colX=Math.max(colX,x);L.push({d,x,y})}
      else{if(!col)vc.y=box.max.y+(cfg.labelLift??.6);vc.project(cam);d.style.transform=`translate(${(vc.x*.5+.5)*W}px,${(-vc.y*.5+.5)*H}px) translate(-50%,${col?'-50%':'-100%'})`}}
    if(!L.length)return;L.sort((a,b)=>a.y-b.y);L[0].y=Math.max(L[0].y,46);for(let i=1;i<L.length;i++)L[i].y=Math.max(L[i].y,L[i-1].y+27);
    const cx=L.length>1?Math.min(colX+14,W-170):null;for(const l of L)l.d.style.transform=`translate(${cx??l.x+10}px,${l.y}px) translate(0,-50%)`}

  /* ---------- controls ---------- */
  function setExplode(v){S.eGoal=v;$('#ex').value=Math.round(v*100);$('#exo').textContent=Math.round(v*100)+'%';$('#exp').textContent=v>.5?'Put back':'Take apart';
    if(!S.focus){goal.d=cfg.homeD(v);goal.t.copy(cfg.homeT(v))}}
  $('#ex').addEventListener('input',e=>{input();setExplode(e.target.value/100)});
  $('#exp').addEventListener('click',()=>{input();setExplode(S.eGoal>.5?0:1)});
  function setSpeed(v){S.spd=v;for(const x of $('#spd').children){const on=+x.dataset.s===v;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)}}
  $('#spd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;input();setSpeed(+b.dataset.s)});
  function setPlay(v){S.play=v;$('#play').textContent=v?'Pause':'Play'}
  $('#play').addEventListener('click',()=>{input();setPlay(!S.play)});
  $('#work').addEventListener('click',()=>{input();cfg.work()});
  $('#snd').addEventListener('click',()=>{input();try{if(!S.ac){S.ac=new (window.AudioContext||window.webkitAudioContext)();cfg.onAudio?.(S.ac)}
    S.ac.resume();S.sound=!S.sound;$('#snd').textContent=S.sound?'Sound on':'Sound off';$('#snd').classList.toggle('on',S.sound);$('#snd').setAttribute('aria-pressed',S.sound)}catch(_){$('#snd').textContent='No audio'}});
  addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.key!==' ')return;if(e.target.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return;const k=e.key.toLowerCase();
    if(k===' '){e.preventDefault();input();setPlay(!S.play)}else if(k==='e'){input();setExplode(S.eGoal>.5?0:1)}else if(e.key==='Escape'){input();setFocus(null)}else cfg.keys?.(e,k)});

  /* ---------- tour ---------- */
  function runStep(i){tStep=i%cfg.tour.length;tAt=performance.now();const s=cfg.tour[tStep];setExplode(s.e);setFocus(s.f);
    goal.az=s.az+Math.round((cur.az-s.az)/TAU)*TAU;goal.el=s.el;goal.d=s.d;S.tourCap=s.c;cfg.onTourStep?.(s)}
  function startTour(){S.touring=true;$('#tourtag').hidden=false;$('#tour').classList.add('on');setPlay(true);cfg.onTourStart?.();runStep(0)}
  function stopTour(){S.touring=false;$('#tourtag').hidden=true;$('#tour').classList.remove('on')}
  $('#tour').addEventListener('click',e=>{e.stopPropagation();if(S.touring){stopTour();lastIn=performance.now()}else startTour()});

  /* ---------- frame loop ---------- */
  let lastUI=0,first=true;
  function fit(){const w=stage.clientWidth,h=stage.clientHeight;rn.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();lastUI=0}
  new ResizeObserver(fit).observe(stage);

  /* adaptive quality: keep the page responsive on slow GPUs (or none) by trading
     resolution, then shadows, for frame rate; restore them when there's headroom */
  const Q={max:Math.min(devicePixelRatio,2),min:.5,pr:Math.min(devicePixelRatio,2),ft:16,at:0,slow:0,good:0,shadows:true};
  function quality(now,ms){Q.ft+=(Math.min(ms,1000)-Q.ft)*.1;if(now-Q.at<1000)return;Q.at=now;
    if(!Q.shadows)rn.shadowMap.needsUpdate=true;  // low-power mode: refresh shadows once a second
    // hysteresis: drop after 2 slow seconds, raise only after 5 good ones, so quality never flaps
    Q.slow=Q.ft>40?Q.slow+1:0;Q.good=Q.ft<20?Q.good+1:0;let pr=Q.pr;
    if(Q.slow>=2){Q.slow=0;if(pr>Q.min)pr=Math.max(Q.min,pr*.7);
      // stop redrawing the shadow map every frame. (Turning the light's castShadow off instead would
      // recompile every material and freeze a slow device for seconds.)
      else if(Q.shadows){Q.shadows=false;rn.shadowMap.autoUpdate=false;rn.shadowMap.needsUpdate=true}}
    else if(Q.good>=5&&pr<Q.max){Q.good=0;pr=Math.min(Q.max,pr*1.15)}
    if(pr!==Q.pr){Q.pr=pr;rn.setPixelRatio(pr);fit()}}

  function frame(now){const raw=Math.max(0,(now-last)/1000),rdt=Math.min(.05,raw);last=now;quality(now,raw*1000);
    cfg.step(rdt,now,raw);  // rdt is capped for smooth motion; raw is true elapsed time
    if(!S.touring&&now-lastIn>(cfg.idleMs??15000))startTour();
    if(S.touring&&now-tAt>(cfg.tourMs??7000))runStep(tStep+1);
    S.e+=(S.eGoal-S.e)*(1-Math.exp(-rdt*3.2));
    for(const id of ids){const q=parts[id];q.g.position.copy(q.off).multiplyScalar(S.e);
      const want=!S.focus||S.focus===id?1:cfg.glass??.08,nf=q.fade+(want-q.fade)*(1-Math.exp(-rdt*6));
      if(Math.abs(nf-q.fade)>.0005||first){q.fade=nf;for(const m of q.mats){m.opacity=m.userData.op*nf;const tr=m.userData.tr||nf<.99;if(tr!==m.transparent){m.transparent=tr;m.needsUpdate=true}m.depthWrite=!tr}}}
    cfg.pose(rdt,now);
    if(S.focus)goal.t.lerp(partCenter(S.focus),S.touring?1:.08);
    const k=1-Math.exp(-rdt*2.6),asp=cam.aspect<1.1?Math.sqrt(1.1/cam.aspect):1;
    cur.az+=(goal.az-cur.az)*k;cur.el+=(goal.el-cur.el)*k;cur.d+=(goal.d-cur.d)*k;cur.t.lerp(goal.t,k);
    if(S.touring)goal.az+=rdt*.05;
    const d=cur.d*asp;cam.position.set(cur.t.x+d*Math.cos(cur.el)*Math.sin(cur.az),cur.t.y+d*Math.sin(cur.el),cur.t.z+d*Math.cos(cur.el)*Math.cos(cur.az));cam.lookAt(cur.t);
    rn.render(sc,cam);placeLabels();
    if(now-lastUI>=70){lastUI=now;cfg.ui(now);const pn=document.getElementById('pnow');if(pn&&S.focus)pn.innerHTML=parts[S.focus].now()}
    if(first){first=false;$('#load')?.remove()}
    requestAnimationFrame(frame)}

  const td={T,sc,cam,rn,S,Q,parts,part,mesh,track,grp,pick,input,setFocus,setExplode,setSpeed,setPlay,startTour,stopTour,
    start(){buildPartsUI();setFocus(null);requestAnimationFrame(frame)}};
  return td;
}
