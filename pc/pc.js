/* Payotter PC 소개 페이지 — 스크롤과 마우스 위치로 층마다 다르게 움직입니다. 라이브러리 없음 */
(function(){
var $=function(s,r){return(r||document).querySelector(s)},$$=function(s,r){return[].slice.call((r||document).querySelectorAll(s))};
var still=matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp=function(v,a,b){return v<a?a:v>b?b:v},lerp=function(a,b,t){return a+(b-a)*t};
var ss=function(v,a,b){v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};              /* 부드러운 0→1 */
var out=function(v,a,b){v=clamp((v-a)/(b-a),0,1);return 1-Math.pow(1-v,3)};
var hex=function(h){return[0,2,4].map(function(i){return parseInt(h.substr(i,2),16)})};
var mix=function(a,b,t){a=hex(a);b=hex(b);return'rgb('+a.map(function(v,i){return Math.round(lerp(v,b[i],t))}).join()+')'};
var ramp=function(L,s){var i=clamp(Math.floor(s),0,L.length-2);return mix(L[i],L[i+1],clamp(s-i,0,1))};
/* 세로 화면(모바일) 배치. 좌우 195, 위아래 345 안에 놓음. mo(PC 값, 모바일 값) */
var MO=document.documentElement.classList.contains('m'),mo=function(a,b){return MO?b:a},MS=mo(1,.6),PK=mo(1,.69),TK=mo(1.034,.66),IS=mo(1,.6);
var U=1,B=1,CY=0,SA=411,VH=1,VW=1,y=scrollY,mx=0,my=0,tx=0,ty=0,T=0,vel=0;
/* 기준점 0,0은 메뉴를 뺀 나머지 공간의 가운데(화면 가운데에서 CY만큼 아래). SA는 그 공간 높이의 절반(U 단위). 장면의 내용은 위아래 345 안에 두면 어느 화면에서도 여백이 8% 이상 남음.
    내용은 U(좌우 545 안 = 최대 1200px), 배경 금화는 B(화면 전체 기준) 단위 */
function put(e,x,yy,o){o=o||{};var op=o.o==null?1:o.o;e.style.visibility=op<.01?'hidden':'visible';e.style.opacity=op;
 var k=o.b?B:U;e.style.transform='translate(-50%,-50%) translate3d('+(x*k).toFixed(1)+'px,'+(yy*k+(o.n?0:CY)).toFixed(1)+'px,0) rotate('+(o.r||0).toFixed(2)+'deg) scale('+(o.s==null?1:o.s).toFixed(4)+')'+(o.t||'')}
/* 자리에 도착하면 위에서부터 하나씩 나타나고(show), 장면을 떠나면 처음으로 돌아감 */
/* 장면 글자색: 강조색, 설명색 */
function ton(t){t=t.split(',');return'--ac:'+t[0]+';--bd:'+t[1]}
var NOW=performance.now();
function seq(L,i,c){L.forEach(function(e,k){e.classList.add(c||'sq');e.style.setProperty('--i',(i||0)+k)});return L}
function show(L,on,off){L.forEach(function(e){if(on)e.classList.add('in');else if(off)e.classList.remove('in')})}
/* 3D 아이콘은 크기로 나타남: 0→1, 살짝 튀어나왔다 돌아옴 */
function pop(e,on,off,dl){if(off)e.t0=0;else if(on&&!e.t0)e.t0=NOW;if(!e.t0)return 0;if(still)return 1;var v=clamp((NOW-e.t0-dl)/700,0,1)-1;return v<=-1?0:1+2.2*v*v*v+1.2*v*v}
/* 해달 그림자: 바닥에 드리우는 것(sd)과 누운 몸 뒤에 깔리는 것(1 가까운, 2 먼) */
function shd(n,p,st){return el('<img class="a sd" src="/pc/i/sd-'+n+'.webp" alt="" style="'+st+'">',p)}
function el(h,p){var d=document.createElement('div');d.innerHTML=h;d=d.firstElementChild;p.appendChild(d);return d}

/* ── 실시간 3D: 휴대폰(phone.js)과 아이콘(icon3d.js). 지원하지 않는 브라우저는 기존 그림을 씁니다 ── */
var P3=window.Phone3D||{ok:false},I3=window.Icon3D||{ok:false};
if(P3.ok)['s007','s019','s024','s028','s041','s046','s050','s170','s171','s172','s-bio'].forEach(function(n){P3.load(n,'/pc/i/'+n+'.webp?v=5')});
if(I3.ok)I3.load('/pc/i/m-icons.bin?v=15').then(function(){return I3.load('/pc/i/m-deco.bin?v=3')});
/* 아이콘 하나: 3D면 캔버스, 아니면 그림 */
function ico(n,cls,img,st,p){var e=el(I3.ok?'<canvas class="i3 '+cls+'" width="8" height="8" style="'+(st||'')+'"></canvas>':'<img class="'+cls+'" src="'+img+'" alt="" style="'+(st||'')+'">',p);e.n3=n;return e}
/* 화면에 보일 때만 그림. px: 캔버스 크기(px) */
function turn(e,px,rx,ry,rz,pal){if(I3.ok&&e.style.visibility!=='hidden')I3.draw(e,e.n3,px,rx,ry,rz,pal,!!pal)}

/* ── 1. 첫 화면과 휴대폰 ── */
var A1=$('#a1'),st1=$('.stage',A1),ST=[
 {h:'연결 계좌에서<br><b>바로 충전합니다.</b>',t:'#6b3100,#4c340d',p:'충전한 머니로 <b>송금과 결제를</b><br>바로 하실 수 있습니다.',o:'mom',i:'wallet',s:'s007',c:['보유 머니','128,500원'],b:'FFD978'},
 {h:'받는 분을<br><b>확인하고 보냅니다.</b>',t:'#4f177e,#35294d',p:'연락처나 계좌번호로<br><b>수수료 없이</b> 보내실 수 있습니다.',o:'cu',i:'envelope',s:'s019',c:['송금 수수료','무료'],b:'D3B6EC'},
 {h:'쿠폰 할인받고<br><b>한 번에 결제합니다.</b>',t:'#004148,#163539',p:'가맹점 QR 코드를 인식하시면<br><b>할인이 자동으로</b> 적용됩니다.',o:'dad',i:'qr',s:'s024',c:['쿠폰 할인','-2,000원'],b:'8FD9DE'},
 {h:'떠나기 전에<br><b>환전해 두세요.</b>',t:'#073270,#182c3f',p:'다섯 가지 외화를<br><b>우대 환율로</b> 바꾸실 수 있습니다.',o:'kal',i:'globe',s:'s028',c:['환율 우대','90%'],b:'9CCBF0'}];
var ph=$('#ph'),H='';for(var z=-10;z<=10;z+=2)H+='<i style="transform:translateZ(calc('+z+'*var(--u)))"></i>';
ph.innerHTML=H+'<div class="bk" style="transform:translateZ(calc(-11*var(--u))) rotateY(180deg)"><img src="/i/logo.svg" alt=""></div><div class="fr" style="transform:translateZ(calc(11*var(--u)))"><div class="scrn">'+ST.map(function(s){return'<img src="/pc/i/'+s.s+'.webp" alt="">'}).join('')+'</div></div>';
var pcv=P3.ok?el('<canvas class="pcv"></canvas>',ph.parentNode):null,PSH=$('.psh');if(pcv)ph.remove();
var scrs=$$('.scrn img',ph),steps=$('.steps'),front=$('.front');
ST.forEach(function(s){s.cp=el('<div class="a cp" style="'+ton(s.t)+'"><h2>'+s.h+'</h2><p>'+s.p+'</p></div>',steps);s.ot=el('<img class="a ot" src="/pc/i/o-'+s.o+'.webp" alt="">',steps);
 s.g1=seq($$('h2,p',s.cp));
 s.ic=ico(s.i,'a ic','/pc/i/d-'+s.i+'.webp?v=5','',front);s.ch=el('<div class="a"><div class="chip"><span>'+s.c[0]+'</span><b>'+s.c[1]+'</b></div></div>',front);seq([s.ch.firstElementChild],2,'sp');
 /* 자세마다 다른 그림자: 0 서 있음(발에 붙음), 1 떠 있음(바닥이 떨어져 있음), 2 누움(몸 뒤) */
 s.k={cu:1,dad:2}[s.o]||0;if(!s.k)s.ot.style.transformOrigin='50% 99%';
 s.sd=s.k===2?[shd('dad1',steps,'height:calc('+691*MS+'*var(--u))'),shd('dad2',steps,'height:calc('+691*MS+'*var(--u))')]:[shd(s.o,steps,'height:calc('+(s.k?311:352)*MS+'*var(--u))')]});
/* 결제 장면: 누운 해달 뒤로 퍼지는 물결 */
var WV=el('<div class="a wv" aria-hidden="true"><i></i><i></i><i></i><i></i></div>',steps);
/* 금화: x, y, 크기, 깊이(클수록 앞), 회전 */
var CO=MO?[[-168,-176,40,.5,-14],[164,-150,50,.7,16],[-172,-28,30,.3,20],[174,-44,34,.4,-20],[-166,232,48,.8,10],[158,300,56,1,24]]:[[-610,-150,70,.5,-14],[-560,10,54,.3,20],[590,-190,92,.7,16],[330,-20,46,.25,-20],[-246,302,76,.8,10],[650,130,60,.4,-8],[-628,222,140,1.5,-22],[206,292,92,1.2,24]];
var coins=CO.map(function(c){var e=ico('coin','','/pc/i/coin.webp?v=5','width:calc('+c[2]*(I3.ok?1.42:1)+'*var(--b))',$('#coins'));if(c[3]>1.1)e.style.filter='blur('+(c[3]*2.4)+'px)';return e});
var L1=$('.l1'),L2=$('.l2'),HO=$('.ho'),HD=$('.hd'),C1=$('.hc1'),C2=$('.hc2'),PW=$('.phw'),GL=$('.glow'),HS=shd('holo',st1,'height:calc('+mo(297,185)+'*var(--u));z-index:0'),HG=seq([L1,L2].map(function(e){e.innerHTML='<span>'+e.innerHTML+'</span>';return e.firstElementChild}).concat($$('.hd p,.hd .btn')));st1.insertBefore(HS,HO);
function act1(t){
 var g=ss(t,0,.85),f=Math.sin(T/900),f2=Math.sin(T/1300+1),s=0,i;for(i=0;i<3;i++)s+=ss(t,1.8+i,2.35+i);
 st1.style.backgroundColor=t<1.1?ramp(['CFC6F8','F3D3E4','FFD6B0',ST[0].b],ss(t,.3,1)*3):ramp([ST[0].b,'FFCDB2',ST[1].b,'A9BEF2',ST[2].b,'93D2EC',ST[3].b],s*2);
 put(L1,-g*900+mx*-10,mo(-300,-286)-g*20+my*-6,{o:1-ss(t,.35,.75)});put(L2,g*900+mx*-16,mo(-203,-231)+g*60+my*-8,{o:1-ss(t,.35,.75)});
 show(HG,t<.25,t>.8);
 var hz=(1-f)/2+t*2.4;put(HS,mo(22,-2)+mx*26+g*620+hz*6,mo(315,98)+my*10,{s:.92+hz*.17,o:clamp(1-hz*.42,0,1)*(1-ss(t,.2,.6))});
 put(HO,mo(0,-16)+mx*26+g*620,mo(158,-6)+f*9+my*16-g*760,{r:f2*1.6-g*34,s:.92+g*1.03,o:1-ss(t,.72,.9)});
 put(HD,mo(-413,0)+mx*8,mo(186,258)-t*150,{o:1-ss(t,.12,.38)});
 put(C2,mo(446,124)+mx*30,mo(164,64)+f2*10-t*980,{r:9,s:.82,t:' perspective(900px) rotateY('+(-24+mx*12+t*160)+'deg) rotateX('+(my*-8)+'deg)',o:1-ss(t,.6,.8)});
 put(C1,mo(332,-124)+mx*18,mo(206,92)-f*8-t*640,{r:-9,s:.72,t:' perspective(900px) rotateY('+(18+mx*10-t*140)+'deg)',o:1-ss(t,.6,.8)});
 var DX=VW/2-Math.max(6,VW/2-672)-13;/* 오른쪽 장면 점 표시의 자리. 금화가 겹치면 안쪽으로 비켜 놓음 */
 coins.forEach(function(e,k){var c=CO[k],q=1+t*c[3]*2.6,cr=c[2]*.55*B+30,cx=!MO&&Math.abs(c[0]*B-DX)<cr?(DX-cr)/B:c[0];put(e,cx*q+mx*46*c[3],c[1]*q+Math.sin(T/1000+k)*9+my*30*c[3]-t*140*c[3],{b:1,r:I3.ok?0:c[4]+t*90*(k%2?1:-1)+Math.sin(T/1400+k)*5,s:q,o:1-ss(t,.55,1.05)});
  turn(e,c[2]*1.42*B*q,14+Math.sin(T/1300+k)*12-my*16,(k%2?-1:1)*(28+t*300)+Math.sin(T/1700+k*2)*34+mx*22,c[4])});
 /* 휴대폰: 아래에서 한 바퀴 돌며 올라오고, 장면마다 한 바퀴씩 */
 var a=out(t,.22,1.12),sd=Math.cos(s*Math.PI),pull=Math.sin((s%1)*Math.PI);
 put(PW,lerp(0,sd*mo(40,-56),a)+mx*10,mo(-3,108)+(1-a)*980+f*5,{s:1-pull*.13});
 var rx=3-my*7+(1-a)*28,ry=sd*-20+s*360+mx*12-(1-a)*200,n=Math.round(s);
 put(PSH,lerp(0,sd*mo(40,-56),a)+mx*4+24*PK,mo(41,138)+(1-a)*980,{s:1-pull*.13,o:P3.ok?a:0,t:' scaleX('+(.42+.58*Math.abs(Math.cos(ry*Math.PI/180))).toFixed(3)+')'});
 if(pcv){if(PW.style.visibility!=='hidden'&&t>.15)P3.draw(pcv,ST[n].s,420,760,U*PK,rx,ry,sd*2.5,st1.style.backgroundColor)}
 else ph.style.transform='rotateX('+rx.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg) rotateZ('+(sd*2.5).toFixed(2)+'deg)';
scrs.forEach(function(e,k){e.style.visibility=k===n?'visible':'hidden'});
 ST.forEach(function(q,k){var d=s-k,ad=Math.abs(d),v=k?1:ss(t,.85,1.25),dir=k%2?-1:1,o=clamp(1.25-ad*2.7,0,1)*v,e=k?0:(1-out(t,.8,1.35));
  put(q.cp,mo(dir>0?-325:402,0)+mx*-8,mo(-10,-262)-d*260+e*160,{o:o});
  var on=ad<.2&&(k||t>1.12),off=ad>.52||(!k&&t<.8);show(q.g1,on,off);show([q.ch.firstElementChild],on,off);
  /* 서 있으면 발을 바닥에 두고 숨만 쉼, 떠 있거나 누우면 오르내림 */
  var K=q.k,bob=K===1?f*15:K?f*9:0,OX=mo(362,86)*dir,OY=mo(K===1?32:50,K===1?135:146),ox=OX+mx*20+d*dir*260,oy=OY+(e+Math.max(0,-d)*1.25)*900-Math.max(0,d)*1050+bob+my*16,rr=(K?f2*1.5:f2*.7)+d*dir*26,
   so=(1-ss(ad,.03,.4))*(k?1:1-ss(e,.02,.3)),up=(1-f)/2;
  put(q.ot,ox,oy,{r:rr,o:clamp(1.5-ad*1.5,0,1)*(k?1:ss(t,.75,.95)),t:K?'':' scaleY('+(1+f*.006).toFixed(4)+')'});
  if(K===0)put(q.sd[0],OX+mx*20+106.5*MS,OY+191.6*MS+my*16,{o:so});
  else if(K===1)put(q.sd[0],OX+mx*20+(25+up*9)*MS,OY+280*MS+my*16,{s:.86+up*.24,o:so*(1-up*.46)});
  else{put(q.sd[0],ox+(5+up*4)*MS,oy+(7+up*6)*MS,{r:rr,o:so*(.95-up*.25)});put(q.sd[1],ox+(17+up*13)*MS,oy+(25+up*19)*MS,{r:rr,s:1+up*.03,o:so*(.92-up*.26)});put(WV,ox-4,oy-6,{o:so})}
  var gz=k===3?ss(t,4.8,5.35):0,pp=pop(q.ic,on,off,430);put(q.ic,mo(-172,-124)*dir+mx*58*(1-gz),mo(218,266)-d*1300+e*700+(f2*10+my*34)*(1-gz),{s:(1+gz*2.4)*pp,r:I3.ok?0:-10*dir+d*70+gz*50,o:clamp(1.4-ad*2,0,1)*v});
  turn(q.ic,224*IS*U*(1+gz*2.4),12-my*18+f2*4-d*50,dir*26+mx*26+f*9+d*220+gz*150,-6*dir);
  put(q.ch,mo(236,96)*dir+mx*40,mo(-242,-70)-d*900+e*500-f*8+my*30,{r:d*-14,o:clamp(1.4-ad*2,0,1)*v})});
}

/* ── 2. 카드 10종 ── */
var CD=[['holo','글로벌 체크카드','해외 결제 수수료 0원, 온라인 쇼핑 2% 적립','F6F3FF','C6BFF0','372f78'],['family','패밀리 체크카드','대형마트 5%, 주말 외식 3% 적립','FFF0E8','F8BFA8','7a2410'],['dad','위켄드 체크카드','카페 10%, 영화 3,000원 할인','EAFBFB','9EDDE1','0c5059'],['cu','CU 체크카드','CU 10%, 편의점 택배 500원 할인','F6ECFD','CDB0E6','3a145c'],['moon','나이트 체크카드','심야 택시 10% 할인, 밤 배달 5% 적립','EBF0FD','A8B8E2','101d52'],['mom','컬처 체크카드','공연·전시 10% 할인, 운동·강좌 5% 적립','EAF7EE','A2CEB6','0a3a2c'],['kal','대한항공 체크카드','1,500원당 1마일 적립, 공항 라운지 연 2회','EEF8FF','ABD3F1','14406a'],['son','틴즈 체크카드','교통 10% 적립, 간식 5% 할인','FFF8EA','EACB9E','5e380e'],['npay','네이버페이 체크카드','네이버페이 포인트 2%, 예약 3% 적립','EAFCEF','A0E3B8','05502a'],['kelp','홈 체크카드','가구·침구 5% 할인, 병원·약국 5% 적립','ECF5F1','A7C8BE','1a4540']];
/* 카드 옆면 색: 카드마다 가장자리 색 */
var CE={holo:'e4defa',family:'f3583d',dad:'78d4db',cu:'652c8d',moon:'1a2e48',mom:'14735a',kal:'8ccdf0',son:'e8bfa5',npay:'04c75a',kelp:'506b4c'};
/* 정면 카드를 누르면 뒤집힘(FL). 다른 카드로 넘어가면 앞면으로 돌아옴 */
var FL=CD.map(function(){return{to:0,a:0,f:0,t:0}});
function flip(i,to){var q=FL[i];if(q.to===to)return;if(to)HT.done=1;q.f=q.a;q.to=to;q.t=performance.now();cds[i].setAttribute('aria-label',CD[i][1]+(to?' 앞면 보기':' 뒷면 보기'));cds[i].setAttribute('aria-pressed',to?'true':'false')}
function flA(q){var v=still?1:clamp((NOW-q.t)/820,0,1);v=v<.5?4*v*v*v:1-Math.pow(-2*v+2,3)/2;return q.a=lerp(q.f,q.to,v)}
var ring=$('#ring'),cds=CD.map(function(c){return el('<div class="cd'+(c[0]==='holo'?' g':'')+'" role="button" tabindex="-1" aria-pressed="false" aria-label="'+c[1]+' 뒷면 보기"><img src="/i/c3/'+c[0]+'-l.webp" alt="'+c[1]+'"><img src="/i/c3/'+c[0]+'-b.webp" alt=""><i></i></div>',ring)}),st2=$('#cards .stage'),DT=$('#dots'),dts=CD.map(function(c,i){return el('<button type="button" aria-label="'+c[1]+' 보기"></button>',DT)}),RG=$('.ringw'),CI=$('.cinfo'),CT=$('.ct'),CS=$('.cs'),cur=-1,SG=seq([CT,CS]),CG=seq([].slice.call(CI.children));
/* 입체 카드: 화면에는 캔버스가 보이고, 원래 카드 요소는 누르는 자리와 읽어 주기용으로 남김 */
var MC=[],SH={i:0,a:0},CC=el('<canvas class="c3d" aria-hidden="true"></canvas>',st2),C3=window.Card3D?Card3D(CC,cds.map(function(c){return[c.children[0],c.children[1]]}),CD.map(function(c){return CE[c[0]]}),0):null;st2.insertBefore(CC,RG);if(C3)ring.classList.add('v3');else CC.remove();
/* 정면 카드 아래 바닥 그림자: 카드와 가까운 좁고 진한 것, 넓게 퍼지는 것 */
var KS=[1,2].map(function(n){var e=el('<div class="a ks k'+n+'"></div>',st2);st2.insertBefore(e,C3?CC:RG);return e});
/* 뒷면 안내: 정면 카드 아래쪽에 카드마다 잠시 나왔다 사라짐. 한 번 뒤집으면 더 나오지 않음 */
var HY=118,HT={k:-1,t:0,done:0,e:el('<div class="a tapt" aria-hidden="true"><span><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path fill="#fff" d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74c-3.6-.76-3.54-.75-3.67-.75-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg>'+(matchMedia('(hover:none)').matches?'터치':'클릭')+'하면 뒷면을 보실 수 있어요</span></div>',st2)};
/* 카드마다 어울리는 3D 장식 4종. 색은 그 자리의 배경색과 같게 맞춤 */
var DC=[['skateboard','globe','bag','coin'],['cart','cutlery','heart','gift'],['shades','coffee','shell','clapper'],['balloon','parcel','ribbon','bag'],['moon','taxi','star','cloud'],['mask','dumbbell','note','ticket'],['airplane','suitcase','cloud','globe'],['bus','donut','headset','popsicle'],['ppoint','bag','cal','card'],['kelp','sofa','capsule','shell']],
/* 자리: x, y, 크기, 깊이, 몇 번째 장식 */
SL=MO?[[-150,-196,104,.7,0],[156,-176,96,.9,1],[-158,176,104,1,3]]:[[-560,-176,250,.7,0],[545,206,280,.9,1],[572,-206,210,.6,2],[-520,232,250,1,3],[-352,-262,88,.35,2],[356,-266,82,.3,0],[-652,34,104,.4,1],[656,14,98,.45,3]],
DB=$('.deco'),DK=I3.ok?[0,1].map(function(){return SL.map(function(q){return el('<canvas width="8" height="8" style="width:calc('+q[2]*1.42+'*var(--b))"></canvas>',DB)})}):null;
function deco(s,e){if(!DK)return;var a=Math.floor(s),ct=ramp3(3,s),cb=ramp3(4,s);DK.forEach(function(pool,z){var i=a%2===z?a:a+1,d=i-s,on=Math.abs(d)<.62;pool.forEach(function(c,j){var q=SL[j];
  if(!on){c.style.visibility='hidden';return}var y=q[1]+Math.sin(T/1200+j*1.9)*12,o=clamp(1.5-Math.abs(d)*2.6,0,1)*(1-e);
  put(c,q[0]+d*760*q[3]+mx*-46*q[3]+(q[0]<0?-1:1)*e*300,y+my*-26*q[3]+e*160,{b:1,o:o,s:1-Math.abs(d)*.3});if(o<.01)return;
  var g=clamp((VH/2+CY+y*B)/VH,0,1),p=I3.tone([0,1,2].map(function(k){return lerp(ct[k],cb[k],g)}));c.n3=DC[i%10][q[4]];
  turn(c,q[2]*1.42*B,14+Math.sin(T/1500+j)*7-my*10,(q[0]<0?26:-26)+Math.sin(T/1900+j*2.3)*14+mx*14+d*200,(q[0]<0?-8:8)+Math.sin(T/2100+j)*4,p)})})}
function ramp3(k,s){var i=clamp(Math.floor(s),0,CD.length-1),a=hex(CD[i][k]),b=hex(CD[(i+1)%10][k]),t=clamp(s-i,0,1);return a.map(function(v,j){return lerp(v,b[j],t)})}
var col=function(k){return CD.concat([CD[0]]).map(function(c){return c[k]})};
/* 카드는 스크롤이 아니라 옆으로 밀거나(PC는 마우스로 끌거나) 점을 눌러 넘김. CK 고른 카드, CQ 지금 보이는 위치, CX 손가락으로 끄는 중.
   10장이 원으로 이어져 끝없이 넘어감: CK·CQ는 10을 넘거나 0보다 작아질 수 있고, 카드 번호는 c10()으로 구함 */
var CK=0,CQ=0,CX=null;function c10(v){return(v%10+10)%10}
function act2(t,dt){
 if(!CX){CQ+=(CK-CQ)*(still?1:1-Math.pow(.0009,(dt||0)/1000));if(Math.abs(CK-CQ)<.002)CQ=CK}
 var R=500,s=c10(CQ),e=1-out(t,.12,1),rv=ss(t,0,.85),k=Math.round(s)%10,dd=s-Math.round(s),near=1-Math.min(1,Math.abs(dd)*2.6),ink=ramp(col(5),s);
 st2.style.background='linear-gradient('+ramp(col(3),s)+','+ramp(col(4),s)+')';st2.style.color=ink;
 st2.style.clipPath=rv>=1?'none':'circle('+(Math.pow(rv,1.7)*Math.hypot(VW,VH)*1.02).toFixed(1)+'px at '+(VW/2+mo(172,124)*U).toFixed(0)+'px '+(VH/2+CY+mo(218,266)*U).toFixed(0)+'px)';
 var rT=function(u){return'translateZ('+(-R*u)+'px) rotateX('+(-5+my*2+e*26)+'deg) rotateZ('+(mx*1.5)+'deg)'};ring.style.transform=rT(U);
 /* 정면 카드는 앱처럼 살랑여 빛띠와 홀로그램이 흐름 */var wy=Math.sin(T/910)*8,wx=Math.sin(T/1250+1)*3;
 cds.forEach(function(c,i){var d=c10(i-s+5)-5,p=Math.max(0,1-Math.abs(d)),fq=FL[i],fa=flA(fq),fh=Math.sin(fa*Math.PI);if(fq.to&&Math.abs(d)>.4)flip(i,0);c.style.transform='rotateY('+(d*36+mx*5+e*150)+'deg) translateZ('+((R+p*p*100+fh*46+e*420)*U).toFixed(1)+'px) translateY('+((Math.sin(T/1100+i*1.7)*7*(1-p)+p*(13+Math.sin(T/1300)*5))*U).toFixed(1)+'px) rotateY('+(p*(mx*14+wy))+'deg) rotateX('+(p*(9-my*12+wx))+'deg) rotateY('+(fa*180).toFixed(2)+'deg)';if(C3){MC[i]=new DOMMatrix(rT(1)+' rotateY('+(d*36+mx*5+e*150)+'deg) translateZ('+(R+p*p*100+fh*46+e*420)+'px) translateY('+((Math.sin(T/1100+i*1.7)*7*(1-p)+p*(13+Math.sin(T/1300)*5)))+'px) rotateY('+(p*(mx*14+wy))+'deg) rotateX('+(p*(9-my*12+wx))+'deg)');if(i===k){SH.i=i;SH.M=MC[i];SH.x=Math.max(.05,Math.abs(Math.cos(fa*Math.PI)));SH.a=p*p*(1-fh*.5)*(1-e)}if(fa)MC[i]=MC[i].multiply(new DOMMatrix('rotateY('+fa*180+'deg)'));return}var sh=c.children[2];sh.style.opacity=p>.02?(p*p*(1-fh)).toFixed(3):0;/* 그림자는 뒤집혀도 늘 카드 뒤, 오른쪽 아래 */sh.style.transform=fa?'rotateY('+(-fa*180).toFixed(2)+'deg) translateZ(-8px) scaleX('+Math.max(.02,Math.abs(Math.cos(fa*Math.PI))).toFixed(3)+')':''});
 if(k!==cur){cur=k;var fo=cds.indexOf(document.activeElement);cds.forEach(function(c,i){c.tabIndex=i===k?0:-1});if(fo>=0)cds[k].focus({preventScroll:true});[k,k+1,k+9].forEach(function(i){i%=10;var c=cds[i];if(!c||c.hq)return;c.hq=1;var g=new Image();g.onload=function(){c.children[1].src=g.src};g.src='/i/c3/'+CD[i][0]+'-b-l.webp'});dts.forEach(function(b,i){b.classList.toggle('on',i===k)});CI.firstElementChild.innerHTML=CD[k][1].replace(/^(.*) (\S+)$/,'$1 <i>$2</i>');CI.lastElementChild.textContent=CD[k][2];CG.forEach(function(e){e.classList.remove('in')});void CI.offsetWidth}
 show(SG,t>.72,t<.5);show(CG,near>.45&&t>.8,t<.5);
 /* 화면 높이가 남으면 제목은 위로, 카드 이름은 아래로 벌리고 카드도 키움 */var Y0=mo(-36,34),ex=MO?0:Math.max(0,SA-411),hu=Math.min(62,ex*.72),hb=Math.min(30,ex*.36),rs=mo(.81,.84)+.14*hu/62,ry=function(v){return Y0-74+(v+74)*rs/.95};
 var kf=Math.sin(T/1300),ku=(1-kf)/2,kr=mix(CD[k][4],CD[k][5],.72);KS.forEach(function(c,j){c.style.color=kr;put(c,dd*-150+mx*10+(j?9:4),MO?j?190:182:ry(j?200:193),{s:rs/.95*(j?.94:.9)+ku*(j?.12:.1),o:clamp(near*1.3-.3,0,1)*Math.pow(1-e,4)*((j?.62:.8)-ku*(j?.16:.28))})});
 var hr=near>.92&&t>.86&&e<.12&&!HT.done;if(!hr){HT.k=-1}else if(HT.k!==k){HT.k=k;HT.t=NOW}var hq=NOW-HT.t,ho=hr&&hq>500&&hq<5000;HT.e.classList.toggle('on',ho);put(HT.e,mx*10,ry(HY),{});
 deco(s,e);if(C3)C3.draw(VW,VH,U,rs,Y0-74+CY/U,MC,SH);
 put(RG,0,Y0-74,{s:rs});put(DT,0,MO?326:Y0+370+hb*1.35,{o:1-e});put(CI,-dd*240,MO?250:Y0+272+hb,{o:near*(1-e)});var h=ss(t,.7,1);put(CT,0,(MO?-314:Y0-291-hu)-(1-h)*20,{o:h});put(CS,0,(MO?-276:Y0-243-hu*.93)-(1-h)*20,{o:h});
}

/* ── 3. 겹쳐 쌓이는 세 화면 ── */
var TR=$('#trust'),PN=[{h:'약속 머니',w:'<b>약속</b> 머니',t:'#6b3100,#4c340d',p:'모임 전에 약속금을 보관하고,<br>약속 장소에 <b>도착하면 돌려받습니다.</b>',l:['참여자 전원 입금 현황 공개','위치 기반 도착 인증','지각·불참 정산 기준 안내'],s:'s041',i:'vault',z:.907,b:'#ffd45c',d:'#ffe59a',c:'#1c2340'},
 {h:'공개 장부 모금',w:'<b>공개 장부</b> 모금',t:'#ffe695,#eef2ff',p:'회비와 모금의 입금·지출 내역을<br><b>참여자 모두가 확인합니다.</b>',l:['앱 설치 없이 링크로 장부 열람','지출 시 영수증 첨부','목표 금액 달성률 표시'],s:'s046',i:'ledger',b:'#263fa3',d:'#3a55c2',c:'#fff'},
 {h:'경조사 장부',w:'<b>경조사</b> 장부',t:'#ffe9a6,#ecfaf4',p:'보낸 금액과 받은 금액을<br><b>사람별로 정리해 드립니다.</b>',l:['봉투 문구와 함께 송금','연간 보낸·받은 금액 요약','받은 기록에서 답례 보내기'],s:'s050',i:'envelope',b:'#0f5540',d:'#1c7156',c:'#fff'}];
/* 서 있는 휴대폰: 3D 또는 기존 평면 */
function flat(s,c){return P3.ok?'<canvas class="pcv fp '+c+'" style="--k:'+TK+'"></canvas>':'<div class="flat '+c+'"><div class="scrn"><img src="/pc/i/'+s+'.webp" alt=""></div></div>'}
PN.forEach(function(p){p.e=el('<div class="pn'+(p.i==='vault'?' ck':'')+'"><div class="pin" style="background:'+p.b+';color:'+p.c+'"><div class="a disc" style="background:'+p.d+'"></div><div class="a tx" style="'+ton(p.t)+'"><h2>'+p.w+'</h2><p>'+p.p+'</p><ul>'+p.l.map(function(x){return'<li>'+x+'</li>'}).join('')+'</ul></div>'+flat(p.s,'a')+'</div></div>',TR);
 p.n=$('.pin',p.e);p.x=$('.tx',p.e);p.q=seq($$('h2,p,li',p.x));p.f=$(P3.ok?'.fp':'.flat',p.e);p.g=ico(p.i,'a big','/pc/i/d-'+p.i+'.webp?v='+(p.i==='vault'?8:5),'',p.n);if(MO&&p.z)p.z=.787;if(p.z&&I3.ok)p.g.style.width='calc('+450*IS*p.z*I3.VZ+'*var(--u))';p.k=$('.disc',p.e);p.sh=el('<div class="shade"></div>',p.n)});el('<div class="gap"></div>',TR);
/* 보물상자: 나타난 뒤 금화 3개(입금한 3명)가 상자 위 공중에서 차례로 떨어지고, 마지막 금화가 들어가면 바로 뚜껑이 닫힘. b는 닫힐 때 상자가 살짝 눌리는 정도 */
function vst(e){var q=e.t0?NOW-e.t0:0;if(still)return{l:0,c:[0,0,0],b:0};var v=clamp((q-2370)/520,0,1);
 return{l:108*(1-v*v*(1.6-.6*v)),c:[0,1,2].map(function(i){var g=q-750-i*430,a=clamp(g/240,0,1),f=clamp((g-200)/620,0,1);return f>0?3.65*(1-f*f):4.1-.45*(1-Math.pow(1-a,3))}),b:Math.sin(clamp((q-2880)/260,0,1)*Math.PI)}}
function trust(t){PN.forEach(function(p,i){var a=t-i*1.6,e=1-out(a,-.95,.25),b=ss(a,.6,1.6),d=i%2?-1:1,w=clamp(a,0,1.6);
  cover(p.n,p.sh,p.e,a,b,1);show(p.q,a>-.2&&a<1,a<-.8||a>1.45);var gp=pop(p.g,a>-.2&&a<1,a<-.95,620);
  put(p.k,mo(320*d,0)+mx*-14,mo(12,124)-w*40,{s:1-e*.5+w*.1});put(p.x,mo(d>0?-265:358,0)+mx*-6,mo(0,-218)+e*260-w*30);
  put(p.f,mo(330,52)*d+mx*18,mo(9,126)+e*620-w*46,P3.ok?{}:{r:(6+e*24)*d-w*4*d,t:' perspective(1400px) rotateY('+(-14*d+mx*10)+'deg) rotateX('+(-my*8)+'deg)'});
  var on=a>-1.05&&a<1.75;if(P3.ok&&on)P3.draw(p.f,p.s,420,760,U*TK,4-my*8+e*10,(-24+w*10)*d+mx*12-e*50*d,(5+e*20)*d-w*3*d,hex(p.d.slice(1)).join());
  put(p.g,(MO?(p.z?-92:-84)*d:d>0?(p.z?122:96):-150)+mx*64,mo(p.z?170:222,p.z?280:246)+e*980-w*170+Math.sin(T/1000+i)*10+my*36,{r:I3.ok?0:(-12+w*14)*d,s:.95*gp*(p.z&&I3.ok?1-.035*vst(p.g).b:1)});if(on&&p.z)I3.ok&&p.g.style.visibility!=='hidden'&&I3.vault(p.g,450*IS*p.z*I3.VZ*U,-10-my*10+Math.sin(T/1500)*2,(18-w*18)*d+mx*18+Math.sin(T/1900)*5-e*50,-3+w*3,vst(p.g));else if(on)turn(p.g,450*IS*(p.z||1)*U,12-my*16+Math.sin(T/1300+i)*5,(20-w*24)*d+mx*26+Math.sin(T/1700+i)*9-e*70*d,(-5+w*5)*d)})}

/* ── 4. 내 자산 ── */
var fans=$('.fans'),FN=[['소비 분석','s170',-1],['내 자산','s171',0],['오늘의 환율','s172',1]].map(function(f){return{d:f[2],e:el('<div class="a fan">'+(P3.ok?flat(f[1],''):'<div class="flat"><div class="scrn"><img src="/pc/i/'+f[1]+'.webp" alt=""></div></div>')+'</div>',fans),s:f[1]}});
FN.forEach(function(f){f.f=$(P3.ok?'.fp':'.flat',f.e);if(P3.ok){f.f.style.filter='none'}f.e.style.zIndex=f.d?1:2});
/* 이야기: 흩어진 내 돈 네 곳 → 하나씩 더해져 총액 → 그 금액이 내 자산 화면으로 들어가고, 쓴 돈과 오늘 환율로 이어짐 */
var AH=$$('.at'),HA=seq(AH.map(function(h){h.innerHTML='<span class="nw">'+h.innerHTML+'</span>';return h.firstElementChild})),NM=$('.num'),NS=$('span',NM),shown='',MN=$('.mine'),
 AS=[['wallet','보유 머니',128500,mo(-405,-90),mo(26,-94),'/pc/i/d-wallet.webp?v=5'],['globe','외화',284906,mo(-135,90),mo(112,-74),'/pc/i/d-globe.webp?v=5'],['pig','적금',115000,mo(135,-90),mo(14,138),'/pc/i/d-pig.webp?v=8'],['swap','포인트',23800,mo(405,90),mo(100,158),'/pc/i/d-swap.webp?v=5']].map(function(a){
  var e=el('<div class="a as"><div class="ai"></div><p><span>'+a[1]+'</span><b>'+a[2].toLocaleString('ko-KR')+'원</b></p></div>',MN);
  return{e:e,q:seq([$('p',e)]),v:a[2],x:a[3],y:a[4],c:ico(a[0],'',a[5],'width:calc('+(I3.ok?300:190)*IS+'*var(--u))',$('.ai',e)),k:ico('coin','a','/pc/i/coin.webp?v=5','width:calc(92*var(--u))',MN)}}),
 PLU=(MO?[0,0]:[-240,0,240]).map(function(){return el('<div class="a pls">+</div>',MN)}),
 CP=[['이번 달 지출','86,400원',mo(-365,-124)],['총자산','&nbsp;',0],[mo('오늘 환율로 계산한 외화','오늘 환율'),'284,906원',mo(365,124)]].map(function(c){var e=el('<p class="a cq"><span>'+c[0]+'</span><b>'+c[1]+'</b></p>',MN);return{x:c[2],e:e,q:seq([].slice.call(e.children))}});
/* 휴대폰 석 대 장면: 화면 높이에 맞춰 제목·금액·휴대폰을 나눠 놓아 휴대폰이 아래에서 잘리지 않게 함 */
function act4(t){var fh=SA,fr=Math.min(SA*1.68,880),fp=Math.min(640,fr*.65),fg=(fr-fp-136)/2,ft=-fr/2+30,fc=ft+30+fg+38,fy=fc+38+fg+fp/2,fs=fp/660,LG=266,m=ss(t,.85,1.35);if(MO){ft=-288;fc=-170;fy=132;fs=1}var g=ss(t,2.35,3.05),sum=0,hu=Math.min(62,Math.max(0,SA-411)*.72);
 (MO?[[-9,-9],[.2,2.4],[3.2,9]]:[[.2,.8],[1.35,2.4],[3.2,9]]).forEach(function(r,i){show([HA[i]],t>r[0]&&t<r[1]+.3,t<r[0]-.5||t>r[1]+.45);put(AH[i],mx*-8,i===2?ft:mo(-262-hu,-288),{s:i===2?mo(.8,1):1,o:(i?ss(t,r[0]-.25,r[0]):1)*(1-ss(t,r[1],r[1]+.25))})});
 AS.forEach(function(a,i){
  /* 넓게 흩어진 자리 → 한 줄로(모바일은 2개씩 두 줄) → 가운데 휴대폰 속으로 */
  var on=t>-.05,s0=1.02+i*.2,w=ss(t,s0,s0+.3),hit=Math.sin(Math.PI*clamp((t-s0)/.3,0,1)),pv=pop(a.c,on,t<-.75,140+i*190),x=lerp(a.x,MO?i%2*184-92:(i-1.5)*LG,m),yy=lerp(a.y,MO?i<2?12:230:192,m)+Math.sin(T/1100+i*1.8)*9*(1-m*.7);
  sum+=a.v*w;show(a.q,on,t<-.75);a.q[0].style.setProperty('--i',2+i*2.2);a.q[0].style.opacity=g>.01?1-ss(g,0,.22):'';
  put(a.e,lerp(x,0,g)+mx*lerp(26+i*6,8,m),lerp(yy,fy,g)+my*14*(1-m),{s:lerp(1,mo(.7,.96),m)*(1+hit*.1)*lerp(1,.25,g),o:1-ss(g,.55,.95)});a.c.style.scale=pv;
  turn(a.c,300*IS*U,12-my*12+hit*10,-16+mx*22+Math.sin(T/1500+i)*9+hit*26,0);
  /* 금화 한 닢이 그 자리에서 총액으로 날아감 */
  var cw=clamp((t-s0+.12)/.34,0,1),ce=cw*cw*(3-2*cw);put(a.k,lerp(x,0,ce),lerp(yy-50,mo(-88,-168),ce)-Math.sin(Math.PI*cw)*mo(70,24),{s:.55+.45*Math.sin(Math.PI*cw),o:cw>0&&cw<1?Math.min(1,cw*8,(1-cw)*5):0});turn(a.k,92*U,14,cw*500,-10)});
 PLU.forEach(function(p,i){var j=MO?i*2:i;put(p,MO?0:(i-1)*LG,MO?[-20,198][i]:150,{o:ss(t,1.2+j*.2,1.35+j*.2)*(1-ss(t,2.3,2.5))})});
 var v=Math.round(sum).toLocaleString('ko-KR');if(v!==shown)NS.textContent=shown=v;
 put(NM,mx*lerp(-16,-6,g),lerp(mo(-96,-168),fc+mo(7,10),g),{s:lerp(lerp(.5,.86,ss(t,1,1.8)),mo(.19,.244),g),o:ss(t,1.02,1.18)});
 CP.forEach(function(c,i){show(c.q,t>3.2,t<2.7);put(c.e,c.x+mx*(i===1?-6:8),fc)});
 FN.forEach(function(f){var a=out(t,2.3+Math.abs(f.d)*.12,3.2),w=ss(t,2.75,3.45);put(f.e,f.d*lerp(mo(40,14),mo(365,112),w)+mx*(f.d?14:20),lerp(fh+400,fy+(f.d?5:-5)*fs,a)-ss(t,3.4,4.2)*8,P3.ok?{s:MO&&f.d?.82:fs}:{s:fs,r:f.d*lerp(4,3,w)});
  if(P3.ok){if(a>0)P3.draw(f.f,f.s,420,760,U*TK,3+my*-7+(1-a)*30,f.d*lerp(0,-24,w)+mx*12+(1-a)*(f.d||1)*40,f.d*2,'120,135,200')}
  else f.f.style.transform='rotateY('+(f.d*lerp(0,-26,w)+mx*12)+'deg) rotateX('+(my*-7+(1-a)*30)+'deg)'})}

/* ── 5. 안심 상태, 6. 마지막 ── */
var SF=$('#safe'),SX=$('.sfx'),BI=$('.bio'),B3=P3.ok&&I3.ok,BC=B3?null:el('<img src="/pc/i/bio.webp" alt="">',BI),SQ=seq($$('h2,p,dl div',SX));
if(B3){BI.classList.add('b3');BI.innerHTML=flat('s-bio','a');var BP=$('.fp',BI),BF=ico('face','a bs','','width:calc('+238*IS+'*var(--u))',BI),BS=ico('shield','a bs','','width:calc('+320*IS+'*var(--u))',BI)}
function act5(t){var e=1-out(t,-.85,.1);put(SX,mo(-545+SX.offsetWidth/U/2,0)+mx*-8,mo(0,-220)+e*220,{});show(SQ,t>-.1,t<-.75);put(BI,mo(B3?318:312,0)+mx*20,mo(-1,150)+e*420+(B3?0:Math.sin(T/1100)*10)+my*20,B3?{}:{r:e*22,s:1-e*.2,t:' perspective(1200px) rotateY('+(mx*22-8)+'deg) rotateX('+(-my*14)+'deg)'});
 if(!B3||t>1.6)return;var f=Math.sin(T/1100),g=Math.sin(T/1300+1.4);put(BP,0,f*7,{n:1,s:mo(1,.92)});
 /* 지문 위를 오르내리는 인식 빛 */
 P3.draw(BP,'s-bio',420,760,U*TK,3-my*8+e*24,-20+mx*16+Math.sin(T/1900)*5+e*200,2.5,'190,232,214',still?.47:.47+.19*Math.sin(T/800));
 put(BF,mo(150,98)+mx*22,mo(-168,-112)+g*10+my*20,{n:1,s:pop(BF,t>-.1,t<-.75,500)});turn(BF,238*IS*U,8-my*16+g*5,-20+mx*30+f*8,4);
 put(BS,mo(-158,-104)+mx*36,mo(196,122)+f*11+my*30,{n:1,s:pop(BS,t>-.1,t<-.75,660)});turn(BS,320*IS*U,8-my*18+f*5,22+mx*30+g*8,-4)}
var SV=[['충전','f1d644s4'],['송금','f1itxp30'],['QR 결제','f1goitvm'],['환전','f1nxhde3'],['포인트 전환','fa1gr38'],['출금','fnbz32c'],['이용내역','f17nec7x'],['출석체크','fop52xi'],['쿠폰함','ffjupul'],['적금','f1ebejsb'],['카드','f10rour0'],['안심 보험','fvl8l1d'],['선물하기','f9yo9p5'],['연결 계좌','fnz7a36'],['고객센터','fgkiut3'],['내 자산','fyrkf0x'],['소비 분석','f14w6lqn'],['오늘의 환율','f1ryxi7s'],['친구 초대','f1dj9dop']];
var S3='wallet plane qr globe swap atm doc cal ticket pig card shield gift bank headset pie report rate invite'.split(' ');
var RW=[0,1,2].map(function(r){var h=SV.slice(r*6,r*6+7).map(function(s){return'<span>'+(I3.ok?'<canvas width="8" height="8" data-n="'+S3[SV.indexOf(s)]+'"></canvas>':'<img src="/i/'+s[1]+'.png" alt="">')+s[0]+'</span>'}).join('');return{e:el('<div class="row" aria-hidden="true">'+h+h+h+h+'</div>',$('.rows')),x:0,w:0}});
RW.forEach(function(r){r.c=$$('canvas',r.e).map(function(c,i){c.n3=c.dataset.n;return{c:c,i:i}})});
var FT=$('.ft'),FB=$('.fb'),FM=$('.fam');FT.innerHTML='<span class="nw">'+FT.innerHTML+'</span>';var QF=seq([FT.firstElementChild,$('.btn',FB)].concat(RW.map(function(r){return r.e}))),FS=[1,2].map(function(n){var e=shd('family'+n,FM.parentNode,'height:calc(759*var(--u))');FM.parentNode.insertBefore(e,FM);return e});
/* 마지막 장면: 메뉴 아래 공간에서 제목 → 버튼 → 해달 가족을 쌓고 위아래 여백을 같게 둠. 낮은 화면에서는 가족을 줄임 */
function act6(t,dt){var fh=SA,fa=Math.min(520,SA*1.68-332),tp=-(332+fa)/2,fc=tp+332+fa/2,z=fa/552;if(MO){fa=400;tp=-372;fc=108;z=.7}var e=1-out(t,-.7,.1),a=out(t,-.35,.6);show(QF,t>.3,t<-.4);put(FT,mx*-10,tp+88+e*160);put(FB,mx*-10,tp+mo(246,184)+e*200);
 var fy=lerp(fh+300,fc,a)+Math.sin(T/900)*6+my*12,fr=Math.sin(T/1200)*1.6+(1-a)*10,fu=(1-Math.sin(T/900))/2;put(FM,mx*30,fy,{r:fr,s:z});
 put(FS[0],mx*30+7+fu*3,fy+7+fu*4,{s:z,r:fr,o:.8-fu*.18});put(FS[1],mx*30+24+fu*9,fy+22+fu*10,{s:z,r:fr,o:.72-fu*.2});
 RW.forEach(function(r,i){if(!r.w)r.w=r.e.scrollWidth/4;var d=i%2?1:-1;r.x+=still?0:(dt*.045*U+Math.abs(vel)*.28)*d;if(r.w){r.x=((r.x%r.w)-r.w)%r.w}r.e.style.transform='translate3d('+r.x.toFixed(1)+'px,'+((mo(tp+332+fa*.5-38,82)+(i-1)*mo(Math.min(98,fa*.24),72)+e*180)*U+CY).toFixed(1)+'px,0)';
  /* 화면 안에 있는 작은 아이콘만 돌림 */
  if(I3.ok&&t>-1&&t<2.6)r.c.forEach(function(q){if(q.l==null)q.l=q.c.offsetLeft;var x=q.l+r.x;if(x>-90*U&&x<VW+10)turn(q.c,mo(76,56)*U,12+Math.sin(T/900+q.i)*7,Math.sin(T/1100+q.i*1.3+i)*32,0)})})}

/* ── 금융상품: 옆으로 흐르는 장면 ── */
var PR=$('#prod'),PS=$('.stage',PR),PD=[
 {n:'매일모아 적금',w:'<b>매일모아</b> 적금',t:'#821e09,#57291f',a:'최고 연',v:'4.5',u:'%',p:'<b>하루 1,000원부터,</b> 12개월 동안 모읍니다.',q:'기본 연 3.5% + 우대 최대 연 1.0%p, 세전',i:'pig'},
 {n:'외화 모으기 지갑',w:'<b>외화 모으기</b> 지갑',t:'#073270,#182c3f',a:'환율 우대',v:'90',u:'%',p:'USD·JPY 등 <b>5개 통화를</b> 모읍니다.',q:'우대율은 고시 시점에 따라 달라질 수 있습니다.',i:'globe'},
 {n:'착오송금 안심 보험',w:'착오송금 <b>안심 보험</b>',t:'#4e1f90,#372e52',a:'월',v:'990',u:'원',p:'<b>최대 100만 원까지</b> 보장합니다.',q:'가입일부터 1년 보장',i:'shield'}];
PD.forEach(function(d){var L=$('.plist');d.t=el('<div class="a pt" style="'+ton(d.t)+'"><h2>'+d.w+'</h2><div class="bn"><small>'+d.a+'</small><b>'+d.v+d.u+'</b></div><p>'+d.p+'</p><p>'+d.q+'</p></div>',L);d.g=seq($$('h2,.bn,p',d.t));d.e=ico(d.i,'a pi','/pc/i/d-'+d.i+'.webp?v=5','',L)});
/* 금화: [가로, 세로, 크기, 깊이, 상품 순서]. 제자리에서는 글과 모형 사이 빈 곳에 앞면을 보이고, 옆 상품으로 넘어가면 화면 밖으로 완전히 나감 */
var PC=(MO?[[-160,-48,42,1.25,0],[162,12,50,1.1,0],[-146,292,58,1.5,0],[-162,6,48,1.75,1],[160,-46,40,1.6,1],[150,292,58,1.2,1],[-162,-44,40,1.75,2],[-150,300,46,1.45,2],[160,306,52,1.75,2]]:[[-430,-250,60,1.25,0],[170,-268,84,1.1,0],[30,245,120,1.5,0],[-1,93,78,1.75,1,.037],[34,-227,124,1.6,1],[1,-69,66,1.75,1,.07],[248,288,90,1.2,1],[-1,-215,62,1.75,2,.045],[20,-262,96,1.45,2],[1,235,84,1.75,2,.06]]).map(function(c){c.e=ico('coin','','/pc/i/coin.webp?v=5','width:calc('+c[2]*(I3.ok?1.42:1)+'*var(--b))',$('.pcoins'));return c});
/* 안심 보험: 잘못 보낸 돈이 방패 둘레를 돌아 돌아오는 궤도와 잔잔한 파장 */
var OB=$('.plist'),OW=el('<div class="a wv ow" aria-hidden="true"><i></i><i></i><i></i><i></i></div>',OB),
 OR=['b','f'].map(function(k){return el('<svg class="a orb '+k+'" viewBox="-300 -160 600 320" aria-hidden="true"><path d="M-226 0A226 112 0 0 '+(k==='b'?1:0)+' 226 0"/></svg>',OB)}),
 OI=[['plane','/pc/i/d-plane.webp?v=5',178],['coin','/pc/i/coin.webp?v=5',128],['envelope','/pc/i/d-envelope.webp?v=5',172],['wallet','/pc/i/d-wallet.webp?v=5',142]].map(function(o){var e=ico(o[0],'a',o[1],'width:calc('+o[2]*IS*(I3.ok?1:.7)+'*var(--u))',OB);e.w=o[2]*IS;return e}),
 OC=el('<div class="a oc"><div class="chip"><span>보장 금액</span><b>최대 100만 원</b></div></div>',OB);seq([OC.firstElementChild],3,'sp');PD[2].e.style.zIndex=3;
function orbit(k,gp,e){var ak=Math.abs(k),on=ak<.2,v=1-ss(ak,.3,.85),cx=mo(316,0)+k*gp*1.43+mx*36,cy=mo(20,142)+e*380+my*22,ti=-11*Math.PI/180,go=pop(OW,on,ak>.93,300);
 OW.style.zIndex=0;put(OW,cx,cy-10,{o:v,s:.92});OR.forEach(function(q){put(q,cx,cy,{r:-11,o:v*clamp(go,0,1),s:.7+.3*go})});
 OI.forEach(function(q,i){var a=(still?1:T/3400)+i*Math.PI/2-k*4,c=Math.cos(a),n=Math.sin(a),x=c*226*IS,y=n*112*IS,z=(n+1)/2,pv=pop(q,on,ak>.93,520+i*150);q.style.zIndex=n>0?4:2;
  put(q,cx+x*Math.cos(ti)-y*Math.sin(ti),cy+x*Math.sin(ti)+y*Math.cos(ti),{o:v,s:(.66+z*.4)*pv});
  if(v>.01)turn(q,q.w*U,14+n*10,i===0?-c*30-n*24:Math.sin(T/900+i*2)*30+c*14,i===0?c*16:Math.sin(T/1200+i)*9)});
 show([OC.firstElementChild],on,ak>.6);put(OC,cx+mo(126,92),cy-mo(206,134)+Math.sin(T/1200)*5,{o:v})}
function act7(t){var q=clamp((t-.35)/2.9*2,0,2),n=Math.floor(q),s=n+ss(q-n,.16,.84),e=1-out(t,-.8,.1),gp=mo(Math.max(1500,VW/2/U+660),VW/U+90);
 PS.style.background='radial-gradient(circle at '+mo('72% 50%','50% 68%')+',rgba(255,255,255,.7),rgba(255,255,255,0) 46%) '+ramp(['FFD2C2','C9C6F2','B4DBFA','BBD0F6','D8CBFB'],s*2);
 PD.forEach(function(d,i){var k=i-s,ak=Math.abs(k),pv=pop(d.e,ak<.2&&t>-.15,ak>.93||t<-.8,480);show(d.g,ak<.2&&t>-.15,ak>.6||t<-.7);put(d.t,mo(-195,0)+k*gp+mx*-8,mo(0,-220)+e*160);put(d.e,mo(330,0)+k*gp*1.43+mx*36,mo(4,138)+e*380+Math.sin(T/1000+i)*12+my*22-Math.sin(Math.min(1,Math.abs(k))*Math.PI)*120,{r:I3.ok?0:k*70-6+e*20,s:(1-Math.min(.35,Math.abs(k)*.4))*pv,o:Math.abs(k)<.95?1:0});
  turn(d.e,600*IS*U,10-my*16+Math.sin(T/1300+i)*5,-20+mx*30+Math.sin(T/1600+i)*10-k*260+e*90,k*20-3)});
 orbit(t<-.75?9:2-s,gp,e);PC.forEach(function(c,i){/* 여섯째 값이 있으면 본문 폭 바로 바깥에 둠(화면이 좁으면 화면 안쪽으로) */var x=(c[5]?c[0]*Math.min(600*U+c[5]*VW,VW/2-c[2]*.5*B-(c[0]>0?86:8))/B:c[0])+(c[4]-s)*1050*c[3]+mx*40*c[3];put(c.e,x,c[1]+e*300*c[3]+Math.sin(T/900+i)*9+my*20*c[3],{b:1,r:I3.ok?0:-s*220+i*40});if(Math.abs(x*B)<VW/2+c[2]*B)turn(c.e,c[2]*1.42*B,14+Math.sin(T/1300+i)*12,(c[4]-s)*420+(i%2?24:-24)+Math.sin(T/1700+i)*20,-14+i*7)})}

/* ── 다음 장면이 덮을 때 뒤로 물러나는 효과 ── */
function cover(n,sh,bg,t,b,pn){var r=t<0?56*(1-ss(t,-.12,0)):b*44;n.style.borderRadius=r>.2?(r*U).toFixed(1)+'px':'0';
 n.style.transform=b>.001?'scale('+(1-b*.09).toFixed(4)+')':'none';bg.style.background=b>.001?'#0a0e22':'none';sh.style.opacity=b*.45;sh.style.visibility=b>.01?'visible':'hidden'}
$$('.act').forEach(function(a){if(a.id==='a1'||a.id==='fin')return;a.st=$('.stage',a);a.sh=el('<div class="shade"></div>',a.st);a.n=+a.style.getPropertyValue('--h')/100});

/* ── 진행 ── */
var AC=[[A1,act1],[$('#cards'),act2],[TR,trust],[$('#asset'),act4],[SF,act5],[PR,act7],[$('#fin'),act6]].map(function(a){return{e:a[0],f:a[1],t:0,h:0}}),nav=$('#nav');
function size(){VW=innerWidth;VH=innerHeight;var n=mo(Math.min(VW/1240,VH/800,1.1009),.8),nb=16*n+Math.max(56,68*n);U=MO?Math.min(VW/390,(VH-nb)/722):Math.min(VW/1240,(VH-nb)*.84/690,1.1009);CY=nb/2;SA=(VH-nb)/2/U;document.documentElement.style.setProperty('--u',U+'px');B=MO?U:Math.min(VW/1440,VH/800);if(MO)document.documentElement.style.setProperty('--vh',VH/100+'px');AC.forEach(function(a){a.t=a.e.offsetTop;a.h=a.e.offsetHeight});RW.forEach(function(r){r.w=0;r.c.forEach(function(q){q.l=null})})}
/* 화면을 돌려 세로·가로가 바뀌면 그 배치로 다시 엶 */
addEventListener('resize',function(){if(isM()!==MO){location.reload();return}var i=at;size();goTo(i,1)});addEventListener('load',size);size();if(document.fonts)document.fonts.ready.then(size);
if(!still)addEventListener('pointermove',function(e){tx=e.clientX/VW*2-1;ty=e.clientY/VH*2-1});
var last=performance.now();
function frame(now){var dt=Math.min(50,now-last),k=still?1:1-Math.pow(.0022,dt/1000),p=y;last=now;NOW=now;if(!still)T=now;
 if(go){var gt=clamp((now-go.t)/go.d,0,1),ge=go.s?(go.b>go.a?slowE(gt):1-slowE(1-gt)):gt<.5?4*gt*gt*gt:1-Math.pow(-2*gt+2,3)/2;y=lerp(go.a,go.b,ge);if(gt>=1){y=go.b;go=null}scrollTo({top:y,behavior:'instant'});idle=0}
 else{ y+=(scrollY-y)*(still?1:1-Math.pow(.00002,dt/1000));if(Math.abs(scrollY-y)<.2)y=scrollY;if(Math.abs(scrollY-y)>VH*3)y=scrollY;
  /* 다른 방법으로 움직였으면 가까운 장면에 맞춤 */
  if(y!==p||y!==scrollY)idle=0;else idle+=dt;if(idle>260&&Math.abs(stopY(at)-scrollY)>1.5)goTo(near(scrollY))}
 vel=y-p;
 mx+=(tx-mx)*k;my+=(ty-my)*k;
 AC.forEach(function(a){if(scrollY+VH>=a.t-VH*.1&&scrollY<=a.t+a.h){var t=(y-a.t)/VH;a.on=1;a.f(t,dt);if(a.e.st)cover(a.e.st,a.e.sh,a.e,a.e.id==='cards'&&t<0?0:t,ss(t,a.e.n-2,a.e.n-1))}else if(a.on){a.on=0;$$('.sq,.sp',a.e).forEach(function(e){e.classList.remove('in')});$$('canvas',a.e).forEach(function(e){e.t0=0})}});
 if(I3.ok)I3.flush();
 var c='';for(var g in GO)if(g!=='top'&&at>=GO[g])c=g;if(at>=25)c='';if(c!==navc){navc=c;$$('nav a',nav).forEach(function(x){x.classList.toggle('on',x.getAttribute('href')==='#'+c)})}
 requestAnimationFrame(frame)}
/* ── 한 번에 한 장면씩 넘기기 ── 멈추는 자리: [구역, 화면 높이 배수, 이름]. 카드 10장은 같은 자리(좌우로 끌거나 점으로 넘김) */
var SP=[[0,0,'첫 화면'],[0,1.5,'충전'],[0,2.57,'송금'],[0,3.57,'결제'],[0,4.57,'환전']].concat(CD.map(function(c,i){return[1,.95,'체크카드']}),PN.map(function(p,i){return[2,.3+i*1.6,p.h]}),[[3,.55,'내 자산 모으기'],[3,2.05,'모두 더한 금액'],[3,3.7,'내 자산 화면'],[4,.35,'안심 상태']],PD.map(function(d,i){return[5,.35+i*1.45,d.n]}),[[6,.75,'시작하기'],[7,0,'회사 정보']]),
 go=null,at=0,wheelT=0,wheelD=0,idle=0,touchY=null,touchX=0,MEN=false;
function stopY(i){var s=SP[i],m=document.documentElement.scrollHeight-VH;return Math.min(m,s[0]===7?m:Math.round(AC[s[0]].t+VH*s[1]))}
function near(v){var b=0,d=1e9;SP.forEach(function(s,i){var q=Math.abs(stopY(i)-v);if(q<d){d=q;b=i}});return A0(b,1)}
/* 모바일은 자산 첫 장면(18번 '여러 곳에 있는 내 자산')에 멈추지 않고 합계 장면(19번)부터 보임 */
function A0(i,d){return MO&&i===18?18+d:i}
function goTo(i,jump){i=A0(clamp(i,0,SP.length-1),1);var a=scrollY,b=stopY(i),at0=at,sl=at===4&&i===5||at===5&&i===4;/* 환전↔카드: 원이 퍼지며 카드가 펼쳐지는 모습이 보이게 천천히 */at=i;mark();if(Math.abs(b-a)<1){go=null;return}
 if(still||jump){go=null;y=b;scrollTo({top:b,behavior:'instant'});return}go={a:a,b:b,t:performance.now(),s:sl,d:sl?(i===5?mo(3700,2590):2800):at0===17&&i===19?2800:at0===18&&i===19?3000:at0===19&&i===20?2300:clamp(620+Math.abs(b-a)/VH*430,850,1500)}}
/* 환전↔카드 전용: 지구본이 다가오고 원이 퍼지는 구간(.24~.66)에 시간을 가장 많이 씀 */
function slowE(t){var X=[0,.2,.74,1],Y=[0,.24,.66,1],M=[0,.95,.95,0],i=t<.2?0:t<.74?1:2,h=X[i+1]-X[i],u=(t-X[i])/h,q=u*u,c=q*u;return(2*c-3*q+1)*Y[i]+(c-2*q+u)*h*M[i]+(3*q-2*c)*Y[i+1]+(c-q)*h*M[i+1]}
/* 카드 장면에서 한 번 스크롤하면 카드 10장을 건너뛰고 바로 앞뒤 장면으로 */
function step(d){if(go||MEN)return;if(CX)return;if(at===5&&d>0)goTo(15);else if(at===15&&d<0)goTo(5);else goTo(A0(at+d,d))}
/* 오른쪽 점: 카드 10장은 점 하나 */
var PG=el('<nav class="pg" aria-label="장면 이동"></nav>',document.body),PB=SP.map(function(s,i){if(i>5&&i<15||MO&&i===18)return null;var b=el('<button type="button" aria-label="'+s[2]+'"><span>'+s[2]+'</span></button>',PG);b.addEventListener('click',function(){goTo(i,Math.abs(i-at)>2)});return b});
function mark(){PG.classList.toggle('lt',at>15&&at<21);PB.forEach(function(b,i){if(!b)return;var o=i===at||i===5&&at>5&&at<15;b.classList.toggle('on',o);if(o)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')})}
addEventListener('wheel',function(e){if(e.ctrlKey||MEN)return;e.preventDefault();var d=e.deltaY,a=Math.abs(d),n=performance.now(),gap=n-wheelT;
 /* 터치패드는 손을 뗀 뒤에도 약해지는 신호가 이어지므로, 새로 민 것만 셈 */
 var fresh=gap>140||a>wheelD*1.25+2||a>=90&&a===wheelD;wheelT=n;wheelD=a;if(a<3||go||!fresh)return;step(d>0?1:-1)},{passive:false});
addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey||MEN)return;var k=e.key,b=/^(BUTTON|A)$/.test(e.target.tagName);
 if(k==='ArrowDown'||k==='PageDown'||k===' '&&!b&&!e.shiftKey)step(1);else if(k==='ArrowUp'||k==='PageUp'||k===' '&&!b)step(-1);else if(k==='Home')goTo(0,1);else if(k==='End')goTo(SP.length-1,1);else return;e.preventDefault()});
addEventListener('touchstart',function(e){var o=e.touches.length===1?e.touches[0]:null;touchY=o?o.clientY:null;touchX=o?o.clientX:0;CX=null},{passive:true});
addEventListener('touchmove',function(e){if(MEN||touchY===null||e.touches.length>1)return;if(e.cancelable)e.preventDefault();var d=touchY-e.touches[0].clientY,h=touchX-e.touches[0].clientX;if(at===5&&!go&&(CX||Math.abs(h)>10&&Math.abs(h)>Math.abs(d))){if(!CX)CX={q:CQ,x:h};CX.d=h-CX.x;CQ=CX.q+CX.d/(CW*U);return}if(Math.abs(d)>36){touchY=null;step(d>0?1:-1)}},{passive:false});
var CW=mo(300,230);function endX(){if(!CX)return;var d=CX.d||0,b=Math.round(CX.q);CX=null;CK=Math.abs(d)>36?(d>0?Math.max(b+1,Math.round(CQ)):Math.min(b-1,Math.round(CQ))):b}
addEventListener('touchend',endX);addEventListener('touchcancel',endX);
/* 전체 메뉴 */
var HB=$('#hb'),MU=$('#menu');
function menu(o){MEN=o;document.documentElement.classList.toggle('mo',o);HB.setAttribute('aria-expanded',o?'true':'false');HB.setAttribute('aria-label',o?'전체 메뉴 닫기':'전체 메뉴 열기');$('main').inert=o;$('footer').inert=o;PG.inert=o;
 if(o){MU.scrollTop=0;var b=null;$$('p a',MU).forEach(function(a){if(+a.dataset.g<=at&&at<25&&at>0)b=a});$$('a',MU).forEach(function(a){a.classList.toggle('on',!!b&&(a===b||a===b.closest('li').firstElementChild))})}}
HB.addEventListener('click',function(){menu(!MEN)});
MU.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;e.preventDefault();e.stopPropagation();var g=+a.dataset.g;menu(false);goTo(g,Math.abs(g-at)>1)});
addEventListener('keydown',function(e){if(e.key==='Escape'&&MEN){menu(false);HB.focus()}});
addEventListener('resize',function(){if(MEN&&innerWidth>900)menu(false)});
function goCard(i){CK+=c10(i-CK+5)-5}
/* 마우스로 좌우 끌기 */
var MG=null,MGE=0;
function endMG(){if(!MG)return;var g=MG;MG=null;document.documentElement.classList.remove('dg');if(g.on){MGE=performance.now();endX()}}
$('#cards').addEventListener('pointerdown',function(e){if(e.pointerType==='touch'||e.button||go||at!==5||Math.abs(scrollY-stopY(5))>2||e.target.closest('.dots'))return;MG={x:e.clientX,y:e.clientY,on:false}});
addEventListener('pointermove',function(e){if(!MG||e.pointerType==='touch')return;if(!(e.buttons&1)){endMG();return}var d=MG.x-e.clientX;
 if(!MG.on){if(Math.abs(d)<7||Math.abs(d)<Math.abs(MG.y-e.clientY))return;MG.on=true;MG.x=e.clientX;d=0;CX={q:CQ,x:0,d:0};document.documentElement.classList.add('dg')}
 if(!CX){endMG();return}CX.d=d;CQ=CX.q+d/(CW*U)});
addEventListener('pointerup',endMG);addEventListener('pointercancel',endMG);addEventListener('blur',endMG);
st2.addEventListener('dragstart',function(e){e.preventDefault()});
/* 끌고 놓을 때 뒤집히지 않게 */
addEventListener('click',function(e){if(performance.now()-MGE<120){MGE=0;e.preventDefault();e.stopPropagation()}},true);
/* 키보드: 카드 장면에서 왼쪽·오른쪽 화살표 */
addEventListener('keydown',function(e){if(MEN||go||at!==5||CX||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='ArrowRight')CK++;else if(e.key==='ArrowLeft')CK--;else return;e.preventDefault()});
function tapCard(i){if(i===c10(CK)&&!(go&&Math.abs(go.b-y)>VH*.12))flip(i,FL[i].to?0:1);else goCard(i)}
cds.forEach(function(c,i){c.addEventListener('click',function(e){tapCard(i);if(e.detail)c.blur()});c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();tapCard(i)}})});dts.forEach(function(c,i){c.addEventListener('click',function(){goCard(i)})});
/* 메뉴: 그 장면이 자리 잡은 위치로 바로 이동 */
var navc='',GO={top:0,pay:1,cards:5,trust:15,asset:18,safe:21,prod:22};
document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a)return;var g=GO[a.getAttribute('href').slice(1)];if(g==null)return;e.preventDefault();if(MEN)menu(false);goTo(g,Math.abs(g-at)>1)});
document.addEventListener('focusin',function(){var s=$$('.stage');s.forEach(function(x){x.scrollTop=0;x.scrollLeft=0})});
at=near(scrollY);mark();AC.forEach(function(a){a.f((y-a.t)/VH,0)});if(I3.ok)I3.flush();requestAnimationFrame(frame);
})();
