const {chromium}=require('playwright');const U=process.argv[2]||(process.env.B||'http://localhost:8765')+'/app/';(async()=>{const b=await chromium.launch();let bad=0;
const run=async(name,path,want)=>{const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await c.newPage();p.on('pageerror',e=>console.log(name,'오류',e.message));const cd=await c.newCDPSession(p);const o=[];let last='';
const id=async n=>{last=await p.evaluate(()=>{const P=[...document.querySelectorAll('.pg:not(.off)')].pop();return P?location.pathname.split('/').pop().replace('.html',''):'빈 화면'});const t=await p.evaluate(()=>{const v=[...document.querySelectorAll('.pg:not(.off)')];return v.length+'장 '+[...(v.pop()||document.body).querySelectorAll('p')].slice(0,3).map(e=>e.textContent.replace(/\u2060/g,'').slice(0,12)).join('/')+' '+JSON.stringify(history.state)});o.push(n+' → '+last+' '+t)};
const swipe=async(x0,mid)=>{const T=(type,x)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:330}]});await T('touchStart',x0);for(let i=1;i<=14;i++){await T('touchMove',x0+i*22);await p.waitForTimeout(14);if(mid&&i===8)await p.evaluate(()=>history.back())}await T('touchEnd');await p.waitForTimeout(1300)};
for(const s of path){if(s==='<')await swipe(6);else if(s==='<<')await swipe(6,1);else if(s==='뒤로')await p.goBack().then(()=>p.waitForTimeout(900));else if(s==='새로고침'){await p.reload();await p.waitForTimeout(1200)}else if(s.startsWith('P-')){await p.goto(U+s+'.html');await p.waitForTimeout(1100)}
else{const k=s.slice(1);const e=p.locator('.pg:not(.off) [data-go="'+k+'"]').last();if(await e.count()&&s[0]==='>'){await e.scrollIntoViewIfNeeded();const r=await e.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)}else await p.evaluate(k=>{const e=document.createElement('div');e.setAttribute('data-go',k);e.style.cssText='position:absolute;left:0;top:0;width:9px;height:9px';const P=[...document.querySelectorAll('.pg:not(.off)')].pop();P.appendChild(e);e.click();e.remove()},k);await p.waitForTimeout(1100)}
await id(s)}
const ok=last===want;if(!ok)bad++;console.log((ok?'○ ':'✕ ')+name+' (기대 '+want+', 실제 '+last+')'+(ok&&!process.env.V?'':'\n    '+o.join('\n    ')));await c.close()};
const J=['P-003','+P-004','+P-005','+P-084','+P-085'];
await Promise.all([
run('가입→메인→전체→충전→밀기',[...J,'>P-007','>P-009','>P-013','<'],'P-009'),
run('가입→메인→전체→충전→밀기(겹침)',[...J,'>P-007','>P-009','>P-013','<<'],'P-009'),
run('가입→충전→메인→전체→충전→밀기',[...J,'>P-013','+P-007','>P-009','>P-013','<'],'P-009'),
run('가입→충전→메인→전체→충전→밀기(겹침)',[...J,'>P-013','+P-007','>P-009','>P-013','<<'],'P-009'),
run('가입→메인에서 밀기',[...J,'>P-007','<'],'P-007'),
run('전체→포인트 완료→밀기',['P-007','>P-009','+P-031','+P-032','+P-033','<'],'P-009'),run('완료→메인→밀기',['P-007','+P-034','+P-035','+P-036','+P-007','<'],'P-007'),run('완료 후 새로고침→밀기',['P-007','+P-034','+P-035','+P-036','새로고침','<'],'P-007'),run('충전 완료→이용 내역→밀기',['P-007','+P-013','+P-011','+P-022','<'],'P-011'),run('완료 뒤 앞으로 다시 이동',['P-007','+P-034','+P-035','+P-036','<','+P-034','+P-035','<'],'P-034'),
run('가입→메인→새로고침→밀기',[...J,'>P-007','새로고침','<'],'P-007'),
run('가입→메인→전체→충전→새로고침→밀기',[...J,'>P-007','>P-009','>P-013','새로고침','<'],'P-009'),
run('가입→메인→전체→충전→밀기 두 번',[...J,'>P-007','>P-009','>P-013','<','<'],'P-009'),
run('메인→충전→밀기',['P-007','>P-013','<'],'P-007'),
run('가입 중 밀기',['P-003','+P-004','<'],'P-003'),run('메인→송금 완료→밀기',['P-007','+P-015','+P-019','+P-020','+P-021','<'],'P-007'),run('메인→QR 완료→밀기',['P-007','+P-024','+P-025','<'],'P-007'),run('메인→출금 완료→밀기',['P-007','+P-034','+P-035','+P-036','<'],'P-007'),run('로그아웃→밀기',['P-007','+P-073','+P-074','+P-006','<'],'P-006'),run('로그아웃→메인→밀기',['P-007','+P-073','+P-006','+P-007','<'],'P-007'),run('밀기 겹침(일반)',['P-007','+P-073','+P-074','<<'],'P-073')]);console.log('문제',bad);await b.close()})()
