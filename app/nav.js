(function(){
  var W=360;
  function fit(){var w=Math.min(document.documentElement.clientWidth||window.innerWidth,430);document.body.style.zoom=w/W;}
  fit();window.addEventListener('resize',fit);
  document.addEventListener('click',function(e){
    var el=e.target.closest('[data-go],[data-back]');if(!el)return;
    if(el.hasAttribute('data-back')){if(history.length>1)history.back();else location.href='P-007.html';return;}
    location.href=el.getAttribute('data-go')+'.html';
  });
  if(document.body.getAttribute('data-screen')==='P-001')setTimeout(function(){location.href='P-002.html';},1500);
})();
