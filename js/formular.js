// Odeslání formulářů na /api/odeslat bez opuštění stránky
(function(){
  document.querySelectorAll('form[data-odeslat]').forEach(function(f){
    f.addEventListener('submit',function(ev){
      ev.preventDefault();
      var b=f.querySelector('button[type=submit],button:not([type])');
      var st=f.querySelector('.f-stav');
      if(!st){st=document.createElement('p');st.className='f-stav';st.setAttribute('role','status');f.appendChild(st)}
      var d={typ:f.dataset.odeslat};
      new FormData(f).forEach(function(v,k){d[k]=v});
      var cb=f.querySelector('input[type=checkbox][required]'); d.souhlas=cb?cb.checked:false;
      if(b){b.disabled=true;b.dataset.t=b.textContent;b.textContent='Odesílám…'}
      st.textContent='';
      fetch('/api/odeslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
        .then(function(r){return r.json().catch(function(k){return{ok:false,chyba:'http-'+r.status}})})
        .then(function(j){
          if(!j.ok) throw (j.chyba||'neznamo');
          var ok=document.getElementById(f.dataset.diky||'');
          if(ok){ok.hidden=false;f.hidden=true;ok.scrollIntoView({block:'center',behavior:'smooth'})}
          else{f.outerHTML='<p class="f-diky"><b>Díky, zpráva dorazila. Ozvu se ti co nejdřív.</b></p>'}
        })
        .catch(function(k){
          st.innerHTML='Zprávu se nepodařilo odeslat. Zkus to prosím znovu, nebo mi napiš na <a href="mailto:ska-mi@seznam.cz">ska-mi@seznam.cz</a> či <a href="https://ig.me/m/skalkova.michaela" target="_blank" rel="noopener">do zpráv na Instagramu</a>.<br><small style="opacity:.7">Kód chyby: '+String(k).replace(/[<>&]/g,'')+'</small>';
          if(b){b.disabled=false;b.textContent=b.dataset.t}
        });
    });
  });
})();
