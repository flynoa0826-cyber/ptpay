// 전 화면: 탭·칩을 하나씩 눌러 글자 겹침 검출
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,120)));
 const from=+process.argv[2],to=+process.argv[3];const out={};
 const overlap=()=>p.evaluate(()=>{const T=e=>e.textContent.replace(/\u2060/g,'').trim();const root=document.querySelector('#stage .ov .ab')||document.querySelector('#stage .pg:not(.off) .scr');if(!root)return ['noroot'];
  const ps=[...root.querySelectorAll('p')].filter(e=>{if(!T(e))return false;const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return false;for(let n=e;n&&n!==root;n=n.parentNode){const s=getComputedStyle(n);if(s.visibility==='hidden'||s.display==='none'||+s.opacity<.05)return false}return true}).map(e=>({e,r:e.getBoundingClientRect()}));
  const res=[];for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const a=ps[i],b=ps[j];if(a.e.contains(b.e)||b.e.contains(a.e))continue;const w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),h=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(w<=2||h<=2)continue;const ar=Math.min(a.r.width*a.r.height,b.r.width*b.r.height);if(w*h>ar*.35){res.push(T(a.e).slice(0,14)+' × '+T(b.e).slice(0,14));if(res.length>3)return res}}
  // 화면이 비었는지
  if(ps.length<2)res.push('EMPTY');return res});
 for(let i=from;i<=to;i++){const id='P-'+String(i).padStart(3,'0');if(!require('fs').existsSync(__dirname+'/../app/'+id+'.html'))continue;const url=(process.env.B||'http://localhost:8765')+'/app/'+id+'.html';await p.goto(url);await p.waitForTimeout(600);
  if(!await p.evaluate(()=>!!document.querySelector('#stage .pg'))){console.error(id+' 건너뜀 → '+p.url());continue}/* 가입 소개는 선택 화면으로 넘어감 */
  const r0=await overlap();if(r0.length)(out[id]=out[id]||[]).push('처음: '+r0.join(' | '));
  const targets=await p.evaluate(()=>{const T=e=>e.textContent.replace(/\u2060/g,'').trim();const root=document.querySelector('#stage .ov')||document.querySelector('#stage .pg:not(.off)');const a=[];root.querySelectorAll('[data-tabs] > [data-act]').forEach(e=>a.push(e));root.querySelectorAll('[data-act]').forEach(e=>{if(e._sel&&!a.includes(e))a.push(e)});return a.filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {t:T(e).slice(0,12),x:r.left+r.width/2,y:r.top+r.height/2}}).filter(o=>o.y>0&&o.y<844).slice(0,14)});
  for(const t of targets){await p.touchscreen.tap(t.x,t.y);await p.waitForTimeout(420);const r=await overlap();if(r.length)(out[id]=out[id]||[]).push('['+t.t+'] '+r.join(' | '));const still=await p.evaluate(u=>location.pathname.split('/').pop().replace('.html','')===u,id);if(!still){await p.goto(url);await p.waitForTimeout(500)}}}
 console.log(JSON.stringify({out,errs:[...new Set(errs)]}));await b.close()})();
