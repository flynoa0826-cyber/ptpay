/* PTPAY 모바일 웹 — 화면 엔진
   화면 전환 · 누름 반응 · 팝업/시트 · 키패드 입력 · 탭/칩/스위치 · 가로 목록 · 잔액 상태 */
(function(){
'use strict';
var D=document,W=360,EXT=/\.html$/.test(location.pathname)?'.html':'';
var ROOT={'P-007':1,'P-063':1,'P-023':1,'P-026':1,'P-069':1,'P-009':1};
var EASE='cubic-bezier(.22,.82,.25,1)';
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var stage,stack=[],idx=0,busy=0,cache={},roots={},pend=null,SCR={},anims=[];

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
var KEY='ptpay.state.v1',S=load();
function fresh(){return {bal:128500,hide:false,att:false,tx:null,log:[],sw:{}}}
function load(){try{var v=JSON.parse(localStorage.getItem(KEY));if(v&&typeof v.bal==='number')return v}catch(e){}return fresh()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
var FLOW={},DEF={charge:{amt:50000,sign:1,label:'충전'},send:{amt:30000,sign:-1,label:'송금'},withdraw:{amt:30000,sign:-1,label:'출금'},pay:{amt:3600,sign:-1,label:'결제'},point:{amt:1000,sign:1,label:'포인트 전환'}};
[['charge','P-013 P-015 P-011'],['send','P-018 P-019 P-020 P-021'],['withdraw','P-034 P-035 P-036'],['pay','P-024 P-025'],['point','P-032 P-033']].forEach(function(r){r[1].split(' ').forEach(function(id){FLOW[id]=r[0]})});
var COMMIT={'P-011':'charge','P-021':'send','P-036':'withdraw','P-025':'pay','P-033':'point'};
function tx(flow){if(!S.tx||S.tx.flow!==flow||S.tx.done){S.tx={flow:flow,amt:0}}return S.tx}
function commit(flow){
  var d=DEF[flow],t=S.tx;if(!t||t.flow!==flow){t=S.tx={flow:flow,amt:d.amt}}
  if(t.done)return;if(!t.amt)t.amt=d.amt;if(flow==='pay')t.amt=5600-(S.disc==null?2000:S.disc);
  S.bal=Math.max(0,S.bal+d.sign*t.amt);t.done=1;t.after=S.bal;t.at=nowStr();
  if(flow==='charge')S.charged=(S.charged||150000)+t.amt;else if(d.sign<0&&flow!=='withdraw')S.used=(S.used||86400)+t.amt;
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
function tokenize(P){
  var f=P.flow,d=DEF[f],T=[['128,500','bal'],['86,400','used'],['150,000','charged']];
  if(d){T.push([fmt(d.amt),'amt'],[fmt(128500+d.sign*d.amt),'after']);if(f==='send')T.push(['이서연','name'],['010-****-1234','sub'])}
  if(f==='point')T.push(['12,000','pt']);
  if(f==='pay')T.push(['-2,000','disc']);
  P.tp=[];
  var w=D.createTreeWalker(P.el,NodeFilter.SHOW_TEXT,null),n;
  while((n=w.nextNode())){
    var p=n.parentNode.closest('p');if(!p||p._ctl)continue;
    var s=n.nodeValue.replace(/\u2060/g,''),t=s;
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
function values(P){
  var f=P.flow,d=DEF[f],t=S.tx&&S.tx.flow===f?S.tx:null,v={bal:fmt(S.bal),used:fmt(S.used||86400),charged:fmt(S.charged||150000)};
  if(d){var a=(t&&t.amt)||d.amt;if(f==='pay'){var dc=S.disc==null?2000:S.disc;a=5600-dc;v.disc='-'+fmt(dc)}v.amt=fmt(a);v.after=fmt(t&&t.done?t.after:Math.max(0,S.bal+d.sign*a));
    var to=(t&&t.to)||{name:'이서연',sub:'010-****-1234'};v.name=to.name;v.sub=to.sub;v.now=(t&&t.at)||nowStr();v.pt=fmt(12000-(t&&t.done&&f==='point'?t.amt:0))}
  return v;
}
function hydrate(P){
  if(!P.tp)tokenize(P);var v=values(P);
  if(P.flow==='send'&&S.tx&&S.tx.flow==='send'&&S.tx.to&&S.tx.to.ini){$$('div',P.scr).forEach(function(d){var p=d.children[0];if(d.children.length===1&&p.tagName==='P'&&px(d,'width')===px(d,'height')&&px(d,'width')>=36&&px(d,'width')<=56&&txt(p).length===1&&/[가-힣]/.test(txt(p))){p.textContent=S.tx.to.ini;if(S.tx.to.bg)d.style.background=S.tx.to.bg}})}
  P.tp.forEach(function(o){
    if(o.hold)return;
    var s=o.t.replace(/\{(\w+)\}/g,function(m,k){return v[k]!=null?v[k]:m});
    if(o.mask&&S.hide)s='•••••••';
    if(o.n.nodeValue!==s)mutate(o.p,function(){o.n.nodeValue=s});
  });
}

/* ───── 화면 만들기 ───── */
function fetchScr(id){
  if(cache[id])return Promise.resolve(D.importNode(cache[id],true));
  return fetch(id+EXT,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error(id);return r.text()}).then(function(h){
    var d=new DOMParser().parseFromString(h,'text/html'),s=d.querySelector('.scr');if(!s)throw new Error(id);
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
function mount(P){
  if(P.m)return;P.m=1;
  [hotspots,keypad,switches,carousels,inputs,segs,tabs,timers,pageOptions,function(){if(SCR[P.id]&&!P.ovBase)SCR[P.id](P)},function(){if(!P.tp)tokenize(P)}].forEach(function(f){try{f(P)}catch(e){console.error(P.id,e)}});
}
function shown(P){
  try{hydrate(P)}catch(e){console.error(e)}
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
    if(px(b,'height')!==48||b.hasAttribute('data-go')||b.closest('[data-go]')||!b.querySelector('p'))return;
    if(/^(취소|닫기|아니요)$/.test(txt(b)))b.setAttribute('data-back','1');
    else if(/rgb\(28, 35, 64\)|#1c2340/i.test(b.style.background)){b.setAttribute('data-act','1');b._act=function(){if(E.onOk&&E.onOk()===false)return;history.back()}}
  });
  [inputs,segs,switches].forEach(function(f){try{f(OP)}catch(e){console.error(e)}});
  try{options(E,box)}catch(e){console.error(e)}
  try{if(SCR[id])SCR[id](OP)}catch(e){console.error(e)}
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
var SELBG='rgb(255, 248, 225)',SELSH='rgb(28, 35, 64) 0px 0px 0px 1.5px inset';
function isSel(k){return /fff8e1|255, 248, 225|ffe9a8/i.test(k.style.background)}
function optGroups(root,loose){
  var out=[];
  $$('div',root).forEach(function(g){
    if(g._opt||g.closest('[data-tabs]'))return;
    var ks=[].slice.call(g.children).filter(function(k){return k.tagName==='DIV'&&px(k,'height')>=36});
    if(ks.length<2||ks.length<g.children.length-1)return;
    var w=px(ks[0],'width'),same=ks.every(function(k){return Math.abs(px(k,'width')-w)<2&&k.querySelector('p')&&!k.querySelector('.fld')&&!k._seg&&!k._sel&&(w<170||k.style.boxShadow||k.style.background)&&$$('p',k).length<=4});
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
  G.on=k;k.animate([{transform:'scale(.96)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'});buzz(6);return true;
}
function options(E,box){
  optGroups(box,true).forEach(function(G){
    G.ks.forEach(function(k){
      k.setAttribute('data-act','1');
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
  P.opts.forEach(function(G){G.ks.forEach(function(k){if(k.hasAttribute('data-go')||k.querySelector('[data-go]'))return;k.setAttribute('data-act','1');k.style.setProperty('--ps',.985);k._act=function(){pick(G,k)}})});
}
function firstText(k){var p=k.querySelector('p');return p?txt(p):''}
function bgUrl(e){var m=/url\(["']?([^"')]+)/.exec(e.style.background||'');return m?m[1]:''}
function applyPick(host,old,now){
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

/* ───── 누름 반응 · 누르기 ───── */
var PSEL='[data-go],[data-back],[data-act],[data-key]';
function bindInput(){
  var pe=null,px0=0,py0=0,timer=null;
  var off=function(){clearTimeout(timer);if(pe){pe.classList.remove('on');pe=null}};
  stage.addEventListener('pointerdown',function(e){
    var k=e.target.closest('[data-key]');
    if(k){e.preventDefault();pressKey(k);return}
    var t=e.target.closest(PSEL);if(!t)return;
    px0=e.clientX;py0=e.clientY;pe=t;
    var w=t.getBoundingClientRect().width/Z();
    t.style.setProperty('--ps',w>300?.985:w>120?.97:w>56?.95:.88);
    t.classList.add('prs');timer=setTimeout(function(){if(pe)pe.classList.add('on')},35);
  });
  stage.addEventListener('pointermove',function(e){if(pe&&(Math.abs(e.clientX-px0)>9||Math.abs(e.clientY-py0)>9))off()});
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){stage.addEventListener(n,function(){if(pe){var x=pe;clearTimeout(timer);x.classList.add('on');setTimeout(function(){x.classList.remove('on')},110);pe=null}})});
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
    if(t.closest('[data-tabs]')&&!ROOT[id])go(id,{replace:true,kind:'fade'});else go(id);
  },false);
  D.addEventListener('keydown',function(e){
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
  var T=tx(f),v=T.amt||0,cta=null;
  $$('[data-go]',P.el).forEach(function(e){if(px(e,'height')>=44&&px(e,'width')>=200)cta=e});
  function max(){return f==='charge'?Math.max(0,2000000-S.bal):f==='point'?12000:S.bal}
  function over(){return v>max()}
  function paint(){
    setText(ap,fmt(v));ap.style.color=v?col:'#c4c4c4';if(unit)unit.style.color=v?col:'#c4c4c4';
    if(sub){
      if(over()){setText(sub,f==='charge'?'보유 한도 200만원을 넘을 수 없습니다.':f==='point'?'보유 포인트 12,000P까지 전환할 수 있습니다.':'잔액이 부족합니다. 보유 머니 '+fmt(S.bal)+'원');sub.style.color='#e5484d'}
      else{setText(sub,pre+fmt(/후/.test(pre)?S.bal+d.sign*v:S.bal)+suf);sub.style.color=scol}
    }
    T.amt=v;save();
  }
  P.onKey=function(k){
    var n=k==='del'?Math.floor(v/10):parseInt(String(v)+k,10);
    if(n>99999999){shake(ap.parentNode);return}
    v=n;paint();if(over())shake(ap.parentNode);
  };
  $$('p',P.scr).forEach(function(p){
    var t=txt(p),m=/^\+(\d+)만$/.exec(t),c=p.parentNode;
    if(!m&&t!=='전액')return;
    c.setAttribute('data-act','1');c._act=function(){v=m?v+m[1]*10000:max();paint();if(over())shake(ap.parentNode);buzz(6)};
  });
  P.before=function(id,e){
    if(e!==cta)return;
    if(v<=0){shake(ap.parentNode);toast('금액을 입력해 주세요.');return false}
    if(over()){shake(ap.parentNode);if(f==='send'){go('P-090');return false}toast(f==='charge'?'충전 한도를 넘었습니다.':f==='point'?'보유 포인트를 넘었습니다.':'잔액이 부족합니다.');return false}
    if(f==='send'&&v>500000){go('P-091');return false}
  };
  P.onShow=function(){T=tx(f);v=T.amt||0;paint()};
  paint();
}

/* ───── 스위치 ───── */
function switches(P){
  $$('i',P.el).forEach(function(i){
    var u=bgUrl(i);if(px(i,'width')!==44||px(i,'height')!==26||!/s13vddbc|s1w9hp1e/.test(u))return;
    var row=i.parentNode,key=P.id+':'+(firstText(row)||$$('i',P.el).indexOf(i)),on=/s13vddbc/.test(u);
    if(S.sw[key]!=null)on=!!S.sw[key];
    i.style.background='';i.classList.add('sw');i.classList.toggle('on',on);
    var hit=px(row,'height')<=80?row:i;hit.setAttribute('data-act','1');hit.style.setProperty('--ps',1);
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
    var n=ks.length,maxX=Math.max(0,lastR+off*2-W),i=0,x=0,dots=null;
    function pos(k){return Math.min(k*step,maxX)}
    function set(k,quick){i=Math.max(0,Math.min(n-1,k));while(i>0&&pos(i)===pos(i-1)&&pos(i)===maxX&&pos(i-1)>=maxX)i--;var to=-pos(i);tr.animate([{transform:'translateX('+x+'px)'},{transform:'translateX('+to+'px)'}],{duration:RM?1:(quick?200:380),easing:EASE});x=to;tr.style.transform='translateX('+x+'px)';dots&&dots(i)}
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
    var nx=c.nextElementSibling,ind=nx&&px(nx,'height')<=12?nx.querySelector('i'):null;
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
      if(/^#1c2340|rgb\(28, 35, 64\)/i.test(k.style.background)){if(on)return false;on=k}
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
  if(P.id==='P-007'||P.id==='P-063'){
    $$('i',P.scr).forEach(function(i){
      if(px(i,'width')===64&&px(i,'height')===24&&px(i,'left')>=270&&px(i.parentNode,'top')<=60){
        var a=el('div'),b=el('div');a.style.cssText='left:'+(px(i,'left')-6)+'px;top:'+(px(i,'top')-8)+'px;width:38px;height:40px';
        b.style.cssText='left:'+(px(i,'left')+32)+'px;top:'+(px(i,'top')-8)+'px;width:38px;height:40px';
        a.setAttribute('data-go','P-008');b.setAttribute('data-go','P-009');i.parentNode.appendChild(a);i.parentNode.appendChild(b);
      }
    });
  }
}
function countTo(P,o,from,to){
  var t0=null,dur=RM?1:800;o.hold=1;
  function step(ts){if(t0==null)t0=ts;var k=Math.min(1,(ts-t0)/dur),e=1-Math.pow(1-k,3),s=fmt(from+(to-from)*e);
    mutate(o.p,function(){o.n.nodeValue=s});if(k<1&&P===top())requestAnimationFrame(step);else{o.hold=0;hydrate(P)}}
  requestAnimationFrame(step);
}
/* 홈 */
SCR['P-007']=function(P){
  var CAT={'머니':['충전','송금','QR 결제','환전','포인트 전환','출금','이용내역','연결 계좌'],'혜택':['출석체크','쿠폰함','이벤트','선물하기'],'금융상품':['적금','카드','안심 보험']};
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
    var rows=Math.max(1,Math.ceil(keep.length/4)),nh=gh-(4-rows)*rowH,dh=nh-px(grid,'height');
    if(dh)grow(grid,dh);
  };
  /* 잔액 가리기 */
  var eye=null,lab=findP(P.scr,/^보유 머니$/);if(lab&&lab.nextElementSibling&&lab.nextElementSibling.tagName==='I')eye=lab.nextElementSibling;
  var balP=findP(P.scr,/^128,500$/,28);
  tokenize(P);P.tp.forEach(function(o){if(o.p===balP){o.mask=1;P.balT=o}});
  if(eye){var hit=el('div');hit.style.cssText='left:'+(px(eye,'left')-9)+'px;top:'+(px(eye,'top')-9)+'px;width:36px;height:36px';eye.parentNode.appendChild(hit);hit.setAttribute('data-act','1');
    hit._act=function(){S.hide=!S.hide;save();eye.style.opacity=S.hide?.45:1;hydrate(P);if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility=S.hide?'hidden':''};
    if(S.hide){eye.style.opacity=.45;if(balP&&balP.nextElementSibling)balP.nextElementSibling.style.visibility='hidden'}}
  P.onShow=function(){
    if(P.lastBal!=null&&P.lastBal!==S.bal&&P.balT&&!S.hide){var d=S.bal-P.lastBal;countTo(P,P.balT,P.lastBal,S.bal);later(P,function(){toast((d>0?'+':'-')+fmt(Math.abs(d))+'원 · 보유 머니 '+fmt(S.bal)+'원')},350)}
    P.lastBal=S.bal;
  };
};
/* 이용내역: 방금 한 거래를 목록 맨 위에 추가 */
SCR['P-069']=function(P){
  var grp=null,tpl={};
  $$('p',P.scr).forEach(function(p){var t=txt(p),g=p.parentNode;if(/^12월 \d+일 \(.\)$/.test(t)&&g.querySelectorAll('[data-go]').length===1&&!grp)grp=g});
  $$('[data-go]',P.scr).forEach(function(r){var t=txt(r);if(px(r,'width')<300)return;if(/머니 충전/.test(t)&&!tpl.charge)tpl.charge=r;if(/머니 송금/.test(t)&&!tpl.send)tpl.send=r;if(/QR 결제/.test(t)&&!tpl.pay)tpl.pay=r});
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
      var title=e.f==='charge'?'머니 충전':e.f==='send'?e.to||'송금':e.f==='withdraw'?'머니 출금':'모아편의점 역삼점';
      var sub=e.f==='charge'?'하나은행 1234 · '+time:e.f==='send'?'머니 송금 · '+time:e.f==='withdraw'?'하나은행 1234 · '+time:'QR 결제 · '+time;
      var g=grp.cloneNode(false),hp=grp.querySelector('p').cloneNode(true),box=grp.children[1].cloneNode(false);
      if(!head){hp.textContent='12월 21일 (월) · 오늘';g.appendChild(hp);box.appendChild(row);g.appendChild(box);
        var slot=px(grp,'height')+20,t0=px(first,'top');
        [].forEach.call(list.children,function(c){if(c.style&&px(c,'top')>=t0-1)c.style.top=(px(c,'top')+slot)+'px'});
        g.style.top=t0+'px';g.style.height=px(grp,'height')+'px';box.style.height='68px';row.style.top='0px';list.appendChild(g);grow(list,slot);head={g:g,box:box,n:1};
      }else{
        [].forEach.call(head.box.children,function(c){c.style.top=(px(c,'top')+68)+'px'});row.style.top='0px';head.box.insertBefore(row,head.box.firstChild);head.n++;
        head.box.style.height=(68*head.n)+'px';var gb=px(head.g,'top')+px(head.g,'height');head.g.style.height=(px(head.g,'height')+68)+'px';
        [].forEach.call(list.children,function(c){if(c!==head.g&&c.style&&px(c,'top')>=gb-1)c.style.top=(px(c,'top')+68)+'px'});grow(list,68);
      }
      ps[0].textContent=title;ps[1].textContent=sub;
      var ap=ps.filter(function(x){return /^[+\-][\d,]+$/.test(txt(x))})[0];if(ap)setText(ap,(DEF[e.f].sign>0?'+':'-')+fmt(e.amt));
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
    /* 화살표만 약관 본문으로 이동 */
    var ar2=$$('i',r.row).pop();if(ar2&&ar2!==r.i){var h2=el('div');h2.style.cssText='left:'+(px(ar2,'left')-12)+'px;top:0;width:44px;height:'+px(r.row,'height')+'px';h2.setAttribute('data-go',id||'P-088');r.row.appendChild(h2)}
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
    buzz([10,40,18]);
  };
}
['P-011','P-021','P-025','P-029','P-033','P-036','P-085'].forEach(function(id){SCR[id]=celebrate});
/* QR 결제 — 스캔: 인식선이 움직이고 잠시 뒤 인식 */
SCR['P-023']=function(P){
  var area=$$('[data-go="P-024"]',P.scr)[0];if(!area)return;
  var line=el('div','scan');area.appendChild(line);area.style.overflow='hidden';
  var h=px(area,'height');
  P.onShow=function(){
    if(P.sa)P.sa.cancel();
    P.sa=line.animate([{top:(h*.22)+'px',opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.85},{top:(h*.72)+'px',opacity:0}],{duration:1900,iterations:Infinity,easing:'ease-in-out'});
    later(P,function(){if(top()===P){buzz(30);toast('모아편의점 역삼점 QR을 인식했습니다.');later(P,function(){if(top()===P)go('P-024')},500)}},3200);
  };
  P.onHide=function(){if(P.sa){P.sa.cancel();P.sa=null}};
};
/* 출석체크 */
SCR['P-066']=function(P){
  var btnP=findP(P.el,/오늘 출석하고/),btn=btnP?btnP.closest('div[style*="border-radius"]')||btnP.parentNode:null;
  if(!btn)return;
  while(btn.parentNode&&px(btn,'height')<44&&!btn.parentNode.classList.contains('ab')&&!btn.parentNode.classList.contains('scr'))btn=btn.parentNode;
  var today=null,stamp=null;
  $$('p',P.scr).forEach(function(p){if(txt(p)==='21'&&px(p,'fontSize')===14&&px(p.parentNode,'width')===40)today=p.parentNode.parentNode});
  if(today)[].forEach.call(today.parentNode.parentNode.querySelectorAll('i'),function(e){if(!stamp&&bgUrl(e)&&px(e,'width')===48)stamp=e});
  function setDone(animate){
    setText(btnP,'오늘 출석을 완료했습니다');btn.style.background='#e8e8e8';btnP.style.color='#8a8a8a';btn.removeAttribute('data-act');btn._act=null;
    var sw=function(re,fn,fs){$$('p',P.scr).forEach(function(p){var t=txt(p);if(re.test(t)&&(!fs||px(p,'fontSize')===fs))setText(p,fn(t))})};
    sw(/^3$/,function(){return '4'},36);sw(/^4일 더 출석 시/,function(t){return t.replace('4일','3일')});sw(/^연속 3일째$/,function(){return '연속 4일째'});sw(/^7일까지 4일 남음$/,function(){return '7일까지 3일 남음'});
    var acc=findP(P.scr,/^12월 누적$/);if(acc&&acc.nextElementSibling)setText(acc.nextElementSibling,'40');
    $$('div',P.scr).forEach(function(b){var par=b.parentNode,h=px(b,'height');if(h>=3&&h<=8&&!b.children.length&&par.children.length<=2&&px(par,'width')>=200&&px(b,'width')<px(par,'width')-10&&px(b,'left')===0&&/1c2340|rgb\(28, 35, 64\)/i.test(b.style.background)){b.style.transition='width .6s '+EASE;b.style.width=(px(par,'width')*4/7)+'px'}});
    if(today&&stamp&&!today._done){today._done=1;var s=stamp.cloneNode(true);s.style.left=px(today,'left')+'px';s.style.top=px(today,'top')+'px';today.style.visibility='hidden';today.parentNode.appendChild(s);
      if(animate)s.animate([{transform:'scale(2.2) rotate(-18deg)',opacity:0},{transform:'scale(.9) rotate(0)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],{duration:460,easing:'cubic-bezier(.3,1.3,.5,1)'})}
  }
  if(S.att){later(P,function(){setDone(false)},0);return}
  btn.setAttribute('data-act','1');
  btn._act=function(){S.att=true;save();setDone(true);buzz([12,50,20]);later(P,function(){toast('10머니가 적립되었습니다.')},380)};
};
/* 날짜 선택 시트: 날짜를 누르면 선택 표시가 옮겨 감 */
SCR['P-162']=function(P){
  var cells=[],on=null;
  $$('p',P.scr).forEach(function(p){var c=p.parentNode;if(/^\d{1,2}$/.test(txt(p))&&px(c,'width')===px(c,'height')&&px(c,'width')>=32&&px(c,'width')<=44){cells.push(c);if(/rgb\(28, 35, 64\)|#1c2340/i.test(c.style.background))on=c}});
  if(!on)return;var onBg=on.style.background,onCol=on.querySelector('p').style.color,onW=on.querySelector('p').style.fontWeight;
  cells.forEach(function(c){
    var p=c.querySelector('p');if(/217, 217, 217|d9d9d9/i.test(p.style.color))return;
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
    var live=TABFILTER[P.id]&&!ks.some(function(k){return k.hasAttribute('data-go')||k.querySelector('[data-go]')});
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
        if(P.onTab)P.onTab(txt(k),i,g);else autoFilter(P,g,txt(k));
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
    var w=px(e,'width'),h=px(e,'height');return w>=280&&h>=44&&h<=170&&e.querySelectorAll('p').length>=2;
  });
  var leafs=cand.filter(function(e){return !cand.some(function(o){return o!==e&&e.contains(o)})});
  var lc=function(e){var n=0;leafs.forEach(function(l){if(e===l||e.contains(l))n++});return n};
  var rows=cand.filter(function(e){if(lc(e)>1)return false;for(var a=e.parentNode;a&&a!==P.scr;a=a.parentNode){if(cand.indexOf(a)>=0&&lc(a)<=1)return false}return true});
  /* 가장 많은 모양(폭·깊이)의 줄만 목록으로 봄 */
  var depth=function(e){var d=0;while(e&&e!==P.scr){d++;e=e.parentNode}return d},cnt={},best=null;
  rows.forEach(function(r){var k=Math.round(px(r,'width'));cnt[k]=(cnt[k]||0)+1});
  Object.keys(cnt).forEach(function(k){if(!best||cnt[k]>cnt[best])best=k});
  rows=rows.filter(function(r){return Math.round(px(r,'width'))==best});
  var pars=[],pc=[];rows.forEach(function(r){var i=pars.indexOf(r.parentNode);if(i<0){pars.push(r.parentNode);pc.push(1)}else pc[i]++});
  var M=null,mc=0;pars.forEach(function(q,i){if(pc[i]>mc||(pc[i]===mc&&M&&q.contains(M))){M=q;mc=pc[i]}});
  if(M&&mc>=2)rows=rows.filter(function(r){return M.contains(r)});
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
function autoFilter(P,g,label){
  var F=g._f||(g._f=mkFilter(P,g));if(!F)return;
  F.snap.forEach(function(o){o[0].style.top=o[1];o[0].style.height=o[2];o[0].style.display=o[3]});
  var key=label.replace(/\s*\d+$/,''),keys=FKEY[key]||[key],all=/^전체/.test(key),n=0;
  var vis=F.rows.map(function(r){
    if(all)return true;var t=txt(r);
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
      $$('p',P.scr).forEach(function(p){var t=txt(p);if(/후 잔액$/.test(t)){var val=p.parentNode.querySelectorAll('p');}});
      var lab=findP(P.scr,/후 잔액$/);if(lab){var row=lab.parentNode,vp=$$('p',row).filter(function(x){return /^[\d,]+원$/.test(txt(x))})[0];if(vp)setText(vp,fmt(Math.max(0,S.bal-v))+'원')}}
    return;
  }
  if(CHIPFILTER[P.id])autoFilter(P,g,label);
}

/* 환전 — 금액 입력 */
SCR['P-028']=function(P){
  var krw=findP(P.scr,/^14,500$/),usd=findP(P.scr,/^10\.00$/);if(!krw||!usd)return;
  var v=0,RATE=1450,col=krw.style.color;
  function paint(){setText(krw,fmt(v));setText(usd,(v/RATE).toFixed(2));krw.style.color=v?col:'#c4c4c4'}
  P.onKey=function(k){var n=k==='del'?Math.floor(v/10):parseInt(String(v)+k,10);if(n>S.bal){shake(krw.parentNode.parentNode);toast('보유 머니 '+fmt(S.bal)+'원까지 환전할 수 있습니다.');return}v=n;paint()};
  P.before=function(id){if(id==='P-029'&&v<=0){shake(krw.parentNode.parentNode);toast('바꿀 금액을 입력해 주세요.');return false}if(id==='P-029'){S.fx={krw:v,usd:(v/RATE).toFixed(2)};S.bal-=v;S.fx.after=S.bal;save()}};
  P.onShow=function(){v=0;paint()};paint();
};
SCR['P-029']=function(P){
  celebrate(P);var x=S.fx;if(!x)return;
  var a=findP(P.scr,/^10\.00$/),b=findP(P.scr,/^14,500원$/),c=findP(P.scr,/^114,000원$/);
  var s0=P.onShow;P.onShow=function(){if(a)setText(a,x.usd);if(b)setText(b,fmt(x.krw)+'원');if(c)setText(c,fmt(x.after)+'원');s0&&s0()};
};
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
  stage=el('div');stage.id='stage';D.body.appendChild(stage);fit();window.addEventListener('resize',fit);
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
window.PTPAY={go:go,toast:toast,state:function(){return S},top:top};
})();
