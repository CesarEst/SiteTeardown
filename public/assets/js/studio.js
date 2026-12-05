/* Studio theme ("Estrada Designs") vs Classic, plus the Technical CAD view.
   The look itself is applied before first paint by theme.js; this adds the nav controls. */
export const classic=()=>!document.documentElement.classList.contains('studio');

function localStorageSafeClassic(){try{return localStorage.getItem('teardown-version')==='classic'}catch{return false}}
import {T} from './core.js';
export function studio(td){
  const nav=document.querySelector('.nav'),root=document.documentElement;
  if(nav.dataset.studioInitialized==='true')return;
  nav.dataset.studioInitialized='true';
  const seen=new Set();for(const a of nav.querySelectorAll('a[href]')){if(a.classList.contains('brand'))continue;const key=new URL(a.href,location.href).pathname.replace(/\.html$/,'').replace(/\/$/,'');if(seen.has(key))a.remove();else seen.add(key)}
  const button=text=>{const b=document.createElement('button');b.type='button';b.className='b nav-b';b.textContent=text;nav.append(b);return b};

  const swap=button(classic()?'Switch to New':'Switch to Classic');
  swap.addEventListener('click',()=>{try{localStorage.setItem('teardown-version',classic()?'new':'classic')}catch(e){}if(localStorageSafeClassic() && /\/guitar(?:\.html)?\/?$/.test(location.pathname))location.href='index.html';else location.reload()});
  if(classic())return;

  td.rn.toneMappingExposure=1.15;
  const cad=button('Technical CAD');cad.setAttribute('aria-pressed','false');let on=false;try{on=localStorage.getItem('teardown-cad')==='true'}catch{}
  const apply=()=>{cad.setAttribute('aria-pressed',String(on));cad.textContent=on?(root.classList.contains('guitar-art')?'Engineering Art':'Photorealistic'):'Technical CAD';
    root.classList.toggle('cad',on);
    // wireframe is a draw mode, so no material recompile (needsUpdate) is needed
    for(const p of Object.values(td.parts))for(const m of p.mats)if('wireframe' in m)m.wireframe=on};
  cad.addEventListener('click',()=>{on=!on;try{localStorage.setItem('teardown-cad',String(on))}catch{}apply()});apply();
  const stage=document.querySelector('#stage'), panel=document.createElement('div');panel.className='studio-tools';stage.append(panel);
  const tool=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='b';b.textContent=label;b.onclick=fn;panel.append(b);return b};
  const plane=new T.Plane(new T.Vector3(1,0,0),0);let section=false;td.rn.localClippingEnabled=true;
  const cut=tool('Section',()=>{section=!section;cut.setAttribute('aria-pressed',String(section));for(const p of Object.values(td.parts))for(const m of p.mats){m.clippingPlanes=section?[plane]:[];m.needsUpdate=true}range.hidden=!section});cut.setAttribute('aria-pressed','false');
  const range=document.createElement('input');range.type='range';range.min='-1';range.max='1';range.step='.02';range.value='0';range.hidden=true;range.setAttribute('aria-label','Section position');panel.append(range);
  const bounds=new T.Box3();for(const p of Object.values(td.parts))bounds.expandByObject(p.g);const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());plane.constant=-center.x;range.oninput=()=>{plane.constant=-center.x+Number(range.value)*size.x*.5};
  let xray=false;const original=new Map();const xr=tool('X-ray',()=>{xray=!xray;xr.setAttribute('aria-pressed',String(xray));for(const p of Object.values(td.parts))for(const m of p.mats){if(!original.has(m))original.set(m,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite});const o=original.get(m);m.opacity=xray?.24:o.opacity;m.transparent=xray||o.transparent;m.depthWrite=xray?false:o.depthWrite;m.needsUpdate=true}});xr.setAttribute('aria-pressed','false');
  const dims=document.createElement('div');dims.className='studio-dimensions';dims.hidden=true;dims.textContent='Model envelope (scene units): '+[size.x,size.y,size.z].map(v=>v.toFixed(2)).join(' × ');stage.append(dims);const measure=tool('Dimensions',()=>{dims.hidden=!dims.hidden;measure.setAttribute('aria-pressed',String(!dims.hidden))});measure.setAttribute('aria-pressed','false');
  tool('Assemble',()=>{td.setFocus(null);td.setExplode(0)});tool('Explode',()=>{td.setFocus(null);td.setExplode(1)});

}
