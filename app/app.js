/* Payotter 모바일 웹 — 화면 엔진
   화면 전환 · 누름 반응 · 팝업/시트 · 키패드 입력 · 탭/칩/스위치 · 가로 목록 · 잔액 상태 */
(function(){
'use strict';
var D=document,W=360,EXT=/\.html$/.test(location.pathname)?'.html':'';
var ROOT={'P-007':1,'P-063':1,'P-023':1,'P-026':1,'P-069':1,'P-009':1};
var EASE='cubic-bezier(.22,.82,.25,1)';
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var stage,stack=[],idx=0,busy=0,cache={},roots={},pend=null,SCR={},anims=[],swiped=0;
/* REV: 상태가 바뀔 때마다 1씩 늘어남. LIVE: 바뀌면 새로 그리는 목록 화면. NOTE: 다음 화면에 띄울 안내. Q: 이용내역 조회 조건 */
var REV=1,LIVE={},NOTE=null,Q=null,QN=0;
function bump(){REV++;save()}

/* ───── 도구 ───── */
function el(t,c){var e=D.createElement(t);if(c)e.className=c;return e}
function $$(s,r){return [].slice.call((r||D).querySelectorAll(s))}
function px(e,k){return parseFloat(e.style[k])||0}
function txt(e){return (e.textContent||'').replace(/\u2060/g,'').trim()}
function fmt(n){return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function num(s){return parseInt(String(s).replace(/[^\d]/g,''),10)||0}
function Z(){return stage.clientWidth/W}
function p2(n){return n<10?'0'+n:''+n}
/* 예시 거래·출석이 모두 2026년 12월 기준이라, 2027년이 되면 오늘 날짜를 2026.12.31로 멈춤 (시각은 그대로) */
function nowD(){var d=new Date();return d.getFullYear()>2026?new Date(2026,11,31,d.getHours(),d.getMinutes(),d.getSeconds()):d}
function nowStr(){var d=nowD();return d.getFullYear()+'.'+p2(d.getMonth()+1)+'.'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())}
function ref(e){return e.closest('.pg-z,.ov-z')}
function mw(e){var r=ref(e);if(!r)return 0;var rw=r.getBoundingClientRect().width;return rw?e.getBoundingClientRect().width*W/rw:0}
function mh(e){var r=ref(e);if(!r)return 0;var rw=r.getBoundingClientRect().width;return rw?e.getBoundingClientRect().height*W/rw:0}
function wOf(e){return e.tagName==='P'&&!/px$/.test(e.style.width)?mw(e):px(e,'width')}
function hOf(e){return /px$/.test(e.style.height)?px(e,'height'):mh(e)}
function anim(e,kf,o){
  o=o||{};var a=e.animate(kf,{duration:RM?1:(o.duration||340),easing:o.easing||EASE,delay:RM?0:(o.delay||0),fill:'both'});
  anims.push(a);
  return new Promise(function(res){var f=function(){var i=anims.indexOf(a);if(i>=0)anims.splice(i,1);try{if(o.keep)a.commitStyles();}catch(e){}try{a.cancel()}catch(e){}res()};a.onfinish=f;a.oncancel=function(){res()}});
}
/* 끝난 절차는 뒤로 돌아가지 않음: CLR은 앞 화면을 모두, FIN은 메인·탭 화면 다음부터 지우고 들어감 */
/* 인트로(P-001) 사용 여부. 다시 켤 때는 CLAUDE.md의 '인트로' 항목을 봄 */
var INTRO=false;
var CLR={'P-001':1,'P-002':!INTRO,'P-006':1,'P-085':1},FIN={'P-011':1,'P-021':1,'P-025':1,'P-029':1,'P-033':1,'P-036':1,'P-043':'P-042','P-149':1},hop=null,sbCut=null,edgeT=0;
function hopTo(id,cur){
  if(!idx)return -1;if(CLR[id])return 0;var j;
  if(ROOT[id]){for(j=0;j<idx;j++)if(stack[j]&&!stack[j].ov&&ROOT[stack[j].id])return -1;return ROOT[cur.id]&&!cur.ov?-1:0}
  if(!FIN[id]||(FIN[id]!==1&&hostOf(cur).id!==FIN[id]))return -1;
  for(j=idx-1;j>=0;j--){if(!stack[j])return -1;if(!stack[j].ov&&ROOT[stack[j].id])return j+1}
  return 0;
}
function hopLand(){
  var h=hop,cur=top(),from=hostOf(cur),dead=stack.slice(h.i),P=h.P;hop=null;
  if(cur.ov)closeOv(cur);stack.length=h.i;idx=h.i;stack[idx]=P;history.replaceState(st(P.id),'',P.id+EXT);
  stage.appendChild(P.el);reveal(P);mount(P);try{hydrate(P)}catch(e){}
  (ROOT[P.id]||CLR[P.id]?fade(from,P):push(from,P)).then(function(){dead.forEach(function(d){if(d&&!d.ov&&d!==P)kill(d)});if(from!==P&&dead.indexOf(from)<0)hide(from);shown(P);done()});
}
function finishAnims(){anims.slice().forEach(function(a){try{a.finish()}catch(e){}})}
function shake(e){if(e)e.animate([{transform:'translateX(0)'},{transform:'translateX(-7px)'},{transform:'translateX(6px)'},{transform:'translateX(-4px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:340,easing:'ease-out'});buzz(18)}
function copy(s){try{var c=navigator.clipboard&&navigator.clipboard.writeText(s);if(c)c.catch(function(){})}catch(e){}}
function buzz(ms){try{if(navigator.vibrate&&(!navigator.userActivation||navigator.userActivation.hasBeenActive))navigator.vibrate(ms)}catch(e){}}
function later(P,fn,ms){var t=setTimeout(fn,ms);(P.tm=P.tm||[]).push(t);return t}

/* ───── 상태(잔액·거래) ───── */
var KEY='ptpay.state.v2',S=load();
function fresh(){return {bal:128500,hide:false,att:false,tx:null,log:[],sw:{}}}
function load(){try{var v=JSON.parse(localStorage.getItem(KEY));if(v&&typeof v.bal==='number')return v}catch(e){}return fresh()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
var FLOW={},DEF={charge:{amt:50000,sign:1,label:'충전'},send:{amt:30000,sign:-1,label:'송금'},withdraw:{amt:30000,sign:-1,label:'출금'},pay:{amt:3600,sign:-1,label:'결제'},point:{amt:1000,sign:1,label:'포인트 전환'}};
[['charge','P-013 P-015 P-011'],['send','P-018 P-019 P-020 P-021'],['withdraw','P-034 P-035 P-036'],['pay','P-024 P-025'],['point','P-032 P-033']].forEach(function(r){r[1].split(' ').forEach(function(id){FLOW[id]=r[0]})});
var COMMIT={'P-011':'charge','P-021':'send','P-149':'send','P-036':'withdraw','P-025':'pay','P-033':'point'};
/* 연결 계좌 잔액: 충전하면 줄고 출금하면 늘어남 */
var ACCB={'하나은행':1240000,'국민은행':680000,'신한은행':320000};
function accBal(b){return S.accb&&S.accb[b]!=null?S.accb[b]:ACCB[b]==null?ACCB['하나은행']:ACCB[b]}
function bankOf(P){var r='';$$('p',P.scr).some(function(p){var t=txt(p);return Object.keys(BK).some(function(k){if(t.indexOf(k+' ')===0){r=k;return true}})});return r||'하나은행'}
/* 2026년 12월 사용·충전: 기존 회원은 예시 금액, 새 회원은 0원부터 */
function usedN(){return S.nw?S.used||0:S.used||86400}
function chgN(){return S.nw?S.charged||0:S.charged||150000}
function tx(flow){if(!S.tx||S.tx.flow!==flow||S.tx.done){S.tx={flow:flow,amt:0}}return S.tx}
function commit(flow){
  var d=DEF[flow],t=S.tx;if(!t||t.flow!==flow){t=S.tx={flow:flow,amt:d.amt}}
  if(t.done)return;if(!t.amt)t.amt=d.amt;if(flow==='pay')t.amt=5600-(S.disc==null?2000:S.disc);
  S.bal=Math.max(0,S.bal+d.sign*t.amt);var pk=flow==='point'?ptk():'';if(pk){S.pts=S.pts||{};S.pts[pk]=Math.max(0,ptHave(pk)-t.amt)}if(flow==='charge'||flow==='withdraw'){var bk=t.bank||'하나은행';S.accb=S.accb||{};S.accb[bk]=Math.max(0,accBal(bk)-d.sign*t.amt)}t.done=1;t.after=S.bal;t.at=nowStr();
  if(flow==='charge')S.charged=chgN()+t.amt;else if(flow==='pay')S.used=usedN()+t.amt;
  var to=t.to||(flow==='send'?{name:'이서연',sub:'010-****-1234'}:null);S.log.unshift({f:flow,amt:t.amt,at:t.at,to:pk?PT[pk].n:to?to.name:'',sub:to?to.sub:'',bg:to&&to.bg||'',bank:t.bank||'',pk:pk,after:S.bal});S.log=S.log.slice(0,100);bump();
}

/* ───── 글자 바꾸기 + 주변 자리 맞춤 ───── */
function reflow(e,d,depth){
  depth=depth||0;var par=e.parentNode;if(!par||!par.style||depth>3||Math.abs(d)<.3)return;
  if(par.classList.contains('scr')||par.classList.contains('ab'))return;
  var L=px(e,'left'),Wn=wOf(e),oldR=L+Wn-d,T=px(e,'top'),H=hOf(e)||16;
  var kids=[].slice.call(par.children).filter(function(k){return k!==e&&k.style&&!k.classList.contains('kf')});
  var row=kids.filter(function(k){var t=px(k,'top'),h=hOf(k)||16;return t<T+H&&t+h>T}).sort(function(a,b){return px(a,'left')-px(b,'left')});
  var edge=oldR,moved=[];
  row.forEach(function(k){var l=px(k,'left');if(l>=oldR-1&&l-edge<=18){moved.push(k);edge=l+wOf(k)}});
  var minL=L,maxR=oldR;kids.forEach(function(k){var l=px(k,'left');minL=Math.min(minL,l);maxR=Math.max(maxR,l+wOf(k))});
  var pw=px(par,'width'),hug=/px$/.test(par.style.width)&&minL<=1&&Math.abs(maxR-pw)<=2&&Math.max(oldR,edge)>=maxR-1;
  moved.forEach(function(k){k.style.left=(px(k,'left')+d)+'px'});
  if(hug){par.style.width=(pw+d)+'px';reflow(par,d,depth+1);return}
  if(!moved.length&&L>1){
    if(Math.abs(oldR-pw)<=2)e.style.left=(L-d)+'px';
    else if(Math.abs((L+oldR)/2-pw/2)<=2)e.style.left=(L-d/2)+'px';
  }
}
function mutate(p,fn){if(!p){fn();return}var w0=wOf(p);fn();var w1=wOf(p);if(w0&&w1&&Math.abs(w1-w0)>.3)reflow(p,w1-w0)}
function setText(p,s){if(!p||txt(p)===s)return;mutate(p,function(){var n=p.firstChild;if(p.childNodes.length===1&&n.nodeType===3)n.nodeValue=s;else p.textContent=s})}
function findP(root,re,min){var r=null;$$('p',root).some(function(p){if(re.test(txt(p))&&(!min||px(p,'fontSize')>=min)){r=p;return true}});return r}
function grow(node,dh){
  var n=node;
  while(n&&n.style&&!n.classList.contains('scr')&&!n.classList.contains('ab')){
    var par=n.parentNode,b=px(n,'top')+px(n,'height');n.style.height=(px(n,'height')+dh)+'px';
    [].forEach.call(par.children,function(s){if(s!==n&&s.style&&px(s,'top')>=b-1)s.style.top=(px(s,'top')+dh)+'px'});n=par;
  }
  if(n&&n.style)n.style.height=(px(n,'height')+dh)+'px';
}

/* 화면 글자 ↔ 상태 연결 */
var ACC={'하나은행 3107':'하나은행 391-******-33107','국민은행 3756':'국민은행 482102-**-***756','신한은행 5126':'신한은행 110-***-**5126'};
var BR=[['하나은행 ***-1234','하나은행 ***-4821'],['하나은행 1234','하나은행 3107'],['국민은행 5678','국민은행 3756'],['신한은행 9012','신한은행 5126'],['끝자리 1234','끝자리 3107'],['끝자리 5678','끝자리 3756'],['끝자리 9012','끝자리 5126'],['제휴 포인트 A','SSG MONEY'],['제휴 포인트 B','NPAY 포인트'],['제휴 마일리지 C','대한항공 마일리지'],['모아편의점','GS25'],['카페 아메리카노 할인 쿠폰','스타벅스 아메리카노 할인 쿠폰'],['제휴 카페 전 매장','스타벅스 전 매장'],['편의점 할인 쿠폰','GS25 할인 쿠폰'],['편의점 1,000원 할인','GS25 1,000원 할인'],['카페 쿠폰 12종','카페 쿠폰 12종']];
function tokenize(P){
  var f=P.flow,d=DEF[f],T=[['128,500','bal']];
  /* 같은 금액이 우연히 다른 뜻으로 쓰인 화면(경조사 150,000원 등)에 섞이지 않게, 값마다 쓰는 화면을 정해 둠 */
  if(/^P-(007|069|097|170)$/.test(P.id))T.push(['86,400','used']);
  if(P.id==='P-069')T.push(['150,000','charged']);
  if(/^P-(007|170)$/.test(P.id))T.push(['38,200','food'],['12,300','dif'],['적게 사용','few'],['원 감소','dn'],['44%','c0'],['25%','c1'],['21%','c2'],['10%','c3']);
  if(P.id==='P-170')T.push(['총 28건','n28'],['9건','n9'],['17,000','gs'],['식비 · 5회','gn']);
  if(d){T.push([fmt(d.amt),'amt'],[fmt(128500+d.sign*d.amt),'after']);if(f==='send')T.push(['이서연','name'],['010-****-1234','sub'])}
  if(f==='point'&&!P.made)T.push(['12,000','pt'],['SSG MONEY','ptn']);
  if(f==='pay')T.push(['-2,000','disc']);
  BR.forEach(function(b,i){T.push([b[0],'br'+i])});
  var LT=/^P-(031|032|106)$/.test(P.id);
  P.tp=[];
  var w=D.createTreeWalker(P.el,NodeFilter.SHOW_TEXT,null),n;
  while((n=w.nextNode())){
    var p=n.parentNode.closest('p');if(!p||p._ctl)continue;
    var s=n.nodeValue.replace(/\u2060/g,''),t=s;
    if(LT&&/^[ABC]$/.test(s.trim())&&px(p,'fontSize')>=14)t='{L'+s.trim()+'}';else if(f==='point'&&s.trim()==='S'&&px(p,'fontSize')>=14)t='{LA}';
    T.forEach(function(k){
      var i=0,key=k[0],isNum=/^[\d,]+$/.test(key);
      while((i=t.indexOf(key,i))>=0){
        var a=t.charAt(i-1),b=t.charAt(i+key.length);
        if(isNum&&(/[\d,.]/.test(a)||/[\d,]/.test(b)||(a==='-'&&k[1]!=='bal'))){i+=key.length;continue}
        t=t.slice(0,i)+'{'+k[1]+'}'+t.slice(i+key.length);i+=k[1].length+2;
      }
    });
    if(d&&COMMIT[P.id])t=t.replace(/20\d\d\.\d\d\.\d\d \d\d:\d\d/,'{now}');
    if(t!==s)P.tp.push({n:n,p:p,t:t});
  }
}
function payLog(){return (S.log||[]).filter(function(e){return e.f==='pay'})}
function values(P){
  var f=P.flow,d=DEF[f],t=S.tx&&S.tx.flow===f?S.tx:null,v={bal:fmt(S.bal),acb:fmt(accBal('하나은행')),used:fmt(usedN()),charged:fmt(chgN()),LA:'S',LB:'N',LC:'K'};BR.forEach(function(b,i){v['br'+i]=b[1]});
  if(S.nw){v.tot=fmt(S.bal+fxSum()+savSum()+ptSum());v.fxw=fmt(fxSum());v.svw=fmt(savSum());v.ptw=fmt(ptSum());v.ben=fmt(1000+10*(S.attN||0))}
  var U=usedN(),ex=U-86400,pn=payLog().length,F=38200+ex,df=98700-U;v.food=fmt(F);v.dif=fmt(Math.abs(df));v.few=df>=0?'적게 사용':'더 사용';v.dn=df>=0?'원 감소':'원 증가';
  [F,21500,17900,8800].forEach(function(a,i){v['c'+i]=(ex?Math.round(a/U*100):[44,25,21,10][i])+'%'});v.n28='총 '+(28+pn)+'건';v.n9=(9+pn)+'건';v.gs=fmt(17000+ex);v.gn='식비 · '+(5+pn)+'회';
  if(d){var a=(t&&t.amt)||d.amt;if(f==='pay'){var dc=S.disc==null?2000:S.disc;a=5600-dc;v.disc='-'+fmt(dc)}v.amt=fmt(a);v.after=fmt(t&&t.done?t.after:Math.max(0,S.bal+d.sign*a));
    var to=(t&&t.to)||{name:'이서연',sub:'010-****-1234'};v.name=to.name;v.sub=to.sub;v.now=(t&&t.at)||nowStr();v.pt=fmt(ptHave(ptk()));v.ptn=PT[ptk()].n;if(f==='point'){v.LA=ptk();BR.forEach(function(b,i){if(b[1]==='SSG MONEY')v['br'+i]=PT[ptk()].n})}}
  return v;
}
/* 글자가 길어져 상자 밖으로 나가거나 옆 요소와 겹치는지 */
function crowded(p){
  for(var n=p,d=0;n&&d<4;n=n.parentNode,d++){
    var par=n.parentNode;if(!par||!par.style||par.classList.contains('scr')||par.classList.contains('ab'))break;
    var l=px(n,'left'),r=l+wOf(n),pw=px(par,'width'),t=px(n,'top'),h=hOf(n)||16;
    if(/px$/.test(par.style.width)&&(r>pw+1||l<-1||[].some.call(par.children,function(s){return s.style&&!s.classList.contains('kf')&&px(s,'left')+wOf(s)>pw+1})))return true;
    var hit=[].some.call(par.children,function(s){if(s===n||!s.style||s.classList.contains('kf'))return false;var sl=px(s,'left'),sr=sl+wOf(s),st=px(s,'top'),sh=hOf(s)||16;return st<t+h-2&&st+sh>t+2&&sl<r+3&&sr>l-3});
    if(hit)return true;
  }
  return false;
}
/* 긴 글자를 넣어 보기 전 자리. 맞지 않으면 그대로 되돌림 */
function snapRow(p){var L=[];for(var n=p,d=0;n&&n.style&&d<6&&!n.classList.contains('scr')&&!n.classList.contains('ab');n=n.parentNode,d++)[].forEach.call(n.parentNode.children,function(k){if(k.style)L.push([k,k.style.left,k.style.width])});return function(){L.forEach(function(o){o[0].style.left=o[1];o[0].style.width=o[2]})}}
function hydrate(P){
  if(!P.tp)tokenize(P);var v=values(P);
  if(P.flow==='send'&&S.tx&&S.tx.flow==='send'&&S.tx.to&&S.tx.to.ini){$$('div',P.scr).forEach(function(d){var p=d.children[0];if(d.children.length===1&&p.tagName==='P'&&px(d,'width')===px(d,'height')&&px(d,'width')>=36&&px(d,'width')<=56&&txt(p).length===1&&/[가-힣]/.test(txt(p))){p.textContent=S.tx.to.ini;if(S.tx.to.bg)d.style.background=S.tx.to.bg}})}
  setTimeout(function(){bankView(P);try{assetView(P)}catch(e){console.error(e)}},0);
  P.tp.forEach(function(o){
    if(o.hold)return;
    var s=o.t.replace(/\{(\w+)\}/g,function(m,k){return v[k]!=null?v[k]:m});
    if(P.flow==='point'&&ptk()==='K')s=s.replace(/([\d,]+)P/g,'$1마일');
    if(o.mask&&S.hide)s='•••••••';
    if(o.acc==null){o.acc=0;for(var k in ACC)if(s===k)o.acc=1;if(o.acc){for(var a=o.p.parentNode;a&&a.style&&!a.classList.contains('scr')&&!a.classList.contains('ab');a=a.parentNode){var ah=px(a,'height');if(px(a,'width')>=300&&ah>=56&&ah<=76&&$$('i,div',a).some(function(x){var w=px(x,'width');return w>=18&&w<=26&&Math.abs(w-px(x,'height'))<1&&!x.children.length&&absLeft(x,a)>px(a,'width')*.8})){o.acc=2;break}}}}
    if(o.acc===1){var long=ACC[s];if(long){var snap=snapRow(o.p),old=o.n.nodeValue;if(old!==long)mutate(o.p,function(){o.n.nodeValue=long});if(!crowded(o.p))return;o.acc=2;o.n.nodeValue=old;snap()}}
    if(o.n.nodeValue!==s)mutate(o.p,function(){o.n.nodeValue=s});
  });
}

/* ───── 화면 만들기 ───── */
/* 사이트를 열어 둔 사이 새 버전이 배포되면, 새 화면과 예전 코드가 섞이지 않게 페이지를 새로 엶 */
var VER=(/v=(\d+)/.exec((D.querySelector('script[src*="app.js"]')||{}).src||'')||[])[1];
/* 새 회원(S.nw)에게는 같은 번호의 새 회원용 화면(P-xxxn.html)을 보여 줌 */
var NWV={'P-007':1,'P-008':1,'P-063':1,'P-066':1,'P-069':1,'P-170':1};
function fileOf(id){return S.nw&&NWV[id]?id+'n':id}
/* 계좌 선택(P-014·164): 실제 연결한 계좌만큼 줄을 만듦 */
function acctRows(id,scr){
  if(id!=='P-014'&&id!=='P-164')return scr;var ps=$$('p',scr).filter(function(p){return /^(하나|국민|신한)은행 \d{4}$/.test(txt(p))&&px(p.parentNode.parentNode,'width')>=320}),rs=ps.map(function(p){return p.parentNode.parentNode});if(rs.length<3)return scr;
  var L=banks(),box=rs[0].parentNode,y0=px(rs[1],'top'),dy=px(rs[2],'top')-y0,img={};rs.forEach(function(r,i){img[txt(ps[i]).split(' ')[0]]=r.querySelector('i').style.background});
  var b0=rs[1].cloneNode(true),fill=function(r,b){var p=$$('p',r)[0],x=p.nextElementSibling,g=x?px(x,'left'):0;p.textContent=b.n+' '+b.l;if(x)x.style.left=(g+(b.n.length-4)*13)+'px';var ic=r.querySelector('i'),im=img[b.n]||b.img;ic.textContent='';if(im)ic.style.background=im;else{ic.style.cssText+=';background:#eef0f3;border-radius:50%;font:700 15px/'+px(ic,'height')+'px Pretendard,sans-serif;color:#1c2340;text-align:center';ic.textContent=b.n.charAt(0)}};
  fill(rs[0],L[0]);rs[1].remove();rs[2].remove();L.slice(1).forEach(function(b,i){var r=b0.cloneNode(true);r.style.top=(y0+i*dy)+'px';fill(r,b);box.appendChild(r)});
  if(L.length<2)rs[0].setAttribute('data-back','1');
  var d=(L.length-3)*dy,add=$$('[data-go="P-074"]',scr).pop(),m=box.parentNode;box.style.height=(px(box,'height')+d)+'px';add.style.top=(px(add,'top')+d)+'px';
  if(id==='P-164'){m.style.height=(px(m,'height')+d)+'px';m.style.top=(px(m,'top')-d)+'px'}
  return scr;
}
function fetchScr(id0){
  var id=fileOf(id0);if(cache[id])return Promise.resolve(acctRows(id,D.importNode(cache[id],true)));
  return fetch(id+EXT,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error(id);return r.text()}).then(function(h){
    var d=new DOMParser().parseFromString(h,'text/html'),s=d.querySelector('.scr');if(!s)throw new Error(id);
    var nv=(/app\.js\?v=(\d+)/.exec(h)||[])[1];if(nv&&VER&&nv!==VER)throw new Error('새 버전 '+nv);
    s.setAttribute('data-title',d.title);cache[id]=s;return acctRows(id,D.importNode(s,true));
  });
}
function prefetch(P){
  var ids={};$$('[data-go]',P.el).forEach(function(e){ids[e.getAttribute('data-go')]=1});if(P.padGo)ids[P.padGo]=1;
  var list=Object.keys(ids).filter(function(i){return !cache[fileOf(i)]}).slice(0,12);
  var run=function(){list.forEach(function(i){fetchScr(i).catch(function(){})})};
  if(window.requestIdleCallback)requestIdleCallback(run,{timeout:1500});else setTimeout(run,400);
}
function splitOv(scr){
  var H=px(scr,'height'),ks=[].slice.call(scr.children),k=-1;
  ks.forEach(function(c,i){if(k<0&&/^rgba\(0,\s*0,\s*0/.test(c.style.background)&&px(c,'width')>=359&&px(c,'height')>=H-2)k=i});
  if(k<0)return null;
  var mods=ks.slice(k+1);ks[k].remove();mods.forEach(function(m){m.remove()});
  if(!mods.length)return null;
  return {H:H,mods:mods};
}
function isKeypad(k){if(px(k,'height')>520)return false;var n=0;$$('p',k).forEach(function(p){if(/^\d$/.test(txt(p)))n++});return n>=10}
function hasBtn(k){
  if(k.querySelector('[data-go],[data-back],[data-n="cta"]'))return true;
  return $$('div',k).some(function(d){var h=px(d,'height');return h>=40&&h<=56&&px(d,'width')>=96&&/^#1c2340|^rgb\(28, 35, 64\)/i.test(d.style.background)});
}
function dockBox(host,kids,h){
  var z=el('div','pg-z'),a=el('div','ab');a.style.height=h+'px';a.style.overflow='hidden';z.appendChild(a);
  kids.forEach(function(k){a.appendChild(k)});host.appendChild(z);return a;
}
function build(id,scr){
  var pg=el('div','pg'),t=el('div','pg-t'),s=el('div','pg-s'),z=el('div','pg-z'),b=el('div','pg-b'),sh=el('div','pg-sh');
  pg.setAttribute('data-id',id);z.appendChild(scr);s.appendChild(z);pg.appendChild(t);pg.appendChild(s);pg.appendChild(b);pg.appendChild(sh);
  var bg=scr.style.background||'#ffffff';pg.style.background=/gradient|url/.test(bg)?'#ffffff':bg;
  var P={id:id,el:pg,scr:scr,sc:s,top:t,bar:b,sh:sh,title:scr.getAttribute('data-title')||'',flow:FLOW[id]||null,tm:[],rev:REV};
  var H=px(scr,'height'),ks=[].slice.call(scr.children),first=ks[0],cut=44;
  /* 상단 제목 줄 고정 */
  if(first&&px(first,'top')===44&&px(first,'left')===0&&px(first,'height')<=64&&first.querySelector('[data-back]')){
    var fh=px(first,'height');first.style.top='0px';dockBox(t,[first],fh);t.style.background=first.style.background||'#ffffff';cut=44+fh;ks.shift();
  }
  scr.style.marginTop=(-cut)+'px';
  /* 하단 탭·버튼·키패드 고정 */
  var take=[],edge=H,fixed=null;
  ks.forEach(function(k){if(k.hasAttribute&&k.hasAttribute('data-fixed'))fixed=k});
  if(fixed){ks.splice(ks.indexOf(fixed),1);if(Math.abs(px(fixed,'top')+px(fixed,'height')-H)<2)edge=px(fixed,'top')}
  for(var i=ks.length-1;i>=0;i--){
    var k=ks[i],kt=px(k,'top'),kh=px(k,'height');
    if(Math.abs(kt+kh-edge)>1.5||px(k,'left')!==0||px(k,'width')<359)break;
    if(!(kh<=2||isKeypad(k)||(kh<=112&&hasBtn(k))))break;
    take.unshift(k);edge=kt;
  }
  if(!take.some(function(k){return px(k,'height')>2}))take=[],edge=fixed&&Math.abs(px(fixed,'top')+px(fixed,'height')-H)<2?px(fixed,'top'):H;
  if(fixed)take.push(fixed);
  if(take.length){
    var y=0;take.forEach(function(k){k.style.top=y+'px';y+=px(k,'height')});
    dockBox(b,take,y);scr.style.height=edge+'px';
    var last=take[take.length-1];b.style.background=/^#|^rgb/.test(last.style.background)?last.style.background:'#ffffff';
  }
  return P;
}
/* Material Symbols Rounded */
var MI={expand_more:'M480-344 240-584l56-56 184 184 184-184 56 56-240 240Z',bill:'M240-80q-50 0-85-35t-35-85v-80q0-17 11.5-28.5T160-320h80v-536q0-7 6-9.5t11 2.5l29 29q6 6 14 6t14-6l32-32q6-6 14-6t14 6l32 32q6 6 14 6t14-6l32-32q6-6 14-6t14 6l32 32q6 6 14 6t14-6l32-32q6-6 14-6t14 6l32 32q6 6 14 6t14-6l32-32q6-6 14-6t14 6l32 32q6 6 14 6t14-6l29-29q5-5 11-2.5t6 9.5v656q0 50-35 85t-85 35H240Zm480-80q17 0 28.5-11.5T760-200v-560H320v440h320q17 0 28.5 11.5T680-280v80q0 17 11.5 28.5T720-160ZM400-680h160q17 0 28.5 11.5T600-640q0 17-11.5 28.5T560-600H400q-17 0-28.5-11.5T360-640q0-17 11.5-28.5T400-680Zm0 120h160q17 0 28.5 11.5T600-520q0 17-11.5 28.5T560-480H400q-17 0-28.5-11.5T360-520q0-17 11.5-28.5T400-560Zm280-40q-17 0-28.5-11.5T640-640q0-17 11.5-28.5T680-680q17 0 28.5 11.5T720-640q0 17-11.5 28.5T680-600Zm0 120q-17 0-28.5-11.5T640-520q0-17 11.5-28.5T680-560q17 0 28.5 11.5T720-520q0 17-11.5 28.5T680-480ZM240-160h360v-80H200v40q0 17 11.5 28.5T240-160Zm-40 0v-80 80Z',pay:'M560-440q-50 0-85-35t-35-85q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35ZM280-320q-33 0-56.5-23.5T200-400v-320q0-33 23.5-56.5T280-800h560q33 0 56.5 23.5T920-720v320q0 33-23.5 56.5T840-320H280Zm80-80h400q0-33 23.5-56.5T840-480v-160q-33 0-56.5-23.5T760-720H360q0 33-23.5 56.5T280-640v160q33 0 56.5 23.5T360-400Zm400 240H120q-33 0-56.5-23.5T40-240v-400q0-17 11.5-28.5T80-680q17 0 28.5 11.5T120-640v400h640q17 0 28.5 11.5T800-200q0 17-11.5 28.5T760-160ZM280-400v-320 320Z',flag:'M280-400v240q0 17-11.5 28.5T240-120q-17 0-28.5-11.5T200-160v-600q0-17 11.5-28.5T240-800h287q14 0 25 9t14 23l10 48h184q17 0 28.5 11.5T800-680v320q0 17-11.5 28.5T760-320H553q-14 0-25-9t-14-23l-10-48H280Zm306 0h134v-240H543q-14 0-25-9t-14-23l-10-48H280v240h257q14 0 25 9t14 23l10 48Zm-86-160Z',chat:'M240-240 131-131q-14 14-32.5 6.5T80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Z',sms:'M240-240 131-131q-14 14-32.5 6.34Q80-132.31 80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Zm94.5-294.5Q346-546 346-563t-11.5-28.5Q323-603 306-603t-28.5 11.5Q266-580 266-563t11.5 28.5Q289-523 306-523t28.5-11.5Zm177 0Q523-546 523-563t-11.5-28.5Q500-603 483-603t-28.5 11.5Q443-580 443-563t11.5 28.5Q466-523 483-523t28.5-11.5Zm170 0Q693-546 693-563t-11.5-28.5Q670-603 653-603t-28.5 11.5Q613-580 613-563t11.5 28.5Q636-523 653-523t28.5-11.5Z',link:'M280-280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h140q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H280q-58.33 0-99.17 40.76-40.83 40.77-40.83 99Q140-422 180.83-381q40.84 41 99.17 41h140q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H280Zm75-170q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h250q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H355Zm185 170q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h140q58.33 0 99.17-40.76 40.83-40.77 40.83-99Q820-538 779.17-579q-40.84-41-99.17-41H540q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h140q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H540Z',camera:'M480-267q72 0 121-49t49-121q0-73-49-121.5T480-607q-73 0-121.5 48.5T310-437q0 72 48.5 121T480-267Zm0-60q-48 0-79-31.5T370-437q0-48 31-79t79-31q47 0 78.5 31t31.5 79q0 47-31.5 78.5T480-327ZM140-120q-24 0-42-18t-18-42v-513q0-23 18-41.5t42-18.5h147l55-66q8-11 20-16t26-5h184q14 0 26 5t20 16l55 66h147q23 0 41.5 18.5T880-693v513q0 24-18.5 42T820-120H140Z',album:'M345-377h391L609-548 506-413l-68-87-93 123Zm-85 177q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260Zm0-60h560v-560H260v560ZM140-80q-24 0-42-18t-18-42v-620h60v620h620v60H140Zm120-740h560v560H260v-560Z',close:'M480-438 270-228q-9 9-21 9t-21-9q-9-9-9-21t9-21l210-210-210-210q-9-9-9-21t9-21q9-9 21-9t21 9l210 210 210-210q9-9 21-9t21 9q9 9 9 21t-9 21L522-480l210 210q9 9 9 21t-9 21q-9 9-21 9t-21-9L480-438Z'};
function mi(n,sz,c){return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 -960 960 960" fill="'+(c||'#3c3f44')+'" aria-hidden="true"><path d="'+MI[n]+'"/></svg>'}
/* 오늘 날짜: 인사말, 출석 칸, D-day, 출석 달력을 실제 날짜에 맞춤 (화면 원본은 2026.12.21 기준) */
var WK=['일','월','화','수','목','금','토'];
function today0(){var d=nowD();return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function dayKey(){var d=today0();return d.getFullYear()+'.'+p2(d.getMonth()+1)+'.'+p2(d.getDate())}
function dayText(){var d=today0();return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일'}
function liveDate(P){
  var T=today0(),B=new Date(2026,11,21),gap=Math.round((T-B)/864e5),root=P.scr;
  $$('p',root).forEach(function(p){var t=txt(p),m;
    if(t==='2026년 12월 21일 월요일')setText(p,dayText()+' '+WK[T.getDay()]+'요일');
    else if(gap>0&&(m=/^(.* · )D-(\d+)$/.exec(t))){var n2=+m[2]-gap;setText(p,m[1]+(n2>0?'D-'+n2:n2===0?'D-DAY':'종료'))}
    else if(gap>0&&(m=/^D-(\d+)$/.exec(t))){var n=+m[1]-gap;setText(p,n>0?'D-'+n:n===0?'D-DAY':'종료');p.style.whiteSpace='pre'}
    else if(t==='오늘'&&/^P-(007|097)$/.test(P.id)){var row=p.parentNode.parentNode,me=p.parentNode,k=[].indexOf.call(row.children,me);if(row.children.length!==7)return;
      [].forEach.call(row.children,function(c,i){var q=c.querySelector('p');if(!q||i===k)return;setText(q,WK[(T.getDay()+i-k+70)%7]);q.style.left=((px(c,'width')-mw(q))/2)+'px'})}
  });
  if(P.id!=='P-066')return;
  var g=Math.min(gap,10);if(g<=0)return;
  var cellP=null;$$('p',root).forEach(function(p){if(txt(p)==='21'&&px(p,'fontSize')===14&&px(p.parentNode,'width')===40)cellP=p});if(!cellP)return;
  var G=cellP.parentNode.parentNode.parentNode.parentNode,rows=[].filter.call(G.children,function(r){return r.children.length===7}),all=[];rows.forEach(function(r){[].slice.call(r.children).sort(function(a,b){return px(a,'left')-px(b,'left')}).forEach(function(c){all.push(c)})});
  var i21=all.indexOf(cellP.parentNode.parentNode);if(i21<4)return;
  var slots=all.map(function(c){return {r:c.parentNode,l:c.style.left}}),past=all[i21-4],moved=all.slice(i21-3,i21+1),put=function(c,i){c.style.left=slots[i].l;slots[i].r.appendChild(c)};
  for(var j=0;j<g;j++){var c=past.cloneNode(true),q=c.querySelector('p'),d=18+j;all[i21+1+j].remove();q.textContent=d;put(c,i21-3+j);q.style.left=((px(q.parentNode,'width')-mw(q))/2)+'px'}
  moved.forEach(function(c,k){put(c,i21-3+g+k);var q=c.querySelector('p');if(k<3&&q&&/^\d+$/.test(txt(q)))q.textContent=18+g+k});setText(cellP,''+(21+g));cellP.style.left=((40-mw(cellP))/2)+'px';P.day0=21+g;
}
function mount(P){
  if(P.m)return;P.m=1;
  [function(){liveDate(P)},function(){widen(P)},respace,loosen,datePick,hotspots,keypad,switches,carousels,inputs,segs,tabs,timers,pageOptions,function(){if(SCR[P.id]&&!P.ovBase)SCR[P.id](P)},function(){if(!P.ovBase)calendar(P)},function(){if(!P.ovBase)consents(P)},function(){gauges(P)},function(){if(!P.ovBase)wire(P)},function(){leading(P)},function(){reflowText(P)},function(){if(!P.tp)tokenize(P)},fitPad].forEach(function(f){try{f(P)}catch(e){console.error(P.id,e)}});
}
function shown(P){
  try{hydrate(P)}catch(e){console.error(e)}
  try{if(P.id==='P-007')rollMoney(P)}catch(e){console.error(e)}
  try{P.onShow&&P.onShow();fitPad(P)}catch(e){console.error(e)}
  if(NOTE&&(NOTE.id===P.id||NOTE.id==='*')){var nt=NOTE.m;NOTE=null;later(P,function(){if(top()!==P)return;if(typeof nt==='string')toast(nt);else ask(P,Object.assign({cancel:'확인'},nt))},300)}
  D.title=P.title||'Payotter';prefetch(P);
  try{a11yPage(P)}catch(e){console.error(e)}
}
function hide(P){P.el.classList.add('off');stopTimers(P)}
function reveal(P){P.el.classList.remove('off');P.el.style.transform='';P.sh.style.opacity=0}
function stopTimers(P){(P.tm||[]).forEach(clearTimeout);P.tm=[];P.onHide&&P.onHide()}
function kill(P){if(!P||P.ov)return;stopTimers(P);if(roots[P.id]===P){hide(P);return}if(P.el.parentNode)P.el.parentNode.removeChild(P.el)}
function top(){return stack[idx]}
function hostOf(e){return e.ov?e.host:e}

/* ───── 화면 전환 ───── */
function push(a,b){
  b.el.style.boxShadow='-10px 0 30px rgba(0,0,0,.10)';
  return Promise.all([
    anim(b.el,[{transform:'translateX(100%)'},{transform:'translateX(0)'}]),
    anim(a.el,[{transform:'translateX(0)'},{transform:'translateX(-26%)'}]),
    anim(a.sh,[{opacity:0},{opacity:.12}])
  ]).then(function(){b.el.style.boxShadow=''});
}
function pop(a,b){
  a.el.style.zIndex=3;a.el.style.boxShadow='-10px 0 30px rgba(0,0,0,.10)';
  return Promise.all([
    anim(a.el,[{transform:'translateX(0)'},{transform:'translateX(100%)'}],{duration:300}),
    anim(b.el,[{transform:'translateX(-26%)'},{transform:'translateX(0)'}],{duration:300}),
    anim(b.sh,[{opacity:.12},{opacity:0}],{duration:300})
  ]);
}
function fade(a,b){return anim(b.el,[{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'})}
/* 화면이 직접 정한 나타나는 움직임(P.enter)이 있으면 그것을 씀 */
function into(a,b,kind){return b.enter&&b.enter(a)||(kind==='fade'?fade(a,b):push(a,b))}
function st(id){return {i:idx,id:id}}
function done(){busy=Math.max(0,busy-1)}
function go(id,opt){
  opt=opt||{};if(busy)return;
  if(id==='P-001'&&!INTRO)id='P-002';
  var cur=top(),host=hostOf(cur),j;
  if(COMMIT[id])commit(COMMIT[id]);
  if(cur.ov&&(id===host.id||(cur.sel&&cur.sel.indexOf(id)>=0))){history.back();return}
  for(j=idx-1;j>=0;j--){if(stack[j]&&!stack[j].ov&&stack[j].id===id){history.go(j-idx);return}}
  if(ROOT[id]){
    if(!cur.ov&&ROOT[cur.id]){swapRoot(id);return}
    for(j=0;j<idx;j++){if(stack[j]&&!stack[j].ov&&ROOT[stack[j].id]){pend=id;history.go(j-idx);return}}
    opt.replace=true;opt.kind='fade';
  }
  var to=hopTo(id,cur);
  busy++;
  fetchScr(id).then(function(scr){
    var ov=splitOv(scr);
    if(!ov&&to>=0){var Q=ROOT[id]&&roots[id]?roots[id]:build(id,scr);if(ROOT[id])roots[id]=Q;hop={i:to,P:Q};busy++;if(to===idx)hopLand();else history.go(to-idx);return}
    if(ov){
      if(cur.ov){closeOv(cur);stack[idx]=openOv(host,ov,id);history.replaceState(st(id),'',id+EXT)}
      else{idx++;stack[idx]=openOv(host,ov,id);history.pushState(st(id),'',id+EXT)}
      return;
    }
    var P=ROOT[id]&&roots[id]?roots[id]:build(id,scr);if(ROOT[id])roots[id]=P;
    stage.appendChild(P.el);reveal(P);mount(P);
    try{hydrate(P)}catch(e){}
    var rep=opt.replace&&!cur.ov;
    if(cur.ov){closeOv(cur);stack[idx]=P;history.replaceState(st(id),'',id+EXT)}
    else if(rep){stack[idx]=P;history.replaceState(st(id),'',id+EXT)}
    else{idx++;stack[idx]=P;history.pushState(st(id),'',id+EXT)}
    return into(host,P,opt.kind).then(function(){if(rep)kill(host);else hide(host);shown(P)});
  }).then(done,function(e){done();if(offGo(id))return;console.error(e);location.href=id+EXT});
}
function swapRoot(id){
  var cur=top();busy++;
  (roots[id]?Promise.resolve(roots[id]):fetchScr(id).then(function(s){splitOv(s);return roots[id]=build(id,s)})).then(function(P){
    if(P===cur)return;
    stack[idx]=P;history.replaceState(st(id),'',id+EXT);stage.appendChild(P.el);reveal(P);mount(P);shown(P);
    return fade(cur,P).then(function(){hide(cur)});
  }).then(done,function(e){done();console.error(e);location.href=id+EXT});
}
function goBack(){if(busy)return;if(idx>0)history.back();else if(top().id==='P-003')location.replace('../start.html');/* 가입의 첫 화면에서는 선택 화면으로 */
  else if(top().id!=='P-007')go('P-007',{replace:true,kind:'fade'})}
function popTo(j,id){
  var cur=top(),dead=stack.slice(j+1),from=hostOf(cur);stack.length=j+1;idx=j;
  if(cur.ov)closeOv(cur);
  function run(T){
    if(!T.hold&&(T.stale||(LIVE[T.id]&&T.rev!==REV))){var N=renew(T);if(from===T)from=N;T=N}
    stack[j]=T;dead.forEach(function(d){if(!d.ov&&d!==from&&d!==T)kill(d)});
    var fin=function(){shown(T);if(pend){var p=pend;pend=null;if(T.id!==p)go(p)}};
    if(T===from){swiped=0;fin();return}
    if(swiped){swiped=0;reveal(T);kill(from);from.el.style.visibility='';from.el.style.transform='';from.el.style.zIndex='';fin();return}
    reveal(T);busy++;(from.leave&&from.leave(T)||pop(from,T)).then(function(){kill(from);done();fin()});
  }
  if(stack[j]&&!stack[j].ov)run(stack[j]);
  else{busy++;fetchScr(id).then(function(scr){var ov=splitOv(scr),P=build(id,scr);P.ovBase=!!ov;if(ROOT[id])roots[id]=P;stage.insertBefore(P.el,stage.firstChild);mount(P);done();run(P);if(ov)openOv(P,ov,id)},function(){done();location.reload()})}
}
window.addEventListener('popstate',function(e){
  var s=e.state;if(!s||s.i==null)return;
  if(hop){if(s.i===hop.i)hopLand();else history.go(hop.i-s.i);return}
  if(sbCut)sbCut();finishAnims();
  if(s.i<idx&&!top().ov&&(e.hasUAVisualTransition||Date.now()-edgeT<1500))swiped=1;edgeT=0;
  if(s.i<idx)popTo(s.i,s.id);
  else if(s.i>idx){
    var cur=top(),host=hostOf(cur),id=s.id;idx=s.i;busy++;
    fetchScr(id).then(function(scr){var ov=splitOv(scr);if(ov){stack[idx]=openOv(host,ov,id);return}
      var P=build(id,scr);stage.appendChild(P.el);mount(P);stack[idx]=P;return into(host,P).then(function(){hide(host);shown(P)})}).then(done,function(){done();location.reload()});
  }
});

/* ───── 팝업 · 바텀 시트 ───── */
var OVSEL={'P-160':['P-081'],'P-161':['P-073'],'P-164':['P-015'],'P-165':['P-025'],'P-166':['P-083']};
function openOv(host,ov,id){
  var L=el('div','ov'),dim=el('div','ov-dim'),z=el('div','ov-z'),box=el('div','ab');
  var m=ov.mods[0],mt=px(m,'top'),mhh=px(m,'height'),sheet=px(m,'width')>=359;
  ov.mods.forEach(function(k){k.style.top=(px(k,'top')-mt)+'px';box.appendChild(k)});
  box.style.height=mhh+'px';z.appendChild(box);L.appendChild(dim);L.appendChild(z);
  L.classList.add(sheet?'sheet':'pop');
  if(sheet){var pad=el('div','ov-pad');pad.style.background=m.style.background||'#fff';z.appendChild(pad)}
  host.el.appendChild(L);
  var E={ov:1,id:id,host:host,L:L,z:z,dim:dim,sheet:sheet,sel:OVSEL[id]||[]};
  anim(dim,[{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'});
  if(sheet)anim(z,[{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:380});
  else anim(z,[{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'scale(1)'}],{duration:240});
  dim.addEventListener('click',function(){if(top()===E)goBack()});
  /* 닫기(X) */
  $$('i',box).forEach(function(i){
    if(i.hasAttribute('data-go')||i.closest('[data-go]'))return;
    var par=i.parentNode;if(px(i,'width')===24&&px(par,'top')<=48&&px(i,'left')+24>=px(par,'width')-2&&par.parentNode===m){i.setAttribute('data-back','1')}
  });
  if(sheet)dragClose(E,m);
  var OP={id:id,el:L,scr:box,ov:E,host:host,tm:[]};
  $$('div',box).forEach(function(b){
    if(px(b,'height')!==48||b.hasAttribute('data-go')||b.hasAttribute('data-act')||b.hasAttribute('data-back')||b._act||b.closest('[data-go]')||!b.querySelector('p'))return;
    if(/^(취소|닫기|아니요)$/.test(txt(b)))b.setAttribute('data-back','1');
    else if(/rgb\(28, 35, 64\)|#1c2340/i.test(b.style.background)){b.setAttribute('data-act','1');b._act=function(){if(E.onOk&&E.onOk()===false)return;history.back()}}
  });
  [respace,loosen,inputs,segs,switches].forEach(function(f){try{f(OP)}catch(e){console.error(e)}});
  /* 코드로 만든 창(ask·sheet)은 버튼 동작이 이미 있으므로 선택 항목이나 화면 동작을 다시 걸지 않음 */
  try{if(!ov.made)options(E,box)}catch(e){console.error(e)}
  try{OP.flow=FLOW[id]||null;OP.made=ov.made;tokenize(OP);hydrate(OP)}catch(e){console.error(e)}
  try{if(!ov.made&&SCR[id])SCR[id](OP)}catch(e){console.error(e)}
  try{if(!ov.made){calendar(OP);wire(OP)}}catch(e){console.error(e)}
  D.title=ov.title||D.title;
  try{a11yOv(E,box,host)}catch(e){console.error(e)}
  return E;
}
function closeOv(E){
  if(E.closed)return;E.closed=1;E.L.style.pointerEvents='none';a11yOff(E);
  var p=[anim(E.dim,[{opacity:1},{opacity:0}],{duration:220,easing:'ease-in'})];
  if(E.sheet)p.push(anim(E.z,[{transform:'translateY('+(E.dy||0)+'px)'},{transform:'translateY(110%)'}],{duration:260,easing:'cubic-bezier(.4,0,.8,.4)'}));
  else p.push(anim(E.z,[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.95)'}],{duration:180,easing:'ease-in'}));
  E.dim.style.opacity=0;E.z.style.opacity=E.sheet?1:0;if(E.sheet)E.z.style.transform='translateY(110%)';
  Promise.all(p).then(function(){if(E.L.parentNode)E.L.parentNode.removeChild(E.L)});
}
function dragClose(E,m){
  var y0=null,dy=0,t0=0;
  E.z.addEventListener('pointerdown',function(e){var r=E.z.getBoundingClientRect();if(e.clientY-r.top>72*Z())return;y0=e.clientY;dy=0;t0=Date.now()});
  window.addEventListener('pointermove',function(e){if(y0==null||E.closed)return;dy=Math.max(0,e.clientY-y0);if(dy>4){E.drag=1;E.z.style.transform='translateY('+dy/Z()+'px)';E.dim.style.opacity=Math.max(.2,1-dy/420)}});
  var up=function(){
    if(y0==null)return;y0=null;if(!E.drag)return;
    var fast=dy/(Date.now()-t0)>.5;
    if(dy>90*Z()||(fast&&dy>24)){E.dy=dy/Z();if(top()===E)history.back();else closeOv(E)}
    else{anim(E.z,[{transform:'translateY('+dy/Z()+'px)'},{transform:'translateY(0)'}],{duration:220});E.z.style.transform='';E.dim.style.opacity=''}
    setTimeout(function(){E.drag=0},50);
  };
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
}
/* 선택 항목(라디오 줄·타일): 고른 표시를 옮기고, 시트라면 연 화면의 값에 반영 */
var SELBG='rgb(255, 248, 225)',SELSH='rgba(0, 0, 0, 0.5) 0px 0px 0px 1.5px inset';
function isSel(k){return /fff8e1|255, 248, 225|ffe9a8/i.test(k.style.background)}
function optGroups(root,loose){
  var out=[];
  $$('div',root).forEach(function(g){
    if(g._opt||g.closest('[data-tabs]'))return;
    var ks=[].slice.call(g.children).filter(function(k){return k.tagName==='DIV'&&px(k,'height')>=36});
    if(ks.length<2||ks.length<g.children.length-1)return;
    var w=px(ks[0],'width'),same=ks.every(function(k){return Math.abs(px(k,'width')-w)<4&&k.querySelector('p')&&!k.querySelector('.fld')&&!k._seg&&!k._sel&&(w<170||k.style.boxShadow||k.style.background)&&$$('p',k).length<=4});
    if(!same)return;
    var on=ks.filter(isSel);
    if(on.length>1||(!on.length&&!((loose||w<100)&&ks.length>=2&&(w<100||ks.every(function(k){return /inset/.test(k.style.boxShadow)})))))return;
    g._opt=1;out.push({ks:ks,on:on[0]||null,g:g});
  });
  /* 한 줄에 2~4개씩 놓인 타일은 줄이 달라도 한 묶음 */
  var byPar={};out.forEach(function(G){var k=G.g.parentNode;(k._og=k._og||[]).push(G)});
  out.forEach(function(G){var sibs=G.g.parentNode._og;if(sibs&&sibs.length>1&&sibs[0]!==G&&px(G.ks[0],'width')<170){sibs[0].ks=sibs[0].ks.concat(G.ks);sibs[0].on=sibs[0].on||G.on;G.merged=1}});
  out.forEach(function(G){delete G.g.parentNode._og});
  return out.filter(function(G){return !G.merged&&(loose||G.on)});
}
function pick(G,k){
  var old=G.on;if(k===old)return false;
  if(old){
    var a=old.style.background,b=old.style.boxShadow;old.style.background=k.style.background;old.style.boxShadow=k.style.boxShadow;k.style.background=a;k.style.boxShadow=b;
    var mark=function(r){return $$('i,div',r).filter(function(c){var w=px(c,'width');return w>=16&&w<=28&&Math.abs(w-px(c,'height'))<1&&!c.children.length&&(bgUrl(c)||/50%|1[0-4]px/.test(c.style.borderRadius))})[0]},oi=mark(old),ki=mark(k);
    if(oi&&ki){var op0=oi.parentNode,kp0=ki.parentNode,ol=oi.style.left,ot=oi.style.top;oi.style.left=ki.style.left;oi.style.top=ki.style.top;ki.style.left=ol;ki.style.top=ot;kp0.appendChild(oi);op0.appendChild(ki)}
    var op=old.querySelector('p'),kp=k.querySelector('p'),ow=op.style.fontWeight,oc=op.style.color;op.style.fontWeight=kp.style.fontWeight;op.style.color=kp.style.color;kp.style.fontWeight=ow;kp.style.color=oc;
  }else{k._bg=k.style.background;k._sh=k.style.boxShadow;k.style.background=SELBG;k.style.boxShadow=SELSH}
  G.on=k;var mk=markOf(k);if(mk)mk.animate([{transform:'scale(.6)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'});buzz(6);return true;
}
function options(E,box){
  optGroups(box,true).forEach(function(G){
    G.ks.forEach(function(k){
      k.setAttribute('data-act','1');k._opt1=1;
      k._act=function(){
        var old=G.on,ch=pick(G,k);if(ch){if(E.onPick)E.onPick(firstText(k),k,old);else applyPick(E.host,old,k)}
        setTimeout(function(){if(top()===E){var nx=k.getAttribute('data-go');if(nx&&E.sel.indexOf(nx)<0&&nx!==E.host.id)go(nx);else history.back()}},ch?190:0);
      };
    });
  });
}
function pageOptions(P){
  P.opts=optGroups(P.scr,false);
  P.opts.forEach(function(G){var c=G.g.closest('[data-go]');if(c&&G.ks.length>=4)c.removeAttribute('data-go')});
  P.opts.forEach(function(G){G.ks.forEach(function(k){if(k.hasAttribute('data-go')||k.querySelector('[data-go]'))return;k.setAttribute('data-act','1');k._opt1=1;k._act=function(){pick(G,k)}})});
}
function firstText(k){var p=k.querySelector('p');return p?txt(p):''}
function bgUrl(e){var m=/url\(["']?([^"')]+)/.exec(e.style.background||'');return m?m[1]:''}
var BK={'하나은행':'하나은행 3107','국민은행':'국민은행 3756','신한은행':'신한은행 5126'};
/* 계좌를 바꾸면 완료·확인 화면의 계좌 이름도 같은 계좌로 */
function bankView(P){
  if(!/^P-(011|015|035|036|140)$/.test(P.id)||!S.tx||!S.tx.bank||!/charge|withdraw/.test(S.tx.flow))return;
  $$('p',P.scr).forEach(function(p){var t=p._bk||txt(p);if(!/하나은행 (3107|391)/.test(t))return;p._bk=t;var s=BK[S.tx.bank];setText(p,t.replace(ACC['하나은행 3107'],ACC[s]).replace('하나은행 3107',s))});
  if(P.id==='P-140'&&S.tx.flow==='charge'&&S.tx.amt){var l=findP(P.scr,/^요청 금액$/),v=l&&l.parentNode.querySelectorAll('p')[1];if(v)setAt(v,fmt(S.tx.amt)+'원',true)}
}
function applyPick(host,old,now){
  var b0=firstText(now),a0=old?firstText(old):'';
  if(ACC[a0]&&ACC[b0]&&a0!==b0)$$('p',host.el).forEach(function(p){if(p.closest('.ov')||txt(p)!==ACC[a0])return;setText(p,ACC[b0]);
    var im=function(r){return $$('i,div',r).filter(function(c){return bgUrl(c)&&px(c,'width')>=16&&px(c,'width')<=48&&!/svg$/.test(bgUrl(c))||bgUrl(c)&&px(c,'width')>=18&&px(c,'width')<=48&&absLeft(c,r)<70}).sort(function(x,y){return absLeft(x,r)-absLeft(y,r)})[0]},r=p;while(r.parentNode&&r.parentNode.style&&!im(r)&&px(r,'height')<100)r=r.parentNode;
    var h=im(r),n=im(now);if(h&&n&&h!==n){var c=n.cloneNode(true),k=px(h.parentNode,'width')/px(n.parentNode,'width');if(h.parentNode===r||n.parentNode===now||!(k>.5&&k<2)){h.style.background=n.style.background}else{c.style.left=px(n,'left')*k+'px';c.style.top=px(n,'top')*k+'px';c.style.width=px(n,'width')*k+'px';c.style.height=px(n,'height')*k+'px';h.parentNode.replaceChild(c,h)}}});
  applyPick0(host,old,now);if(host.repaint)host.repaint()}
function applyPick0(host,old,now){
  var b=firstText(now),a=old?firstText(old):'';if(!b||a===b)return;
  /* 연 화면에 같은 이름의 선택 항목이 있으면 그 항목을 고름 */
  var hit=null;(host.opts||[]).forEach(function(G){G.ks.forEach(function(k){if(!hit&&firstText(k)===b)hit=[G,k]})});
  if(hit){pick(hit[0],hit[1]);return}
  var ni0=now.querySelector('i,div[style*="url("]');
  if(a){$$('p',host.el).forEach(function(p){if(p.children.length||p.closest('.ov'))return;var t=txt(p);if(t.indexOf(a)>=0&&t.length<=a.length+8){setText(p,t.replace(a,b));
    var row=p.parentNode.parentNode,ic=row&&[].filter.call(row.children,function(c){return bgUrl(c)&&px(c,'width')>=28&&px(c,'width')<=48})[0];if(ic&&ni0&&bgUrl(ni0))ic.style.background=ni0.style.background}})}
  else{/* '선택'이라고 적힌 칸을 채움: 시트 제목에 든 낱말과 같은 이름의 칸 */
    var ti=firstText(now.closest('.ab')||now),cand=$$('p',host.scr).filter(function(p){return txt(p)==='선택'}),tgt=cand[0];
    cand.forEach(function(p){var lab=p.parentNode.previousElementSibling;if(lab&&ti.indexOf(txt(lab))>=0)tgt=p});
    if(tgt){tgt.textContent=b;tgt.style.color='#1f1f1f'}
  }
  var oi=old&&old.querySelector('i,div[style*="url("]'),ni=now.querySelector('i,div[style*="url("]');
  if(oi&&ni&&bgUrl(oi)&&bgUrl(ni)){var u=bgUrl(oi);$$('i,div',host.el).forEach(function(x){if(bgUrl(x)===u&&!x.closest('.ov'))x.style.background=x.style.background.replace(u,bgUrl(ni))})}
}

/* ───── 안내 토스트 ───── */
/* Material Symbols touch_app */
var TAPI='<svg width="22" height="22" viewBox="0 0 24 24"><path fill="#fff" d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74c-3.6-.76-3.54-.75-3.67-.75-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg>';
function toast(msg,bottom,o){
  $$('.tst',stage).forEach(function(t){t.remove()});
  var t=el('div','tst'),s=el('span');s.textContent=msg;if(o&&o.ic){s.className='tap';s.insertAdjacentHTML('afterbegin',TAPI)}t.appendChild(s);t.setAttribute('aria-hidden','true');say2(msg);
  var cur=hostOf(top()),bh=cur.bar?cur.bar.getBoundingClientRect().height:0;
  t.style.bottom=(bh+(bottom||20)*Z())+'px';stage.appendChild(t);
  anim(t,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:220});
  t._off=function(){if(t._x)return;t._x=1;anim(t,[{opacity:1},{opacity:0}],{duration:220,easing:'ease-in'}).then(function(){t.remove()});t.style.opacity=0};setTimeout(t._off,o&&o.ms||1900);return t;
}

/* 접근성: 누르는 요소에 역할·이름·키보드 이동 */
var KEYN={del:'지우기'};
/* 글자가 없는 버튼: 같은 줄의 글자를 이름으로 */
function nearName(e){for(var a=e.parentNode,i=0;a&&a!==stage&&i<3;a=a.parentNode,i++){var t=txt(a).slice(0,60);if(/[가-힣A-Z]{2}/.test(t))return t.length>40?'':t}return ''}
function a11y(root){$$(PSEL,root).forEach(function(e){
  if(!e.hasAttribute('role'))e.setAttribute('role',e.hasAttribute('data-go')?'link':'button');
  if(!e.hasAttribute('tabindex'))e.tabIndex=0;
  var k=e.getAttribute('data-key'),t=$$('p',e).map(txt).filter(Boolean).join(' ');
  if(k)e.setAttribute('aria-label',KEYN[k]||k);
  else if(e.hasAttribute('data-back'))e.setAttribute('aria-label','뒤로 가기');
  else if(!t&&!e.hasAttribute('aria-label')){var g=e.getAttribute('data-go'),n=g&&ANAME[g];e.setAttribute('aria-label',n||nearName(e)||(e.classList.contains('sw')?'켜기·끄기':'선택'))}
  if(e.classList.contains('sw')){e.setAttribute('role','switch');e.setAttribute('aria-checked',e.classList.contains('on'))}
})}
var ANAME={'P-007':'홈','P-008':'알림','P-009':'전체 메뉴','P-010':'검색'},a11yT=0;
/* 화면 읽어 주기: 보이지 않는 안내 칸 */
var LIVE2=null,liveT=0;
function say2(m){if(!LIVE2){LIVE2=el('div','sr');LIVE2.setAttribute('role','status');LIVE2.setAttribute('aria-live','polite');stage.appendChild(LIVE2)}LIVE2.textContent='';clearTimeout(liveT);liveT=setTimeout(function(){LIVE2.textContent=m},80)}
/* 칩·탭의 선택 상태, 작은 버튼의 누르는 영역 */
function a11yState(root){
  $$('div',root).forEach(function(g){
    if(g._seg)[].forEach.call(g.children,function(k){if(k.hasAttribute('role'))k.setAttribute('aria-pressed',/^#1c2340|rgb\(28, 35, 64\)|#ffc533|rgb\(255, 197, 51\)/i.test(k.style.background)?'true':'false')});
    if(g._tab){g.setAttribute('role','tablist');[].forEach.call(g.children,function(k){var t=k.matches(PSEL)?k:k.querySelector(PSEL),u=k.children[1];if(t){t.setAttribute('role','tab');t.setAttribute('aria-selected',u&&px(u,'height')>=2?'true':'false')}})}
  });
  $$(PSEL,root).forEach(function(e){
    if(e._hit||e.hasAttribute('data-key')||e.tagName!=='DIV')return;var h=px(e,'height');if(!h||h>=24)return;e._hit=1;
    var near=[].some.call(e.parentNode.children,function(x){return x!==e&&x.matches(PSEL)&&Math.abs(px(x,'top')-px(e,'top'))<44});
    e.style.setProperty('--hv',(near?6:(44-h)/2)+'px');e.classList.add('hit');
  });
}
/* 제목과 입력칸 이름 */
function a11yHead(root,lv1){
  $$('p',root).forEach(function(p){
    if(p.hasAttribute('role')||p.closest(PSEL+',.fld'))return;var t=txt(p),f=px(p,'fontSize')||parseFloat(getComputedStyle(p).fontSize),w=+(p.style.fontWeight||400);
    if(p===lv1||(f>=17&&f<=26&&w>=600&&/[가-힣]{2}/.test(t)&&!/^[\d,.+-]+\s*[^\d\s]{1,3}$/.test(t))){p.setAttribute('role','heading');p.setAttribute('aria-level',p===lv1?'1':'2')}
  });
  $$('input,textarea',root).forEach(function(i){
    if(i.getAttribute('aria-label')||i.getAttribute('aria-labelledby'))return;var r=i.getBoundingClientRect(),best=null,bd=80*Z();
    $$('p',root).forEach(function(p){var t=txt(p);if(!t||t.length>20||p.contains(i))return;var q=p.getBoundingClientRect(),d=r.top-q.bottom;if(q.width&&d>-4&&d<bd&&q.left<r.right&&q.right>r.left-24){bd=d;best=t}});
    i.setAttribute('aria-label',best||i.placeholder||'입력');
  });
}
var a11yFirst=1;
function a11yPage(P){
  var h=P.el.querySelector('.pg-t p')||null;if(h&&!/[가-힣A-Z]{2}/.test(txt(h)))h=null;
  a11yHead(P.el,h);a11y(P.el);a11yState(P.el);
  if(a11yFirst){a11yFirst=0;return}
  var n=(P.title||'').replace(/ · Payotter$/,'').replace(/ \(.*\)$/,'');if(n)say2(n+' 화면');
  var a=D.activeElement;if(a&&/INPUT|TEXTAREA/.test(a.tagName)&&P.el.contains(a))return;
  if(!P.el.hasAttribute('tabindex'))P.el.tabIndex=-1;P.el.focus({preventScroll:true});
}
/* 창이 열리면 뒤 화면은 읽거나 누르지 않게 하고, 닫히면 원래 자리로 */
function a11yOv(E,box,host){
  a11yHead(box);a11y(box);a11yState(box);
  var t=$$('p',box).map(txt).filter(function(x){return /[가-힣]{2}/.test(x)})[0]||'안내';
  E.z.setAttribute('role','dialog');E.z.setAttribute('aria-modal','true');E.z.setAttribute('aria-label',t);E.z.tabIndex=-1;
  E.back=D.activeElement;E.hid=[].filter.call(host.el.children,function(c){return c!==E.L&&!c.inert});E.hid.forEach(function(c){c.inert=true});
  setTimeout(function(){if(!E.closed&&!E.z.contains(D.activeElement))E.z.focus({preventScroll:true})},60);
}
function a11yOff(E){
  (E.hid||[]).forEach(function(c){c.inert=false});
  var b=E.back;if(b&&b.isConnected&&b!==D.body&&!/INPUT|TEXTAREA/.test(b.tagName))setTimeout(function(){if(!top().ov&&b.isConnected&&b.getClientRects().length)b.focus({preventScroll:true})},60);
}
function a11yWatch(){new MutationObserver(function(){if(a11yT)return;a11yT=setTimeout(function(){a11yT=0;a11y(stage);a11yState(stage)},120)}).observe(stage,{childList:true,subtree:true,attributes:true,attributeFilter:['data-act','data-go','class']})}
/* ───── 누름 반응 · 누르기 ───── */
var PSEL='[data-go],[data-back],[data-act],[data-key]';
/* 스위치·라디오·체크가 있는 줄: 줄 전체는 가만히 두고 표시만 바뀜 */
function markOf(k){return $$('i,div',k).filter(function(c){var w=px(c,'width');return w>=16&&w<=28&&Math.abs(w-px(c,'height'))<1&&!c.children.length&&(/50%|1[0-4]px/.test(c.style.borderRadius)||(bgUrl(c)&&/\/s\//.test(bgUrl(c))&&k._opt1))})[0]}
function still(t){return !!(t._still||t.querySelector('.sw')||t.classList.contains('sw')||(t.querySelector('p')&&t._opt1))}
function bindInput(){
  a11yWatch();a11y(stage);
  var pe=null,px0=0,py0=0,timer=null;
  var off=function(){clearTimeout(timer);if(pe){pe.classList.remove('on');pe=null}};
  stage.addEventListener('pointerdown',function(e){
    var k=e.target.closest('[data-key]');
    if(k){e.preventDefault();pressKey(k);return}
    var t=e.target.closest(PSEL);if(!t)return;
    px0=e.clientX;py0=e.clientY;if(still(t))return;pe=t;
    var w=t.getBoundingClientRect().width/Z();
    t.style.setProperty('--ps',w>300?.985:w>120?.97:w>56?.95:.88);
    t.classList.add('prs');timer=setTimeout(function(){if(pe)pe.classList.add('on')},35);
  });
  stage.addEventListener('pointermove',function(e){if(pe&&(Math.abs(e.clientX-px0)>9||Math.abs(e.clientY-py0)>9))off()});
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){stage.addEventListener(n,function(){if(pe){var x=pe;clearTimeout(timer);x.classList.add('on');setTimeout(function(){x.classList.remove('on')},110);pe=null}})});
  /* 화면을 오른쪽으로 밀면 이전 화면으로 */
  /* 아이폰은 화면 맨 왼쪽에서 밀면 브라우저가 직접 뒤로 가므로, 그때는 함께 움직이지 않음(두 번 뒤로 가는 것 방지) */
  var sb=null,sbA=null,IOS=(/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&(/Safari\//.test(navigator.userAgent)||navigator.standalone);
  sbCut=function(){
    var g=sb&&sb.on?sb:sbA;sb=sbA=null;if(!g)return;g.cut=1;setTimeout(function(){stage._noclick=0},80);
    g.cur.el.style.transform='';g.cur.el.style.zIndex='';g.cur.el.style.boxShadow='';
    if(g.prev){g.prev.el.style.transform='';g.prev.sh.style.opacity=0;hide(g.prev)}
  };
  stage.addEventListener('pointerdown',function(e){
    if(busy||idx<1||top().ov||e.target.closest('.car,.c3,.fld,[data-key],.ov'))return;
    if(IOS&&e.pointerType!=='mouse'&&e.clientX<24){edgeT=Date.now();return}
    sb={x:e.clientX,y:e.clientY,on:0,t:Date.now(),k:0};
  },true);
  window.addEventListener('pointermove',function(e){
    if(!sb)return;var dx=e.clientX-sb.x,dy=e.clientY-sb.y;
    if(!sb.on){
      if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)){sb=null;return}
      if(dx<14||dx<Math.abs(dy)*1.5)return;
      sb.on=1;sb.cur=top();sb.prev=stack[idx-1]&&!stack[idx-1].ov?stack[idx-1]:null;off();stage._noclick=1;
      if(sb.prev)reveal(sb.prev);sb.cur.el.style.zIndex=3;sb.cur.el.style.boxShadow='-10px 0 30px rgba(0,0,0,.10)';
    }
    var k=Math.max(0,Math.min(1,dx/stage.clientWidth));sb.k=k;sb.last=e.clientX;sb.lt=Date.now();
    sb.cur.el.style.transform='translateX('+(k*100)+'%)';
    if(sb.prev){sb.prev.el.style.transform='translateX('+(-26*(1-k))+'%)';sb.prev.sh.style.opacity=.12*(1-k)}
  });
  var sbEnd=function(e){
    if(!sb)return;var g=sb;sb=null;if(!g.on)return;sbA=g;
    setTimeout(function(){stage._noclick=0},80);
    var k=g.k,v=(e&&e.clientX!=null?e.clientX-g.x:0)/Math.max(1,Date.now()-g.t),ok=e&&e.type==='pointerup'&&(k>.33||(v>.45&&k>.06)),d=Math.max(120,(ok?1-k:k)*300);
    busy++;
    var ps=[anim(g.cur.el,[{transform:'translateX('+(k*100)+'%)'},{transform:'translateX('+(ok?100:0)+'%)'}],{duration:d,easing:'ease-out'})];
    if(g.prev){ps.push(anim(g.prev.el,[{transform:'translateX('+(-26*(1-k))+'%)'},{transform:'translateX('+(ok?0:-26)+'%)'}],{duration:d,easing:'ease-out'}));ps.push(anim(g.prev.sh,[{opacity:.12*(1-k)},{opacity:ok?0:.12}],{duration:d}))}
    g.cur.el.style.transform='translateX('+(ok?100:0)+'%)';
    Promise.all(ps).then(function(){
      done();if(g.cut)return;if(sbA===g)sbA=null;g.cur.el.style.boxShadow='';
      if(ok){swiped=1;g.cur.el.style.visibility='hidden';if(g.prev){g.prev.el.style.transform='';g.prev.sh.style.opacity=0}history.back()}
      else{g.cur.el.style.transform='';g.cur.el.style.zIndex='';if(g.prev){hide(g.prev);g.prev.el.style.transform=''}}
    });
  };
  window.addEventListener('pointerup',sbEnd);window.addEventListener('pointercancel',sbEnd);
  stage.addEventListener('click',function(e){
    if(stage._noclick){e.preventDefault();e.stopPropagation();return}
    var cur=top();if(cur&&cur.ov&&cur.drag)return;
    var t=e.target.closest(PSEL);if(!t||busy)return;
    if(t.hasAttribute('data-key'))return;
    if(t._act){t._act(e);return}
    if(t.hasAttribute('data-back')){goBack();return}
    var id=t.getAttribute('data-go');if(!id)return;
    var P=hostOf(top());
    if(!top().ov&&P.before&&P.before(id,t)===false)return;
    if(!top().ov)enter(id,P,t);
    if((t.closest('[data-tabs]')&&!ROOT[id])||(!top().ov&&sibling(P.id,id)))go(id,{replace:true,kind:'fade'});else go(id);
  },false);
  D.addEventListener('keydown',function(e){
    if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches(PSEL)&&stage.contains(e.target)){e.preventDefault();if(e.target.hasAttribute('data-key'))pressKey(e.target);else e.target.click();return}
    if(e.key==='Escape'&&top().ov&&!busy){goBack();return}
    var P=hostOf(top());if(!P||!P.onKey||top().ov||/INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(/^\d$/.test(e.key))P.onKey(e.key);else if(e.key==='Backspace')P.onKey('del');
  });
}

/* ───── 키패드: 금액 · 비밀번호 ───── */
function pressKey(k){
  var P=hostOf(top());if(!P||busy||top().ov)return;
  var f=k.querySelector('.kf');if(f)f.animate([{opacity:.10},{opacity:0}],{duration:320,easing:'ease-out'});
  buzz(6);P.onKey&&P.onKey(k.getAttribute('data-key'));
}
function keypad(P){
  var cells=[];
  $$('p',P.el).forEach(function(p){var t=txt(p),c=p.parentNode;if(/^(\d|00)$/.test(t)&&px(p,'fontSize')>=18&&px(c,'width')>=90&&px(c,'height')>=44)cells.push([c,t])});
  if(cells.length<10)return;
  var pad=cells[0][0].parentNode.parentNode;
  if(pad.hasAttribute('data-go')){P.padGo=pad.getAttribute('data-go');pad.removeAttribute('data-go')}
  $$('div',pad).forEach(function(c){
    if(px(c,'width')<90||px(c,'height')<44||c.querySelector('div'))return;
    var i=c.querySelector('i'),p=c.querySelector('p');
    if(i&&!p)cells.push([c,'del']);
  });
  cells.forEach(function(c){c[0].setAttribute('data-key',c[1]);var f=el('div','kf');c[0].appendChild(f)});
  /* 비밀번호 점 */
  var dots=null;
  $$('div',P.scr).forEach(function(g){
    var ks=[].slice.call(g.children);if(dots||ks.length<4||ks.length>8)return;
    if(ks.every(function(k){return px(k,'width')<=18&&px(k,'width')===px(k,'height')&&/50%/.test(k.style.borderRadius)}))dots=ks;
  });
  P.kp=pad;
  if(dots)pinCtl(P,dots);else amountCtl(P);
}
/* 키패드 화면을 한 화면에 맞춤: 높이가 모자라면 숫자 줄과 위쪽 여백을 줄이고, 위아래가 따로 움직이지 않게 고정 */
function fitPad(P){
  var pad=P&&P.kp;if(!pad||!P.bar.contains(pad)||!P.el.isConnected||P.el.style.display==='none')return;
  var z=stage.clientWidth/W,scr=P.scr,box=pad.parentNode,rows=[].slice.call(pad.children).filter(function(r){return r.querySelector('[data-key]')});
  if(!rows.length||!P.sc.clientWidth)return;
  if(!P.kf0)P.kf0={h:px(rows[0],'height'),box:px(box,'height'),pad:px(pad,'height')};
  var o=P.kf0,after=[].slice.call(box.children).filter(function(c){return c!==pad&&px(c,'top')>=o.pad-1}),last=after[after.length-1];
  function rowH(h,trim){
    rows.forEach(function(r,i){r.style.top=i*h+'px';r.style.height=h+'px';
      [].forEach.call(r.children,function(c){c.style.height=h+'px';[].forEach.call(c.children,function(k){if(!k.classList.contains('kf'))k.style.marginTop=(h-o.h)/2+'px'})})});
    var d=(o.h-h)*rows.length;pad.style.height=(o.pad-d)+'px';after.forEach(function(c){c.style.marginTop=-d+'px'});box.style.height=(o.box-d-trim)+'px';
  }
  /* 위쪽 내용을 위에서부터 덩어리로 나눔 */
  var bl=[];[].forEach.call(scr.children,function(c){if(c.tagName!=='DIV')return;var ks=[].filter.call(c.children,function(k){return /^(DIV|P)$/.test(k.tagName)&&k.getClientRects().length});(ks.length?ks:[c]).forEach(function(k){k.style.marginTop='';bl.push(k)})});
  var y1=P.el.scrollTop;rowH(o.h,0);P.el.classList.remove('pad-one');P.el.classList.add('pad-fit');P.sc.scrollTop=0;P.sc.style.height='';scr.style.transform='';
  var R=scr.getBoundingClientRect(),k=R.width/W,cut=-(parseFloat(scr.style.marginTop)||0);if(!k)return;
  bl=bl.map(function(e){var r=e.getBoundingClientRect();return {e:e,t:(r.top-R.top)/k-cut,b:(r.bottom-R.top)/k-cut}}).filter(function(b){return b.b>b.t}).sort(function(a,b){return a.t-b.t});
  if(!bl.length)return;
  var low=Math.max.apply(null,bl.map(function(b){return b.b})),need=low+8-P.sc.clientHeight/z;
  if(need<=0)return;
  var sh=0,n=rows.length,h=o.h-Math.min(10,Math.ceil(need/n));need-=(o.h-h)*n;
  if(need>0){
    var edge=0,room=0;bl.forEach(function(b){b.g=Math.max(0,b.t-edge-6);edge=Math.max(edge,b.b);room+=b.g});
    var q=room?Math.min(1,need/room):0;sh=0;bl.forEach(function(b){sh+=b.g*q;if(sh)b.e.style.marginTop=-sh+'px'});need-=sh;
  }
  if(need>.5){var m=Math.min(6,Math.ceil(need/n));h-=m;need-=m*n}
  var trim=0;if(need>.5&&last){trim=Math.min(8,need);need-=trim}
  rowH(h,trim);
  if(need<=.5)return;
  /* 그래도 모자라면 위쪽 내용을 조금 축소하고, 가로로 돌린 화면처럼 너무 낮으면 전체가 함께 움직이게 함 */
  var end=low-sh,q2=(end-need)/end;
  if(q2>=.8){scr.style.transformOrigin='50% '+cut+'px';scr.style.transform='scale('+q2+')';return}
  P.el.classList.remove('pad-fit');P.el.classList.add('pad-one');P.sc.style.height=(end+8)*z+'px';P.el.scrollTop=y1;
}
function pinCtl(P,dots){
  var v='',first=null,lock=0,ON='#1c2340',OFF='#e8e8e8',two=/설정|재설정/.test(P.title)&&P.id!=='P-006';
  var head=findP(P.scr,/비밀번호|입력/,16),msg=head?head.nextElementSibling:null,h0=head?txt(head):'',m0=msg?txt(msg):'',mc=msg?msg.style.color:'';
  function paint(){dots.forEach(function(d,i){var on=i<v.length;if(on&&!d._on)d.animate([{transform:'scale(.5)'},{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});d._on=on;d.style.background=on?ON:OFF})}
  function say(h,m,err){if(head&&h)setText(head,h);if(msg&&m!=null){setText(msg,m);msg.style.color=err?'#d32f35':mc}}
  function fail(h,m){lock=1;shake(dots[0].parentNode);say(h,m,1);later(P,function(){v='';paint();lock=0},420)}
  P.onKey=function(k){
    if(lock)return;
    if(k==='del'){v=v.slice(0,-1);paint();return}
    if(k==='00'||v.length>=dots.length)return;
    v+=k;paint();
    if(v.length<dots.length)return;
    if(two){
      if(first==null){
        if(/^(\d)\1+$/.test(v)||'0123456789876543210'.indexOf(v)>=0){fail(h0,'같은 숫자나 연속된 숫자는 사용할 수 없습니다.');return}
        first=v;lock=1;later(P,function(){v='';paint();say('한 번 더 입력해 주세요.','확인을 위해 같은 번호를 다시 입력합니다.');lock=0},260);return;
      }
      if(first!==v){first=null;fail(h0,'번호가 일치하지 않습니다. 처음부터 다시 입력해 주세요.');return}
    }
    if(!two){if(v===BADC){pinBad(P,fail,msg);return}S.pinN=0;S.lk=0}
    lock=1;
    var box=dots[0].parentNode,sp=el('div','spin');sp.style.top=(px(box,'top')+52)+'px';sp.style.left=(px(box,'left')+px(box,'width')/2)+'px';
    later(P,function(){box.parentNode.appendChild(sp)},120);
    later(P,function(){sp.remove();lock=0;if(P.padGo)go(P.padGo)},720);
  };
  P.onShow=function(){v='';first=null;lock=0;paint();if(two)say(h0,m0)};
  paint();
}
/* 충전: 출금 계좌 상자 안에 그 계좌의 현재 잔액을 표시 */
function balRow(P){
  var a=findP(P.scr,/은행 [\d*-]{6,}/);if(!a)return null;
  var box=a.parentNode,card=box.parentNode,h0=px(card,'height'),b=a.cloneNode(true),t=px(a,'top')+22;
  b._ctl=1;b.style.top=t+'px';b.style.fontWeight=500;b.style.color='#696969';b.textContent='잔액 '+fmt(accBal(bankOf(P)))+'원';box.appendChild(b);box.style.height=(t+14)+'px';
  var h=t+14+24;grow(card,h-h0);
  [].forEach.call(card.children,function(c){if(!c.classList.contains('kf'))c.style.top=(h-px(c,'height'))/2+'px'});return b;
}
function amountCtl(P){
  var ap=null;$$('p',P.scr).forEach(function(p){if(!ap&&px(p,'fontSize')>=28&&/^[\d,]+$/.test(txt(p)))ap=p});
  var row=/^P-(013|164)$/.test(P.id)?balRow(P):null;
  if(!ap||!P.flow)return;
  var f=P.flow,d=DEF[f],unit=ap.nextElementSibling,blk=ap.parentNode.parentNode,sub=null;
  $$('p',blk).forEach(function(p){if(!sub&&p!==ap&&p!==unit&&/[\d,]{3,}(원|P)?$/.test(txt(p)))sub=p});
  ap._ctl=1;if(sub)sub._ctl=1;
  var col=ap.style.color,scol=sub?sub.style.color:'',st0=sub?txt(sub):'',pre=st0.replace(/[\d,]+(원|P)?$/,''),suf=(/(원|P)$/.exec(st0)||[''])[0];
  var T=tx(f),v=T.amt||0,cta=null;
  function acc(){return accBal(bankOf(P))}
  function mid(p){p.style.left=((px(p.parentNode,'width')-mw(p))/2)+'px'}
  $$('[data-go]',P.el).forEach(function(e){if(px(e,'height')>=44&&px(e,'width')>=200)cta=e});
  function max(){return f==='charge'?Math.min(acc(),Math.max(0,2000000-S.bal)):f==='point'?ptHave(ptk()):S.bal}
  var FULL='보유 한도 200만원을 모두 채워 충전하실 수 없습니다.';
  function full(){return f==='charge'&&S.bal>=2000000}
  function over(){return v>max()}
  /* 넘치는 금액은 최대 금액으로 맞추고 이유를 안내 */
  function capMsg(){
    var m=max(),w=fmt(m);
    if(f==='point')return m?'보유하신 '+w+(ptk()==='K'?'마일':'P')+'까지 전환하실 수 있습니다.':'전환하실 포인트가 없습니다.';
    if(f==='charge')return acc()<=0?bankOf(P)+' 계좌에 잔액이 없습니다. 다른 계좌를 선택해 주세요.':acc()<=2000000-S.bal?'계좌 잔액 '+w+'원까지 충전하실 수 있습니다.':'보유 한도까지 '+w+'원 충전하실 수 있습니다.';
    return m?'보유 머니 '+w+'원까지 '+d.label+'하실 수 있습니다.':'보유 머니가 없습니다. 먼저 충전해 주세요.';
  }
  /* 송금은 부족한 만큼 충전하고 이어 가는 창(P-090)이 있어 금액을 그대로 둠 */
  function put(n){var x=n>max(),big=n>99999999;if(f==='send'){if(!big)v=n}else v=x?max():n;paint();if(x){shake(ap.parentNode);if(f!=='send'||big)toast(capMsg())}}
  function paint(){
    setText(ap,fmt(v));ap.style.color=v?col:'#70757b';if(unit)unit.style.color=v?col:'#70757b';
    if(row)row.textContent='잔액 '+fmt(acc())+'원';
    if(sub){
      if(full()){setText(sub,'보유 한도 200만원을 모두 채웠습니다.');sub.style.color=scol}
      else if(over()){setText(sub,f==='charge'?(v>acc()?bankOf(P)+' 계좌 잔액이 부족합니다.':'보유 한도 200만원을 넘을 수 없습니다.'):f==='point'?'보유하신 '+fmt(max())+(ptk()==='K'?'마일':'P')+'까지 전환하실 수 있습니다.':'보유 머니가 부족합니다. 현재 '+fmt(S.bal)+'원');sub.style.color='#d32f35'}
      else{setText(sub,(!v&&/후/.test(pre)?'보유 머니 ':pre)+fmt(/후/.test(pre)?S.bal+d.sign*v:S.bal)+suf);sub.style.color=scol}
      mid(sub);
    }
    if(cta){var cb=cta;cb.style.background=full()?'#d5d9e0':'#1c2340'}
    T.amt=v;if(f==='charge'||f==='withdraw')T.bank=bankOf(P);save();
  }
  P.onKey=function(k){
    var n=k==='del'?Math.floor(v/10):parseInt(String(v)+k,10);
    if(full()&&k!=='del'){shake(ap.parentNode);toast(FULL);return}
    if(k==='del'){v=n;paint()}else put(n);
  };
  $$('p',P.scr).forEach(function(p){
    var t=txt(p),m=/^\+(\d+)만$/.exec(t),c=p.parentNode;
    if(!m&&t!=='전액')return;
    c.setAttribute('data-act','1');c._act=function(){if(full()){toast(FULL);return}if(m||max()<=0)put(m?v+m[1]*10000:1);else{v=max();paint()}buzz(6)};
  });
  P.before=function(id,e){
    if(e!==cta)return;
    if(full()){toast(FULL);return false}
    if(v<=0){shake(ap.parentNode);toast('금액을 입력해 주세요.');return false}
    if(over()){shake(ap.parentNode);if(f==='send'){go('P-090');return false}if(f==='charge'&&v>acc()){go('P-140');return false}toast(f==='charge'?'충전 한도를 넘었습니다.':f==='point'?'보유 포인트를 넘었습니다.':'보유 머니가 부족합니다.');return false}
    if(f==='send'&&v>500000){go('P-091');return false}if(f==='send'&&T.to&&T.to.name==='박준호'&&v>150000){go('P-143');return false}
  };
  P.onShow=function(){T=tx(f);v=T.amt||0;paint()};P.repaint=paint;
  paint();
}

/* ───── 글자: 자간(크기별) · 두 줄 사이 간격 · 뱃지 글자 세로 위치 ───── */
function lsOf(fs){return fs<=12?-.003:fs<=14?-.006:fs<=16?-.01:fs<=20?-.015:-.02}
function respace(P){
  $$('p',P.el).forEach(function(p){
    var fs=px(p,'fontSize');if(!fs||p._ls)return;p._ls=1;var v=(fs*lsOf(fs)).toFixed(3)+'px';
    if(/px$/.test(p.style.width))p.style.letterSpacing=v;else mutate(p,function(){p.style.letterSpacing=v});
  });
  /* 뱃지: 글자 위아래 여백을 같게 */
  $$('div',P.el).forEach(function(b){
    var h=px(b,'height');if(h<14||h>22||b._bd||!b.style.background||!b.style.borderRadius)return;
    var ps=$$('p',b);if(ps.length!==1||px(ps[0],'fontSize')>12)return;b._bd=1;
    var p=ps[0],off=absTop(p,b),fs=px(p,'fontSize'),want=(h-fs)/2+fs*.04;p.style.top=(px(p,'top')+(want-off))+'px';
  });
}
function loosen(P){
  $$('div',P.el).forEach(function(c){
    var ks=[].slice.call(c.children);if(ks.length<2||c._lo||ks.some(function(k){return k.tagName!=='P'}))return;
    c._lo=1;for(var a=c;a&&a.style&&!a.classList.contains('scr');a=a.parentNode){if(bgUrl(a)||/gradient/.test(a.style.background)&&px(a,'height')<200&&px(a,'width')<340)return}ks.sort(function(a,b){return px(a,'top')-px(b,'top')});
    var add=0,tops=ks.map(function(k){return px(k,'top')}),hs=ks.map(function(k){return mh(k)||px(k,'fontSize')});
    for(var i=1;i<ks.length;i++){
      var gap=tops[i]-(tops[i-1]+hs[i-1]);
      var want=/^(입금|출금) 계좌$/.test(txt(ks[i-1]))?12:6;
      if(gap>=-1&&gap<want-.5&&px(ks[i],'left')<px(ks[i-1],'left')+wOf(ks[i-1])*.6)add+=want-Math.max(0,gap);
      if(add)ks[i].style.top=(tops[i]+add)+'px';
    }
    if(!add)return;
    var H=px(c,'height'),par=c.parentNode,ph=px(par,'height'),ct=px(c,'top');c.style.height=(H+add)+'px';
    if(par.classList.contains('scr')||par.classList.contains('ab'))return;
    if(Math.abs(ct-(ph-H)/2)<=2&&ph-H-add>=2){c.style.top=(ct-add/2)+'px';return}
    var below=[].some.call(par.children,function(x){return x!==c&&x.style&&px(x,'top')>=ct+H-1&&px(x,'top')<ct+H+add+2});
    if(below||ct+H+add>ph){c.style.height=H+'px';grow(c,add)}
  });
}

/* ───── 스위치 ───── */
function switches(P){
  $$('i',P.el).forEach(function(i){
    var u=bgUrl(i);if(px(i,'width')!==44||px(i,'height')!==26||!/s13vddbc|shqlx75|s1w9hp1e/.test(u))return;
    var row=i.parentNode,key=P.id+':'+(firstText(row)||$$('i',P.el).indexOf(i)),on=/s13vddbc|shqlx75/.test(u);
    if(S.sw[key]!=null)on=!!S.sw[key];
    i.style.background='';i.classList.add('sw');i.classList.toggle('on',on);
    var hit=px(row,'height')<=80?row:i;hit.setAttribute('data-act','1');hit._still=1;
    hit._act=function(){on=!on;i.classList.toggle('on',on);S.sw[key]=on?1:0;save();buzz(8);P.onSwitch&&P.onSwitch(key,on,row)};
  });
}

/* ───── 가로로 넘기는 목록 + 인디케이터 ───── */
function absLeft(e,stop){var x=0;while(e&&e!==stop){x+=px(e,'left');e=e.parentNode}return x}
function carousels(P){
  $$('div',P.scr).forEach(function(c){
    var ks=[].slice.call(c.children);if(ks.length<2||c._car||c.closest('.car'))return;
    var kw=px(ks[0],'width'),kt=px(ks[0],'top');if(kw<110)return;
    if(!ks.every(function(k){return k.tagName==='DIV'&&Math.abs(px(k,'width')-kw)<1.5&&px(k,'top')===kt}))return;
    var step=px(ks[1],'left')-px(ks[0],'left'),lastR=px(ks[ks.length-1],'left')+kw,cw=px(c,'width');
    if(step<kw||lastR<=cw+10)return;
    for(var a=c.parentNode;a&&a!==P.scr;a=a.parentNode){if(a.style.overflow==='hidden'&&px(a,'width')<359)return}
    var off=absLeft(c,P.scr);
    c._car=1;c.classList.add('car');c.style.left=(px(c,'left')-off)+'px';c.style.width=W+'px';
    var tr=el('div','car-t');ks.forEach(function(k){k.style.left=(px(k,'left')+off)+'px';tr.appendChild(k)});tr.style.width=(lastR+off*2)+'px';c.appendChild(tr);
    var n=ks.length,maxX=0,i=0,x=0,dots=null,x1=px(ks[0],'left');
    /* 숨긴 카드는 빼고 셈 */
    function fitCar(){n=Math.max(1,ks.filter(function(k){return k.style.display!=='none'}).length);maxX=Math.max(0,x1+(n-1)*step+kw-W+Math.min(60,x1))}
    fitCar();
    function pos(k){return Math.min(k*step,maxX)}
    function set(k,quick){fitCar();i=Math.max(0,Math.min(n-1,k));while(i>0&&pos(i)===pos(i-1)&&pos(i)===maxX&&pos(i-1)>=maxX)i--;var to=-pos(i);tr.animate([{transform:'translateX('+x+'px)'},{transform:'translateX('+to+'px)'}],{duration:RM?1:(quick?200:380),easing:EASE});x=to;tr.style.transform='translateX('+x+'px)';dots&&dots(i);P.onCar&&P.onCar(i,c)}
    c._go=function(k){set(k)};c._cards=ks;
    var x0=null,y0=0,dx=0,drag=0,base=0,pid=null;
    c.addEventListener('pointerdown',function(e){x0=e.clientX;y0=e.clientY;dx=0;drag=0;base=x;pid=e.pointerId});
    c.addEventListener('pointermove',function(e){
      if(x0==null)return;dx=(e.clientX-x0)/Z();var dy=(e.clientY-y0)/Z();
      if(!drag){if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy))return;drag=1;try{c.setPointerCapture(pid)}catch(er){}}
      var nx=base+dx;if(nx>0)nx*=.3;if(nx<-maxX)nx=-maxX+(nx+maxX)*.3;x=nx;tr.style.transform='translateX('+x+'px)';
    });
    var up=function(){
      if(x0==null)return;x0=null;if(!drag)return;
      stage._noclick=1;setTimeout(function(){stage._noclick=0},60);
      set(dx<-22?i+1:dx>22?i-1:i);
    };
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('wheel',function(e){if(Math.abs(e.deltaX)<Math.abs(e.deltaY)||c._w)return;e.preventDefault();c._w=1;setTimeout(function(){c._w=0},420);set(e.deltaX>0?i+1:i-1)},{passive:false});
    /* 인디케이터 */
    var nx=c.nextElementSibling,ind=nx&&px(nx,'height')<=12?nx.querySelector('i'):null;for(var q=nx,qn=0;!ind&&q&&qn++<3;q=q.nextElementSibling)if(q.tagName==='I'&&px(q,'height')<=8&&px(q,'width')<=90&&px(q,'width')>=16)ind=q;
    if(ind&&bgUrl(ind)){
      var u=bgUrl(ind).replace(/^\.\.\//,'../');
      fetch(u).then(function(r){return r.text()}).then(function(svg){
        var rs=[],re=/<rect([^>]*)>/g,m;while((m=re.exec(svg))){var g=function(k){var q=new RegExp('\\s'+k+'="([^"]+)"').exec(m[1]);return q?q[1]:null};rs.push({x:+(g('x')||0),w:+g('width'),h:+g('height'),f:g('fill')})}
        if(rs.length<2)return;
        var act=rs.reduce(function(a,b){return b.w>a.w?b:a}),ina=rs.filter(function(r){return r!==act})[0],gap=rs[1].x-rs[0].x-rs[0].w;
        var box=el('div','dots');box.style.cssText='left:'+ind.style.left+';top:'+ind.style.top+';width:'+ind.style.width+';height:'+ind.style.height;
        var bs=rs.map(function(){var b=el('b');b.style.height=act.h+'px';box.appendChild(b);return b});
        ind.parentNode.replaceChild(box,ind);
        var bar2=rs.length===2&&rs[0].x===rs[1].x;/* 긴 막대 위를 짧은 막대가 움직이는 모양 */
        if(bar2)bs.forEach(function(b,q){b.style.left='0px';b.style.width=(q?ina:act).w+'px';b.style.background=(q?ina:act).f;b.style.borderRadius='99px'});
        dots=function(k){if(bar2){bs[1].style.left=((act.w-ina.w)*(maxX?pos(k)/maxX:0))+'px';box.style.display=maxX?'':'none';return}var a=Math.round(k*(bs.length-1)/Math.max(1,n-1)),xx=0;if(n===bs.length)a=k;bs.forEach(function(b,q){var w=q===a?act.w:ina.w;b.style.left=xx+'px';b.style.width=w+'px';b.style.background=q===a?act.f:ina.f;xx+=w+gap})};
        dots(i);
      }).catch(function(){});
    }
  });
}

/* ───── 칩(알약 모양 선택) ───── */
function segs(P){
  $$('div',P.el).forEach(function(g){
    var ks=[].slice.call(g.children);if(ks.length<2||ks.length>8||g._seg)return;
    var on=null,ok=ks.every(function(k){
      var h=px(k,'height');if(k.tagName!=='DIV'||h<26||h>44||parseFloat(k.style.borderRadius)<13||!k.querySelector('p')||k.querySelector('[data-go]'))return false;
      if(/^#1c2340|rgb\(28, 35, 64\)|#ffc533|rgb\(255, 197, 51\)/i.test(k.style.background)){if(on)return false;on=k}
      return true;
    })&&!(px(ks[1],'top')===px(ks[0],'top')&&px(ks[1],'left')<px(ks[0],'left')+px(ks[0],'width'));/* 겹쳐 놓인 프로필 원은 칩이 아님 */
    if(!ok||!on)return;
    g._seg=1;
    ks.forEach(function(k,i){
      k._sel=function(){
        if(k===on)return;
        var a=on.style.background,b=on.style.boxShadow,pa=on.querySelector('p'),pb=k.querySelector('p'),ca=pa.style.color,wa=pa.style.fontWeight;
        on.style.background=k.style.background;on.style.boxShadow=k.style.boxShadow;k.style.background=a;k.style.boxShadow=b;
        pa.style.color=pb.style.color;pa.style.fontWeight=pb.style.fontWeight;pb.style.color=ca;pb.style.fontWeight=wa;
        on=k;k.animate([{transform:'scale(.94)'},{transform:'scale(1)'}],{duration:200,easing:'ease-out'});buzz(6);
        if(P.onSeg)P.onSeg(txt(k),i,g);else chipDefault(P,txt(k),g);
      };
      if(k.hasAttribute('data-go'))return;
      k.setAttribute('data-act','1');k._act=k._sel;
    });
  });
}

/* ───── 화면별 동작 ───── */
function hotspots(P){
  $$('[data-hd]',P.el).forEach(function(h){
    var a=el('div'),b=el('div');a.style.cssText='left:-8px;top:-8px;width:40px;height:40px';b.style.cssText='left:32px;top:-8px;width:40px;height:40px';
    a.setAttribute('data-go','P-008');b.setAttribute('data-go','P-009');h.appendChild(a);h.appendChild(b);
  });
}
/* 보상이 생기는 순간: 동전·종이 조각이 튀어나와 흩어짐 */
function burst(P,from,o){
  if(RM||!from)return;o=o||{};
  var host=P.el,hr=host.getBoundingClientRect(),r=from.getBoundingClientRect();if(!r.width)return;
  var z=Z(),cx=r.left-hr.left+r.width*(o.x==null?.5:o.x),cy=r.top-hr.top+r.height*(o.y==null?.42:o.y),n=o.n||22;
  var L=el('div');L.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:15;overflow:hidden';host.appendChild(L);
  var cols=['#ffc400','#ffd95a','#f0a800','#ffe9a8','#1c2340','#2aa775'],G=1500*z,last=0;
  for(var i=0;i<n;i++){
    var coin=i%3===0,sz=(coin?11+Math.random()*7:5+Math.random()*4)*z,e=el('i');
    e.style.cssText='position:absolute;left:'+(cx-sz/2)+'px;top:'+(cy-sz/2)+'px;width:'+sz+'px;height:'+(coin?sz:sz*1.7)+'px;border-radius:'+(coin?'50%':(1.5*z)+'px')+';background:'+(coin?'radial-gradient(circle at 35% 30%,#fff3b0 0,#ffcf33 38%,#f2a900 72%,#d48a00 100%)':cols[i%cols.length])+(coin?';box-shadow:inset 0 0 0 '+(1.2*z)+'px rgba(180,110,0,.45)':'');
    L.appendChild(e);
    var ang=-Math.PI/2+(Math.random()-.5)*Math.PI*1.25,sp=(260+Math.random()*300)*z*(o.power||1),vx=Math.cos(ang)*sp,vy=Math.sin(ang)*sp,rot=(Math.random()-.5)*900,dur=950+Math.random()*550,kf=[],K=14;
    for(var k=0;k<=K;k++){var t=k/K*dur/1000,x=vx*t*(1-.18*t),y=vy*t+.5*G*t*t;
      kf.push({transform:'translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) rotate('+(rot*t).toFixed(0)+'deg) scale('+(k===0?.2:1)+')',opacity:k===0?0:k>=K-2?(K-k)/3:1,offset:k/K})}
    var dl=(o.delay||0)+Math.random()*140;last=Math.max(last,dl+dur);
    e.animate(kf,{duration:dur,delay:dl,easing:'linear',fill:'both'});
  }
  setTimeout(function(){L.remove()},last+80);
}
function countTo(P,o,from,to){
  var t0=null,dur=1;o.hold=1;/* 보이는 효과는 rollMoney가 맡음 */
  function step(ts){if(t0==null)t0=ts;var k=Math.min(1,(ts-t0)/dur),e=1-Math.pow(1-k,3),s=fmt(from+(to-from)*e);
    mutate(o.p,function(){o.n.nodeValue=s});if(k<1&&P===top())requestAnimationFrame(step);else{o.hold=0;hydrate(P)}}
  requestAnimationFrame(step);
}
/* 홈 */
SCR['P-007']=function(P){
  var CAT={'머니':['충전','송금','QR 결제','환전','포인트 전환','출금','이용내역','연결 계좌','내 자산','소비 분석','오늘의 환율'],'혜택':['출석체크','쿠폰함','이벤트','선물하기','친구 초대'],'금융상품':['적금','카드','안심 보험']};
  var grid=null,items=[],slots=[];
  $$('[data-go="P-013"]',P.scr).forEach(function(e){var g=e.parentNode.parentNode;if(!grid&&px(e,'width')<110&&g&&$$('[data-go]',g).length>=12)grid=g});
  if(grid){items=$$('[data-go]',grid).filter(function(e){return px(e,'width')<110});items.forEach(function(e){slots.push({el:e,row:e.parentNode,l:px(e,'left'),t:px(e.parentNode,'top')+px(e,'top')})})}
  var gh=grid?px(grid,'height'):0,rowH=slots.length>4?slots[4].t-slots[0].t:0;
  P.onSeg=function(label){
    if(!grid||!rowH)return;
    var keep=slots.filter(function(s){return label==='전체'||(CAT[label]||[]).indexOf(txt(s.el))>=0}),n=0;
    slots.forEach(function(s){
      var on=keep.indexOf(s)>=0,e=s.el;
      if(on){var tgt=slots[n++],dx=tgt.l-px(e,'left'),dy=(tgt.t-px(tgt.row,'top'))+(px(tgt.row,'top')-px(e.parentNode,'top'))-px(e,'top');
        e.style.display='';e.style.pointerEvents='';var fl=px(e,'left'),ft=px(e,'top');
        e.style.left=(fl+dx)+'px';e.style.top=(ft+dy)+'px';e.parentNode.style.overflow='visible';
        e.animate([{transform:'translate('+(-dx)+'px,'+(-dy)+'px)',opacity:e._hid?0:1},{transform:'translate(0,0)',opacity:1}],{duration:RM?1:320,easing:EASE});e._hid=0}
      else if(!e._hid){e._hid=1;e.style.pointerEvents='none';e.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.8)'}],{duration:RM?1:160}).onfinish=function(){if(e._hid)e.style.display='none'}}
    });
    var rows=Math.max(1,Math.ceil(keep.length/4)),nh=gh-(Math.ceil(slots.length/4)-rows)*rowH,dh=nh-px(grid,'height');
    if(dh)grow(grid,dh);
  };
  /* 100만 원부터는 글자를 줄여 카드와 겹치지 않게 함 */
  var am=P.scr.querySelector('[data-amt]');if(am){var fitA=function(){am.style.fontSize=txt(am).length>7?'34px':'44px'};fitA();new MutationObserver(fitA).observe(am,{childList:true,characterData:true,subtree:true})}
  /* 잔액 가리기 */
  var eye=null,lab=findP(P.scr,/^보유 머니$/);if(lab&&lab.nextElementSibling&&lab.nextElementSibling.tagName==='I')eye=lab.nextElementSibling;
  var balP=findP(P.scr,S.nw?/^1,000$/:/^128,500$/,S.nw?34:28);
  tokenize(P);if(S.nw){P.tp=[];tok(P,balP,'{bal}')}P.tp.forEach(function(o){if(o.p===balP){o.mask=1;P.balT=o}});
  if(eye){var hit=el('div');hit.style.cssText='left:'+(px(eye,'left')-9)+'px;top:'+(px(eye,'top')-9)+'px;width:36px;height:36px';eye.parentNode.appendChild(hit);hit.setAttribute('data-act','1');hit.setAttribute('aria-label','보유 머니 숨기기·보기');
    hit._act=function(){S.hide=!S.hide;save();eye.style.opacity=S.hide?.45:1;hydrate(P);if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility=S.hide?'hidden':''};
    if(S.hide){eye.style.opacity=.45;if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility='hidden'}}
  P.onShow=function(){
    if(P.lastBal!=null&&P.lastBal!==S.bal&&P.balT&&!S.hide){var d=S.bal-P.lastBal;countTo(P,P.balT,P.lastBal,S.bal);if(d>0)later(P,function(){burst(P,P.balT.p,{n:14,y:.5,power:.7})},200);later(P,function(){toast((d>0?'+':'-')+fmt(Math.abs(d))+'원 · 보유 머니 '+fmt(S.bal)+'원')},350)}
    P.lastBal=S.bal;
  };
};
/* 스플래시 */
SCR['P-001']=function(P){P.el.style.background='#0e1736';P.onShow=function(){var k=P.sc.clientHeight/Math.max(1,P.sc.scrollHeight);if(k>1){P.scr.style.transformOrigin='50% 0';P.scr.style.transform='scale('+Math.min(1.5,k+.01)+')'}later(P,function(){if(top()===P)go('P-002',{replace:true,kind:'fade'})},1500)}};
/* 약관 동의 */
SCR['P-003']=function(P){
  var all=null,rows=[];
  $$('i',P.scr).forEach(function(i){
    var u=bgUrl(i);
    if(/s1ihfmrq/.test(u))all=i;
    else if(/s7oo4tk/.test(u)){i.style.webkitMask=i.style.mask='url('+u+') center/100% 100% no-repeat';i.style.background='#1c2340';rows.push({i:i,row:i.parentNode,on:false,req:/필수/.test(txt(i.parentNode))})}
  });
  if(!all||!rows.length)return;
  var ar=all.parentNode;
  function paint(){
    rows.forEach(function(r){r.i.style.background=r.on?'#1c2340':'#d0d0d0';r.i.style.transition='background .15s'});
    var a=rows.every(function(r){return r.on});all.style.filter=a?'':'grayscale(1) brightness(2.6)';all.style.opacity=a?1:.55;all.style.transition='opacity .15s';
  }
  rows.forEach(function(r){
    var id=r.row.getAttribute('data-go');r.row.removeAttribute('data-go');
    r.row.setAttribute('data-act','1');r.row.style.setProperty('--ps',1);
    r.row._act=function(){r.on=!r.on;paint();r.i.animate([{transform:'scale(.7)'},{transform:'scale(1.15)'},{transform:'scale(1)'}],{duration:200});buzz(6)};
    /* 글자와 화살표는 약관 본문으로 이동, 체크만 동의 */
    var ar2=$$('i',r.row).pop();if(ar2&&ar2!==r.i){var h2=el('div');var L0=absLeft(r.i,r.row)+px(r.i,'width')+6;h2.style.cssText='left:'+L0+'px;top:0;width:'+(px(r.row,'width')-L0)+'px;height:'+px(r.row,'height')+'px';h2.setAttribute('data-act','1');h2.style.setProperty('--ps',1);h2._act=function(){S.term=txt(r.row).replace(/^\[[^\]]*\]\s*/,'').replace(/ 동의$/,'');go(id||'P-088')};r.row._still=1;r.row.appendChild(h2)}
  });
  ar.setAttribute('data-act','1');ar.style.setProperty('--ps',.985);
  ar._act=function(){var a=!rows.every(function(r){return r.on});rows.forEach(function(r){r.on=a});paint();all.animate([{transform:'scale(.7)'},{transform:'scale(1.15)'},{transform:'scale(1)'}],{duration:220});buzz(8)};
  P.before=function(id){if(id==='P-004'&&!rows.every(function(r){return !r.req||r.on})){toast('필수 약관에 동의해 주세요.');rows.forEach(function(r){if(r.req&&!r.on)shake(r.row)});return false}};
  paint();
};
/* 송금 — 받는 사람 */
SCR['P-017']=function(P){
  var base=$$('[data-go="P-018"]',P.scr)[0];if(!base)return;
  var list=up(base,320).parentNode;/* 누르는 영역이 줄 전체로 넓어진 뒤에도 줄마다 연결 */
  [].forEach.call(list.children,function(row){
    var ps=$$('p',row);if(ps.length<3)return;
    var info=ps.filter(function(p){return px(p,'fontSize')>=16})[0],sub=ps.filter(function(p){return px(p,'fontSize')===12})[0];if(!info||!sub)return;
    row.setAttribute('data-act','1');row.style.setProperty('--ps',.985);
    $$('[data-go]',row).forEach(function(e){e.removeAttribute('data-go')});
    var av=null;$$('div',row).forEach(function(d){if(!av&&/50%|20px/.test(d.style.borderRadius)&&px(d,'width')===40&&d.querySelector('p'))av=d});
    row._act=function(){S.tx={flow:'send',amt:0,to:{name:txt(info),sub:txt(sub),ini:av?txt(av):txt(info).charAt(0),bg:av?av.style.background:''}};save();go('P-018')};
  });
};
/* 완료 화면: 숫자·항목이 차례로 나타남 */
function celebrate(P){
  var blocks=[];$$('p',P.scr).forEach(function(p){if(px(p,'fontSize')>=28&&/^[\d,]+$/.test(txt(p))&&!P.big)P.big=p});
  var cont=P.scr.children[0];if(!cont)return;
  blocks=[].slice.call(cont.children);
  P.onShow=function(){
    if(P.played)return;P.played=1;
    blocks.forEach(function(b,i){b.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:420,delay:RM?0:80+i*70,easing:EASE,fill:'backwards'})});
    var ic=cont.querySelector('i,div[style*="url("]');
    if(ic)ic.animate([{transform:'scale(.4)',opacity:0},{transform:'scale(1.12)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:RM?1:520,delay:60,easing:'cubic-bezier(.3,1.4,.5,1)',fill:'backwards'});
    if(ic)later(P,function(){burst(P,ic,{delay:0})},RM?0:360);
    buzz([10,40,18]);
  };
}
['P-011','P-021','P-025','P-029','P-033','P-036','P-085','P-043','P-100','P-117'].forEach(function(id){SCR[id]=celebrate});
/* QR 결제 — 스캔: 인식선이 움직이고 잠시 뒤 인식 */
SCR['P-023']=function(P){
  var area=$$('[data-go="P-024"]',P.scr)[0];if(!area)return;
  var line=el('div','scan');area.appendChild(line);area.style.overflow='hidden';
  var h=px(area,'height');
  P.onShow=function(){
    if(P.sa)P.sa.cancel();
    P.sa=line.animate([{top:(h*.22)+'px',opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.85},{top:(h*.72)+'px',opacity:0}],{duration:1900,iterations:Infinity,easing:'ease-in-out'});
    later(P,function(){if(top()===P){buzz(30);toast('GS25 역삼점 QR을 인식했습니다.');later(P,function(){if(top()===P)go('P-024')},500)}},3200);
  };
  P.onHide=function(){if(P.sa){P.sa.cancel();P.sa=null}};
};
/* 출석체크 */
SCR['P-066']=function(P){
  P.calTap=function(d,y,m,c,isPast,stamp){toast(stamp?y+'년 '+m+'월 '+d+'일은 출석을 완료한 날입니다.':isPast?y+'년 '+m+'월 '+d+'일은 출석하지 않은 날입니다.':'출석은 당일에만 하실 수 있습니다.')};
  var btnP=findP(P.el,/오늘 출석하고/),btn=btnP?btnP.closest('div[style*="border-radius"]')||btnP.parentNode:null;
  if(!btn)return;
  while(btn.parentNode&&px(btn,'height')<44&&!btn.parentNode.classList.contains('ab')&&!btn.parentNode.classList.contains('scr'))btn=btn.parentNode;
  var today=null,stamp=null;
  $$('p',P.scr).forEach(function(p){if(txt(p)===''+(P.day0||21)&&px(p,'fontSize')===14&&px(p.parentNode,'width')===40)today=p.parentNode.parentNode});
  if(today)[].forEach.call(today.parentNode.parentNode.querySelectorAll('i'),function(e){if(!stamp&&/\.png/.test(bgUrl(e))&&px(e,'width')===48)stamp=e});
  /* 새 회원: 누적 출석 일수로 문구와 막대를 맞춤 */
  function nwPaint(done){
    var n=S.attN||0,big=P._big||(P._big=$$('p',P.scr).filter(function(p){return px(p,'fontSize')===36})[0]),g=function(k,re){return P[k]||(P[k]=findP(P.scr,re))},m=g('_m1',/^오늘 출석하면 10머니 적립$/),s=g('_m2',/^아직 출석 전$/),l=g('_m3',/^7일까지 \d일 남음$/),c=findP(P.scr,/^2026년 12월 누적$/),left=7-n%7;
    setText(big,''+n);if(done)m.textContent=left+'일 더 출석 시 1,000머니 적립';if(n)setText(s,'연속 '+n+'일째');setAt(l,'7일까지 '+left+'일 남음',true);if(c)setText(c.nextElementSibling,''+n*10);
    var tr=$$('div',P.scr).filter(function(d){return px(d,'width')===296&&px(d,'height')===6})[0];if(tr&&n){var f=tr.children[0]||tr.appendChild(mk('left:0;top:0;height:6px;width:0;background:#1c2340;border-radius:3px'));f.style.transition='width .6s '+EASE;f.style.width=(296*(n%7||7)/7)+'px'}
  }
  if(S.nw){nwPaint(S.att===dayKey());if(!stamp){stamp=mk('width:48px;height:40px;background:url(../i/f14jb6ir.png) center/40px 40px no-repeat;mix-blend-mode:multiply')}}
  function setDone(animate){
    setText(btnP,'오늘 출석을 완료했습니다');btn.style.background='#e8e8e8';btnP.style.color='#737373';btn.removeAttribute('data-act');btn._act=null;
    if(S.nw)nwPaint(1);else{var sw=function(re,fn,fs){$$('p',P.scr).forEach(function(p){var t=txt(p);if(re.test(t)&&(!fs||px(p,'fontSize')===fs))setText(p,fn(t))})};
    sw(/^3$/,function(){return '4'},36);sw(/^4일 더 출석 시/,function(t){return t.replace('4일','3일')});sw(/^연속 3일째$/,function(){return '연속 4일째'});sw(/^7일까지 4일 남음$/,function(){return '7일까지 3일 남음'});
    var acc=findP(P.scr,/^2026년 12월 누적$/);if(acc&&acc.nextElementSibling)setText(acc.nextElementSibling,'40');
    $$('div',P.scr).forEach(function(b){var par=b.parentNode,h=px(b,'height');if(h>=3&&h<=8&&!b.children.length&&par.children.length<=2&&px(par,'width')>=200&&px(b,'width')<px(par,'width')-10&&px(b,'left')===0&&/1c2340|rgb\(28, 35, 64\)/i.test(b.style.background)){b.style.transition='width .6s '+EASE;b.style.width=(px(par,'width')*4/7)+'px'}})}
    if(P.pulse){P.pulse.cancel();P.pulse=null}if(today){today.removeAttribute('data-act');today._act=null}
    if(today&&stamp&&!today._done){today._done=1;var s=stamp.cloneNode(true);s.style.left=px(today,'left')+'px';s.style.top=px(today,'top')+'px';today.style.visibility='hidden';today.parentNode.appendChild(s);
      if(animate)s.animate([{transform:'scale(2.2) rotate(-18deg)',opacity:0},{transform:'scale(.9) rotate(0)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],{duration:460,easing:'cubic-bezier(.3,1.3,.5,1)'})}
  }
  /* 머리 아이콘: 노란 바탕에 묻히지 않게 뒤에 흰 빛과 반짝임 */
  var hic=null;$$('i,div',P.scr).forEach(function(e){if(!hic&&bgUrl(e)&&px(e,'width')>=56&&px(e,'width')<=80&&absTop(e,P.scr)<220&&absLeft(e,P.scr)>220)hic=e});
  if(hic){var gl=el('div'),w=px(hic,'width');gl.style.cssText='left:'+(px(hic,'left')-w*.35)+'px;top:'+(px(hic,'top')-w*.35)+'px;width:'+(w*1.7)+'px;height:'+(w*1.7)+'px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.95) 0,rgba(255,255,255,.6) 38%,rgba(255,255,255,0) 70%);pointer-events:none';
    hic.parentNode.insertBefore(gl,hic);hic.style.mixBlendMode='normal';hic.style.boxShadow='none';hic.style.backgroundImage='url(../i/cal-cut.png)';hic.style.filter='drop-shadow(0 6px 10px rgba(160,100,0,.28))';
    if(!RM){hic.animate([{transform:'translateY(0) rotate(-3deg)'},{transform:'translateY(-5px) rotate(3deg)'},{transform:'translateY(0) rotate(-3deg)'}],{duration:3200,iterations:Infinity,easing:'ease-in-out'});gl.animate([{opacity:.75,transform:'scale(.94)'},{opacity:1,transform:'scale(1.06)'},{opacity:.75,transform:'scale(.94)'}],{duration:3200,iterations:Infinity,easing:'ease-in-out'})}}
  if(today&&S.att!==dayKey()){today.setAttribute('data-act','1');today._act=function(){if(btn._act)btn._act()};
    if(!RM){var ring=today.children[0];if(ring)P.pulse=ring.animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:1400,iterations:Infinity,easing:'ease-in-out'})}}
  if(S.att===dayKey()){later(P,function(){setDone(false)},0);return}
  btn.setAttribute('data-act','1');
  btn._act=function(){S.att=dayKey();if(S.nw)S.attN=(S.attN||0)+1;S.bal+=10;logTx('att',10,{to:'출석체크'});setDone(true);buzz([12,50,20]);later(P,function(){var st=today&&today.parentNode.lastElementChild;burst(P,st||btn,{n:16,y:.5,power:.75})},300);later(P,function(){toast('10머니가 적립되었습니다.')},380)};
};
/* 계좌 추가: 대표 은행 8곳 + '더보기'로 나머지 금융사를 같은 화면에 펼침 */
SCR['P-074']=function(P){
  var G=(P.opts||[])[0];if(!G||G.ks.length<8)return;
  /* 선택된 타일만 커져 줄이 어긋나던 것을 같은 크기로 맞춤 */
  G.ks.forEach(function(t,i){var r=t.parentNode;t.style.left=((i%4)*84)+'px';t.style.top='0px';t.style.width='76px';t.style.height='90px';r.style.height='90px';r.style.top=(Math.floor(i/4)*98)+'px';
    var ic=t.querySelector('i,div'),p=t.querySelector('p');if(ic){ic.style.left='18px';ic.style.top='14px'}if(p){p.style.top='62px';p.style.left=((76-mw(p))/2)+'px'}
    if(isSel(t))t.style.boxShadow='inset 0 0 0 1.5px #1c2340'});
  var last=G.ks[G.ks.length-1],rowEl=last.parentNode,grid=rowEl.parentNode,rh=px(rowEl,'height'),gap=px(rowEl,'top')-(px(grid.children[0],'top')+px(grid.children[0],'height'));
  /* 시안의 '금융사 더보기'를 그대로 쓰고, 없을 때만 새로 만듦 */
  var org=findP(P.scr,/^금융사 더보기$/),pill=org&&org.parentNode;while(pill&&px(pill,'height')<28)pill=pill.parentNode;
  var btn=pill||mk('left:'+((px(grid,'width')-132)/2)+'px;top:'+(px(grid,'height')+12)+'px;width:132px;height:36px;border-radius:18px;background:#ffffff;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9');
  if(!pill)btn.appendChild(mk('left:0;top:11px;width:100%;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.084px;color:#1f1f1f','금융사 더보기'));
  if(!pill){grid.appendChild(btn);grow(grid,48)}grid.style.overflow='visible';btn.setAttribute('data-act','1');
  btn._act=function(){
    btn._act=null;btn.removeAttribute('data-act');
    fetchScr('P-161').then(function(scr){
      var names=['새마을','우체국','수협','증권사'],src={};$$('p',scr).forEach(function(p){var t=txt(p);if(names.indexOf(t)>=0)src[t]=p.parentNode});
      var row=rowEl.cloneNode(true),ts=[].slice.call(row.children);row.style.top=(px(rowEl,'top')+rh+gap)+'px';
      ts.forEach(function(t,i){var nm=names[i],o=src[nm];if(!o){t.remove();return}
        var ic=t.querySelector('i,div'),oi=o.querySelector('i,div'),p=t.querySelector('p');if(ic&&oi){var ni=oi.cloneNode(true);ni.style.left='18px';ni.style.top='14px';t.replaceChild(ni,ic)}
        p=[].filter.call(t.children,function(x){return x.tagName==='P'}).pop();
        t.style.background=last.style.background;t.style.boxShadow=last.style.boxShadow;var lp=last.querySelector('p');p.style.color=lp.style.color;p.style.fontWeight=lp.style.fontWeight;
        var w0=mw(p);p.textContent=nm;});
      btn.style.display='none';if(pill)grow(pill.parentNode,-54);grid.appendChild(row);grow(grid,pill?rh+gap:rh+gap-48);
      ts.forEach(function(t){var p=[].filter.call(t.children,function(x){return x.tagName==='P'}).pop();if(!p)return;p.style.left=((px(t,'width')-mw(p))/2)+'px';t.setAttribute('data-act','1');t.style.setProperty('--ps',.985);t._act=function(){pick(G,t)};G.ks.push(t)});
      row.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:280,easing:EASE});
    });
  };
};
/* 날짜 칸·달력 아이콘을 누르면 달력 시트가 뜨고, 고른 날짜가 칸에 들어감 */
function openSheet(host,id,onOk,day0){
  if(busy)return;busy++;
  fetchScr(id).then(function(scr){var ov=splitOv(scr);if(!ov)return;S.pickDate=null;S.pickYM=null;idx++;var E=stack[idx]=openOv(host,ov,id);history.pushState(st(id),'',id+EXT);
    E.onOk=function(){var d=+S.pickDate||0;if(!d){$$('p',E.L).forEach(function(p){var c=p.parentNode;if(/^\d{1,2}$/.test(txt(p))&&/rgb\(28, 35, 64\)|#1c2340/i.test(c.style.background))d=+txt(p)})}onOk(d||21)};
    $$('[data-go]',E.L).forEach(function(e){if(e.getAttribute('data-go')!==host.id)e.removeAttribute('data-go')});
    if(id==='P-162'){var ds=$$('p',E.L).filter(function(p){return /^\d{1,2}$/.test(txt(p))&&px(p,'fontSize')<=16}),back=/^P-(052|069|070)$/.test(host.id),now=ymd(today0())<'2027'?Math.max(21,nowD().getDate()):31;
      /* 지난 거래를 찾는 화면에서는 지난 날짜를 진하게, 앞으로 올 날짜를 흐리게 */
      var paint=function(){if(back)ds.forEach(function(p){var c=p.parentNode;c._col=+txt(p)>now?'#70757b':'#1f1f1f';c._w=500;if(!/rgb\(28, 35, 64\)|#1c2340/i.test(c.style.background)){p.style.color=c._col;p.style.fontWeight=500}})};
      var d0=day0||(back?now:0),c0=d0&&ds.filter(function(p){return +txt(p)===d0})[0],b0=c0&&c0.closest('[data-act]');if(b0&&b0._act){b0._act();S.pickDate=d0}paint()}
  }).then(done,done);
}
function datePick(P){
  $$('div',P.scr).forEach(function(b){
    if(!/inset/.test(b.style.boxShadow)||b.hasAttribute('data-go')||b.closest('[data-go]')||px(b,'height')<40||px(b,'height')>56)return;
    var p=[].filter.call(b.children,function(c){return c.tagName==='P'})[0];if(!p||!/^\d{4}\.\d\d\.\d\d/.test(txt(p)))return;
    b.setAttribute('data-act','1');b.style.setProperty('--ps',.985);
    b._act=function(){var m0=/^2026\.12\.(\d\d)/.exec(txt(p));openSheet(P,'P-162',function(d){var t=txt(p),ym=calYM(),wk=['일','월','화','수','목','금','토'][new Date(ym[0],ym[1]-1,d).getDay()];setText(p,t.replace(/^\d{4}\.\d\d\.\d\d( \(.\))?/,function(m,w){return ym[0]+'.'+p2(ym[1])+'.'+p2(d)+(w?' ('+wk+')':'')}));if(/ ~ /.test(t)){toast('이어서 종료일을 선택해 주세요.');setTimeout(function(){openSheet(P,'P-162',function(d2){var y2=calYM();setText(p,txt(p).replace(/\d{4}\.\d\d\.\d\d$/,y2[0]+'.'+p2(y2[1])+'.'+p2(d2)))})},900)}b.animate([{boxShadow:'inset 0 0 0 1.5px #1c2340'},{boxShadow:b.style.boxShadow}],{duration:600})},m0?+m0[1]:0)};
  });
}
/* 날짜 선택 시트: 날짜를 누르면 선택 표시가 옮겨 감 */
SCR['P-162']=function(P){
  P.calTap=function(d,y,m,c){var q=c.querySelector('p'),b=q.parentNode;if(P._cs){P._cs[0].style.background=P._cs[1];P._cs[2].style.color=P._cs[3];P._cs[2].style.fontWeight=P._cs[4]}P._cs=[b,b.style.background,q,q.style.color,q.style.fontWeight];b.style.background='#1c2340';if(!px(b,'borderRadius'))b.style.borderRadius='50%';q.style.color='#ffffff';q.style.fontWeight=700;b.animate([{transform:'scale(.8)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'});buzz(6);S.pickDate=String(d)};
  var cells=[],on=null;
  $$('p',P.scr).forEach(function(p){var c=p.parentNode;if(/^\d{1,2}$/.test(txt(p))&&px(c,'width')===px(c,'height')&&px(c,'width')>=32&&px(c,'width')<=44){cells.push(c);if(/rgb\(28, 35, 64\)|#1c2340/i.test(c.style.background))on=c}});
  if(!on)return;var onBg=on.style.background,onCol=on.querySelector('p').style.color,onW=on.querySelector('p').style.fontWeight;
  cells.forEach(function(c){
    var p=c.querySelector('p');
    c._bg=c.style.background;c._col=p.style.color;c._w=p.style.fontWeight;c.setAttribute('data-act','1');
    c._act=function(){if(c===on)return;var op=on.querySelector('p');on.style.background=on===cells._first?'':on._bg||'';op.style.color=on._col||'#575a5c';op.style.fontWeight=on._w||op.style.fontWeight;
      c.style.background=onBg;p.style.color=onCol;p.style.fontWeight=onW;on=c;c.animate([{transform:'scale(.8)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'});buzz(6);S.pickDate=txt(p)};
  });
  on._bg='';on._col='#575a5c';
  $$('[data-go="P-163"]',P.scr).forEach(function(e){e.removeAttribute('data-go')});
  P.ov.onOk=function(){go('P-163');return false};
};
/* 시간 선택 시트: 확인하면 고른 날짜를 약속 만들기 화면에 반영 */
SCR['P-163']=function(P){
  $$('[data-go="P-038"]',P.scr).forEach(function(e){if(/rgb\(28, 35, 64\)|#1c2340/i.test(e.style.background)){e.removeAttribute('data-go');e.setAttribute('data-act','1');e._act=function(){
    var d=+S.pickDate||26,wk=['토','일','월','화','수','목','금'][((d-26)%7+7)%7];
    var pm=true;$$('p',P.scr).forEach(function(p){if(txt(p)==='오전'&&/255, 255, 255|#fff/i.test(p.style.color))pm=false});
    $$('p',P.host.scr).forEach(function(p){if(/^2026\.12\.\d\d \(.\) \d\d:\d\d$/.test(txt(p)))setText(p,'2026.12.'+p2(d)+' ('+wk+') '+(pm?'19':'07')+':00')});
    history.back();
  }}});
};
/* 결제: 쿠폰을 바꾸면 할인·최종 금액을 다시 계산 */
SCR['P-024']=function(P){S.disc=2000;S.tx={flow:'pay',amt:3600};save()};
SCR['P-165']=function(P){
  P.ov.onPick=function(label,now,old){
    var m=/([\d,]+)원 할인/.exec(label);S.disc=m?num(m[1]):0;save();
    if(m)applyPick(P.host,old,now);else{var a=old?firstText(old):'';$$('p',P.host.scr).forEach(function(p){if(a&&txt(p)===a)setText(p,'쿠폰을 사용하지 않습니다')})}
    hydrate(P.host);
  };
};
/* 통신사 선택 시트 */
SCR['P-160']=function(P){
  P.ov.onPick=function(label){
    var chips=$$('div',P.host.scr).filter(function(c){return c._sel}),hit=chips.filter(function(c){return txt(c)===label})[0]||chips.filter(function(c){return /알뜰폰/.test(label)&&txt(c)==='알뜰폰'})[0];
    if(hit)hit._sel();
  };
};
/* 화면에 없는 상세를 팝업으로 띄움 */
function popup(host,m,h,id){
  m.style.left='24px';m.style.top='0px';m.style.width='312px';m.style.height=h+'px';
  idx++;var E=stack[idx]=openOv(host,{H:h,mods:[m],made:1},id);history.pushState(st(id),'',id+EXT);return E;
}
function mk(css,text){var e=el(text!=null?'p':'div');e.style.cssText=css;if(text!=null)e.textContent=text;return e}
/* 선물함: 선물을 누르면 카드와 내용을 보여 줌 */
SCR['P-124']=function(P){
  var CARD={0:['../i/f19dlpdl.jpg','올 한 해\n감사했습니다'],1:['../i/flahfh3.jpg','생일을\n축하합니다'],2:['../i/f6cpb4d.jpg','항상\n응원합니다']};
  P.got=S.gift||{};
  P.onRow=function(row){
    var ps=$$('p',row),title=txt(ps[0]),sub=txt(ps[1]),state=txt(ps[2]),sent=/에게 보낸/.test(title),who=title.replace(/ 님.*$/,''),money=/머니 ([\d,]+)원/.exec(sub);
    var th=[].filter.call(row.querySelectorAll('div,i'),function(x){return bgUrl(x)&&px(x,'height')>=60})[0],u=th?bgUrl(th):'',k=/생일|스타벅스|카페/.test(sub+title)?1:0;
    var sg=sent&&(S.sent||[]).filter(function(g){return g.who===who&&sub===g.what+' · '+g.d})[0],c=CARD[sg?sg.card||0:/f1i6py6y/.test(u)?1:0],ms=sg&&sg.msg||c[1].replace(/\n/g,' ')+'.';
    var m=mk('background:#ffffff;border-radius:20px;overflow:hidden');
    var card=mk('left:36px;top:24px;width:240px;height:320px;border-radius:20px;background:url('+c[0]+') center/cover no-repeat');
    card.appendChild(mk('left:20px;top:36px;width:200px;text-align:center;white-space:pre-line;font-size:20px;font-weight:700;line-height:1.2;letter-spacing:-.4px;color:#1c2340',c[1]));
    m.appendChild(card);
    m.appendChild(mk('left:24px;top:364px;width:264px;text-align:center;font-size:18px;font-weight:700;line-height:1;letter-spacing:-.36px;color:#1f1f1f',sent?who+' 님에게 보낸 선물':who+' 님이 보낸 선물'));
    m.appendChild(mk('left:24px;top:390px;width:264px;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.28px;color:#696969',sub));
    var box=mk('left:24px;top:420px;width:264px;height:52px;background:#eef0f3;border-radius:12px');
    box.appendChild(mk('left:16px;top:19px;width:232px;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.28px;color:#3c3f44','“'+(ms.length>18?ms.slice(0,17)+'…':ms)+'”'));m.appendChild(box);
    var can=!sent&&state==='받기';
    var b1=mk('left:24px;top:492px;width:'+(can?100:264)+'px;height:48px;border-radius:4px;background:#ffffff;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9');
    b1.appendChild(mk('left:0;top:16px;width:100%;text-align:center;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.32px;color:#1f1f1f','닫기'));b1.setAttribute('data-back','1');m.appendChild(b1);
    if(can){
      var b2=mk('left:132px;top:492px;width:156px;height:48px;border-radius:4px;background:#1c2340');
      b2.appendChild(mk('left:0;top:16px;width:100%;text-align:center;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.32px;color:#ffffff','받기'));
      b2.setAttribute('data-act','1');b2._act=function(){
        var amt=money?num(money[1]):0;S.bal+=amt;S.gift=S.gift||{};S.gift[who]=1;logTx('giftin',amt,{to:who});P.rev=REV;
        var donor=$$('p',P.scr).filter(function(x){return txt(x)==='받음'})[0],btn=ps[2].closest('div[style*="border-radius"]');
        if(donor&&btn){var db=donor.closest('div[style*="border-radius"]');btn.style.background=db.style.background;btn.style.boxShadow=db.style.boxShadow;ps[2].style.color=donor.style.color;setText(ps[2],'받음')}
        burst(P,card,{n:26,y:.45});
        setTimeout(function(){history.back();setTimeout(function(){toast(fmt(amt)+'원을 받았습니다. 보유 머니 '+fmt(S.bal)+'원')},350)},650);
      };m.appendChild(b2);
    }
    popup(P,m,564,'P-124');
  };
  var g=P.el.querySelector('[data-tabs]'),F=g&&(g._f=mkFilter(P,g));
  if(F)F.rows.forEach(function(r){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);$$('[data-go]',r).forEach(function(x){x.removeAttribute('data-go')});r._act=function(){P.onRow(r)};
    if(S.gift&&S.gift[txt(r.querySelector('p')).replace(/ 님.*$/,'')]){var ps=$$('p',r),donor=$$('p',P.scr).filter(function(x){return txt(x)==='받음'})[0];if(donor&&txt(ps[2])==='받기'){later(P,function(){var btn=ps[2].closest('div[style*="border-radius"]'),db=donor.closest('div[style*="border-radius"]');btn.style.background=db.style.background;btn.style.boxShadow=db.style.boxShadow;ps[2].style.color=donor.style.color;setText(ps[2],'받음')},0)}}});
};
/* 선물·인사 카드 고르기 */
function cardPick(words){return function(P){
  var car=P.scr.querySelector('.car');if(!car||!car._cards)return;var cards=car._cards,p0=cards[0].querySelector('p'),ck0=cards[0].querySelector('i'),on=0;
  if(!p0||!ck0)return;
  var SH='inset 0 0 0 2px rgba(0,0,0,.5)',cks=[];
  cards.forEach(function(c,i){
    var p=c.querySelector('p');if(!p){p=p0.cloneNode(true);c.appendChild(p)}
    p.style.left='20px';p.style.width='200px';p.style.textAlign='center';p.style.whiteSpace='pre-line';p.textContent=words[i%words.length];
    var old=c.querySelector('i');if(old)old.remove();
    var k=el('b','ck');k.style.left=ck0.style.left;k.style.top=ck0.style.top;c.appendChild(k);cks.push(k);
    c.setAttribute('data-act','1');c.style.setProperty('--ps',.985);
    c._act=function(){sel(i,true)};
  });
  var chips=$$('div',P.scr).filter(function(x){return x._sel&&px(x,'height')===36});
  var msg=null;$$('.fld',P.scr).forEach(function(f){if(f.tagName==='TEXTAREA'||px(f.parentNode,'height')>=70)msg=f});
  function sel(i,fromCard){
    on=i;cards.forEach(function(c,j){c.style.boxShadow=j===i?SH:'none';cks[j].style.transform=j===i?'scale(1)':'scale(0)';cks[j].style.opacity=j===i?1:0});
    car._go(i);buzz(6);
    if(chips[i]&&fromCard){var keep=P.onSeg;P.onSeg=function(){};chips[i]._sel();P.onSeg=keep}
    if(msg){msg.value=words[i%words.length].replace(/\n/g,' ')+'.';msg.dispatchEvent(new Event('input'))}
  }
  P.onSeg=function(label,i,g){if(chips.indexOf(g.children[i])>=0&&cards[i])sel(i,false);else chipDefault(P,label,g)};
  cards.forEach(function(c,j){c.style.boxShadow=j===0?SH:'none';cks[j].style.transform=j===0?'scale(1)':'scale(0)';cks[j].style.opacity=j===0?1:0});
}}
SCR['P-062']=cardPick(['올 한 해\n감사했습니다','생일을\n축하합니다','항상\n응원합니다']);
SCR['P-118']=cardPick(['축하해 주셔서\n감사합니다','함께해 주셔서\n고맙습니다','보내 주신 마음\n잊지 않겠습니다']);
/* 확인 팝업: 로그아웃 */
SCR['P-168']=function(P){
  $$('div',P.scr).forEach(function(b){if(px(b,'height')===48&&/^#1c2340|rgb\(28, 35, 64\)/i.test(b.style.background)&&!b.hasAttribute('data-go'))b.setAttribute('data-go','P-006')});
};
/* 안내 메시지(토스트) 화면 */
SCR['P-169']=function(P){
  var t=null;[].forEach.call(P.scr.children,function(c){if(/rgba\(28,\s*35,\s*64/.test(c.style.background)&&px(c,'height')<=56)t=c});
  if(!t)return;var msg=txt(t);t.remove();
  $$('div',P.el).forEach(function(b){if(px(b,'height')===48&&px(b,'width')>=100&&!b.hasAttribute('data-go')&&b.querySelector('p')){b.setAttribute('data-act','1');b._act=function(){toast(/복사/.test(txt(b))?msg:txt(b)+' 처리했습니다.')}}});
  P.onShow=function(){later(P,function(){toast(msg)},350)};
};


/* ───── 입력칸: 실제로 글자를 입력 ───── */
/* 인증번호 칸: 처음부터 실제 입력칸으로 두어 누르면 바로 숫자 키보드가 뜨고, 문자로 온 번호가 자동 제안됨 */
function otp(b,p){
  var i=el('input'),t=txt(p),sh=b.style.boxShadow;i.className='fld otp';i.type='text';i.inputMode='numeric';i.pattern='[0-9]*';i.maxLength=6;i.autocomplete='one-time-code';
  i.setAttribute('aria-label','인증번호 6자리');i.placeholder='6자리 입력';if(/^\d+$/.test(t))i.value=t;
  i.style.cssText='position:absolute;left:0;top:0;width:'+(px(b,'width')-62)+'px;height:'+px(b,'height')+'px;padding-left:'+px(p,'left')+'px;font-size:'+p.style.fontSize+';font-weight:'+p.style.fontWeight+';color:#1f1f1f';
  i.addEventListener('focus',function(){b.style.boxShadow='inset 0 0 0 1.5px #1c2340'});
  i.addEventListener('blur',function(){b.style.boxShadow=sh});
  i.addEventListener('input',function(){var v=i.value.replace(/\D/g,'');if(v!==i.value)i.value=v;var er=b.nextElementSibling;if(er&&/일치하지 않습니다/.test(txt(er))){er.style.visibility='hidden';sh='inset 0 0 0 var(--ln,1px) #d9d9d9'}if(v.length===6){i.blur();if(v!==BADC)toast('인증번호를 확인했습니다.')}});
  b.addEventListener('click',function(e){if(e.target!==i)i.focus()});
  b.replaceChild(i,p);b._inp=i;
}
function inputs(P){
  $$('div',P.el).forEach(function(b){
    var h=px(b,'height'),w=px(b,'width');
    if(w<120||h<40||!/inset/.test(b.style.boxShadow)||b.hasAttribute('data-go')||b.closest('[data-go]')||b.querySelector('[data-go],div'))return;
    var ps=[].filter.call(b.children,function(c){return c.tagName==='P'});if(!ps.length||ps.length>2)return;
    var p=ps[0],t=txt(p),cnt=ps[1]&&/^\d+ \/ [\d,]+$/.test(txt(ps[1]))?ps[1]:null;
    if(ps.length===2&&/^(6자리 입력|\d{6})$/.test(t)&&/^\d\d:\d\d$/.test(txt(ps[1]))){otp(b,p);return}
    if(ps.length===2&&!cnt)return;
    if(!/px$/.test(p.style.width)||/선택$|^\d{4}\.\d\d\.\d\d|^\d{4}년/.test(t))return;
    var fs=px(p,'fontSize');if(bgUrl(b)||fs<14||fs>16||px(p,'left')>22||(h>60&&h<=72))return;
    var multi=h>72,ph=!/^(#1f1f1f|#000000|#1c2340|rgb\((31, 31, 31|0, 0, 0|28, 35, 64)\))$/i.test(p.style.color);
    if(multi&&!cnt&&!ph)return;
    var inp=el(multi?'textarea':'input');inp.className='fld';
    inp.style.cssText='position:absolute;left:'+px(p,'left')+'px;top:'+(multi?px(p,'top')-3:0)+'px;width:'+(multi?px(p,'width'):Math.min(px(p,'width'),w-px(p,'left')-(b.querySelector('i')?44:12)))+'px;height:'+(multi?h-px(p,'top')-26:h)+'px;font-size:'+p.style.fontSize+';font-weight:'+p.style.fontWeight+';letter-spacing:'+p.style.letterSpacing+';color:#1f1f1f';
    if(ph)inp.placeholder=t;else inp.value=t;
    if(!multi){inp.type='text';if(/번호|숫자|자리|금액|\d{3}/.test(t+(b.previousElementSibling?txt(b.previousElementSibling):'')))inp.inputMode='numeric'}
    inp.autocomplete='off';inp.spellcheck=false;
    var sh=b.style.boxShadow;
    inp.addEventListener('focus',function(){b.style.boxShadow='inset 0 0 0 1.5px #1c2340'});
    inp.addEventListener('blur',function(){b.style.boxShadow=sh});
    if(cnt){var mx=num(txt(cnt).split('/')[1]);inp.maxLength=mx;var up=function(){setText(cnt,inp.value.length+' / '+fmt(mx))};inp.addEventListener('input',up);up()}
    b.replaceChild(inp,p);b._inp=inp;
    if(/^\d\d:\d\d$/.test(txt(b.lastElementChild||b))){}
  });
}
/* 남은 시간: 1초마다 줄어듦 */
function timers(P){
  var list=[];$$('p',P.el).forEach(function(p){var t=txt(p),m=/(\d\d):(\d\d)$/.exec(t);if(m&&/^(남은 시간 )?\d\d:\d\d$/.test(t)&&+m[1]<10&&(+m[1]||+m[2]))list.push({p:p,pre:t.replace(/\d\d:\d\d$/,''),s0:+m[1]*60+ +m[2]})});
  if(!list.length)return;
  var bars=[];$$('div',P.scr).forEach(function(b){var par=b.parentNode,h=px(b,'height');if(h>=3&&h<=6&&px(par,'height')===h&&px(b,'width')<=px(par,'width')&&px(par,'width')>=150&&/1c2340|rgb\(28, 35, 64\)/i.test(b.style.background)&&list.some(function(o){return Math.abs(absTop(o.p,P.scr)-absTop(b,P.scr))<40}))bars.push({b:b,w:px(par,'width')})});
  var prev=P.onShow,prevH=P.onHide,iv=null;
  P.onShow=function(){
    prev&&prev();clearInterval(iv);var t0=Date.now();
    var tick=function(){var e=Math.floor((Date.now()-t0)/1000);list.forEach(function(o){var s=o.s0-e;if(s<0){s=180-((-s)%180)}var str=o.pre+p2(Math.floor(s/60))+':'+p2(s%60);if(txt(o.p)!==str)setText(o.p,str);bars.forEach(function(x){x.b.style.transition='width 1s linear';x.b.style.width=(x.w*Math.min(1,s/180))+'px'})})};
    iv=setInterval(tick,1000);
  };
  P.onHide=function(){prevH&&prevH();clearInterval(iv)};
}
function absTop(e,stop){var y=0;while(e&&e!==stop&&e.style){y+=px(e,'top');e=e.parentNode}return y}

/* ───── 밑줄 탭 ───── */
var TABFILTER={'P-046':1,'P-114':1,'P-154':1,'P-017':1};
/* 시안에 목록이 없는 탭의 내용(가상 데이터). from: 본뜰 줄 번호, t: 줄 안 글자 순서대로 */
function cpn(c,a,n,d,st){return {from:0,dim:1,t:[c,st,a,'원 할인',n,d,st==='기간 만료'?'만료':'완료']}}
var TABDATA={
 'P-124':{1:[{from:1,t:['김민지 님에게 보낸 선물','머니 20,000원 · 12.18','전달 완료']},{from:1,t:['최도윤 님에게 보낸 선물','스타벅스 쿠폰 · 12.05','전달 완료']},{from:1,t:['이서연 님에게 보낸 선물','머니 10,000원 · 11.27','전달 완료']}]},
 'P-067':{1:[cpn('결제','1,000','QR 결제 할인 쿠폰','12.19 GS25 역삼점 사용','사용 완료'),cpn('제휴','2,000','GS25 할인 쿠폰','12.14 GS25 강남점 사용','사용 완료'),cpn('환전','3,000','환전 수수료 할인 쿠폰','12.11 미국 달러 환전 사용','사용 완료'),cpn('제휴','500','스타벅스 아메리카노 할인 쿠폰','12.08 스타벅스 역삼점 사용','사용 완료'),cpn('결제','1,000','출석 7일 보상 쿠폰','12.02 QR 결제 사용','사용 완료'),cpn('제휴','1,500','CGV 영화 할인 쿠폰','11.29 CGV 강남 사용','사용 완료'),cpn('결제','2,000','첫 충전 감사 쿠폰','11.24 QR 결제 사용','사용 완료'),cpn('제휴','1,000','배달의민족 할인 쿠폰','11.20 배달의민족 사용','사용 완료'),cpn('환전','2,000','일본 엔 환전 우대 쿠폰','11.15 일본 엔 환전 사용','사용 완료'),cpn('결제','500','약속 머니 달성 쿠폰','11.09 QR 결제 사용','사용 완료'),cpn('제휴','1,000','올리브영 할인 쿠폰','11.03 올리브영 사용','사용 완료'),cpn('결제','1,000','친구 초대 감사 쿠폰','10.28 QR 결제 사용','사용 완료')],
          2:[cpn('제휴','1,000','GS25 할인 쿠폰','2026.11.30 만료','기간 만료'),cpn('결제','2,000','가을 맞이 결제 쿠폰','2026.11.15 만료','기간 만료'),cpn('환전','3,000','환전 수수료 할인 쿠폰','2026.10.31 만료','기간 만료')]},
 'P-079':{1:[{from:2,t:['약관','서비스 이용약관','시행일 2026.11.01']},{from:2,t:['약관','전자금융거래 약관','시행일 2026.11.01']},{from:2,t:['정책','개인정보 처리방침','시행일 2026.12.15']},{from:2,t:['약관','위치기반 서비스 이용약관','시행일 2026.09.01']},{from:2,t:['약관','약속 머니 서비스 이용약관','시행일 2026.12.01']},{from:2,t:['정책','마케팅 정보 수신 동의','시행일 2026.06.01']}]}
};
function tabData(P,g,i){
  var F=g._f||(g._f=mkFilter(P,g));if(!F)return;
  F.snap.forEach(function(o){o[0].style.top=o[1];o[0].style.height=o[2];o[0].style.display=o[3]});
  (g._var||[]).forEach(function(c){c.remove()});g._var=[];if(F.empty)F.empty.style.display='none';
  $$('div',P.scr).forEach(function(c){if(c._seg&&c.children[0]&&c.children[0]._sel){var k=P.onSeg;P.onSeg=function(){};c.children[0]._sel();P.onSeg=k;if(c._f){c._f=null}}});
  P._var=null;
  var rows=F.rows,par=F.lca,D=(TABDATA[P.id]||{})[i];
  if(i===0||!D){rows.forEach(function(r){r.animate([{opacity:.2},{opacity:1}],{duration:RM?1:220})});P.sc.scrollTop=0;return}
  var t0=absTop(rows[0],par),l0=absLeft(rows[0],par),pitch=rows.length>1?absTop(rows[1],par)-t0:px(rows[0],'height')+12;
  [].forEach.call(par.children,function(c){if(c.style&&px(c,'top')>=t0-1&&px(c,'top')<t0+pitch*rows.length)c.style.display='none'});
  D.forEach(function(d,k){
    var c=rows[d.from%rows.length].cloneNode(true);c.style.display='';c.style.left=l0+'px';c.style.top=(t0+k*pitch)+'px';par.appendChild(c);g._var.push(c);
    var ps=$$('p',c);d.t.forEach(function(v,j){if(v!=null&&ps[j]){if(/px$/.test(ps[j].style.width)&&v.indexOf('\n')<0&&txt(ps[j])!==v){ps[j].style.whiteSpace='nowrap';fitText(ps[j],v,c)}else setText(ps[j],v)}});
    ps.forEach(function(q){if(/^(사용 완료|기간 만료)$/.test(txt(q))&&px(q,'fontSize')<=13){q.style.color='#696969';var bd=q.parentNode;if(bd!==c&&px(bd,'height')<=26)bd.style.background='#eef0f3'}});
    if(d.dim){[].forEach.call(c.children,function(x){x.style.opacity=.5})}
    c._t=d.t.join(' ');if(P.onRow){c.setAttribute('data-act','1');c.style.setProperty('--ps',.985);(function(c){c._act=function(){P.onRow(c)}})(c)}
    c.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:260,delay:RM?0:Math.min(k,6)*35,easing:EASE,fill:'backwards'});
  });
  grow(par,(D.length-rows.length)*pitch);P._var={g:g,t0:t0,pitch:pitch,par:par,n:D.length};P.sc.scrollTop=0;
}
/* 폭이 고정된 글자(뱃지 등)에 더 긴 글자를 넣을 때: 상자를 함께 넓히고, 오른쪽에 붙은 상자는 왼쪽으로 늘림 */
function fitText(p,v,row){
  var w0=px(p,'width');p.style.width='max-content';p.textContent=v;var w1=mw(p),d=w1-w0;
  if(d<=.5){p.style.width=w0+'px';return}
  var right=absLeft(p,row)+w0>px(row,'width')*.72;p.style.textAlign='left';
  for(var n=p.parentNode;n&&n!==row;n=n.parentNode){n.style.width=(px(n,'width')+d)+'px';if(n.parentNode===row&&right)n.style.left=(px(n,'left')-d)+'px'}
}
function varFilter(P,label){
  var V=P._var,key=label.replace(/\s*\d+$/,''),keys=FKEY[key]||[key],all=/^전체/.test(key),k=0;
  V.g._var.forEach(function(c){var on=all||keys.some(function(x){return c._t.indexOf(x)>=0});c.style.display=on?'':'none';if(on){c.style.top=(V.t0+k*V.pitch)+'px';k++}});
  grow(V.par,(k-V.n)*V.pitch);V.n=k;
}
function tabs(P){
  $$('div',P.el).forEach(function(g){
    var ks=[].slice.call(g.children);if(ks.length<2||ks.length>5||g._tab)return;
    var on=null,ok=ks.every(function(k){
      var c=k.children;if(k.tagName!=='DIV'||c.length!==2||!c[0].querySelector('p'))return false;
      var u=c[1],uh=px(u,'height');if(uh>3||uh<1||!u.style.background||u.children.length)return false;
      if(uh>=2){if(on)return false;on=k}return true;
    });
    if(!ok||!on)return;
    g._tab=1;g.setAttribute('data-tabs','1');
    if(P.id==='P-079')ks.forEach(function(k){$$('[data-go]',k).concat(k).forEach(function(x){x.removeAttribute('data-go')})});/* 약관 목록을 같은 화면에서 보여 줌 */
    var live=(TABFILTER[P.id]||TABDATA[P.id]||ALT[P.id])&&!ks.some(function(k){return k.hasAttribute('data-go')||k.querySelector('[data-go]')});
    if(!live)return;
    var off=ks.filter(function(k){return k!==on})[0],uOn=on.children[1],uOff=off.children[1],pOn=on.querySelector('p'),pOff=off.querySelector('p');
    var cOn=pOn.style.color,wOn=pOn.style.fontWeight,cOff=pOff.style.color,wOff=pOff.style.fontWeight;
    var bar=el('div');bar.style.cssText='left:'+px(on,'left')+'px;top:'+(px(on,'top')+px(uOn,'top'))+'px;width:'+px(on,'width')+'px;height:'+px(uOn,'height')+'px;background:'+uOn.style.background+';transition:left .28s '+EASE+',width .28s '+EASE+';pointer-events:none';
    uOn.style.height=uOff.style.height;uOn.style.top=uOff.style.top;uOn.style.background=uOff.style.background;g.appendChild(bar);
    ks.forEach(function(k,i){
      k.setAttribute('data-act','1');k.style.setProperty('--ps',1);
      k._act=function(){
        if(k===on)return;var a=on.querySelector('p'),b=k.querySelector('p');
        a.style.color=cOff;a.style.fontWeight=wOff;b.style.color=cOn;b.style.fontWeight=wOn;on=k;
        bar.style.left=px(k,'left')+'px';bar.style.width=px(k,'width')+'px';buzz(6);
        if(P.onTab)P.onTab(txt(k),i,g);else if(ALT[P.id])altTab(P,g,i);else if(TABDATA[P.id])tabData(P,g,i);else autoFilter(P,g,txt(k));
      };
    });
  });
}

/* ───── 목록 걸러 보기 ───── */
var CHIPFILTER={'P-008':1,'P-050':1,'P-057':1,'P-064':1,'P-067':1,'P-069':1,'P-106':1};
SCR['P-057']=function(P){P.onFilter=function(n){var l=findP(P.scr,/^전체 상품$/);if(l&&l.nextElementSibling)setText(l.nextElementSibling,String(n))}};
var FKEY={'입금':['+'],'지출':['-'],'출금':['-'],'참여자':['+'],'적금·예금':['적금','예금'],'외화':['외화','환전'],'거래':['송금','결제','충전','출금'],'혜택':['혜택','쿠폰','출석','이벤트','적립'],'보낸 기록':['보냄'],'받은 기록':['받음'],'연락처':['010-'],'계좌번호':['은행','뱅크','증권']};
function mkFilter(P,g){
  var cand=$$('div',P.scr).filter(function(e){
    if(!(g.compareDocumentPosition(e)&4)||e.contains(g)||e.closest('[data-tabs]')||e._seg)return false;
    var w=px(e,'width'),h=px(e,'height');return w>=280&&h>=44&&h<=190&&e.querySelectorAll('p').length>=2;
  });
  var leafs=cand.filter(function(e){return !cand.some(function(o){return o!==e&&e.contains(o)})});
  var lc=function(e){var n=0;leafs.forEach(function(l){if(e===l||e.contains(l))n++});return n};
  var rows=cand.filter(function(e){if(lc(e)>1)return false;for(var a=e.parentNode;a&&a!==P.scr;a=a.parentNode){if(cand.indexOf(a)>=0&&lc(a)<=1)return false}return true});
  /* 가장 많은 모양(폭·깊이)의 줄만 목록으로 봄 */
  var depth=function(e){var d=0;while(e&&e!==P.scr){d++;e=e.parentNode}return d},cnt={},best=null;
  rows.forEach(function(r){var k=Math.round(px(r,'width')/6);cnt[k]=(cnt[k]||0)+1});
  Object.keys(cnt).forEach(function(k){if(!best||cnt[k]>cnt[best])best=k});
  rows=rows.filter(function(r){return Math.round(px(r,'width')/6)==best});
  var pars=[],pc=[];rows.forEach(function(r){var i=pars.indexOf(r.parentNode);if(i<0){pars.push(r.parentNode);pc.push(1)}else pc[i]++});
  var M=null,mc=0;pars.forEach(function(q,i){if(pc[i]>mc||(pc[i]===mc&&M&&q.contains(M))){M=q;mc=pc[i]}});
  if(!(M&&mc>=3)&&rows.length){M=rows[0].parentNode;while(M&&M!==P.scr&&rows.filter(function(r){return M.contains(r)}).length<2)M=M.parentNode;if(M===P.scr)M=null}
  if(M)rows=rows.filter(function(r){return M.contains(r)});
  if(rows.length<2)return null;
  var lca=rows[0].parentNode;while(lca&&!rows.every(function(r){return lca.contains(r)}))lca=lca.parentNode;
  var snap=[],seen=[];
  rows.forEach(function(r){for(var n=r;n&&n!==P.scr&&n.parentNode;n=n.parentNode){[].forEach.call(n.parentNode.children,function(c){if(c.style&&seen.indexOf(c)<0){seen.push(c);snap.push([c,c.style.top,c.style.height,c.style.display])}})}});
  snap.push([P.scr,P.scr.style.top,P.scr.style.height,P.scr.style.display]);
  return {rows:rows,lca:lca,snap:snap};
}
function collapse(e){
  var par=e.parentNode,t=px(e,'top'),sib=[].slice.call(par.children).filter(function(c){return c!==e&&c.style&&c.style.display!=='none'&&c.tagName!=='P'||c.tagName==='P'&&c!==e&&c.style.display!=='none'});
  var next=sib.filter(function(c){return px(c,'top')>t+1}).sort(function(a,b){return px(a,'top')-px(b,'top')})[0];
  var prev=sib.filter(function(c){return px(c,'top')<t-1}).sort(function(a,b){return px(b,'top')-px(a,'top')})[0];
  e.style.display='none';
  /* 줄 사이 구분선도 함께 */
  if(next&&px(next,'height')<=2){next.style.display='none';var n2=sib.filter(function(c){return c!==next&&px(c,'top')>=px(next,'top')+px(next,'height')-.5}).sort(function(a,b){return px(a,'top')-px(b,'top')})[0];next=n2||null}
  else if(!next&&prev&&px(prev,'height')<=2){prev.style.display='none';t=px(prev,'top')}
  var slot=next?px(next,'top')-t:px(par,'height')-t;
  [].forEach.call(par.children,function(c){if(c.style&&c.style.display!=='none'&&px(c,'top')>t+1)c.style.top=(px(c,'top')-slot)+'px'});
  grow(par,-slot);
}
function autoFilter(P,g,label,pred){
  var F=g._f||(g._f=mkFilter(P,g));if(!F)return;
  F.snap.forEach(function(o){o[0].style.top=o[1];o[0].style.height=o[2];o[0].style.display=o[3]});
  var key=label.replace(/\s*\d+$/,''),keys=FKEY[key]||[key],all=/^전체/.test(key),n=0;
  var vis=F.rows.map(function(r){
    if(pred)return pred(r);if(all)return true;var t=txt(r);
    return keys.some(function(k){if(k==='+'||k==='-')return $$('p',r).some(function(p){return txt(p).charAt(0)===k});return t.indexOf(k)>=0});
  });
  F.rows.forEach(function(r,i){if(!vis[i])collapse(r);else n++});
  /* 줄이 모두 숨은 묶음(날짜 제목 등)도 접음 */
  var groups=[];F.rows.forEach(function(r){for(var a=r.parentNode;a&&a!==F.lca;a=a.parentNode)if(groups.indexOf(a)<0)groups.push(a)});
  groups.sort(function(a,b){return b.contains(a)?-1:a.contains(b)?1:0}).forEach(function(G){
    if(G.style.display==='none')return;var any=F.rows.some(function(r,i){return vis[i]&&G.contains(r)});
    if(!any)collapse(G);
  });
  if(!F.empty){F.empty=el('p');F.empty.style.cssText='left:0;width:100%;top:48px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1';F.empty.textContent='해당하는 내역이 없습니다.';F.lca.appendChild(F.empty)}
  F.empty.style.display=n?'none':'';
  if(!n&&px(F.lca,'height')<120)grow(F.lca,120-px(F.lca,'height'));
  F.rows.forEach(function(r,i){if(vis[i])r.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:260,easing:EASE})});
  P.sc.scrollTop=Math.min(P.sc.scrollTop,Math.max(0,P.sc.scrollHeight-P.sc.clientHeight));
  P.onFilter&&P.onFilter(n,label);
}
function chipDefault(P,label,g){
  if(/^[\d,]+원$/.test(label)){
    var big=null;$$('p',P.scr).forEach(function(p){if(!big&&px(p,'fontSize')>=28&&/^[\d,]+$/.test(txt(p)))big=p});
    if(big){var v=num(label);setText(big,fmt(v));big.animate([{transform:'scale(.92)',opacity:.5},{transform:'scale(1)',opacity:1}],{duration:220,easing:'ease-out'});
      $$('p',P.scr).forEach(function(p){var t=txt(p);if(/후 보유 머니$/.test(t)){var val=p.parentNode.querySelectorAll('p');}});
      var lab=findP(P.scr,/후 보유 머니$/);if(lab){var row=lab.parentNode,vp=$$('p',row).filter(function(x){return /^[\d,]+원$/.test(txt(x))})[0];if(vp)setText(vp,fmt(Math.max(0,S.bal-v))+'원')}}
    return;
  }
  if(P._var){varFilter(P,label);return}
  if(CHIPFILTER[P.id])autoFilter(P,g,label);
}

/* 1원 인증 — 숫자 4자리 */
SCR['P-083']=SCR['P-134']=function(P){
  var boxes=[];$$('div',P.scr).forEach(function(b){if(px(b,'width')===52&&px(b,'height')===60)boxes.push(b)});
  if(boxes.length<4||!P.padGo&&!$$('[data-key]',P.el).length)return;
  var tp=boxes[0].querySelector('p'),sh=boxes.map(function(b){return b.style.boxShadow}),act=sh.filter(function(x){return /1\.5px|2px/.test(x)})[0]||'inset 0 0 0 1.5px #1c2340',idle=sh.filter(function(x){return x!==act})[0]||sh[0],v='',lock=0;
  boxes.forEach(function(b){var p=b.querySelector('p');if(!p){p=tp.cloneNode(true);b.appendChild(p)}p.style.left='0';p.style.width='52px';p.style.textAlign='center';b._p=p});
  function paint(){boxes.forEach(function(b,i){b._p.textContent=v.charAt(i)||'';b.style.boxShadow=i===v.length?act:idle})}
  P.onKey=function(k){
    if(lock)return;if(k==='del'){v=v.slice(0,-1);paint();return}if(k==='00'||v.length>=boxes.length)return;
    v+=k;paint();boxes[v.length-1].animate([{transform:'scale(.92)'},{transform:'scale(1)'}],{duration:160});
    if(v.length===boxes.length&&v==='0000'){lock=1;later(P,function(){if(P.id!=='P-134'){go('P-134',{replace:true});return}P.miss=(P.miss||2)-1;boxes.forEach(shake);if(P.miss<1){P.miss=2;toast('1원을 다시 보냈습니다. 새 입금자명을 확인해 주세요.')}say(P,/남은 횟수 \d회/,'입력하신 숫자가 일치하지 않습니다. 입금자명을 다시 확인해 주세요. (남은 횟수 '+P.miss+'회)');v='';paint();lock=0},420);return}
    if(v.length===boxes.length){lock=1;later(P,function(){lock=0;if(P.padGo)go(P.padGo);else{var c=$$('[data-go]',P.el).pop();if(c)go(c.getAttribute('data-go'))}},420)}
  };
  P.onShow=function(){v='';lock=0;paint()};paint();
};
/* 잔액 부족 안내 시트: 부족한 금액 반영 */
SCR['P-090']=function(P){
  if(!P.ov)return;var t=S.tx,need=t&&t.amt>S.bal?t.amt-S.bal:71500;
  $$('p',P.scr).forEach(function(p){var s=txt(p);if(s.indexOf('71,500')>=0)setText(p,s.replace('71,500',fmt(need)))});
};
/* 불러오는 중: 자리 표시가 깜빡이다가 목록으로 */
SCR['P-095']=function(P){
  $$('div',P.scr).forEach(function(d,i){if(!d.children.length&&/^#f|^#e|rgb\(2[2-4]\d/.test(d.style.background)&&px(d,'height')>=8)d.style.animation='shim 1.2s ease-in-out '+(i%5)*80+'ms infinite'});
  P.onShow=function(){later(P,function(){if(top()===P)go('P-069')},1600)};
};
/* 신분증 촬영: 셔터 */
SCR['P-081']=function(P){
  P.before=function(id,e){
    if(P.shot)return;P.shot=1;var f=el('div');f.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;background:#fff;z-index:40;pointer-events:none';P.el.appendChild(f);buzz(20);
    f.animate([{opacity:.9},{opacity:0}],{duration:420,easing:'ease-out'}).onfinish=function(){f.remove();go(P.fl?'P-132':id);P.shot=0};return false;
  };
};

/* ───── 시작 ───── */
/* 1px 구분선: 화면을 키우면 1.5px처럼 되어 위치에 따라 1칸·2칸으로 달라 보이므로, 늘 같은 칸 수가 되는 값(--ln)을 씀 */
function fit(){var z=stage.clientWidth/W,dz=z*(window.devicePixelRatio||1);stage.style.setProperty('--z',z);if(dz>0)stage.style.setProperty('--ln',((Math.max(1,Math.floor(dz+.02))+.01)/dz).toFixed(5)+'px');for(var i in stack)if(stack[i]&&stack[i].kp)fitPad(stack[i])}
function boot(){
  var scr=D.querySelector('body>.scr'),id=D.body.getAttribute('data-screen');if(!scr)return;
  if(S.nw&&NWV[id]&&!boot.n){boot.n=1;scr.style.visibility='hidden';fetchScr(id).then(function(n){scr.parentNode.replaceChild(n,scr);boot()}).catch(function(e){console.error(e);scr.style.visibility='';boot()});return}
  var vp=D.querySelector('meta[name=viewport]');/* 아이폰은 이 값이 있어도 손가락 확대가 됨(입력칸 자동 확대만 막음). 안드로이드는 확대가 막히므로 넣지 않음 */
  if(vp)vp.setAttribute('content','width=device-width, initial-scale=1, '+(/iP(hone|ad|od)/.test(navigator.userAgent)?'maximum-scale=1, ':'')+'viewport-fit=cover');
  stage=el('div');stage.id='stage';D.body.appendChild(stage);fit();window.addEventListener('resize',fit);window.addEventListener('orientationchange',function(){setTimeout(fit,60)});window.addEventListener('load',fit);window.addEventListener('pageshow',fit);if(window.visualViewport)window.visualViewport.addEventListener('resize',fit);if(window.ResizeObserver)new ResizeObserver(fit).observe(stage);[50,250,800].forEach(function(t){setTimeout(fit,t)});
  var hs=history.state;
  if(id==='P-001'&&!(hs&&hs.i)){S=fresh();save()}
  scr.setAttribute('data-title',D.title);cache[boot.n?fileOf(id):id]=scr.cloneNode(true);
  acctRows(id,scr);var ov=splitOv(scr),P=build(id,scr);if(ROOT[id])roots[id]=P;P.ovBase=!!ov;
  idx=(hs&&hs.i)||0;stack[idx]=P;history.replaceState(st(id),'');
  stage.appendChild(P.el);bindInput();
  var start=function(){if(P.m)return;mount(P);shown(P);if(ov)openOv(P,ov,id)};
  var fr=D.fonts&&D.fonts.load?Promise.all([D.fonts.load('700 36px "Pretendard Variable"','0'),D.fonts.load('500 14px "Pretendard Variable"','가')]):Promise.resolve();
  Promise.race([fr,new Promise(function(r){setTimeout(r,1800)})]).then(start,start);
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
/* 한 문단 안에서 줄이 바뀌는 글자의 줄 간격 */
function leading(P){
  $$('p',P.ov?P.scr:P.el).forEach(function(p){
    if(p._ld||p.closest('.fl'))return;var fs=px(p,'fontSize'),lh=parseFloat(p.style.lineHeight);if(fs<13||!(lh<=1.2)||/px$/.test(p.style.lineHeight))return;
    var h0=mh(p);if(h0<fs*1.7)return;p._ld=1;p.style.lineHeight=fs>=24?1.25:1.35;var dh=mh(p)-h0;if(dh<1)return;
    var c=p.parentNode,pt=px(p,'top');[].forEach.call(c.children,function(s){if(s!==p&&s.style&&px(s,'top')>=pt+h0-1)s.style.top=(px(s,'top')+dh)+'px'});
    if(c.classList.contains('scr')||c.classList.contains('ab'))return;
    var H=px(c,'height'),below=0;[].forEach.call(c.children,function(s){if(s.style)below=Math.max(below,px(s,'top')+(s===p?h0+dh:(px(s,'height')||mh(s))))});
    if(below<=H+.5)return;var add=below-H;c.style.height=(H+add)+'px';var par=c.parentNode;if(par.classList.contains('scr')||par.classList.contains('ab'))return;
    var ct=px(c,'top'),ph=px(par,'height');
    if(Math.abs(ct-(ph-H)/2)<=3&&ph-H-add>=4){c.style.top=(ct-add/2)+'px';return}
    if(ct+H+add<=ph-6)return;
    [].forEach.call(par.children,function(s){if(s!==c&&s.style&&px(s,'top')>=ct+H-1)s.style.top=(px(s,'top')+add)+'px'});grow(par,add);
  });
}
/* 줄이 넘친 글자가 아래 글자와 겹치면 아래를 밀어냄 */
function reflowText(P){
  $$('p',P.ov?P.scr:P.el).forEach(function(p){
    if(p.closest('.fl')||!/pre-wrap/.test(p.style.whiteSpace))return;var fs=px(p,'fontSize'),h=mh(p);if(h<fs*1.7)return;
    var c=p.parentNode,pt=px(p,'top'),bot=pt+h,hit=null;
    [].forEach.call(c.children,function(s){if(s===p||!s.style||s.style.display==='none')return;var st=px(s,'top');if(st>pt+fs*.8&&st<bot+1&&(!hit||st<px(hit,'top'))&&px(s,'left')<px(p,'left')+mw(p)&&px(s,'left')+(px(s,'width')||mw(s))>px(p,'left'))hit=s});
    if(!hit)return;var from=px(hit,'top'),d=bot+Math.max(4,Math.round(fs*.3))-from;if(d<1)return;
    [].forEach.call(c.children,function(s){if(s!==p&&s.style&&px(s,'top')>=from-.5)s.style.top=(px(s,'top')+d)+'px'});
    if(!c.classList.contains('scr')&&!c.classList.contains('ab'))grow(c,d);else c.style.height=(px(c,'height')+d)+'px';
  });
}
/* ───── 눌리는 모든 요소에 동작 붙이기 ───── */
var T1='font-size:18px;font-weight:700;line-height:1.35;letter-spacing:-.27px;color:#1f1f1f',T2='font-size:14px;font-weight:500;line-height:1.55;letter-spacing:-.08px;color:#575a5c';
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function hKV(rows,g){return '<div style="background:#eef0f3;border-radius:12px;padding:6px 16px;margin-top:16px">'+rows.map(function(r,i){return '<div style="display:flex;justify-content:space-between;gap:16px;padding:'+(g||10)+'px 0;'+(i?'border-top:1px solid #dde1e6':'')+'"><p style="font-size:14px;font-weight:500;color:#696969;flex:none">'+esc(r[0])+'</p><p style="font-size:14px;font-weight:600;color:#1f1f1f;text-align:right">'+esc(r[1])+'</p></div>'}).join('')+'</div>'}
function hBtn(label,kind,flex){return '<div data-b="'+kind+'" style="height:48px;flex:'+(flex||1)+';border-radius:4px;display:flex;align-items:center;justify-content:center;'+(kind==='ok'?'background:#1c2340':'background:#fff;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9')+'"><p style="font-size:16px;font-weight:600;letter-spacing:-.16px;color:'+(kind==='ok'?'#fff':'#1f1f1f')+'">'+esc(label)+'</p></div>'}
function measure(P,m,w){var h=hostOf(P);m.style.cssText+=';left:0;top:0;width:'+w+'px;visibility:hidden';h.scr.appendChild(m);var v=Math.ceil(mh(m.firstChild));h.scr.removeChild(m);m.style.visibility='';return v}
function wireBtns(m,o){
  $$('[data-b]',m).forEach(function(b){
    if(b.getAttribute('data-b')==='no'){b.setAttribute('data-back','1');return}
    b.setAttribute('data-act','1');b._act=function(){var v=m.querySelector('input.fld');if(o.onOk&&o.onOk(v?v.value.trim():'',m)===false)return;history.back();if(o.done)setTimeout(function(){toast(typeof o.done==='function'?o.done(v?v.value.trim():''):o.done)},380)};
  });
  $$('[data-pick]',m).forEach(function(r){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._act=function(){var k=+r.getAttribute('data-pick');history.back();setTimeout(function(){o.onPick&&o.onPick(o.items[k],k)},60)}});
  $$('[data-x]',m).forEach(function(x){x.setAttribute('data-back','1')});
}
/* 가운데 창 */
function ask(P,o){
  P=hostOf(P);var m=mk('background:#ffffff;border-radius:20px;overflow:hidden');
  m.innerHTML='<div class="fl" style="padding:28px 24px 24px">'+(o.icon?'<div style="width:48px;height:48px;margin:0 auto 14px;border-radius:50%;background:'+(o.warn?'#fdecec':'#fff4cc')+';display:flex;align-items:center;justify-content:center"><p style="font-size:22px;font-weight:700;color:'+(o.warn?'#d93025':'#b97a00')+'">'+o.icon+'</p></div>':'')+
    '<p style="'+T1+';text-align:center">'+esc(o.title)+'</p>'+(o.body?'<p style="'+T2+';text-align:center;margin-top:8px">'+esc(o.body)+'</p>':'')+(o.rows?hKV(o.rows):'')+(o.html||'')+
    '<div style="display:flex;gap:8px;margin-top:24px">'+(o.cancel===false?'':hBtn(o.cancel||(o.ok?'취소':'닫기'),'no',o.ok?.6:1))+(o.ok?hBtn(o.ok,'ok',1):'')+'</div></div>';
  wireBtns(m,o);var h=measure(P,m,312);return popup(P,m,h,P.id);
}
/* 아래에서 올라오는 창 */
function sheet(P,o){
  P=hostOf(P);var m=mk('background:#ffffff;border-radius:20px 20px 0 0;overflow:hidden');
  var items=(o.items||[]).map(function(it,i){var t=typeof it==='string'?it:it.t,s=it.s,on=o.cur!=null&&(o.cur===t||o.cur===i);
    if(o.cols)return '<div class="rw" data-pick="'+i+'" style="display:flex;align-items:center;justify-content:center;height:48px;border-radius:12px;'+(on?'background:#fffaeb;box-shadow:inset 0 0 0 1.5px #1f1f1f':'background:#fff;box-shadow:inset 0 0 0 var(--ln,1px) #e8e8e8')+'"><p style="font-size:14px;font-weight:600;letter-spacing:-.1px;color:#1f1f1f;white-space:nowrap">'+esc(t)+'</p></div>';
    return '<div class="rw" data-pick="'+i+'" style="display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 16px;margin-top:8px;border-radius:12px;'+(on?'background:#fffaeb;box-shadow:inset 0 0 0 1.5px #1f1f1f':'background:#fff;box-shadow:inset 0 0 0 var(--ln,1px) #e8e8e8')+'">'+(it.ic||it.mi?'<div style="flex:none;width:36px;height:36px;border-radius:'+(it.img?(it.rd?'50%':'11px')+';box-shadow:inset 0 0 0 var(--ln,1px) rgba(0,0,0,.08)':'50%')+';background:'+(it.bg||'#eef0f3')+' '+(it.img?'url('+it.img+') center/cover':'')+';display:flex;align-items:center;justify-content:center">'+(it.mi?mi(it.mi,20):'<p style="font-size:14px;font-weight:700;color:#3c3f44">'+(it.img?'':esc(it.ic))+'</p>')+'</div>':'')+
      '<div style="flex:1;min-width:0"><p style="font-size:15px;font-weight:600;letter-spacing:-.15px;color:#1f1f1f;line-height:1.35">'+esc(t)+'</p>'+(s?'<p style="font-size:13px;font-weight:500;color:#696969;line-height:1.4;margin-top:2px">'+esc(s)+'</p>':'')+'</div>'+(it.r?'<p style="flex:none;font-size:14px;font-weight:600;color:#1f1f1f">'+esc(it.r)+'</p>':'')+'</div>'}).join('');
  m.innerHTML='<div class="fl" style="padding:10px 16px 20px"><div style="width:36px;height:4px;border-radius:2px;background:#d9d9d9;margin:0 auto 18px"></div>'+
    '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px"><p style="'+T1+'">'+esc(o.title)+'</p><div data-x="1" style="flex:none;width:24px;height:24px;display:flex;align-items:center;justify-content:center">'+mi('close',24,'#1f1f1f')+'</div></div>'+
    (o.body?'<p style="'+T2+';margin-top:6px">'+esc(o.body)+'</p>':'')+(o.input?'<div style="margin-top:16px;border-radius:12px;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9"><input class="fld" '+(o.input.num?'inputmode="numeric" ':'')+(o.input.max?'maxlength="'+o.input.max+'" ':'')+'placeholder="'+esc(o.input.ph||'')+'" value="'+esc(o.input.value||'')+'" autocomplete="off"></div>'+(o.input.help?'<p style="font-size:13px;font-weight:500;color:#696969;line-height:1.45;margin-top:8px">'+esc(o.input.help)+'</p>':''):'')+
    (o.rows?hKV(o.rows):'')+(o.html||'')+(items?'<div style="'+(o.cols?'display:grid;gap:8px;grid-template-columns:repeat('+o.cols+',1fr);margin-top:16px':'margin-top:8px')+'">'+items+'</div>':'')+
    (o.ok?'<div style="display:flex;gap:8px;margin-top:20px">'+(o.cancel?hBtn(o.cancel,'no',.6):'')+hBtn(o.ok,'ok',1)+'</div>':'')+'</div>';
  wireBtns(m,o);var inp=m.querySelector('input.fld');
  if(inp){var bx=inp.parentNode;inp.addEventListener('focus',function(){bx.style.boxShadow='inset 0 0 0 1.5px #1c2340'});inp.addEventListener('blur',function(){bx.style.boxShadow='inset 0 0 0 var(--ln,1px) #d9d9d9'})}
  var h=measure(P,m,360);m.style.width='360px';m.style.height=h+'px';m.style.left='0px';m.style.top='0px';
  idx++;var E=stack[idx]=openOv(P,{H:h,mods:[m],made:1},P.id);history.pushState(st(P.id),'',P.id+EXT);return E;
}
/* 탭을 바꾸면 보여 줄 내용 */
function hList(rows){return rows.map(function(r){return '<div style="display:flex;align-items:center;gap:12px;padding:16px;margin-bottom:12px;border-radius:16px;background:#fff;box-shadow:inset 0 0 0 var(--ln,1px) #e8e8e8"><div style="flex:1;min-width:0">'+(r[3]?'<p style="display:inline-block;font-size:12px;font-weight:600;color:#575a5c;background:#eef0f3;border-radius:4px;padding:3px 6px;line-height:1.2;margin-bottom:8px">'+esc(r[3])+'</p>':'')+'<p style="font-size:15px;font-weight:600;letter-spacing:-.15px;line-height:1.4;color:#1f1f1f">'+esc(r[0])+'</p><p style="font-size:13px;font-weight:500;line-height:1.45;color:#696969;margin-top:4px">'+esc(r[1])+'</p></div>'+(r[2]?'<p style="flex:none;font-size:14px;font-weight:600;color:#1f1f1f">'+esc(r[2])+'</p>':'')+'</div>'}).join('')}
function hH(t){return '<p style="font-size:16px;font-weight:700;letter-spacing:-.16px;line-height:1.35;color:#1f1f1f;margin:8px 0 12px">'+esc(t)+'</p>'}
function hP(t){return '<p style="'+T2+';margin-bottom:24px">'+esc(t)+'</p>'}
function hUL(a){return '<div style="margin-bottom:24px">'+a.map(function(t){return '<div style="display:flex;gap:8px;margin-bottom:10px"><p style="flex:none;font-size:14px;color:#737373;line-height:1.55">·</p><p style="'+T2+'">'+esc(t)+'</p></div>'}).join('')+'</div>'}
var ALT={
 'P-055':{1:function(){return hList([['여름 휴가 환전 기획전','2026.07.01(수) ~ 08.31(월) · 환율 우대 80%','종료','외화'],['추석 맞이 용돈 봉투 기획전','2026.09.14(월) ~ 10.05(월) · 봉투 꾸미기 무료','종료','경조사'],['가을 적금 특판 기획전','2026.10.01(목) ~ 11.15(일) · 최고 연 4.2%','종료','적금·예금'],['수능 응원 선물 기획전','2026.11.02(월) ~ 11.19(목) · 선물 카드 12종','종료','선물']])}},
 'P-058':{1:function(){return hH('기본 금리')+hKV([['12개월 (세전)','연 3.5%'],['중도 해지 시','연 0.5%'],['만기 후 1개월 이내','연 1.0%']]).replace('margin-top:16px','margin:0 0 24px')+hH('우대 금리')+hKV([['출석체크 월 20일 이상','연 +0.5%p'],['자동충전 연결','연 +0.3%p'],['첫 적금 가입','연 +0.2%p'],['최대 우대 금리','연 +1.0%p']]).replace('margin-top:16px','margin:0 0 24px')+hP('금리는 2026.12.21 기준이며 가입일의 고시 금리가 적용됩니다.')},
            2:function(){return hH('가입 전 확인해 주세요')+hUL(['이 상품은 예금자보호법에 따라 원금과 이자를 합해 1인당 최고 1억 원까지 보호됩니다.','만기 전에 해지하면 약정 금리보다 낮은 중도 해지 금리가 적용됩니다.','우대 금리는 조건을 충족한 달의 납입분에만 적용됩니다.','이자에는 이자소득세 15.4%가 부과됩니다.','납입일에 보유 머니가 부족하면 해당 일자의 납입은 이루어지지 않습니다.'])+hH('상품 설명서')+hList([['매일모아 적금 상품 설명서','2026.12.01 개정 · PDF 412KB','보기'],['적금 거래 기본 약관','2026.11.01 시행 · PDF 286KB','보기']])}},
 'P-088':{1:function(){return hP('시행일이 지난 약관입니다. 필요한 약관을 선택해 내용을 확인하실 수 있습니다.')+hList([['서비스 이용약관 (2026.05.01 시행)','2026.05.01 ~ 2026.10.31 적용','보기'],['서비스 이용약관 (2025.11.01 시행)','2025.11.01 ~ 2026.04.30 적용','보기'],['서비스 이용약관 (2025.03.01 시행)','2025.03.01 ~ 2025.10.31 적용','보기']])}},
 'P-062':{1:function(){return hH('선물할 쿠폰을 선택해 주세요')+hList([['스타벅스 아메리카노 Tall','유효 기간 93일 · 전 매장 사용','4,700원','카페'],['GS25 모바일 상품권 5천 원권','유효 기간 60일 · 전국 GS25','5,000원','편의점'],['CGV 일반 관람권 (2D)','유효 기간 180일 · 주말 포함','14,000원','영화'],['배스킨라빈스 파인트','유효 기간 93일 · 전 매장 사용','9,800원','디저트']])}},
 'P-064':{1:function(){return hList([['11월 한 달 매일 출석하면 출석 보상 2배','11.01(일) ~ 11.30(월) · 8,412명 참여','종료','적립'],['추석 맞이 송금 수수료 0원','09.20(일) ~ 10.05(월) · 12,930명 참여','종료','할인'],['공개 장부 모금 첫 개설 1,000머니 적립','10.01(목) ~ 10.31(토) · 2,087명 참여','종료','적립'],['여름 휴가 환전 수수료 우대','07.01(수) ~ 08.31(월) · 5,304명 참여','종료','기획전']])},
          2:function(){return hList([['11월 출석 이벤트 당첨자 발표','발표일 12.05(토) · 120명 당첨','보기','적립'],['추석 맞이 송금 이벤트 당첨자 발표','발표일 10.12(월) · 300명 당첨','보기','할인'],['공개 장부 모금 이벤트 당첨자 발표','발표일 11.06(금) · 50명 당첨','보기','적립']])}},
 'P-044':{1:function(){return hList([['2026년 12월 독서 모임 책값','목표 120,000원 · 모인 금액 96,000원 (80%)','진행 중','장부 공개'],['연말 사무실 간식 모금','목표 200,000원 · 모인 금액 200,000원 (100%)','정산 완료','장부 공개']])}}
};
function altTab(P,g,i){
  var S0=P._alt||(P._alt={h:P.scr.style.height}),fn=(ALT[P.id]||{})[i];
  if(S0.c){S0.c.remove();S0.c=null}(S0.hid||[]).forEach(function(e){e.style.visibility=''});S0.hid=[];P.scr.style.height=S0.h;P.sc.scrollTop=0;
  if(!fn)return;
  var y=P.scr.contains(g)?absTop(g,P.scr)+px(g,'height'):0;
  (function walk(n,off){[].forEach.call(n.children,function(k){if(!k.style)return;var t=off+px(k,'top'),h=px(k,'height')||mh(k);if(t>=y-1){k.style.visibility='hidden';S0.hid.push(k)}else if(t+h>y+1&&k.children.length&&!k.contains(g))walk(k,t);else if(t+h>y+1&&k.contains(g)&&k!==g)walk(k,t)})})(P.scr,0);
  var c=el('div');c.style.cssText='left:0;top:'+y+'px;width:360px;background:#ffffff;z-index:2';c.innerHTML='<div class="fl" style="padding:20px 16px 32px">'+fn(P)+'</div>';P.scr.appendChild(c);
  var h=Math.max(mh(c.firstChild),px(P.scr,'height')-y);c.style.height=h+'px';P.scr.style.height=(y+h)+'px';S0.c=c;
  $$('.fl > div',c).forEach(function(r){if(r.lastElementChild&&/^(보기)$/.test(txt(r.lastElementChild))){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._act=function(){var t=txt(r.querySelector('p'));if(P.oldTerm)P.oldTerm(r);else ask(P,{title:t,body:'문서를 내려받아 확인하실 수 있습니다.',rows:[['형식','PDF'],['개정일','2026.12.01']],ok:'내려받기',done:'문서를 내려받았습니다.'})}}
    else if(/border-radius: ?16px/.test(r.getAttribute('style'))){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._act=function(){var ps=$$('p',r).map(txt);if(P.id==='P-062'){var who=(PEOPLE.filter(function(x){return findP(P.scr,new RegExp('^'+x.t+'$'))})[0]||PEOPLE[0]).t,won=num(ps[3]);if(won>S.bal){ask(P,{icon:'!',warn:1,title:'보유 머니가 부족합니다.',body:'보유 머니 '+fmt(S.bal)+'원 · 필요한 금액 '+fmt(won)+'원',ok:'충전하기',onOk:function(){setTimeout(function(){go('P-013')},300)}});return}ask(P,{title:who+' 님에게 쿠폰을 선물하시겠습니까?',rows:[['쿠폰',ps[1]],['결제 금액',ps[3]],['결제 후 보유 머니',fmt(S.bal-won)+'원']],ok:'선물 보내기',onOk:function(){S.bal-=won;logTx('gift',won,{to:who});sentGift(who,ps[1],0)},done:who+' 님에게 쿠폰을 보냈습니다.'});return}if(P.id==='P-044'&&ps[1]===FEND.n){go('P-154');return}var fk=P.id==='P-044'?funds().map(function(F){return F.n}).lastIndexOf(ps[1]):-1;if(fk>0){S.fid=fk;save();go('P-046');return}ask(P,{title:ps[1]&&ps[0].length<8?ps[1]:ps[0],body:ps[ps.length-2],rows:[['상태',ps[ps.length-1]]]})}}});
  c.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:240,easing:EASE});
}
/* 시세: 2026.12.23 15:30 매매 기준율. 숫자를 바꾸면 화면 파일의 글자도 함께 바꿈(CLAUDE.md '환율') */
var FXR={USD:1338.9,JPY:8.2825,EUR:1429.68,CNY:199.45,VND:.05128};
var CUR={USD:{name:'미국 달러',sym:'$',unit:'1 USD'},JPY:{name:'일본 엔',sym:'¥',unit:'100 JPY'},EUR:{name:'유로',sym:'€',unit:'1 EUR'},CNY:{name:'중국 위안',sym:'¥',unit:'1 CNY'},VND:{name:'베트남 동',sym:'đ',unit:'100 VND'}};
Object.keys(CUR).forEach(function(c){CUR[c].rate=FXR[c];CUR[c].disp=fxRate(c,FXR[c]).slice(0,-1)});
function setCur(c){S.cur=Object.assign({code:c},CUR[c]);save()}
function curText(P){
  var c=S.cur;if(!c||c.code==='USD')return;
  $$('p',P.el).forEach(function(p){var t=txt(p),n=t.replace(/1 USD/g,CUR[c.code].unit).replace(/USD/g,c.code).replace(/미국 달러/g,c.name).replace(/1,338\.90/g,c.disp).replace(/^\$$/,c.sym).replace(/달러/g,c.name.replace(/^.* /,''));if(n!==t)setText(p,n)});
  $$('i,div',P.el).forEach(function(e){if(/flag-us/.test(e.style.background))setFlag(e,c.code)});
}
var FAQ=[[/다시 계좌로/,'네, 출금 메뉴에서 연결된 본인 계좌로 언제든 받으실 수 있습니다. 출금 수수료는 월 10회까지 무료이며, 보통 1분 안에 입금됩니다.'],[/잘못 보냈/,'받는 분이 아직 받지 않았다면 송금 상세에서 바로 취소하실 수 있습니다. 이미 받은 경우에는 착오송금 반환 신청을 이용해 주세요. 받는 분의 동의 후 반환됩니다.'],[/늦으면/,'약속 시각까지 도착 인증을 하지 못하면 약속금에서 지각 차감액이 빠지고, 차감된 금액은 정산 때 약속을 지킨 참여자에게 나누어 지급됩니다.'],[/누가 볼/,'모금에 참여한 분은 입금과 지출 내역 전체를 보실 수 있습니다. 장부 공개로 설정한 모금은 링크를 받은 분도 설치나 가입 없이 확인하실 수 있습니다.']];
var PLACES=[{t:'강남역 2번 출구',s:'서울 강남구 강남대로 396'},{t:'역삼역 3번 출구',s:'서울 강남구 테헤란로 156'},{t:'선릉역 1번 출구',s:'서울 강남구 테헤란로 340'},{t:'신논현역 5번 출구',s:'서울 강남구 봉은사로 102'}];
var PEOPLE=[{t:'이서연',s:'010-****-1234',ic:'이',bg:'#ffe1e6'},{t:'박준호',s:'010-****-5678',ic:'박',bg:'#d9f2e6'},{t:'김민지',s:'010-****-9012',ic:'김',bg:'#e3e8ff'},{t:'최도윤',s:'010-****-3456',ic:'최',bg:'#fff0c2'}];
function rowOf(e,P){for(var a=e;a&&a!==P.scr;a=a.parentNode)if(a.parentNode&&px(a,'width')>=280)return a;return e}
/* 화면별 규칙: [글자 정규식, 동작] — 동작이 글자면 그 화면으로 이동 */
var WIRE={
 '*':[
  [/^매일모아 적금/,'P-058'],[/^외화 모으기 지갑/,'P-030'],[/^착오송금 안심 보험/,'P-061'],[/^머니 체크카드/,'P-060'],
  [/^내 가입 상품/,'P-120'],[/^결제 취소 문의/,'P-078'],[/^휴대폰 번호 변경/,'P-004'],[/^연결 계좌 관리/,'P-073'],[/^알림 설정$/,'P-075'],[/^보안 설정$/,'P-076'],[/^약관 및 정책$/,'P-079'],
  [/^자동충전 사용 중/,'P-016'],[/^\[(필수|선택)\]/,'P-088'],[/^(안내|이벤트)(NEW)?.+\d{4}\.\d\d\.\d\d$/,'P-098'],
  [/^(SSG MONEY|NPAY 포인트|대한항공 마일리지)|^[SNK](SSG|NPAY|대한항공)/,'P-032'],
  [/^로그인 기기 관리/,function(P){sheet(P,{title:'로그인 기기 관리',body:S.nw?'로그인된 기기 1대':'로그인된 기기 2대',items:[{t:'Galaxy S25 · 현재 기기',s:'서울 강남구 · 방금 전',ic:'S'},{t:'iPad Air (5세대)',s:'서울 서초구 · 12.14 21:08 로그인',ic:'i',r:'로그아웃'}].slice(0,S.nw?1:2),onPick:function(it,k){if(k===1)ask(P,{title:'이 기기에서 로그아웃하시겠습니까?',body:'iPad Air (5세대)에서 다시 사용하시려면 본인 인증이 필요합니다.',ok:'로그아웃',done:'iPad Air (5세대)에서 로그아웃되었습니다.'});else toast('현재 사용 중인 기기입니다.')}})}],
  [/^청구 내역/,function(P){ask(P,{title:'청구 내역',body:'아직 보험금을 청구한 내역이 없습니다.\n착오송금이 발생하면 보험금 청구를 이용해 주세요.'})}],
  [/^오늘 출석하고 10머니 받기$/,'P-066'],[/^로그아웃$/,'P-006'],
  [/^제휴사 연결 추가$/,function(P){sheet(P,{title:'연결할 제휴사를 선택해 주세요.',body:'연결하면 보유 포인트를 머니로 전환하실 수 있습니다.',items:[{t:'L.POINT',s:'롯데 멤버스',ic:'L',img:'../i/ptn-l.png'},{t:'OK캐쉬백',s:'SK플래닛',ic:'O',img:'../i/ptn-o.png'},{t:'해피포인트',s:'SPC',ic:'H',img:'../i/ptn-h.png'},{t:'아시아나 마일리지',s:'아시아나항공',ic:'A',img:'../i/ptn-a.png'}],onPick:function(it){ask(P,{title:it.t+' 계정을 연결하시겠습니까?',body:'본인 명의의 '+it.t+' 계정 정보를 조회합니다.',ok:'연결',done:it.t+' 연결을 요청했습니다. 본인 확인 후 목록에 표시됩니다.'})}})}],
  [/^(초대 링크 복사|코드 복사)$/,function(P,e){var cd=findP(P.scr,/^OTTER[A-Z0-9]{4,}$/);copy(/코드/.test(txt(e))?(cd?txt(cd):'OTTER7K2P'):'https://pt-pay.vercel.app/app/P-110.html');toast(/코드/.test(txt(e))?'초대 코드를 복사했습니다.':'초대 링크를 복사했습니다.')}],
  [/^(친구 초대하기|초대 링크 보내기|공유)$/,function(P){sheet(P,{title:'공유 방법을 선택해 주세요.',items:[{t:'카카오톡',s:'대화방을 선택해 보냅니다.',mi:'chat',bg:'#ffe812'},{t:'문자',s:'연락처를 선택해 보냅니다.',mi:'sms',bg:'#d9f2e6'},{t:'링크 복사',s:'복사한 링크를 원하는 곳에 붙여 넣습니다.',mi:'link',bg:'#eef0f3'}],onPick:function(it){if(it.t==='링크 복사')copy('https://pt-pay.vercel.app/app/'+(P.id==='P-046'?'P-114':'P-110')+'.html');toast(it.t==='링크 복사'?'링크를 복사했습니다.':it.t+'(으)로 보낼 화면을 열었습니다.')}})}],
  [/^입금 알림 보내기$/,function(P){ask(P,{title:'아직 입금하지 않은 분에게 알림을 보내시겠습니까?',body:'약속금 입금 안내가 알림으로 전송됩니다.',ok:'알림 보내기',done:'입금 알림을 보냈습니다.'})}],
  [/^영수증 보기$/,function(P){ask(P,{title:'영수증',rows:[['사용처','모임공간 온더테이블 강남점'],['결제 일시','2026.12.18 14:00'],['결제 금액','100,000원'],['결제 수단','모금 장부 머니'],['승인 번호','30418827']],ok:'이미지 저장',done:'영수증을 사진첩에 저장했습니다.'})}],
  [/^이미지 저장$/,function(P){toast('거래 확인증을 사진첩에 저장했습니다.')}],
  [/^(1원 다시 보내기|인증번호 다시 받기)$/,function(P,e){toast(/1원/.test(txt(e))?'1원을 다시 보냈습니다. 입금자명을 확인해 주세요.':'인증번호를 다시 보냈습니다.')}],
  [/^업데이트$/,function(P){toast('최신 버전(2.4.1)으로 업데이트했습니다.');setTimeout(function(){go('P-007',{replace:true,kind:'fade'})},1200)}],
  [/^보험금 청구$/,function(P){var mine=(S.log||[]).filter(function(e){return e.f==='send'}).slice(0,3).map(function(e){return {t:e.to+' 님에게 송금',s:e.at,r:fmt(e.amt)+'원'}});if(S.nw&&!mine.length){ask(P,{title:'청구할 송금 내역이 없습니다.',body:'가입한 뒤 보낸 송금에 대해 청구하실 수 있습니다.'});return}sheet(P,{title:'보험금 청구',body:'잘못 보낸 송금 내역을 선택해 주세요.',items:S.nw?mine:[{t:'박준호 님에게 송금',s:'2026.12.19 09:10',r:'20,000원'},{t:'국민은행 482102-**-***756',s:'2026.12.12 18:42',r:'150,000원'},{t:'이서연 님에게 송금',s:'2026.12.03 12:05',r:'35,000원'}],onPick:function(it){ask(P,{title:'이 송금 건으로 청구하시겠습니까?',rows:[['송금 내역',it.t],['송금 금액',it.r],['처리 기간','영업일 기준 3일 이내']],ok:'청구하기',done:'보험금 청구가 접수되었습니다.'})}})}],
  [/^받기$/,function(P,e){if(e._got)return;e._got=1;var p=e.querySelector('p');p.textContent='받음';e.style.opacity=.45;burst(P,e,{n:12});toast('쿠폰을 받았습니다. 쿠폰함에서 확인하실 수 있습니다.')}],
  [/^법정대리인 동의$/,function(P){sheet(P,{title:'법정대리인 동의 요청',body:'법정대리인의 휴대폰으로 동의 요청 문자를 보냅니다.',input:{ph:'법정대리인 휴대폰 번호',num:1,max:11},ok:'요청 보내기',onOk:function(v){if(v.replace(/\D/g,'').length<10){toast('휴대폰 번호를 확인해 주세요.');return false}},done:'동의 요청 문자를 보냈습니다.'})}],
  [/^설정으로 이동$/,function(P){ask(P,{title:'기기 설정으로 이동하시겠습니까?',body:'설정 > 애플리케이션 > Payotter > 권한에서 위치를 허용해 주세요.',ok:'설정 열기',done:'위치 권한이 허용되면 도착 인증을 다시 시도해 주세요.'})}],
  [/^적용$/,function(P){toast('최소 결제 금액 5,000원 이상일 때 사용하실 수 있습니다.')}],
  [/^도착 인정 범위/,function(P,e){var p=$$('p',e).filter(function(x){return /반경/.test(txt(x))})[0];sheet(P,{title:'도착 인정 범위를 선택해 주세요.',body:'약속 장소에서 선택한 거리 안에 들어오면 도착으로 인정됩니다.',cur:p?txt(p):'',items:[{t:'장소 반경 50m',s:'건물 입구까지 와야 인정됩니다.'},{t:'장소 반경 100m',s:'가장 많이 사용하는 범위입니다.'},{t:'장소 반경 200m',s:'넓은 공원·광장에 적합합니다.'},{t:'장소 반경 300m',s:'주차 후 이동이 필요한 장소에 적합합니다.'}],onPick:function(it){if(p){p.style.width='max-content';var w0=mw(p);setText(p,it.t);var d=mw(p)-w0;if(/px$/.test(p.style.left)&&d)p.style.left=(px(p,'left')-d)+'px'}}})}],
  [/^지도에서 선택$/,function(P,e){var p=e.querySelector('p');sheet(P,{title:'약속 장소를 선택해 주세요.',body:'강남역 주변 검색 결과',items:PLACES,onPick:function(it){p.textContent=it.t;p.style.color='#1f1f1f'}})}],
  [/^받는 분에게 표시/,function(P,e){var ps=$$('p',e),p=ps[ps.length-1];sheet(P,{title:'받는 분에게 표시할 이름',input:{value:txt(p),max:10,help:'받는 분의 내역에 표시되는 이름입니다. 최대 10자까지 입력하실 수 있습니다.'},ok:'확인',onOk:function(v){if(!v){toast('이름을 입력해 주세요.');return false}p.style.width='max-content';var w0=mw(p);setText(p,v);var d=mw(p)-w0;if(d&&px(p,'left')>100)p.style.left=(px(p,'left')-d)+'px'}})}],
  [/^선택$/,function(P,e){var p=e.querySelector('p');sheet(P,{title:'거래 목적을 선택해 주세요.',items:['생활비 결제','가족·지인 송금','저축·투자','모임 회비 관리','사업 자금'],cur:txt(p),onPick:function(it){p.textContent=it;p.style.color='#1f1f1f'}})}],
  [/^0 \/ 3$|^[123] \/ 3$/,function(P,e){var p=$$('p',e)[0],n=+txt(p)[0];if(n>=3){toast('사진은 최대 3장까지 첨부하실 수 있습니다.');return}
    sheet(P,{title:'사진 첨부',items:[{t:'사진 촬영',s:'카메라로 바로 촬영합니다.',mi:'camera'},{t:'앨범에서 선택',s:'저장된 사진에서 선택합니다.',mi:'album'}],onPick:function(){var t=el('div'),g=['linear-gradient(160deg,#f7f3ea,#e3dccb)','linear-gradient(160deg,#eaf1f7,#cbd7e3)','linear-gradient(160deg,#f1eaf7,#d9cbe3)'][n];t.style.cssText='left:'+px(e,'left')+'px;top:'+px(e,'top')+'px;width:72px;height:72px;border-radius:12px;background:'+g+';box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9;overflow:hidden';
      t.innerHTML='<div style="left:14px;top:14px;width:44px;height:3px;background:rgba(0,0,0,.28);border-radius:2px"></div><div style="left:14px;top:24px;width:30px;height:3px;background:rgba(0,0,0,.18);border-radius:2px"></div><div style="left:14px;top:34px;width:38px;height:3px;background:rgba(0,0,0,.18);border-radius:2px"></div><div style="left:14px;top:52px;width:44px;height:5px;background:rgba(0,0,0,.4);border-radius:2px"></div><div data-rm="1" style="left:50px;top:4px;width:18px;height:18px;border-radius:50%;background:rgba(0,0,0,.55)"><svg style="position:absolute;left:3px;top:3px" width="12" height="12" viewBox="0 -960 960 960" fill="#fff" aria-hidden="true"><path d="'+MI.close+'"/></svg></div>';
      e.parentNode.insertBefore(t,e);e.style.left=(px(e,'left')+80)+'px';setText(p,(n+1)+' / 3');t.animate([{transform:'scale(.6)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:220,easing:EASE});
      var rm=t.querySelector('[data-rm]');rm.setAttribute('data-act','1');rm._act=function(){var l=px(t,'left');[].forEach.call(e.parentNode.children,function(s){if(s.style&&px(s,'top')===px(t,'top')&&px(s,'left')>l)s.style.left=(px(s,'left')-80)+'px'});t.remove();setText(p,(+txt(p)[0]-1)+' / 3')}}})}],
  [/^카카오톡$/,function(P){history.back();setTimeout(function(){toast('카카오톡으로 공유 화면을 열었습니다.')},350)}],[/^문자$/,function(P){history.back();setTimeout(function(){toast('문자 메시지에 링크를 붙여 넣었습니다.')},350)}],[/^링크 복사$/,function(P){copy('https://pt-pay.vercel.app/app/P-114.html');history.back();setTimeout(function(){toast('링크를 복사했습니다.')},350)}],[/^더보기$/,function(P){if(!P.ov)return;if(navigator.share)navigator.share({title:'Payotter',url:'https://pt-pay.vercel.app/app/P-114.html'}).catch(function(){});else toast('공유할 수 있는 앱이 없습니다.')}],
  [/^전화 상담/,function(P){ask(P,{title:'고객센터로 전화를 연결하시겠습니까?',body:'1588-0000\n평일 09:00 ~ 18:00 (점심 12:00 ~ 13:00)',ok:'전화 연결',onOk:function(){setTimeout(function(){location.href='tel:15880000'},300)}})}],
  [/^Q(충전|송금|약속|공개|결제)/,function(P,e){
    if(e._open){grow(e,-e._open);e._ans.remove();e._open=0;if(e._chev)e._chev.style.transform='';return}
    var q=txt(e),a=(FAQ.filter(function(f){return f[0].test(q)})[0]||[0,'자세한 내용은 1:1 문의로 남겨 주시면 영업일 기준 1일 안에 답변드립니다.'])[1];
    var qp=$$('p',e).sort(function(x,y){return px(y,'top')-px(x,'top')})[0],l=px(qp,'left'),t=px(e,'height');
    var b=el('div');b.style.cssText='left:'+l+'px;top:'+t+'px;width:'+(px(e,'width')-l-8)+'px;background:#eef0f3;border-radius:12px';b.innerHTML='<div class="fl" style="padding:14px 16px"><p style="'+T2+'">'+esc(a)+'</p></div>';
    e.style.overflow='visible';e.appendChild(b);var h=Math.ceil(mh(b.firstChild));b.style.height=h+'px';e._ans=b;e._open=h+16;grow(e,h+16);
    e._chev=$$('i',e).filter(function(i){return px(i,'left')>px(e,'width')*.85})[0];if(e._chev){e._chev.style.transition='transform .2s';e._chev.style.transform='rotate(180deg)'}
    b.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:200});
  }]
 ],
 'P-077':[[/^(충전·출금|송금|결제|약속 머니)$/,function(P,e){S.faq=txt(e);go('P-128')}]],
 'P-027':[[/(JPY|EUR|CNY|VND|USD)/,function(P,e){var m=/(JPY|EUR|CNY|VND|USD)/.exec(txt(e));S.fxm='b';setCur(m[1]);go('P-028')}]],
 'P-062':[[/^변경$/,pickPerson],[/^쿠폰 선물$/,null]],'P-107':[[/^변경$/,pickPerson]],'P-118':[[/^변경$/,pickPerson]],
 'P-066':[[/^\d{1,2}$/,function(P,e){var d=+txt(e);toast(d>21?'출석은 당일에만 하실 수 있습니다.':'지난 날짜는 출석하실 수 없습니다.')}]],
 'P-007':[[/^(하나|국민|신한)은행 \d{4}$/,'P-073']],
 'P-142':[[/^연락처$/,'P-017']],'P-094':[[/^지난 약속$/,'P-113']],'P-144':[[/^스캔하기$/,'P-023'],[/^내 코드$/,'P-026']]
};
function pickPerson(P,e){var r=e.closest('div[style*="border-radius"]'),box=r&&r.parentNode,ps=box?$$('p',box):[];var nm=ps.filter(function(p){return PEOPLE.some(function(x){return x.t===txt(p)})})[0];
  sheet(P,{title:'받는 분을 선택해 주세요.',cur:nm?txt(nm):'',items:PEOPLE,onPick:function(it){if(nm){$$('p',P.scr).forEach(function(p){if(txt(p)===txt(nm)&&p!==nm)setText(p,it.t)});setText(nm,it.t)}}})}
function wire(P){
  var SEL='[data-go],[data-back],[data-act],[data-key]',root=P.ov?P.scr:P.el,rules=(WIRE[P.id]||[]).concat(WIRE['*']);
  function live(e){return e.closest(SEL)||e.querySelector(SEL+',.fld,.sw')}
  function bind(e,strict){
    if(!e||e._w||live(e)||e.closest('.fl'))return;var t=txt(e),r=null;
    rules.some(function(x){if(x[0].test(t)){r=x;return true}});if(!r||r[1]===null)return;
    e._w=1;e.style.setProperty('--ps',px(e,'width')>200?.985:.96);
    if(typeof r[1]==='string'){e.setAttribute('data-go',r[1]);return}
    e.setAttribute('data-act','1');e._act=function(){r[1](P,e)};
  }
  $$('div,i',root).forEach(function(e){
    var w=px(e,'width'),h=px(e,'height'),bg=e.style.background||'';
    if(e.tagName==='I'&&w>=8&&w<=24&&h>=8&&h<=24&&/url\(/.test(bg)){var par=e.parentNode,pw=px(par,'width');if(pw>=60&&px(e,'left')>pw*.7&&par.querySelector('p')&&px(par,'height')>=24&&px(par,'height')<=130)bind(par)}
  });
  $$('div',root).forEach(function(e){
    var w=px(e,'width'),h=px(e,'height');if(!e.querySelector('p')||h<24||h>200||w<36)return;
    if($$('p',e).length<=4&&!e.querySelector(':scope div div div'))bind(e);
  });
  $$('p',root).forEach(function(p){if(/^(변경|삭제|초기화|더보기)$/.test(txt(p))){var b=p.parentNode;bind(px(b,'height')<=48&&$$('p',b).length===1?b:p)}});
  /* 이미 고른 쪽 탭은 그대로 두고, 다른 화면으로 가는 탭만 연결 */
  $$('[data-tabs]',root).forEach(function(g){[].forEach.call(g.children,function(k){if(k.querySelector&&k.querySelector('p'))bind(k)})});
}
/* ───── 소비 분석 · 분류별/가맹점별 내역 · 환율 (P-170 ~ P-186) ───── */
var SIB=[['P-170','P-174','P-175'],['P-173','P-176','P-177','P-178'],['P-172','P-182','P-183','P-184','P-185']];
function sibling(a,b){return a!==b&&SIB.some(function(g){return g.indexOf(a)>=0&&g.indexOf(b)>=0})}
/* 거래 목록 정렬: 화면마다 고른 순서. 상세에 다녀오거나 달을 바꿔도 유지, 소비 분석에서 새로 들어오면 최신순 */
var SPSORT={},SORTS=[['최신순','최근 거래부터 보여 드립니다.'],['금액순','금액이 큰 거래부터 보여 드립니다.'],['이름순','가나다 순으로 보여 드립니다.']];
function spendSort(P,list){
  var lb=findP(P.scr,/^최신순$/);if(!lb)return;
  var rows=$$('[data-act]',list).filter(function(r){return r.parentNode===list}).map(function(r){var p=$$('p',r);return {r:r,n:txt(p[0]),a:num(txt(p[2])),d:(/\d+\.\d\d \d\d:\d\d/.exec(txt(p[1]))||[''])[0]}});
  var bt=el('div'),h=lb.parentNode;
  function put(k){
    var late=function(a,b){return a.d<b.d?1:a.d>b.d?-1:0};
    rows.slice().sort(function(a,b){return (k===1?b.a-a.a:k===2?a.n.localeCompare(b.n,'ko'):0)||late(a,b)}).forEach(function(x,i){x.r.style.top=(i*69)+'px';list.appendChild(x.r)});
    bt.firstChild.textContent=SORTS[k][0];bt.setAttribute('aria-label','정렬 '+SORTS[k][0]+', 바꾸기');
  }
  bt.style.cssText='right:-3px;left:auto;top:-2px;height:18px;width:max-content;display:flex;align-items:center;gap:1px';
  bt.innerHTML='<p style="position:static;width:max-content;height:auto;font-size:13px;font-weight:600;line-height:1;letter-spacing:-.04px;color:#3c3f44;white-space:pre"></p>'+mi('expand_more',18,'#3c3f44');
  h.style.overflow='visible';h.parentNode.style.overflow='visible';h.replaceChild(bt,lb);
  act(bt,function(){sheet(P,{title:'정렬 순서를 선택해 주세요.',cur:SPSORT[P.id]||0,items:SORTS.map(function(x){return {t:x[0],s:x[1]}}),onPick:function(it,k){SPSORT[P.id]=k;put(k)}})});
  put(SPSORT[P.id]||0);
}
var SPM={'P-170':12,'P-174':11,'P-175':10};
/* 달별 [건수, 금액] */
/* 지하철·버스 말고 따로 넣는 교통 거래(아래 합계에 포함) */
var SPX={11:{'P-176':[['항공',19200,'11.28 07:20'],['KTX',8400,'11.22 09:15'],['택시',6000,'11.14 23:48']]}};
var SPEND={11:{'P-173':[15,58300],'P-176':[25,64800],'P-177':[4,29800],'P-178':[3,13600],'P-179':[8,24600],'P-180':[22,31200],'P-181':[4,19800]},
           10:{'P-173':[11,45900],'P-176':[17,26400],'P-177':[3,21600],'P-178':[2,10600],'P-179':[6,19600],'P-180':[17,26400],'P-181':[3,15800]}};
['P-170','P-174','P-175'].forEach(function(id){SCR[id]=function(P){
  P.before=function(to){if(SPEND[11][to]){S.spm=SPM[id];SPSORT={}}};
}});
function setAt(p,s,right){if(!p)return;var l=px(p,'left'),w=mw(p);p.textContent=s;p.style.width='max-content';if(right)p.style.left=(l+w-mw(p))+'px'}
function spendList(P){
  var m=S.spm||12,ttl=findP(P.scr,/^2026년 \d+월$/),cntP=findP(P.scr,/^거래 \d+건$/);if(!ttl||!cntP)return;
  var row0=$$('[data-go="P-071"]',P.scr)[0],list=row0.parentNode,rows=$$('[data-go="P-071"]',list),line=[].filter.call(list.children,function(c){return px(c,'height')===1})[0];
  if(m!==12&&SPEND[m][P.id]){
    var D0=SPEND[m][P.id],xt=(SPX[m]||{})[P.id]||[],n=D0[0]-xt.length,sum=D0[1]-xt.reduce(function(a,x){return a+x[1]},0),n0=rows.length,src=rows.map(function(r){var p=$$('p',r);return {r:r,a:num(txt(p[2])),d:/(\d\d)\.(\d\d) (\d\d:\d\d)/.exec(txt(p[1]))}}),base=src.reduce(function(s,x){return s+x.a},0);
    setText(ttl,'2026년 '+m+'월');
    var fixed=P.id==='P-176'||P.id==='P-180',am=[],i,left=sum;
    for(i=0;i<n;i++){var v=fixed?1450:Math.max(1000,Math.round(src[i%n0].a*(sum/n)/(base/n0)/100)*100);am.push(v);left-=v}
    /* 합계가 맞도록 나머지를 고르게 나눔 */
    var unit=fixed?100:100,k=0,guard=0;while(Math.abs(left)>=unit&&guard++<5000){var dv=left>0?unit:-unit;if(am[k]+dv>=(fixed?1300:900)){am[k]+=dv;left-=dv}k=(k+1)%n}if(left)am[0]+=left;var PCT={11:{'P-173':35,'P-176':39,'P-177':18,'P-178':8},10:{'P-173':44,'P-176':25,'P-177':21,'P-178':10}}[m];
    var old=px(list,'height'),frag=[];[].slice.call(list.children).forEach(function(c){c.remove()});
    for(i=0;i<n;i++){var r=src[i%n0].r.cloneNode(true),p=$$('p',r),day=Math.max(1,30-Math.floor(i*29/n));
      p[1].textContent=txt(p[1]).replace(/\d\d\.\d\d \d\d:\d\d/,m+'.'+p2(day)+' '+src[i%n0].d[3]);r.style.top=(i*69)+'px';list.appendChild(r);setAt(p[2],'-'+fmt(am[i])+'원',true);
      if(i<n-1&&line){var ln=line.cloneNode(true);ln.style.top=(i*69+68)+'px';list.appendChild(ln)}}
    xt.forEach(function(x){var r=src[0].r.cloneNode(true),p=$$('p',r),ln=line.cloneNode(true);p[0].textContent=x[0];p[1].textContent=txt(p[1]).replace(/\d\d\.\d\d \d\d:\d\d/,x[2]);r.querySelector('i').style.background='url(../i/'+mchIc(x[0])+'.webp) center/82% 82% no-repeat #f6f7f9';ln.style.top=(n*69-1)+'px';list.appendChild(ln);r.style.top=(n*69)+'px';list.appendChild(r);setAt(p[2],'-'+fmt(x[1])+'원',true);n++;sum+=x[1]});
    grow(list,n*69-1-old);setText(cntP,'거래 '+n+'건');
    var big=$$('p',P.scr).filter(function(p){return px(p,'fontSize')>=26})[0];if(big)setText(big,fmt(sum));
    $$('p',P.scr).forEach(function(p){var t=txt(p);if(/^전체의 \d+%$/.test(t))setText(p,'전체의 '+PCT[P.id]+'%');else if(t==='이번 달 사용 금액')setText(p,'2026년 '+m+'월 사용 금액');else if(/ · \d+회$/.test(t))setText(p,t.replace(/\d+회/,n+'회'))});
  }
  if(m===12&&/^P-(173|179)$/.test(P.id)){var L=payLog(),k=L.length,ex=(S.used||86400)-86400;if(k){
    var gsr=rows.filter(function(r){return /GS25/.test(txt(r))})[0]||rows[0],sh=k*69;[].forEach.call(list.children,function(c){c.style.top=(px(c,'top')+sh)+'px'});
    L.forEach(function(e,i){var r=gsr.cloneNode(true),p=$$('p',r);r.style.top=(i*69)+'px';p[1].textContent=txt(p[1]).replace(/\d\d\.\d\d \d\d:\d\d/,e.at.slice(5));list.appendChild(r);setAt(p[2],'-'+fmt(e.amt)+'원',true);var ln=line.cloneNode(true);ln.style.top=(i*69+68)+'px';list.appendChild(ln)});
    grow(list,sh);var bs=P.id==='P-173'?[9,38200]:[5,17000];setText(cntP,'거래 '+(bs[0]+k)+'건');$$('p',P.scr).forEach(function(p){var t=txt(p);if(t===fmt(bs[1]))setText(p,fmt(bs[1]+ex));else if(t==='식비 · 5회')setText(p,'식비 · '+(5+k)+'회');else if(t==='전체의 44%')setText(p,'전체의 '+Math.round((38200+ex)/(86400+ex)*100)+'%')})}}
  var ar=$$('i',ttl.parentNode).filter(function(i){return bgUrl(i)}).sort(function(a,b){return px(a,'left')-px(b,'left')});
  ar.forEach(function(a,i){var to=m+(i?1:-1),h=el('div');h.style.cssText='left:'+(px(a,'left')-10)+'px;top:-10px;width:40px;height:40px';ttl.parentNode.style.overflow='visible';ttl.parentNode.appendChild(h);h.setAttribute('data-act','1');h.setAttribute('aria-label',i?'다음 달':'이전 달');
    a.style.opacity=to>12||to<10?.35:1;
    h._act=function(){if(to>12){toast('이번 달 내역까지 조회하실 수 있습니다.');return}if(to<10){toast('최근 3개월 내역만 조회하실 수 있습니다.');return}S.spm=to;go(P.id,{replace:true,kind:'fade'})}});
  $$('[data-go="P-071"]',P.scr).forEach(function(r){r.removeAttribute('data-go');r.setAttribute('data-act','1');r._act=function(){var p=$$('p',r),d=/(\d+)\.(\d\d) (\d\d:\d\d)/.exec(txt(p[1]));S.dt={name:txt(p[0]),amt:num(txt(p[2])),m:+d[1],d:+d[2],t:d[3]};go('P-071')}});
  spendSort(P,list);
}
['P-173','P-176','P-177','P-178','P-179','P-180','P-181'].forEach(function(id){SCR[id]=spendList});
SCR['P-071']=function(P){
  var x=S.dt;S.dt=null;if(!x)return;heroIc(P,mchIc(x.name));
  $$('p',P.scr).forEach(function(p){var t=txt(p);if(t==='GS25 역삼점')setText(p,x.name);else if(t==='-5,600')setText(p,'-'+fmt(x.amt));else if(/^2026\.12\.18 21:44$/.test(t))setText(p,'2026.'+p2(x.m)+'.'+p2(x.d)+' '+x.t);else if(t==='28머니')setText(p,Math.floor(x.amt*.005)+'머니')});
};
/* 환율: 기간 탭을 누르면 같은 화면에서 그래프·날짜·최고/최저가 바뀜 */
var FXS={};[['P-172','USD'],['P-182','JPY'],['P-183','EUR'],['P-184','CNY'],['P-185','VND']].forEach(function(x){var r=FXR[x[1]];FXS[x[0]]=[x[1],+(x[1]==='JPY'||x[1]==='VND'?r*100:r).toFixed(3)]});
/* 지난 1년의 실제 시세(FXHD: 2025.12.23부터 며칠째). 최근 5주는 날마다, 그 앞은 1~3주 간격 */
var FXH={USD:[1480.88,1468.32,1452.48,1443.55,1490.75,1497.41,1471.22,1497.8,1527.95,1543.75,1481.18,1416.62,1368.03,1365.35,1355.4,1338.69,1336.79,1325.57,1340.47,1344.69,1334.87,1336.21,1332.33,1328.45,1339.44,1348.85,1344.51,1345.4,1344.65,1334.9,1330.89,1327.45,1327.39,1321.5,1319.85,1312.32,1318.96,1319.41,1322.24,1325.5,1325.38,1341.55,1351.5,1344.58,1345.05,1333.26,1338.88,1338.9],JPY:[949.13,926.03,936.73,932.41,936.76,936.81,924.06,943.41,955.18,953.74,912.15,892.97,856.48,864.59,863.33,846.06,843.64,839.62,848.6,848.63,836.4,838.82,835.74,830.43,844.3,847.95,845.23,844.44,844.3,836.71,833.69,830.33,822.64,824.14,819.53,817.99,820.97,818.52,820.26,822.26,818.81,827.9,834.19,834.16,832.85,824.92,828.08,828.25],EUR:[1745.36,1706.77,1719.74,1701.08,1711.08,1730.56,1728.54,1744.64,1763.26,1760.8,1692.4,1636.9,1586.37,1558,1539.06,1496.25,1496.54,1489.15,1492.35,1509.28,1470.23,1468.36,1461.3,1460.23,1472.04,1475.51,1473.99,1471.19,1475.75,1462.65,1449.87,1447.85,1441.01,1430.79,1425.57,1425.84,1430.54,1435.52,1435.29,1434.19,1425.31,1439.89,1446.65,1440.18,1439.74,1427.52,1431.26,1429.68],CNY:[210.71,210.74,209.19,208.95,216.17,218.36,215.62,220.26,225.3,227.22,218.89,210.04,203.58,203.56,202.16,199.67,199.74,198.56,201.08,201.65,200.24,200.45,199.83,199.27,200.58,202.39,201.74,201.54,201.89,200.6,200.06,199.18,199.29,198.46,197.86,196.88,197.64,197.68,198.17,198.41,198.05,200.27,201.36,200.53,200.64,198.87,199.64,199.45],VND:[5.605,5.566,5.512,5.486,5.673,5.707,5.614,5.724,5.847,5.912,5.673,5.426,5.239,5.229,5.191,5.127,5.12,5.077,5.134,5.15,5.113,5.118,5.103,5.088,5.13,5.166,5.149,5.153,5.15,5.113,5.097,5.084,5.084,5.061,5.055,5.026,5.052,5.053,5.064,5.077,5.076,5.138,5.176,5.17,5.159,5.137,5.125,5.128]},FXHD=[0,23,41,62,83,105,125,146,167,188,209,230,251,274,281,288,295,302,309,317,328,329,330,331,332,335,336,337,338,339,342,343,344,345,346,349,350,351,352,353,356,357,358,359,360,363,364,365];
/* 기간: 시작하는 날(며칠째), 날짜 간격을 점마다 똑같이 둘지 */
var FXN={'1주':[357,1],'1개월':[335,1],'3개월':[274,0],'1년':[0,0]};
Object.keys(FXS).forEach(function(id){SCR[id]=function(P){
  var F=FXS[id],one=findP(P.scr,/^1주$/);if(!one)return;
  var seg=one.parentNode.parentNode,ks=[].slice.call(seg.children),card=seg.parentNode,box=[].filter.call(card.children,function(c){return px(c,'height')===120})[0],labs=[].filter.call(card.children,function(c){return $$('p',c).length===4&&px(c,'height')===12})[0];
  var on=ks.filter(function(k){return k.style.background})[0],hl=$$('p',card).filter(function(p){return /최고$|최저$/.test(txt(p))}),val=hl.map(function(h){return h.nextElementSibling});
  var money=function(v){var a=v.toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]+'원'};
  function draw(name){
    {
      var N=FXN[name],k0=FXHD.findIndex(function(d){return d>=N[0]}),ds=FXHD.slice(k0),real=FXH[F[0]].slice(k0),n=real.length,t0=ds[0],t1=ds[n-1],hi=Math.max.apply(0,real),lo=Math.min.apply(0,real),i;
      var up=real[n-1]>=real[0],c=up?'#d32f35':'#2563c9',X=function(i){return 4+286*(N[1]?i/(n-1):(ds[i]-t0)/(t1-t0))},Y=function(q){return 26+70*(hi-q)/((hi-lo)||1)},line=real.map(function(q,i){return (i?'L':'M')+X(i).toFixed(1)+' '+Y(q).toFixed(1)}).join('');
      var lb=[0,1,2,3].map(function(i){var d=new Date(2025,11,23+(N[1]?ds[Math.round((n-1)*i/3)]:Math.round(t0+(t1-t0)*i/3)));return name==='1년'?p2(d.getFullYear()%100)+'.'+p2(d.getMonth()+1):p2(d.getMonth()+1)+'.'+p2(d.getDate())});
      box.innerHTML='<svg style="position:absolute;left:0;top:0" width="296" height="120" viewBox="0 0 296 120" fill="none"><defs><linearGradient id="fxg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".22"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><path d="'+line+'L290 119L4 119Z" fill="url(#fxg)"/><path d="'+line+'" stroke="'+c+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/><circle cx="290" cy="'+Y(real[n-1]).toFixed(1)+'" r="3.5" fill="#fff" stroke="'+c+'" stroke-width="2"/></svg>';
      var ln=box.querySelectorAll('path')[1];if(!RM&&ln.animate)ln.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:520,easing:'ease-out'});
      $$('p',labs).forEach(function(p,i){p.textContent=lb[i]});val[0].textContent=money(hi);val[1].textContent=money(lo);
    }
    hl[0].textContent=name+' 최고';hl[1].textContent=name+' 최저';
    var lp=$$('p',labs);lp[3].style.left=(px(labs,'width')-mw(lp[3]))+'px';
  }
  ks.forEach(function(k){k.setAttribute('data-act','1');k.style.setProperty('--ps',1);k._act=function(){if(k===on)return;
    var a=on.querySelector('p'),b=k.querySelector('p'),bg=on.style.background,sh=on.style.boxShadow,w=a.style.fontWeight,c=a.style.color;on.style.background='';on.style.boxShadow='none';a.style.fontWeight=b.style.fontWeight;a.style.color=b.style.color;k.style.background=bg;k.style.boxShadow=sh;b.style.fontWeight=w;b.style.color=c;on=k;draw(txt(k));buzz(6)}});
  draw(txt(on));
  P.before=function(to){if(to==='P-028')setCur(F[0]);if(to==='P-186')S.fxa=id};
}});
/* 목표 환율 알림 창 */
SCR['P-186']=function(P){
  var F=FXS[S.fxa||'P-172']||FXS['P-172'],un=F[0]==='JPY'||F[0]==='VND'?'100 '+F[0]:'1 '+F[0],st=F[1]>=500?[-5,-10,-20,10]:F[1]>=100?[-1,-2,-5,2]:[-.05,-.1,-.2,.1],f2=function(v){var a=v.toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]},root=P.scr,tgt=findP(root,/^[\d,]+\.\d\d$/,18);
  $$('p',root).forEach(function(p){var t=txt(p);if(/^현재 환율/.test(t)){p.textContent='현재 환율 ('+un+')';var v=p.nextElementSibling;if(v)setAt(v,f2(F[1])+'원',true)}});
  var chips=$$('div',root).filter(function(d){return d.children.length===1&&/^[+-]\d+원$/.test(txt(d))&&px(d,'height')>=30}),cur=1;
  var lab=function(v){return (v>0?'+':'-')+(Math.abs(v)<1?Math.abs(v).toFixed(2):Math.abs(v))+'원'};
  var conds=$$('div',root).filter(function(d){return d.children.length===1&&/(내려가면|올라가면)$/.test(txt(d))&&px(d,'height')>=40});
  function swap(a,b){if(a===b)return;['background','boxShadow'].forEach(function(k){var x=a.style[k];a.style[k]=b.style[k];b.style[k]=x});var p=a.children[0],q=b.children[0];['color','fontWeight'].forEach(function(k){var x=p.style[k];p.style[k]=q.style[k];q.style[k]=x});buzz(6)}
  var con=conds[0],setCond=function(c){if(c&&c!==con){swap(con,c);con=c}};
  chips.forEach(function(c,i){var p=c.children[0];p.textContent=lab(st[i]);p.style.left=((px(c,'width')-mw(p))/2)+'px';c.setAttribute('data-act','1');c._act=function(){if(inp)inp.value=f2(F[1]+st[i]);swap(chips[cur],c);cur=i;setCond(conds[st[i]>0?1:0])}});
  conds.forEach(function(c){c.setAttribute('data-act','1');c._act=function(){setCond(c)}});
  var inp=null;if(tgt){inp=el('input');inp.className='fld';inp.inputMode='decimal';inp.value=f2(F[1]+st[1]);inp.setAttribute('aria-label','목표 환율');inp.style.cssText='position:absolute;left:'+px(tgt,'left')+'px;top:12px;width:250px;height:28px;font-size:18px;font-weight:700;letter-spacing:-.18px;color:#1f1f1f';tgt.parentNode.replaceChild(inp,tgt)}
  var days=['7일','30일','90일'],dp=findP(root,/^30일$/);
  if(dp){var r=dp.parentNode.parentNode;r.style.overflow='visible';var h=el('div');h.style.cssText='left:180px;top:-12px;width:148px;height:40px';r.appendChild(h);h.setAttribute('data-act','1');h.setAttribute('aria-label','알림 유지 기간 변경');h._act=function(){setText(dp,days[(days.indexOf(txt(dp))+1)%3]);buzz(6)}}
  $$('[data-go="P-172"]',root).forEach(function(b){b.removeAttribute('data-go');b.setAttribute('data-act','1');b._act=function(){
    if(/취소/.test(txt(b))){history.back();return}
    var v=parseFloat((inp?inp.value:'').replace(/,/g,''));if(!(v>0)){toast('목표 환율을 입력해 주세요.');return}
    var t=F[0]+' '+f2(v)+'원 '+(con===conds[1]?'이상':'이하')+' 알림을 설정했습니다.';history.back();setTimeout(function(){toast(t)},350)}});
};
/* 가입 완료: 이전 기록을 지우고 가입 축하금으로 시작 */
SCR['P-085']=function(){S=fresh();S.bal=1000;S.nw=1;S.joined=nowStr();Q=null;Object.keys(roots).forEach(function(k){var R=roots[k];delete roots[k];if(stack.indexOf(R)<0&&R.el.parentNode){stopTimers(R);R.el.remove()}});bump()};
/* 총 자산 = 보유 머니 + 외화 284,906 + 적금 105,000 + 포인트 23,800. 메인과 내 자산 화면(P-171)이 같은 해달 장면을 씀 */
function assetView(P){
  if(!/^P-(007|171)$/.test(P.id))return;var full=P.id==='P-171',sv=prod('sav'),A=[S.bal,fxSum(),sv?sv.sum:0,ptSum()],T=A.reduce(function(a,b){return a+b},0),B0=S.nw?[0,0]:[487200,531500],d=T-B0[1];
  var rw=function(i){var r=P.scr.querySelector('[data-as="'+i+'"]');return r?$$('p',r):[]};
  A.forEach(function(v,i){var q=rw(i)[2];if(!q)return;setText(q,fmt(v)+'원');q.style.left='154px';q.style.width='150px';q.nextElementSibling.style.left='312px';if(rw(i)[3])setText(rw(i)[3],(v?(v/T*100).toFixed(1):'0')+'%')});
  setText(rw(1)[1],!A[1]?'보유한 외화가 없습니다.':S.nw?'보유 중인 외화':full?'USD · JPY 2개 통화':fxNum('USD',fxHave('USD'))+'달러 · '+fxNum('JPY',fxHave('JPY'))+'엔');
  setText(rw(2)[1],sv?'매일모아 적금 · 연 '+sv.rate.toFixed(1)+'%':'가입한 적금이 없습니다.');setText(rw(3)[1],A[3]||!S.nw?fmt(A[3])+'P'+(full?' · 전환 가능':''):'연결한 포인트가 없습니다.');
  /* 금액이 길어지면 글자를 줄여 해달과 겹치지 않게 */
  var tl=findP(P.scr,/^총 자산$/),tb=tl&&tl.nextElementSibling;if(tb&&tb.children.length===2){var tn=tb.children[0],tw=tb.children[1],big=T>=1e6;setText(tn,fmt(T));tn.style.fontSize=(big?32:38)+'px';tn.style.top=(big?4:0)+'px';tw.style.fontSize=(big?18:21)+'px';tw.style.top=(big?16:14)+'px';tw.style.left=(mw(tn)+3)+'px'}
  var df=P.scr.querySelector('[data-dif]');if(df)df.innerHTML=d?'지난달보다 <b style="position:static;display:inline;font-weight:700;color:#231800">'+(Math.abs(d)<1e6?fmt(Math.abs(d))+'원':fmt(Math.floor(Math.abs(d)/1e4))+'만 원')+'</b> '+(d>0?'늘었습니다':'줄었습니다'):'지난달과 같습니다';
  /* 최근 3개월 막대: 가장 큰 달을 끝까지 */
  var M=B0.concat(T),mx=Math.max.apply(null,M)||1;$$('[data-tr]',P.scr).forEach(function(r,i){setText($$('p',r)[1],fmt(M[i])+'원');r.querySelector(':scope>div>div').style.width=Math.max(3,136*M[i]/mx)+'px'});
  if(!full)savSec(P,sv);
}
/* 메인 적금 구역: 가입 중이면 납입 현황, 없으면 가입 안내. 높이가 달라지는 만큼 아래 구역을 옮김 */
function savPlan(x){var s=x.sum+x.d*(365-x.n);return fmt(Math.round((s+s*x.rate/100*.5014)/100)*100)+'원'}
function savSec(P,x){
  var a=P.scr.querySelector('[data-sav="on"]'),b=P.scr.querySelector('[data-sav="off"]');if(!a||!b)return;
  var was=a.style.display!=='none',dh=(px(a,'height')-px(b,'height'))*((x?1:0)-(was?1:0)),y=px(a,'top');
  if(dh){a.style.display=x?'':'none';b.style.display=x?'none':'';[].forEach.call(P.scr.children,function(e){if(e!==a&&e!==b&&px(e,'top')>y)e.style.top=(px(e,'top')+dh)+'px'});P.scr.style.height=(px(P.scr,'height')+dh)+'px'}
  if(!x)return;
  var t=today0(),y4=t.getFullYear(),m=t.getMonth(),last=new Date(y4,m+1,0).getDate(),dn=Math.min(x.n,t.getDate()),q=function(k){return a.querySelector('[data-sv="'+k+'"]')},bar=q('bar'),n=q('sum');
  bar._w=Math.max(8,256*dn/last);if(bar.style.width!=='0px')bar.style.width=bar._w+'px';/* 0px이면 gauges()가 차오르게 할 차례 */
  if(txt(n)!==fmt(x.sum))numL(n,fmt(x.sum));
  var v={rate:'연 '+x.rate.toFixed(1)+'%',end:'매일 납입 · 만기 '+x.end,cnt:x.n+'회 / 365회',mon:y4+'년 '+(m+1)+'월 납입',day:dn+'일 / '+last+'일',next:fmt(x.d)+'원',plan:savPlan(x)};
  for(var k in v)setText(q(k),v[k]);
}
/* ───── 동의 줄: 체크 원은 동의만, 글자·화살표는 약관 화면으로 ───── */
var CKON='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22"><rect width="22" height="22" rx="11" fill="#ffb800"/><path d="M6.6 11.3l3 3 5.8-6" fill="none" stroke="#1c2340" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>')+'") center/100% 100% no-repeat';
function consents(P){
  if(/^P-(003|139)$/.test(P.id))return;var list=[];
  $$('p',P.scr).forEach(function(p){
    if(!/^\[(필수|선택)\]/.test(txt(p)))return;var row=p.parentNode;while(row&&!$$('i',row).length)row=row.parentNode;if(!row||px(row,'height')>60)return;
    var ck=$$('i',row).filter(function(i){return px(i,'width')>=18&&px(i,'width')<=24&&absLeft(i,row)<20})[0];if(!ck)return;
    var o={row:row,ck:ck,off:ck.style.background,on:false,req:/필수/.test(txt(p)),name:txt(p).replace(/^\[[^\]]*\]\s*/,'')},h=px(row,'height'),x=absLeft(ck,row)+px(ck,'width');
    row.removeAttribute('data-go');row.removeAttribute('data-act');row._act=null;$$('[data-go],[data-act]',row).forEach(function(e){e.removeAttribute('data-go');e.removeAttribute('data-act')});row.style.overflow='visible';row._w=1;
    var a=el('div'),b=el('div');a.style.cssText='left:'+(x-34)+'px;top:'+((h-40)/2)+'px;width:40px;height:40px';b.style.cssText='left:'+(x+6)+'px;top:'+((h-34)/2)+'px;width:'+(px(row,'width')-x-2)+'px;height:34px';
    a._still=1;a.setAttribute('data-act','1');a.setAttribute('aria-label',o.name+' 동의');b.setAttribute('data-act','1');b.setAttribute('aria-label',o.name+' 내용 보기');b.style.setProperty('--ps',1);
    o.paint=function(){ck.style.background=o.on?CKON:o.off};
    a._act=function(){o.on=!o.on;o.paint();$$('.tst',stage).forEach(function(t){t.remove()});ck.animate([{transform:'scale(.75)'},{transform:'scale(1)'}],{duration:160,easing:'ease-out'});buzz(6)};
    b._act=function(){S.term=o.name.replace(/\s*(확인|동의)$/,'');go('P-088')};
    row.appendChild(a);row.appendChild(b);o.paint();list.push(o);
  });
  if(!list.length)return;P.consents=list;var bf=P.before;
  P.before=function(id,e){
    if(e&&px(e,'height')===48&&px(e,'width')>=200&&/1c2340|28, 35, 64/i.test(e.style.background)&&list.some(function(o){return o.req&&!o.on})){toast('필수 항목에 동의해 주세요.');list.forEach(function(o){if(o.req&&!o.on)shake(o.row)});return false}
    return bf?bf(id,e):undefined};
}
/* ───── 카드 전체가 눌리게: 화살표가 있는 줄인데 글자에만 이동이 걸린 경우 ───── */
function widen(P){
  $$('i',P.scr).forEach(function(i){
    var w=px(i,'width');if(w<14||w>24||!bgUrl(i))return;var r=i.parentNode,n=0;while(r&&r!==P.scr&&px(r,'width')<140&&n++<3)r=r.parentNode;
    if(!r||r===P.scr||px(r,'height')>130||px(r,'height')<36||px(r,'width')<280||absLeft(i,r)<px(r,'width')*.82||r.closest('[data-go],[data-act]'))return;
    var q=$$('[data-go]',r),ids=q.map(function(e){return e.getAttribute('data-go')}).filter(function(v,k,a){return a.indexOf(v)===k});
    if(ids.length!==1||r.querySelector('[data-hd],[data-act]'))return;q.forEach(function(e){e.removeAttribute('data-go')});r.setAttribute('data-go',ids[0]);
  });
}
/* ───── 외화 지갑 · 통화별 거래 내역 · 살 때/팔 때 ───── */
var FXH0={USD:120,JPY:15000,EUR:0,CNY:0,VND:0};
var FXL0={USD:[['b',10,'12.21 16:30',1332.4],['s',50,'12.02 11:10',1327.39],['b',160,'11.20 09:00',1339.44]],JPY:[['s',3000,'12.16 10:20',8.3419],['b',8000,'12.05 14:05',8.1953],['b',10000,'11.28 09:40',8.3671]],EUR:[],CNY:[],VND:[]};
function fxHave(c){return S.fxh&&S.fxh[c]!=null?S.fxh[c]:S.nw?0:FXH0[c]}
function fxNum(c,v){if(c==='JPY'||c==='VND')return fmt(Math.floor(v+1e-6));var a=(Math.floor(v*100+1e-6)/100).toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]}
function fxRate(c,r){var v=c==='JPY'||c==='VND'?r*100:r,a=v.toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]+'원'}
function fxSum(){return Math.round(Object.keys(FXR).reduce(function(s,c){return s+fxHave(c)*FXR[c]},0))}
function flagSrc(c){return '../s/flag-'+{USD:'us',JPY:'jp',EUR:'eu',CNY:'cn',VND:'vn'}[c]+'.svg'}
function flagBg(c){return 'url('+flagSrc(c)+') center/cover no-repeat'}
function setFlag(e,c){e.style.background=flagBg(c);e.style.borderRadius='50%';e.style.boxShadow='inset 0 0 0 var(--ln,1px) rgba(0,0,0,.08)'}
SCR['P-030']=function(P){
  var rows={};$$('p',P.scr).forEach(function(p){var c=txt(p);if(FXR[c]&&px(p,'fontSize')===12){var r=p.parentNode;while(px(r,'width')<300)r=r.parentNode;rows[c]=r}});
  var base=rows.USD;if(!base)return;var pitch=px(rows.JPY,'top')-px(base,'top');
  function paint(){
    var n=0;['USD','JPY','EUR','CNY','VND'].forEach(function(c){
      if(!rows[c]){if(!fxHave(c))return;var r=base.cloneNode(true);base.parentNode.appendChild(r);rows[c]=r;var fl=$$('i',r)[0];setFlag(fl,c);var q=$$('p',r);q[0].textContent=CUR[c].name;q[1].textContent=c}
      var r=rows[c],ps=$$('p',r),big=ps.filter(function(p){return px(p,'fontSize')===20})[0],un=big.nextElementSibling,bx=big.parentNode;
      r.style.top=(px(base,'top')+pitch*n++)+'px';big.textContent=fxNum(c,fxHave(c));un.textContent=c;var w=mw(big);un.style.left=(w+2)+'px';var R=px(bx,'left')+px(bx,'width'),W1=w+2+mw(un);bx.style.width=W1+'px';bx.style.left=(R-W1)+'px';
      big.style.color=un.style.color=fxHave(c)?'#1c2340':'#696969';
      $$('[data-go]',r).forEach(function(e){e.removeAttribute('data-go')});r.removeAttribute('data-go');r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._w=1;r._act=function(){S.fxw=c;save();go('P-104')};
    });
  }
  P.before=function(id){if(id==='P-028'){var c=['USD','JPY','EUR','CNY','VND'].filter(function(k){return fxHave(k)>0})[0];if(!c){toast('원화로 바꿀 외화가 없습니다.');return false}S.cur=Object.assign({code:c},CUR[c]);S.fxm='s';save()}};
  P.onShow=paint;paint();
};
SCR['P-104']=function(P){
  var c=S.fxw||'USD',L=((S.fxl||{})[c]||[]).concat(S.nw?[]:FXL0[c]),have=fxHave(c),t=findP(P.el,/^USD 거래 내역$/);if(t)setText(t,c+' 거래 내역');
  var held=$$('p',P.scr).filter(function(p){return px(p,'fontSize')===20})[0],un=held.nextElementSibling,avg=findP(P.scr,/^평균 매입 환율/),card=held.parentNode;while(px(card,'height')<90)card=card.parentNode;
  held.textContent=fxNum(c,have);un.textContent=c;un.style.left=(mw(held)+2)+'px';setFlag($$('i',card)[0],c);
  var bq=0,bk=0;L.forEach(function(x){if(x[0]==='b'){bq+=x[1];bk+=x[1]*x[3]}});avg.textContent=bq?'평균 매입 환율 '+fxRate(c,bk/bq):'보유한 외화가 없습니다.';
  var rb=null,rs=null;$$('p',P.scr).forEach(function(p){var s=txt(p),r=p.parentNode;if(/^환전 \((살|팔) 때\)$/.test(s)){while(px(r,'width')<300)r=r.parentNode;if(/살/.test(s))rb=rb||r;else rs=r}});
  var list=rb.parentNode,ln=[].filter.call(list.children,function(k){return px(k,'height')===1})[0],h0=px(list,'height');rb=rb.cloneNode(true);rs=rs.cloneNode(true);ln=ln.cloneNode(true);[].slice.call(list.children).forEach(function(k){k.remove()});
  L.forEach(function(x,i){
    var r=(x[0]==='b'?rb:rs).cloneNode(true),p=$$('p',r);r.style.top=(i*69)+'px';list.appendChild(r);p[1].textContent=x[2]+' · '+fxRate(c,x[3]);p[2].textContent=(x[0]==='b'?'+':'-')+fxNum(c,x[1]);p[3].textContent=c;
    var bx=p[2].parentNode,w=mw(p[2]);p[3].style.left=(w+2)+'px';var W1=w+2+mw(p[3]);bx.style.left=(328-W1)+'px';bx.style.width=W1+'px';
    if(i<L.length-1){var l=ln.cloneNode(true);l.style.top=(i*69+68)+'px';list.appendChild(l)}});
  if(L.length)grow(list,L.length*69-1-h0);
  else{var e=el('div');e.style.cssText='left:0;top:56px;width:328px;height:170px';e.innerHTML='<div style="left:136px;top:0;width:56px;height:56px"></div><p style="left:0;top:72px;width:328px;text-align:center;font-size:16px;font-weight:700;letter-spacing:-.16px;color:#1f1f1f;line-height:1">'+CUR[c].name+' 거래 내역이 없습니다.</p><p style="left:0;top:98px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.08px;color:#696969;line-height:1">환전하시면 거래 내역이 이곳에 표시됩니다.</p><div style="left:104px;top:130px;width:120px;height:40px;border-radius:20px;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9;background:#fff"><p style="left:0;top:13px;width:120px;text-align:center;font-size:14px;font-weight:600;letter-spacing:-.08px;color:#1f1f1f;line-height:1">환전하기</p></div>';
    list.appendChild(e);setFlag(e.children[0],c);var b=e.lastElementChild;b._w=1;b.setAttribute('data-act','1');b._act=function(){S.cur=Object.assign({code:c},CUR[c]);S.fxm='b';save();go('P-028')};grow(list,Math.max(0,230-h0))}
};
SCR['P-028']=function(P){
  var q=function(k){return P.scr.querySelector('[data-fx="'+k+'"]')},c=(S.cur&&S.cur.code)||'USD',R0=FXR[c],t0=Date.now(),mode='b',v=0,top1=q('a1'),i1=q('i1'),won=i1.style.background,col=top1.style.color,all=q('all'),swap=q('swap'),rt=findP(P.scr,/^1 USD =/);
  /* 외화 줄: 이름과 아래 화살표를 두고, 누르면 외화를 바꿈 */
  var ch=el('i'),hb=el('div');ch.style.cssText='top:34px;width:20px;height:20px;background:url(../s/s1hd6f9e.svg) center/100% 100% no-repeat';hb.style.cssText='left:0;top:0;width:328px;height:66px';hb.setAttribute('data-act','1');hb.style.setProperty('--ps',1);
  function rate(){setText(rt,CUR[c].unit+' = '+fxRate(c,R0));q('time').style.left=(mw(rt)+6)+'px'}
  function useCur(x){c=x;R0=FXR[c];t0=Date.now();v=0;setCur(c);rate();paint()}
  hb._act=function(){var L=Object.keys(CUR).filter(function(k){return mode==='b'||fxHave(k)>0});if(!L.length){toast('원화로 바꿀 외화가 없습니다.');return}
    sheet(P,{title:mode==='b'?'받을 외화를 선택해 주세요.':'바꿀 외화를 선택해 주세요.',body:mode==='b'?'':'보유하신 외화만 표시됩니다.',cur:L.indexOf(c),items:L.map(function(k){return {t:CUR[k].name,s:mode==='b'?CUR[k].unit+' = '+fxRate(k,FXR[k]):'보유 '+fxNum(k,fxHave(k))+' '+k,r:k,ic:' ',img:flagSrc(k),rd:1,k:k}}),onPick:function(it){useCur(it.k)}})};
  function put(n,a,b){var p=q('a'+n),u=q('u'+n),bx=p.parentNode,w,fs=22;p.textContent=a;u.textContent=b;p.style.fontSize='22px';while((w=mw(p))+mw(u)>150&&fs>14)p.style.fontSize=(--fs)+'px';p.style.top=(22-fs)*.7+'px';u.style.left=(w+3)+'px';var W1=w+3+mw(u);bx.style.width=W1+'px';bx.style.left=(312-W1)+'px'}
  function bold(p,a,b,z){var e=el('b');e.style.cssText='position:static;display:inline;font-weight:700;color:#1c2340';e.textContent=b;p.textContent=a;p.appendChild(e);p.appendChild(document.createTextNode(z))}
  /* 바꿀 수 있는 최대: 살 때는 보유 머니, 팔 때는 가진 외화 */
  function most(){return mode==='b'?S.bal:Math.floor(fxHave(c)*100+1e-6)/100}
  function paint(){
    var buy=mode==='b',mx=most(),f=buy?2:1,o=3-f,card=q('card'+f),nm=q('n'+f);
    setFlag(q('i'+f),c);var w=q('i'+o);w.style.background=won;w.style.boxShadow='';w.style.borderRadius='';
    q('l1').textContent=buy?'바꿀 금액':'바꿀 외화';q('l2').textContent=buy?'받는 외화':'받는 금액';nm.textContent=CUR[c].name;q('n'+o).textContent='원화';
    card.appendChild(ch);card.insertBefore(hb,swap.parentNode===card?swap:null);ch.style.left=(68+mw(nm)+2)+'px';hb.setAttribute('aria-label',q('l'+f).textContent+' '+CUR[c].name+', 외화 바꾸기');
    if(buy){put(1,fmt(v),'원');put(2,fxNum(c,v/R0),c)}else{put(1,v%1?fxNum(c,v):fmt(v),c);put(2,fmt(Math.floor(v*R0)),'원')}
    bold(q('h1'),buy?'보유 머니 ':'보유 외화 ',buy?fmt(S.bal)+'원':fxNum(c,fxHave(c))+' '+c,'');
    if(!mx)q('h2').textContent=buy?'머니를 충전하시면 살 수 있습니다.':'원화로 바꿀 외화가 없습니다.';else bold(q('h2'),'최대 ',buy?fxNum(c,S.bal/R0)+' '+c:fmt(Math.floor(mx*R0))+'원',buy?'까지 살 수 있습니다.':'까지 받을 수 있습니다.');
    all.firstElementChild.textContent=buy&&!mx?'충전':'전액';all.style.display=buy||mx?'':'none';
    top1.style.color=q('u1').style.color=v?col:'#70757b';
  }
  all.setAttribute('data-act','1');var ah=el('div');ah.style.cssText='left:-14px;top:-10px;width:76px;height:44px';all.appendChild(ah);
  all._act=function(){if(mode==='b'&&!S.bal){go('P-013');return}v=most();paint();buzz(6)};
  swap.setAttribute('data-act','1');swap.setAttribute('aria-label','살 때와 팔 때 바꾸기');var sh=el('div');sh.style.cssText='left:-6px;top:-6px;width:44px;height:44px';swap.appendChild(sh);
  swap._act=function(){var t=mode==='b'?'팔 때':'살 때';$$('div',P.scr).forEach(function(k){if(k._sel&&txt(k)===t)k._sel()})};
  /* 숫자판은 흰 판, 위쪽은 연한 배경 */
  P.el.style.background='#e6ebfa';var pb=P.kp&&P.kp.parentNode;if(pb){pb.style.background='#ffffff';pb.style.borderRadius='20px 20px 0 0';for(var e=pb.parentNode;e&&e!==P.el;e=e.parentNode)e.style.background='transparent'}
  rate();
  P.onKey=function(k){var n=k==='del'?Math.floor(v/10):parseInt(String(Math.floor(v))+k,10),mx=most();
    if(n>mx){shake(q('card1'));toast(mode==='b'?'보유 머니 '+fmt(S.bal)+'원까지 환전하실 수 있습니다.':mx?'보유하신 '+fxNum(c,fxHave(c))+' '+c+'까지 바꾸실 수 있습니다.':'보유한 '+c+'가 없습니다.');return}v=n;paint()};
  P.onSeg=function(l){var m=/팔/.test(l)?'s':'b';if(m===mode)return;mode=m;v=0;if(m==='s'&&!fxHave(c)){var h=Object.keys(CUR).filter(function(k){return fxHave(k)>0})[0];if(h){toast('보유한 '+CUR[c].name+' 잔액이 없어 '+CUR[h].name+' 화면으로 바꿨습니다.');useCur(h);return}}paint()};
  P.before=function(id){if(id!=='P-029')return;if(v<=0||(mode==='b'&&v/R0<.01)){shake(q('card1'));toast('바꿀 금액을 입력해 주세요.');return false}
    if(Date.now()-t0>6e4){var r1=R0;R0=+(R0*1.0016).toPrecision(6);t0=Date.now();rate();S.fxc={c:c,a:r1,b:R0,m:mode,v:mode==='b'?fxNum(c,v/R0):fmt(Math.floor(v*R0)),h:P};go('P-146');return false}
    var fa=mode==='b'?Math.floor(v/R0*(c==='JPY'||c==='VND'?1:100)+1e-6)/(c==='JPY'||c==='VND'?1:100):v,kr=mode==='b'?v:Math.floor(v*R0);
    S.bal+=mode==='b'?-kr:kr;S.fxh=S.fxh||{};S.fxh[c]=Math.max(0,fxHave(c)+(mode==='b'?fa:-fa));S.fxl=S.fxl||{};(S.fxl[c]=S.fxl[c]||[]).unshift([mode,fa,nowStr().slice(5),R0]);S.fx={m:mode,krw:kr,usd:fxNum(c,fa),code:c,after:S.bal};
    S.log.unshift({f:'fx',m:mode,c:c,amt:kr,at:nowStr()});S.fxw=c;save()};
  P.fxDo=function(){return P.before('P-029')!==false};
  P.onShow=function(){t0=Date.now();v=0;if(S.fxm==='s'){S.fxm=null;$$('div',P.scr).forEach(function(k){if(k._sel&&txt(k)==='팔 때')k._sel()})}paint()};paint();
};
SCR['P-029']=function(P){
  celebrate(P);var x=S.fx;if(!x)return;var s0=P.onShow;
  P.onShow=function(){var a=findP(P.scr,/^10\.00$/),b=findP(P.scr,/^13,389원$/),c=findP(P.scr,/^115,111원$/),l=findP(P.scr,/^사용한 머니$/);if(a){setText(a,x.usd);var u=a.nextElementSibling;if(u)setText(u,x.code)}if(b)setAt(b,fmt(x.krw)+'원',true);if(c)setAt(c,fmt(x.after)+'원',true);if(l&&x.m==='s')setText(l,'받은 머니');s0&&s0()};
};
/* 체크카드 디자인: 넘긴 카드에 맞춰 이름이 바뀜 */
function ownMsg(){toast('이미 보유하신 카드입니다. 재발급은 카드 관리에서 신청해 주세요.')}
/* 카드 신청: 보유 중인 카드를 고르면 신청 버튼을 쓸 수 없게 함 */
SCR['P-060']=SCR['P-158']=function(P){var nm=P.scr.querySelector('[data-c3n]'),ht=nm.nextElementSibling,h0=ht.textContent,bt=$$('[data-go="P-120"]',P.el).pop(),bp=bt.querySelector('p');P.c3=C3N[0][0];
  P.onCar=function(i){var c=C3N[i];if(!c)return;var o=!!ownCard(c[0]);P.c3=c[0];nm.textContent=c[1];ht.textContent=o?'이미 보유하신 카드입니다.':h0;bt.style.background=o?'#e8e8e8':'#1c2340';bp.style.color=o?'#8b9096':'#ffffff';bt.setAttribute('aria-disabled',o)}};
SCR['P-128']=function(P){var s0=P.onShow;P.onShow=function(){s0&&s0();if(S.nw&&!S.gd){S.gd=1;bump()}if(S.faq){var k=S.faq;S.faq=null;$$('div',P.scr).forEach(function(c){if(c._sel&&txt(c)===k)c._sel()})}}};
/* 참여자 초대: 연락처를 누르면 선택·해제 */
SCR['P-040']=function(P){
  var rows=[];$$('p',P.scr).forEach(function(p){if(/^010-/.test(txt(p))){var r=p.parentNode;while(r.parentNode!==P.scr&&px(r,'width')<300)r=r.parentNode;if(rows.indexOf(r)<0)rows.push(r)}});
  function mark(r){return $$('div,i',r).filter(function(x){var w=px(x,'width');return w>=18&&w<=28&&Math.abs(w-px(x,'height'))<1&&absLeft(x,r)>px(r,'width')*.8})[0]}
  var on=null,off=null;rows.forEach(function(r){var m=mark(r);if(!m)return;r._m=m;r._on=/28, 35, 64|1c2340|url\(/i.test(m.style.background)||!!m.querySelector('i,div');if(r._on&&!on)on=m.cloneNode(true);if(!r._on&&!off)off=m.cloneNode(true)});
  if(!on||!off)return;var cnt=findP(P.scr,/^\d명 선택$/);
  rows.forEach(function(r){if(!r._m)return;r.setAttribute('data-act','1');r._still=1;r._act=function(){r._on=!r._on;var n=(r._on?on:off).cloneNode(true);n.style.left=r._m.style.left;n.style.top=r._m.style.top;r._m.parentNode.replaceChild(n,r._m);r._m=n;n.animate([{transform:'scale(.7)'},{transform:'scale(1)'}],{duration:180,easing:EASE});buzz(6);
    if(cnt){cnt.style.width='max-content';var w0=mw(cnt);setText(cnt,rows.filter(function(x){return x._on}).length+'명 선택');var d=mw(cnt)-w0;if(d&&px(cnt,'left')>200)cnt.style.left=(px(cnt,'left')-d)+'px'}}});
};

/* ───── 신청·등록·전환한 결과를 잔액과 목록에 반영 ───── */
/* 목록 화면(LIVE)은 상태가 바뀐 뒤 돌아오면 새로 그림. 입력을 마친 화면은 stale=1로 비움 */
'P-031 P-037 P-041 P-044 P-046 P-050 P-053 P-057 P-067 P-073 P-089 P-106 P-108 P-113 P-114 P-120 P-121 P-122 P-123 P-124 P-129 P-171'.split(' ').forEach(function(i){LIVE[i]=1});
function more(id,fn){var f=SCR[id];SCR[id]=function(P){f&&f(P);fn(P)}}
/* 화면 글자를 최종 모습으로 만든 뒤 고치기 시작 */
function settle(P){if(!P.tp)tokenize(P);hydrate(P)}
function put(P,p,s,right){if(!p)return;if(P.tp)P.tp=P.tp.filter(function(o){return o.p!==p});if(right)setAt(p,s,true);else setText(p,s)}
/* 상태 연결만 끊음 */
function drop(P,p){if(P.tp)P.tp=P.tp.filter(function(o){return o.p!==p})}
/* 주변 배치를 건드리지 않고 글자만 바꿈 */
function lay(P,p,s,right){if(!p)return;drop(P,p);if(right)setAt(p,s,true);else p.textContent=s}
/* 배지: 글자 폭만큼 배지 폭을 맞추고, 같은 줄 오른쪽 요소를 함께 옮김. mid면 가운데 기준 */
function tag(p,s,mid){
  if(!p)return;var b=p.parentNode,w0=mw(p);p.style.width='max-content';p.textContent=s;var d=mw(p)-w0,r=px(b,'left')+px(b,'width'),y0=px(b,'top'),y1=y0+px(b,'height');b.style.width=(px(b,'width')+d)+'px';
  if(mid)b.style.left=(px(b,'left')-d/2)+'px';else [].forEach.call(b.parentNode.children,function(k){if(k!==b&&k.style&&px(k,'left')>=r-1&&px(k,'top')<y1&&px(k,'top')+px(k,'height')>y0)k.style.left=(px(k,'left')+d)+'px'});
}
function say(P,re,s,right){var p=findP(P.el,re);put(P,p,s,right);return p}
function act(e,fn){if(!e)return;$$('[data-go],[data-act]',e).forEach(function(x){x.removeAttribute('data-go');x.removeAttribute('data-act');x._act=null});e.removeAttribute('data-go');e.setAttribute('data-act','1');e.style.setProperty('--ps',.985);e._w=1;e._act=fn}
function up(e,w,h){while(e&&e.style&&(px(e,'width')<w||(h&&px(e,'height')<h)))e=e.parentNode;return e}
/* 숫자+단위 묶음: 오른쪽 끝을 그대로 두고 숫자만 바꿈 */
function amtBox(p,s){var b=p.parentNode,u=p.nextElementSibling,R=px(b,'left')+px(b,'width'),g=u?px(u,'left')-mw(p):0;p.style.width='max-content';p.textContent=s;var w=mw(p),W1=u?w+g+mw(u):w;if(u)u.style.left=(w+g)+'px';b.style.width=W1+'px';b.style.left=(R-W1)+'px';return b}
/* 숫자+단위 묶음: 왼쪽 기준 */
function numL(p,s){var u=p.nextElementSibling,g=u?px(u,'left')-mw(p):0;p.style.width='max-content';p.textContent=s;if(u)u.style.left=(mw(p)+g)+'px'}
function one(p,w){p.style.whiteSpace='nowrap';p.style.width=w+'px';p.style.overflow='hidden';p.style.textOverflow='ellipsis';p.style.paddingBottom='3px'}
/* 줄 하나를 본떠 목록 맨 위에 넣음 */
function insTop(src,ref,pitch){
  ref=ref||src;var par=ref.parentNode,t=px(ref,'top'),c=src.cloneNode(true),ln=null;
  [c].concat($$('*',c)).forEach(function(x){['data-act','data-go','role','tabindex'].forEach(function(a){x.removeAttribute(a)})});
  if(Math.abs(pitch-px(src,'height')-1)<.6){ln=[].filter.call(par.children,function(k){return px(k,'height')===1})[0];ln=ln&&ln.cloneNode(true)}
  [].forEach.call(par.children,function(k){if(k.style&&px(k,'top')>=t-1)k.style.top=(px(k,'top')+pitch)+'px'});
  c.style.top=t+'px';par.insertBefore(c,par.firstChild);if(ln){ln.style.top=(t+px(src,'height'))+'px';par.appendChild(ln)}
  grow(par,pitch);return c;
}
/* 같은 화면을 새 상태로 다시 그림 */
function renew(T){
  var scr=D.importNode(cache[fileOf(T.id)],true),y=T.sc.scrollTop;splitOv(scr);var N=build(T.id,scr);N.ovBase=T.ovBase;
  if(T.el.parentNode===stage)stage.insertBefore(N.el,T.el);else stage.insertBefore(N.el,stage.firstChild);
  stopTimers(T);T.el.remove();mount(N);N.sc.scrollTop=y;return N;
}
function redraw(P){var T=top();if(T!==P||T.ov)return;stack[idx]=renew(P);shown(stack[idx])}
function staleAll(ids){stack.forEach(function(s){if(s&&!s.ov&&ids.indexOf(s.id)>=0)s.stale=1})}
/* 다음 화면이 뜨면 보여 줄 안내: 글자면 토스트, 객체면 완료 창 */
function notify(id,m){NOTE={id:id,m:m}}
function logTx(f,amt,o){S.log.unshift(Object.assign({f:f,amt:amt,at:nowStr(),to:'',after:S.bal},o||{}));S.log=S.log.slice(0,100);bump()}
function short(P,need){ask(P,{icon:'!',warn:1,title:'보유 머니가 부족합니다.',body:'보유 머니 '+fmt(S.bal)+'원 · 필요한 금액 '+fmt(need)+'원',ok:'충전하기',onOk:function(){setTimeout(function(){go('P-013')},320)}})}
function bigNum(P){return $$('p',P.scr).filter(function(p){return px(p,'fontSize')>=28&&/^[\d,]+$/.test(txt(p))})[0]}
/* 이름표 글자 바로 아래(또는 옆)에 있는 입력칸 */
function fldOf(P,label){var l=findP(P.scr,label);return l&&(l.parentNode.querySelector('.fld')||(l.parentNode.parentNode.querySelector('.fld')))}
function selOf(P,k){var g=$$('div',P.scr).filter(function(x){return x._seg})[k||0],r='';if(g)[].forEach.call(g.children,function(c){if(/28, 35, 64|1c2340|255, 197, 51|ffc533/i.test(c.style.background))r=txt(c)});return r}
function selChip(P,k,label){var g=$$('div',P.scr).filter(function(x){return x._seg})[k],keep=P.onSeg;if(!g)return;P.onSeg=function(){};[].forEach.call(g.children,function(c){if(txt(c)===label&&c._sel)c._sel()});P.onSeg=keep}
function need(P,f,msg){if(f){shake(f.parentNode);f.focus()}toast(msg);return false}
var ABG={'박':'#ffe08a','이':'#ffd0d8','김':'#dce4ff','최':'#e6dcff'};
function avBg(n){return n==='박준호'?'#c9ebdd':ABG[n.charAt(0)]||'#e3e8ff'}
function setAv(box,n){var p=box.querySelector('p');if(!p){box.innerHTML='';box.style.backgroundImage='none';p=mk('top:'+((px(box,'height')-14)/2)+'px;width:max-content;height:auto;font-size:14px;font-weight:600;line-height:1;letter-spacing:-.084px;color:#1c2340;white-space:pre','');box.appendChild(p)}box.style.background=avBg(n);p.textContent=n.charAt(0);p.style.left=((px(box,'width')-mw(p))/2)+'px'}
function wkOf(s){var m=/(\d{4})\.(\d\d)\.(\d\d)/.exec(s);return WK[new Date(+m[1],+m[2]-1,+m[3]).getDay()]}
function addDays(d,n){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);return x}
function ymd(x){return x.getFullYear()+'.'+p2(x.getMonth()+1)+'.'+p2(x.getDate())}
function dLeft(s){var m=/(\d{4})\.(\d\d)\.(\d\d)/.exec(s);return Math.round((new Date(+m[1],+m[2]-1,+m[3])-today0())/864e5)}
function dTxt(s){var n=dLeft(s);return n>0?'D-'+n:n===0?'D-DAY':'종료'}
/* 화면을 열기 직전: 어떤 줄을 눌렀는지 기억 */
function enter(id,P,t){
  if(id==='P-098')S.nt=txt(t);
  if(id==='P-187'&&t&&t.getAttribute('data-c3m'))C3P=t.getAttribute('data-c3m');
  /* 새 회원: 확인한 할 일은 목록에서 뺌 */
  if(S.nw&&P.id==='P-007'&&(id==='P-075'&&!S.gn||id==='P-119'&&!S.gc)){S[id==='P-075'?'gn':'gc']=1;bump()}
  if(id==='P-041'&&!/^P-(037|040|111)$/.test(P.id))S.mid='a';
  if(id==='P-046'&&!/^P-(044|045|046|047|048|114|115|116|155|167)$/.test(P.id))S.fid=0;
  if(id==='P-068'){var q=$$('p',t).map(txt);S.cp=P.id==='P-067'&&q.length>=6?{c:q[0],a:q[2],n:q[4],d:q[5]}:null}
  if(id==='P-105')S.rc=receipt(P);
  if(id==='P-117'&&P.id!=='P-050')S.cv=null;
}

/* ── 이용내역: 거래와 예시를 한 목록으로 만들고 칩·날짜·조회 조건을 함께 적용 ── */
var SIGN={att:1,evt:1,charge:1,send:-1,withdraw:-1,pay:-1,point:1,gift:-1,giftin:1,fund:-1,fundin:1,cele:-1,sav:-1,savin:1,meet:-1,meetin:1};
var KINDN={att:'출석 적립',evt:'이벤트 적립',charge:'머니 충전',send:'머니 송금',withdraw:'머니 출금',pay:'QR 결제',point:'포인트 전환',gift:'선물하기',giftin:'선물 받기',fund:'모금 참여',fundin:'모금 정산',cele:'경조사 보내기',sav:'적금 납입',savin:'적금 해지',meet:'약속금 보관',meetin:'약속금 반환',fx:'환전'};
var CHIPK={'충전':['charge'],'송금':['send','gift','cele'],'결제':['pay'],'환전':['fx']};
var TXIC={att:'fop52xi',evt:'fop52xi',charge:'f1d644s4',send:'f1itxp30',pay:'ic-store',withdraw:'fnbz32c',point:'fa1gr38',fx:'f1nxhde3',sav:'f8zaqir',savin:'f8zaqir',meet:'f16odk07',meetin:'f16odk07'};
/* 거래 한 건의 제목·설명·부호·그림 */
function txInfo(e){
  var s=e.f==='fx'?(e.m==='s'?1:-1):SIGN[e.f]||-1,t=(e.at||'').slice(-5),bk=BK[e.bank]||BK['하나은행'];
  var title=e.f==='send'?e.to||'송금':e.f==='fx'?e.c+' 환전':e.f==='pay'?'GS25 역삼점':/^(gift|giftin|cele)$/.test(e.f)?e.to:KINDN[e.f];
  var sub=(e.f==='charge'||e.f==='withdraw'?bk:e.f==='fx'?(e.m==='b'?'살 때':'팔 때'):e.f==='point'?e.to||'SSG MONEY':/^(fund|fundin|sav|savin|meet|meetin)$/.test(e.f)?e.to:KINDN[e.f])+' · '+t;
  return {title:title,sub:sub,s:s,t:t,ic:TXIC[e.f]||'f9yo9p5',unit:/^(point|att)$/.test(e.f)?'머니':'원'};
}
/* 가맹점 이름에 맞는 그림. 새 그림(ic-*)은 투명 바탕 webp */
var MCH=[[/GS25|^CU|편의점/,'ic-store'],[/스타벅스|카페/,'ic-coffee'],[/김밥|식당/,'ic-gimbap'],[/지하철/,'ic-subway'],[/버스/,'ic-bus'],[/택시/,'ic-taxi'],[/KTX/,'ic-ktx'],[/항공/,'ic-plane'],[/올리브영/,'ic-cosmetic'],[/문고|서점/,'ic-books'],[/다이소/,'ic-basket'],[/크린토피아|세탁/,'ic-laundry'],[/우체국|택배/,'ic-parcel']];
function mchIc(n){for(var i=0;i<MCH.length;i++)if(MCH[i][0].test(n))return MCH[i][1];return 'f10ov6ec'}
function icU(k){return '../i/'+k+(k.indexOf('ic-')?'.png':'.webp')}
/* 거래 상세 위쪽의 큰 그림(84px). 작은 목록 그림을 늘리면 흐려져 큰 그림을 따로 씀 */
var HIC={send:'fcvxw3a',charge:'f784bse',withdraw:'fnbz32c',point:'f134l02m',fx:'f1nxhde3',att:'fmuluu3',evt:'fmuluu3',sav:'f8zaqir',savin:'f8zaqir',meet:'f19wvpip',meetin:'f19wvpip',fund:'f1swfkvw',fundin:'f1swfkvw',cele:'f1dj9dop'};
function heroIc(P,k){var i=P.scr.querySelector('[data-hic]');if(!i||!k)return;i.style.background='url('+icU(k)+') center/70% 70% no-repeat #f5f5f5';i.style.backgroundBlendMode='multiply'}
function icBg(k,z){return 'url('+icU(k)+') center/'+z+'px '+z+'px no-repeat #f5f5f5'}
/* 날짜별 묶음: 날짜가 바뀌는 자리에 구분선. 줄 12px 아래에 선, 선에서 24px 아래에 다음 날짜(12+1+24) */
var DGAP=37;
function dayLine(box,y){var l=mk('left:0;top:'+(y-25)+'px;width:328px;height:1px;background:#e8e8e8');l.setAttribute('data-dl','1');box.appendChild(l);return l}
SCR['P-069']=function(P){
  settle(P);$$('[data-dl]',P.scr).forEach(function(e){e.parentNode.removeChild(e)});
  var seg=$$('div',P.scr).filter(function(x){return x._seg})[0];if(!seg)return;var list=seg.parentNode;
  var gs=[].filter.call(list.children,function(c){return c!==seg&&c.querySelector('[data-go]')}).sort(function(a,b){return px(a,'top')-px(b,'top')}),x0=px(gs[0],'top'),base=[];
  gs.forEach(function(g){var m=/(\d+)월 (\d+)일/.exec(txt(g.children[0]));[].filter.call(g.children[1].children,function(r){return px(r,'height')>=60}).forEach(function(r){var q=$$('p',r).map(txt),n=num(q[2])*(q[2].charAt(0)==='-'?-1:1);
    base.push({day:'2026.'+p2(m[1])+'.'+p2(m[2]),t:(/\d\d:\d\d/.exec(q[1])||['00:00'])[0],el:r,q:q,n:n,k:/송금/.test(q[1])?'send':/충전/.test(q[0])?'charge':/결제/.test(q[1])?'pay':'etc',go:r.getAttribute('data-go')})})});
  if(S.nw&&S.joined)base.forEach(function(b){b.day=S.joined.slice(0,10);b.t=S.joined.slice(-5);b.q[1]='혜택 · '+b.t;$$('p',b.el)[1].textContent=b.q[1]});
  var by={};base.forEach(function(b){if(!by[b.k])by[b.k]=b.el});
  var gt=gs[0].cloneNode(false),ht=gs[0].children[0].cloneNode(true),bt=gs[0].children[1].cloneNode(false);gs.forEach(function(g){g.remove()});
  var ym=findP(P.scr,/^2026년 12월$/),chip='전체',day=null,made=[],last='';
  var emp=mk('left:0;top:'+(x0+48)+'px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1','해당하는 내역이 없습니다.');
  function rowsAll(){
    return (S.log||[]).map(function(e){
      var x=txInfo(e),s=x.s,t=x.t;
      return {day:(e.at||'').slice(0,10),t:t,k:e.f,n:s*e.amt,title:x.title,sub:x.sub,e:e,ic:S.nw||/^(sav|meet|fund|gift|cele)/.test(e.f)?x.ic:'',src:by[e.f==='withdraw'||e.f==='charge'||e.f==='fx'||/in$/.test(e.f)?'charge':/^(point|att)$/.test(e.f)?'etc':e.f==='pay'?'pay':'send']||by.etc,unit:x.unit}}).concat(base);
  }
  function shownRows(){
    var a=rowsAll().map(function(r,i){r.i=i;return r}).filter(function(r){
      if(chip!=='전체'&&(CHIPK[chip]||[]).indexOf(r.k)<0)return false;
      if(day)return r.day===day;
      if(!Q)return true;
      return r.day>=Q.from&&r.day<=Q.to&&(Q.kind==='전체'||(Q.kind==='입금')===(r.n>0));
    });
    var o=Q&&!day&&Q.sort==='과거순'?-1:1;
    return a.sort(function(a,b){var x=a.day+a.t,y=b.day+b.t;return x===y?(a.i-b.i)*o:(x<y?1:-1)*o});
  }
  function open(r){
    if(r.go){if(r.k==='charge')S.dt=detail(r,r.q[0],'하나은행 3107','160,050원');else S.dt=null;go(r.go);return}
    if(r.k==='point'){go('P-106');return}
    if(r.k==='fx'){S.fxw=r.e.c;save();go('P-104');return}
    if(r.k==='send'){S.dt={send:1,e:r.e};go('P-022');return}
    S.dt=detail(r,r.title,r.k==='charge'||r.k==='withdraw'?BK[r.e.bank]||BK['하나은행']:r.e.to||r.title,r.e.after==null?'':fmt(r.e.after)+'원');go('P-071');
  }
  function detail(r,title,who,after){var L=r.k==='charge'?'출금 계좌':r.k==='withdraw'?'입금 계좌':r.k==='pay'?'가맹점':/^(gift|cele)$/.test(r.k)?'받는 사람':r.k==='giftin'?'보낸 사람':'내용';
    return {ic:r.k==='pay'?mchIc(title):HIC[r.k]||'f14ya67p',title:title,n:r.n,at:r.day+' '+r.t,ok:(KINDN[r.k]||'거래').split(' ').pop()+' 완료',rows:[['구분',KINDN[r.k]],[L,who],['거래 일시',r.day+' '+r.t],['수수료','0원'],['거래 후 보유 머니',after||'-']]}}
  function render(){
    made.forEach(function(g){g.remove()});made=[];emp.remove();
    var R=shownRows(),y=x0,cur=null,box=null,k=0;
    R.forEach(function(r){
      if(cur!==r.day){cur=r.day;var g=gt.cloneNode(false),h=ht.cloneNode(true),m=r.day.split('.');box=bt.cloneNode(false);k=0;
        h.textContent=m[0]+'년 '+(+m[1])+'월 '+(+m[2])+'일 ('+wkOf(r.day)+')'+(r.day===dayKey()?' · 오늘':'');g.appendChild(h);g.appendChild(box);list.appendChild(g);made.push(g)}
      var row=(r.el||r.src).cloneNode(true),g1=box.parentNode;row.style.top=(k++*68)+'px';box.appendChild(row);box.style.height=(k*68)+'px';g1.style.height=(22+k*68)+'px';
      if(!r.el){var ps=$$('p',row);ps[0].textContent=r.title;ps[1].textContent=r.sub;if(r.ic){var ni=$$('i,div',row).filter(function(x){return /\/i\//.test(bgUrl(x))})[0];if(ni){ni.style.background=icBg(r.ic,32);ni.style.backgroundBlendMode='multiply'}}else if(r.k==='fx'){var fi=$$('i,div',row).filter(function(x){return /\/i\//.test(bgUrl(x))})[0];if(fi)fi.style.background='url(../i/f1nxhde3.png) center/100% 100% no-repeat'}
        if(ps[3])ps[3].textContent=r.unit;var b=amtBox(ps[2],(r.n>0?'+':'-')+fmt(Math.abs(r.n))),w=px(b,'left')-64;[ps[0],ps[1]].forEach(function(p){one(p,w)});ps[0].parentNode.style.width=w+'px'}
      act(row,function(){open(r)});
      row.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:260,easing:EASE});
    });
    made.slice().forEach(function(g,i){if(i)made.push(dayLine(list,y));g.style.top=y+'px';y+=px(g,'height')+DGAP});
    if(!R.length){list.appendChild(emp);y=x0+120+DGAP}
    grow(list,y-DGAP-px(list,'height'));P.sc.scrollTop=Math.min(P.sc.scrollTop,Math.max(0,P.sc.scrollHeight-P.sc.clientHeight));return R.length;
  }
  function head(){put(P,ym,day?(+day.slice(0,4))+'년 '+(+day.slice(5,7))+'월 '+(+day.slice(8))+'일':Q?Q.from.slice(2)+' ~ '+Q.to.slice(2):'2026년 12월')}
  if(ym){var hb=ym.parentNode;act(hb,function(){openSheet(P,'P-162',function(d){var c=calYM();day=c[0]+'.'+p2(c[1])+'.'+p2(d);head();render();toast(c[0]+'년 '+c[1]+'월 '+d+'일 내역입니다. 칩을 누르면 전체 기간으로 돌아갑니다.')})});hb.style.setProperty('--ps',.97)}
  P.onSeg=function(l){chip=l;if(day){day=null;head()}render()};
  P.onShow=function(){
    var key=(S.log||[]).length+'|'+((S.log||[])[0]||{}).at+'|'+JSON.stringify(Q);if(key===last)return;
    var fresh1=last&&P.q!==Q;if(chip!=='전체'){chip='전체';selChip(P,0,'전체')}last=key;P.q=Q;day=null;head();var n=render();
    if(QN){QN=0;later(P,function(){toast(Q?(Q.kind==='전체'?'전체':Q.kind)+' · '+Q.sort+' '+n+'건을 조회했습니다.':'전체 내역을 조회했습니다.')},300)}
  };
};
/* 조회 조건 */
SCR['P-070']=function(P){
  var ds=$$('p',P.scr).filter(function(p){return /^\d{4}\.\d\d\.\d\d$/.test(txt(p))}),end=ymd(new Date(Math.max(today0(),new Date(2026,11,21))));if(ds.length<2)return;
  function back(m){var a=end.split('.'),x=new Date(+a[0],+a[1]-1-m,+a[2]);return ymd(x)}
  function range(l){var m={'1개월':1,'3개월':3,'6개월':6}[l];if(m){setText(ds[0],back(m));setText(ds[1],end)}}
  P.onSeg=function(l,i,g){var gi=$$('div',P.scr).filter(function(x){return x._seg}).indexOf(g);if(gi===0){range(l);if(l==='직접 입력')toast('시작일과 종료일을 눌러 선택해 주세요.')}};
  ds.forEach(function(p){var b=p.parentNode,f=b._act;b._act=function(){f();selChip(P,0,'직접 입력')}});
  if(Q){selChip(P,0,Q.per);selChip(P,1,Q.kind);selChip(P,2,Q.sort);setText(ds[0],Q.from);setText(ds[1],Q.to)}else range('1개월');
  var rs=findP(P.el,/^초기화$/);act(up(rs.parentNode,60,44),function(){selChip(P,0,'1개월');selChip(P,1,'전체');selChip(P,2,'최신순');range('1개월');toast('조회 조건을 초기화했습니다.')});
  P.before=function(id){if(id!=='P-069')return;var a=txt(ds[0]),b=txt(ds[1]);if(a>b){shake(ds[0].parentNode.parentNode);toast('시작일이 종료일보다 늦습니다.');return false}
    var n={per:selOf(P,0),kind:selOf(P,1),sort:selOf(P,2),from:a,to:b};Q=n.per==='1개월'&&n.kind==='전체'&&n.sort==='최신순'?null:n;QN=1};
};
/* 거래 상세: 누른 거래의 내용으로 */
var S071=SCR['P-071'];
SCR['P-071']=function(P){
  var x=S.dt;if(!x||!x.rows){S071(P);return}S.dt=null;settle(P);
  heroIc(P,x.ic);
  say(P,/^결제 완료$/,x.ok);var a=findP(P.scr,/^-5,600$/),lab=findP(P.scr,/^구분$/),rows=[].slice.call(lab.parentNode.parentNode.children).filter(function(r){return r.querySelector('p')});
  put(P,findP(P.scr,/^GS25 역삼점$/),x.title);put(P,a,(x.n>0?'+':'-')+fmt(Math.abs(x.n)));
  rows.forEach(function(r,i){var p=$$('p',r),v=x.rows[i];if(!v)return;r.removeAttribute('data-go');r._w=1;var l=p[0],vp=p[1];l.style.width='max-content';lay(P,l,v[0]);var L=mw(l)+16;vp.style.left=L+'px';vp.style.width=(px(r,'width')-L)+'px';lay(P,vp,v[1]);vp.style.textAlign='right'});
  if(!/^결제/.test(x.ok)){say(P,/^결제 취소 문의$/,'거래 문의');say(P,/^결제 내역에 문제가/,'거래 내역에 문제가 있으시면 문의해 주세요.')}
};
more('P-022',function(P){
  var x=S.dt;S.dt=null;var to={name:'이서연',sub:'010-****-1234',ini:'이',bg:'#ffd0d8'},amt=30000;
  if(x&&x.send){var e=x.e;settle(P);to={name:e.to,sub:e.sub||'',ini:e.to.charAt(0),bg:e.bg||avBg(e.to)};amt=e.amt;
    $$('p',P.scr).forEach(function(p){var t=txt(p);if(t==='이서연')put(P,p,e.to);else if(t==='-30,000')put(P,p,'-'+fmt(e.amt));else if(t==='2026.12.20 18:02')put(P,p,e.at);else if(t==='130,050원'&&e.after!=null)put(P,p,fmt(e.after)+'원');else if(/^M2612200001$/.test(t))put(P,p,'M'+e.at.slice(2).replace(/\D/g,''))})}
  P.before=function(id){if(id==='P-019'){S.tx={flow:'send',amt:amt,to:to};save()}};
});
/* 확인증: 바로 앞 화면의 거래로 */
function receipt(P){
  if(P.id==='P-105')return S.rc;var v=function(re){var l=findP(P.scr,re),q=l&&$$('p',l.parentNode);return q&&q[1]?txt(q[1]):''},big=$$('p',P.scr).filter(function(p){return px(p,'fontSize')>=28&&/^[+\-]?[\d,]+$/.test(txt(p))})[0],at=findP(P.scr,/^\d{4}\.\d\d\.\d\d \d\d:\d\d$/);
  if(!big)return null;var lab=findP(P.scr,/^(받는 사람|가맹점|출금 계좌|입금 계좌|보낸 사람|내용)$/),kind=v(/^구분$/)||(P.flow==='send'||P.id==='P-021'?'머니 송금':'');
  return {amt:num(txt(big)),kind:kind,lab:lab?txt(lab):'',who:lab?v(new RegExp('^'+txt(lab)+'$')):P.flow==='send'&&S.tx&&S.tx.to?S.tx.to.name:'',at:at?txt(at):'',no:v(/^거래 번호$/)};
}
SCR['P-105']=function(P){
  var r=S.rc;if(!r||!r.kind)return;settle(P);var no=r.no||(r.at?'M'+r.at.slice(2).replace(/\D/g,''):'M2612200001');
  $$('p',P.scr).forEach(function(p){var t=txt(p);if(t==='머니 송금 확인증')put(P,p,r.kind+' 확인증');else if(/^거래 번호/.test(t))put(P,p,'거래 번호 '+no);else if(t==='30,000')put(P,p,fmt(r.amt));else if(t==='30,000원')lay(P,p,fmt(r.amt)+'원',true);else if(t==='이서연'&&r.who)lay(P,p,r.who,true);else if(t==='2026.12.20 18:02'&&r.at)lay(P,p,r.at,true);else if(t==='받는 사람'&&r.lab)lay(P,p,r.lab);else if(t==='보낸 사람'&&r.lab!=='받는 사람')lay(P,p,'이용자')});
};

/* ── 포인트 전환: 제휴사별 잔액 ── */
var PT={S:{n:'SSG MONEY',h:12000,img:'../i/ptn-s.png'},N:{n:'NPAY 포인트',h:3400,img:'../i/ptn-n.png'},K:{n:'대한항공 마일리지',h:800,img:'../i/ptn-k.png'}};
function ptBg(k){return 'url('+PT[k].img+') center/cover no-repeat'}
function ptk(){return PT[S.ptk]?S.ptk:'S'}
function ptHave(k){return S.pts&&S.pts[k]!=null?S.pts[k]:S.nw?0:PT[k].h}
function savSum(){var v=prod('sav');return v?v.sum:0}
function ptSum(){return S.nw?Object.keys(PT).reduce(function(s,k){return s+ptHave(k)},0):23800-ptUsed()}
function ptUsed(){return Object.keys(PT).reduce(function(s,k){return s+PT[k].h-ptHave(k)},0)}
function ptU(k){return k==='K'?'마일':'P'}
SCR['P-031']=function(P){
  settle(P);Object.keys(PT).forEach(function(k){var p=findP(P.scr,new RegExp('^'+PT[k].n+'$'));if(!p)return;var v=$$('p',p.parentNode).filter(function(x){return /^[\d,]+$/.test(txt(x))})[0];if(v&&num(txt(v))!==ptHave(k)){drop(P,v);numL(v,fmt(ptHave(k)))}act(up(p,320),function(){S.ptk=k;S.tx=null;save();go('P-032')})});
};
SCR['P-032']=function(P){
  function unit(){$$('p',P.scr).forEach(function(p){var t=txt(p);if(p._pu||t==='P'){p._pu=1;setText(p,ptU(ptk()))}else if(/^1(P|마일) = 1머니$/.test(t))setText(p,'1'+ptU(ptk())+' = 1머니')});var c=ltr&&ltr.parentNode;if(c)c.style.background=ptBg(ptk());if(ltr)ltr.style.left=((px(c,'width')-mw(ltr))/2)+'px'}
  settle(P);var ltr=$$('p',P.scr).filter(function(p){return /^[SNK]$/.test(txt(p))&&px(p,'fontSize')===16})[0],card=ltr&&up(ltr.parentNode,320);
  act(card,function(){sheet(P,{title:'전환할 포인트를 선택해 주세요.',cur:PT[ptk()].n,items:Object.keys(PT).map(function(k){return {t:PT[k].n,s:'보유 '+fmt(ptHave(k))+ptU(k),ic:k,img:PT[k].img,k:k}}),onPick:function(it){S.ptk=it.k;S.tx=null;save();hydrate(P);unit();P.onShow()}})});
  var s0=P.onShow;P.onShow=function(){s0&&s0();hydrate(P);unit()};unit();
};
SCR['P-106']=function(P){
  settle(P);var L=(S.log||[]).filter(function(e){return e.f==='point'});if(!L.length)return;
  var rows=$$('p',P.scr).filter(function(p){return /^\d\d\.\d\d \d\d:\d\d$/.test(txt(p))}).map(function(p){return up(p,320)});
  var ref=rows[0];L.slice().reverse().forEach(function(e){var k=e.pk||'S',r=ref=insTop(k==='N'?rows[1]:rows[0],ref,69),q=$$('p',r);if(k==='K'){q[0].parentNode.style.background=ptBg('K');q[0].textContent='K'}setText(q[1],PT[k].n);q[2].textContent=e.at.slice(5);amtBox(q[3],'+'+fmt(e.amt))});
};

/* ── 선물하기 ── */
var SENT0=TABDATA['P-124'][1];
function sentGift(who,what,card,msg){S.sent=S.sent||[];S.sent.unshift({who:who,what:what,d:dayKey().slice(5),card:card,msg:msg||''});bump()}
more('P-062',function(P){
  P.before=function(id){
    if(id!=='P-124')return;var a=num(txt(bigNum(P)||{textContent:'0'})),nm=$$('p',P.scr).filter(function(p){return PEOPLE.some(function(x){return x.t===txt(p)})})[0],who=nm?txt(nm):'이서연',f=P.scr.querySelector('.fld'),card=Math.max(0,['감사','생일','응원'].indexOf($$('div',P.scr).filter(function(c){return c._sel&&/^(감사|생일|응원)$/.test(txt(c))&&/28, 35, 64|1c2340/i.test(c.style.background)}).map(txt)[0]));
    if(P._alt&&P._alt.c){toast('선물할 쿠폰을 선택해 주세요.');return false}
    if(a>S.bal){short(P,a);return false}
    ask(P,{title:who+' 님에게 머니를 선물하시겠습니까?',rows:[['선물 금액',fmt(a)+'원'],['선물 후 보유 머니',fmt(S.bal-a)+'원']],ok:'선물 보내기',onOk:function(){S.bal-=a;logTx('gift',a,{to:who});sentGift(who,'머니 '+fmt(a)+'원',card,f?f.value:'');P.stale=1;S.gtab=1;notify('P-124',who+' 님에게 '+fmt(a)+'원을 선물했습니다.');setTimeout(function(){go('P-124')},340)}});
    return false;
  };
});
var S124=SCR['P-124'];
SCR['P-124']=function(P){
  TABDATA['P-124'][1]=(S.sent||[]).map(function(g){return {from:1,t:[g.who+' 님에게 보낸 선물',g.what+' · '+g.d,'전달 완료']}}).concat(SENT0);
  S124(P);var s0=P.onShow;P.onShow=function(){s0&&s0();if(S.gtab){S.gtab=0;var g=P.el.querySelector('[data-tabs]');if(g&&g.children[1]._act)g.children[1]._act()}};
};

/* ── 금융상품: 가입·신청·해지 ── */
var PR0={sav:{d:5000,n:21,sum:105000,rate:4,from:'2026.12.01',end:'2027.11.30',seed:1},ins:{from:'2026.12.21',end:'2027.12.20',seed:1},card:{seed:1,k:'npay',no:'1234-****-****-5678',st:'사용 중',list:[{k:'npay',no:'1234-****-****-5678',st:'사용 중'},{k:'holo',no:'1234-****-****-3346',st:'사용 중',gl:1},{k:'kal',no:'1234-****-****-7781',st:'사용 중'}]}};
(function(){var g=Math.max(0,Math.round((today0()-new Date(2026,11,21))/864e5));PR0.sav.n+=g;PR0.sav.sum+=g*PR0.sav.d})();
function prod(k){return S.prod&&k in S.prod?S.prod[k]:S.nw?null:PR0[k]}
function setProd(k,v){S.prod=S.prod||{};S.prod[k]=v;bump()}
/* 보유 카드. 기존 회원은 네이버페이·글로벌·대한항공 3장(2026-12-23 사용자 요청). 맨 앞 카드의 값은 prod('card')에도 그대로 둠 */
function cards(){var x=prod('card');return x?(x.list||[x]):[]}
function ownCard(k){return cards().filter(function(c){return (c.k||'family')===k})[0]}
function setCards(L,quiet){var v=L.length?Object.assign({},L[0],{list:L}):null;if(quiet){S.prod=S.prod||{};S.prod.card=v;save()}else setProd('card',v)}
function editCard(k,o,quiet){setCards(cards().map(function(c){return (c.k||'family')===k?Object.assign({},c,o):c}),quiet)}
function prodN(){return ['sav','ins'].filter(prod).length+cards().length}
function yearEnd(){var t=today0();return ymd(new Date(t.getFullYear()+1,t.getMonth(),t.getDate()-1))}
function toProducts(P,m){P.hold=1;notify('P-120',m);setTimeout(function(){go('P-120',{replace:true})},340)}
more('P-057',function(P){settle(P);say(P,/^내 가입 상품 \d개$/,'내 가입 상품 '+prodN()+'개')});
more('P-059',function(P){
  P.onSeg=function(l,i,g){chipDefault(P,l,g);var d=num(l),s=d*365,it=Math.floor(d*365*.045/2/1000)*1000,q=$$('p',P.scr),e=q.filter(function(p){return px(p,'fontSize')===28})[0],a=findP(P.scr,/^납입 원금$/),b=findP(P.scr,/^이자 \(세전\)$/);
    if(e)numL(e,fmt(s+it));if(a)setAt($$('p',a.parentNode)[1],fmt(s)+'원',true);if(b)setAt($$('p',b.parentNode)[1],fmt(it)+'원',true)};
  P.before=function(id){
    if(id!=='P-120')return;if(prod('sav')){go('P-157');return false}
    var d=num(txt(bigNum(P)));if(d>S.bal){short(P,d);return false}
    S.bal-=d;setProd('sav',{d:d,n:1,sum:d,rate:3.5,from:dayKey(),end:yearEnd()});logTx('sav',d,{to:'매일모아 적금'});P.stale=1;
    notify('P-120',{title:'적금 가입이 완료되었습니다.',body:'첫 납입금이 보유 머니에서 이체되었습니다.',rows:[['상품','매일모아 적금'],['하루 납입 금액',fmt(d)+'원'],['만기일',yearEnd()],['보유 머니',fmt(S.bal)+'원']]});
  };
});
more('P-061',function(P){P.before=function(id){
  if(id!=='P-123')return;var h=prod('ins');if(h){ask(P,{icon:'!',title:'이미 가입하신 보험입니다.',body:h.end+'까지 보장됩니다.',ok:'내 보험 보기',onOk:function(){setTimeout(function(){go('P-123')},320)}});return false}
  setProd('ins',{from:dayKey(),end:yearEnd()});P.stale=1;notify('P-123',{title:'보험 가입이 완료되었습니다.',rows:[['상품','착오송금 안심 보험'],['보장 기간',dayKey()+' ~ '+yearEnd()],['월 보험료','990원']]});
}});
['P-060','P-158'].forEach(function(id0){more(id0,function(P){
  /* 카드 전용 화면에서 골라 온 카드부터 보여 줌 */
  {var cr=P.scr.querySelector('.car'),ci=C3N.indexOf(c3of(C3A||'family'));C3A=null;if(cr)cr._go(ci)}
  P.before=function(id){
    if(id!=='P-120')return;if(ownCard(P.c3)){ownMsg();return false}
    var f=P.scr.querySelector('.fld');if(!f||f.value.trim().length<5)return need(P,f,'배송지를 입력해 주세요.');
    var c=c3of(P.c3)[1],no='5210-****-****-'+(3907+cards().length*137);setCards(cards().concat([{no:no,st:'배송 중',k:P.c3}]));P.stale=1;
    notify('P-120',{title:'카드 신청이 완료되었습니다.',body:'영업일 기준 3~5일 안에 배송됩니다.',rows:[['카드',c],['카드 번호',no],['배송지',f.value.trim()]]});
  }})});
SCR['P-120']=function(P){
  settle(P);var c={sav:findP(P.scr,/^매일모아 적금$/),ins:findP(P.scr,/^착오송금 안심 보험$/),card:findP(P.scr,/^머니 체크카드$/)},y=0,box=null,cnt=findP(P.scr,/^가입 중인 상품$/).nextElementSibling;
  Object.keys(c).forEach(function(k){
    var r=c[k];while(r&&px(r,'width')!==328)r=r.parentNode;c[k]=r;box=r.parentNode;var x=prod(k);if(!x){r.remove();return}
    if(k==='card'){var cl=cards(),r0=r.cloneNode(true);cl.forEach(function(cd,n){var q=n?box.appendChild(r0.cloneNode(true)):r,g=q.querySelector('[data-go]');g&&g.removeAttribute('data-go');put(P,findP(q,/^머니 체크카드$/),cardOf(cd)[1]);
        var np=findP(q,/^\d{4}-/),sp=findP(q,/^사용 중$/);if(np)np.textContent=cd.no;if(sp){put(P,sp,cd.st);var sb=sp.parentNode;sb.style.width=(mw(sp)+16)+'px';sb.style.left=(mw(findP(q,/체크카드$/))+8)+'px';if(cd.st!=='사용 중'){sb.style.background='#fff4cc';sp.style.color='#8a6100'}}
        var ci=q.querySelector('i'),cc=cardOf(cd);ci.style.background='linear-gradient(160deg,#'+cc[3]+' 0%,#'+cc[4]+' 100%)';ci.style.borderRadius='14px';ci.appendChild(mk('left:12px;top:5px;width:24px;height:38px;border-radius:3px;box-shadow:1px 2px 4px rgba(28,35,64,.24);background:url(../i/c3/'+cc[0]+'.webp) center/100% 100% no-repeat'+(cc[0]==='holo'?',linear-gradient(140deg,#f4c3ee,#c3c4ff 30%,#b4ecec 52%,#d6f2bd 72%,#f8cfe2)':'')));
        q.style.top=y+'px';y+=px(q,'height')+12;$$('div',q).forEach(function(d){if(px(d,'height')===18&&px(d,'width')===142)d.style.width='222px'});act(q,function(){C3M=cd.k||'family';go('P-122')})});return}
    if(!x.seed||x.n>21){var set=function(re,s,rt){var p=findP(r,re);if(p)put(P,p,s,rt)};
      if(k==='sav'){set(/^납입 \d+회/,'납입 '+x.n+'회 · '+fmt(x.sum)+'원');set(/^\d+회 \/ 365회$/,x.n+'회 / 365회');set(/^만기 /,'만기 '+x.end,true);set(/^연 /,'연 '+x.rate.toFixed(1)+'%',true);$$('div',r).forEach(function(b){if(px(b,'height')===8&&!b.children.length)b.style.width=Math.max(8,294*x.n/365)+'px'})}
      if(k==='ins')set(/까지$/,x.end+'까지');}
    r.style.top=y+'px';y+=px(r,'height')+12;
  });
  numL(cnt,''+prodN());
  if(!y){box.appendChild(mk('left:0;top:56px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1','가입 중인 상품이 없습니다.'));y=140}
  grow(box,y-12-px(box,'height'));
};
/* 적금 납입 달력: 월을 누르면 가입한 달부터 만기 달까지 고름. 날짜 칸은 처음 그림의 칸을 본떠 다시 그림 */
function savCal(P,x){
  var t=findP(P.scr,/^2026년 12월$/);if(!t)return;var bx=t.parentNode,ic=bx.querySelector('i'),R=px(ic,'left')-2,cs={};$$('p',P.scr).forEach(function(p){var s=txt(p);if(/^\d{1,2}$/.test(s)&&px(p.parentNode,'width')===34)cs[+s]=p});if(!cs[1]||!cs[31])return;
  var sty=function(p){return [p.parentNode.style.background,p.style.color,p.style.fontWeight]},paid=sty(cs[1]),now=sty(cs[21]),none=sty(cs[31]),cell=function(p){var c=p;while(c.parentNode.children.length<7)c=c.parentNode;return c};
  var c1=cell(cs[1]),G=c1.parentNode.parentNode,row1=c1.parentNode,row2=cell(cs[8]).parentNode,dx=absLeft(cell(cs[2]),G)-absLeft(c1,G),dy=px(row2,'top')-px(row1,'top'),x0=absLeft(c1,G)-2*dx,y0=px(row1,'top'),rows=[row1];
  for(var k=8;k<=31;k++){var r=cell(cs[k]).parentNode;if(rows.indexOf(r)<0)rows.push(r)}
  var pf=x.from.split('.').map(Number),pe=x.end.split('.').map(Number),a0=new Date(pf[0],pf[1]-1,pf[2]),e0=new Date(pe[0],pe[1]-1,pe[2]),cur=[2026,12],layer=null,extra=0;
  function draw(y,m){
    cur=[y,m];setText(t,y+'년 '+m+'월');t.style.width='max-content';t.style.left=(R-mw(t))+'px';ic.style.left=(R+2)+'px';if(layer){layer.remove();layer=null}if(extra){grow(G,-extra);extra=0}
    var home=y===2026&&m===12;rows.forEach(function(r){r.style.display=home?'':'none'});if(home)return;
    var f=new Date(y,m-1,1).getDay(),n=new Date(y,m,0).getDate(),T=today0(),nr=Math.ceil((f+n)/7);layer=el('div');layer.style.cssText='left:0;top:0;width:'+px(G,'width')+'px;height:'+(y0+nr*dy)+'px';G.appendChild(layer);
    for(var d=1;d<=n;d++){var c=c1.cloneNode(true),p=c.querySelector('p'),D=new Date(y,m-1,d),z=D<a0||D>e0||D>T?none:+D===+T?now:paid,q=f+d-1;c.style.left=(x0+q%7*dx)+'px';c.style.top=(y0+Math.floor(q/7)*dy)+'px';layer.appendChild(c);p.textContent=d;p.parentNode.style.background=z[0];p.style.color=D>e0?'#a8adb3':z[1];p.style.fontWeight=z[2];p.style.left=((px(p.parentNode,'width')-mw(p))/2)+'px'}
    if(nr!==rows.length){extra=(nr-rows.length)*dy;grow(G,extra)}
    layer.animate([{opacity:0},{opacity:1}],{duration:RM?1:180});
  }
  var h=el('div');h.style.cssText='left:-10px;top:-10px;width:'+(px(bx,'width')+20)+'px;height:40px';bx.style.overflow='visible';bx.appendChild(h);h.setAttribute('data-act','1');h.setAttribute('aria-label','조회할 달 선택');
  h._act=function(){var L=[],q=pf[0]*12+pf[1],z=pe[0]*12+pe[1];for(;q<=z;q++){var y=Math.floor((q-1)/12),m=q-y*12;L.push({t:y+'년 '+m+'월',y:y,m:m})}
    sheet(P,{title:'조회할 달을 선택해 주세요.',cols:3,items:L,cur:L.map(function(i){return i.y*12+i.m}).indexOf(cur[0]*12+cur[1]),onPick:function(i){draw(i.y,i.m)}})};
}
SCR['P-121']=function(P){
  var x=prod('sav');settle(P);if(!x)return;
  savCal(P,x);
  var plan=function(){return savPlan(x)+' (세전)'};
  if(!x.seed||x.d!==5000)say(P,/원 \(세전\)$/,plan(),true);
  if(x.seed&&x.n>21){
    /* 예시 적금도 오늘 날짜까지 납입한 것으로 표시 */
    put(P,bigNum(P),fmt(x.sum));say(P,/^21회 \/ 365회$/,x.n+'회 / 365회',true);
    var dc={};$$('p',P.scr).forEach(function(p){var t=txt(p);if(/^\d{1,2}$/.test(t)&&px(p.parentNode,'width')===34)dc[+t]=p});
    if(dc[20]&&dc[21]){var sty=function(p){return [p.parentNode.style.background,p.style.color,p.style.fontWeight]},use=function(p,z){p.parentNode.style.background=z[0];p.style.color=z[1];p.style.fontWeight=z[2]},paid=sty(dc[20]),now=sty(dc[21]);for(var dd=21;dd<=Math.min(31,x.n);dd++)use(dc[dd],dd===x.n?now:paid)}
  }
  if(!x.seed){
    var b=bigNum(P);put(P,b,fmt(x.sum));say(P,/^21회 \/ 365회$/,x.n+'회 / 365회',true);say(P,/^연 4\.0%$/,'연 '+x.rate.toFixed(1)+'%');say(P,/^우대 0\.5%p 적용 중$/,'우대 조건을 충족하면 최대 연 4.5%');var e=say(P,/^2027\.11\.30$/,x.end);
    $$('div',P.scr).forEach(function(k){if(px(k,'height')===8&&!k.children.length&&px(k,'width')<40&&px(k,'width')>10)k.style.width='8px'});
    var cs={};$$('p',P.scr).forEach(function(p){var t=txt(p);if(/^\d{1,2}$/.test(t)&&px(p.parentNode,'width')===34)cs[+t]=p});var td=+x.from.slice(8),onP=cs[21],on={bg:onP.parentNode.style.background,c:onP.style.color,w:onP.style.fontWeight};
    for(var d=1;d<=22;d++){var k=d;while(k<23)k+=7;if(cs[d]&&cs[k]){cs[d].parentNode.style.background='';cs[d].style.color=cs[k].style.color;cs[d].style.fontWeight=cs[k].style.fontWeight}}
    if(cs[td]&&/^2026\.12/.test(x.from)){cs[td].parentNode.style.background=on.bg;cs[td].style.color=on.c;cs[td].style.fontWeight=on.w}
  }
};
WIRE['P-121']=[[/^중도 해지$/,function(P){var x=prod('sav');if(!x)return;var it=Math.floor(x.sum*.005*30/365),t=x.sum+it;
  ask(P,{icon:'!',warn:1,title:'적금을 중도 해지하시겠습니까?',body:'만기 전에 해지하면 약정 금리 대신 중도 해지 금리가 적용됩니다.',rows:[['납입 원금',fmt(x.sum)+'원'],['중도 해지 이자 (연 0.5%)',fmt(it)+'원'],['받으실 금액',fmt(t)+'원']],ok:'해지하기',onOk:function(){S.bal+=t;setProd('sav',null);logTx('savin',t,{to:'매일모아 적금'});toProducts(P,'적금을 해지했습니다. '+fmt(t)+'원이 입금되었습니다.')}})}],
 [/^납입 금액 변경$/,function(P){var x=prod('sav');if(!x)return;sheet(P,{title:'하루 납입 금액을 선택해 주세요.',body:'변경한 금액은 다음 납입일부터 적용됩니다.',cur:fmt(x.d)+'원',items:['1,000원','3,000원','5,000원','10,000원','30,000원','50,000원'],onPick:function(it){setProd('sav',Object.assign({},x,{d:num(it)}));redraw(P);toast('하루 납입 금액을 '+it+'으로 변경했습니다.')}})}]];
SCR['P-123']=function(P){
  var x=prod('ins');settle(P);if(!x)return;
  if(!x.seed){say(P,/까지 보장됩니다\.$/,x.end+'까지 보장됩니다.');say(P,/^\d{4}\.\d\d\.\d\d ~ /,x.from+' ~ '+x.end)}
};
WIRE['P-123']=[[/^해지$/,function(P){ask(P,{icon:'!',warn:1,title:'안심 보험을 해지하시겠습니까?',body:'해지하면 그 즉시 보장이 종료되며, 이번 달 보험료는 환급되지 않습니다.',ok:'해지하기',onOk:function(){setProd('ins',null);toProducts(P,'착오송금 안심 보험을 해지했습니다.')}})}],
 [/^보험 증권 보기/,function(P){var x=prod('ins')||PR0.ins;ask(P,{title:'착오송금 안심 보험 증권',rows:[['증권 번호','PT-'+x.from.replace(/^(\d+)\.(\d+)\.(\d+)$/,'$1-$2$3')+'-048213'],['피보험자','박경환'],['보장 기간',x.from+' ~ '+x.end],['보장 한도','최대 100만 원'],['월 보험료','990원']],ok:'증권 내려받기',done:'보험 증권(PDF)을 내려받았습니다.'})}]];
/* 발급받은 카드. 예시와 예전에 저장된 카드(네이비·옐로)는 패밀리 체크카드로 보여 줌 */
function cardOf(x){return c3of(x&&x.k||'family')}
/* 카드 관리: 보유 카드를 옆으로 넘겨 보고, 카드마다 사용·해외 결제를 따로 켜고 끔 */
var C3M=null;
SCR['P-122']=function(P){
  settle(P);var L=cards(),car=P.scr.querySelector('.car'),nm=P.scr.querySelector('[data-c3n]'),no=P.scr.querySelector('[data-c3o]'),b=P.scr.querySelector('[data-c3st]'),p=b.querySelector('p'),D=P.scr.querySelector('[data-c3d]'),dt=D.firstElementChild,cur=0;
  if(!L.length)L=[PR0.card.list[0]];
  var t=car._cards,tr=t[0].parentNode;while(t.length<L.length){var e=t[0].cloneNode(true);e.style.left=(40+292*t.length)+'px';t.push(tr.appendChild(e))}tr.style.width=(320+292*t.length)+'px';
  t.forEach(function(e,i){if(L[i])c3tile(e,cardOf(L[i]));else e.style.display='none'});
  dt.textContent='';if(L.length>1)L.forEach(function(){dt.appendChild(el('i')).style.cssText='position:static;flex:none;width:8px;height:8px;border-radius:4px;background:#1c2340;transition:opacity .25s'});
  if(L.length<2){[].forEach.call(P.scr.children,function(c){if(px(c,'top')===479)c.style.top='455px'});D.parentNode.style.height='360px';P.scr.style.height=(px(P.scr,'height')-24)+'px'}
  var sw=['카드 사용','해외 결제 허용'].map(function(n,j){var r=findP(P.scr,new RegExp('^'+n+'$'));while(!r.querySelector('.sw'))r=r.parentNode;var i=r.querySelector('.sw'),f=j?'gl':'use';
    r._act=function(){var x=ownCard(P.c3)||L[cur],v=!on(x,f),o={};if(f==='use'&&x.st!=='사용 중'){toast(x.st==='재발급 중'?'재발급 중인 카드는 사용하실 수 없습니다.':'카드를 받으신 뒤 사용하실 수 있습니다.');return}o[f]=v?1:0;editCard(P.c3,o,1);i.classList.toggle('on',v);i.setAttribute('aria-checked',v);r.setAttribute('aria-checked',v);buzz(8)};return [r,i,f]});
  function on(x,f){return f==='use'?x.use!==0&&x.st==='사용 중':!!x.gl}
  P.onCar=function(i){cur=i;var x=ownCard(L[i].k||'family')||L[i],c=cardOf(x),ok=x.st==='사용 중';P.c3=c[0];C3M=c[0];nm.textContent=c[1];no.textContent=x.no;p.textContent=x.st;b.style.background=ok?'#e3f5ee':'#fff4cc';p.style.color=ok?'#0b6b4a':'#8a6100';
    [].forEach.call(dt.children,function(e,j){e.style.opacity=j===i?1:.24});sw.forEach(function(q){var v=on(x,q[2]);q[1].classList.toggle('on',v);if(q[0].hasAttribute('aria-checked'))q[0].setAttribute('aria-checked',v)})};
  var i0=0;L.forEach(function(x,i){if((x.k||'family')===C3M)i0=i});if(i0)car._go(i0);else P.onCar(0);
};
WIRE['P-122']=[[/^분실 신고·재발급/,function(P){var x=ownCard(P.c3)||PR0.card.list[0];if(x.st!=='사용 중'){toast(x.st==='재발급 중'?'이미 분실 신고가 접수되어 재발급 중입니다.':'카드를 받으신 뒤 신고하실 수 있습니다.');return}
  ask(P,{icon:'!',warn:1,title:'카드 분실 신고를 접수하시겠습니까?',body:'접수 즉시 카드 사용이 정지되며, 새 카드는 3~5 영업일 안에 배송됩니다.',rows:[['카드',cardOf(x)[1]+' '+x.no.slice(-4)],['재발급 수수료','무료'],['배송지','서울 강남구 테헤란로 152']],ok:'분실 신고',onOk:function(){editCard(P.c3,{st:'재발급 중',use:0})},done:'분실 신고가 접수되었습니다. 카드 사용이 정지되었습니다.'})}]];

/* ── 1:1 문의 ── */
SCR['P-078']=function(P){P.before=function(id){
  if(id!=='P-129')return;var t=fldOf(P,/^제목$/),b=P.scr.querySelector('textarea.fld');
  if(!t.value.trim())return need(P,t,'제목을 입력해 주세요.');if(!b.value.trim())return need(P,b,'문의 내용을 입력해 주세요.');
  S.qna=S.qna||[];S.qna.unshift({k:selOf(P,0)||'기타',t:t.value.trim(),d:dayKey()});bump();P.stale=1;notify('P-129','문의가 접수되었습니다. 영업일 기준 1일 안에 답변드립니다.');
}};
SCR['P-129']=function(P){
  settle(P);var src=up(findP(P.scr,/^계좌 추가가 되지 않습니다\.$/),320),first=[].slice.call(src.parentNode.children).sort(function(a,b){return px(a,'top')-px(b,'top')})[0];
  (S.qna||[]).slice().reverse().forEach(function(q){first=insTop(src,first,86);var p=$$('p',first);p[0].textContent=q.d+' · '+q.k;p[2].textContent=q.t;one(p[2],294)});
};

/* ── 공개 장부 모금 ── */
function funds(){if(!S.funds)S.funds=S.nw?[]:[{n:'동창회 송년 모임 회비',sum:320000,goal:400000,out:100000,c:16,seed:1,L:[]}];return S.funds}
function fund(){return funds()[S.fid||0]||funds()[0]}
function fundFill(P){if(!fund()){settle(P);return}
  var F=fund();settle(P);var pc=Math.round(F.sum/F.goal*100);
  $$('p',P.scr).forEach(function(p){var t=txt(p);
    if(t==='동창회 송년 모임 회비')put(P,p,F.n);
    else if(t==='320,000'){if(px(p,'fontSize')===16){drop(P,p);amtBox(p,fmt(F.sum))}else put(P,p,fmt(F.sum))}
    else if(/^목표 400,000원/.test(t))put(P,p,'목표 '+fmt(F.goal)+'원'+(/%/.test(t)?' · '+pc+'%':''),true);
    else if(t==='16명 참여')put(P,p,F.c+'명 참여');
    else if(/^모인 금액 320,000원/.test(t))put(P,p,'모인 금액 '+fmt(F.sum)+'원 · '+F.c+'명 참여');
    else if(/^(지출|남은 금액|참여)$/.test(t)&&P.id==='P-046'&&!p.closest('[data-tabs]')&&p.nextElementSibling){var v=p.nextElementSibling.querySelector('p');if(v){drop(P,v);numL(v,t==='지출'?fmt(F.out):t==='참여'?''+F.c:fmt(F.sum-F.out))}}
    else if(t==='−100,000')amtBox(p,'−'+fmt(F.out));else if(t==='220,000'&&P.id==='P-115')amtBox(p,fmt(F.sum-F.out));
    else if(/^참여자 16명에게/.test(t))put(P,p,'참여자 '+F.c+'명에게 같은 금액으로 반환됩니다.')});
  $$('div',P.scr).forEach(function(b){var t=b.parentNode;if(px(b,'height')===8&&!b.children.length&&px(t,'height')===8&&/^23[02]/.test(b.style.width))b.style.width=Math.max(pc?8:0,Math.min(1,F.sum/F.goal)*px(t,'width'))+'px'});
}
function fundRows(P,mask){
  var F=fund()||{L:[]},r0=up(findP(P.scr,/^(이서연|이\*연)$/),320),box=r0.parentNode,r2=up(findP(P.scr,/^장소 예약금$/),320),L=F.L;
  if(!F.seed){
    r0=r0.cloneNode(true);r2=r2.cloneNode(true);var ln=[].filter.call(box.children,function(k){return px(k,'height')===1})[0];ln=ln&&ln.cloneNode(true);[].slice.call(box.children).forEach(function(k){k.remove()});
    L.forEach(function(e,i){var r=(e.o?r2:r0).cloneNode(true);r.style.top=(i*69)+'px';box.appendChild(r);fill(r,e);if(ln&&i<L.length-1){var l=ln.cloneNode(true);l.style.top=(i*69+68)+'px';box.appendChild(l)}});
    if(!L.length)box.appendChild(mk('left:0;top:56px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1','아직 입금과 지출 내역이 없습니다.'));
    grow(box,Math.max(140,L.length*69-1)-px(box,'height'));
  }else{var ref=r0;L.slice().reverse().forEach(function(e){ref=insTop(e.o?r2:r0,ref,69);fill(ref,e)})}
  function fill(c,e){var q=$$('p',c),av=c.children[0];if(!e.o)setAv(av,e.n);var ps=q.filter(function(p){return !av.contains(p)});ps[0].textContent=mask&&!e.o?e.n.charAt(0)+'*'+e.n.slice(-1):e.n;ps[1].textContent=e.at.slice(5);var b=amtBox(ps[2],(e.o?'-':'+')+fmt(e.amt));one(ps[0],px(b,'left')-60);ps[0].parentNode.style.width=(px(b,'left')-60)+'px'}
}
SCR['P-046']=function(P){fundFill(P);fundRows(P)};
SCR['P-114']=function(P){fundFill(P);fundRows(P,1)};
SCR['P-047']=function(P){
  fundFill(P);var aft=findP(P.scr,/후 보유 머니$/),v=aft&&$$('p',aft.parentNode)[1];if(v)put(P,v,fmt(Math.max(0,S.bal-20000))+'원',true);
  P.before=function(id){if(id!=='P-046')return;var a=num(txt(bigNum(P))),f=P.scr.querySelector('.fld'),nm=f.value.trim();if(!nm)return need(P,f,'장부에 남길 이름을 입력해 주세요.');if(a>S.bal){short(P,a);return false}
    var F=fund();S.bal-=a;F.sum+=a;F.c++;F.L.unshift({n:nm,amt:a,at:nowStr()});logTx('fund',a,{to:F.n});P.stale=1;notify('P-046',fmt(a)+'원을 모금에 보냈습니다.')};
};
SCR['P-048']=SCR['P-155']=function(P){P.before=function(id){
  if(id!=='P-046')return;var n=fldOf(P,/^지출 내용$/),a=fldOf(P,/^금액$/),v=num(a.value),F=fund();
  if(!n.value.trim())return need(P,n,'지출 내용을 입력해 주세요.');if(!v)return need(P,a,'금액을 입력해 주세요.');
  if(P.id==='P-048'&&v>F.sum-F.out&&findP(P.scr,/^0 \/ 3$/)){S.xp={n:n.value.trim(),v:v};go('P-155',{replace:true});return false}
  if(v>F.sum-F.out)return need(P,a,'남은 금액 '+fmt(F.sum-F.out)+'원보다 많이 지출할 수 없습니다.');
  if(findP(P.scr,/^0 \/ 3$/)){shake(findP(P.scr,/^0 \/ 3$/).parentNode);toast('영수증 사진을 첨부해 주세요.');return false}
  F.out+=v;F.L.unshift({n:n.value.trim(),amt:v,at:nowStr(),o:1});bump();P.stale=1;notify('P-046','지출 '+fmt(v)+'원을 장부에 등록했습니다.');
}};
SCR['P-045']=function(P){P.before=function(id){
  if(id!=='P-046')return;var n=fldOf(P,/^모금 이름$/),g=fldOf(P,/^목표 금액$/),d=findP(P.scr,/^\d{4}\.\d\d\.\d\d ~ /);
  if(!n.value.trim())return need(P,n,'모금 이름을 입력해 주세요.');if(num(g.value)<1000)return need(P,g,'목표 금액을 1,000원 이상 입력해 주세요.');
  var x=txt(d).split(' ~ ');if(x[0]>x[1]){shake(d.parentNode);toast('종료일이 시작일보다 빠릅니다.');return false}
  funds().push({n:n.value.trim(),sum:0,goal:num(g.value),out:0,c:0,per:txt(d),L:[]});S.fid=S.funds.length-1;bump();P.stale=1;notify('P-046','모금을 만들었습니다. 링크를 공유해 참여를 받아 보세요.');
}};
SCR['P-044']=function(P){
  S.fid=0;fundFill(P);
  $$('[data-go="P-046"]',P.scr).forEach(function(e){act(up(e,320),function(){S.fid=0;go('P-046')})});
  var pet=findP(P.scr,/^반려동물 보호소 후원$/);if(pet)act(up(pet,320),function(){sheet(P,{title:'반려동물 보호소 후원',body:'누구나 참여하실 수 있는 공개 모금입니다.',rows:[['모인 금액','1,250,000원'],['참여','83명'],['장부','전체 공개']],items:[{t:'모금 신고',s:'허위 모금이 의심되면 알려 주세요.',mi:'flag'}],onPick:function(){setTimeout(function(){report('P-044','반려동물 보호소 후원')},340)}})});
};
var A44=ALT['P-044'][1];
ALT['P-044'][1]=function(){if(S.nw&&!funds().length)return emP('아직 만든 모금이 없습니다.');return funds().slice(S.nw?0:1).map(function(F){return hList([[F.n,'목표 '+fmt(F.goal)+'원 · 모인 금액 '+fmt(F.sum)+'원 ('+Math.round(F.sum/F.goal*100)+'%)','진행 중','장부 공개']])}).reverse().join('')+(S.nw?'':A44())};
SCR['P-115']=function(P){fundFill(P);P.before=function(id){
  if(id!=='P-046')return;var F=fund(),r=F.sum-F.out;if(r<=0){toast('정산할 금액이 없습니다.');return false}var me=!P.opts||!P.opts[0]||/만든 사람/.test(txt(P.opts[0].on));
  F.out+=r;F.L.unshift({n:me?'정산 지급':'참여자 반환',amt:r,at:nowStr(),o:1});if(me){S.bal+=r;logTx('fundin',r,{to:F.n})}else bump();notify('P-046',me?fmt(r)+'원이 보유 머니로 지급되었습니다.':'참여자에게 '+fmt(r)+'원을 나눠 반환했습니다.');
}};
/* 신고: 들어온 화면으로 돌아감. 같은 모금은 한 번만 */
function report(from,n){if((S.reps||[]).indexOf(n)>=0){toast('이미 신고하신 모금입니다. 확인이 끝나면 알려 드리겠습니다.');return}S.rep={f:from,n:n};go('P-116')}
SCR['P-116']=function(P){P.before=function(id){if(id!=='P-046')return;var b=P.scr.querySelector('textarea.fld'),r=S.rep||{f:'P-044',n:''};if(!b.value.trim())return need(P,b,'신고 내용을 입력해 주세요.');
  S.reps=(S.reps||[]).concat(r.n||[]);S.rep=null;bump();P.stale=1;notify(r.f,'신고가 접수되었습니다.');go(r.f);return false}};

/* ── 경조사 장부 ── */
var CE0=[{o:1,n:'김민지',k:'결혼',amt:100000,at:'2026.12.12'},{o:1,n:'최도윤',k:'부친상',amt:50000,at:'2026.11.28'},{o:0,n:'이서연',k:'돌잔치',amt:50000,at:'2026.10.03'},{o:0,n:'김민지',k:'집들이',amt:50000,at:'2025.05.10'}];
/* 경조사 종류에 맞는 그림(부친상 등은 봉투) */
var CEI={'결혼':'ic-rings','집들이':'ic-house','돌잔치':'f9yo9p5'};
function celes(){return (S.cele||[]).concat(S.nw?[]:CE0)}
var CEP={'결혼':'결혼을 진심으로 축하드립니다.','장례':'삼가 고인의 명복을 빕니다.','돌잔치':'첫돌을 진심으로 축하드립니다.','기타':'진심으로 마음을 전합니다.'};
SCR['P-050']=function(P){
  settle(P);var L=S.cele||[],one1=function(n,k){return up(findP(P.scr,new RegExp('^'+n+' '+k+'$')),320)},rs=[one1('김민지','결혼'),one1('최도윤','부친상'),one1('이서연','돌잔치')],first=rs[0];
  var bind=function(r,e){act(r,function(){S.cv=e;go(e.o?'P-053':'P-117')})};rs.forEach(function(r,i){bind(r,CE0[i])});
  L.slice().reverse().forEach(function(e){first=insTop(e.o?rs[0]:rs[2],first,69);var av=first.children[0],q;setAv(av,e.n);q=$$('p',first).filter(function(p){return !av.contains(p)});q[0].textContent=e.n+' '+e.k;q[2].textContent=e.at.slice(5);var b=amtBox(q[3],fmt(e.amt));one(q[0],px(b,'left')-60);bind(first,e)});
  [['보낸 금액',850000,9,1],['받은 금액',600000,7,0]].forEach(function(x){var M=L.filter(function(e){return !!e.o===!!x[3]&&/^2026/.test(e.at)}),l=findP(P.scr,new RegExp('^'+x[0]+'$')),q=$$('p',l.parentNode);numL(q[1],fmt(M.reduce(function(s,e){return s+e.amt},S.nw?0:x[1])));q[3].textContent=((S.nw?0:x[2])+M.length)+'건'});
};
SCR['P-053']=function(P){
  var e=S.cv,n=e?e.n:'김민지';settle(P);var L=celes().filter(function(x){return x.n===n}).sort(function(a,b){return a.at<b.at?1:-1}),sum=function(o){return L.reduce(function(s,x){return s+(!!x.o===!!o?x.amt:0)},0)};
  var nm=findP(P.scr,/^김민지$/),av=$$('div',P.scr).filter(function(d){return px(d,'width')===56&&d.querySelector('p')})[0];$$('p',P.el).forEach(function(p){if(txt(p)==='김민지')lay(P,p,n)});if(av&&n!=='김민지'){av.style.background=avBg(n);var ap=av.querySelector('p');ap.textContent=n.charAt(0);ap.style.left=((56-mw(ap))/2)+'px'}
  say(P,/^주고받은 기록 \d+건$/,'주고받은 기록 '+L.length+'건');[['내가 보낸 금액',1],['내가 받은 금액',0]].forEach(function(x){numL($$('p',findP(P.scr,new RegExp('^'+x[0]+'$')).parentNode)[1],fmt(sum(x[1])))});
  var ro=up(findP(P.scr,/^결혼$/),320),ri=up(findP(P.scr,/^집들이$/),320),box=ro.parentNode,ln=[].filter.call(box.children,function(k){return px(k,'height')===1})[0];ln=ln&&ln.cloneNode(true);[].slice.call(box.children).forEach(function(k){k.remove()});
  L.forEach(function(x,i){var r=(x.o?ro:ri).cloneNode(true),q=$$('p',r);r.style.top=(i*69)+'px';box.appendChild(r);var ci=r.querySelector('i');if(ci){ci.style.background=icBg(CEI[x.k]||'f1mptv6h',27);ci.style.backgroundBlendMode='multiply'}q[0].textContent=x.k;q[2].textContent=x.at;amtBox(q[3],fmt(x.amt));if(ln&&i<L.length-1){var l=ln.cloneNode(true);l.style.top=(i*69+68)+'px';box.appendChild(l)}});
  grow(box,Math.max(1,L.length)*69-1-px(box,'height'));P.before=function(id){if(id==='P-051')S.cn=n};
};
SCR['P-051']=function(P){
  settle(P);var to=fldOf(P,/^받는 사람$/),ms=fldOf(P,/^봉투 문구$/),card=findP(P.scr,/^결혼을 진심으로 축하드립니다\.$/);if(S.cn){to.value=S.cn;S.cn=null}
  var sync=function(){if(card)card.textContent=ms.value};ms.addEventListener('input',sync);
  P.onSeg=function(l,i,g){if(CEP[l]){ms.value=CEP[l];sync()}else chipDefault(P,l,g)};
  P.before=function(id){if(id!=='P-050')return;var a=num(txt(bigNum(P))),n=to.value.trim();if(!n)return need(P,to,'받는 사람을 입력해 주세요.');if(a>S.bal){short(P,a);return false}
    if(!PEOPLE.some(function(x){return x.t===n})&&!celes().some(function(x){return x.n===n})){S.pc={n:n,a:a,k:selOf(P,0)||'결혼'};go('P-156');return false}
    S.bal-=a;S.cele=S.cele||[];S.cele.unshift({o:1,n:n,k:selOf(P,0)||'결혼',amt:a,at:dayKey()});logTx('cele',a,{to:n});P.stale=1;notify('P-050',n+' 님에게 '+fmt(a)+'원을 보냈습니다.')};
};
SCR['P-052']=function(P){P.before=function(id){
  if(id!=='P-050')return;var n=fldOf(P,/^보낸 사람$/),a=fldOf(P,/^금액$/),d=findP(P.scr,/^\d{4}\.\d\d\.\d\d$/);if(!n.value.trim())return need(P,n,'보낸 사람을 입력해 주세요.');if(!num(a.value))return need(P,a,'금액을 입력해 주세요.');
  S.cele=S.cele||[];S.cele.unshift({o:0,n:n.value.trim(),k:selOf(P,0)||'결혼',amt:num(a.value),at:txt(d)});bump();P.stale=1;notify('P-050','받은 기록을 등록했습니다.');
}};
more('P-117',function(P){var e=S.cv;if(!e||e.o)return;settle(P);say(P,/님이 마음을 보냈습니다\.$/,e.n+' 님이 마음을 보냈습니다.');put(P,bigNum(P),fmt(e.amt));say(P,/ 드림$/,e.n+' 드림');var m={'결혼':'결혼을 진심으로 축하합니다.','장례':'삼가 고인의 명복을 빕니다.','기타':'진심으로 마음을 전합니다.'}[e.k];if(m)say(P,/^돌잔치를 축하합니다/,m)});
more('P-118',function(P){P.before=function(id){if(id==='P-050')notify('P-050','감사 인사를 보냈습니다.')}});

/* ── 약속 머니 ── */
var MT0=[{id:'a',n:'12/26(토) 저녁 7시 모임',w:'2026.12.26 (토) 19:00',p:'강남역 2번 출구',amt:10000,L:[['박경환 (나)',1],['이서연',1],['박준호',1],['김민지',0]]},{id:'b',n:'1/3(일) 신년 산행',w:'2027.01.03 (일) 08:00',p:'북한산우이역 2번 출구',amt:10000,L:[['박경환 (나)',1],['이서연',1],['박준호',1],['김민지',1],['최도윤',1],['정하늘',1]]}];
function meets(){if(!S.meets)S.meets=S.nw?[]:JSON.parse(JSON.stringify(MT0));return S.meets}
function meet(){return meets().filter(function(m){return m.id===(S.mid||'a')})[0]||MT0[0]}
function whenS(w){return w.slice(5).replace(' (','(')}
function dropMeet(m){S.meets=meets().filter(function(x){return x.id!==m.id})}
SCR['P-037']=function(P){
  settle(P);var A=up(findP(P.scr,/저녁 7시 모임$/),320),B=up(findP(P.scr,/신년 산행$/),320),box=A.parentNode,t0=px(A,'top'),pitch=px(B,'top')-t0,M=meets(),a=A.cloneNode(true),b=B.cloneNode(true),h0=px(box,'height');A.remove();B.remove();
  var plus=$$('p',b).filter(function(p){return /^\+\d$/.test(txt(p))})[0].parentNode;
  M.forEach(function(m,i){
    var n=dLeft(m.w),c=(n<=7?a:b).cloneNode(true),q=$$('p',c),av=q.filter(function(p){return px(p.parentNode,'width')===30})[0].parentNode,g=av.parentNode,tail=q[q.length-1],paid=m.L.filter(function(x){return x[1]}).length;
    c.style.top=(t0+i*pitch)+'px';box.appendChild(c);var dp=q[0];dp.style.width='max-content';var w0=mw(dp);dp.textContent=dTxt(m.w);dp.parentNode.style.width=(px(dp.parentNode,'width')+mw(dp)-w0)+'px';
    q[1].textContent=m.n;one(q[1],290);var full=m.id==='b'&&m.p===MT0[1].p?whenS(m.w):whenS(m.w)+' · '+m.p;q[2].textContent=full;
    av=av.cloneNode(true);[].slice.call(g.children).forEach(function(x){x.remove()});var show=m.L.slice(0,m.L.length>4?4:m.L.length);
    show.forEach(function(x,k){var e=av.cloneNode(true),p=e.querySelector('p');e.style.left=(k*22)+'px';e.style.background=avBg(x[0].replace(' (나)',''));p.textContent=x[0].charAt(0);g.appendChild(e)});
    if(m.L.length>4){var e=plus.cloneNode(true);e.style.left='88px';e.querySelector('p').textContent='+'+(m.L.length-4);g.appendChild(e)}
    g.style.width=((Math.min(5,m.L.length)-1)*22+30)+'px';tail.style.left=(px(g,'width')+10)+'px';tail.style.width=(290-px(g,'width')-10)+'px';tail.style.textAlign='right';tail.textContent='참여 '+m.L.length+'명 중 '+paid+'명 입금';
    act(c,function(){S.mid=m.id;save();go('P-041')});
  });
  if(!M.length)box.appendChild(mk('left:16px;top:'+(t0+72)+'px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1','진행 중인 약속이 없습니다.'));
  var H=t0+M.length*pitch+8;if(H>h0)grow(box,H-h0);
  say(P,/^진행 중 \d+$/,'진행 중 '+M.length);
};
SCR['P-041']=function(P){
  var m=meet();settle(P);var paid=m.L.filter(function(x){return x[1]}).length,N=m.L.length,w=whenS(m.w);
  var bd=findP(P.scr,/^(D-\d+|D-DAY|종료)$/);if(bd&&txt(bd)!==dTxt(m.w))tag(bd,dTxt(m.w));
  var tl=findP(P.scr,/^12\/26\(토\) 저녁 7시 모임$/),wl=findP(P.scr,/ · 강남역 2번 출구$/),pl=findP(P.scr,/^강남역 2번 출구$/);lay(P,tl,m.n);one(tl,288);lay(P,wl,w+' · '+m.p);one(wl,288);lay(P,pl,m.p);one(pl,220);
  put(P,findP(P.scr,/^30,000$/,28),fmt(m.amt*paid));lay(P,findP(P.scr,/^4명 중 3명 입금$/),N+'명 중 '+paid+'명 입금',true);
  $$('div',P.scr).forEach(function(b){if(px(b,'height')===8&&!b.children.length&&px(b,'width')===216)b.style.width=(288*paid/N)+'px'});
  put(P,findP(P.scr,/^참여자$/).nextElementSibling,''+N);
  if(m.id==='a'&&N===4&&m.amt===10000)return;
  var r1=up(findP(P.scr,/^박경환 \(나\)$/),320),r2=up(findP(P.scr,/^김민지$/),320),box=r1.parentNode,ln=[].filter.call(box.children,function(k){return px(k,'height')===1})[0].cloneNode(true);r1=r1.cloneNode(true);r2=r2.cloneNode(true);[].slice.call(box.children).forEach(function(k){k.remove()});
  m.L.forEach(function(x,i){var r=(x[1]?r1:r2).cloneNode(true);r.style.top=(i*65)+'px';box.appendChild(r);setAv(r.children[0],x[0].replace(' (나)',''));var q=$$('p',r);q[1].textContent=x[0];if(x[1])amtBox(q[3],fmt(m.amt));if(i<N-1){var l=ln.cloneNode(true);l.style.top=(i*65+64)+'px';box.appendChild(l)}});
  grow(box,N*65-1-px(box,'height'));
};
var S040=SCR['P-040'];
SCR['P-038']=function(P){P.before=function(id){
  if(id!=='P-039')return;var n=fldOf(P,/^약속 이름$/),ls=$$('p',P.scr),w=ls.filter(function(p){return /^\d{4}\.\d\d\.\d\d \(.\) \d\d:\d\d$/.test(txt(p))})[0],pl=$$('p',findP(P.scr,/^장소$/).parentNode)[1];
  if(!n.value.trim())return need(P,n,'약속 이름을 입력해 주세요.');if(/^지도에서 선택$/.test(txt(pl))){shake(pl.parentNode);toast('약속 장소를 선택해 주세요.');return false}
  if(dLeft(txt(w))<0){shake(w.parentNode);toast('지난 날짜는 선택하실 수 없습니다.');return false}
  S.mt={n:n.value.trim(),w:txt(w),p:txt(pl)};save();
}};
SCR['P-039']=function(P){P.before=function(id){if(id!=='P-040')return;S.mt=S.mt||{n:MT0[0].n,w:MT0[0].w,p:MT0[0].p};S.mt.amt=num(txt(bigNum(P)));save()}};
SCR['P-040']=function(P){S040(P);P.before=function(id){
  if(id!=='P-041')return;var t=S.mt||{n:MT0[0].n,w:MT0[0].w,p:MT0[0].p},a=t.amt||10000,L=$$('div',P.scr).filter(function(r){return r._m&&r._on}).map(function(r){return [txt($$('p',r)[1]),0]});
  if(!L.length){toast('초대할 분을 1명 이상 선택해 주세요.');return false}if(a>S.bal){short(P,a);return false}
  var m={id:'m'+Date.now(),n:t.n,w:t.w,p:t.p,amt:a,L:[['박경환 (나)',1]].concat(L)};meets().unshift(m);S.mid=m.id;S.mt=null;S.bal-=a;logTx('meet',a,{to:m.n});staleAll(['P-038','P-039','P-040']);notify('P-041','약속을 만들고 약속금 '+fmt(a)+'원을 보관했습니다.');
}};
SCR['P-111']=function(P){
  var m=meet();settle(P);var n=fldOf(P,/^약속 이름$/),pl=fldOf(P,/^장소$/),w=$$('p',P.scr).filter(function(p){return /^\d{4}\.\d\d\.\d\d \(.\) \d\d:\d\d$/.test(txt(p))})[0];if(m.id!=='a'||m.n!==MT0[0].n)n.value=m.n;pl.value=m.p;setText(w,m.w);
  P.before=function(id){
    if(id==='P-041'){if(!n.value.trim())return need(P,n,'약속 이름을 입력해 주세요.');if(!pl.value.trim())return need(P,pl,'장소를 입력해 주세요.');m.n=n.value.trim();m.p=pl.value.trim();m.w=txt(w);bump();notify('P-041','약속을 수정했습니다. 참여자에게 알림을 보냈습니다.');return}
    if(id==='P-037'){ask(P,{icon:'!',warn:1,title:'약속을 취소하시겠습니까?',body:'보관 중인 약속금은 참여자에게 모두 반환됩니다.',rows:[['약속',m.n],['돌려받는 약속금',fmt(m.amt)+'원']],cancel:'닫기',ok:'약속 취소',onOk:function(){dropMeet(m);S.bal+=m.amt;logTx('meetin',m.amt,{to:m.n});notify('P-037','약속을 취소했습니다. '+fmt(m.amt)+'원이 반환되었습니다.');setTimeout(function(){go('P-037')},340)}});return false}
  };
};
SCR['P-042']=function(P){
  var m=meet();settle(P);say(P,/^12\/26\(토\) 저녁 7시 모임$/,m.n);say(P,/^강남역 2번 출구$/,m.p);say(P,/까지 인증하시면/,m.w.slice(-5)+'까지 인증하시면 약속금이 반환됩니다.');amtBox(findP(P.scr,/^10,000$/),fmt(m.amt));
  P.before=function(id){if(id!=='P-043')return;if(S.geo==='denied'){go('P-152');return false}if(m.id!=='a'){if(Math.abs(mtMin(m))>60){toast('약속 시각 1시간 전부터 도착 인증을 하실 수 있습니다.');return false}if(!/^강남역/.test(m.p)&&S.near!==m.id){go('P-151');return false}}
    if(meets().some(function(x){return x.id===m.id})){dropMeet(m);S.past=S.past||[];S.past.unshift({n:m.n,amt:m.amt});S.bal+=m.amt;logTx('meetin',m.amt,{to:m.n});notify('P-043','약속금 '+fmt(m.amt)+'원이 반환되었습니다.')}};
};
more('P-043',function(P){var x=(S.past||[])[0];if(!x)return;settle(P);say(P,/^12\/26\(토\) 저녁 7시 모임$/,x.n)});
SCR['P-113']=function(P){
  settle(P);say(P,/^진행 중 \d+$/,'진행 중 '+meets().length);var L=S.past||[];if(!L.length)return;var r=up(findP(P.scr,/등산 모임$/),320);
  L.slice().reverse().forEach(function(x){r=insTop(r,r,86);var q=$$('p',r);q[0].textContent=x.n;q[2].textContent='4명 중 3명 도착';amtBox(q[3],'+'+fmt(x.amt))});
  numL($$('p',findP(P.scr,/^지킨 약속$/).parentNode)[1],''+(11+L.length));say(P,/^건 \/ 12건$/,'건 / '+(12+L.length)+'건');numL($$('p',findP(P.scr,/^돌려받은 약속금$/).parentNode)[1],fmt(L.reduce(function(s,x){return s+x.amt},110000)));
};

/* ── 예약 송금 ── */
SCR['P-107']=function(P){P.before=function(id){
  if(id!=='P-108')return;var a=fldOf(P,/^금액$/),v=num(a.value),w=$$('p',P.scr).filter(function(p){return /^\d{4}\.\d\d\.\d\d \(.\) \d\d:\d\d$/.test(txt(p))})[0],nm=$$('p',P.scr).filter(function(p){return PEOPLE.some(function(x){return x.t===txt(p)})})[0];
  if(!v)return need(P,a,'금액을 입력해 주세요.');if(v>500000)return need(P,a,'1회 송금 한도 500,000원을 넘었습니다.');if(dLeft(txt(w))<0){shake(w.parentNode);toast('지난 날짜는 선택하실 수 없습니다.');return false}
  var r=selOf(P,0)||'한 번만',t=txt(w),hm=t.slice(-5);S.rsv=S.rsv||[];S.rsv.unshift({n:txt(nm),amt:v,r:r,w:r==='매월'?'매월 '+(+t.slice(8,10))+'일 '+hm:r==='매주'?'매주 '+wkOf(t)+'요일 '+hm:t.slice(0,10)+' '+hm});bump();P.stale=1;notify('P-108','송금을 예약했습니다.');
}};
SCR['P-108']=function(P){
  var L=S.rsv||[];if(!L.length)return;settle(P);var r=up(findP(P.scr,/^이서연$/),320),src=r;
  L.slice().reverse().forEach(function(x){r=insTop(src,r,84);setAv(r.children[0],x.n);var q=$$('p',r).filter(function(p){return !r.children[0].contains(p)});q[0].textContent=x.n;tag(q[1],x.r);q[2].textContent=x.w;amtBox(q[3],fmt(x.amt))});
  numL(findP(P.scr,/^예약된 송금$/).nextElementSibling,''+(2+L.length));
};

/* ── 연결 계좌 ── */
function banks(){return S.banks||(S.nw?[{n:'하나은행',l:'3107'}]:0)||[{n:'하나은행',l:'3107'},{n:'국민은행',l:'3756'}]}
function regBank(b){var k=b.n+' '+b.l;if(BK[b.n]&&!b.m)return;BK[b.n]=k;ACC[k]=b.n+' '+(b.m||'***-****-*'+b.l);if(ACCB[b.n]==null)ACCB[b.n]=450000}
(S.banks||[]).forEach(regBank);
SCR['P-073']=function(P){
  settle(P);var L=banks(),A=up(findP(P.scr,/^하나은행$/),320,70),B=up(findP(P.scr,/^국민은행$/),320,70),box=A.parentNode,ia=A.querySelector('i'),ib=B.querySelector('i'),img={'하나은행':ia.style.background,'국민은행':ib.style.background};
  L.forEach(function(b){if(!b.img)b.img=img[b.n]||''});var b0=B.cloneNode(true),h0=px(box,'height'),fill=function(r,b){r.querySelector('i').style.background=b.img;put(P,findP(r,/^\S+$/),b.n);var e=findP(r,/^계좌번호/);put(P,e,'계좌번호 끝자리 '+b.l)};
  fill(A,L[0]);B.remove();
  L.slice(1).forEach(function(b,i){var r=b0.cloneNode(true);r.style.top=(91+i*90)+'px';box.appendChild(r);fill(r,b);var d=up(findP(r,/^삭제$/),50,28);act(d,function(){ask(P,{icon:'!',warn:1,title:b.n+' 계좌 연결을 해제하시겠습니까?',body:'해제 후에도 언제든 다시 연결하실 수 있습니다.',rows:[['계좌',ACC[b.n+' '+b.l]||b.n+' '+b.l]],ok:'연결 해제',onOk:function(){S.banks=L.filter(function(x){return x!==b});bump()},done:b.n+' 계좌 연결을 해제했습니다.'})})});
  act(up(findP(A,/^변경$/),50,28),function(){sheet(P,{title:'주 계좌를 선택해 주세요.',body:'주 계좌는 충전과 출금에 기본으로 사용됩니다.',cur:0,items:L.map(function(b,i){return {t:ACC[b.n+' '+b.l]||b.n+' '+b.l,s:i?'연결된 계좌':'현재 주 계좌',ic:b.n.charAt(0),bg:i?'#fff0c2':'#d9f2ec'}}),onPick:function(it,k){if(!k){toast('이미 주 계좌로 사용 중입니다.');return}var m=L[k];S.banks=[m].concat(L.filter(function(x){return x!==m}));bump();redraw(P);toast('주 계좌를 '+m.n+' '+m.l+'(으)로 변경했습니다.')}})});
  grow(box,79+(L.length-1)*90-h0);numL(findP(P.scr,/^연결된 계좌$/).nextElementSibling,''+L.length);
};
['P-013','P-034'].forEach(function(id){more(id,function(P){var m=banks()[0];if(m.n==='하나은행')return;settle(P);var p=findP(P.scr,/^하나은행/);if(!p)return;put(P,p,ACC[m.n+' '+m.l]||m.n+' '+m.l);var i=up(p,320).querySelector('i');if(i&&m.img)i.style.background=m.img;P.repaint&&P.repaint()})});
var BNAME={'카카오':'카카오뱅크','토스':'토스뱅크','새마을':'새마을금고','우체국':'우체국','수협':'수협은행','증권사':'증권사'};
more('P-074',function(P){P.before=function(id){
  if(id!=='P-073')return;var f=P.scr.querySelector('.fld'),d=f.value.replace(/\D/g,''),G=(P.opts||[])[0],on=G&&G.on,nm=on?txt(on):'하나',n=BNAME[nm]||nm+'은행',l=d.slice(-4);
  if(d.length<10)return need(P,f,'계좌번호를 10자리 이상 입력해 주세요.');
  if(banks().some(function(b){return b.n===n})){toast('이미 '+n+' 계좌가 연결되어 있습니다.');return false}
  sheet(P,{title:'1원을 보냈습니다.',body:n+' '+l+' 계좌에 입금된 1원의 입금자명 숫자 4자리를 입력해 주세요.',input:{ph:'숫자 4자리',num:1,max:4},ok:'확인',onOk:function(v){if(!/^\d{4}$/.test(v)){toast('숫자 4자리를 입력해 주세요.');return false}
    var ic=on.querySelector('i'),b={n:n,l:l,m:d.slice(0,3)+'-***-**'+l,img:ic?ic.style.background:''};S.banks=banks().concat([b]);regBank(b);bump();P.stale=1;notify('P-073',n+' '+l+' 계좌를 연결했습니다.');setTimeout(function(){go('P-073')},340)}});
  return false;
}});

/* ── 쿠폰 ── */
function addCpn(c,a,n,d){S.cpl=S.cpl||[];if(S.cpl.some(function(x){return x.n===n}))return false;S.cpl.unshift({c:c,a:a,n:n,d:d});bump();return true}
SCR['P-067']=function(P){
  settle(P);var L=S.cpl||[];if(!L.length)return;var src=up(findP(P.scr,/^첫 QR 결제 할인 쿠폰$/),320),r=src;
  L.slice().reverse().forEach(function(x){r=insTop(src,r,152);r.setAttribute('data-go','P-068');var q=$$('p',r);if(x.c!=='결제')tag(q[0],x.c);var u=/(\d{4}\.\d\d\.\d\d)까지/.exec(x.d);if(u)tag(q[1],dTxt(u[1]));numL(q[2],x.a);q[4].textContent=x.n;q[5].textContent=x.d});
  var n=4+L.length,c=findP(P.scr,/^4$/);if(c)put(P,c,''+n);say(P,/^사용 가능 4$/,'사용 가능 '+n);
};
SCR['P-125']=function(P){
  settle(P);var B=$$('p',P.scr).filter(function(p){return /할인 쿠폰$/.test(txt(p))}).map(function(p){var r=up(p,320,160),q=$$('p',r).map(txt);return {r:r,c:'제휴',n:q[4],a:q[2],d:q[5]+' · 2026.12.31까지'}}).filter(function(x){return x.r});
  var done=function(e){e.querySelector('p').textContent='받음';e.style.opacity=.45;e._got=1};
  B.forEach(function(x){var g=findP(x.r,/^받기$/);if(!g)return;var e=up(g,50,28);x.e=e;act(e,function(){if(e._got)return;addCpn(x.c,x.a,x.n+(x.n==='GS25 할인 쿠폰'?' (모음전)':''),x.d);done(e);burst(P,e,{n:12});toast('쿠폰을 받았습니다. 쿠폰함에서 확인하실 수 있습니다.')});if((S.cpl||[]).some(function(y){return y.n.indexOf(x.n)===0}))done(e)});
  P.before=function(id){if(id!=='P-067')return;var k=0;B.forEach(function(x){if(x.e&&!x.e._got&&addCpn(x.c,x.a,x.n+(x.n==='GS25 할인 쿠폰'?' (모음전)':''),x.d)){done(x.e);k++}});notify('P-067',k?'쿠폰 '+k+'장을 받았습니다.':'이미 모두 받으신 쿠폰입니다.')};
};
SCR['P-068']=function(P){
  var x=S.cp;if(!x||/^첫 QR 결제/.test(x.n))return;settle(P);var m=/^(?:(.*) · )?(\d{4}\.\d\d\.\d\d)까지$/.exec(x.d)||[],b=findP(P.scr,/^2,000$/,28);put(P,b,x.a);say(P,/^첫 QR 결제 할인 쿠폰$/,x.n);
  if(m[2])say(P,/^2026\.12\.31\(목\)까지$/,m[2]+'('+wkOf(m[2])+')까지',true);if(m[1])say(P,/^5,000원 이상 QR 결제$/,m[1],true);var w=/^(GS25|스타벅스|CGV|CU|SSG\.COM)/.exec(x.n);if(w||x.c==='환전')say(P,/^전체 가맹점$/,w?w[1]+' 전 매장':'환전',true);
  if(x.c==='환전')P.before=function(id){if(id==='P-023'){go('P-027');return false}};
};
WIRE['P-067']=[[/^쿠폰 코드 등록$/,function(P){sheet(P,{title:'쿠폰 코드 등록',input:{ph:'쿠폰 코드 12자리',max:14,help:'영문 대문자와 숫자로 된 12자리 코드를 입력해 주세요. 예: OTTER26GIFTS'},ok:'등록',onOk:function(v){v=v.replace(/[^A-Za-z0-9]/g,'').toUpperCase();if(v.length<8){toast('쿠폰 코드를 다시 확인해 주세요.');return false}if((S.codes||[]).indexOf(v)>=0){toast('이미 등록한 쿠폰 코드입니다.');return false}S.codes=(S.codes||[]).concat([v]);addCpn('결제','2,000','코드 등록 할인 쿠폰 '+(S.codes.length),'5,000원 이상 결제 · 2027.01.31까지')},done:function(){return '쿠폰이 등록되었습니다. 사용 가능한 쿠폰 '+(4+S.cpl.length)+'장'}})}]];

/* ── 그 밖의 화면 ── */

SCR['P-016']=function(P){var b=findP(P.el,/^저장$/);if(b)act(up(b,300),function(){S.auto=1;bump();NOTE={id:'*',m:'자동충전 설정을 저장했습니다.'};goBack()})};
SCR['P-194']=function(P){
  var go2=function(re,fn){var p=$$('p',P.scr).filter(function(x){return re.test(txt(x))&&px(x,'fontSize')===15})[0];if(p)act(up(p,280),fn)},done=function(){toast('이미 완료한 미션입니다.')};
  go2(/^계좌 연결$/,done);go2(/^첫 충전$/,done);go2(/^자동충전 설정$/,function(){go('P-016')});go2(/^계좌 2개 연결$/,function(){go('P-074')});
};
/* 회원 탈퇴: 남은 머니·약속·모금을 실제 값으로 확인 */
SCR['P-089']=function(P){
  settle(P);var fn=funds().length+(S.nw?0:1),mn=meets().length,V=[['보유 머니',fmt(S.bal)+'원',S.bal],['진행 중인 약속',mn+'건',mn],['참여 중인 모금',fn+'건',fn]],left=V.filter(function(v){return v[2]}),ok=true;
  V.forEach(function(v){var l=findP(P.scr,new RegExp('^'+v[0]+'$')),r=l.parentNode,q=$$('p',r)[1],w=px(r,'width');q.style.width='max-content';lay(P,q,v[1]);q.style.left=(w-mw(q))+'px';l.style.width=(w-mw(q)-38)+'px';r.querySelector('i').style.opacity=v[2]?.25:1});
  var c=findP(P.scr,/^안내 사항을 모두 확인했습니다\.$/),row=c&&c.parentNode,ck=row&&row.querySelector('i');if(ck){row._still=1;act(row,function(){ok=!ok;ck.style.opacity=ok?1:.25;buzz(6)});ok=false;ck.style.opacity=.25}
  P.before=function(id){if(id!=='P-001')return;if(left.length){ask(P,{icon:'!',warn:1,title:'아직 탈퇴하실 수 없습니다.',body:'아래 항목을 모두 정리하신 뒤 다시 신청해 주세요.',rows:left.map(function(v){return [v[0],v[1]]}),cancel:'확인'});return false}if(!ok){shake(row);toast('안내 사항을 확인해 주세요.');return false}};
};

/* ── 공지사항 · 약관 본문 ── */
var NOTI=[
 [/개인정보 처리방침/,'안내','개인정보 처리방침 개정 안내','2026.12.15','개인정보 처리방침이 아래와 같이 개정됩니다. 개정된 내용은 시행일부터 적용되며, 동의하지 않으시면 회원 탈퇴를 요청하실 수 있습니다.',[['시행일','2026.12.15'],['변경 내용','수탁사 추가, 보관 기간 명시']]],
 [/당첨자/,'이벤트','친구 초대 이벤트 당첨자 발표','2026.12.10','친구 초대 이벤트에 참여해 주셔서 감사합니다. 당첨되신 분께는 알림으로 개별 안내해 드렸습니다.',[['당첨 인원','200명'],['지급일','2026.12.17 보유 머니로 지급']]],
 [/고객센터 운영/,'안내','연말 고객센터 운영 시간 안내','2026.12.08','연말연시 기간에는 고객센터 운영 시간이 달라집니다. 1:1 문의는 24시간 접수하실 수 있으며 순서대로 답변드립니다.',[['단축 운영','2026.12.31 09:00 ~ 15:00'],['휴무','2027.01.01']]],
 [/약속 머니/,'안내','약속 머니 서비스 이용약관 개정 안내','2026.12.01','약속금 정산 기준을 더 명확하게 안내하기 위해 약속 머니 서비스 이용약관을 개정합니다.',[['시행일','2026.12.01'],['변경 내용','지각·불참 정산 기준']]],
 [/출석체크/,'이벤트','2026년 12월 출석체크 이벤트 안내','2026.11.28','2026년 12월 한 달 동안 매일 출석하시면 머니를 적립해 드립니다. 7일 연속 출석하시면 추가 혜택을 받으실 수 있습니다.',[['기간','2026.12.01 ~ 12.31'],['혜택','하루 10머니 적립']]]];
SCR['P-098']=function(P){
  var h=findP(P.scr,/시스템 점검 일정$/),top0=h&&h.closest('[data-go]');if(top0){top0.removeAttribute('data-go');top0._w=1;$$('div',top0).forEach(function(d){d._w=1})}
  var t=S.nt||'',N=NOTI.filter(function(n){return n[0].test(t)})[0];S.nt=null;if(!N)return;settle(P);
  var tg=findP(P.scr,/^안내$/);if(tg&&N[1]!=='안내')tag(tg,N[1]);put(P,h,N[2]);say(P,/^2026\.12\.20$/,N[3]);say(P,/^안정적인 서비스 제공을/,N[4]);
  var a=findP(P.scr,/^점검 일시$/),b=findP(P.scr,/^중단 서비스$/);[a,b].forEach(function(l,i){var q=$$('p',l.parentNode);l.style.width='max-content';lay(P,l,N[5][i][0]);var L=mw(l)+16;q[1].style.left=L+'px';q[1].style.width=(px(l.parentNode,'width')-L)+'px';lay(P,q[1],N[5][i][1]);q[1].style.textAlign='right'});
};
SCR['P-079']=function(P){P.onRow=function(r){var q=$$('p',r).map(txt);if(q[0]==='약관'||q[0]==='정책'){S.term=q[1];go('P-088')}}};
var TERM=[
 [/이메일 무단/,[['1. 수집 거부','이 서비스에 게시된 이메일 주소를 전자우편 수집 프로그램이나 그 밖의 기술적 장치로 무단 수집하는 것을 거부합니다.'],['2. 관련 법령','이를 위반하면 정보통신망 이용촉진 및 정보보호 등에 관한 법률에 따라 처벌받을 수 있습니다.'],['3. 신고 방법','무단 수집이나 원하지 않는 광고 메일을 받으신 경우 고객센터 1588-0000으로 알려 주시기 바랍니다.']]],
 [/전자금융/,[['제1조 (목적)','이 약관은 회사와 이용자 사이의 전자금융거래에 관한 기본 사항을 정해 거래의 안전과 신뢰를 확보하는 것을 목적으로 합니다.'],['제2조 (거래 내용의 확인)','이용자는 이용내역 화면에서 충전, 송금, 결제, 환전 내역을 언제든 확인할 수 있습니다. 회사는 거래 기록을 5년간 보관합니다.'],['제3조 (오류의 정정)','이용자는 거래에 오류가 있음을 안 때에 정정을 요구할 수 있으며, 회사는 요구를 받은 날부터 2주 안에 처리 결과를 알려 드립니다.'],['제4조 (사고 신고와 책임)','접근 매체의 분실이나 도난을 신고한 뒤 발생한 손해는 회사가 책임집니다. 다만 이용자의 고의나 중대한 과실이 있는 경우는 제외합니다.']]],
 [/제3자 제공/,[['1. 제공받는 자','착오송금 안심 보험을 인수한 보험회사'],['2. 제공 목적','보험 계약의 체결과 관리, 보험금 청구 접수와 지급 심사'],['3. 제공 항목','이름, 생년월일, 휴대폰 번호, 송금 내역 중 청구에 필요한 정보'],['4. 보유 기간','보험 계약이 끝난 날부터 5년. 동의하지 않으실 수 있으며, 이 경우 보험에 가입하실 수 없습니다.']]],
 [/고객 확인/,[['1. 확인 목적','금융 거래가 본인의 의사에 따른 것인지 확인하고 자금 세탁을 예방하기 위해 고객 확인을 진행합니다.'],['2. 확인 항목','이름, 생년월일, 주소, 연락처, 거래 목적, 자금의 출처'],['3. 보관 기간','거래 관계가 끝난 날부터 5년간 보관한 뒤 안전하게 삭제합니다.'],['4. 유의 사항','정보를 제공하지 않으시면 충전과 송금 등 일부 서비스 이용이 제한될 수 있습니다.']]],
 [/개인정보/,[['1. 수집 항목','이름, 생년월일, 휴대폰 번호, 연결 계좌 정보, 서비스 이용 기록과 기기 정보를 수집합니다.'],['2. 이용 목적','본인 확인, 충전·송금·결제 처리, 고객 문의 응대, 부정 거래 방지를 위해 이용합니다.'],['3. 보유 기간','회원 탈퇴 시까지 보관합니다. 다만 관련 법령에 따라 거래 기록은 5년간 보관합니다.'],['4. 이용자의 권리','이용자는 언제든 자신의 개인정보를 조회하고 수정하거나 삭제를 요청할 수 있습니다.']]],
 [/마케팅|혜택|알림 수신/,[['1. 수신 목적','이벤트, 쿠폰, 신규 상품 등 혜택 정보를 안내해 드립니다.'],['2. 수신 방법','앱 알림, 문자 메시지로 보내 드리며 밤 9시부터 아침 8시까지는 보내지 않습니다.'],['3. 이용 항목과 기간','휴대폰 번호와 서비스 이용 기록을 동의를 철회하실 때까지 이용합니다.'],['4. 동의 철회','동의하지 않으셔도 서비스를 이용하실 수 있으며, 알림 설정에서 언제든 변경하실 수 있습니다.']]],
 [/위치/,[['제1조 (목적)','이 약관은 회사가 제공하는 위치기반 서비스의 이용 조건과 절차를 정하는 것을 목적으로 합니다.'],['제2조 (서비스 내용)','회사는 약속 장소 도착 여부를 확인하고 주변 가맹점을 안내하기 위해 위치 정보를 이용합니다.'],['제3조 (보관하지 않음)','위치 정보는 도착 인증 시점에만 사용하며 저장하지 않습니다.'],['제4조 (이용자의 권리)','이용자는 기기 설정에서 언제든 위치 정보 이용을 중단할 수 있습니다.']]],
 [/약속 머니/,[['제1조 (목적)','이 약관은 약속 머니 서비스에서 약속금의 보관, 인증, 정산에 관한 사항을 정하는 것을 목적으로 합니다.'],['제2조 (약속금의 보관)','참여자가 약속을 수락한 때부터 정산할 때까지 약속금을 보관하며, 그동안 누구도 출금할 수 없습니다.'],['제3조 (도착 인증)','참여자는 약속 시각 1시간 전부터 정해진 반경 안에서 도착을 인증합니다.'],['제4조 (정산)','약속을 지킨 참여자에게는 약속금을 반환하고, 차감된 금액은 약속을 만들 때 정한 방법으로 처리합니다.']]],
 [/보험/,[['제1조 (보장 내용)','이용자가 잘못 송금한 돈을 돌려받지 못한 경우 회수에 든 비용과 돌려받지 못한 금액을 보장합니다.'],['제2조 (보장 한도와 기간)','보장 한도는 최대 100만 원이며 가입일부터 1년간 보장합니다. 보험료는 월 990원입니다.'],['제3조 (보장하지 않는 경우)','보이스피싱 등 범죄로 인한 피해, 물품 거래 분쟁, 가입 전에 발생한 송금은 보장하지 않습니다.'],['제4조 (보험금 청구)','착오송금 반환 신청을 마친 뒤 청구하실 수 있으며, 영업일 기준 3일 안에 심사 결과를 알려 드립니다.']]],
 [/카드/,[['제1조 (카드의 발급)','만 14세 이상 회원은 본인 명의로 카드 1장을 발급받을 수 있습니다. 발급 비용과 연회비는 없습니다.'],['제2조 (카드의 이용)','카드로 결제한 금액은 보유 머니에서 바로 출금되며, 결제 금액의 0.5%를 적립해 드립니다.'],['제3조 (분실 신고)','카드를 분실하면 즉시 신고해 주세요. 신고한 뒤 발생한 부정 사용 금액은 회사가 보상합니다.'],['제4조 (이용 한도)','1회 결제 한도는 500,000원이며 보안 설정에서 확인하실 수 있습니다.']]],
 [/적금/,[['제1조 (가입 대상)','실명 확인을 마친 회원은 1인 1계좌로 가입할 수 있습니다.'],['제2조 (납입)','하루 1,000원부터 50,000원까지 정한 금액이 보유 머니에서 매일 이체됩니다. 잔액이 부족한 날은 납입되지 않습니다.'],['제3조 (이자)','기본 금리는 연 3.5%이며 우대 조건을 충족한 달의 납입분에는 최대 연 1.0%p를 더해 드립니다.'],['제4조 (중도 해지)','만기 전에 해지하면 연 0.5%의 중도 해지 금리가 적용됩니다.']]],
 [/상품 설명서/,[['1. 상품 개요','매일모아 적금은 매일 정한 금액을 모으는 12개월 만기 자유 적립식 상품입니다.'],['2. 금리','기본 연 3.5%, 우대 최대 연 1.0%p로 최고 연 4.5%(세전)입니다. 이자에는 이자소득세 15.4%가 부과됩니다.'],['3. 예금자 보호','이 상품은 예금자보호법에 따라 원금과 이자를 합해 1인당 최고 1억 원까지 보호됩니다.'],['4. 유의 사항','만기 전에 해지하면 약정 금리보다 낮은 금리가 적용됩니다.']]],
 [/./,[['제1조 (목적)','이 약관은 회사가 제공하는 Payotter 서비스의 이용 조건과 절차, 회사와 이용자의 권리와 의무를 정하는 것을 목적으로 합니다.'],['제2조 (정의)','머니란 이용자가 충전하거나 적립받아 송금, 결제 등에 사용할 수 있는 선불전자지급수단을 말합니다.'],['제3조 (머니의 보유와 이용)','머니 보유 한도는 200만 원이며, 이용자는 보유한 머니를 언제든 본인 계좌로 출금할 수 있습니다.'],['제4조 (서비스의 중단)','점검이나 장애로 서비스를 중단할 때에는 미리 알려 드립니다. 미리 알릴 수 없는 경우에는 바로 뒤에 안내합니다.'],['제5조 (회원 탈퇴)','보유 머니와 진행 중인 약속, 모금이 없으면 언제든 탈퇴하실 수 있습니다.']]]];
SCR['P-088']=function(P){
  var name=S.term||'서비스 이용약관';S.term=null;P.term=name;settle(P);var h=findP(P.el,/^서비스 이용약관$/);if(h)put(P,h,name);
  var A=TERM.filter(function(t){return t[0].test(name)})[0][1],a=findP(P.scr,/^제1조/).parentNode,b=findP(P.scr,/^제2조/).parentNode,box=a.parentNode,y=px(a,'top'),h0=px(box,'height'),t=a.cloneNode(true);a.remove();b.remove();
  A.forEach(function(x){var c=t.cloneNode(true),q=$$('p',c);q[0].textContent=x[0];q[1].textContent=x[1];q[1].style.whiteSpace='pre-wrap';q[1].style.lineHeight=1.5;c.style.top=y+'px';box.appendChild(c);var H=px(q[1],'top')+mh(q[1]);c.style.height=H+'px';y+=H+28});
  if(y>h0)grow(box,y-h0);
  P.oldTerm=function(r){var c=r.closest('.fl'),v=txt(r.querySelector('p')),d=/(\d{4}\.\d\d\.\d\d) 시행/.exec(v);c.innerHTML=hH(v)+hP('현재 약관으로 바뀌기 전에 적용되던 내용입니다.')+A.slice(0,Math.max(2,A.length-1)).map(function(x){return hH(x[0])+hP(x[1])}).join('');var o=c.parentNode,H=Math.max(mh(c),px(P.scr,'height')-px(o,'top'));o.style.height=H+'px';P.scr.style.height=(px(o,'top')+H)+'px';P.sc.scrollTop=0};
};
ALT['P-088'][1]=function(P){var n=(P&&P.term)||'서비스 이용약관';return hP('시행일이 지난 약관입니다. 필요한 약관을 선택해 내용을 확인하실 수 있습니다.')+hList([['2026.05.01','2026.05.01 ~ 2026.10.31 적용'],['2025.11.01','2025.11.01 ~ 2026.04.30 적용'],['2025.03.01','2025.03.01 ~ 2025.10.31 적용']].map(function(x){return [n+' ('+x[0]+' 시행)',x[1],'보기']}))};

/* 게이지: 화면에 들어올 때 0에서 가속하며 한 번 차오름 */
function gauges(P){
  if(RM||!window.IntersectionObserver)return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return;var f=e.target._fill;io.unobserve(e.target);
    setTimeout(function(){f.style.transition='width 1.1s cubic-bezier(.7,0,.25,1)';f.style.width=f._w+'px';setTimeout(function(){f.style.transition=''},1250)},180);
  })},{threshold:.2,rootMargin:'0px 0px -8% 0px'});
  $$('div',P.scr).forEach(function(t){
    var h=px(t,'height'),w=px(t,'width');if(!(h>=3&&h<=14&&w>=60)||t.children.length!==1||!t.style.background||/url\(/.test(t.style.background))return;
    var f=t.children[0],fw=px(f,'width');if(px(f,'left')!==0||Math.abs(px(f,'height')-h)>1.5||!(fw<=w&&fw>0)||!f.style.background||/url\(/.test(f.style.background))return;
    f._w=fw;f.style.width='0px';t._fill=f;io.observe(t);
    /* 노란 게이지: 아직 차지 않은 부분에 채워질 방향으로 빛이 흐름. 채워진 막대 뒤에 있어 빈 부분에서만 보임 */
    if(fw<w-6&&/255, 196, 0|ffc400/i.test(f.style.background)){var g=el('u');g.className='gflow';g.setAttribute('aria-hidden','true');t.insertBefore(g,f)}
  });
}
/* 보유 머니: 숫자가 아래에서 위로 올라오며 자리마다 맞춰짐 */
function rollMoney(P){
  /* 보유 머니: 0원에서 천천히 시작해 점점 빨라지며 불어나 실제 잔액에서 멈춤 */
  if(P._bal&&P._bal._roll){clearInterval(P._bal._tm);P._bal._roll.remove();P._bal._roll=null;P._bal.style.visibility='';if(P._bal._unit)P._bal._unit.style.transform=''}
  var p=P._bal||null;if(!p)$$('p',P.scr).forEach(function(q){if(!p&&/^\d{1,3}(,\d{3})*$/.test(txt(q))&&px(q,'fontSize')>=30)p=q});if(!p||RM||S.hide)return;P._bal=p;
  var target=+S.bal||+txt(p).replace(/\D/g,'')||0;if(!target)return;
  var o=p.cloneNode(false);o.style.whiteSpace='nowrap';o.style.width='max-content';o.removeAttribute('data-amt');o.style.position='absolute';o.style.left=px(p,'left')+'px';o.style.top=p.offsetTop+'px';if(p.hasAttribute('data-amt'))o.style.fontSize=p.style.fontSize=fmt(target).length>7?'34px':'44px';
  p.parentNode.insertBefore(o,p.nextSibling);p.style.visibility='hidden';p._roll=o;
  var unit=null,pl=px(p,'left'),pt=px(p,'top');$$('p',p.parentNode).forEach(function(q){if(q!==p&&q!==o&&txt(q)==='원'&&(p.hasAttribute('data-amt')||px(q,'left')>pl)&&Math.abs(px(q,'top')-pt)<40)unit=q});p._unit=unit;
  /* 가속: 처음 절반 동안은 전체의 6%만 오르고, 뒤로 갈수록 급격히 빨라짐. 마지막 6% 구간에서만 살짝 감속해 멈춤 */
  var D=2200,t0=performance.now(),ease=function(x){return x<.94?.985*Math.pow(x/.94,4):.985+.015*(1-Math.pow(1-(x-.94)/.06,2))};
  var draw=function(x){o.textContent=fmt(Math.round(target*ease(x)));if(unit)unit.style.transform='translateX('+(o.offsetWidth-p.offsetWidth)+'px)'/* 충전 직후에는 p의 폭도 함께 바뀌므로 그때그때 잼 */};
  var fin=function(){clearInterval(p._tm);if(p._roll===o){o.remove();p._roll=null;p.style.visibility='';if(unit)unit.style.transform=''}};
  var step=function(){if(p._roll!==o){clearInterval(p._tm);return}var x=Math.min(1,(performance.now()-t0)/D);draw(x);if(x>=1)fin()};
  draw(0);p._tm=setInterval(step,16);
}
/* ───── 새 회원(S.nw): 예시 자료 대신 빈 목록에서 시작 ───── */
var EMCSS='font-size:14px;font-weight:500;letter-spacing:-.28px;color:#737373;line-height:1;text-align:center';
function emP(m){return '<p style="'+EMCSS+';padding:56px 0">'+m+'</p>'}
/* 글자 하나를 상태값에 연결 */
function tok(P,p,t){if(p&&p.firstChild)P.tp.push({n:p.firstChild,p:p,t:t})}
function cpnUsed(){return S.nw&&payLog().length>0}
function cpnN(){return (S.nw?(cpnUsed()?0:1):4)+(S.cpl||[]).length}
function did(f){return (S.log||[]).some(function(e){return e.f===f})}
function goTo(e,id){if(!e)return;$$('[data-go]',e).forEach(function(x){x.removeAttribute('data-go')});e.setAttribute('data-go',id)}
/* 예시 줄을 걷어 내고 남은 줄을 다시 쌓음. 남은 줄이 없으면 안내 문구 */
function dropSeeds(rows,msg){
  rows=rows.filter(Boolean);if(!rows.length)return;
  var par=rows[0].parentNode,t0=1e9,gap=rows.length>1?Math.abs(px(rows[1],'top')-px(rows[0],'top'))-px(px(rows[0],'top')<px(rows[1],'top')?rows[0]:rows[1],'height'):12,ln=null,left=[];
  rows.forEach(function(r){t0=Math.min(t0,px(r,'top'))});
  [].slice.call(par.children).forEach(function(k){if(rows.indexOf(k)>=0){k.remove();return}if(px(k,'height')===1){ln=k;k.remove();return}if(px(k,'width')>=280&&px(k,'height')>=40)left.push(k)});
  left.sort(function(a,b){return px(a,'top')-px(b,'top')});if(left.length)t0=Math.min(t0,px(left[0],'top'));var y=t0;
  left.forEach(function(k,i){k.style.top=y+'px';y+=px(k,'height');if(i<left.length-1){if(ln){var l=ln.cloneNode(true);l.style.top=(y+(gap-1)/2)+'px';par.appendChild(l)}y+=gap}});
  if(!left.length&&msg){par.appendChild(mk('left:0;top:'+(t0+56)+'px;width:'+px(par,'width')+'px;'+EMCSS,msg));y=t0+126}
  grow(par,y-px(par,'height'));
}
function nwTrim(id,seeds,msg,after){
  var f=SCR[id];SCR[id]=function(P){
    if(!S.nw){f&&f(P);return}settle(P);var rows=seeds.map(function(re){return up(findP(P.scr,re),320)});f&&f(P);dropSeeds(rows,msg);after&&after(P)};
}
function numAfter(P,re){var l=findP(P.scr,re);return l&&$$('p',l.parentNode)[1]}
nwTrim('P-106',[/^12\.21 16:40$/,/^11\.30 10:12$/,/^11\.01 09:00$/],'전환 내역이 없습니다.');
nwTrim('P-108',[/^이서연$/,/^박준호$/],'예약된 송금이 없습니다.',function(P){numL(findP(P.scr,/^예약된 송금$/).nextElementSibling,''+(S.rsv||[]).length)});
nwTrim('P-109',[/^12\.15 08:12/,/^11\.28 19:40/,/^11\.10 07:05/],'자동충전 내역이 없습니다.',function(P){if(S.auto)return;tag(findP(P.scr,/^자동충전 사용 중$/),'자동충전 사용 안 함');say(P,/^보유 머니 10,000원 미만/,'부족한 머니를 자동으로 충전해 드립니다.')});
nwTrim('P-113',[/등산 모임$/,/^11\/14\(토\) 저녁 모임$/,/동창 모임$/],'지난 약속이 없습니다.',function(P){var L=S.past||[];numL(numAfter(P,/^지킨 약속$/),''+L.length);var u=findP(P.scr,/^건 \/ \d+건$/);if(u)u.textContent='건 / '+L.length+'건';numL(numAfter(P,/^돌려받은 약속금$/),fmt(L.reduce(function(s,x){return s+x.amt},0)))});
nwTrim('P-129',[/^결제 취소가 반영되지 않았습니다\.$/,/^계좌 추가가 되지 않습니다\.$/],'문의하신 내역이 없습니다.');
nwTrim('P-050',[/^김민지 결혼$/,/^최도윤 부친상$/,/^이서연 돌잔치$/],'아직 주고받은 기록이 없습니다.');
nwTrim('P-124',[/^이서연 님의 선물$/,/^박준호 님의 선물$/],'받은 선물이 없습니다.',function(P){
  P.onTab=function(l,i,g){ALT['P-124']={1:function(){var L=S.sent||[];return L.length?hList(L.map(function(x){return [x.who+' 님에게 보낸 선물',x.what+' · '+x.d,'전달 완료']})):emP('보낸 선물이 없습니다.')}};altTab(P,g,i);delete ALT['P-124']}});
nwTrim('P-067',[/^GS25 할인 쿠폰$/,/^스타벅스 아메리카노 할인 쿠폰$/,/^환전 수수료 할인 쿠폰$/],'',function(P){
  if(cpnUsed())dropSeeds([up(findP(P.scr,/^첫 QR 결제 할인 쿠폰$/),320)],'사용 가능한 쿠폰이 없습니다.');
  var n=cpnN(),c=numAfter(P,/^사용 가능한 쿠폰$/);if(c)numL(c,''+n);say(P,/^사용 가능 \d+$/,'사용 가능 '+n);say(P,/^사용 완료 12$/,'사용 완료 '+(cpnUsed()?1:0));say(P,/^기간 만료 3$/,'기간 만료 0');
  P.onTab=function(l,i,g){ALT['P-067']={1:function(){return cpnUsed()?hList([['첫 QR 결제 할인 쿠폰','2,000원 할인 · QR 결제 사용','사용 완료']]):emP('사용한 쿠폰이 없습니다.')},2:function(){return emP('기간이 지난 쿠폰이 없습니다.')}};altTab(P,g,i);delete ALT['P-067']}});
nwTrim('P-126',[/^이\*연$/,/^박\*호$/,/^김\*지$/],'아직 초대한 친구가 없습니다.',function(P){
  $$('p',P.scr).forEach(function(p){if(txt(p)==='3')numL(p,'0');else if(/^[36],000$/.test(txt(p)))numL(p,'0')});
  $$('div',P.scr).forEach(function(b){if(px(b,'height')===8&&!b.children.length&&px(b,'width')<288)b.style.width='0px'})});
(function(){var f=SCR['P-044'];SCR['P-044']=function(P){
  if(!S.nw){f(P);return}settle(P);var a=up(findP(P.scr,/^동창회 송년 모임 회비$/),320,120),b=up(findP(P.scr,/^반려동물 보호소 후원$/),320,120);dropSeeds([a,b],'참여 중인 모금이 없습니다.');say(P,/^참여 중 2$/,'참여 중 0')}})();
/* 쿠폰을 이미 쓴 새 회원은 할인 없이 결제 */
more('P-024',function(){if(cpnUsed()&&S.disc==null){S.disc=0;save()}});
/* 경조사 연간 요약: 실제 기록으로 막대와 종류별 금액을 다시 만듦 */
more('P-054',function(P){
  if(!S.nw)return;settle(P);var L=celes().filter(function(e){return /^2026/.test(e.at)}),sum=function(a){return a.reduce(function(s,e){return s+e.amt},0)},O=L.filter(function(e){return e.o}),I=L.filter(function(e){return !e.o});
  [[/^850,000$/,O],[/^600,000$/,I]].forEach(function(x){var p=findP(P.scr,x[0]);numL(p,fmt(sum(x[1])));var c=$$('p',p.parentNode.parentNode).filter(function(q){return /^\d건$/.test(txt(q))})[0];if(c)c.textContent=x[1].length+'건'});
  var u=findP(P.scr,/^단위: 만 원$/),plot=[].filter.call(u.parentNode.children,function(k){return px(k,'height')===110})[0],mx=Math.max(1,sum(O),sum(I));
  [].slice.call(plot.children).forEach(function(k){if(k.tagName!=='P'&&!k.querySelector('p')&&px(k,'width')<30)k.remove()});
  for(var m=1;m<=12;m++)[[O,'#1c2340',4.58],[I,'#ffc400',13.58]].forEach(function(z){var v=sum(z[0].filter(function(e){return +e.at.slice(5,7)===m}));plot.appendChild(mk('left:'+((m-1)*25.17+z[2])+'px;top:'+(v?110-Math.max(4,105*v/mx):108)+'px;width:7px;height:'+(v?Math.max(4,105*v/mx):2)+'px;background:'+(v?z[1]:'#e8e8e8')+';border-radius:3px 3px 0 0'))});
  [[/^결혼$/,function(k){return k==='결혼'}],[/^장례$/,function(k){return /장례|부친상|모친상/.test(k)}],[/^돌잔치·기타$/,function(k){return !/결혼|장례|부친상|모친상/.test(k)}]].forEach(function(x){
    var r=up(findP(P.scr,x[0]),300),A=O.filter(function(e){return x[1](e.k)}),q=$$('p',r),T=sum(O)||1;q[1].textContent=A.length+'건';amtBox(q[2],fmt(sum(A)));
    $$('div',r.parentNode).filter(function(b){return absTop(b,P.scr)>=absTop(r,P.scr)&&absTop(b,P.scr)<absTop(r,P.scr)+40}).forEach(function(b){var h=px(b,'height');if(h>=6&&h<=10&&!b.children.length&&px(b.parentNode,'height')===h)b.style.width=(px(b.parentNode,'width')*sum(A)/T)+'px'})});
});
/* 적립 내역: 가입 축하 머니와 출석 적립 */
more('P-127',function(P){
  if(!S.nw)return;settle(P);$$('[data-dl]',P.scr).forEach(function(e){e.parentNode.removeChild(e)});var gs=$$('p',P.scr).filter(function(p){return /^2026년 12월 \d+일 \(.\)/.test(txt(p))}).map(function(p){return p.parentNode}),g0=gs[0],par=g0.parentNode,t0=px(g0,'top'),r0=up(findP(g0,/^친구 초대$/),320),box=r0.parentNode,pitch=68,h0=px(box,'top');
  var L=(S.log||[]).filter(function(e){return /^(att|evt|point)$/.test(e.f)}).map(function(e){return {n:e.f==='att'?'출석 적립':e.f==='evt'?e.to:'포인트 전환 · '+e.to,at:e.at,amt:e.amt}}).concat([{n:'가입 축하 머니',at:S.joined||nowStr(),amt:1000}]),row=r0.cloneNode(true),gt=g0.cloneNode(true),y=t0;
  pitch=px(row,'height');gs.forEach(function(g){g.remove()});var cur='',G=null,B=null,k=0;
  L.forEach(function(e){var d=e.at.slice(0,10),m=d.split('.');if(d!==cur){cur=d;if(G){y+=px(G,'height')+DGAP;dayLine(par,y)}G=gt.cloneNode(true);$$('p',G)[0].textContent=m[0]+'년 '+(+m[1])+'월 '+(+m[2])+'일 ('+wkOf(d)+')';B=[].filter.call(G.children,function(c){return px(c,'top')===h0&&c.tagName!=='P'})[0];[].slice.call(B.children).forEach(function(c){c.remove()});G.style.top=y+'px';par.appendChild(G);k=0}
    var r=row.cloneNode(true);r.style.top=(k++*pitch)+'px';B.appendChild(r);B.style.height=(k*pitch)+'px';G.style.height=(h0+k*pitch)+'px';var q=$$('p',r),ic=$$('i,div',r).filter(function(x){return bgUrl(x)})[0];q[0].textContent=e.n;q[1].textContent=e.at.slice(-5);amtBox(q[2],'+'+fmt(e.amt));if(ic){ic.style.borderRadius='14px';ic.style.background=icBg(e.n==='출석 적립'?'fop52xi':e.n==='가입 축하 머니'?'f9yo9p5':'fa1gr38',32);ic.style.backgroundBlendMode='multiply'}});
  y+=px(G,'height');grow(par,y+24-px(par,'height'));numL(findP(P.scr,/^6,330$/),fmt(L.reduce(function(s,e){return s+e.amt},0)));
});
/* 알림: 가입한 시각 */
more('P-008',function(P){if(!S.nw||!S.joined)return;var a=S.joined.slice(5);[[/^혜택 · 12\.21 19:02$/,'혜택 · '],[/^계좌 · 12\.21 19:01$/,'계좌 · ']].forEach(function(x){var p=findP(P.scr,x[0]);if(p)p.textContent=x[1]+a})});
/* 혜택 홈 */
more('P-063',function(P){
  if(!S.nw)return;P.tp=[];tok(P,findP(P.scr,/^1,000$/,28),'{ben}');var c=numAfter(P,/^보유 쿠폰$/),e=numAfter(P,/^곧 만료되는 쿠폰$/),t=findP(P.scr,/^출석체크 시작하기$/),s=findP(P.scr,/^오늘 출석 시 10머니 적립$/),b=findP(P.scr,/^출석하기$/),card=up(findP(P.scr,/^첫 QR 결제 할인 쿠폰$/),300,130),sec=card.parentNode,msg=null;
  P.onShow=function(){hydrate(P);numL(c,''+cpnN());e.textContent=cpnUsed()?'0':'1';card.style.display=cpnUsed()?'none':'';if(cpnUsed()&&!msg)sec.appendChild(msg=mk('left:0;top:56px;width:328px;'+EMCSS,'곧 만료되는 쿠폰이 없습니다.'));
    if(S.att===dayKey()){t.textContent='연속 '+(S.attN||1)+'일째 출석 중';s.textContent='오늘 출석을 완료했습니다';b.textContent='출석 현황'}};
});
/* 이용내역 상단 금액 */
(function(){var f=SCR['P-069'];SCR['P-069']=function(P){if(S.nw){tokenize(P);P.tp=[];['사용','충전'].forEach(function(k){tok(P,numAfter(P,new RegExp('^2026년 12월 '+k+'$')),k==='사용'?'{used}':'{charged}')})}f(P)}})();
/* 소비 분석: 결제하면 분류별 금액이 생김 */
more('P-170',function(P){
  if(!S.nw)return;P.tp=[];tok(P,numAfter(P,/^이번 달 사용 금액$/),'{used}');var c=findP(P.scr,/^총 0건$/),e=findP(P.scr,/^아직 사용 내역이 없습니다\.$/),bx=e.parentNode,h=findP(P.scr,/^결제 내역이 없습니다\.$/),row=null;
  P.onShow=function(){hydrate(P);var L=payLog(),n=L.length;setAt(c,'총 '+n+'건',true);if(!n)return;h.textContent='GS25 역삼점에서 '+n+'건 결제하셨습니다.';if(row)row.remove();[].forEach.call(bx.children,function(k){k.style.display='none'});
    row=mk('left:0;top:0;width:328px;height:80px');row.innerHTML='<div style="left:0;top:8px;width:44px;height:44px;border-radius:14px;background:'+icBg('f1goitvm',32)+';background-blend-mode:multiply"></div><p style="left:56px;top:12px;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.16px;color:#1f1f1f">식비</p><p style="left:56px;top:36px;font-size:12px;font-weight:500;line-height:1;color:#696969">'+n+'건 · 100%</p><p style="left:128px;top:20px;width:200px;text-align:right;font-size:16px;font-weight:700;line-height:1;letter-spacing:-.16px;color:#1f1f1f">'+fmt(usedN())+'원</p><div style="left:0;top:66px;width:328px;height:8px;border-radius:4px;background:#1c2340"></div>';bx.appendChild(row)};
});
/* 메인 푸터: 약관·고객센터·관련 사이트 */
var SITES=[['금융감독원','www.fss.or.kr'],['금융소비자 정보포털 파인','fine.fss.or.kr'],['예금보험공사','www.kdic.or.kr'],['개인정보 포털','www.privacy.go.kr']];
more('P-007',function(P){
  var T={priv:'개인정보 처리방침',use:'서비스 이용약관',efin:'전자금융거래 약관',mail:'이메일 무단 수집 거부'},G={cs:'P-077',all:'P-009'};
  $$('[data-ft]',P.scr).forEach(function(b){var k=b.getAttribute('data-ft');b.setAttribute('data-act','1');b._act=function(){
    if(T[k]){S.term=T[k];go('P-088')}else if(G[k])go(G[k]);
    else sheet(P,{title:'관련 사이트',body:'선택하시면 새 창에서 열립니다.',items:SITES.map(function(x){return {t:x[0],s:x[1],mi:'link'}}),onPick:function(it){window.open('https://'+it.s+'/','_blank','noopener')}})}});
});
/* 홈: 선물 도착, 예약 송금 날짜, 안심 상태 */
more('P-007',function(P){
  var rs=findP(P.scr,/^12\/25\(금\) · 30,000원$/),bio=$$('[data-bio]',P.scr);
  if(rs&&today0()>new Date(2026,11,25))rs.textContent='1/25(월) · 30,000원';
  var L=S.nw?[]:$$('[data-go]',P.scr).filter(function(e){return px(e,'width')===144&&px(e,'height')===164}),L0=L.length?px(L[0],'left'):0,cnt=L.length&&$$('p',findP(P.scr,/^오늘 확인할 일$/).parentNode)[1];
  var s0=P.onShow;P.onShow=function(){
    var n=0;L.forEach(function(e){var id=e.getAttribute('data-go'),on=id==='P-124'?!(S.gift&&S.gift['이서연']):id==='P-066'?S.att!==dayKey():true;e.style.display=on?'':'none';if(on)e.style.left=(L0+n++*154)+'px'});if(cnt)cnt.textContent=''+n;
    var off=S.sw&&S.sw['P-076:생체 인증 사용']===0;if(bio[1]){bio[0].textContent=off?'생체 인증이':'생체 인증으로';bio[1].textContent=off?'꺼져 있습니다':'지키고 있습니다';var sf=P.scr.querySelector('[data-safe]'),sp=sf.firstElementChild;sp.textContent=off?'확인 필요':'안전';sf.style.width=sp.style.width=(off?61:37)+'px';sf.style.background=off?'#a34a00':'#1c7a55'}
    s0&&s0();
  };
});
/* ── 해달 가족 체크카드 10종: 메인의 작은 카드 1장(무작위)과 카드 전용 화면(P-187). 3D는 cards3d.js ── */
/* 키, 이름, 소개, 배경 밝은 쪽, 배경 진한 쪽, 그림자 색 */
var C3N=[['family','패밀리 체크카드','대형마트 5%, 주말 외식 3% 적립','FFF0E8','F8BFA8','7a2410'],['dad','위켄드 체크카드','카페 10%, 영화 3,000원 할인','EAFBFB','9EDDE1','0c5059'],['holo','글로벌 체크카드','해외 결제 수수료 0원, 온라인 쇼핑 2% 적립','F6F3FF','C6BFF0','372f78'],['cu','CU 체크카드','CU 10%, 편의점 택배 500원 할인','F6ECFD','CDB0E6','3a145c'],['moon','나이트 체크카드','심야 택시 10% 할인, 밤 배달 5% 적립','EBF0FD','A8B8E2','101d52'],['mom','컬처 체크카드','공연·전시 10% 할인, 운동·강좌 5% 적립','EAF7EE','A2CEB6','0a3a2c'],['kal','대한항공 체크카드','1,500원당 1마일 적립, 공항 라운지 연 2회','EEF8FF','ABD3F1','14406a'],['son','틴즈 체크카드','교통 10% 적립, 간식 5% 할인','FFF8EA','EACB9E','5e380e'],['npay','네이버페이 체크카드','네이버페이 포인트 2%, 예약 3% 적립','EAFCEF','A0E3B8','05502a'],['kelp','홈 체크카드','가구·침구 5% 할인, 병원·약국 5% 적립','ECF5F1','A7C8BE','1a4540']];
/* 카드별 혜택: 한 줄 소개, 설명, [값, 이름, 조건] 3개. 모두 시연용 예시 */
var C3B={family:['가족 생활비를 돌려받는 카드','장보기부터 외식, 통신비까지 온 가족이 함께 쓰는 생활비를 머니로 돌려드립니다.',[['5%','대형마트 적립','대형마트·슈퍼마켓 결제 시, 월 5,000머니까지'],['3%','주말 외식 적립','토·일요일 음식점 결제 시, 월 3,000머니까지'],['1,000머니','통신비 적립','통신비 자동이체 시, 월 1회']]],
 dad:['쉬는 날이 더 즐거워지는 카드','커피 한 잔과 영화 한 편처럼, 쉬는 시간에 쓰는 돈을 아껴 드립니다.',[['10%','카페 할인','커피 전문점 결제 시, 1회 최대 1,000원'],['3,000원','영화 할인','영화 예매 10,000원 이상 결제 시, 월 2회'],['5%','영상 구독 적립','영상·음악 정기 결제 시, 월 2,000머니까지']]],
 holo:['온라인과 해외에서 강한 카드','온라인 쇼핑과 해외 결제가 잦은 분께 맞춘 카드입니다. 해외에서도 수수료 걱정 없이 쓰실 수 있습니다.',[['2%','온라인 쇼핑 적립','온라인 쇼핑몰 결제 시, 월 5,000머니까지'],['1%','간편결제 적립','간편결제에 등록해 결제 시, 월 3,000머니까지'],['0원','해외 결제 수수료','해외 가맹점과 해외 온라인 결제 시, 횟수 제한 없음']]],
 cu:['CU에 갈 때마다 아끼는 카드','CU를 자주 찾는 분을 위한 제휴 카드입니다. 할인은 결제할 때 바로 적용됩니다.',[['10%','CU 할인','CU 결제 시, 하루 1회 최대 1,000원'],['500원','택배 할인','CU 편의점 택배 접수 시, 월 4회'],['2%','행사 상품 적립','1+1·2+1 행사 상품 결제 시, 월 2,000머니까지']]],
 moon:['밤에 쓸수록 더 쌓이는 카드','밤 9시부터 다음 날 새벽 5시까지, 늦은 시간에 쓰는 돈을 더 많이 돌려드립니다.',[['5%','밤 배달 적립','밤 9시 이후 배달 앱 결제 시, 월 5,000머니까지'],['10%','심야 택시 할인','밤 11시 이후 택시 결제 시, 1회 최대 2,000원'],['3%','밤 편의점 적립','밤 9시 이후 편의점 결제 시, 월 2,000머니까지']]],
 mom:['취미와 배움을 응원하는 카드','운동과 공연, 배우고 싶던 강좌까지 나를 위해 쓰는 시간을 응원합니다.',[['5%','운동 적립','헬스장·요가·수영장 결제 시, 월 5,000머니까지'],['10%','공연·전시 할인','공연·전시 예매 시, 월 1회 최대 5,000원'],['5%','강좌 적립','문화센터·학원 결제 시, 월 5,000머니까지']]],
 kal:['쓸수록 마일이 쌓이는 여행 카드','대한항공 마일리지가 쌓이는 제휴 카드입니다. 공항에서도 혜택을 받으실 수 있습니다.',[['1마일','1,500원당 적립','모든 가맹점 결제 시, 대한항공 마일리지로 적립'],['5%','면세점 할인','국내 면세점 결제 시, 1회 최대 10,000원'],['연 2회','공항 라운지','인천공항 제휴 라운지, 본인 무료 입장']]],
 son:['용돈을 알뜰하게 쓰는 첫 카드','용돈 관리를 시작하는 청소년을 위한 카드입니다. 만 14세부터 신청하실 수 있습니다.',[['5%','간식 할인','분식·패스트푸드 결제 시, 1회 최대 1,000원'],['10%','교통 적립','버스·지하철 이용 시, 월 3,000머니까지'],['5%','문구·서점 적립','문구점·서점 결제 시, 월 2,000머니까지']]],
 npay:['네이버페이 포인트가 쌓이는 카드','네이버페이로 결제하는 분을 위한 제휴 카드입니다. 적립된 포인트는 머니로 전환하실 수 있습니다.',[['2%','포인트 적립','네이버페이 결제 시, 월 5,000P까지'],['3%','예약 적립','네이버 예약 결제 시, 월 3,000P까지'],['1,000P','첫 결제 적립','카드 등록 후 첫 결제 시, 1회']]],
 kelp:['집과 건강을 챙기는 편안한 카드','포근한 집과 편안한 잠을 위해 침구와 가구, 병원·약국 혜택을 담았습니다.',[['5%','가구·침구 할인','가구·침구 매장 결제 시, 월 1회 최대 10,000원'],['5%','병원·약국 적립','병원·약국 결제 시, 월 3,000머니까지'],['1,000머니','관리비 적립','아파트 관리비 자동이체 시, 월 1회']]]};
var C3M={family:'대형마트 5%',dad:'카페 10% 할인',moon:'심야 택시 10% 할인',kal:'1,500원당 1마일',mom:'공연·전시 10% 할인'};
var C3L=0,C3K=0,C3P=null,C3keep=0,C3A=null;
/* 혜택 상자 색: 카드 색을 흰 바탕에서 뚜렷하게 보이는 같은 밝기로 맞춘 값 */
var C3T={family:'fad4c5',dad:'b4e5e8',holo:'ddd9f6',cu:'e5d6f2',moon:'d4dcf0',mom:'c7e2d3',kal:'c3e0f5',son:'efd9b7',npay:'b1e8c5',kelp:'cde0da'};
function c3of(k){return C3N.filter(function(c){return c[0]===k})[0]||C3N[2]}
function c3load(ok,no){if(window.C3D)return ok();if(!C3L){C3L=el('script');C3L.src='cards3d.js?v=8';D.head.appendChild(C3L)}C3L.addEventListener('load',ok);C3L.addEventListener('error',function(){C3L=0;no&&no()})}
/* 메인을 열 때마다 무작위로 1장(바로 앞에 나온 카드는 제외) */
function c3pick(){var l=null;try{l=localStorage.getItem('ptpay.c3')}catch(e){}var a=C3N.filter(function(c){return c[0]!==(C3P||l)});C3P=a[Math.floor(Math.random()*a.length)][0];try{localStorage.setItem('ptpay.c3',C3P)}catch(e){}return C3P}
/* 카드 신청·관리 화면의 네모 칸에 고른 카드를 그림 */
function c3tile(b,c){b.setAttribute('data-c3k',c[0]);b.style.background='linear-gradient(160deg,#'+c[3]+' 0%,#'+c[4]+' 100%)';b.firstElementChild.style.background='url(../i/c3/'+c[0]+'.webp) center/100% 100% no-repeat'+(c[0]==='holo'?',linear-gradient(140deg,#f4c3ee 0%,#c3c4ff 30%,#b4ecec 52%,#d6f2bd 72%,#f8cfe2 100%)':'')}
/* 기울기 허용 버튼(아이폰, 최신 크롬) */
function c3ask(css,ok){var b=el('div');b.setAttribute('data-act','1');b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','휴대폰을 기울여 카드 움직이기');b.style.cssText=css+';cursor:pointer;background:#fff url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1c2340" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="5" width="8" height="14" rx="2"/><path d="M4.6 9.2a6 6 0 0 0 0 5.6M19.4 9.2a6 6 0 0 1 0 5.6"/></svg>')+'") center/20px 20px no-repeat';
  b._act=function(){C3D.allow(function(r){b.remove();ok&&ok();toast(r?'휴대폰을 기울이면 카드가 움직여요':'손가락으로 밀어서 카드를 돌려 보세요')})};return b}
more('P-007',function(P){
  var h=P.scr.querySelector('[data-c3]'),on=0,b=0;if(!h)return;
  var cT=0,coins=function(v){$$('.coin',P.scr).forEach(function(e){e.style.visibility=v?'':'hidden'})};
  h._act=function(){if(!window.C3D||C3D.act())go(h.getAttribute('data-c3'))};
  var o={side:function(n,f){h.setAttribute('aria-label',n+' '+(f?'뒷면':'앞면')+'. 누르면 크게 보기. 좌우 방향키로 뒤집기')},say:say2,ready:function(){h.style.backgroundSize='0 0';clearTimeout(cT);cT=setTimeout(function(){coins(0)},260)},gone:function(){clearTimeout(cT);coins(1)},dead:function(){h.style.backgroundSize='184px 184px';clearTimeout(cT);coins(1)},
    ask:function(){if(!b)h.parentNode.insertBefore(b=c3ask('left:322px;top:136px;width:30px;height:30px;border-radius:15px;box-shadow:0 2px 8px rgba(110,78,0,.22)'),h.nextSibling)}};
  /* 카드별 혜택 4칸: 위에 나온 카드는 빼고 보여 줌 */
  function tiles(){var a=['family','dad','moon','kal','mom'].filter(function(k){return k!==C3P});$$('[data-c3m]',P.scr).forEach(function(e,i){var c=c3of(a[i]),q=$$('p',e);e.setAttribute('aria-label',c[1]+' '+C3M[c[0]]);if(e.getAttribute('data-c3m')===c[0])return;e.setAttribute('data-c3m',c[0]);q[0].textContent=c[1];q[1].textContent=C3M[c[0]];e.style.background='linear-gradient(160deg,#'+c[3]+' 0%,#'+c[4]+' 100%)';e.querySelector('i').style.backgroundImage='url(../i/c3/'+c[0]+'.webp)'})}
  /* 휴대폰 주소창·상태 표시줄 색도 위쪽 배경과 맞춤 */
  function tint(v){var m=D.querySelector('meta[name="theme-color"]');if(m)m.content=v}
  /* 카드 전용 화면에서 보던 카드로 바꿔 둠 */
  P.c3set=function(k){var c=c3of(k);h.setAttribute('data-c3card',k);/* 위쪽 배경: 카드 전용 화면과 같은 그 카드의 색 */h.parentNode.style.background='linear-gradient(180deg,#'+c[3]+' 0%,#'+c[4]+' 100%)';var he=P.scr.querySelector('[data-heroend]');if(he)he.style.background='linear-gradient(180deg,#'+c[4]+' 50%,#e6eaf1 50%)';tint('#'+c[3]);h.style.background='url(../i/c3/p-'+k+'.webp) -12px -12px/184px 184px no-repeat';h.setAttribute('aria-label',c3of(k)[1]+'. 누르면 크게 보기')};
  P.c3box=function(){var r=h.getBoundingClientRect(),w=r.width/156;return r.top>-40*w?{left:r.left-12*w,top:r.top-12*w,width:184*w,height:184*w}:null};
  var s0=P.onShow,h0=P.onHide;
  P.onShow=function(){on=1;s0&&s0();var k=C3keep&&C3P;C3keep=0;P.c3set(o.pick=k||c3pick());tiles();o.calm=!!k;c3load(function(){on&&C3D.on(h,o)})};
  P.onHide=function(){on=0;tint('#fff8e1');window.C3D&&C3D.off(h);h0&&h0()};
});
/* 글로벌(홀로그램) 카드의 배경 사선. 카드가 반투명이라 카드 너머로도 이어져 보임 */
var HOLOBG='repeating-linear-gradient(120deg,rgba(255,255,255,.38) 0 22px,rgba(128,108,222,.09) 22px 48px);-webkit-mask-image:linear-gradient(#0000 44px,#000 96px,#000 calc(100% - 156px),#0002 calc(100% - 110px));mask-image:linear-gradient(#0000 44px,#000 96px,#000 calc(100% - 156px),#0002 calc(100% - 110px))';
/* 카드 뒤 배경의 소품·로고: [그림, 자리(t 위쪽·b 이름 줄 기준), 왼쪽, 위, 폭, 높이, 기울기]. 배경과 같은 톤이라 카드보다 튀지 않음. 보이는 곳은 카드가 가리지 않는 위쪽 모서리와 이름 양옆 */
var C3O={
  family:[['family-bow','t',262,-8,104,93,14],['family-tie','b',4,-26,50,110,16],['family-bow','b',290,-4,86,77,-16]],
  dad:[['dad-shell','t',266,-12,100,96,16],['dad-sun','b',-32,-2,112,55,-14],['dad-shell','b',292,-10,82,79,-18]],
  holo:[['holo-board','t',244,-14,120,95,6],['holo-board','b',-34,-10,108,86,-8]],
  cu:[['cu','t',240,4,118,74,8],['cu','b',-34,-6,104,65,-12],['cu','b',294,4,94,59,10]],
  moon:[['moon-moon','t',272,-14,84,97,8],['moon-star','b',-14,-16,82,78,-14],['moon-lamp','b',302,-34,54,111,10]],
  mom:[['mom-scarf','t',240,-14,124,96,-4],['mom-note','b',-14,-30,72,82,-12],['mom-note','b',304,-6,62,71,12]],
  kal:[['kal','t',266,-18,100,103,0],['kal','b',-34,-22,92,95,0],['kal','b',306,-8,78,81,0]],
  son:[['son-candy','t',288,-22,60,107,18],['son-candy','b',0,-34,62,111,-22],['son-candy','b',310,-16,50,89,20]],
  npay:[['npay','t',228,18,134,48,-8],['npay','b',-58,6,116,42,-8],['npay','b',300,18,116,42,-8]],
  kelp:[['kelp-kelp','t',290,-34,60,123,12],['kelp-kelp','b',0,-42,62,127,-10],['kelp-kelp','b',302,-30,58,119,14]]};
/* 이름 옆 뱃지: 보유 카드는 상태(보유 중·배송 중·재발급 중), 나머지는 아래 표시 */
var C3G={family:'추천',dad:'인기',cu:'신규',moon:'신규',mom:'추천',son:'청소년',kelp:'인기',holo:'추천',kal:'인기',npay:'추천'};
SCR['P-187']=function(P){
  var S0=P.scr,h=S0.querySelector('.c3'),tx=S0.querySelector('[data-c3t]'),nm=tx.querySelector('[data-c3n]'),bg0=tx.querySelector('[data-c3g]'),ds=nm.parentNode.parentNode.nextElementSibling,mg=$$('[data-c3m]',P.el)[0],dt=tx.querySelector('[data-c3d]'),btn=$$('[data-c3b]',P.el)[0],i=0,live=0,side=0,dead=0,img=null,ask=0,first=1,sh=tx.querySelector('[data-c3s]');
  var lay=el('div'),bg=el('div'),b2=null;lay.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;overflow:hidden';bg.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;z-index:0;pointer-events:none';
  P.el.style.background=S0.style.background=btn.parentNode.style.background=P.top.style.background=P.bar.style.background='transparent';P.el.insertBefore(bg,P.el.firstChild);P.sc.style.zIndex=1;P.sc.style.position='relative';P.sc.insertBefore(lay,P.sc.firstChild);
  /* 카드 그림은 스크롤되는 내용 안에 두어 글자와 한 몸으로 움직임. 제목 줄은 늘 투명하고, 올라간 내용은 그 아래에서 흐려지며 사라짐.
     카드가 거의 다 올라가면 모서리 조각이 남지 않게 먼저 사라짐 */
  P.top.style.zIndex=P.bar.style.zIndex=3;btn.parentNode.style.background='#fff';var up_=0;
  function fade(){var z=stage.clientWidth/W,y=P.sc.scrollTop/z,m=Math.round(Math.min(16,y)),v=Math.max(0,Math.min(1,(px(h,'height')+44-y-50)/110));lay.style.opacity=h.style.opacity=v;if(ht){ht.style.transform='translateY('+-Math.max(0,y)+'px)';ht.style.opacity=v}if(m!==up_){up_=m;if(m)tipOff();P.sc.style.webkitMaskImage=P.sc.style.maskImage=m?'linear-gradient(to bottom,transparent 0,#000 '+m+'px)':''}}
  P.sc.addEventListener('scroll',fade,{passive:true});
  var par=/[?&]card=(\w+)/.exec(location.search);if(par&&!C3P)C3P=c3of(par[1])[0];if(!C3P)C3P='holo';
  /* 배경: 조명과 같은 왼쪽 위가 밝고 오른쪽 아래로 갈수록 카드 색 */
  /* 소품과 글로벌 카드의 사선은 카드와 같은 층(lay)에 두어 함께 스크롤됨 */
  var hs=null,ht=null;
  function deco(k){var o=hs,q=ht,A='position:absolute;',t=el('div');ht=t;t.style.cssText=A+'zoom:var(--z);left:0;top:0;right:0;height:200px;overflow:hidden;z-index:0;pointer-events:none';P.el.insertBefore(t,bg.nextSibling);if(!first)anim(t,[{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'});if(q)anim(q,[{opacity:1},{opacity:0}],{duration:420,easing:'ease-out',keep:1}).then(function(){q.remove()});hs=el('div');hs.style.cssText=A+'zoom:var(--z);left:0;top:0;right:0;overflow:hidden;height:'+(px(h,'height')+211)+'px';
    if(k==='holo'){var x=el('div');x.style.cssText=A+'left:0;top:0;right:0;bottom:0;background:'+HOLOBG;hs.appendChild(x)}
    C3O[k].forEach(function(d){var e=el('i');e.style.cssText=A+'left:'+d[2]+'px;'+(d[1]==='t'?'top:'+d[3]:'bottom:'+(188-d[3]-d[5]))+'px;width:'+d[4]+'px;height:'+d[5]+'px;transform:rotate('+d[6]+'deg);opacity:.7;background:url(../i/c3/o-'+d[0]+'.webp) center/contain no-repeat';(d[1]==='t'?t:hs).appendChild(e)});
    lay.insertBefore(hs,lay.firstChild);if(!first)anim(hs,[{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'});
    if(o)anim(o,[{opacity:1},{opacity:0}],{duration:420,easing:'ease-out',keep:1}).then(function(){o.remove()})}
  function paint(c){var n=el('div');n.style.cssText='position:absolute;left:0;top:0;right:0;bottom:0;background:radial-gradient(130% 95% at 12% 4%,#'+c[3]+' 0%,#'+c[4]+' 100%)';deco(c[0]);bg.appendChild(n);var o=b2;b2=n;if(o)anim(n,[{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'}).then(function(){o.remove()});window.C3D&&C3D.tone(c[4],c[5])}
  /* 원형 표시: 지금 카드만 진하게. 누른 점의 카드로 바로 감 */
  C3N.forEach(function(){var e=el('i');e.style.cssText='position:static;flex:none;width:8px;height:8px;border-radius:4px;background:#1c2340;transition:opacity .25s';dt.appendChild(e)});
  function dots(n){[].forEach.call(dt.children,function(e,j){e.style.opacity=j===n?1:.24});dt.setAttribute('aria-valuenow',n+1);dt.setAttribute('aria-valuetext',C3N[n][1])}
  function goTo(n){var L=C3N.length,d=((n-i)%L+L)%L;if(d>L/2)d-=L;if(d)step(d)}
  dt.addEventListener('click',function(e){var best=0,bd=1e9;[].forEach.call(dt.children,function(x,j){var r=x.getBoundingClientRect(),v=Math.abs(e.clientX-r.left-r.width/2);if(v<bd){bd=v;best=j}});goTo(best)});
  dt.addEventListener('keydown',function(e){var d=/^Arrow(Right|Up)$/.test(e.key)?1:/^Arrow(Left|Down)$/.test(e.key)?-1:0;if(d){e.preventDefault();e.stopPropagation();step(d)}});
  /* 들어왔을 때 한 번: 누르면 뒷면을 볼 수 있다는 안내. 카드를 만지면 바로 사라짐 */
  var tip=null,tipT=0;
  function tipOff(){clearTimeout(tipT);var t=tip;tip=null;if(t&&t.isConnected)t._off()}
  function tipOn(){clearTimeout(tipT);tipT=setTimeout(function(){if(!live||top()!==P||side)return;tip=toast('터치하면 뒷면을 보실 수 있어요',0,{ms:2600,ic:1});var r=h.getBoundingClientRect(),g=stage.getBoundingClientRect();tip.style.bottom=(g.bottom-r.bottom+18*Z())+'px'},1100)}
  h.addEventListener('pointerdown',tipOff);
  function set(k){var c=c3of(k),n=C3N.indexOf(c),ch=n!==i||first;i=n;C3P=k;nm.textContent=c[1];ds.textContent=c[2];dots(n);btxt();if(ch){paint(c);ben(c);if(!first){anim(nm,[{opacity:0},{opacity:1}],{duration:260});anim(ds,[{opacity:0},{opacity:1}],{duration:260});say2(c[1]+'. '+c[2]+' '+C3N.length+'장 중 '+(n+1)+'번째')}}else window.C3D&&C3D.tone(c[4],c[5]);first=0;label()}
  /* 카드 아래 흰 판: 주요 혜택, 카드 소개, 이용 조건, 이용 안내 */
  function ben(c){var b=C3B[c[0]],H3='font-size:16px;font-weight:700;letter-spacing:-.16px;line-height:1;color:#1f1f1f',M='font-size:14px;font-weight:500;letter-spacing:-.14px;line-height:1.5;color:';
    sh.innerHTML='<div class="fl" style="padding:20px 16px 28px"><p style="font-size:17px;font-weight:700;letter-spacing:-.2px;line-height:1;color:#1f1f1f">'+b[0]+'</p><div style="display:flex;gap:8px;margin-top:14px">'+b[2].map(function(x){return '<div style="flex:1;height:80px;border-radius:12px;background:#'+C3T[c[0]]+';display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px"><p style="font-size:20px;font-weight:700;letter-spacing:-.4px;line-height:1;color:#1c2340;white-space:nowrap">'+x[0]+'</p><p style="font-size:13px;font-weight:600;letter-spacing:-.2px;line-height:1;color:#33384f;white-space:nowrap">'+x[1]+'</p></div>'}).join('')+'</div>'+
      '<p style="'+H3+';margin-top:28px">카드 소개</p><p style="'+M+'#4a4f5c;margin-top:12px">'+b[1]+'</p><p style="'+H3+';margin-top:28px">혜택 이용 조건</p>'+b[2].map(function(x){return '<p style="font-size:14px;font-weight:600;letter-spacing:-.14px;line-height:1;color:#1f1f1f;margin-top:14px">'+x[1]+' '+x[0]+'</p><p style="'+M+'#696969;margin-top:5px">'+x[2]+'</p>'}).join('')+
      '<p style="'+H3+';margin-top:28px">이용 안내</p>'+hKV([['기본 적립','모든 가맹점 0.5%'],['전월 실적','조건 없음'],['연회비','없음']],17)+'<p style="font-size:12px;font-weight:500;letter-spacing:-.04px;line-height:1.5;color:#696969;margin-top:12px">카드 혜택과 제휴 내용은 시연을 위한 예시입니다.</p></div>';if(live)size()}
  function label(){h.setAttribute('aria-label',C3N[i][1]+' '+(side?'뒷면':'앞면')+'. 누르면 뒤집기, 좌우 방향키로 다른 카드 보기')}
  /* 3D가 안 되는 기기: 카드 그림 한 장으로 */
  function flat(){dead=1;if(!img){img=el('div');h.appendChild(img)}var H=Math.min(px(h,'height')*.93,360*.78*8.56/5.398),w=H*5.398/8.56;img.style.cssText='left:'+(360-w)/2+'px;top:'+(px(h,'height')-H)/2+'px;width:'+w+'px;height:'+H+'px;border-radius:16px;background:url(../i/c3/'+C3N[i][0]+(side?'-b':'')+'-l.webp) center/100% 100% no-repeat'+(C3N[i][0]==='holo'?',linear-gradient(140deg,#f4c3eeb3 0%,#c3c4ffb3 30%,#b4ececb3 52%,#d6f2bdb3 72%,#f8cfe2b3 100%)':'')+';filter:drop-shadow(9px 13px 18px rgba(20,24,50,.28))'}
  function step(d){if(dead||!window.C3D){side=0;set(C3N[(i+d+C3N.length)%C3N.length][0]);if(dead)flat()}else C3D.move(d)}
  function flip(){if(dead||!window.C3D){side=side?0:1;label();if(dead)flat();say2(side?'카드 뒷면':'카드 앞면')}else C3D.flip()}
  function size(){var z=stage.clientWidth/W,A=P.sc.clientHeight/z,H=Math.min(520,Math.max(205,A-156)),T=92+Math.max(mh(sh.firstChild),A-H-92);h.style.height=H+'px';if(hs)hs.style.height=(H+211)+'px';sh.style.height=(T-92)+'px';tx.style.height=T+'px';tx.style.top=(95+H)+'px';S0.style.height=(95+H+T)+'px';if(dead)flat();else window.C3D&&C3D.size();fade()}
  var o={layer:lay,dead:flat,say:say2,card:function(k){side=0;set(k)},side:function(n,f){if(side!==f)say2(f?'카드 뒷면':'카드 앞면');side=f;label()},
    ask:function(){if(!ask)P.top.querySelector('[data-back]').parentNode.appendChild(ask=c3ask('left:314px;top:8px;width:34px;height:34px;border-radius:17px;box-shadow:0 2px 8px rgba(28,35,64,.16)'))}};
  function begin(from,quick){size();live=1;o.pick=C3P;o.from=from;o.quick=quick;c3load(function(){if(!live)return;if(!C3D.show(h,o))flat()},flat)}
  h.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();e.stopPropagation();step(d)}else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();flip()}});
  h.addEventListener('click',function(){if(dead)flip()});
  btn._act=function(){if(ownCard(C3N[i][0])){ownMsg();return}C3A=C3N[i][0];go('P-060')};
  mg._act=function(){if(!cards().length){toast('보유하신 카드가 없습니다. 먼저 카드를 신청해 주세요.');return}C3M=C3N[i][0];go('P-122')};
  function chrome(k){return [P.top,tx,P.bar].map(function(e){return anim(e,k?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],{duration:k?420:180,easing:'ease-out',delay:k?160:0})})}
  set(C3P);
  /* 메인의 작은 카드가 있던 자리에서 커지며 날아옴 */
  P.enter=function(a){var f=a.c3box&&window.C3D&&a.c3box();stage.appendChild(P.el);btxt();begin(f||null,!f);if(!f)return null;[hs,ht].forEach(function(e){anim(e,[{opacity:0},{opacity:1}],{duration:460,easing:'ease-out'})});return Promise.all([anim(bg,[{opacity:0},{opacity:1}],{duration:460,easing:'ease-out'})].concat(chrome(1)))};
  P.leave=function(T){tipOff();C3keep=1;if(!T.c3set)return null;T.c3set(C3P);var f=T.c3box();if(!f||dead||RM||!window.C3D)return null;P.el.style.zIndex=3;lay.style.opacity=1;lay.style.zIndex=2;P.el.insertBefore(lay,P.sh);T.scr.querySelector('[data-c3]').style.backgroundSize='0 0';return new Promise(function(res){var t=setTimeout(res,900);C3D.leave(f,function(){clearTimeout(t);res()});[hs,ht].forEach(function(e){anim(e,[{opacity:1},{opacity:0}],{duration:400,easing:'ease-in-out',keep:1})});anim(bg,[{opacity:1},{opacity:0}],{duration:400,easing:'ease-in-out',keep:1}).then(function(){bg.style.opacity=0});Promise.all(chrome(0)).then(function(){P.top.style.opacity=tx.style.opacity=P.bar.style.opacity=0})})};
  /* 아래 버튼 2개는 늘 그대로 두고 쓸 수 있는지만 바뀜 */
  function look(b,k){b.style.background=k===2?'#1c2340':k?'#ffffff':'#e8e8e8';b.style.boxShadow=k===1?'inset 0 0 0 var(--ln,1px) #d9d9d9':'';b.querySelector('p').style.color=k===2?'#ffffff':k?'#1f1f1f':'#8b9096';b.setAttribute('aria-disabled',!k)}
  function btxt(){var k=C3N[i][0],x=ownCard(k),g=bg0.querySelector('p');g.textContent=x?(x.st==='사용 중'?'보유 중':x.st):C3G[k];bg0.style.background=x?'#1c2340':'#ffffff';g.style.color=x?'#ffffff':'#1c2340';look(mg,x?2:cards().length?1:0);look(btn,x?0:2)}
  var rs=function(){if(live)size()};window.addEventListener('resize',rs);if(window.ResizeObserver)new ResizeObserver(rs).observe(P.sc);
  P.onShow=function(){C3keep=1;btxt();if(!live)begin(null,P.seen);if(!P.seen)tipOn();P.seen=1};
  P.onHide=function(){live=0;tipOff();window.C3D&&C3D.off(h);if(ask){ask.remove();ask=0}};
};
/* 새 회원 홈 */
more('P-007',function(P){
  if(!S.nw)return;var F=function(re,m){return findP(P.scr,re,m)};
  tok(P,numAfter(P,/^이번 달 사용 금액$/),'{used}');
  var spend=F(/^결제하시면 분류별로 모아 보여드립니다\.$/);
  var cards=['알림 설정','출석체크','경조사 일정','포인트 연결','자동충전 설정','처음 이용 방법'].map(function(n){var r=null;$$('[data-go]',P.scr).forEach(function(e){if(!r&&px(e,'width')===144&&px(e,'height')===164&&txt($$('p',e)[0])===n)r=e});return r}),wrap=cards[0].parentNode,cnt=$$('p',F(/^오늘 확인할 일$/).parentNode)[1],none=null,L0=px(cards[0],'left');
  var rec=null;$$('[data-go]',P.scr).forEach(function(e){if(px(e,'height')===68&&/^가입 축하 머니/.test(txt(e)))rec=e});var rbox=rec.parentNode,rows=[];if(S.joined)$$('p',rec)[1].textContent='혜택 · '+S.joined.slice(5);
  var mt=F(/^첫 약속을 만들어 보세요$/),mc=up(mt,328),mb=$$('p',mc).filter(function(p){return txt(p)==='약속 만들기'})[0],ms=F(/^시간과 장소만 정하면 됩니다$/);
  var fc=F(/^공개 장부 모금$/),fb=up(fc,328,76),cc=F(/^경조사 보낸 돈$/),ce=up(cc,328,76),key='';
  var s0=P.onShow;P.onShow=function(){
    hydrate(P);s0&&s0();var k=REV+'|'+dayKey();if(k===key)return;key=k;
    var at=S.att===dayKey();
    if(spend&&usedN())spend.textContent='2026년 12월에 '+payLog().length+'건 결제하셨습니다.';
    var on=[!S.gn,!at,!S.gc,!ptSum(),!S.auto,!S.gd],n=0;cards.forEach(function(c,i){c.style.display=on[i]?'':'none';if(on[i])c.style.left=(L0+n++*154)+'px'});var cr=cards[0].closest('.car');if(cr&&cr._go)cr._go(0);cnt.textContent=''+n;
    if(!n&&!none)wrap.appendChild(none=mk('left:'+L0+'px;top:64px;width:328px;'+EMCSS,'오늘 확인할 일을 모두 마치셨습니다.'));
    rows.forEach(function(r){r.remove()});rows=[];var L=(S.log||[]).slice(0,4);
    L.forEach(function(e,i){var r=rec.cloneNode(true),q=$$('p',r),z=txInfo(e),ic=$$('i,div',r).filter(function(b){return bgUrl(b)})[0];q[0].textContent=z.title;q[1].textContent=z.sub.replace(/\d\d:\d\d$/,e.at.slice(5));ic.style.background=icBg(z.ic,26);ic.style.backgroundBlendMode='multiply';r.style.top=(i*68)+'px';rbox.appendChild(r);q[3].textContent=z.unit;amtBox(q[2],(z.s>0?'+':'-')+fmt(e.amt));one(q[0],180);goTo(r,'P-069');rows.push(r)});
    rec.style.top=(L.length*68)+'px';grow(rbox,(L.length+1)*68-px(rbox,'height'));
    var M=meets();if(M.length){mt.textContent='진행 중인 약속이 '+M.length+'건 있습니다';ms.textContent=M[0].n;one(ms,150);mb.textContent='약속 보기';goTo(mc,'P-037')}
    var fs=(S.funds||[]).reduce(function(s,f){return s+f.sum},0),cs=(S.cele||[]).reduce(function(s,e){return s+(e.o?e.amt:0)},0);
    [[fb,fs],[ce,cs]].forEach(function(z){var p=$$('p',z[0]).filter(function(q){return /^[\d,]+$/.test(txt(q))})[0];if(p){numL(p,fmt(z[1]))}});
    goTo(fb,(S.funds||[]).length?'P-044':'P-045');
  };
});

/* ───── 달력: 이전 달·다음 달·월 선택 ───── */
function calYM(){return S.pickYM||[2026,12]}
function calendar(P){
  var root=P.ov?P.scr:P.el,title=null;
  $$('p',root).forEach(function(p){if(!title&&/^(\d{4}년 )?\d{1,2}월$/.test(txt(p))&&px(p,'fontSize')>=16)title=p});if(!title)return;
  var isDay=function(p){return /^\d{1,2}$/.test(txt(p))&&+txt(p)>=1&&+txt(p)<=31&&px(p,'fontSize')>=13&&px(p,'fontSize')<=16};
  var seed=$$('p',root).filter(function(p){return isDay(p)&&txt(p)==='15'})[0];if(!seed)return;
  var G=seed.parentNode;while(G&&G!==root&&$$('p',G).filter(isDay).length<28)G=G.parentNode;if(!G||G===root)return;
  var days=$$('p',G).filter(isDay);if(days.length<28||days.length>31)return;
  /* 그날 칸 = 줄(7칸) 바로 아래 요소 */
  function cellOf(p){var c=p;while(c.parentNode!==G&&c.parentNode.children.length<7)c=c.parentNode;return c}
  var cells={};days.forEach(function(p){var d=+txt(p);if(!cells[d])cells[d]=cellOf(p)});
  var c1=cells[1],c8=cells[8],c2=cells[2];if(!c1||!c8||!c2)return;
  var dx=absLeft(c2,G)-absLeft(c1,G),dy=absTop(c8,G)-absTop(c1,G),first0=2/*2026.12.1 화*/,x0=absLeft(c1,G)-first0*dx,y0=absTop(c1,G);if(dx<20||dy<20)return;
  var rows0=Math.ceil((first0+31)/7),tpar=title.parentNode,cur=[2026,12],layer=null,extra=0,orig=[].filter.call(G.children,function(e){return days.some(function(d){return e.contains(d)})||(e.tagName==='I'&&/\.png/.test(bgUrl(e)))});
  var past=cells[3],future=cells[30]||cells[29],stampSrc=null;$$('i',G).forEach(function(i){if(!stampSrc&&/\.png/.test(bgUrl(i)))stampSrc=i});
  var arrows=$$('i',tpar).filter(function(i){return i!==title&&bgUrl(i)});if(arrows.length<2)arrows=$$('i',tpar.parentNode).filter(function(i){return bgUrl(i)&&px(i,'width')<=28&&Math.abs(absTop(i,root)-absTop(title,root))<16});
  arrows.sort(function(a,b){return absLeft(a,root)-absLeft(b,root)});
  function setTitle(){var s=cur[0]+'년 '+cur[1]+'월',l0=px(title,'left'),w0=mw(title);title.style.width='max-content';setText(title,s);title.style.left=(l0+(w0-mw(title))/2)+'px'}
  function center(p){var b=p.parentNode;if(/px$/.test(b.style.width))p.style.left=((px(b,'width')-mw(p))/2)+'px'}
  function render(y,m){
    cur=[y,m];S.pickYM=(y===2026&&m===12)?null:[y,m];setTitle();
    if(layer){layer.remove();layer=null}if(extra){grow(G,-extra);extra=0}
    if(y===2026&&m===12){orig.forEach(function(e){e.style.display=''});S.pickDate=null;return}
    orig.forEach(function(e){e.style.display='none'});
    var first=new Date(y,m-1,1).getDay(),n=new Date(y,m,0).getDate(),isPast=y<2026||(y===2026&&m<12),rows=Math.ceil((first+n)/7);
    layer=el('div');layer.style.cssText='left:0;top:0;width:'+px(G,'width')+'px;height:'+(y0+rows*dy)+'px';G.appendChild(layer);
    var att=P.id==='P-066'&&isPast&&!S.nw?[2,3,4,5,9,10,11,12,16,17,18,19,23,24,25,26,30]:[];
    for(var d=1;d<=n;d++){(function(d){
      var k=first+d-1,stamp=att.indexOf(d)>=0&&stampSrc,c=(stamp?stampSrc:(isPast&&P.id==='P-066'?past:future)).cloneNode(true);
      c.style.left=(x0+(k%7)*dx)+'px';c.style.top=(y0+Math.floor(k/7)*dy)+'px';c.style.visibility='';c.removeAttribute('data-go');$$('[data-act],[data-go]',c).forEach(function(x){x.removeAttribute('data-act');x.removeAttribute('data-go')});if(c.style.background&&/28, 35, 64|1c2340/i.test(c.style.background))c.style.background='';layer.appendChild(c);
      var p=c.querySelector&&c.querySelector('p');if(p){p.style.width='max-content';p.textContent=d;center(p);var wd=k%7;if(!isPast){p.style.color=wd===0?'#d32f35':wd===6?'#2563c9':p.style.color}}
      c.setAttribute('data-act','1');c.style.setProperty('--ps',.9);c._act=function(){if(P.calTap)P.calTap(d,y,m,c,isPast,!!stamp);else toast(y+'.'+p2(m)+'.'+p2(d)+' 납입 '+(isPast?'완료':'예정'))};
    })(d)}
    if(rows!==rows0){extra=(rows-rows0)*dy;grow(G,extra)}
    layer.animate([{opacity:0},{opacity:1}],{duration:RM?1:180});
  }
  function step(k){var y=cur[0],m=cur[1]+k;if(m<1){m=12;y--}if(m>12){m=1;y++}if(y<2026||y>2027){toast(y<2026?'2026년 1월부터 조회하실 수 있습니다.':'2027년 12월까지 선택하실 수 있습니다.');return}render(y,m);buzz(6)}
  if(arrows[0]){var a=arrows[0],b=arrows[arrows.length-1];[a,b].forEach(function(x,i){var h=el('div');h.style.cssText='left:'+(px(x,'left')-10)+'px;top:'+(px(x,'top')-10)+'px;width:'+(px(x,'width')+20)+'px;height:'+(px(x,'height')+20)+'px';x.parentNode.appendChild(h);h.setAttribute('aria-label',i?'다음 달':'이전 달');h.setAttribute('data-act','1');h._act=function(){step(i?1:-1)}})}
  var tb=el('div');tb.style.cssText='left:'+(px(title,'left')-16)+'px;top:'+(px(title,'top')-10)+'px;width:'+(mw(title)+32)+'px;height:'+(px(title,'fontSize')+20)+'px';tpar.appendChild(tb);tb.setAttribute('data-act','1');tb.setAttribute('aria-label','조회할 달 선택');
  tb._act=function(){var items=[],now=cur[0]*12+cur[1];for(var q=2026*12+7;q<=2027*12+3;q++){var yy=Math.floor((q-1)/12),mm=q-yy*12;items.push({t:yy+'년 '+mm+'월',y:yy,m:mm})}
    sheet(P,{title:'조회할 달을 선택해 주세요.',items:items,cur:items.map(function(i){return i.y*12+i.m}).indexOf(now),onPick:function(it){render(it.y,it.m)}})};
  P.calRender=render;P.calCur=function(){return cur};
}

/* ───── 따로 떨어져 있던 화면 연결 ───── */
function mask(n){return n.length<3?n.charAt(0)+'*':n.charAt(0)+'*'+n.slice(2)}
function nAct(P,n,fn){$$('[data-n="'+n+'"]',P.el).forEach(function(e){e._w=1;e._act=function(){fn(e)}})}
/* 송금 상세 → 착오송금 반환 신청 → 신청 내역 */
function rtKey(r){return r.n+r.amt+r.w}
more('P-022',function(P){
  settle(P);var v=function(re){var l=findP(P.scr,re);return txt($$('p',l.parentNode)[1])},p=findP(P.scr,/^착오송금 반환 신청$/),row=up(p,320),to=findP(P.scr,/^받는 사람$/);if(!to)return;
  var r={n:v(/^받는 사람$/),amt:num(txt(findP(P.scr,/^-[\d,]+$/))),w:v(/^거래 일시$/)},had=function(){return (S.rets||[]).some(function(x){return rtKey(x)===rtKey(r)})};
  act(row,function(){if(had()){go('P-102');return}var q=PEOPLE.filter(function(x){return x.t===r.n})[0];S.rt={n:r.n,amt:r.amt,w:r.w,s:q?q.s:''};go('P-101')});
  P.onShow=function(){var h=had(),q=$$('p',row);lay(P,q[0],h?'착오송금 반환 신청 내역':'착오송금 반환 신청');lay(P,q[1],h?'받는 분께 확인을 요청했습니다.':'잘못 보내셨다면 받는 분께 반환을 요청해 드립니다.')};
});
SCR['P-101']=function(P){
  var r=S.rt||{n:'김민지',s:'010-****-9012',amt:30000,w:'2026.12.20 18:02'};settle(P);
  [[/^받는 사람$/,mask(r.n)+(r.s?' ('+r.s+')':'')],[/^보낸 금액$/,fmt(r.amt)+'원'],[/^보낸 일시$/,r.w]].forEach(function(x){lay(P,$$('p',findP(P.scr,x[0]).parentNode)[1],x[1])});
  P.before=function(id){if(id!=='P-102')return;S.rets=S.rets||[];if(!S.rets.some(function(x){return rtKey(x)===rtKey(r)}))S.rets.unshift({n:r.n,amt:r.amt,w:r.w,at:dayKey()});S.rt=null;bump();notify('P-102','착오송금 반환을 신청했습니다.');go('P-102',{replace:true});return false};
};
SCR['P-102']=function(P){
  settle(P);var a=up(findP(P.scr,/^김\*지 님에게/),328,120),b=up(findP(P.scr,/^박\*호 님에게/),328,120),L=S.rets||[],box=a.parentNode,k=L.length*144;
  if(S.nw){a.remove();b.remove()}else [a,b].forEach(function(e){e.style.top=(px(e,'top')+k)+'px'});
  L.forEach(function(r,i){var c=a.cloneNode(true),q=$$('p',c);c.style.top=(24+i*144)+'px';q[0].textContent=mask(r.n)+' 님에게 '+fmt(r.amt)+'원';q[1].textContent='신청 '+r.at;box.appendChild(c)});
  if(S.nw&&!L.length)box.appendChild(mk('left:0;top:80px;width:360px;'+EMCSS,'반환을 신청한 내역이 없습니다.'));
  var h=24+(L.length+(S.nw?0:2))*144;if(h>px(box,'height'))grow(box,h-px(box,'height'));
};
/* 모금 장부의 더보기 */
more('P-046',function(P){nAct(P,'menu',function(){
  var to=['P-048','P-115'];sheet(P,{title:fund().n,items:[{t:'지출 등록',s:'사용한 금액과 영수증을 장부에 올립니다.',mi:'bill'},{t:'모금 정산',s:'남은 금액을 지급하거나 참여자에게 반환합니다.',mi:'pay'}],onPick:function(it,k){setTimeout(function(){if(k===1&&fund().sum-fund().out<=0){toast('정산할 금액이 없습니다.');return}go(to[k])},340)}})})});
more('P-114',function(P){nAct(P,'menu',function(){sheet(P,{title:'공개 장부',items:[{t:'모금 신고',s:'허위 모금이 의심되면 알려 주세요.',mi:'flag'}],onPick:function(){setTimeout(function(){report('P-114',fund()?fund().n:'동창회 송년 모임 회비')},340)}})})});
/* 지출 등록 실패: 입력한 값과 남은 금액으로 */
more('P-155',function(P){
  var x=S.xp,F=fund(),n=fldOf(P,/^지출 내용$/),a=fldOf(P,/^금액$/),e=findP(P.scr,/보다 많이 지출할 수 없습니다\.$/),r=findP(P.scr,/^영수증 사진을 첨부해 주세요\.$/);S.xp=null;if(F)e.textContent='남은 금액('+fmt(F.sum-F.out)+'원)보다 많이 지출할 수 없습니다.';if(x){n.value=x.n;a.value=fmt(x.v)+'원'}
  var chk=function(){var ok=F&&num(a.value)<=F.sum-F.out;e.style.visibility=ok?'hidden':'';a.parentNode.style.boxShadow='inset 0 0 0 var(--ln,1px) '+(ok?'#d9d9d9':'#c62828')};a.addEventListener('input',chk);a.addEventListener('blur',function(){setTimeout(chk,0)});
  var c=findP(P.scr,/^\d \/ 3$/);if(c&&r)new MutationObserver(function(){r.style.visibility=/^0/.test(txt(c))?'':'hidden'}).observe(c,{childList:true,characterData:true,subtree:true});
});
/* 경조사 보내기 실패: 가입하지 않은 분은 초대 링크와 함께 */
SCR['P-156']=function(P){P.before=function(id,e){
  if(id!=='P-050'||!e||!/링크/.test(txt(e)))return;var x=S.pc;if(!x)return;if(x.a>S.bal){short(P,x.a);return false}
  S.pc=null;S.bal-=x.a;S.cele=S.cele||[];S.cele.unshift({o:1,n:x.n,k:x.k,amt:x.a,at:dayKey()});logTx('cele',x.a,{to:x.n});notify('P-050',x.n+' 님에게 초대 링크와 함께 '+fmt(x.a)+'원을 보냈습니다.')}};
/* 경조사 일정: 추가한 일정을 날짜순으로 */
SCR['P-119']=function(P){
  settle(P);var a=up(findP(P.scr,/^박준호 결혼$/),320),b=up(findP(P.scr,/^최도윤 첫째 돌잔치$/),320),box=a.parentNode,cnt=$$('p',findP(P.scr,/^다가오는 일정$/).parentNode)[1],H=230,em=null;
  var SD=S.nw?[]:[{e:a,w:'2026.12.26'},{e:b,w:'2027.01.17'}];if(S.nw){a.remove();b.remove()}
  function draw(){
    $$('[data-ev]',box).forEach(function(e){e.remove()});if(em){em.remove();em=null}
    var L=SD.concat((S.evd||[]).map(function(x){
      var c=b.cloneNode(true),q=$$('p',c),m=x.w.split('.'),W=px(q[0].parentNode,'width');c.setAttribute('data-ev','1');q[0].textContent=m[0]+'년\n'+(+m[1])+'월';q[0].style.width='56px';q[0].style.left='0px';q[1].textContent=+m[2];q[1].style.width='56px';q[1].style.left='0px';q[1].style.textAlign='center';q[2].textContent=x.n;q[3].textContent=x.w+' ('+wkOf(x.w)+')';
      act(c,function(){ask(P,{title:x.n+' 일정을 삭제하시겠습니까?',body:x.w+' ('+wkOf(x.w)+')',ok:'삭제',onOk:function(){S.evd=S.evd.filter(function(y){return y!==x});bump();draw();toast('일정을 삭제했습니다.')}})});
      box.appendChild(c);tag(q[4],dTxt(x.w));if(dLeft(x.w)<=7){q[4].style.color='#c62828';q[4].parentNode.style.background='#fdecea'}return {e:c,w:x.w}}));
    L.sort(function(x,y){return x.w<y.w?-1:1}).forEach(function(x,i){x.e.style.top=(30+i*106)+'px'});numL(cnt,''+L.filter(function(x){return dLeft(x.w)>=0}).length);
    if(!L.length)box.appendChild(em=mk('left:0;top:80px;width:328px;'+EMCSS,'등록한 일정이 없습니다.'));
    var h=L.length?30+L.length*106-12:140;grow(box,h-H);H=h;
  }
  draw();P.before=function(id){if(id!=='P-052')return;
    sheet(P,{title:'일정 추가',body:'누구의 어떤 행사인지 입력해 주세요.',input:{ph:'예: 이서연 결혼',max:14},ok:'날짜 선택',onOk:function(v){v=(v||'').trim();if(!v){toast('일정 이름을 입력해 주세요.');return false}
      setTimeout(function(){openSheet(P,'P-162',function(d){var y=calYM(),w=y[0]+'.'+p2(y[1])+'.'+p2(d);if(dLeft(w)<0){toast('지난 날짜는 선택하실 수 없습니다.');return}S.evd=(S.evd||[]).concat({n:v,w:w});bump();draw();toast(w+' 일정을 추가했습니다.')})},340)}});return false};
};
/* 인증 실패: 잘못 입력하면 실패 화면으로. 시연용 틀린 번호는 000000(문자 인증), 0000(1원 인증) */
var BADC='000000';
function bdOk(v){var m=/^(\d\d)(\d\d)(\d\d)-?([1-8])/.exec(v.replace(/\s/g,''));if(!m)return false;var y=(/[1256]/.test(m[4])?1900:2000)+ +m[1],d=new Date(y,m[2]-1,+m[3]);return d.getMonth()===m[2]-1&&d.getDate()===+m[3]}
more('P-004',function(P){
  var n=fldOf(P,/^이름$/),b=fldOf(P,/^생년월일/),t=fldOf(P,/^휴대폰 번호$/),o=P.scr.querySelector('.otp'),bf=P.before;
  P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||!e||!/^인증 완료$/.test(txt(e)))return r;S.au={n:n.value,b:b.value,t:t.value};
    if(b.value.trim()&&!bdOk(b.value)){S.auN=(S.auN||5)-1;if(S.auN<1)S.auN=4;go('P-130');return false}
    if(o.value&&o.value.length<6)return need(P,o,'인증번호 6자리를 입력해 주세요.');if(o.value===BADC){go('P-131');return false}return r};
  var os=P.onShow;P.onShow=function(){os&&os();if(S.auF){b.value=S.auF.b;n.value=S.auF.n;t.value=S.auF.t;S.auF=null;toast('인증번호를 다시 보냈습니다.')}if(o.value===BADC)o.value=''};
});
SCR['P-130']=function(P){
  var x=S.au,n=fldOf(P,/^이름$/),b=fldOf(P,/^생년월일/),t=fldOf(P,/^휴대폰 번호$/);if(x){n.value=x.n;b.value=x.b;t.value=x.t}if(S.auN)say(P,/남은 횟수 \d회/,'이름, 생년월일, 통신사를 다시 확인해 주세요.\n(남은 횟수 '+S.auN+'회)');
  P.before=function(id){if(id!=='P-004')return;if(!n.value.trim())return need(P,n,'이름을 입력해 주세요.');if(!bdOk(b.value))return need(P,b,'생년월일을 다시 확인해 주세요. 예: 750101-1');S.auF={n:n.value,b:b.value,t:t.value}};
};
SCR['P-131']=function(P){var o=P.scr.querySelector('.otp');if(S.au){fldOf(P,/^휴대폰 번호$/).value=S.au.t;o.value=BADC}
  P.before=function(id){if(id!=='P-081')return;if(o.value.length<6)return need(P,o,'인증번호 6자리를 입력해 주세요.');if(o.value===BADC)return need(P,o,'인증번호가 일치하지 않습니다.')}};
more('P-081',function(P){var ic;nAct(P,'flash',function(e){P.fl=!P.fl;ic=e.querySelector('i');ic.style.background='url(../s/x2-flash_'+(P.fl?'on-ffd34d':'off-ffffff')+'.svg) center/100% 100% no-repeat';toast(P.fl?'플래시를 켰습니다. 빛이 반사될 수 있습니다.':'플래시를 껐습니다.')});
  P.onShow=function(){if(P.fl){P.fl=0;if(ic)ic.style.background='url(../s/x2-flash_off-ffffff.svg) center/100% 100% no-repeat'}}});
more('P-082',function(P){var f=fldOf(P,/^주민등록번호$/),bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||id!=='P-083'||!f)return r;if(!bdOk(f.value)){go('P-133');return false}return r}});

/* 새 회원: 보낸 적이 없으면 연락처로, 받은 기록은 빈칸과 오늘 날짜로 */
more('P-017',function(P){if(!S.nw||did('send'))return;say(P,/^최근 보낸 사람$/,'내 연락처');say(P,/^하나은행 \*\*\*-4821$/,'010-****-9012')});
more('P-052',function(P){if(!S.nw)return;var n=fldOf(P,/^보낸 사람$/),a=fldOf(P,/^금액$/),d=findP(P.scr,/^\d{4}\.\d\d\.\d\d$/);n.value='';n.placeholder='이름을 입력해 주세요';a.value='';a.placeholder='0원';setText(d,dayKey())});

/* ───── 실제 조건에서만 열리는 화면 ───── */
var FEND={n:'연말 사무실 간식 모금',sum:200000,out:200000,c:10};
var OFFP=['P-012','P-147'];setTimeout(function(){OFFP.forEach(function(i){fetchScr(i).then(function(n){/* 끊긴 뒤에는 그림을 받을 수 없으므로 미리 받아 둠 */(n.innerHTML.match(/\.\.\/[is]\/[\w.-]+/g)||[]).forEach(function(u){var m=new Image();m.src=u;OFFI.push(m)})}).catch(function(){})})},2500);var OFFI=[];
function mins(){var d=nowD();return d.getHours()*60+d.getMinutes()}
/* 하나은행 정기 점검 23:50 ~ 00:10 */
function bankOff(b){return /^하나은행/.test(b)&&(mins()>=1430||mins()<10)}
/* 약속 시각까지 남은 분 */
function mtMin(m){var x=/(\d{4})\.(\d\d)\.(\d\d).*?(\d\d):(\d\d)/.exec(m.w);return x?(new Date(+x[1],x[2]-1,+x[3],+x[4],+x[5])-nowD())/6e4:1e9}
/* 인터넷이 끊긴 채 화면을 열면 안내 화면으로 */
function offGo(id){if(navigator.onLine!==false||!cache['P-012']||id==='P-012')return false;S.offId=id;go('P-012');return true}
SCR['P-012']=function(P){var b=up(findP(P.el,/^다시 시도$/),100,40);act(b,function(){if(navigator.onLine===false){toast('인터넷 연결을 확인해 주세요.');return}var id=S.offId;S.offId=null;if(id)go(id,{replace:true});else goBack()})};
/* 간편 비밀번호: 시연용 틀린 번호는 000000 */
function pinBad(P,fail,msg){S.pinN=(S.pinN||0)+1;var n=5-S.pinN,m='비밀번호가 일치하지 않습니다. (남은 횟수 '+n+'회)';save();if(n<1){S.pinN=0;S.lk=1;save();go('P-092',{replace:true});return}fail(null,m);if(!msg)toast(m)}
more('P-086',function(P){if(S.lk)P.padGo='P-006'});
/* 생체 인증을 꺼 두면 간편 비밀번호로 안내 */
more('P-006',function(P){var b=up(findP(P.scr,/^생체 인증으로 로그인$/),140,30);if(b)act(b,function(){go(S.sw&&S.sw['P-076:생체 인증 사용']===0?'P-135':'P-007')})});
more('P-135',function(P){P.padGo='P-007'});
/* 본인 인증: 만 14세 미만, 이미 가입한 번호(시연용 010-1111-1111) */
function ageOf(v){var m=/^(\d\d)(\d\d)(\d\d)-?([1-8])/.exec(v.replace(/\s/g,''));if(!m)return 99;var y=(/[1256]/.test(m[4])?1900:2000)+ +m[1],d=nowD(),a=d.getFullYear()-y;return d.getMonth()+1<+m[2]||(d.getMonth()+1===+m[2]&&d.getDate()<+m[3])?a-1:a}
more('P-004',function(P){var b=fldOf(P,/^생년월일/),t=fldOf(P,/^휴대폰 번호$/),bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||!e||!/^인증 완료$/.test(txt(e)))return r;
  if(b.value.trim()&&ageOf(b.value)<14){go('P-137');return false}if(t.value.replace(/\D/g,'')==='01011111111'){go('P-136');return false}return r}});
/* 은행 점검 시간 */
[['P-013','P-015'],['P-034','P-035']].forEach(function(x){more(x[0],function(P){var bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||id!==x[1])return r;var b=bankOf(P);if(bankOff(b)){S.boff={b:b,f:x[0]};go('P-141');return false}return r}})});
SCR['P-141']=function(P){var x=S.boff||{b:'하나은행',f:'P-013'};if(x.f==='P-034'){say(P,/^충전$/,'출금');act(up(findP(P.el,/^다른 계좌로 진행$/),200,40),goBack)}};
/* 송금: 새벽 큰 금액은 거래 보호, 점검 시간의 계좌 송금은 처리 지연 */
more('P-019',function(P){var bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||id!=='P-020')return r;if(S.tx&&S.tx.amt>=300000&&nowD().getHours()<6){go('P-093');return false}return r}});
SCR['P-093']=function(P){var a=S.tx&&S.tx.amt||500000;say(P,/^송금 500,000원$/,'송금 '+fmt(a)+'원');say(P,/^2026\.12\.21 03:12$/,nowStr());act(up(findP(P.el,/^본인 확인 후 계속$/),180,40),function(){go('P-020')})};
more('P-020',function(P){var s0=P.onShow;P.onShow=function(){s0&&s0();P.padGo=S.tx&&S.tx.to&&bankOff(S.tx.to.sub||'')?'P-149':'P-021'}});
SCR['P-149']=function(P){var t=S.tx||{};say(P,/^송금 30,000원$/,'송금 '+fmt(t.amt||30000)+'원');say(P,/^2026\.12\.21 16:20$/,t.at||nowStr())};
SCR['P-143']=function(P){var a=S.tx&&S.tx.amt||300000;say(P,/^300,000원$/,fmt(a)+'원');act(up(findP(P.el,/^계좌번호로 보내기$/),140,40),function(){go('P-142')})};
/* 계좌번호로 보내기 */
var BKS=['하나은행','국민은행','신한은행','우리은행','카카오뱅크','토스뱅크'],HOLD=['최도윤','정하늘','한지우','오세훈','윤서아'];
more('P-017',function(P){var tab=findP(P.scr,/^계좌번호$/);if(!tab)return;var b=mk('left:16px;top:0;width:328px;height:48px;background:#fff;box-shadow:inset 0 0 0 var(--ln,1px) #d9d9d9;border-radius:4px;display:none');b.appendChild(mk('left:0;top:16px;width:328px;text-align:center;font-size:16px;font-weight:500;line-height:1;letter-spacing:-.16px;color:#1f1f1f','계좌번호 직접 입력'));P.scr.appendChild(b);act(b,function(){go('P-142')});
  P.onTab=function(t,i,g){autoFilter(P,g,t);var on=i===1;b.style.display=on?'':'none';if(!on)return;var y=0,r0=P.scr.getBoundingClientRect(),k=r0.width/360;$$('div',P.scr).forEach(function(d){if(px(d,'width')===328&&px(d,'height')===68&&d.style.display!=='none'){var q=d.getBoundingClientRect();if(q.height)y=Math.max(y,(q.bottom-r0.top)/k)}});b.style.top=((y||240)+24)+'px'}});
SCR['P-142']=function(P){
  var f=fldOf(P,/^은행$/),n=null,L=$$('.fld',P.scr);n=L[L.length-1];var er=findP(P.scr,/^계좌를 확인할 수 없습니다/),box=n.parentNode,bad=0;if(f===n)f=null;
  var bp=f||findP(P.scr,/^하나은행$/),bk='하나은행',NM='inset 0 0 0 var(--ln,1px) #d9d9d9',RD='inset 0 0 0 1.5px #c62828';if(f){f.readOnly=true;f.tabIndex=-1;f.style.pointerEvents='none'}
  n.value='';n.placeholder='숫자만 입력해 주세요';n.inputMode='numeric';n.setAttribute('aria-label','계좌번호');
  function mark(x){bad=x;er.style.display=x?'':'none';box.style.boxShadow=x?RD:NM}
  n.addEventListener('blur',function(){box.style.boxShadow=bad?RD:NM});n.addEventListener('input',function(){if(bad){bad=0;er.style.display='none'}});mark(0);
  act(bp.parentNode,function(){sheet(P,{title:'은행을 선택해 주세요.',cur:bk,items:BKS.map(function(b){return {t:b}}),onPick:function(it){bk=it.t;if(f)f.value=bk;else setText(bp,bk);mark(0)}})});
  /* 시연용 확인되지 않는 계좌: 10자리보다 짧거나 같은 숫자만 반복, 화면 예시 번호(12345678901234) */
  P.before=function(id){if(id!=='P-018')return;var d=n.value.replace(/\D/g,'');if(!d)return need(P,n,'계좌번호를 입력해 주세요.');if(d.length<10||/^(\d)\1+$/.test(d)||d==='12345678901234'){mark(1);shake(box);return false}
    var h=HOLD[d.slice(-1)%HOLD.length];S.tx={flow:'send',amt:0,to:{name:h,sub:bk+' ***-'+d.slice(-4),ini:h.charAt(0),bg:avBg(h)}};save()};
};
/* 환율이 바뀌었을 때: 환전 화면에서 1분이 지나면 새 환율을 확인 */
SCR['P-146']=function(P){var x=S.fxc;if(!P.ov||!x)return;var R=P.scr,p=findP(R,/바뀌었습니다/),v=findP(R,/^9\.98$/),u=v&&v.nextElementSibling;
  if(p)setText(p,CUR[x.c].unit+' = '+fxRate(x.c,x.a)+'에서 '+fxRate(x.c,x.b)+'으로 바뀌었습니다. 바뀐 환율로 환전하시겠습니까?');if(v){amtBox(v,x.v);if(u)setText(u,x.m==='b'?x.c:'원')}if(x.m==='s')$$('p',R).forEach(function(q){if(txt(q)==='받는 외화')setText(q,'받는 금액')});
  act(up(findP(R,/^계속 환전$/),200,40),function(){if(x.h.fxDo())go('P-029')});act(up(findP(R,/^취소$/),100,40),function(){history.back()})};
/* 포인트 전환 중 연결이 끊긴 경우 */
more('P-032',function(P){var bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||id!=='P-033')return r;if(navigator.onLine===false&&cache['P-147']){go('P-147');return false}return r}});
/* 결제 금액이 보유 머니보다 클 때 */
more('P-024',function(P){var bf=P.before;P.before=function(id,e){var r=bf?bf(id,e):undefined;if(r===false||id!=='P-025')return r;var a=5600-(S.disc==null?2000:S.disc);if(a>S.bal){short(P,a);return false}return r}});
/* 도착 인증: 약속 장소 밖, 위치 권한 없음. 권한 상태만 확인하고 위치는 묻지 않음 */
more('P-042',function(P){try{navigator.permissions.query({name:'geolocation'}).then(function(r){S.geo=r.state},function(){})}catch(e){}});
SCR['P-151']=function(P){var m=meet();say(P,/^12\/26\(토\) 저녁 7시 모임$/,m.n);say(P,/^강남역 2번 출구$/,m.p);act(up(findP(P.el,/^위치 새로 고침$/),300,40),function(){S.near=m.id;notify('P-042','현재 위치를 다시 확인했습니다. 약속 장소 근처입니다.');goBack()})};
/* 약속 초대: 끝난 약속이면 참여할 수 없음 */
more('P-110',function(P){P.before=function(id){if(id!=='P-041')return;S.mid='a';if(meets().some(function(m){return m.id==='a'}))return;if(!S.nw||did('meetin')||mtMin(MT0[0])<0){go('P-153');return false}if(S.bal<10000){short(P,10000);return false}
  meets().unshift(JSON.parse(JSON.stringify(MT0[0])));S.bal-=10000;logTx('meet',10000,{to:MT0[0].n});notify('P-041','약속에 참여하고 약속금 10,000원을 보관했습니다.')}});
/* 진행 중인 약속이 없을 때는 P-094의 안내 그림과 버튼 */
more('P-037',function(P){if(meets().length)return;var e=findP(P.scr,/^진행 중인 약속이 없습니다\.$/);if(!e)return;fetchScr('P-094').then(function(s){var g=$$('div',s).filter(function(d){return px(d,'width')===150&&px(d,'height')===150})[0],bx=g&&g.parentNode,w=e.parentNode;if(!w)return;[].slice.call(bx.children).forEach(function(k){w.appendChild(k)});e.remove();w.style.overflow='visible';if(px(w,'height')<400)grow(w,400-px(w,'height'));
  $$('div',P.scr).forEach(function(b){if(b.getAttribute('data-go')==='P-038'&&!w.contains(b)&&/약속 만들기/.test(txt(b)))b.style.display='none'})})});
/* 종료된 모금 장부 */
SCR['P-154']=function(P){settle(P);say(P,/^동창회 송년 모임 회비$/,FEND.n);var a=$$('p',P.scr).filter(function(p){return px(p,'fontSize')>=28})[0];if(a){drop(P,a);numL(a,fmt(FEND.sum))}lay(P,findP(P.scr,/^목표 400,000원/),'목표 '+fmt(FEND.sum)+'원 · 100%',true);
  [['지출',fmt(FEND.out)],['남은 금액',fmt(FEND.sum-FEND.out)],['참여',''+FEND.c]].forEach(function(z){$$('p',P.scr).forEach(function(p){if(txt(p)===z[0]&&!p.closest('[data-tabs]')&&p.nextElementSibling){var v=p.nextElementSibling.querySelector('p');if(v){drop(P,v);numL(v,z[1])}}})});
  say(P,/^장소 예약금$/,'간식 구입');var o=findP(P.scr,/^-100,000$/);if(o){drop(P,o);amtBox(o,'-'+fmt(FEND.out))}
  var r=up(findP(P.scr,/^영수증 보기$/),60,14);act(r,function(){ask(P,{title:'영수증',rows:[['사용처','이마트 역삼점'],['결제 일시','2026.12.18 14:00'],['결제 금액','200,000원'],['결제 수단','모금 장부 머니']],ok:'이미지 저장',done:'영수증을 사진첩에 저장했습니다.'})})};
/* 모금 공유 */
SCR['P-049']=function(P){var F=fund();if(!F)return;settle(P);lay(P,findP(P.scr,/^동창회 송년 모임 회비$/),F.n);lay(P,findP(P.scr,/^모인 금액 320,000원/),'모인 금액 '+fmt(F.sum)+'원 · '+F.c+'명 참여')};
/* 10분 동안 쓰지 않으면 60초 뒤 자동 로그아웃 */
var IDLE=6e5,idleAt=Date.now(),NOIDLE=/^P-(00[1-6]|01[2]|08[0-8]|092|09[67]|13\d|166|160)$/;
['pointerdown','keydown','wheel'].forEach(function(e){window.addEventListener(e,function(){idleAt=Date.now()},{passive:true,capture:true})});
setInterval(function(){var T=top();if(!T||busy||Date.now()-idleAt<IDLE||NOIDLE.test(T.id)||T.ov||document.querySelector('.ov'))return;idleAt=Date.now();go('P-097')},1000);
SCR['P-097']=function(P){if(!P.ov)return;var p=findP(P.scr,/60초 후/),end=Date.now()+6e4,iv=setInterval(function(){if(top().id!=='P-097'){clearInterval(iv);return}var n=Math.max(0,Math.ceil((end-Date.now())/1000));setText(p,'10분 동안 사용하지 않아 '+n+'초 후 자동으로 로그아웃됩니다.');if(!n)go('P-006')},500);
  act(up(findP(P.scr,/^로그아웃$/),90,40),function(){clearInterval(iv);go('P-006')});act(up(findP(P.scr,/^계속 이용$/),90,40),function(){clearInterval(iv);history.back()})};
/* 검색 */
var SRCH=[['매일모아 적금','금융상품','P-058','njhdgml','저축 이자 금리'],['정기예금','금융상품','P-057','ic-safe','저축 예금 이자'],['외화 모으기 지갑','금융상품','P-030','f1nunp1f','달러 외화 환전'],['착오송금 안심 보험','금융상품','P-061','fviewop','잘못 보낸 송금'],['머니 체크카드','금융상품','P-060','f10ov6ec','카드 신청 해달'],['2026년 12월 쿠폰 모음전','기획전','P-125','n10v5z44','할인 편의점 카페'],
 ['충전','메뉴','P-013','n7n6lgp','입금 채우기'],['송금','메뉴','P-017','ny0cgck','보내기 이체'],['QR 결제','메뉴','P-023','n1f2i2mg','스캔 매장'],['환전','메뉴','P-027','nva6td0','달러 엔 유로 외화 여행'],['포인트 전환','메뉴','P-031','n19hiwvc','마일리지 SSG 네이버페이'],['출금','메뉴','P-034','ntkps3','인출 계좌로'],['이용내역','메뉴','P-069','nhvqc1z','거래 내역 기록'],['연결 계좌','메뉴','P-073','nyxvybv','은행 계좌 관리'],['내 자산','메뉴','P-171','n10dbm2z','잔액 총액'],['소비 분석','메뉴','P-170','n1hfh8cv','지출 사용 금액'],['오늘의 환율','메뉴','P-172','n1yhmumr','달러 엔 외화'],['약속 머니','메뉴','P-037','n7c3dii','모임 지각 벌금'],['공개 장부 모금','메뉴','P-044','nxp98ed','회비 모임 장부'],['경조사 장부','메뉴','P-050','n1ereuo9','축의금 조의금 결혼 부의'],['혜택·이벤트','메뉴','P-063','n1w57d5s','이벤트 적립'],['출석체크','메뉴','P-066','ne68xgk','출석 머니 적립'],['쿠폰함','메뉴','P-067','n14jescf','쿠폰 할인'],['선물하기','메뉴','P-062','f9yo9p5','쿠폰 선물 기프티콘'],['예약 송금','메뉴','P-108','ic-alarm','자동이체 정기 송금'],['체크카드 10종','메뉴','P-187','f10ov6ec','카드 디자인 해달 혜택'],['고객센터','메뉴','P-077','fgkiut3','문의 상담 전화 도움말 자주 묻는 질문'],['보안 설정','설정','P-076','n1j4q1q9','비밀번호 생체 인증 한도'],['알림 설정','설정','P-075','n1j4q1q9','푸시 소리'],['이용 한도','설정','P-099','n1j4q1q9','한도 충전 송금']];
SCR['P-010']=function(P){
  var f=P.scr.querySelector('.fld'),lab=findP(P.scr,/^추천 결과$/),r0=up(findP(P.scr,/^매일모아 적금$/),320,60),box=r0.parentNode,ln=[].filter.call(box.children,function(k){return px(k,'height')===1})[0],seed=[].slice.call(box.children),h0=px(box,'height'),btn=f.parentNode.parentNode.querySelector('i'),H=P.scr.style.height,add=[];
  r0=r0.cloneNode(true);ln=ln.cloneNode(true);f.type='search';f.setAttribute('enterkeyhint','search');f.setAttribute('aria-label','메뉴, 상품, 이벤트 검색');
  function norm(s){return s.replace(/[\s·]/g,'').toLowerCase()}
  function draw(){
    var q=norm(f.value);add.forEach(function(e){e.remove()});add=[];seed.forEach(function(e){e.style.display=q?'none':''});lab.textContent=q?'검색 결과':'추천 결과';P.scr.style.height=H;box.style.height=h0+'px';if(!q)return 0;
    var L=SRCH.filter(function(x){return norm(x[0]).indexOf(q)>=0}).concat(SRCH.filter(function(x){return norm(x[0]).indexOf(q)<0&&norm(x[4]+x[1]).indexOf(q)>=0}));lab.textContent='검색 결과 '+L.length+'건';
    L.forEach(function(x,i){var r=r0.cloneNode(true),p=$$('p',r),tg=p[1].parentNode;r.style.top=(i*69)+'px';r.removeAttribute('data-go');r._w=0;r.querySelector('i').style.background=x[3].indexOf('ic-')?'url(../i/'+x[3]+'.png) center/100% 100% no-repeat':'url('+icU(x[3])+') center/68% 68% no-repeat #f5f5f5';r.querySelector('i').style.borderRadius=x[3].indexOf('ic-')?'':'14px';p[0].textContent=x[0];p[1].textContent=x[1];box.appendChild(r);act(r,function(){f.blur();go(x[2])});var w=mw(p[1])+16;tg.style.width=w+'px';tg.style.left=(296-w)+'px';one(p[0],296-w-64);add.push(r);if(i<L.length-1){var l=ln.cloneNode(true);l.style.top=(i*69+68)+'px';box.appendChild(l);add.push(l)}});
    if(!L.length){var m=mk('left:0;top:48px;width:328px;'+EMCSS,'검색 결과가 없습니다. 다른 낱말로 찾아 보세요.');box.appendChild(m);add.push(m)}
    var h=Math.max(h0,L.length*69);box.style.height=h+'px';box.style.overflow='visible';P.scr.style.height=(px({style:{height:H}},'height')+h-h0)+'px';return L.length}
  f.addEventListener('input',draw);f.addEventListener('keydown',function(e){if(e.key==='Enter'){f.blur();draw()}});
  act(btn,function(){if(!f.value.trim())return need(P,f,'찾으실 메뉴나 상품을 입력해 주세요.');f.blur();draw()});btn.setAttribute('aria-label','검색');
};

window.PTPAY={go:go,toast:toast,state:function(){return S},top:top,_mk:function(P,g){return mkFilter(P,g)}};
})();
