/* Picks the look before first paint (a plain script in <head>, not a module), so the page never flickers:
   "studio" (Estrada Designs, the default) or "classic" (Teardowns), remembered per browser. */
(function(){var classic=false;try{classic=localStorage.getItem('teardown-version')==='classic'}catch(e){}
  if(!classic)document.documentElement.classList.add('studio')})();
