const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch({args:['--no-sandbox']});
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await c.newPage();
  const from=+process.argv[2],to=+process.argv[3];const out={};
  for(let i=from;i<=to;i++){const id='P-'+String(i).padStart(3,'0');if(!require('fs').existsSync(__dirname+'/../app/'+id+'.html'))continue;
    await p.goto((process.env.B||'http://localhost:8765')+'/app/'+id+'.html');await p.waitForTimeout(550);
    const r=await p.evaluate(()=>{
      const T=e=>(e.textContent||'').replace(/\u2060/g,'').trim().slice(0,24),px=(e,k)=>parseFloat(e.style[k])||0;
      const SEL='[data-go],[data-back],[data-act],[data-key]';
      const live=e=>e.closest(SEL)||e.querySelector(SEL+',.fld,.sw')||e.classList.contains('fld');
      const ov=document.querySelector('#stage .ov');const root=ov||document.querySelector('#stage .pg');
      const res=[];const seen=new Set();
      const add=(kind,e)=>{if(live(e)||seen.has(e))return;for(const s of seen)if(s.contains(e)||e.contains(s))return;seen.add(e);res.push(kind+':'+T(e))};
      root.querySelectorAll('div,i').forEach(e=>{
        if(!e.getClientRects().length)return;const w=px(e,'width'),h=px(e,'height'),br=parseFloat(e.style.borderRadius)||0,bg=e.style.background||'',sh=e.style.boxShadow||'';
        const hasP=e.tagName==='DIV'&&e.querySelector('p');const np=hasP?e.querySelectorAll('p').length:0;
        const filled=/rgb\(/.test(bg)&&!/rgb\(255, 255, 255\)|rgba\(0, 0, 0, 0\)/.test(bg)||/gradient/.test(bg);
        if(hasP&&h>=28&&h<=56&&w>=40&&w<=340&&br>=4&&(/inset/.test(sh)||filled)&&np<=2&&!e.querySelector(':scope div div div'))add('BTN',e);
        if(e.tagName==='I'&&w>=8&&w<=24&&h>=8&&h<=24&&/url\(/.test(bg)){const par=e.parentNode;const pw=px(par,'width');if(pw>=200&&px(e,'left')>pw*0.85&&par.querySelector('p')&&px(par,'height')>=36&&px(par,'height')<=130)add('ROW',par)}
        if(hasP&&w>=56&&w<=120&&h>=56&&h<=130&&br>=8&&(filled||/inset|rgba/.test(sh))&&np<=2&&e.querySelector('i,div'))add('TILE',e);
        if(hasP&&w>=280&&h>=60&&h<=200&&br>=12&&(/gradient|url\(/.test(bg)||/rgb\(28, 35, 64\)/.test(bg)))add('BANNER',e);
      });
      root.querySelectorAll('p').forEach(p=>{const t=T(p);if(/^(전체보기|더보기|자세히|자세히 보기|변경|삭제|복사|수정|다시 받기|재전송|인증번호 재전송|초기화|전체 삭제|모두 읽음)$/.test(t))add('LINK',p.parentNode===root?p:p)});
      root.querySelectorAll('[data-tabs]').forEach(g=>{[...g.children].forEach(k=>{if(k.querySelector('p')&&!k.closest('[data-go],[data-act]')&&!k.querySelector('[data-go]'))res.push('TAB:'+T(k))})});
      // header right icons / standalone icons
      root.querySelectorAll('.pg-t i').forEach(i=>{if(!live(i)&&px(i,'left')>250)res.push('HDR-ICON')});
      // search height mismatch
      const mm=[];root.querySelectorAll('.fld').forEach(f=>{const box=f.parentNode,par=box.parentNode;[...par.children].forEach(s=>{if(s===box||s.tagName!=='DIV')return;if(Math.abs(px(s,'top')-px(box,'top'))<=10&&px(s,'left')>=px(box,'left')+px(box,'width')&&px(s,'width')<=120&&Math.abs(px(s,'height')-px(box,'height'))>0.5)mm.push('H '+px(box,'height')+' vs '+px(s,'height')+' '+T(s))})});
      return res.concat(mm.map(x=>'MISMATCH:'+x))});
    if(r.length)out[id]=r;}
  console.log(JSON.stringify(out));await b.close();
})();
