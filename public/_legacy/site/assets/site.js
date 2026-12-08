/* VoltGuard shared behaviour: mobile menu, kit menu (inner pages only), media slots, accordions are native <details>. */
(function(){
  var mb=document.getElementById('mnavBtn'),mn=document.getElementById('mnav'),mx=document.getElementById('mnavX');
  function setM(o){if(!mn)return;mn.classList.toggle('open',o);if(mb)mb.setAttribute('aria-expanded',o);if(o){var a=mn.querySelector('a');a&&a.focus()}else if(mb)mb.focus()}
  if(mb&&mn){mb.addEventListener('click',function(){setM(!mn.classList.contains('open'))});mx&&mx.addEventListener('click',function(){setM(false)});
    mn.addEventListener('click',function(e){if(e.target.closest('a'))mn.classList.remove('open')});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&mn.classList.contains('open'))setM(false)})}
  /* kit menu: the homepage already has its own handler, so only run on inner pages */
  if(document.body.classList.contains('inner')){
    var btn=document.getElementById('kitBtn'),menu=document.getElementById('kitMenu');
    if(btn&&menu){
      var set=function(o){menu.classList.toggle('open',o);btn.setAttribute('aria-expanded',o)};
      btn.addEventListener('click',function(e){e.stopPropagation();set(!menu.classList.contains('open'))});
      document.addEventListener('click',function(e){if(!menu.contains(e.target))set(false)});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'){set(false);btn.focus()}});
    }
  }
  /* media slots: if the real file loads, hide the placeholder label */
  document.querySelectorAll('.media[data-src]').forEach(function(m){
    var src=m.getAttribute('data-src'),isV=/\.(mp4|webm)$/i.test(src),el=document.createElement(isV?'video':'img');
    if(isV){el.controls=true;el.preload='metadata';el.playsInline=true;el.setAttribute('aria-label',m.getAttribute('data-alt')||'')}else{el.alt=m.getAttribute('data-alt')||'';el.loading='lazy';el.decoding='async'}
    el.addEventListener(isV?'loadedmetadata':'load',function(){m.classList.add('has');m.querySelectorAll('.ph-l').forEach(function(x){x.remove()})});
    el.addEventListener('error',function(){el.remove()});
    m.appendChild(el);el.src=src;
  });
})();
