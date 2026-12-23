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
var U=1,B=1,VH=1,VW=1,y=scrollY,mx=0,my=0,tx=0,ty=0,T=0,vel=0;
/* 화면 가운데가 0,0. 내용은 U(좌우 545 안 = 최대 1200px), 배경 금화는 B(화면 전체 기준) 단위 */
function put(e,x,yy,o){o=o||{};var op=o.o==null?1:o.o;e.style.visibility=op<.01?'hidden':'visible';e.style.opacity=op;
 var k=o.b?B:U;e.style.transform='translate(-50%,-50%) translate3d('+(x*k).toFixed(1)+'px,'+(yy*k).toFixed(1)+'px,0) rotate('+(o.r||0).toFixed(2)+'deg) scale('+(o.s==null?1:o.s).toFixed(4)+')'+(o.t||'')}
function el(h,p){var d=document.createElement('div');d.innerHTML=h;d=d.firstElementChild;p.appendChild(d);return d}

/* ── 실시간 3D: 휴대폰(phone.js)과 아이콘(icon3d.js). 지원하지 않는 브라우저는 기존 그림을 씁니다 ── */
var P3=window.Phone3D||{ok:false},I3=window.Icon3D||{ok:false};
if(P3.ok)['s007','s019','s024','s028','s041','s046','s050','s170','s171','s172'].forEach(function(n){P3.load(n,'/pc/i/'+n+'.webp?v=2')});
if(I3.ok)I3.load('/pc/i/m-icons.bin?v=1').then(function(){return I3.load('/pc/i/m-deco.bin?v=1')});
/* 아이콘 하나: 3D면 캔버스, 아니면 그림 */
function ico(n,cls,img,st,p){var e=el(I3.ok?'<canvas class="i3 '+cls+'" width="8" height="8" style="'+(st||'')+'"></canvas>':'<img class="'+cls+'" src="'+img+'" alt="" style="'+(st||'')+'">',p);e.n3=n;return e}
/* 화면에 보일 때만 그림. px: 캔버스 크기(px) */
function turn(e,px,rx,ry,rz,pal){if(I3.ok&&e.style.visibility!=='hidden')I3.draw(e,e.n3,px,rx,ry,rz,pal,!!pal)}

/* ── 1. 첫 화면과 휴대폰 ── */
var A1=$('#a1'),st1=$('.stage',A1),ST=[
 {h:'연결 계좌에서<br>바로 충전합니다.',p:'충전한 머니로 송금과 결제를<br>바로 하실 수 있습니다.',o:'mom',i:'wallet',s:'s007',c:['보유 머니','128,500원'],b:'FFD978'},
 {h:'받는 분을<br>확인하고 보냅니다.',p:'연락처나 계좌번호로<br>수수료 없이 보내실 수 있습니다.',o:'cu',i:'envelope',s:'s019',c:['송금 수수료','무료'],b:'D3B6EC'},
 {h:'쿠폰까지 한 번에<br>결제합니다.',p:'가맹점 QR 코드를 인식하시면<br>할인이 자동으로 적용됩니다.',o:'dad',i:'qr',s:'s024',c:['쿠폰 할인','-2,000원'],b:'8FD9DE'},
 {h:'떠나기 전에<br>환전해 두세요.',p:'다섯 가지 외화를<br>우대 환율로 바꾸실 수 있습니다.',o:'kal',i:'globe',s:'s028',c:['환율 우대','90%'],b:'9CCBF0'}];
var ph=$('#ph'),H='';for(var z=-10;z<=10;z+=2)H+='<i style="transform:translateZ(calc('+z+'*var(--u)))"></i>';
ph.innerHTML=H+'<div class="bk" style="transform:translateZ(calc(-11*var(--u))) rotateY(180deg)"><img src="/i/logo.svg" alt=""></div><div class="fr" style="transform:translateZ(calc(11*var(--u)))"><div class="scrn">'+ST.map(function(s){return'<img src="/pc/i/'+s.s+'.webp" alt="">'}).join('')+'</div></div>';
var pcv=P3.ok?el('<canvas class="pcv"></canvas>',ph.parentNode):null,PSH=$('.psh');if(pcv)ph.remove();
var scrs=$$('.scrn img',ph),steps=$('.steps'),front=$('.front');
ST.forEach(function(s){s.cp=el('<div class="a cp"><h2>'+s.h+'</h2><p>'+s.p+'</p></div>',steps);s.ot=el('<img class="a ot" src="/pc/i/o-'+s.o+'.webp" alt="">',steps);
 s.ic=ico(s.i,'a ic','/pc/i/d-'+s.i+'.webp','',front);s.ch=el('<div class="a chip"><span>'+s.c[0]+'</span><b>'+s.c[1]+'</b></div>',front)});
/* 금화: x, y, 크기, 깊이(클수록 앞), 회전 */
var CO=[[-610,-150,70,.5,-14],[-560,10,54,.3,20],[590,-190,92,.7,16],[330,-20,46,.25,-20],[-330,300,84,.8,10],[650,130,60,.4,-8],[-690,250,170,1.5,-22],[250,330,120,1.2,24]];
var coins=CO.map(function(c){var e=ico('coin','','/pc/i/coin.webp','width:calc('+c[2]*(I3.ok?1.42:1)+'*var(--b))',$('#coins'));if(c[3]>1.1)e.style.filter='blur('+(c[3]*2.4)+'px)';return e});
var L1=$('.l1'),L2=$('.l2'),HO=$('.ho'),HD=$('.hd'),C1=$('.hc1'),C2=$('.hc2'),PW=$('.phw'),GL=$('.glow');
function act1(t){
 var g=ss(t,0,.85),f=Math.sin(T/900),f2=Math.sin(T/1300+1),s=0,i;for(i=0;i<3;i++)s+=ss(t,1.8+i,2.35+i);
 st1.style.backgroundColor=t<1.1?ramp(['CFC6F8','F3D3E4','FFD6B0',ST[0].b],ss(t,.3,1)*3):ramp([ST[0].b,'FFCDB2',ST[1].b,'A9BEF2',ST[2].b,'93D2EC',ST[3].b],s*2);
 put(L1,-g*900+mx*-10,-246-g*20+my*-6,{o:1-ss(t,.35,.75)});put(L2,g*900+mx*-16,-114+g*60+my*-8,{o:1-ss(t,.35,.75)});
 put(HO,mx*26+g*620,182+f*9+my*16-g*760,{r:f2*1.6-g*34,s:1+g*.95,o:1-ss(t,.72,.9)});
 put(HD,-413+mx*8,214-t*150,{o:1-ss(t,.12,.38)});
 put(C2,446+mx*30,196+f2*10-t*980,{r:9,s:.82,t:' perspective(900px) rotateY('+(-24+mx*12+t*160)+'deg) rotateX('+(my*-8)+'deg)',o:1-ss(t,.6,.8)});
 put(C1,332+mx*18,238-f*8-t*640,{r:-9,s:.72,t:' perspective(900px) rotateY('+(18+mx*10-t*140)+'deg)',o:1-ss(t,.6,.8)});
 coins.forEach(function(e,k){var c=CO[k],q=1+t*c[3]*2.6;put(e,c[0]*q+mx*46*c[3],c[1]*q+Math.sin(T/1000+k)*9+my*30*c[3]-t*140*c[3],{b:1,r:I3.ok?0:c[4]+t*90*(k%2?1:-1)+Math.sin(T/1400+k)*5,s:q,o:1-ss(t,.55,1.05)});
  turn(e,c[2]*1.42*B*q,14+Math.sin(T/1300+k)*12-my*16,(k%2?-1:1)*(28+t*300)+Math.sin(T/1700+k*2)*34+mx*22,c[4])});
 /* 휴대폰: 아래에서 한 바퀴 돌며 올라오고, 장면마다 한 바퀴씩 */
 var a=out(t,.22,1.12),sd=Math.cos(s*Math.PI),pull=Math.sin((s%1)*Math.PI);
 put(PW,lerp(0,sd*40,a)+mx*10,18+(1-a)*980+f*5,{s:1-pull*.13});
 var rx=3-my*7+(1-a)*28,ry=sd*-20+s*360+mx*12-(1-a)*200,n=Math.round(s);
 put(PSH,lerp(0,sd*40,a)+mx*4+24,62+(1-a)*980,{s:1-pull*.13,o:P3.ok?a:0,t:' scaleX('+(.42+.58*Math.abs(Math.cos(ry*Math.PI/180))).toFixed(3)+')'});
 if(pcv){if(PW.style.visibility!=='hidden'&&t>.15)P3.draw(pcv,ST[n].s,420,760,U,rx,ry,sd*2.5,st1.style.backgroundColor)}
 else ph.style.transform='rotateX('+rx.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg) rotateZ('+(sd*2.5).toFixed(2)+'deg)';
scrs.forEach(function(e,k){e.style.visibility=k===n?'visible':'hidden'});
 ST.forEach(function(q,k){var d=s-k,ad=Math.abs(d),v=k?1:ss(t,.85,1.25),dir=k%2?-1:1,o=clamp(1.25-ad*2.7,0,1)*v,e=k?0:(1-out(t,.8,1.35));
  put(q.cp,(dir>0?-325:402)+mx*-8,-10-d*260+e*160,{o:o});
  put(q.ot,362*dir+mx*20+d*dir*260,70+(e+Math.max(0,-d)*1.25)*900-Math.max(0,d)*1050+f*8+my*16,{r:f2*1.5+d*dir*26,o:clamp(1.5-ad*1.5,0,1)*(k?1:ss(t,.75,.95))});
  var gz=k===3?ss(t,4.8,5.35):0;put(q.ic,-172*dir+mx*58*(1-gz),238-d*1300+e*700+(f2*10+my*34)*(1-gz),{s:1+gz*2.4,r:I3.ok?0:-10*dir+d*70+gz*50,o:clamp(1.4-ad*2,0,1)*v});
  turn(q.ic,224*U*(1+gz*2.4),12-my*18+f2*4-d*50,dir*26+mx*26+f*9+d*220+gz*150,-6*dir);
  put(q.ch,236*dir+mx*40,-246-d*900+e*500-f*8+my*30,{r:d*-14,o:clamp(1.4-ad*2,0,1)*v})});
}

/* ── 2. 카드 10종 ── */
var CD=[['holo','글로벌 체크카드','해외 결제 수수료 0원, 온라인 쇼핑 2% 적립','F6F3FF','C6BFF0','372f78'],['family','패밀리 체크카드','대형마트 5%, 주말 외식 3% 적립','FFF0E8','F8BFA8','7a2410'],['dad','위켄드 체크카드','카페 10%, 영화 3,000원 할인','EAFBFB','9EDDE1','0c5059'],['cu','CU 체크카드','CU 10%, 편의점 택배 500원 할인','F6ECFD','CDB0E6','3a145c'],['moon','나이트 체크카드','심야 택시 10% 할인, 밤 배달 5% 적립','EBF0FD','A8B8E2','101d52'],['mom','컬처 체크카드','공연·전시 10% 할인, 운동·강좌 5% 적립','EAF7EE','A2CEB6','0a3a2c'],['kal','대한항공 체크카드','1,500원당 1마일 적립, 공항 라운지 연 2회','EEF8FF','ABD3F1','14406a'],['son','틴즈 체크카드','교통 10% 적립, 간식 5% 할인','FFF8EA','EACB9E','5e380e'],['npay','네이버페이 체크카드','네이버페이 포인트 2%, 예약 3% 적립','EAFCEF','A0E3B8','05502a'],['kelp','홈 체크카드','가구·침구 5% 할인, 병원·약국 5% 적립','ECF5F1','A7C8BE','1a4540']];
var ring=$('#ring'),cds=CD.map(function(c){return el('<div class="cd'+(c[0]==='holo'?' g':'')+'"><img src="/i/c3/'+c[0]+'-l.webp" alt="'+c[1]+'"><img src="/i/c3/'+c[0]+'-b.webp" alt=""></div>',ring)}),st2=$('#cards .stage'),DT=$('#dots'),dts=CD.map(function(c,i){return el('<button type="button" aria-label="'+c[1]+' 보기"></button>',DT)}),RG=$('.ringw'),CI=$('.cinfo'),CT=$('.ct'),CS=$('.cs'),cur=-1;
/* 카드마다 어울리는 3D 장식 4종. 색은 그 자리의 배경색과 같게 맞춤 */
var DC=[['skateboard','globe','bag','coin'],['cart','cutlery','heart','gift'],['shades','coffee','shell','clapper'],['balloon','parcel','ribbon','bag'],['moon','taxi','star','cloud'],['mask','dumbbell','note','ticket'],['airplane','suitcase','cloud','globe'],['bus','donut','headset','popsicle'],['ppoint','bag','cal','card'],['kelp','sofa','capsule','shell']],
/* 자리: x, y, 크기, 깊이, 몇 번째 장식 */
SL=[[-560,-176,250,.7,0],[545,206,280,.9,1],[572,-206,210,.6,2],[-520,232,250,1,3],[-352,-262,88,.35,2],[356,-266,82,.3,0],[-652,34,104,.4,1],[656,14,98,.45,3]],
DB=$('.deco'),DK=I3.ok?[0,1].map(function(){return SL.map(function(q){return el('<canvas width="8" height="8" style="width:calc('+q[2]*1.42+'*var(--b))"></canvas>',DB)})}):null;
function deco(s,e){if(!DK)return;var a=Math.floor(s),ct=ramp3(3,s),cb=ramp3(4,s);DK.forEach(function(pool,z){var i=a%2===z?a:a+1,d=i-s,on=DC[i]&&Math.abs(d)<.62;pool.forEach(function(c,j){var q=SL[j];
  if(!on){c.style.visibility='hidden';return}var y=q[1]+Math.sin(T/1200+j*1.9)*12,o=clamp(1.5-Math.abs(d)*2.6,0,1)*(1-e);
  put(c,q[0]+d*760*q[3]+mx*-46*q[3]+(q[0]<0?-1:1)*e*300,y+my*-26*q[3]+e*160,{b:1,o:o,s:1-Math.abs(d)*.3});if(o<.01)return;
  var g=clamp((VH/2+y*B)/VH,0,1),p=I3.tone([0,1,2].map(function(k){return lerp(ct[k],cb[k],g)}));c.n3=DC[i][q[4]];
  turn(c,q[2]*1.42*B,14+Math.sin(T/1500+j)*7-my*10,(q[0]<0?26:-26)+Math.sin(T/1900+j*2.3)*14+mx*14+d*200,(q[0]<0?-8:8)+Math.sin(T/2100+j)*4,p)})})}
function ramp3(k,s){var i=clamp(Math.floor(s),0,CD.length-2),a=hex(CD[i][k]),b=hex(CD[i+1][k]),t=clamp(s-i,0,1);return a.map(function(v,j){return lerp(v,b[j],t)})}
var col=function(k){return CD.map(function(c){return c[k]})};
function act2(t){
 var R=500,q=clamp((t-.95)/5.9*9,0,9),n=Math.floor(q),s=n+ss(q-n,.22,.78),e=1-out(t,.12,1),rv=ss(t,0,.85),k=Math.round(s),near=1-Math.min(1,Math.abs(s-k)*2.6),ink=ramp(col(5),s);
 st2.style.background='linear-gradient('+ramp(col(3),s)+','+ramp(col(4),s)+')';st2.style.color=ink;
 st2.style.clipPath=rv>=1?'none':'circle('+(Math.pow(rv,1.7)*Math.hypot(VW,VH)*1.02).toFixed(1)+'px at '+(VW/2+172*U).toFixed(0)+'px '+(VH/2+238*U).toFixed(0)+'px)';
 ring.style.transform='translateZ('+(-R*U)+'px) rotateX('+(-5+my*2+e*26)+'deg) rotateZ('+(mx*1.5)+'deg)';
 cds.forEach(function(c,i){var d=i-s,p=Math.max(0,1-Math.abs(d));c.style.transform='rotateY('+(d*36+mx*5+e*150)+'deg) translateZ('+((R+p*p*130+e*420)*U).toFixed(1)+'px) translateY('+((Math.sin(T/1100+i*1.7)*7*(1-p)+p*14)*U).toFixed(1)+'px) rotateY('+(p*mx*14)+'deg) rotateX('+(p*(9-my*12))+'deg)'});
 if(k!==cur){cur=k;dts.forEach(function(b,i){b.classList.toggle('on',i===k)});CI.firstElementChild.textContent=CD[k][1];CI.lastElementChild.textContent=CD[k][2]}
 deco(s,e);
 var dd=s-k;put(RG,0,-48);put(DT,0,372,{o:1-e});put(CI,-dd*240,296,{o:near*(1-e)});var h=ss(t,.7,1);put(CT,0,-278-(1-h)*20,{o:h});put(CS,0,-238-(1-h)*20,{o:h});
}

/* ── 3. 겹쳐 쌓이는 세 화면 ── */
var TR=$('#trust'),PN=[{h:'약속 머니',p:'모임 전에 약속금을 보관하고,<br>약속 장소에 도착하면 돌려받습니다.',l:['참여자 전원 입금 현황 공개','위치 기반 도착 인증','지각·불참 정산 기준 안내'],s:'s041',i:'promise',b:'#ffd45c',d:'#ffe59a',c:'#1c2340'},
 {h:'공개 장부 모금',p:'회비와 모금의 입금·지출 내역을<br>참여자 모두가 확인합니다.',l:['앱 설치 없이 링크로 장부 열람','지출 시 영수증 첨부','목표 금액 달성률 표시'],s:'s046',i:'ledger',b:'#2f4bb8',d:'#4763d4',c:'#fff'},
 {h:'경조사 장부',p:'보낸 금액과 받은 금액을<br>사람별로 정리해 드립니다.',l:['봉투 문구와 함께 송금','연간 보낸·받은 금액 요약','받은 기록에서 답례 보내기'],s:'s050',i:'envelope',b:'#1f7a5c',d:'#34967a',c:'#fff'}];
/* 서 있는 휴대폰: 3D 또는 기존 평면 */
function flat(s,c){return P3.ok?'<canvas class="pcv fp '+c+'" style="--k:1.034"></canvas>':'<div class="flat '+c+'"><div class="scrn"><img src="/pc/i/'+s+'.webp" alt=""></div></div>'}
PN.forEach(function(p){p.e=el('<div class="pn"><div class="pin" style="background:'+p.b+';color:'+p.c+'"><div class="a disc" style="background:'+p.d+'"></div><div class="a tx"><h2>'+p.h+'</h2><p>'+p.p+'</p><ul>'+p.l.map(function(x){return'<li>'+x+'</li>'}).join('')+'</ul></div>'+flat(p.s,'a')+'</div></div>',TR);
 p.n=$('.pin',p.e);p.x=$('.tx',p.e);p.f=$(P3.ok?'.fp':'.flat',p.e);p.g=ico(p.i,'a big','/pc/i/d-'+p.i+'.webp','',p.n);p.k=$('.disc',p.e);p.sh=el('<div class="shade"></div>',p.n)});el('<div class="gap"></div>',TR);
function trust(t){PN.forEach(function(p,i){var a=t-i*1.6,e=1-out(a,-.95,.25),b=ss(a,.6,1.6),d=i%2?-1:1,w=clamp(a,0,1.6);
  cover(p.n,p.sh,p.e,a,b,1);
  put(p.k,320*d+mx*-14,40-w*40,{s:1-e*.5+w*.1});put(p.x,(d>0?-265:358)+mx*-6,e*260-w*30,{o:1-e*.9});
  put(p.f,330*d+mx*18,30+e*620-w*46,P3.ok?{}:{r:(6+e*24)*d-w*4*d,t:' perspective(1400px) rotateY('+(-14*d+mx*10)+'deg) rotateX('+(-my*8)+'deg)'});
  var on=a>-1.05&&a<1.75;if(P3.ok&&on)P3.draw(p.f,p.s,420,760,U*1.034,4-my*8+e*10,(-24+w*10)*d+mx*12-e*50*d,(5+e*20)*d-w*3*d,hex(p.d.slice(1)).join());
  put(p.g,(d>0?96:-150)+mx*64,250+e*980-w*170+Math.sin(T/1000+i)*10+my*36,{r:I3.ok?0:(-12+w*14)*d,s:.95});if(on)turn(p.g,450*U,12-my*16+Math.sin(T/1300+i)*5,(20-w*24)*d+mx*26+Math.sin(T/1700+i)*9-e*70*d,(-5+w*5)*d)})}

/* ── 4. 내 자산 ── */
var fans=$('.fans'),FN=[['소비 분석','s170',-1],['내 자산','s171',0],['오늘의 환율','s172',1]].map(function(f){return{d:f[2],e:el('<div class="a fan">'+(P3.ok?'<b>'+f[0]+'</b>'+flat(f[1],''):'<div class="flat"><b>'+f[0]+'</b><div class="scrn"><img src="/pc/i/'+f[1]+'.webp" alt=""></div></div>')+'</div>',fans),s:f[1]}});
FN.forEach(function(f){f.f=$(P3.ok?'.fp':'.flat',f.e);if(P3.ok){f.f.style.filter='none'}f.b=$('b',f.e);f.e.style.zIndex=f.d?1:2});
var AT=$('.at'),NM=$('.num'),NS=NM.firstElementChild,shown='';
function act4(t){var c=out(t,-.2,.8),m=ss(t,.8,1.6),v=Math.round(552206*c).toLocaleString('ko-KR');if(v!==shown)NS.textContent=shown=v;
 put(AT,mx*-8,-150-m*50,{o:ss(t,-.5,0)*(1-Math.min(1,m*2))});put(NM,mx*lerp(-20,-6,m),20-m*286,{s:lerp(lerp(.7,1,c),.36,m)});
 FN.forEach(function(f){var a=out(t,.7+Math.abs(f.d)*.12,1.7),w=ss(t,1.35,2.25);put(f.e,f.d*lerp(40,365,w)+mx*(f.d?14:20),lerp(900,f.d?222:212,a)-ss(t,2.2,3)*14,P3.ok?{}:{r:f.d*lerp(4,3,w)});
  if(P3.ok){if(a>0)P3.draw(f.f,f.s,420,760,U*1.034,3+my*-7+(1-a)*30,f.d*lerp(0,-24,w)+mx*12+(1-a)*(f.d||1)*40,f.d*2,'120,135,200')}
  else f.f.style.transform='rotateY('+(f.d*lerp(0,-26,w)+mx*12)+'deg) rotateX('+(my*-7+(1-a)*30)+'deg)';f.b.style.opacity=ss(t,1.9,2.35)})}

/* ── 5. 안심 상태, 6. 마지막 ── */
var SF=$('#safe'),SX=$('.sfx'),BI=$('.bio'),BC=ico('bio','','/pc/i/bio.webp','',BI);
function act5(t){var e=1-out(t,-.85,.1);put(SX,-545+SX.offsetWidth/U/2+mx*-8,10+e*220,{o:1-e*.9});put(BI,312+mx*20,34+e*420+Math.sin(T/1100)*10+my*20,I3.ok?{s:1-e*.2}:{r:e*22,s:1-e*.2,t:' perspective(1200px) rotateY('+(mx*22-8)+'deg) rotateX('+(-my*14)+'deg)'});
 if(t<1.6)turn(BC,738*U,8-my*16+Math.sin(T/1500)*4,-22+mx*28+Math.sin(T/1900)*9+e*120,3)}
var SV=[['충전','f1d644s4'],['송금','f1itxp30'],['QR 결제','f1goitvm'],['환전','f1nxhde3'],['포인트 전환','fa1gr38'],['출금','fnbz32c'],['이용내역','f17nec7x'],['출석체크','fop52xi'],['쿠폰함','ffjupul'],['적금','f1ebejsb'],['카드','f10rour0'],['안심 보험','fvl8l1d'],['선물하기','f9yo9p5'],['연결 계좌','fnz7a36'],['고객센터','fgkiut3'],['내 자산','fyrkf0x'],['소비 분석','f14w6lqn'],['오늘의 환율','f1ryxi7s'],['친구 초대','f1dj9dop']];
var S3='wallet plane qr globe swap atm doc cal ticket pig card shield gift bank headset pie report rate invite'.split(' ');
var RW=[0,1,2].map(function(r){var h=SV.slice(r*6,r*6+7).map(function(s){return'<span>'+(I3.ok?'<canvas width="8" height="8" data-n="'+S3[SV.indexOf(s)]+'"></canvas>':'<img src="/i/'+s[1]+'.png" alt="">')+s[0]+'</span>'}).join('');return{e:el('<div class="row" aria-hidden="true">'+h+h+h+h+'</div>',$('.rows')),x:0,w:0}});
RW.forEach(function(r){r.c=$$('canvas',r.e).map(function(c,i){c.n3=c.dataset.n;return{c:c,i:i}})});
var FT=$('.ft'),FB=$('.fb'),FM=$('.fam');
function act6(t,dt){var e=1-out(t,-.7,.1),a=out(t,-.35,.6);put(FT,mx*-10,-186+e*160,{o:1-e});put(FB,mx*-10,-32+e*200,{o:1-e});
 put(FM,mx*30,lerp(900,304,a)+Math.sin(T/900)*6+my*12,{r:Math.sin(T/1200)*1.6+(1-a)*10});
 RW.forEach(function(r,i){if(!r.w)r.w=r.e.scrollWidth/4;var d=i%2?1:-1;r.x+=still?0:(dt*.045*U+Math.abs(vel)*.28)*d;if(r.w){r.x=((r.x%r.w)-r.w)%r.w}r.e.style.transform='translate3d('+r.x.toFixed(1)+'px,'+((70+i*98+e*180)*U).toFixed(1)+'px,0)';
  /* 화면 안에 있는 작은 아이콘만 돌림 */
  if(I3.ok&&t>-1&&t<1.5)r.c.forEach(function(q){if(q.l==null)q.l=q.c.offsetLeft;var x=q.l+r.x;if(x>-90*U&&x<VW+10)turn(q.c,76*U,12+Math.sin(T/900+q.i)*7,Math.sin(T/1100+q.i*1.3+i)*32,0)})})}

/* ── 금융상품: 옆으로 흐르는 장면 ── */
var PR=$('#prod'),PS=$('.stage',PR),PD=[
 {n:'매일모아 적금',a:'최고 연',v:'4.5',u:'%',p:'하루 1,000원부터, 12개월 동안 모읍니다.',q:'기본 연 3.5% + 우대 최대 연 1.0%p, 세전',i:'pig'},
 {n:'외화 모으기 지갑',a:'환율 우대',v:'90',u:'%',p:'USD·JPY 등 5개 통화를 모읍니다.',q:'우대율은 고시 시점에 따라 달라질 수 있습니다.',i:'globe'},
 {n:'착오송금 안심 보험',a:'월',v:'990',u:'원',p:'최대 100만 원까지 보장합니다.',q:'가입일부터 1년 보장',i:'shield'}];
PD.forEach(function(d){var L=$('.plist');d.t=el('<div class="a pt"><h2>'+d.n+'</h2><div class="bn"><small>'+d.a+'</small><b>'+d.v+'</b><small>'+d.u+'</small></div><p>'+d.p+'</p><p>'+d.q+'</p></div>',L);d.e=ico(d.i,'a pi','/pc/i/d-'+d.i+'.webp','',L)});
var PC=[[-420,-250,60,.6],[180,-270,84,.9],[640,250,120,1.5],[1400,-240,70,.7],[1500,290,96,1.2],[1900,-210,140,1.6],[2350,270,80,.8],[2700,-250,64,.6]].map(function(c){c.e=ico('coin','','/pc/i/coin.webp','width:calc('+c[2]*(I3.ok?1.42:1)+'*var(--b))',$('.pcoins'));return c});
function act7(t){var q=clamp((t-.35)/2.9*2,0,2),n=Math.floor(q),s=n+ss(q-n,.16,.84),e=1-out(t,-.8,.1),gp=Math.max(1500,VW/2/U+660);
 PS.style.background='radial-gradient(circle at 72% 50%,rgba(255,255,255,.7),rgba(255,255,255,0) 46%) '+ramp(['FFC2AC','C9C6F2','B4DBFA','BBD0F6','D8CBFB'],s*2);
 PD.forEach(function(d,i){var k=i-s;put(d.t,-195+k*gp+mx*-8,16+e*160,{o:1-e*.8});put(d.e,330+k*gp*1.43+mx*36,20+e*380+Math.sin(T/1000+i)*12+my*22-Math.sin(Math.min(1,Math.abs(k))*Math.PI)*120,{r:I3.ok?0:k*70-6+e*20,s:1-Math.min(.35,Math.abs(k)*.4),o:Math.abs(k)<.95?1:0});
  turn(d.e,600*U,10-my*16+Math.sin(T/1300+i)*5,-20+mx*30+Math.sin(T/1600+i)*10-k*260+e*90,k*20-3)});
 PC.forEach(function(c,i){var x=c[0]-s*1050*c[3]+mx*40*c[3];put(c.e,x,c[1]+e*300*c[3]+Math.sin(T/900+i)*9+my*20*c[3],{b:1,r:I3.ok?0:-s*220+i*40});if(Math.abs(x*B)<VW/2+c[2]*B)turn(c.e,c[2]*1.42*B,14+Math.sin(T/1300+i)*12,-s*420+i*50+Math.sin(T/1700+i)*30,-14+i*7)})}

/* ── 다음 장면이 덮을 때 뒤로 물러나는 효과 ── */
function cover(n,sh,bg,t,b,pn){var r=t<0?56*(1-ss(t,-.12,0)):b*44;n.style.borderRadius=r>.2?(r*U).toFixed(1)+'px':'0';
 n.style.transform=b>.001?'scale('+(1-b*.09).toFixed(4)+')':'none';bg.style.background=b>.001?'#0a0e22':'none';sh.style.opacity=b*.45;sh.style.visibility=b>.01?'visible':'hidden'}
$$('.act').forEach(function(a){if(a.id==='a1'||a.id==='fin')return;a.st=$('.stage',a);a.sh=el('<div class="shade"></div>',a.st);a.n=+a.style.getPropertyValue('--h')/100});

/* ── 진행 ── */
var AC=[[A1,act1],[$('#cards'),act2],[TR,trust],[$('#asset'),act4],[SF,act5],[PR,act7],[$('#fin'),act6]].map(function(a){return{e:a[0],f:a[1],t:0,h:0}}),nav=$('#nav');
function size(){VW=innerWidth;VH=innerHeight;U=Math.min(VW/1240,VH/800,1.1009);B=Math.min(VW/1440,VH/800);AC.forEach(function(a){a.t=a.e.offsetTop;a.h=a.e.offsetHeight});RW.forEach(function(r){r.w=0;r.c.forEach(function(q){q.l=null})})}
addEventListener('resize',size);addEventListener('load',size);size();if(document.fonts)document.fonts.ready.then(size);
if(!still)addEventListener('pointermove',function(e){tx=e.clientX/VW*2-1;ty=e.clientY/VH*2-1});
var last=performance.now();
function frame(now){var dt=Math.min(50,now-last),k=still?1:1-Math.pow(.0022,dt/1000),p=y;last=now;if(!still)T=now;
 y+=(scrollY-y)*(still?1:1-Math.pow(.00002,dt/1000));if(Math.abs(scrollY-y)<.2)y=scrollY;if(Math.abs(scrollY-y)>VH*3)y=scrollY;vel=y-p;
 mx+=(tx-mx)*k;my+=(ty-my)*k;
 AC.forEach(function(a){if(scrollY+VH>=a.t-VH*.1&&scrollY<=a.t+a.h){var t=(y-a.t)/VH;a.f(t,dt);if(a.e.st)cover(a.e.st,a.e.sh,a.e,a.e.id==='cards'&&t<0?0:t,ss(t,a.e.n-2,a.e.n-1))}});
 if(I3.ok)I3.flush();
 var c='';for(var g in GO)if(g!=='top'&&scrollY>=GO[g]()-VH*.5)c=g;if(scrollY>=AC[6].t-VH*.5)c='';if(c!==navc){navc=c;$$('nav a',nav).forEach(function(x){x.classList.toggle('on',x.getAttribute('href')==='#'+c)})}
 requestAnimationFrame(frame)}
/* 메뉴: 장면이 자리 잡은 위치로 이동 */
var navc='',GO={top:0,pay:function(){return AC[0].t+VH*1.35},cards:function(){return AC[1].t+VH*1.05},trust:function(){return AC[2].t+VH*.05},asset:function(){return AC[3].t+VH*.75},safe:function(){return AC[4].t+VH*.15},prod:function(){return AC[5].t+VH*.3}};
function goCard(i){scrollTo({top:AC[1].t+VH*(.96+i/9*5.9),behavior:still?'instant':'smooth'})}
cds.forEach(function(c,i){c.addEventListener('click',function(){goCard(i)})});dts.forEach(function(c,i){c.addEventListener('click',function(){goCard(i)})});
document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a)return;var g=GO[a.getAttribute('href').slice(1)];if(g==null)return;e.preventDefault();scrollTo({top:typeof g==='function'?g():g,behavior:'instant'})});
document.addEventListener('focusin',function(){var s=$$('.stage');s.forEach(function(x){x.scrollTop=0;x.scrollLeft=0})});
AC.forEach(function(a){a.f((y-a.t)/VH,0)});if(I3.ok)I3.flush();requestAnimationFrame(frame);
})();
