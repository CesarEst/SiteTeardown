/* Studio theme ("Estrada Designs") vs Classic, plus the Technical CAD view.
   The look itself is applied before first paint by theme.js; this adds the nav controls. */
export const classic=()=>!document.documentElement.classList.contains('studio');

function localStorageSafeClassic(){try{return localStorage.getItem('teardown-version')==='classic'}catch{return false}}
export function studio(td){
  const nav=document.querySelector('.nav'),root=document.documentElement;
  const button=text=>{const b=document.createElement('button');b.type='button';b.className='b nav-b';b.textContent=text;nav.append(b);return b};

  const swap=button(classic()?'Switch to New':'Switch to Classic');
  swap.addEventListener('click',()=>{try{localStorage.setItem('teardown-version',classic()?'new':'classic')}catch(e){}if(localStorageSafeClassic() && /\/guitar(?:\.html)?\/?$/.test(location.pathname))location.href='index.html';else location.reload()});
  if(classic())return;

  td.rn.toneMappingExposure=1.15;
  const cad=button('Technical CAD');cad.setAttribute('aria-pressed','false');let on=false;try{on=localStorage.getItem('teardown-cad')==='true'}catch{}
  const apply=()=>{cad.setAttribute('aria-pressed',String(on));cad.textContent=on?'Photorealistic':'Technical CAD';
    root.classList.toggle('cad',on);
    // wireframe is a draw mode, so no material recompile (needsUpdate) is needed
    for(const p of Object.values(td.parts))for(const m of p.mats)if('wireframe' in m)m.wireframe=on};
  cad.addEventListener('click',()=>{on=!on;try{localStorage.setItem('teardown-cad',String(on))}catch{}apply()});apply();
}
