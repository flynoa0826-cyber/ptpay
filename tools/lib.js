const {chromium}=require('playwright');
exports.open=async function(path,vp){
  const b=await chromium.launch({args:['--no-sandbox']});
  const c=await b.newContext({viewport:vp||{width:390,height:844},deviceScaleFactor:1.5,hasTouch:true,isMobile:true});
  const p=await c.newPage();const errs=[];
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
  await p.goto((process.env.B||'http://localhost:8765')+'/app/'+path+'.html');await p.waitForTimeout(500);
  p.errs=errs;p.b=b;
  p.shot=async n=>{await p.screenshot({path:''+require('os').tmpdir()+'/'+n+'.png'})};
  p.tapText=async (t,nth)=>{const r=await p.evaluate(([t,nth])=>{const ps=[...document.querySelectorAll('#stage .pg:not(.off) p')].filter(e=>e.textContent.replace(/\u2060/g,'').trim()===t&&e.getClientRects().length);if(!ps.length)return null;const e=nth==null?ps[ps.length-1]:ps[nth];const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]},[t,nth]);if(!r)throw new Error('no text '+t);await p.touchscreen.tap(r[0],r[1]);};
  p.cur=async()=>p.evaluate(()=>PTPAY.top().id+' @'+location.pathname.split('/').pop()+' bal='+PTPAY.state().bal);
  return p;
};
