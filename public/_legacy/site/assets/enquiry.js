(function(){
  var f=document.getElementById('enqForm'); if(!f) return;
  var type=f.elements.type, res=document.getElementById('formResult');
  function sync(){document.querySelectorAll('#enqForm [data-for]').forEach(function(d){d.hidden=d.getAttribute('data-for').split(' ').indexOf(type.value)<0})}
  var q=new URLSearchParams(location.search); if(q.get('type')&&[].some.call(type.options,function(o){return o.value===q.get('type')})) type.value=q.get('type');
  if(q.get('kit')&&f.elements.kit) f.elements.kit.value=q.get('kit');
  type.addEventListener('change',sync); sync();
  document.querySelectorAll('[data-pick]').forEach(function(a){a.addEventListener('click',function(){type.value=a.getAttribute('data-pick');sync()})});
  function bad(el,on){var p=el.closest('.f'); if(p) p.classList.toggle('bad',on)}
  f.addEventListener('submit',function(e){
    e.preventDefault(); res.textContent=''; var ok=true;
    ['name','message'].forEach(function(n){var v=!f.elements[n].value.trim();bad(f.elements[n],v);if(v)ok=false});
    var em=f.elements.email, ev=!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value); bad(em,ev); if(ev) ok=false;
    var c=f.elements.consent; bad(c,!c.checked); if(!c.checked) ok=false;
    if(!ok){var first=f.querySelector('.bad input,.bad select,.bad textarea'); first&&first.focus(); return}
    if(f.elements.website.value) return; /* honeypot */
    var payload={}; new FormData(f).forEach(function(v,k){if(k!=='website')payload[k]=v});
    var btn=f.querySelector('button[type=submit],[type=submit]'); if(btn) btn.disabled=true;
    window.VGApi.submitEnquiry(payload).then(function(){res.textContent='Thank you. Your enquiry has been received and the team will reply by email.'; f.reset(); sync();}).catch(function(){
      res.textContent='Sorry, your enquiry could not be sent. Please check your connection and try again.';
    }).then(function(){ if(btn) btn.disabled=false; });
  });
})();
