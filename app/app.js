/* PTPAY 모바일 웹 — 화면 엔진
   화면 전환 · 누름 반응 · 팝업/시트 · 키패드 입력 · 탭/칩/스위치 · 가로 목록 · 잔액 상태 */
(function(){
'use strict';
var D=document,W=360,EXT=/\.html$/.test(location.pathname)?'.html':'';
var ROOT={'P-007':1,'P-063':1,'P-023':1,'P-026':1,'P-069':1,'P-009':1};
var EASE='cubic-bezier(.22,.82,.25,1)';
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var stage,stack=[],idx=0,busy=0,cache={},roots={},pend=null,SCR={},anims=[],swiped=0;

/* ───── 도구 ───── */
function el(t,c){var e=D.createElement(t);if(c)e.className=c;return e}
function $$(s,r){return [].slice.call((r||D).querySelectorAll(s))}
function px(e,k){return parseFloat(e.style[k])||0}
function txt(e){return (e.textContent||'').replace(/\u2060/g,'').trim()}
function fmt(n){return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function num(s){return parseInt(String(s).replace(/[^\d]/g,''),10)||0}
function Z(){return stage.clientWidth/W}
function p2(n){return n<10?'0'+n:''+n}
function nowStr(){var d=new Date();return d.getFullYear()+'.'+p2(d.getMonth()+1)+'.'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())}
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
function finishAnims(){anims.slice().forEach(function(a){try{a.finish()}catch(e){}})}
function shake(e){if(e)e.animate([{transform:'translateX(0)'},{transform:'translateX(-7px)'},{transform:'translateX(6px)'},{transform:'translateX(-4px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:340,easing:'ease-out'});buzz(18)}
function buzz(ms){try{if(navigator.vibrate&&(!navigator.userActivation||navigator.userActivation.hasBeenActive))navigator.vibrate(ms)}catch(e){}}
function later(P,fn,ms){var t=setTimeout(fn,ms);(P.tm=P.tm||[]).push(t);return t}

/* ───── 상태(잔액·거래) ───── */
var KEY='ptpay.state.v2',S=load();
function fresh(){return {bal:128500,hide:false,att:false,tx:null,log:[],sw:{}}}
function load(){try{var v=JSON.parse(localStorage.getItem(KEY));if(v&&typeof v.bal==='number')return v}catch(e){}return fresh()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
var FLOW={},DEF={charge:{amt:50000,sign:1,label:'충전'},send:{amt:30000,sign:-1,label:'송금'},withdraw:{amt:30000,sign:-1,label:'출금'},pay:{amt:3600,sign:-1,label:'결제'},point:{amt:1000,sign:1,label:'포인트 전환'}};
[['charge','P-013 P-015 P-011'],['send','P-018 P-019 P-020 P-021'],['withdraw','P-034 P-035 P-036'],['pay','P-024 P-025'],['point','P-032 P-033']].forEach(function(r){r[1].split(' ').forEach(function(id){FLOW[id]=r[0]})});
var COMMIT={'P-011':'charge','P-021':'send','P-036':'withdraw','P-025':'pay','P-033':'point'};
/* 연결 계좌 잔액: 충전하면 줄고 출금하면 늘어남 */
var ACCB={'하나은행':1240000,'국민은행':680000,'신한은행':320000};
function accBal(b){return S.accb&&S.accb[b]!=null?S.accb[b]:ACCB[b]==null?ACCB['하나은행']:ACCB[b]}
function bankOf(P){var p=findP(P.scr,/^(하나|국민|신한)은행/);return p?txt(p).slice(0,4):'하나은행'}
function tx(flow){if(!S.tx||S.tx.flow!==flow||S.tx.done){S.tx={flow:flow,amt:0}}return S.tx}
function commit(flow){
  var d=DEF[flow],t=S.tx;if(!t||t.flow!==flow){t=S.tx={flow:flow,amt:d.amt}}
  if(t.done)return;if(!t.amt)t.amt=d.amt;if(flow==='pay')t.amt=5600-(S.disc==null?2000:S.disc);
  S.bal=Math.max(0,S.bal+d.sign*t.amt);if(flow==='charge'||flow==='withdraw'){var bk=t.bank||'하나은행';S.accb=S.accb||{};S.accb[bk]=Math.max(0,accBal(bk)-d.sign*t.amt)}t.done=1;t.after=S.bal;t.at=nowStr();
  if(flow==='charge')S.charged=(S.charged||150000)+t.amt;else if(flow==='pay')S.used=(S.used||86400)+t.amt;
  S.log.unshift({f:flow,amt:t.amt,at:t.at,to:t.to?t.to.name:''});S.log=S.log.slice(0,20);save();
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
  if(f==='point')T.push(['12,000','pt']);
  if(f==='pay')T.push(['-2,000','disc']);
  BR.forEach(function(b,i){T.push([b[0],'br'+i])});
  var LT=/^P-(031|032|106)$/.test(P.id);
  P.tp=[];
  var w=D.createTreeWalker(P.el,NodeFilter.SHOW_TEXT,null),n;
  while((n=w.nextNode())){
    var p=n.parentNode.closest('p');if(!p||p._ctl)continue;
    var s=n.nodeValue.replace(/\u2060/g,''),t=s;
    if(LT&&/^[ABC]$/.test(s.trim())&&px(p,'fontSize')>=14)t='{L'+s.trim()+'}';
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
  var f=P.flow,d=DEF[f],t=S.tx&&S.tx.flow===f?S.tx:null,v={bal:fmt(S.bal),used:fmt(S.used||86400),charged:fmt(S.charged||150000),LA:'S',LB:'N',LC:'K'};BR.forEach(function(b,i){v['br'+i]=b[1]});
  var U=S.used||86400,ex=U-86400,pn=payLog().length,F=38200+ex,df=98700-U;v.food=fmt(F);v.dif=fmt(Math.abs(df));v.few=df>=0?'적게 사용':'더 사용';v.dn=df>=0?'원 감소':'원 증가';
  [F,21500,17900,8800].forEach(function(a,i){v['c'+i]=(ex?Math.round(a/U*100):[44,25,21,10][i])+'%'});v.n28='총 '+(28+pn)+'건';v.n9=(9+pn)+'건';v.gs=fmt(17000+ex);v.gn='식비 · '+(5+pn)+'회';
  if(d){var a=(t&&t.amt)||d.amt;if(f==='pay'){var dc=S.disc==null?2000:S.disc;a=5600-dc;v.disc='-'+fmt(dc)}v.amt=fmt(a);v.after=fmt(t&&t.done?t.after:Math.max(0,S.bal+d.sign*a));
    var to=(t&&t.to)||{name:'이서연',sub:'010-****-1234'};v.name=to.name;v.sub=to.sub;v.now=(t&&t.at)||nowStr();v.pt=fmt(12000-(t&&t.done&&f==='point'?t.amt:0))}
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
    if(o.mask&&S.hide)s='•••••••';
    if(o.acc==null){o.acc=0;for(var k in ACC)if(s===k)o.acc=1;if(o.acc){for(var a=o.p.parentNode;a&&a.style&&!a.classList.contains('scr')&&!a.classList.contains('ab');a=a.parentNode){var ah=px(a,'height');if(px(a,'width')>=300&&ah>=56&&ah<=76&&$$('i,div',a).some(function(x){var w=px(x,'width');return w>=18&&w<=26&&Math.abs(w-px(x,'height'))<1&&!x.children.length&&absLeft(x,a)>px(a,'width')*.8})){o.acc=2;break}}}}
    if(o.acc===1){var long=ACC[s];if(long){var snap=snapRow(o.p),old=o.n.nodeValue;if(old!==long)mutate(o.p,function(){o.n.nodeValue=long});if(!crowded(o.p))return;o.acc=2;o.n.nodeValue=old;snap()}}
    if(o.n.nodeValue!==s)mutate(o.p,function(){o.n.nodeValue=s});
  });
}

/* ───── 화면 만들기 ───── */
/* 사이트를 열어 둔 사이 새 버전이 배포되면, 새 화면과 예전 코드가 섞이지 않게 페이지를 새로 엶 */
var VER=(/v=(\d+)/.exec((D.querySelector('script[src*="app.js"]')||{}).src||'')||[])[1];
function fetchScr(id){
  if(cache[id])return Promise.resolve(D.importNode(cache[id],true));
  return fetch(id+EXT,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error(id);return r.text()}).then(function(h){
    var d=new DOMParser().parseFromString(h,'text/html'),s=d.querySelector('.scr');if(!s)throw new Error(id);
    var nv=(/app\.js\?v=(\d+)/.exec(h)||[])[1];if(nv&&VER&&nv!==VER)throw new Error('새 버전 '+nv);
    s.setAttribute('data-title',d.title);cache[id]=s;return D.importNode(s,true);
  });
}
function prefetch(P){
  var ids={};$$('[data-go]',P.el).forEach(function(e){ids[e.getAttribute('data-go')]=1});if(P.padGo)ids[P.padGo]=1;
  var list=Object.keys(ids).filter(function(i){return !cache[i]}).slice(0,12);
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
function isKeypad(k){var n=0;$$('p',k).forEach(function(p){if(/^\d$/.test(txt(p)))n++});return n>=10}
function hasBtn(k){
  if(k.querySelector('[data-go],[data-back]'))return true;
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
  var P={id:id,el:pg,scr:scr,sc:s,top:t,bar:b,sh:sh,title:scr.getAttribute('data-title')||'',flow:FLOW[id]||null,tm:[]};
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
var MI={chat:'M240-240 131-131q-14 14-32.5 6.5T80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Z',sms:'M240-240 131-131q-14 14-32.5 6.34Q80-132.31 80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Zm94.5-294.5Q346-546 346-563t-11.5-28.5Q323-603 306-603t-28.5 11.5Q266-580 266-563t11.5 28.5Q289-523 306-523t28.5-11.5Zm177 0Q523-546 523-563t-11.5-28.5Q500-603 483-603t-28.5 11.5Q443-580 443-563t11.5 28.5Q466-523 483-523t28.5-11.5Zm170 0Q693-546 693-563t-11.5-28.5Q670-603 653-603t-28.5 11.5Q613-580 613-563t11.5 28.5Q636-523 653-523t28.5-11.5Z',link:'M280-280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h140q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H280q-58.33 0-99.17 40.76-40.83 40.77-40.83 99Q140-422 180.83-381q40.84 41 99.17 41h140q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H280Zm75-170q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h250q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H355Zm185 170q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h140q58.33 0 99.17-40.76 40.83-40.77 40.83-99Q820-538 779.17-579q-40.84-41-99.17-41H540q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h140q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H540Z',camera:'M480-267q72 0 121-49t49-121q0-73-49-121.5T480-607q-73 0-121.5 48.5T310-437q0 72 48.5 121T480-267Zm0-60q-48 0-79-31.5T370-437q0-48 31-79t79-31q47 0 78.5 31t31.5 79q0 47-31.5 78.5T480-327ZM140-120q-24 0-42-18t-18-42v-513q0-23 18-41.5t42-18.5h147l55-66q8-11 20-16t26-5h184q14 0 26 5t20 16l55 66h147q23 0 41.5 18.5T880-693v513q0 24-18.5 42T820-120H140Z',album:'M345-377h391L609-548 506-413l-68-87-93 123Zm-85 177q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260Zm0-60h560v-560H260v560ZM140-80q-24 0-42-18t-18-42v-620h60v620h620v60H140Zm120-740h560v560H260v-560Z',close:'M480-438 270-228q-9 9-21 9t-21-9q-9-9-9-21t9-21l210-210-210-210q-9-9-9-21t9-21q9-9 21-9t21 9l210 210 210-210q9-9 21-9t21 9q9 9 9 21t-9 21L522-480l210 210q9 9 9 21t-9 21q-9 9-21 9t-21-9L480-438Z'};
function mi(n,sz,c){return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 -960 960 960" fill="'+(c||'#3c3f44')+'" aria-hidden="true"><path d="'+MI[n]+'"/></svg>'}
/* 오늘 날짜: 인사말, 출석 칸, D-day, 출석 달력을 실제 날짜에 맞춤 (화면 원본은 2026.12.21 기준) */
var WK=['일','월','화','수','목','금','토'];
function today0(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function dayKey(){var d=today0();return d.getFullYear()+'.'+p2(d.getMonth()+1)+'.'+p2(d.getDate())}
function dayText(){var d=today0();return (d.getMonth()+1)+'월 '+d.getDate()+'일'}
function liveDate(P){
  var T=today0(),B=new Date(2026,11,21),gap=Math.round((T-B)/864e5),root=P.scr;
  $$('p',root).forEach(function(p){var t=txt(p),m;
    if(t==='12월 21일 월요일')setText(p,dayText()+' '+WK[T.getDay()]+'요일');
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
  moved.forEach(function(c,k){put(c,i21-3+g+k)});setText(cellP,''+(21+g));cellP.style.left=((40-mw(cellP))/2)+'px';P.day0=21+g;
}
function mount(P){
  if(P.m)return;P.m=1;
  [function(){liveDate(P)},function(){widen(P)},respace,loosen,datePick,hotspots,keypad,switches,carousels,inputs,segs,tabs,timers,pageOptions,function(){if(SCR[P.id]&&!P.ovBase)SCR[P.id](P)},function(){if(!P.ovBase)calendar(P)},function(){if(!P.ovBase)consents(P)},function(){gauges(P)},function(){if(!P.ovBase)wire(P)},function(){leading(P)},function(){reflowText(P)},function(){if(!P.tp)tokenize(P)}].forEach(function(f){try{f(P)}catch(e){console.error(P.id,e)}});
}
function shown(P){
  try{hydrate(P)}catch(e){console.error(e)}
  try{if(P.id==='P-007')rollMoney(P)}catch(e){console.error(e)}
  try{if(P.id==='P-007')otterLoop(P)}catch(e){console.error(e)}
  try{P.onShow&&P.onShow()}catch(e){console.error(e)}
  D.title=P.title||'PTPAY';prefetch(P);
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
function st(id){return {i:idx,id:id}}
function done(){busy=Math.max(0,busy-1)}
function go(id,opt){
  opt=opt||{};if(busy)return;
  var cur=top(),host=hostOf(cur),j;
  if(COMMIT[id])commit(COMMIT[id]);
  if(cur.ov&&(id===host.id||(cur.sel&&cur.sel.indexOf(id)>=0))){history.back();return}
  for(j=idx-1;j>=0;j--){if(stack[j]&&!stack[j].ov&&stack[j].id===id){history.go(j-idx);return}}
  if(ROOT[id]){
    if(!cur.ov&&ROOT[cur.id]){swapRoot(id);return}
    for(j=0;j<idx;j++){if(stack[j]&&!stack[j].ov&&ROOT[stack[j].id]){pend=id;history.go(j-idx);return}}
    opt.replace=true;opt.kind='fade';
  }
  busy++;
  fetchScr(id).then(function(scr){
    var ov=splitOv(scr);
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
    return (opt.kind==='fade'?fade(host,P):push(host,P)).then(function(){if(rep)kill(host);else hide(host);shown(P)});
  }).then(done,function(e){done();console.error(e);location.href=id+EXT});
}
function swapRoot(id){
  var cur=top();busy++;
  (roots[id]?Promise.resolve(roots[id]):fetchScr(id).then(function(s){splitOv(s);return roots[id]=build(id,s)})).then(function(P){
    if(P===cur)return;
    stack[idx]=P;history.replaceState(st(id),'',id+EXT);stage.appendChild(P.el);reveal(P);mount(P);shown(P);
    return fade(cur,P).then(function(){hide(cur)});
  }).then(done,function(e){done();console.error(e);location.href=id+EXT});
}
function goBack(){if(busy)return;if(idx>0)history.back();else if(top().id!=='P-007')go('P-007',{replace:true,kind:'fade'})}
function popTo(j,id){
  var cur=top(),dead=stack.slice(j+1),from=hostOf(cur);stack.length=j+1;idx=j;
  if(cur.ov)closeOv(cur);
  function run(T){
    stack[j]=T;dead.forEach(function(d){if(!d.ov&&d!==from&&d!==T)kill(d)});
    var fin=function(){shown(T);if(pend){var p=pend;pend=null;if(T.id!==p)go(p)}};
    if(T===from){fin();return}
    if(swiped){swiped=0;reveal(T);kill(from);from.el.style.visibility='';from.el.style.transform='';from.el.style.zIndex='';fin();return}
    reveal(T);busy++;pop(from,T).then(function(){kill(from);done();fin()});
  }
  if(stack[j]&&!stack[j].ov)run(stack[j]);
  else{busy++;fetchScr(id).then(function(scr){var ov=splitOv(scr),P=build(id,scr);P.ovBase=!!ov;if(ROOT[id])roots[id]=P;stage.insertBefore(P.el,stage.firstChild);mount(P);done();run(P);if(ov)openOv(P,ov,id)},function(){done();location.reload()})}
}
window.addEventListener('popstate',function(e){
  var s=e.state;if(!s||s.i==null)return;finishAnims();
  if(s.i<idx)popTo(s.i,s.id);
  else if(s.i>idx){
    var cur=top(),host=hostOf(cur),id=s.id;idx=s.i;busy++;
    fetchScr(id).then(function(scr){var ov=splitOv(scr);if(ov){stack[idx]=openOv(host,ov,id);return}
      var P=build(id,scr);stage.appendChild(P.el);mount(P);stack[idx]=P;return push(host,P).then(function(){hide(host);shown(P)})}).then(done,function(){done();location.reload()});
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
  try{options(E,box)}catch(e){console.error(e)}
  try{OP.flow=FLOW[id]||null;tokenize(OP);hydrate(OP)}catch(e){console.error(e)}
  try{if(SCR[id])SCR[id](OP)}catch(e){console.error(e)}
  try{if(!ov.made){calendar(OP);wire(OP)}}catch(e){console.error(e)}
  D.title=ov.title||D.title;
  return E;
}
function closeOv(E){
  if(E.closed)return;E.closed=1;E.L.style.pointerEvents='none';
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
function toast(msg,bottom){
  $$('.tst',stage).forEach(function(t){t.remove()});
  var t=el('div','tst'),s=el('span');s.textContent=msg;t.appendChild(s);
  var cur=hostOf(top()),bh=cur.bar?cur.bar.getBoundingClientRect().height:0;
  t.style.bottom=(bh+(bottom||20)*Z())+'px';stage.appendChild(t);
  anim(t,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:220});
  setTimeout(function(){anim(t,[{opacity:1},{opacity:0}],{duration:220,easing:'ease-in'}).then(function(){t.remove()});t.style.opacity=0},1900);
}

/* 접근성: 누르는 요소에 역할·이름·키보드 이동 */
var KEYN={del:'지우기'};
function a11y(root){$$(PSEL,root).forEach(function(e){
  if(!e.hasAttribute('role'))e.setAttribute('role',e.hasAttribute('data-go')?'link':'button');
  if(!e.hasAttribute('tabindex'))e.tabIndex=0;
  var k=e.getAttribute('data-key'),t=$$('p',e).map(txt).filter(Boolean).join(' ');
  if(k)e.setAttribute('aria-label',KEYN[k]||k);
  else if(e.hasAttribute('data-back'))e.setAttribute('aria-label','뒤로 가기');
  else if(!t&&!e.hasAttribute('aria-label')){var g=e.getAttribute('data-go'),n=g&&ANAME[g];e.setAttribute('aria-label',n||(e.classList.contains('sw')?'켜기·끄기':'선택'))}
  if(e.classList.contains('sw')){e.setAttribute('role','switch');e.setAttribute('aria-checked',e.classList.contains('on'))}
})}
var ANAME={'P-007':'홈','P-008':'알림','P-009':'전체 메뉴','P-010':'검색'},a11yT=0;
function a11yWatch(){new MutationObserver(function(){if(a11yT)return;a11yT=setTimeout(function(){a11yT=0;a11y(stage)},120)}).observe(stage,{childList:true,subtree:true,attributes:true,attributeFilter:['data-act','data-go','class']})}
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
  var sb=null;
  stage.addEventListener('pointerdown',function(e){
    if(busy||idx<1||top().ov||e.target.closest('.car,.fld,[data-key],.ov'))return;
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
    if(!sb)return;var g=sb;sb=null;if(!g.on)return;
    setTimeout(function(){stage._noclick=0},80);
    var k=g.k,v=(e&&e.clientX!=null?e.clientX-g.x:0)/Math.max(1,Date.now()-g.t),ok=e&&e.type==='pointerup'&&(k>.33||(v>.45&&k>.06)),d=Math.max(120,(ok?1-k:k)*300);
    busy++;
    var ps=[anim(g.cur.el,[{transform:'translateX('+(k*100)+'%)'},{transform:'translateX('+(ok?100:0)+'%)'}],{duration:d,easing:'ease-out'})];
    if(g.prev){ps.push(anim(g.prev.el,[{transform:'translateX('+(-26*(1-k))+'%)'},{transform:'translateX('+(ok?0:-26)+'%)'}],{duration:d,easing:'ease-out'}));ps.push(anim(g.prev.sh,[{opacity:.12*(1-k)},{opacity:ok?0:.12}],{duration:d}))}
    g.cur.el.style.transform='translateX('+(ok?100:0)+'%)';
    Promise.all(ps).then(function(){
      done();g.cur.el.style.boxShadow='';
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
    if((t.closest('[data-tabs]')&&!ROOT[id])||(!top().ov&&sibling(P.id,id)))go(id,{replace:true,kind:'fade'});else go(id);
  },false);
  D.addEventListener('keydown',function(e){
    if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches(PSEL)&&stage.contains(e.target)){e.preventDefault();if(e.target.hasAttribute('data-key'))pressKey(e.target);else e.target.click();return}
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
  if(dots)pinCtl(P,dots);else amountCtl(P);
}
function pinCtl(P,dots){
  var v='',first=null,lock=0,ON='#1c2340',OFF='#e8e8e8',two=/설정|재설정/.test(P.title)&&P.id!=='P-006';
  var head=findP(P.scr,/비밀번호|입력/,16),msg=head?head.nextElementSibling:null,h0=head?txt(head):'',m0=msg?txt(msg):'',mc=msg?msg.style.color:'';
  function paint(){dots.forEach(function(d,i){var on=i<v.length;if(on&&!d._on)d.animate([{transform:'scale(.5)'},{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});d._on=on;d.style.background=on?ON:OFF})}
  function say(h,m,err){if(head&&h)setText(head,h);if(msg&&m!=null){setText(msg,m);msg.style.color=err?'#e5484d':mc}}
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
    lock=1;
    var box=dots[0].parentNode,sp=el('div','spin');sp.style.top=(px(box,'top')+52)+'px';sp.style.left=(px(box,'left')+px(box,'width')/2)+'px';
    later(P,function(){box.parentNode.appendChild(sp)},120);
    later(P,function(){sp.remove();lock=0;if(P.padGo)go(P.padGo)},720);
  };
  P.onShow=function(){v='';first=null;lock=0;paint();if(two)say(h0,m0)};
  paint();
}
function amountCtl(P){
  var ap=null;$$('p',P.scr).forEach(function(p){if(!ap&&px(p,'fontSize')>=28&&/^[\d,]+$/.test(txt(p)))ap=p});
  if(!ap||!P.flow)return;
  var f=P.flow,d=DEF[f],unit=ap.nextElementSibling,blk=ap.parentNode.parentNode,sub=null;
  $$('p',blk).forEach(function(p){if(!sub&&p!==ap&&p!==unit&&/[\d,]{3,}(원|P)?$/.test(txt(p)))sub=p});
  ap._ctl=1;if(sub)sub._ctl=1;
  var col=ap.style.color,scol=sub?sub.style.color:'',st0=sub?txt(sub):'',pre=st0.replace(/[\d,]+(원|P)?$/,''),suf=(/(원|P)$/.exec(st0)||[''])[0];
  var T=tx(f),v=T.amt||0,cta=null,sub2=null;
  if(f==='charge'&&sub){sub2=sub.cloneNode(true);sub2._ctl=1;sub2.style.top=(px(sub,'top')+20)+'px';sub.parentNode.insertBefore(sub2,sub.nextSibling);sub.parentNode.style.overflow='visible';grow(sub.parentNode,20)}
  function acc(){return accBal(bankOf(P))}
  function mid(p){p.style.left=((px(p.parentNode,'width')-mw(p))/2)+'px'}
  $$('[data-go]',P.el).forEach(function(e){if(px(e,'height')>=44&&px(e,'width')>=200)cta=e});
  function max(){return f==='charge'?Math.min(acc(),Math.max(0,2000000-S.bal)):f==='point'?12000:S.bal}
  var FULL='보유 한도 200만원을 모두 채워 충전하실 수 없습니다.';
  function full(){return f==='charge'&&S.bal>=2000000}
  function over(){return v>max()}
  function paint(){
    setText(ap,fmt(v));ap.style.color=v?col:'#c4c4c4';if(unit)unit.style.color=v?col:'#c4c4c4';
    if(sub){
      if(full()){setText(sub,'보유 한도 200만원을 모두 채웠습니다.');sub.style.color=scol}
      else if(over()){setText(sub,f==='charge'?(v>acc()?bankOf(P)+' 계좌 잔액이 부족합니다.':'보유 한도 200만원을 넘을 수 없습니다.'):f==='point'?'보유 포인트 12,000P까지 전환할 수 있습니다.':'보유 머니가 부족합니다. 현재 '+fmt(S.bal)+'원');sub.style.color='#e5484d'}
      else{setText(sub,pre+fmt(/후/.test(pre)?S.bal+d.sign*v:S.bal)+suf);sub.style.color=scol}
      if(sub2){sub2.textContent=full()?'송금하거나 사용하신 뒤 충전하실 수 있습니다.':over()?(v>acc()?'현재 계좌 잔액 '+fmt(acc())+'원':'최대 '+fmt(max())+'원까지 충전하실 수 있습니다.'):'충전 후 계좌 잔액 '+fmt(acc()-v)+'원';sub2.style.color=scol;mid(sub2);mid(sub)}
    }
    if(cta){var cb=cta;cb.style.background=full()?'#d5d9e0':'#1c2340'}
    T.amt=v;if(f==='charge'||f==='withdraw')T.bank=bankOf(P);save();
  }
  P.onKey=function(k){
    var n=k==='del'?Math.floor(v/10):parseInt(String(v)+k,10);
    if(full()&&k!=='del'){shake(ap.parentNode);toast(FULL);return}
    if(n>(f==='charge'?2000000:99999999)){shake(ap.parentNode);return}
    v=n;paint();if(over())shake(ap.parentNode);
  };
  $$('p',P.scr).forEach(function(p){
    var t=txt(p),m=/^\+(\d+)만$/.exec(t),c=p.parentNode;
    if(!m&&t!=='전액')return;
    c.setAttribute('data-act','1');c._act=function(){if(full()){toast(FULL);return}v=m?v+m[1]*10000:max();paint();if(over())shake(ap.parentNode);buzz(6)};
  });
  P.before=function(id,e){
    if(e!==cta)return;
    if(full()){toast(FULL);return false}
    if(v<=0){shake(ap.parentNode);toast('금액을 입력해 주세요.');return false}
    if(over()){shake(ap.parentNode);if(f==='send'){go('P-090');return false}if(f==='charge'&&v>acc()){go('P-140');return false}toast(f==='charge'?'충전 한도를 넘었습니다.':f==='point'?'보유 포인트를 넘었습니다.':'보유 머니가 부족합니다.');return false}
    if(f==='send'&&v>500000){go('P-091');return false}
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
    var n=ks.length,maxX=Math.max(0,lastR+off-W+Math.min(60,px(ks[0],'left'))),i=0,x=0,dots=null;
    function pos(k){return Math.min(k*step,maxX)}
    function set(k,quick){i=Math.max(0,Math.min(n-1,k));while(i>0&&pos(i)===pos(i-1)&&pos(i)===maxX&&pos(i-1)>=maxX)i--;var to=-pos(i);tr.animate([{transform:'translateX('+x+'px)'},{transform:'translateX('+to+'px)'}],{duration:RM?1:(quick?200:380),easing:EASE});x=to;tr.style.transform='translateX('+x+'px)';dots&&dots(i);P.onCar&&P.onCar(i,c)}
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
        dots=function(k){var a=Math.round(k*(bs.length-1)/Math.max(1,n-1)),xx=0;if(n===bs.length)a=k;bs.forEach(function(b,q){var w=q===a?act.w:ina.w;b.style.left=xx+'px';b.style.width=w+'px';b.style.background=q===a?act.f:ina.f;xx+=w+gap})};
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
    });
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
  var t0=null,dur=RM?1:800;o.hold=1;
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
  /* 잔액 가리기 */
  var eye=null,lab=findP(P.scr,/^보유 머니$/);if(lab&&lab.nextElementSibling&&lab.nextElementSibling.tagName==='I')eye=lab.nextElementSibling;
  var balP=findP(P.scr,/^128,500$/,28);
  tokenize(P);P.tp.forEach(function(o){if(o.p===balP){o.mask=1;P.balT=o}});
  if(eye){var hit=el('div');hit.style.cssText='left:'+(px(eye,'left')-9)+'px;top:'+(px(eye,'top')-9)+'px;width:36px;height:36px';eye.parentNode.appendChild(hit);hit.setAttribute('data-act','1');hit.setAttribute('aria-label','보유 머니 숨기기·보기');
    hit._act=function(){S.hide=!S.hide;save();eye.style.opacity=S.hide?.45:1;hydrate(P);if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility=S.hide?'hidden':''};
    if(S.hide){eye.style.opacity=.45;if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility='hidden'}}
  P.onShow=function(){
    if(P.lastBal!=null&&P.lastBal!==S.bal&&P.balT&&!S.hide){var d=S.bal-P.lastBal;countTo(P,P.balT,P.lastBal,S.bal);if(d>0)later(P,function(){burst(P,P.balT.p,{n:14,y:.5,power:.7})},200);later(P,function(){toast((d>0?'+':'-')+fmt(Math.abs(d))+'원 · 보유 머니 '+fmt(S.bal)+'원')},350)}
    P.lastBal=S.bal;
  };
};
/* 이용내역: 방금 한 거래를 목록 맨 위에 추가 */
SCR['P-069']=function(P){
  var grp=null,tpl={};
  $$('p',P.scr).forEach(function(p){var t=txt(p),g=p.parentNode;if(/^12월 \d+일 \(.\)$/.test(t)&&g.querySelectorAll('[data-go]').length===1&&!grp)grp=g});
  $$('[data-go]',P.scr).forEach(function(r){var t=txt(r);if(px(r,'width')<300)return;if(/머니 충전/.test(t)&&!tpl.charge)tpl.charge=r;if(/머니 송금/.test(t)&&!tpl.send)tpl.send=r;if(/QR 결제/.test(t)&&!tpl.pay)tpl.pay=r});
  var ym=findP(P.scr,/^2026년 12월$/);
  if(ym){var hb=ym.parentNode;hb.setAttribute('data-act','1');hb.style.setProperty('--ps',.97);
    hb._act=function(){openSheet(P,'P-162',function(d){var ymv=calYM();
      var g=$$('div',P.scr).filter(function(x){return x._seg})[0];if(!g)return;
      var first=g.children[0];if(first&&first._sel){var k=P.onSeg;P.onSeg=function(){};first._sel();P.onSeg=k}
      autoFilter(P,g,'날짜',function(r){for(var a=r;a&&a!==P.scr;a=a.parentNode){var h=[].filter.call(a.children,function(c){return c.tagName==='P'&&/^12월 \d+일/.test(txt(c))})[0];if(h)return (ymv[0]===2026&&ymv[1]===12)&&txt(h).indexOf('12월 '+d+'일')===0}return false});
      setText(ym,ymv[0]+'년 '+ymv[1]+'월 '+d+'일');toast(ymv[1]+'월 '+d+'일 내역입니다. 칩을 누르면 전체 기간으로 돌아갑니다.');
      P.dayOn=1;
    })};
    var os=P.onSeg;P.onSeg=function(label,i,g){if(P.dayOn){P.dayOn=0;setText(ym,'2026년 12월')}chipDefault(P,label,g)};
  }
  if(!grp)return;var list=grp.parentNode,done=0,head=null;
  var prev=P.onShow;
  P.onShow=function(){
    prev&&prev();
    var L=(S.log||[]).slice().reverse();
    if(done<L.length)$$('div',P.scr).forEach(function(g){if(!g._seg)return;if(g._f){g._f.snap.forEach(function(o){o[0].style.top=o[1];o[0].style.height=o[2];o[0].style.display=o[3]});if(g._f.empty)g._f.empty.remove();g._f=null}var c=g.children[0];if(c&&c._sel){var keep=P.onSeg;P.onSeg=function(){};c._sel();P.onSeg=keep}});
    for(;done<L.length;done++){
      var e=L[done],src=tpl[e.f==='withdraw'?'send':e.f]||tpl.send;if(!src||e.f==='point')continue;
      var first=[].slice.call(list.children).filter(function(c){return c.tagName==='DIV'&&c.querySelector('[data-go]')}).sort(function(a,b){return px(a,'top')-px(b,'top')})[0];
      if(!first)return;
      var row=src.cloneNode(true),ps=$$('p',row),time=(e.at||'').slice(-5);
      var title=e.f==='charge'?'머니 충전':e.f==='send'?e.to||'송금':e.f==='withdraw'?'머니 출금':e.f==='fx'?e.c+' 환전':'GS25 역삼점';
      var sub=e.f==='charge'?'하나은행 3107 · '+time:e.f==='send'?'머니 송금 · '+time:e.f==='withdraw'?'하나은행 3107 · '+time:e.f==='fx'?(e.m==='b'?'살 때 · ':'팔 때 · ')+time:'QR 결제 · '+time;
      var g=grp.cloneNode(false),hp=grp.querySelector('p').cloneNode(true),box=grp.children[1].cloneNode(false);
      if(!head){hp.textContent=dayText()+' ('+WK[today0().getDay()]+') · 오늘';g.appendChild(hp);box.appendChild(row);g.appendChild(box);
        var slot=px(grp,'height')+20,t0=px(first,'top');
        [].forEach.call(list.children,function(c){if(c.style&&px(c,'top')>=t0-1)c.style.top=(px(c,'top')+slot)+'px'});
        g.style.top=t0+'px';g.style.height=px(grp,'height')+'px';box.style.height='68px';row.style.top='0px';list.appendChild(g);grow(list,slot);head={g:g,box:box,n:1};
      }else{
        [].forEach.call(head.box.children,function(c){c.style.top=(px(c,'top')+68)+'px'});row.style.top='0px';head.box.insertBefore(row,head.box.firstChild);head.n++;
        head.box.style.height=(68*head.n)+'px';var gb=px(head.g,'top')+px(head.g,'height');head.g.style.height=(px(head.g,'height')+68)+'px';
        [].forEach.call(list.children,function(c){if(c!==head.g&&c.style&&px(c,'top')>=gb-1)c.style.top=(px(c,'top')+68)+'px'});grow(list,68);
      }
      ps[0].textContent=title;ps[1].textContent=sub;if(e.f==='fx'){var fi=$$('i,div',row).filter(function(x){return /\/i\//.test(bgUrl(x))})[0];if(fi)fi.style.background='url(../i/f1nxhde3.png) center/100% 100% no-repeat'}
      var ap=ps.filter(function(x){return /^[+\-][\d,]+$/.test(txt(x))})[0];if(ap){var un=ap.nextElementSibling,bx=ap.parentNode,R0=px(bx,'left')+px(bx,'width');ap.textContent=(((e.f==='fx'?e.m==='s':DEF[e.f].sign>0)?'+':'-')+fmt(e.amt));row._fit=function(){var w=mw(ap);if(!w)return;if(un&&bx!==row){un.style.left=(w+1)+'px';var W1=w+1+mw(un);bx.style.width=W1+'px';bx.style.left=(R0-W1)+'px'}};row._fit()}
      row.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:380,easing:EASE});
    }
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
  var list=base.parentNode.parentNode;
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
  P.calTap=function(d,y,m,c,isPast,stamp){toast(stamp?m+'월 '+d+'일은 출석을 완료한 날입니다.':isPast?m+'월 '+d+'일은 출석하지 않은 날입니다.':'출석은 당일에만 하실 수 있습니다.')};
  var btnP=findP(P.el,/오늘 출석하고/),btn=btnP?btnP.closest('div[style*="border-radius"]')||btnP.parentNode:null;
  if(!btn)return;
  while(btn.parentNode&&px(btn,'height')<44&&!btn.parentNode.classList.contains('ab')&&!btn.parentNode.classList.contains('scr'))btn=btn.parentNode;
  var today=null,stamp=null;
  $$('p',P.scr).forEach(function(p){if(txt(p)===''+(P.day0||21)&&px(p,'fontSize')===14&&px(p.parentNode,'width')===40)today=p.parentNode.parentNode});
  if(today)[].forEach.call(today.parentNode.parentNode.querySelectorAll('i'),function(e){if(!stamp&&/\.png/.test(bgUrl(e))&&px(e,'width')===48)stamp=e});
  function setDone(animate){
    setText(btnP,'오늘 출석을 완료했습니다');btn.style.background='#e8e8e8';btnP.style.color='#8a8a8a';btn.removeAttribute('data-act');btn._act=null;
    var sw=function(re,fn,fs){$$('p',P.scr).forEach(function(p){var t=txt(p);if(re.test(t)&&(!fs||px(p,'fontSize')===fs))setText(p,fn(t))})};
    sw(/^3$/,function(){return '4'},36);sw(/^4일 더 출석 시/,function(t){return t.replace('4일','3일')});sw(/^연속 3일째$/,function(){return '연속 4일째'});sw(/^7일까지 4일 남음$/,function(){return '7일까지 3일 남음'});
    var acc=findP(P.scr,/^12월 누적$/);if(acc&&acc.nextElementSibling)setText(acc.nextElementSibling,'40');
    $$('div',P.scr).forEach(function(b){var par=b.parentNode,h=px(b,'height');if(h>=3&&h<=8&&!b.children.length&&par.children.length<=2&&px(par,'width')>=200&&px(b,'width')<px(par,'width')-10&&px(b,'left')===0&&/1c2340|rgb\(28, 35, 64\)/i.test(b.style.background)){b.style.transition='width .6s '+EASE;b.style.width=(px(par,'width')*4/7)+'px'}});
    if(P.pulse){P.pulse.cancel();P.pulse=null}if(today){today.removeAttribute('data-act');today._act=null}
    if(today&&stamp&&!today._done){today._done=1;var s=stamp.cloneNode(true);s.style.left=px(today,'left')+'px';s.style.top=px(today,'top')+'px';today.style.visibility='hidden';today.parentNode.appendChild(s);
      if(animate)s.animate([{transform:'scale(2.2) rotate(-18deg)',opacity:0},{transform:'scale(.9) rotate(0)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],{duration:460,easing:'cubic-bezier(.3,1.3,.5,1)'})}
  }
  /* 머리 아이콘: 노란 바탕에 묻히지 않게 뒤에 흰 빛과 반짝임 */
  var hic=null;$$('i,div',P.scr).forEach(function(e){if(!hic&&bgUrl(e)&&px(e,'width')>=56&&px(e,'width')<=80&&absTop(e,P.scr)<220&&absLeft(e,P.scr)>220)hic=e});
  if(hic){var gl=el('div'),w=px(hic,'width');gl.style.cssText='left:'+(px(hic,'left')-w*.35)+'px;top:'+(px(hic,'top')-w*.35)+'px;width:'+(w*1.7)+'px;height:'+(w*1.7)+'px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.95) 0,rgba(255,255,255,.6) 38%,rgba(255,255,255,0) 70%);pointer-events:none';
    hic.parentNode.insertBefore(gl,hic);hic.style.mixBlendMode='normal';hic.style.backgroundImage='url(../i/cal-cut.png)';hic.style.filter='drop-shadow(0 6px 10px rgba(160,100,0,.28))';
    if(!RM){hic.animate([{transform:'translateY(0) rotate(-3deg)'},{transform:'translateY(-5px) rotate(3deg)'},{transform:'translateY(0) rotate(-3deg)'}],{duration:3200,iterations:Infinity,easing:'ease-in-out'});gl.animate([{opacity:.75,transform:'scale(.94)'},{opacity:1,transform:'scale(1.06)'},{opacity:.75,transform:'scale(.94)'}],{duration:3200,iterations:Infinity,easing:'ease-in-out'})}}
  if(today&&S.att!==dayKey()){today.setAttribute('data-act','1');today._act=function(){if(btn._act)btn._act()};
    if(!RM){var ring=today.children[0];if(ring)P.pulse=ring.animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:1400,iterations:Infinity,easing:'ease-in-out'})}}
  if(S.att===dayKey()){later(P,function(){setDone(false)},0);return}
  btn.setAttribute('data-act','1');
  btn._act=function(){S.att=dayKey();save();setDone(true);buzz([12,50,20]);later(P,function(){var st=today&&today.parentNode.lastElementChild;burst(P,st||btn,{n:16,y:.5,power:.75})},300);later(P,function(){toast('10머니가 적립되었습니다.')},380)};
};
/* 계좌 추가: 대표 은행 8곳 + '더보기'로 나머지 금융사를 같은 화면에 펼침 */
SCR['P-074']=function(P){
  var G=(P.opts||[])[0];if(!G||G.ks.length<8)return;
  /* 선택된 타일만 커져 줄이 어긋나던 것을 같은 크기로 맞춤 */
  G.ks.forEach(function(t,i){var r=t.parentNode;t.style.left=((i%4)*84)+'px';t.style.top='0px';t.style.width='76px';t.style.height='90px';r.style.height='90px';r.style.top=(Math.floor(i/4)*98)+'px';
    var ic=t.querySelector('i,div'),p=t.querySelector('p');if(ic){ic.style.left='18px';ic.style.top='14px'}if(p){p.style.top='62px';p.style.left=((76-mw(p))/2)+'px'}
    if(isSel(t))t.style.boxShadow='inset 0 0 0 1.5px #1c2340'});
  var last=G.ks[G.ks.length-1],rowEl=last.parentNode,grid=rowEl.parentNode,rh=px(rowEl,'height'),gap=px(rowEl,'top')-(px(grid.children[0],'top')+px(grid.children[0],'height'));
  var btn=mk('left:'+((px(grid,'width')-132)/2)+'px;top:'+(px(grid,'height')+12)+'px;width:132px;height:36px;border-radius:18px;background:#ffffff;box-shadow:inset 0 0 0 1px #d9d9d9');
  btn.appendChild(mk('left:0;top:11px;width:100%;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.084px;color:#1f1f1f','금융사 더보기'));
  grid.appendChild(btn);grid.style.overflow='visible';grow(grid,48);btn.setAttribute('data-act','1');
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
      btn.style.display='none';grid.appendChild(row);grow(grid,rh+gap-48);
      ts.forEach(function(t){var p=[].filter.call(t.children,function(x){return x.tagName==='P'}).pop();if(!p)return;p.style.left=((px(t,'width')-mw(p))/2)+'px';t.setAttribute('data-act','1');t.style.setProperty('--ps',.985);t._act=function(){pick(G,t)};G.ks.push(t)});
      row.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:280,easing:EASE});
    });
  };
};
/* 날짜 칸·달력 아이콘을 누르면 달력 시트가 뜨고, 고른 날짜가 칸에 들어감 */
function openSheet(host,id,onOk){
  if(busy)return;busy++;
  fetchScr(id).then(function(scr){var ov=splitOv(scr);if(!ov)return;S.pickDate=null;S.pickYM=null;idx++;var E=stack[idx]=openOv(host,ov,id);history.pushState(st(id),'',id+EXT);
    E.onOk=function(){var d=+S.pickDate||0;if(!d){$$('p',E.L).forEach(function(p){var c=p.parentNode;if(/^\d{1,2}$/.test(txt(p))&&/rgb\(28, 35, 64\)|#1c2340/i.test(c.style.background))d=+txt(p)})}onOk(d||21)};
    $$('[data-go]',E.L).forEach(function(e){if(e.getAttribute('data-go')!==host.id)e.removeAttribute('data-go')});
  }).then(done,done);
}
function datePick(P){
  $$('div',P.scr).forEach(function(b){
    if(!/inset/.test(b.style.boxShadow)||b.hasAttribute('data-go')||b.closest('[data-go]')||px(b,'height')<40||px(b,'height')>56)return;
    var p=[].filter.call(b.children,function(c){return c.tagName==='P'})[0];if(!p||!/^\d{4}\.\d\d\.\d\d/.test(txt(p)))return;
    b.setAttribute('data-act','1');b.style.setProperty('--ps',.985);
    b._act=function(){openSheet(P,'P-162',function(d){var t=txt(p),ym=calYM(),wk=['일','월','화','수','목','금','토'][new Date(ym[0],ym[1]-1,d).getDay()];setText(p,t.replace(/^\d{4}\.\d\d\.\d\d( \(.\))?/,function(m,w){return ym[0]+'.'+p2(ym[1])+'.'+p2(d)+(w?' ('+wk+')':'')}));b.animate([{boxShadow:'inset 0 0 0 1.5px #1c2340'},{boxShadow:b.style.boxShadow}],{duration:600})})};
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
    var c=CARD[/f1i6py6y/.test(u)?1:0];
    var m=mk('background:#ffffff;border-radius:20px;overflow:hidden');
    var card=mk('left:36px;top:24px;width:240px;height:320px;border-radius:20px;background:url('+c[0]+') center/cover no-repeat');
    card.appendChild(mk('left:20px;top:36px;width:200px;text-align:center;white-space:pre-line;font-size:20px;font-weight:700;line-height:1.2;letter-spacing:-.4px;color:#1c2340',c[1]));
    m.appendChild(card);
    m.appendChild(mk('left:24px;top:364px;width:264px;text-align:center;font-size:18px;font-weight:700;line-height:1;letter-spacing:-.36px;color:#1f1f1f',sent?who+' 님에게 보낸 선물':who+' 님이 보낸 선물'));
    m.appendChild(mk('left:24px;top:390px;width:264px;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.28px;color:#707070',sub));
    var box=mk('left:24px;top:420px;width:264px;height:52px;background:#eef0f3;border-radius:12px');
    box.appendChild(mk('left:16px;top:19px;width:232px;text-align:center;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.28px;color:#3c3f44','“'+c[1].replace(/\n/g,' ')+'.”'));m.appendChild(box);
    var can=!sent&&state==='받기';
    var b1=mk('left:24px;top:492px;width:'+(can?100:264)+'px;height:48px;border-radius:4px;background:#ffffff;box-shadow:inset 0 0 0 1px #d9d9d9');
    b1.appendChild(mk('left:0;top:16px;width:100%;text-align:center;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.32px;color:#1f1f1f','닫기'));b1.setAttribute('data-back','1');m.appendChild(b1);
    if(can){
      var b2=mk('left:132px;top:492px;width:156px;height:48px;border-radius:4px;background:#1c2340');
      b2.appendChild(mk('left:0;top:16px;width:100%;text-align:center;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.32px;color:#ffffff','받기'));
      b2.setAttribute('data-act','1');b2._act=function(){
        var amt=money?num(money[1]):0;S.bal+=amt;S.gift=S.gift||{};S.gift[who]=1;save();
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
function inputs(P){
  $$('div',P.el).forEach(function(b){
    var h=px(b,'height'),w=px(b,'width');
    if(w<120||h<40||!/inset/.test(b.style.boxShadow)||b.hasAttribute('data-go')||b.closest('[data-go]')||b.querySelector('[data-go],div'))return;
    var ps=[].filter.call(b.children,function(c){return c.tagName==='P'});if(!ps.length||ps.length>2)return;
    var p=ps[0],t=txt(p),cnt=ps[1]&&/^\d+ \/ [\d,]+$/.test(txt(ps[1]))?ps[1]:null;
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
    ps.forEach(function(q){if(/^(사용 완료|기간 만료)$/.test(txt(q))&&px(q,'fontSize')<=13){q.style.color='#707070';var bd=q.parentNode;if(bd!==c&&px(bd,'height')<=26)bd.style.background='#eef0f3'}});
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
  if(!F.empty){F.empty=el('p');F.empty.style.cssText='left:0;width:100%;top:48px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.28px;color:#8a8a8a;line-height:1';F.empty.textContent='해당하는 내역이 없습니다.';F.lca.appendChild(F.empty)}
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
    f.animate([{opacity:.9},{opacity:0}],{duration:420,easing:'ease-out'}).onfinish=function(){f.remove();go(id);P.shot=0};return false;
  };
};

/* ───── 시작 ───── */
function fit(){stage.style.setProperty('--z',stage.clientWidth/W)}
function boot(){
  var scr=D.querySelector('body>.scr'),id=D.body.getAttribute('data-screen');if(!scr)return;
  var vp=D.querySelector('meta[name=viewport]');if(vp)vp.setAttribute('content','width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover');
  stage=el('div');stage.id='stage';D.body.appendChild(stage);fit();window.addEventListener('resize',fit);window.addEventListener('orientationchange',function(){setTimeout(fit,60)});window.addEventListener('load',fit);window.addEventListener('pageshow',fit);if(window.visualViewport)window.visualViewport.addEventListener('resize',fit);if(window.ResizeObserver)new ResizeObserver(fit).observe(stage);[50,250,800].forEach(function(t){setTimeout(fit,t)});
  var hs=history.state;
  if(id==='P-001'&&!(hs&&hs.i)){S=fresh();save()}
  scr.setAttribute('data-title',D.title);cache[id]=scr.cloneNode(true);
  var ov=splitOv(scr),P=build(id,scr);if(ROOT[id])roots[id]=P;P.ovBase=!!ov;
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
function hKV(rows){return '<div style="background:#eef0f3;border-radius:12px;padding:6px 16px;margin-top:16px">'+rows.map(function(r,i){return '<div style="display:flex;justify-content:space-between;gap:16px;padding:10px 0;'+(i?'border-top:1px solid #dde1e6':'')+'"><p style="font-size:14px;font-weight:500;color:#707070;flex:none">'+esc(r[0])+'</p><p style="font-size:14px;font-weight:600;color:#1f1f1f;text-align:right">'+esc(r[1])+'</p></div>'}).join('')+'</div>'}
function hBtn(label,kind,flex){return '<div data-b="'+kind+'" style="height:48px;flex:'+(flex||1)+';border-radius:4px;display:flex;align-items:center;justify-content:center;'+(kind==='ok'?'background:#1c2340':'background:#fff;box-shadow:inset 0 0 0 1px #d9d9d9')+'"><p style="font-size:16px;font-weight:600;letter-spacing:-.16px;color:'+(kind==='ok'?'#fff':'#1f1f1f')+'">'+esc(label)+'</p></div>'}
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
    return '<div class="rw" data-pick="'+i+'" style="display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 16px;margin-top:8px;border-radius:12px;'+(on?'background:#fffaeb;box-shadow:inset 0 0 0 1.5px #1f1f1f':'background:#fff;box-shadow:inset 0 0 0 1px #e4e7eb')+'">'+(it.ic||it.mi?'<div style="flex:none;width:36px;height:36px;border-radius:50%;background:'+(it.bg||'#eef0f3')+' '+(it.img?'url('+it.img+') center/cover':'')+';display:flex;align-items:center;justify-content:center">'+(it.mi?mi(it.mi,20):'<p style="font-size:14px;font-weight:700;color:#3c3f44">'+(it.img?'':esc(it.ic))+'</p>')+'</div>':'')+
      '<div style="flex:1;min-width:0"><p style="font-size:15px;font-weight:600;letter-spacing:-.15px;color:#1f1f1f;line-height:1.35">'+esc(t)+'</p>'+(s?'<p style="font-size:13px;font-weight:500;color:#707070;line-height:1.4;margin-top:2px">'+esc(s)+'</p>':'')+'</div>'+(it.r?'<p style="flex:none;font-size:14px;font-weight:600;color:#1f1f1f">'+esc(it.r)+'</p>':'')+'</div>'}).join('');
  m.innerHTML='<div class="fl" style="padding:10px 16px 20px"><div style="width:36px;height:4px;border-radius:2px;background:#d9d9d9;margin:0 auto 18px"></div>'+
    '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px"><p style="'+T1+'">'+esc(o.title)+'</p><div data-x="1" style="flex:none;width:24px;height:24px;display:flex;align-items:center;justify-content:center">'+mi('close',24,'#1f1f1f')+'</div></div>'+
    (o.body?'<p style="'+T2+';margin-top:6px">'+esc(o.body)+'</p>':'')+(o.input?'<div style="margin-top:16px;border-radius:12px;box-shadow:inset 0 0 0 1px #d9d9d9"><input class="fld" '+(o.input.num?'inputmode="numeric" ':'')+(o.input.max?'maxlength="'+o.input.max+'" ':'')+'placeholder="'+esc(o.input.ph||'')+'" value="'+esc(o.input.value||'')+'" autocomplete="off"></div>'+(o.input.help?'<p style="font-size:13px;font-weight:500;color:#707070;line-height:1.45;margin-top:8px">'+esc(o.input.help)+'</p>':''):'')+
    (o.rows?hKV(o.rows):'')+(o.html||'')+(items?'<div style="margin-top:8px">'+items+'</div>':'')+
    (o.ok?'<div style="display:flex;gap:8px;margin-top:20px">'+(o.cancel?hBtn(o.cancel,'no',.6):'')+hBtn(o.ok,'ok',1)+'</div>':'')+'</div>';
  wireBtns(m,o);var inp=m.querySelector('input.fld');
  if(inp){var bx=inp.parentNode;inp.addEventListener('focus',function(){bx.style.boxShadow='inset 0 0 0 1.5px #1c2340'});inp.addEventListener('blur',function(){bx.style.boxShadow='inset 0 0 0 1px #d9d9d9'})}
  var h=measure(P,m,360);m.style.width='360px';m.style.height=h+'px';m.style.left='0px';m.style.top='0px';
  idx++;var E=stack[idx]=openOv(P,{H:h,mods:[m],made:1},P.id);history.pushState(st(P.id),'',P.id+EXT);return E;
}
/* 탭을 바꾸면 보여 줄 내용 */
function hList(rows){return rows.map(function(r){return '<div style="display:flex;align-items:center;gap:12px;padding:16px;margin-bottom:12px;border-radius:16px;background:#fff;box-shadow:inset 0 0 0 1px #e4e7eb"><div style="flex:1;min-width:0">'+(r[3]?'<p style="display:inline-block;font-size:12px;font-weight:600;color:#575a5c;background:#eef0f3;border-radius:4px;padding:3px 6px;line-height:1.2;margin-bottom:8px">'+esc(r[3])+'</p>':'')+'<p style="font-size:15px;font-weight:600;letter-spacing:-.15px;line-height:1.4;color:#1f1f1f">'+esc(r[0])+'</p><p style="font-size:13px;font-weight:500;line-height:1.45;color:#707070;margin-top:4px">'+esc(r[1])+'</p></div>'+(r[2]?'<p style="flex:none;font-size:14px;font-weight:600;color:#1f1f1f">'+esc(r[2])+'</p>':'')+'</div>'}).join('')}
function hH(t){return '<p style="font-size:16px;font-weight:700;letter-spacing:-.16px;line-height:1.35;color:#1f1f1f;margin:8px 0 12px">'+esc(t)+'</p>'}
function hP(t){return '<p style="'+T2+';margin-bottom:24px">'+esc(t)+'</p>'}
function hUL(a){return '<div style="margin-bottom:24px">'+a.map(function(t){return '<div style="display:flex;gap:8px;margin-bottom:10px"><p style="flex:none;font-size:14px;color:#8a8a8a;line-height:1.55">·</p><p style="'+T2+'">'+esc(t)+'</p></div>'}).join('')+'</div>'}
var ALT={
 'P-055':{1:function(){return hList([['여름 휴가 환전 기획전','2026.07.01(수) ~ 08.31(월) · 환율 우대 80%','종료','외화'],['추석 맞이 용돈 봉투 기획전','2026.09.14(월) ~ 10.05(월) · 봉투 꾸미기 무료','종료','경조사'],['가을 적금 특판 기획전','2026.10.01(목) ~ 11.15(일) · 최고 연 4.2%','종료','적금·예금'],['수능 응원 선물 기획전','2026.11.02(월) ~ 11.19(목) · 선물 카드 12종','종료','선물']])}},
 'P-058':{1:function(){return hH('기본 금리')+hKV([['12개월 (세전)','연 3.5%'],['중도 해지 시','연 0.5%'],['만기 후 1개월 이내','연 1.0%']]).replace('margin-top:16px','margin:0 0 24px')+hH('우대 금리')+hKV([['출석체크 월 20일 이상','연 +0.5%p'],['자동충전 연결','연 +0.3%p'],['첫 적금 가입','연 +0.2%p'],['최대 우대 금리','연 +1.0%p']]).replace('margin-top:16px','margin:0 0 24px')+hP('금리는 2026.12.21 기준이며 가입일의 고시 금리가 적용됩니다.')},
            2:function(){return hH('가입 전 확인해 주세요')+hUL(['이 상품은 예금자보호법에 따라 원금과 이자를 합해 1인당 최고 1억 원까지 보호됩니다.','만기 전에 해지하면 약정 금리보다 낮은 중도 해지 금리가 적용됩니다.','우대 금리는 조건을 충족한 달의 납입분에만 적용됩니다.','이자에는 이자소득세 15.4%가 부과됩니다.','납입일에 보유 머니가 부족하면 해당 일자의 납입은 이루어지지 않습니다.'])+hH('상품 설명서')+hList([['매일모아 적금 상품 설명서','2026.12.01 개정 · PDF 412KB','보기'],['적금 거래 기본 약관','2026.11.01 시행 · PDF 286KB','보기']])}},
 'P-088':{1:function(){return hP('시행일이 지난 약관입니다. 필요한 약관을 선택해 내용을 확인하실 수 있습니다.')+hList([['서비스 이용약관 (2026.05.01 시행)','2026.05.01 ~ 2026.10.31 적용','보기'],['서비스 이용약관 (2025.11.01 시행)','2025.11.01 ~ 2026.04.30 적용','보기'],['서비스 이용약관 (2025.03.01 시행)','2025.03.01 ~ 2025.10.31 적용','보기']])}},
 'P-062':{1:function(){return hH('선물할 쿠폰을 선택해 주세요')+hList([['스타벅스 아메리카노 Tall','유효 기간 93일 · 전 매장 사용','4,700원','카페'],['GS25 모바일 상품권 5천 원권','유효 기간 60일 · 전국 GS25','5,000원','편의점'],['CGV 일반 관람권 (2D)','유효 기간 180일 · 주말 포함','14,000원','영화'],['배스킨라빈스 파인트','유효 기간 93일 · 전 매장 사용','9,800원','디저트']])}},
 'P-064':{1:function(){return hList([['11월 한 달 매일 출석하면 출석 보상 2배','11.01(일) ~ 11.30(월) · 8,412명 참여','종료','적립'],['추석 맞이 송금 수수료 0원','09.20(일) ~ 10.05(월) · 12,930명 참여','종료','할인'],['공개 장부 모금 첫 개설 1,000머니 적립','10.01(목) ~ 10.31(토) · 2,087명 참여','종료','적립'],['여름 휴가 환전 수수료 우대','07.01(수) ~ 08.31(월) · 5,304명 참여','종료','기획전']])},
          2:function(){return hList([['11월 출석 이벤트 당첨자 발표','발표일 12.05(토) · 120명 당첨','보기','적립'],['추석 맞이 송금 이벤트 당첨자 발표','발표일 10.12(월) · 300명 당첨','보기','할인'],['공개 장부 모금 이벤트 당첨자 발표','발표일 11.06(금) · 50명 당첨','보기','적립']])}},
 'P-044':{1:function(){return hList([['12월 독서 모임 책값','목표 120,000원 · 모인 금액 96,000원 (80%)','진행 중','장부 공개'],['연말 사무실 간식 모금','목표 200,000원 · 모인 금액 200,000원 (100%)','정산 완료','장부 공개']])}}
};
function altTab(P,g,i){
  var S0=P._alt||(P._alt={h:P.scr.style.height}),fn=(ALT[P.id]||{})[i];
  if(S0.c){S0.c.remove();S0.c=null}(S0.hid||[]).forEach(function(e){e.style.visibility=''});S0.hid=[];P.scr.style.height=S0.h;P.sc.scrollTop=0;
  if(!fn)return;
  var y=P.scr.contains(g)?absTop(g,P.scr)+px(g,'height'):0;
  (function walk(n,off){[].forEach.call(n.children,function(k){if(!k.style)return;var t=off+px(k,'top'),h=px(k,'height')||mh(k);if(t>=y-1){k.style.visibility='hidden';S0.hid.push(k)}else if(t+h>y+1&&k.children.length&&!k.contains(g))walk(k,t);else if(t+h>y+1&&k.contains(g)&&k!==g)walk(k,t)})})(P.scr,0);
  var c=el('div');c.style.cssText='left:0;top:'+y+'px;width:360px;background:#ffffff;z-index:2';c.innerHTML='<div class="fl" style="padding:20px 16px 32px">'+fn(P)+'</div>';P.scr.appendChild(c);
  var h=Math.max(mh(c.firstChild),px(P.scr,'height')-y);c.style.height=h+'px';P.scr.style.height=(y+h)+'px';S0.c=c;
  $$('.fl > div',c).forEach(function(r){if(r.lastElementChild&&/^(보기)$/.test(txt(r.lastElementChild))){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._act=function(){var t=txt(r.querySelector('p'));if(/약관/.test(t)&&!/설명서/.test(t))toast(t+'을 불러왔습니다.');else ask(P,{title:t,body:'문서를 내려받아 확인하실 수 있습니다.',rows:[['형식','PDF'],['개정일','2026.12.01']],ok:'내려받기',done:'문서를 내려받았습니다.'})}}
    else if(/border-radius: ?16px/.test(r.getAttribute('style'))){r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._act=function(){var ps=$$('p',r).map(txt);if(P.id==='P-062'){var who=(PEOPLE.filter(function(x){return findP(P.scr,new RegExp('^'+x.t+'$'))})[0]||PEOPLE[0]).t,won=num(ps[3]);if(won>S.bal){ask(P,{icon:'!',warn:1,title:'보유 머니가 부족합니다.',body:'보유 머니 '+fmt(S.bal)+'원 · 필요한 금액 '+fmt(won)+'원',ok:'충전하기',onOk:function(){setTimeout(function(){go('P-013')},300)}});return}ask(P,{title:who+' 님에게 쿠폰을 선물하시겠습니까?',rows:[['쿠폰',ps[1]],['결제 금액',ps[3]],['결제 후 보유 머니',fmt(S.bal-won)+'원']],ok:'선물 보내기',onOk:function(){S.bal-=won;save()},done:who+' 님에게 쿠폰을 보냈습니다.'});return}ask(P,{title:ps[1]&&ps[0].length<8?ps[1]:ps[0],body:ps[ps.length-2],rows:[['상태',ps[ps.length-1]]]})}}});
  c.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:RM?1:240,easing:EASE});
}
var CUR={JPY:{name:'일본 엔',rate:9.5,sym:'¥',unit:'100 JPY',disp:'950.00'},EUR:{name:'유로',rate:1580,sym:'€',unit:'1 EUR',disp:'1,580.00'},CNY:{name:'중국 위안',rate:200,sym:'¥',unit:'1 CNY',disp:'200.00'},VND:{name:'베트남 동',rate:.057,sym:'đ',unit:'100 VND',disp:'5.70'},USD:{name:'미국 달러',rate:1450,sym:'$',unit:'1 USD',disp:'1,450.00'}};
function curText(P){
  var c=S.cur;if(!c||c.code==='USD')return;
  $$('p',P.el).forEach(function(p){var t=txt(p),n=t.replace(/1 USD/g,CUR[c.code].unit).replace(/USD/g,c.code).replace(/미국 달러/g,c.name).replace(/1,450\.00/g,c.disp).replace(/^\$$/,c.sym).replace(/달러/g,c.name.replace(/^.* /,''));if(n!==t)setText(p,n)});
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
  [/^로그인 기기 관리/,function(P){sheet(P,{title:'로그인 기기 관리',body:'로그인된 기기 2대',items:[{t:'Galaxy S25 · 현재 기기',s:'서울 강남구 · 방금 전',ic:'S'},{t:'iPad Air (5세대)',s:'서울 서초구 · 12.14 21:08 로그인',ic:'i',r:'로그아웃'}],onPick:function(it,k){if(k===1)ask(P,{title:'이 기기에서 로그아웃하시겠습니까?',body:'iPad Air (5세대)에서 다시 사용하시려면 본인 인증이 필요합니다.',ok:'로그아웃',done:'iPad Air (5세대)에서 로그아웃되었습니다.'});else toast('현재 사용 중인 기기입니다.')}})}],
  [/^분실 신고·재발급/,function(P){ask(P,{icon:'!',warn:1,title:'카드 분실 신고를 접수하시겠습니까?',body:'접수 즉시 카드 사용이 정지되며, 새 카드는 3~5 영업일 안에 배송됩니다.',rows:[['카드','머니 체크카드 5678'],['재발급 수수료','무료'],['배송지','서울 강남구 테헤란로 152']],ok:'분실 신고',done:'분실 신고가 접수되었습니다. 카드 사용이 정지되었습니다.'})}],
  [/^보험 증권 보기/,function(P){ask(P,{title:'착오송금 안심 보험 증권',rows:[['증권 번호','PT-2026-1221-048213'],['피보험자','박경환'],['보장 기간','2026.12.21 ~ 2027.12.20'],['보장 한도','최대 100만 원'],['월 보험료','990원']],ok:'증권 내려받기',done:'보험 증권(PDF)을 내려받았습니다.'})}],
  [/^청구 내역/,function(P){ask(P,{title:'청구 내역',body:'아직 보험금을 청구한 내역이 없습니다.\n착오송금이 발생하면 보험금 청구를 이용해 주세요.'})}],
  [/^쿠폰 코드 등록$/,function(P){sheet(P,{title:'쿠폰 코드 등록',input:{ph:'쿠폰 코드 12자리',max:14,help:'영문 대문자와 숫자로 된 12자리 코드를 입력해 주세요. 예: PTPAY2026GIFT'},ok:'등록',onOk:function(v){if(v.replace(/[^A-Za-z0-9]/g,'').length<8){toast('쿠폰 코드를 다시 확인해 주세요.');return false}var c=findP(P.scr,/^4$/);if(c)setText(c,'5');S.cpn=(S.cpn||0)+1;save()},done:'쿠폰이 등록되었습니다. 사용 가능한 쿠폰 5장'})}],
  [/^오늘 출석하고 10머니 받기$/,'P-066'],[/^로그아웃$/,'P-006'],
  [/^제휴사 연결 추가$/,function(P){sheet(P,{title:'연결할 제휴사를 선택해 주세요.',body:'연결하면 보유 포인트를 머니로 전환하실 수 있습니다.',items:[{t:'L.POINT',s:'롯데 멤버스',ic:'L',bg:'#ffe1e6'},{t:'OK캐쉬백',s:'SK플래닛',ic:'O',bg:'#ffe9cc'},{t:'해피포인트',s:'SPC',ic:'H',bg:'#fff0c2'},{t:'아시아나 마일리지',s:'아시아나항공',ic:'A',bg:'#e3e8ff'}],onPick:function(it){ask(P,{title:it.t+' 계정을 연결하시겠습니까?',body:'본인 명의의 '+it.t+' 계정 정보를 조회합니다.',ok:'연결',done:it.t+' 연결을 요청했습니다. 본인 확인 후 목록에 표시됩니다.'})}})}],
  [/^(초대 링크 복사|코드 복사)$/,function(P,e){try{navigator.clipboard&&navigator.clipboard.writeText(/코드/.test(txt(e))?'PTPAY-KH2026':'https://pt-pay.vercel.app/app/P-110.html')}catch(x){}toast(/코드/.test(txt(e))?'초대 코드를 복사했습니다.':'초대 링크를 복사했습니다.')}],
  [/^(친구 초대하기|초대 링크 보내기|공유)$/,function(P){sheet(P,{title:'공유 방법을 선택해 주세요.',items:[{t:'카카오톡',s:'대화방을 선택해 보냅니다.',mi:'chat',bg:'#ffe812'},{t:'문자',s:'연락처를 선택해 보냅니다.',mi:'sms',bg:'#d9f2e6'},{t:'링크 복사',s:'복사한 링크를 원하는 곳에 붙여 넣습니다.',mi:'link',bg:'#eef0f3'}],onPick:function(it){toast(it.t==='링크 복사'?'링크를 복사했습니다.':it.t+'(으)로 보낼 화면을 열었습니다.')}})}],
  [/^입금 알림 보내기$/,function(P){ask(P,{title:'아직 입금하지 않은 분에게 알림을 보내시겠습니까?',body:'약속금 입금 안내가 알림으로 전송됩니다.',ok:'알림 보내기',done:'입금 알림을 보냈습니다.'})}],
  [/^영수증 보기$/,function(P){ask(P,{title:'영수증',rows:[['사용처','모임공간 온더테이블 강남점'],['결제 일시','2026.12.18 14:00'],['결제 금액','100,000원'],['결제 수단','모금 장부 머니'],['승인 번호','30418827']],ok:'이미지 저장',done:'영수증을 사진첩에 저장했습니다.'})}],
  [/^이미지 저장$/,function(P){toast('거래 확인증을 사진첩에 저장했습니다.')}],
  [/^(1원 다시 보내기|인증번호 다시 받기)$/,function(P,e){toast(/1원/.test(txt(e))?'1원을 다시 보냈습니다. 입금자명을 확인해 주세요.':'인증번호를 다시 보냈습니다.')}],
  [/^업데이트$/,function(P){toast('최신 버전(2.4.1)으로 업데이트했습니다.');setTimeout(function(){go('P-007',{replace:true,kind:'fade'})},1200)}],
  [/^중도 해지$/,function(P){ask(P,{icon:'!',warn:1,title:'적금을 중도 해지하시겠습니까?',body:'만기 전에 해지하면 약정 금리 대신 중도 해지 금리가 적용됩니다.',rows:[['납입 원금','105,000원'],['중도 해지 이자 (연 0.5%)','43원'],['받으실 금액','105,043원']],ok:'해지하기',done:'적금 해지가 접수되었습니다. 105,043원이 머니로 입금됩니다.'})}],
  [/^납입 금액 변경$/,function(P){sheet(P,{title:'하루 납입 금액을 선택해 주세요.',body:'변경한 금액은 다음 납입일부터 적용됩니다.',cur:'5,000원',items:['1,000원','3,000원','5,000원','10,000원','30,000원','50,000원'],onPick:function(it){toast('하루 납입 금액을 '+it+'으로 변경했습니다.')}})}],
  [/^해지$/,function(P){ask(P,{icon:'!',warn:1,title:'안심 보험을 해지하시겠습니까?',body:'해지하면 그 즉시 보장이 종료되며, 이번 달 보험료는 환급되지 않습니다.',ok:'해지하기',done:'보험 해지가 접수되었습니다.'})}],
  [/^보험금 청구$/,function(P){sheet(P,{title:'보험금 청구',body:'잘못 보낸 송금 내역을 선택해 주세요.',items:[{t:'박준호 님에게 송금',s:'2026.12.19 09:10',r:'20,000원'},{t:'국민은행 482102-**-***756',s:'2026.12.12 18:42',r:'150,000원'},{t:'이서연 님에게 송금',s:'2026.12.03 12:05',r:'35,000원'}],onPick:function(it){ask(P,{title:'이 송금 건으로 청구하시겠습니까?',rows:[['송금 내역',it.t],['송금 금액',it.r],['처리 기간','영업일 기준 3일 이내']],ok:'청구하기',done:'보험금 청구가 접수되었습니다.'})}})}],
  [/^받기$/,function(P,e){if(e._got)return;e._got=1;var p=e.querySelector('p');p.textContent='받음';e.style.opacity=.45;burst(P,e,{n:12});toast('쿠폰을 받았습니다. 쿠폰함에서 확인하실 수 있습니다.')}],
  [/^법정대리인 동의$/,function(P){sheet(P,{title:'법정대리인 동의 요청',body:'법정대리인의 휴대폰으로 동의 요청 문자를 보냅니다.',input:{ph:'법정대리인 휴대폰 번호',num:1,max:11},ok:'요청 보내기',onOk:function(v){if(v.replace(/\D/g,'').length<10){toast('휴대폰 번호를 확인해 주세요.');return false}},done:'동의 요청 문자를 보냈습니다.'})}],
  [/^설정으로 이동$/,function(P){ask(P,{title:'기기 설정으로 이동하시겠습니까?',body:'설정 > 애플리케이션 > PTPAY > 권한에서 위치를 허용해 주세요.',ok:'설정 열기',done:'위치 권한이 허용되면 도착 인증을 다시 시도해 주세요.'})}],
  [/^적용$/,function(P){toast('최소 결제 금액 5,000원 이상일 때 사용하실 수 있습니다.')}],
  [/^도착 인정 범위/,function(P,e){var p=$$('p',e).filter(function(x){return /반경/.test(txt(x))})[0];sheet(P,{title:'도착 인정 범위를 선택해 주세요.',body:'약속 장소에서 선택한 거리 안에 들어오면 도착으로 인정됩니다.',cur:p?txt(p):'',items:[{t:'장소 반경 50m',s:'건물 입구까지 와야 인정됩니다.'},{t:'장소 반경 100m',s:'가장 많이 사용하는 범위입니다.'},{t:'장소 반경 200m',s:'넓은 공원·광장에 적합합니다.'},{t:'장소 반경 300m',s:'주차 후 이동이 필요한 장소에 적합합니다.'}],onPick:function(it){if(p){p.style.width='max-content';var w0=mw(p);setText(p,it.t);var d=mw(p)-w0;if(/px$/.test(p.style.left)&&d)p.style.left=(px(p,'left')-d)+'px'}}})}],
  [/^지도에서 선택$/,function(P,e){var p=e.querySelector('p');sheet(P,{title:'약속 장소를 선택해 주세요.',body:'강남역 주변 검색 결과',items:PLACES,onPick:function(it){p.textContent=it.t;p.style.color='#1f1f1f'}})}],
  [/^받는 분에게 표시/,function(P,e){var ps=$$('p',e),p=ps[ps.length-1];sheet(P,{title:'받는 분에게 표시할 이름',input:{value:txt(p),max:10,help:'받는 분의 내역에 표시되는 이름입니다. 최대 10자까지 입력하실 수 있습니다.'},ok:'확인',onOk:function(v){if(!v){toast('이름을 입력해 주세요.');return false}p.style.width='max-content';var w0=mw(p);setText(p,v);var d=mw(p)-w0;if(d&&px(p,'left')>100)p.style.left=(px(p,'left')-d)+'px'}})}],
  [/^(6자리 입력|123456)\d\d:\d\d$/,function(P,e){var p=e.querySelector('p');if(e._inp)return e._inp.focus();var i=el('input');i.className='fld';i.inputMode='numeric';i.maxLength=6;i.placeholder='6자리 입력';if(/^\d+$/.test(txt(p)))i.value=txt(p);i.style.cssText='position:absolute;left:'+px(p,'left')+'px;top:0;width:'+(px(e,'width')-px(p,'left')-70)+'px;height:'+px(e,'height')+'px;font-size:'+p.style.fontSize+';font-weight:'+p.style.fontWeight+';letter-spacing:2px;color:#1f1f1f';e.replaceChild(i,p);e._inp=i;i.focus();i.addEventListener('input',function(){i.value=i.value.replace(/\D/g,'');if(i.value.length===6){i.blur();toast('인증번호를 확인했습니다.')}})}],
  [/^선택$/,function(P,e){var p=e.querySelector('p');sheet(P,{title:'거래 목적을 선택해 주세요.',items:['생활비 결제','가족·지인 송금','저축·투자','모임 회비 관리','사업 자금'],cur:txt(p),onPick:function(it){p.textContent=it;p.style.color='#1f1f1f'}})}],
  [/^0 \/ 3$|^[123] \/ 3$/,function(P,e){var p=$$('p',e)[0],n=+txt(p)[0];if(n>=3){toast('사진은 최대 3장까지 첨부하실 수 있습니다.');return}
    sheet(P,{title:'사진 첨부',items:[{t:'사진 촬영',s:'카메라로 바로 촬영합니다.',mi:'camera'},{t:'앨범에서 선택',s:'저장된 사진에서 선택합니다.',mi:'album'}],onPick:function(){var t=el('div'),g=['linear-gradient(160deg,#f7f3ea,#e3dccb)','linear-gradient(160deg,#eaf1f7,#cbd7e3)','linear-gradient(160deg,#f1eaf7,#d9cbe3)'][n];t.style.cssText='left:'+px(e,'left')+'px;top:'+px(e,'top')+'px;width:72px;height:72px;border-radius:12px;background:'+g+';box-shadow:inset 0 0 0 1px #d9d9d9;overflow:hidden';
      t.innerHTML='<div style="left:14px;top:14px;width:44px;height:3px;background:rgba(0,0,0,.28);border-radius:2px"></div><div style="left:14px;top:24px;width:30px;height:3px;background:rgba(0,0,0,.18);border-radius:2px"></div><div style="left:14px;top:34px;width:38px;height:3px;background:rgba(0,0,0,.18);border-radius:2px"></div><div style="left:14px;top:52px;width:44px;height:5px;background:rgba(0,0,0,.4);border-radius:2px"></div><div data-rm="1" style="left:50px;top:4px;width:18px;height:18px;border-radius:50%;background:rgba(0,0,0,.55)"><svg style="position:absolute;left:3px;top:3px" width="12" height="12" viewBox="0 -960 960 960" fill="#fff" aria-hidden="true"><path d="'+MI.close+'"/></svg></div>';
      e.parentNode.insertBefore(t,e);e.style.left=(px(e,'left')+80)+'px';setText(p,(n+1)+' / 3');t.animate([{transform:'scale(.6)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:220,easing:EASE});
      var rm=t.querySelector('[data-rm]');rm.setAttribute('data-act','1');rm._act=function(){var l=px(t,'left');[].forEach.call(e.parentNode.children,function(s){if(s.style&&px(s,'top')===px(t,'top')&&px(s,'left')>l)s.style.left=(px(s,'left')-80)+'px'});t.remove();setText(p,(+txt(p)[0]-1)+' / 3')}}})}],
  [/^카카오톡$/,function(P){history.back();setTimeout(function(){toast('카카오톡으로 공유 화면을 열었습니다.')},350)}],[/^문자$/,function(P){history.back();setTimeout(function(){toast('문자 메시지에 링크를 붙여 넣었습니다.')},350)}],[/^링크 복사$/,function(P){try{navigator.clipboard&&navigator.clipboard.writeText('https://pt-pay.vercel.app/app/P-114.html')}catch(x){}history.back();setTimeout(function(){toast('링크를 복사했습니다.')},350)}],[/^더보기$/,function(P){if(!P.ov)return;if(navigator.share)navigator.share({title:'PTPAY',url:'https://pt-pay.vercel.app/app/P-114.html'}).catch(function(){});else toast('공유할 수 있는 앱이 없습니다.')}],
  [/^초기화$/,function(P){$$('div',P.scr).forEach(function(c){if(c._seg&&c.children[0]&&c.children[0]._sel)c.children[0]._sel()});toast('조회 조건을 초기화했습니다.')}],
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
 'P-027':[[/(JPY|EUR|CNY|VND|USD)/,function(P,e){var m=/(JPY|EUR|CNY|VND|USD)/.exec(txt(e));S.cur={code:m[1],name:CUR[m[1]].name,rate:CUR[m[1]].rate,disp:CUR[m[1]].disp,sym:CUR[m[1]].sym};S.fxm='b';save();go('P-028')}]],
 'P-062':[[/^변경$/,pickPerson],[/^쿠폰 선물$/,null]],'P-107':[[/^변경$/,pickPerson]],'P-118':[[/^변경$/,pickPerson]],
 'P-073':[[/^변경$/,function(P){sheet(P,{title:'주 계좌를 선택해 주세요.',body:'주 계좌는 충전과 출금에 기본으로 사용됩니다.',cur:0,items:[{t:'하나은행 391-******-33107',s:'현재 주 계좌',ic:'하',bg:'#d9f2ec'},{t:'국민은행 482102-**-***756',s:'2026.11.02 연결',ic:'국',bg:'#fff0c2'}],onPick:function(it,k){toast(k?'주 계좌를 국민은행 3756으로 변경했습니다.':'이미 주 계좌로 사용 중입니다.')}})}],
          [/^삭제$/,function(P,e){ask(P,{icon:'!',warn:1,title:'국민은행 계좌 연결을 해제하시겠습니까?',body:'해제 후에도 언제든 다시 연결하실 수 있습니다.',rows:[['계좌','국민은행 482102-**-***756']],ok:'연결 해제',onOk:function(){var r=rowOf(e,P);r.animate([{opacity:1},{opacity:0}],{duration:200}).onfinish=function(){r.style.display='none';var c=findP(P.scr,/^2$/);if(c)setText(c,'1')}},done:'국민은행 계좌 연결을 해제했습니다.'})}]],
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
var SPM={'P-170':12,'P-174':11,'P-175':10};
/* 달별 [건수, 금액] */
var SPEND={11:{'P-173':[15,58300],'P-176':[22,31200],'P-177':[4,29800],'P-178':[3,13600],'P-179':[8,24600],'P-180':[22,31200],'P-181':[4,19800]},
           10:{'P-173':[11,45900],'P-176':[17,26400],'P-177':[3,21600],'P-178':[2,10600],'P-179':[6,19600],'P-180':[17,26400],'P-181':[3,15800]}};
['P-170','P-174','P-175'].forEach(function(id){SCR[id]=function(P){
  P.before=function(to){if(SPEND[11][to])S.spm=SPM[id]};
}});
function setAt(p,s,right){if(!p)return;var l=px(p,'left'),w=mw(p);p.textContent=s;p.style.width='max-content';if(right)p.style.left=(l+w-mw(p))+'px'}
function spendList(P){
  var m=S.spm||12,ttl=findP(P.scr,/^2026년 \d+월$/),cntP=findP(P.scr,/^거래 \d+건$/);if(!ttl||!cntP)return;
  var row0=$$('[data-go="P-071"]',P.scr)[0],list=row0.parentNode,rows=$$('[data-go="P-071"]',list),line=[].filter.call(list.children,function(c){return px(c,'height')===1})[0];
  if(m!==12&&SPEND[m][P.id]){
    var D0=SPEND[m][P.id],n=D0[0],sum=D0[1],n0=rows.length,src=rows.map(function(r){var p=$$('p',r);return {r:r,a:num(txt(p[2])),d:/(\d\d)\.(\d\d) (\d\d:\d\d)/.exec(txt(p[1]))}}),base=src.reduce(function(s,x){return s+x.a},0);
    setText(ttl,'2026년 '+m+'월');
    var fixed=P.id==='P-176'||P.id==='P-180',am=[],i,left=sum;
    for(i=0;i<n;i++){var v=fixed?1450:Math.max(1000,Math.round(src[i%n0].a*(sum/n)/(base/n0)/100)*100);am.push(v);left-=v}
    /* 합계가 맞도록 나머지를 고르게 나눔 */
    var unit=fixed?100:100,k=0,guard=0;while(Math.abs(left)>=unit&&guard++<5000){var dv=left>0?unit:-unit;if(am[k]+dv>=(fixed?1300:900)){am[k]+=dv;left-=dv}k=(k+1)%n}if(left)am[0]+=left;var PCT={11:{'P-173':44,'P-176':24,'P-177':22,'P-178':10},10:{'P-173':44,'P-176':25,'P-177':21,'P-178':10}}[m];
    var old=px(list,'height'),frag=[];[].slice.call(list.children).forEach(function(c){c.remove()});
    for(i=0;i<n;i++){var r=src[i%n0].r.cloneNode(true),p=$$('p',r),day=Math.max(1,30-Math.floor(i*29/n));
      p[1].textContent=txt(p[1]).replace(/\d\d\.\d\d \d\d:\d\d/,m+'.'+p2(day)+' '+src[i%n0].d[3]);r.style.top=(i*69)+'px';list.appendChild(r);setAt(p[2],'-'+fmt(am[i])+'원',true);
      if(i<n-1&&line){var ln=line.cloneNode(true);ln.style.top=(i*69+68)+'px';list.appendChild(ln)}}
    grow(list,n*69-1-old);setText(cntP,'거래 '+n+'건');
    var big=$$('p',P.scr).filter(function(p){return px(p,'fontSize')>=26})[0];if(big)setText(big,fmt(sum));
    $$('p',P.scr).forEach(function(p){var t=txt(p);if(/^전체의 \d+%$/.test(t))setText(p,'전체의 '+PCT[P.id]+'%');else if(t==='이번 달 사용 금액')setText(p,m+'월 사용 금액');else if(/ · \d+회$/.test(t))setText(p,t.replace(/\d+회/,n+'회'))});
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
}
['P-173','P-176','P-177','P-178','P-179','P-180','P-181'].forEach(function(id){SCR[id]=spendList});
SCR['P-071']=function(P){
  var x=S.dt;S.dt=null;if(!x)return;
  $$('p',P.scr).forEach(function(p){var t=txt(p);if(t==='GS25 역삼점')setText(p,x.name);else if(t==='-5,600')setText(p,'-'+fmt(x.amt));else if(/^2026\.12\.18 21:44$/.test(t))setText(p,'2026.'+p2(x.m)+'.'+p2(x.d)+' '+x.t);else if(t==='28머니')setText(p,Math.floor(x.amt*.005)+'머니')});
};
/* 환율: 기간 탭을 누르면 같은 화면에서 그래프·날짜·최고/최저가 바뀜 */
var FXS={'P-172':['USD',1450,2,.012],'P-182':['JPY',950,2,.016],'P-183':['EUR',1580,2,.014],'P-184':['CNY',200,2,.012],'P-185':['VND',5.7,2,.01]};
var FXN={'1주':[7,1,['12.15','12.17','12.19','12.21']],'1개월':[16,2.1,['11.21','12.01','12.11','12.21']],'3개월':[20,3.4,['9.21','10.21','11.21','12.21']],'1년':[24,6.2,['25.12','26.04','26.08','26.12']]};
Object.keys(FXS).forEach(function(id){SCR[id]=function(P){
  var F=FXS[id],one=findP(P.scr,/^1주$/);if(!one)return;
  var seg=one.parentNode.parentNode,ks=[].slice.call(seg.children),card=seg.parentNode,box=[].filter.call(card.children,function(c){return px(c,'height')===120})[0],labs=[].filter.call(card.children,function(c){return $$('p',c).length===4&&px(c,'height')===12})[0];
  var on=ks.filter(function(k){return k.style.background})[0],orig=on,keep=box.innerHTML,L0=$$('p',labs).map(txt),hl=$$('p',card).filter(function(p){return /최고$|최저$/.test(txt(p))}),val=hl.map(function(h){return h.nextElementSibling}),V0=val.map(txt);
  var up=!/#2f6fd6|37, 99, 201|2563c9|#2f/i.test((findP(P.scr,/\(\d+\.\d+%\)/)||{style:{color:''}}).style.color);
  var money=function(v){var a=v.toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]+'원'};
  function draw(name){
    if(name===txt(orig)){box.innerHTML=keep;$$('p',labs).forEach(function(p,i){p.textContent=L0[i]});val.forEach(function(p,i){p.textContent=V0[i]})}
    else{
      var N=FXN[name],n=N[0],amp=F[1]*F[3]*N[1],seed=id.charCodeAt(4)*7+name.length*13+n,rnd=function(){seed=(seed*9301+49297)%233280;return seed/233280-.5},pts=[],v=0,i;
      for(i=0;i<n;i++){v+=rnd()*.7;pts.push(v)}var tr=pts[n-1];pts=pts.map(function(q,i){return q-tr*(i/(n-1))+(up?-1:1)*(1-i/(n-1))*.9});
      var mx=Math.max.apply(0,pts),mn=Math.min.apply(0,pts),R=mx-mn||1,real=pts.map(function(q){return F[1]+q/R*amp}),hi=Math.max.apply(0,real),lo=Math.min.apply(0,real);
      var c=up?'#e5484d':'#2563c9',X=function(i){return 4+288*i/(n-1)},Y=function(q){return 26+70*(hi-q)/((hi-lo)||1)},line=real.map(function(q,i){return (i?'L':'M')+X(i).toFixed(1)+' '+Y(q).toFixed(1)}).join('');
      box.innerHTML='<svg style="position:absolute;left:0;top:0" width="296" height="120" viewBox="0 0 296 120" fill="none"><defs><linearGradient id="fxg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".22"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><path d="'+line+'L292 119L4 119Z" fill="url(#fxg)"/><path d="'+line+'" stroke="'+c+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/><circle cx="292" cy="'+Y(real[n-1]).toFixed(1)+'" r="3.5" fill="#fff" stroke="'+c+'" stroke-width="2"/></svg>';
      var ln=box.querySelectorAll('path')[1];if(!RM&&ln.animate)ln.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:520,easing:'ease-out'});
      $$('p',labs).forEach(function(p,i){p.textContent=N[2][i]});val[0].textContent=money(hi);val[1].textContent=money(lo);
    }
    hl[0].textContent=name+' 최고';hl[1].textContent=name+' 최저';
    var lp=$$('p',labs);lp[3].style.left=(px(labs,'width')-mw(lp[3]))+'px';
  }
  ks.forEach(function(k){k.setAttribute('data-act','1');k.style.setProperty('--ps',1);k._act=function(){if(k===on)return;
    var a=on.querySelector('p'),b=k.querySelector('p'),bg=on.style.background,sh=on.style.boxShadow,w=a.style.fontWeight,c=a.style.color;on.style.background='';on.style.boxShadow='none';a.style.fontWeight=b.style.fontWeight;a.style.color=b.style.color;k.style.background=bg;k.style.boxShadow=sh;b.style.fontWeight=w;b.style.color=c;on=k;draw(txt(k));buzz(6)}});
  P.before=function(to){if(to==='P-028'){var c=CUR[F[0]];S.cur={code:F[0],name:c.name,rate:c.rate,disp:c.disp,sym:c.sym};save()}if(to==='P-186')S.fxa=id};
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
SCR['P-085']=function(){S=fresh();S.bal=1000;save()};
/* 총 자산 = 보유 머니 + 외화 316,500 + 적금 105,000 + 포인트 23,800 */
function assetView(P){
  if(!/^P-(007|171)$/.test(P.id))return;var A=[S.bal,fxSum(),105000,23800],T=A.reduce(function(a,b){return a+b},0),d=T-531500;
  if(!P._as){P._as={tot:[],pct:[],bar:null,dif:null};$$('p',P.scr).forEach(function(p){var t=txt(p),i=['22.4%','55.2%','18.3%','4.1%'].indexOf(t);if(/^573,800원?$/.test(t))P._as.tot.push([p,/원$/.test(t)]);else if(i>=0)P._as.pct[i]=p;else if(t==='42,300원 증가')P._as.dif=p});
    $$('div',P.scr).forEach(function(g){if(!P._as.bar&&g.children.length===4&&/ffc533|255, 197, 51/i.test(g.children[0].style.background)&&px(g,'height')>=8&&px(g,'height')<=12&&px(g,'width')>=280&&[].every.call(g.children,function(c){return c.tagName==='DIV'&&!c.children.length&&px(c,'height')===px(g,'height')}))P._as.bar=g})}
  P._as.tot.forEach(function(x){if(x[1])setAt(x[0],fmt(T)+'원',true);else setText(x[0],fmt(T))});
  P._as.pct.forEach(function(p,i){if(p)p.textContent=(A[i]/T*100).toFixed(1)+'%'});
  $$('p',P.scr).forEach(function(p){var t=p._fx||(/^316,500원$/.test(txt(p))?1:/^USD 120\.00 · JPY 15,000$/.test(txt(p))?2:0);if(!t)return;p._fx=t;if(t===1)setAt(p,fmt(A[1])+'원',true);else setText(p,'USD '+fxNum('USD',fxHave('USD'))+' · JPY '+fxNum('JPY',fxHave('JPY')))});
  if(P._as.dif)setText(P._as.dif,fmt(Math.abs(d))+'원 '+(d>=0?'증가':'감소'));
  if(P._as.bar){var W0=px(P._as.bar,'width')-6,x=0;[].forEach.call(P._as.bar.children,function(c,i){var w=Math.max(4,W0*A[i]/T);c.style.left=x+'px';c.style.width=w+'px';x+=w+2})}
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
    if(e&&px(e,'height')===48&&px(e,'width')>=200&&list.some(function(o){return o.req&&!o.on})){toast('필수 항목에 동의해 주세요.');list.forEach(function(o){if(o.req&&!o.on)shake(o.row)});return false}
    return bf?bf(id,e):undefined};
}
SCR['P-088']=function(P){var t=S.term;S.term=null;if(!t)return;var p=findP(P.el,/^서비스 이용약관$/);if(p)setText(p,t)};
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
var FXR={USD:1450,JPY:9.5,EUR:1580,CNY:200,VND:.057},FXH0={USD:120,JPY:15000,EUR:0,CNY:0,VND:0};
var FXL0={USD:[['b',10,'12.21 16:30',1450],['s',50,'12.02 11:10',1438],['b',160,'11.20 09:00',1440]],JPY:[['s',3000,'12.16 10:20',9.515],['b',8000,'12.05 14:05',9.485],['b',10000,'11.28 09:40',9.46]],EUR:[],CNY:[],VND:[]};
function fxHave(c){return S.fxh&&S.fxh[c]!=null?S.fxh[c]:FXH0[c]}
function fxNum(c,v){if(c==='JPY'||c==='VND')return fmt(Math.floor(v+1e-6));var a=(Math.floor(v*100+1e-6)/100).toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]}
function fxRate(c,r){var v=c==='JPY'||c==='VND'?r*100:r,a=v.toFixed(2).split('.');return fmt(+a[0])+'.'+a[1]+'원'}
function fxSum(){return Math.round(Object.keys(FXR).reduce(function(s,c){return s+fxHave(c)*FXR[c]},0))}
function flagBg(c){return 'url(../s/flag-'+{USD:'us',JPY:'jp',EUR:'eu',CNY:'cn',VND:'vn'}[c]+'.svg) center/cover no-repeat'}
function setFlag(e,c){e.style.background=flagBg(c);e.style.borderRadius='50%';e.style.boxShadow='inset 0 0 0 1px rgba(0,0,0,.08)'}
SCR['P-030']=function(P){
  var rows={};$$('p',P.scr).forEach(function(p){var c=txt(p);if(FXR[c]&&px(p,'fontSize')===12){var r=p.parentNode;while(px(r,'width')<300)r=r.parentNode;rows[c]=r}});
  var base=rows.USD;if(!base)return;var pitch=px(rows.JPY,'top')-px(base,'top');
  function paint(){
    var n=0;['USD','JPY','EUR','CNY','VND'].forEach(function(c){
      if(!rows[c]){if(!fxHave(c))return;var r=base.cloneNode(true);base.parentNode.appendChild(r);rows[c]=r;var fl=$$('i',r)[0];setFlag(fl,c);var q=$$('p',r);q[0].textContent=CUR[c].name;q[1].textContent=c}
      var r=rows[c],ps=$$('p',r),big=ps.filter(function(p){return px(p,'fontSize')===20})[0],un=big.nextElementSibling,bx=big.parentNode;
      r.style.top=(px(base,'top')+pitch*n++)+'px';big.textContent=fxNum(c,fxHave(c));un.textContent=c;var w=mw(big);un.style.left=(w+2)+'px';var R=px(bx,'left')+px(bx,'width'),W1=w+2+mw(un);bx.style.width=W1+'px';bx.style.left=(R-W1)+'px';
      big.style.color=un.style.color=fxHave(c)?'#1c2340':'#707070';
      $$('[data-go]',r).forEach(function(e){e.removeAttribute('data-go')});r.removeAttribute('data-go');r.setAttribute('data-act','1');r.style.setProperty('--ps',.985);r._w=1;r._act=function(){S.fxw=c;save();go('P-104')};
    });
  }
  P.before=function(id){if(id==='P-028'){var c=['USD','JPY','EUR','CNY','VND'].filter(function(k){return fxHave(k)>0})[0];if(!c){toast('원화로 바꿀 외화가 없습니다.');return false}S.cur=Object.assign({code:c},CUR[c]);S.fxm='s';save()}};
  P.onShow=paint;paint();
};
SCR['P-104']=function(P){
  var c=S.fxw||'USD',L=((S.fxl||{})[c]||[]).concat(FXL0[c]),have=fxHave(c),t=findP(P.el,/^USD 거래 내역$/);if(t)setText(t,c+' 거래 내역');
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
  else{var e=el('div');e.style.cssText='left:0;top:56px;width:328px;height:170px';e.innerHTML='<div style="left:136px;top:0;width:56px;height:56px"></div><p style="left:0;top:72px;width:328px;text-align:center;font-size:16px;font-weight:700;letter-spacing:-.16px;color:#1f1f1f;line-height:1">'+CUR[c].name+' 거래 내역이 없습니다.</p><p style="left:0;top:98px;width:328px;text-align:center;font-size:14px;font-weight:500;letter-spacing:-.08px;color:#707070;line-height:1">환전하시면 거래 내역이 이곳에 표시됩니다.</p><div style="left:104px;top:130px;width:120px;height:40px;border-radius:20px;box-shadow:inset 0 0 0 1px #d9d9d9;background:#fff"><p style="left:0;top:13px;width:120px;text-align:center;font-size:14px;font-weight:600;letter-spacing:-.08px;color:#1f1f1f;line-height:1">환전하기</p></div>';
    list.appendChild(e);setFlag(e.children[0],c);var b=e.lastElementChild;b._w=1;b.setAttribute('data-act','1');b._act=function(){S.cur=Object.assign({code:c},CUR[c]);S.fxm='b';save();go('P-028')};grow(list,Math.max(0,230-h0))}
};
SCR['P-028']=function(P){
  var top1=findP(P.scr,/^14,500$/),top2=findP(P.scr,/^10\.00$/);if(!top1||!top2)return;
  var c=(S.cur&&S.cur.code)||'USD',R0=FXR[c],mode='b',v=0,u1=top1.nextElementSibling,u2=top2.nextElementSibling,l1=findP(P.scr,/^바꿀 금액/),l2=findP(P.scr,/^받는 외화/),i1=l1.parentNode.querySelector('i'),i2=l2.parentNode.querySelector('i'),won=i1.style.background,col=top1.style.color;
  var rt=findP(P.scr,/^1 USD =/);if(rt)setText(rt,CUR[c].unit+' = '+fxRate(c,R0));
  function flag(i){i.style.boxShadow='';i.style.borderRadius='';setFlag(i,c)}
  function put(p,u,a,b){p.textContent=a;u.textContent=b;var bx=p.parentNode,w=mw(p),R=310;u.style.left=(w+2)+'px';var W1=w+2+mw(u);bx.style.width=W1+'px';bx.style.left=(R-W1)+'px'}
  function paint(){
    var buy=mode==='b';if(buy){i1.style.background=won;i1.style.boxShadow='';flag(i2)}else{flag(i1);i2.style.background=won;i2.style.boxShadow=''}
    l1.textContent=buy?'바꿀 금액 (원)':'바꿀 외화 ('+c+')';l2.textContent=buy?'받는 외화':'받는 금액 (원)';
    if(buy){put(top1,u1,fmt(v),'원');put(top2,u2,fxNum(c,v/R0),c)}else{put(top1,u1,fmt(v),c);put(top2,u2,fmt(Math.floor(v*R0)),'원')}
    top1.style.color=v?col:'#c4c4c4';u1.style.color=v?col:'#c4c4c4';
  }
  P.onKey=function(k){var n=k==='del'?Math.floor(v/10):parseInt(String(v)+k,10),mx=mode==='b'?S.bal:Math.floor(fxHave(c));
    if(n>mx){shake(top1.parentNode.parentNode);toast(mode==='b'?'보유 머니 '+fmt(S.bal)+'원까지 환전하실 수 있습니다.':mx?'보유하신 '+fxNum(c,fxHave(c))+' '+c+'까지 바꾸실 수 있습니다.':'보유한 '+c+'가 없습니다.');return}v=n;paint()};
  P.onSeg=function(l){var m=/팔/.test(l)?'s':'b';if(m===mode)return;mode=m;v=0;paint()};
  P.before=function(id){if(id!=='P-029')return;if(v<=0||(mode==='b'&&v/R0<.01)){shake(top1.parentNode.parentNode);toast('바꿀 금액을 입력해 주세요.');return false}
    var fa=mode==='b'?Math.floor(v/R0*(c==='JPY'||c==='VND'?1:100)+1e-6)/(c==='JPY'||c==='VND'?1:100):v,kr=mode==='b'?v:Math.floor(v*R0);
    S.bal+=mode==='b'?-kr:kr;S.fxh=S.fxh||{};S.fxh[c]=Math.max(0,fxHave(c)+(mode==='b'?fa:-fa));S.fxl=S.fxl||{};(S.fxl[c]=S.fxl[c]||[]).unshift([mode,fa,nowStr().slice(5),R0]);S.fx={m:mode,krw:kr,usd:fxNum(c,fa),code:c,after:S.bal};
    S.log.unshift({f:'fx',m:mode,c:c,amt:kr,at:nowStr()});S.fxw=c;save()};
  P.onShow=function(){v=0;if(S.fxm==='s'){S.fxm=null;$$('div',P.scr).forEach(function(k){if(k._sel&&txt(k)==='팔 때')k._sel()})}paint()};paint();
};
SCR['P-029']=function(P){
  celebrate(P);var x=S.fx;if(!x)return;var s0=P.onShow;
  P.onShow=function(){var a=findP(P.scr,/^10\.00$/),b=findP(P.scr,/^14,500원$/),c=findP(P.scr,/^114,000원$/),l=findP(P.scr,/^사용한 머니$/);if(a){setText(a,x.usd);var u=a.nextElementSibling;if(u)setText(u,x.code)}if(b)setAt(b,fmt(x.krw)+'원',true);if(c)setAt(c,fmt(x.after)+'원',true);if(l&&x.m==='s')setText(l,'받은 머니');s0&&s0()};
};
/* 체크카드 디자인: 넘긴 카드에 맞춰 이름이 바뀜 */
SCR['P-060']=SCR['P-158']=function(P){var nm=findP(P.scr,/^네이비$/);if(!nm)return;P.onCar=function(i){var s=['네이비','옐로'][i];if(!s||txt(nm)===s)return;nm.textContent=s;nm.style.left=((px(nm.parentNode,'width')-mw(nm))/2)+'px'}};
SCR['P-128']=function(P){var s0=P.onShow;P.onShow=function(){s0&&s0();if(S.faq){var k=S.faq;S.faq=null;$$('div',P.scr).forEach(function(c){if(c._sel&&txt(c)===k)c._sel()})}}};
/* 참여자 초대: 연락처를 누르면 선택·해제 */
SCR['P-040']=function(P){
  var rows=[];$$('p',P.scr).forEach(function(p){if(/^010-/.test(txt(p))){var r=p.parentNode;while(r.parentNode!==P.scr&&px(r,'width')<300)r=r.parentNode;if(rows.indexOf(r)<0)rows.push(r)}});
  function mark(r){return $$('div,i',r).filter(function(x){var w=px(x,'width');return w>=18&&w<=28&&Math.abs(w-px(x,'height'))<1&&absLeft(x,r)>px(r,'width')*.8})[0]}
  var on=null,off=null;rows.forEach(function(r){var m=mark(r);if(!m)return;r._m=m;r._on=/28, 35, 64|1c2340|url\(/i.test(m.style.background)||!!m.querySelector('i,div');if(r._on&&!on)on=m.cloneNode(true);if(!r._on&&!off)off=m.cloneNode(true)});
  if(!on||!off)return;var cnt=findP(P.scr,/^\d명 선택$/);
  rows.forEach(function(r){if(!r._m)return;r.setAttribute('data-act','1');r._still=1;r._act=function(){r._on=!r._on;var n=(r._on?on:off).cloneNode(true);n.style.left=r._m.style.left;n.style.top=r._m.style.top;r._m.parentNode.replaceChild(n,r._m);r._m=n;n.animate([{transform:'scale(.7)'},{transform:'scale(1)'}],{duration:180,easing:EASE});buzz(6);
    if(cnt){cnt.style.width='max-content';var w0=mw(cnt);setText(cnt,rows.filter(function(x){return x._on}).length+'명 선택');var d=mw(cnt)-w0;if(d&&px(cnt,'left')>200)cnt.style.left=(px(cnt,'left')-d)+'px'}}});
};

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
  });
}
/* 홈 해달: Blender로 만든 동작 5개를 무작위 순서로 한 번씩 재생. 모든 동작이 같은 자세에서 시작하고 끝남 */
var OTTER=['shell','wave','hop','look','show'],OTBLOB={};
function otterLoop(P){
  var el=P.scr.querySelector('.mo-otter');if(!el||el._loop||RM)return;el._loop=1;
  var last='',cur='',get=function(k){return OTBLOB[k]||(OTBLOB[k]=fetch('../assets/motion/otter-'+k+'.webp?v=4').then(function(r){if(!r.ok)throw 0;return r.blob()}))};
  var bag=[],pick=function(){if(!bag.length){bag=OTTER.slice();for(var i=bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=bag[i];bag[i]=bag[j];bag[j]=x}if(bag[0]===last)bag.push(bag.shift())}return bag.shift()};
  var next=function(k){
    if(!el.isConnected)return;
    if(document.hidden||!el.getClientRects().length){setTimeout(function(){next(k)},800);return}
    get(k).then(function(b){
      var u=URL.createObjectURL(b),pre=new Image();
      pre.onload=function(){var old=cur;el.style.backgroundImage='url('+u+')';cur=u;last=k;if(old)setTimeout(function(){URL.revokeObjectURL(old)},500);
        var n=pick();get(n).catch(function(){});setTimeout(function(){next(n)},3066+500+Math.random()*1300)};
      pre.onerror=function(){setTimeout(function(){next(pick())},3000)};pre.src=u;
    }).catch(function(){delete OTBLOB[k];setTimeout(function(){next(pick())},3000)});
  };
  bag=OTTER.filter(function(k){return k!=='shell'}).sort(function(){return Math.random()-.5});next('shell');
}
/* 보유 머니: 숫자가 아래에서 위로 올라오며 자리마다 맞춰짐 */
function rollMoney(P){
  /* 보유 머니: 0원에서 천천히 시작해 점점 빨라지며 불어나 실제 잔액에서 멈춤 */
  if(P._bal&&P._bal._roll){clearInterval(P._bal._tm);P._bal._roll.remove();P._bal._roll=null;P._bal.style.visibility='';if(P._bal._unit)P._bal._unit.style.transform=''}
  var p=P._bal||null;if(!p)$$('p',P.scr).forEach(function(q){if(!p&&/^\d{1,3}(,\d{3})*$/.test(txt(q))&&px(q,'fontSize')>=30)p=q});if(!p||RM||S.hide)return;P._bal=p;
  var target=+S.bal||+txt(p).replace(/\D/g,'')||0;if(!target)return;
  var o=p.cloneNode(false);o.style.whiteSpace='nowrap';o.style.width='max-content';
  p.parentNode.insertBefore(o,p.nextSibling);p.style.visibility='hidden';p._roll=o;
  var unit=null,pl=px(p,'left'),pt=px(p,'top');$$('p',p.parentNode).forEach(function(q){if(q!==p&&q!==o&&txt(q)==='원'&&px(q,'left')>pl&&Math.abs(px(q,'top')-pt)<40)unit=q});p._unit=unit;
  o.textContent=fmt(target);var fw=o.offsetWidth;
  /* 가속: 처음 절반 동안은 전체의 6%만 오르고, 뒤로 갈수록 급격히 빨라짐. 마지막 6% 구간에서만 살짝 감속해 멈춤 */
  var D=2200,t0=performance.now(),ease=function(x){return x<.94?.985*Math.pow(x/.94,4):.985+.015*(1-Math.pow(1-(x-.94)/.06,2))};
  var draw=function(x){o.textContent=fmt(Math.round(target*ease(x)));if(unit)unit.style.transform='translateX('+(o.offsetWidth-fw)+'px)'};
  var fin=function(){clearInterval(p._tm);if(p._roll===o){o.remove();p._roll=null;p.style.visibility='';if(unit)unit.style.transform=''}};
  var step=function(){if(p._roll!==o){clearInterval(p._tm);return}var x=Math.min(1,(performance.now()-t0)/D);draw(x);if(x>=1)fin()};
  draw(0);p._tm=setInterval(step,16);
}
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
  var rows0=Math.ceil((first0+31)/7),hasYear=/년/.test(txt(title)),tpar=title.parentNode,cur=[2026,12],layer=null,extra=0,orig=[].filter.call(G.children,function(e){return days.some(function(d){return e.contains(d)})||(e.tagName==='I'&&/\.png/.test(bgUrl(e)))});
  var past=cells[3],future=cells[30]||cells[29],stampSrc=null;$$('i',G).forEach(function(i){if(!stampSrc&&/\.png/.test(bgUrl(i)))stampSrc=i});
  var arrows=$$('i',tpar).filter(function(i){return i!==title&&bgUrl(i)});if(arrows.length<2)arrows=$$('i',tpar.parentNode).filter(function(i){return bgUrl(i)&&px(i,'width')<=28&&Math.abs(absTop(i,root)-absTop(title,root))<16});
  arrows.sort(function(a,b){return absLeft(a,root)-absLeft(b,root)});
  function setTitle(){var s=(hasYear||cur[0]!==2026?cur[0]+'년 ':'')+cur[1]+'월',l0=px(title,'left'),w0=mw(title);title.style.width='max-content';setText(title,s);title.style.left=(l0+(w0-mw(title))/2)+'px'}
  function center(p){var b=p.parentNode;if(/px$/.test(b.style.width))p.style.left=((px(b,'width')-mw(p))/2)+'px'}
  function render(y,m){
    cur=[y,m];S.pickYM=(y===2026&&m===12)?null:[y,m];setTitle();
    if(layer){layer.remove();layer=null}if(extra){grow(G,-extra);extra=0}
    if(y===2026&&m===12){orig.forEach(function(e){e.style.display=''});S.pickDate=null;return}
    orig.forEach(function(e){e.style.display='none'});
    var first=new Date(y,m-1,1).getDay(),n=new Date(y,m,0).getDate(),isPast=y<2026||(y===2026&&m<12),rows=Math.ceil((first+n)/7);
    layer=el('div');layer.style.cssText='left:0;top:0;width:'+px(G,'width')+'px;height:'+(y0+rows*dy)+'px';G.appendChild(layer);
    var att=P.id==='P-066'&&isPast?[2,3,4,5,9,10,11,12,16,17,18,19,23,24,25,26,30]:[];
    for(var d=1;d<=n;d++){(function(d){
      var k=first+d-1,stamp=att.indexOf(d)>=0&&stampSrc,c=(stamp?stampSrc:(isPast&&P.id==='P-066'?past:future)).cloneNode(true);
      c.style.left=(x0+(k%7)*dx)+'px';c.style.top=(y0+Math.floor(k/7)*dy)+'px';c.style.visibility='';c.removeAttribute('data-go');$$('[data-act],[data-go]',c).forEach(function(x){x.removeAttribute('data-act');x.removeAttribute('data-go')});if(c.style.background&&/28, 35, 64|1c2340/i.test(c.style.background))c.style.background='';layer.appendChild(c);
      var p=c.querySelector&&c.querySelector('p');if(p){p.style.width='max-content';p.textContent=d;center(p);var wd=k%7;if(!isPast){p.style.color=wd===0?'#e5484d':wd===6?'#2563c9':p.style.color}}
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

window.PTPAY={go:go,toast:toast,state:function(){return S},top:top,_mk:function(P,g){return mkFilter(P,g)}};
})();
