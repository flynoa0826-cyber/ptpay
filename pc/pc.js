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
var U=1,VH=1,VW=1,y=scrollY,mx=0,my=0,tx=0,ty=0,T=0,vel=0;
/* 화면 가운데를 0,0으로 두고 1440x800 기준 단위로 배치 */
function put(e,x,yy,o){o=o||{};var op=o.o==null?1:o.o;e.style.visibility=op<.01?'hidden':'visible';e.style.opacity=op;
 e.style.transform='translate(-50%,-50%) translate3d('+(x*U).toFixed(1)+'px,'+(yy*U).toFixed(1)+'px,0) rotate('+(o.r||0).toFixed(2)+'deg) scale('+(o.s==null?1:o.s).toFixed(4)+')'+(o.t||'')}
function el(h,p){var d=document.createElement('div');d.innerHTML=h;d=d.firstElementChild;p.appendChild(d);return d}

/* ── 1. 첫 화면과 휴대폰 ── */
var A1=$('#a1'),st1=$('.stage',A1),ST=[
 {h:'연결 계좌에서<br>바로 충전합니다.',p:'충전한 머니로 송금과 결제를 바로 하실 수 있습니다.',o:'mom',i:'wallet',s:'s007',c:['보유 머니','128,500원'],b:'FFD978'},
 {h:'받는 분을<br>확인하고 보냅니다.',p:'연락처나 계좌번호로 수수료 없이 보내실 수 있습니다.',o:'cu',i:'envelope',s:'s019',c:['송금 수수료','무료'],b:'D3B6EC'},
 {h:'쿠폰까지 한 번에<br>결제합니다.',p:'가맹점 QR 코드를 인식하시면<br>할인이 자동으로 적용됩니다.',o:'dad',i:'qr',s:'s024',c:['쿠폰 할인','-2,000원'],b:'8FD9DE'},
 {h:'떠나기 전에<br>환전해 두세요.',p:'다섯 가지 외화를 우대 환율로 바꾸실 수 있습니다.',o:'kal',i:'globe',s:'s028',c:['환율 우대','90%'],b:'9CCBF0'}];
var ph=$('#ph'),H='';for(var z=-10;z<=10;z+=2)H+='<i style="transform:translateZ(calc('+z+'*var(--u)))"></i>';
ph.innerHTML=H+'<div class="bk" style="transform:translateZ(calc(-11*var(--u))) rotateY(180deg)"><img src="/i/logo.svg" alt=""></div><div class="fr" style="transform:translateZ(calc(11*var(--u)))"><div class="scrn">'+ST.map(function(s){return'<img src="/pc/i/'+s.s+'.webp" alt="">'}).join('')+'</div></div>';
var scrs=$$('.scrn img',ph),steps=$('.steps'),front=$('.front');
ST.forEach(function(s){s.cp=el('<div class="a cp"><h2>'+s.h+'</h2><p>'+s.p+'</p></div>',steps);s.ot=el('<img class="a ot" src="/pc/i/o-'+s.o+'.webp" alt="">',steps);
 s.ic=el('<img class="a ic" src="/pc/i/d-'+s.i+'.webp" alt="">',front);s.ch=el('<div class="a chip"><span>'+s.c[0]+'</span><b>'+s.c[1]+'</b></div>',front)});
/* 금화: x, y, 크기, 깊이(클수록 앞), 회전 */
var CO=[[-610,-150,70,.5,-14],[-450,60,54,.3,20],[590,-190,92,.7,16],[330,-20,46,.25,-20],[-330,300,84,.8,10],[650,130,60,.4,-8],[-690,250,170,1.5,-22],[250,330,120,1.2,24]];
var coins=CO.map(function(c){var e=el('<img src="/pc/i/coin.webp" alt="" style="width:calc('+c[2]+'*var(--u))">',$('#coins'));if(c[3]>1.1)e.style.filter='blur('+(c[3]*2.4)+'px)';return e});
var L1=$('.l1'),L2=$('.l2'),HO=$('.ho'),HD=$('.hd'),C1=$('.hc1'),C2=$('.hc2'),PW=$('.phw'),GL=$('.glow');
function act1(t){
 var g=ss(t,0,.85),f=Math.sin(T/900),f2=Math.sin(T/1300+1),s=0,i;for(i=0;i<3;i++)s+=ss(t,1.8+i,2.35+i);
 st1.style.backgroundColor=t<1.1?ramp(['CFC6F8','F3D3E4','FFD6B0',ST[0].b],ss(t,.3,1)*3):ramp(ST.map(function(x){return x.b}),s);
 put(L1,-g*900+mx*-10,-272-g*60+my*-6,{o:1-ss(t,.35,.75)});put(L2,g*900+mx*-16,-132+g*40+my*-8,{o:1-ss(t,.35,.75)});
 put(HO,mx*26+g*620,168+f*9+my*16-g*760,{r:f2*1.6-g*34,s:1+g*.95,o:1-ss(t,.72,.9)});
 put(HD,-440+mx*8,214-t*420,{o:1-ss(t,.12,.4)});
 put(C2,486+mx*34,196+f2*10-t*980,{r:9,s:.82,t:' perspective(900px) rotateY('+(-24+mx*12+t*160)+'deg) rotateX('+(my*-8)+'deg)',o:1-ss(t,.6,.8)});
 put(C1,372+mx*18,238-f*8-t*640,{r:-9,s:.72,t:' perspective(900px) rotateY('+(18+mx*10-t*140)+'deg)',o:1-ss(t,.6,.8)});
 coins.forEach(function(e,k){var c=CO[k],q=1+t*c[3]*2.6;put(e,c[0]*q+mx*46*c[3],c[1]*q+Math.sin(T/1000+k)*9+my*30*c[3]-t*140*c[3],{r:c[4]+t*90*(k%2?1:-1)+Math.sin(T/1400+k)*5,s:q,o:1-ss(t,.55,1.05)})});
 /* 휴대폰: 아래에서 한 바퀴 돌며 올라오고, 장면마다 한 바퀴씩 */
 var a=out(t,.22,1.12),sd=Math.cos(s*Math.PI),pull=Math.sin((s%1)*Math.PI);
 put(PW,lerp(0,sd*40,a)+mx*10,18+(1-a)*980+f*5,{s:1-pull*.13});
 ph.style.transform='rotateX('+(3-my*7+(1-a)*28).toFixed(2)+'deg) rotateY('+(sd*-20+s*360+mx*12-(1-a)*360).toFixed(2)+'deg) rotateZ('+(sd*2.5).toFixed(2)+'deg)';
 var n=Math.round(s);scrs.forEach(function(e,k){e.style.visibility=k===n?'visible':'hidden'});
 ST.forEach(function(q,k){var d=s-k,ad=Math.abs(d),v=k?1:ss(t,.85,1.25),dir=k%2?-1:1,o=clamp(1-ad*2.6,0,1)*v,e=k?0:(1-out(t,.8,1.35));
  put(q.cp,-430*dir+mx*-8,-10-d*260+e*160,{o:o});
  put(q.ot,452*dir+mx*34+d*dir*260,70+(e+Math.max(0,-d)*1.25)*900-Math.max(0,d)*1050+f*8+my*16,{r:f2*1.5+d*dir*26,o:clamp(1.5-ad*1.5,0,1)*(k?1:ss(t,.75,.95))});
  put(q.ic,-172*dir+mx*58,238-d*1300+e*700+f2*10+my*34,{r:-10*dir+d*70,o:clamp(1.4-ad*2,0,1)*v});
  put(q.ch,250*dir+mx*50,-236-d*900+e*500-f*8+my*30,{r:d*-14,o:clamp(1.4-ad*2,0,1)*v})});
}

/* ── 2. 카드 10종 ── */
var CD=[['holo','글로벌 체크카드','해외 결제 수수료 0원, 온라인 쇼핑 2% 적립','F6F3FF','C6BFF0','372f78'],['family','패밀리 체크카드','대형마트 5%, 주말 외식 3% 적립','FFF0E8','F8BFA8','7a2410'],['dad','위켄드 체크카드','카페 10%, 영화 3,000원 할인','EAFBFB','9EDDE1','0c5059'],['cu','CU 체크카드','CU 10%, 편의점 택배 500원 할인','F6ECFD','CDB0E6','3a145c'],['moon','나이트 체크카드','심야 택시 10% 할인, 밤 배달 5% 적립','EBF0FD','A8B8E2','101d52'],['mom','컬처 체크카드','공연·전시 10% 할인, 운동·강좌 5% 적립','EAF7EE','A2CEB6','0a3a2c'],['kal','대한항공 체크카드','1,500원당 1마일 적립, 공항 라운지 연 2회','EEF8FF','ABD3F1','14406a'],['son','틴즈 체크카드','교통 10% 적립, 간식 5% 할인','FFF8EA','EACB9E','5e380e'],['npay','네이버페이 체크카드','네이버페이 포인트 2%, 예약 3% 적립','EAFCEF','A0E3B8','05502a'],['kelp','홈 체크카드','가구·침구 5% 할인, 병원·약국 5% 적립','ECF5F1','A7C8BE','1a4540']];
var ring=$('#ring'),cds=CD.map(function(c){return el('<div class="cd'+(c[0]==='holo'?' g':'')+'"><img src="/i/c3/'+c[0]+'-l.webp" alt="'+c[1]+'"><img src="/i/c3/'+c[0]+'-b.webp" alt=""></div>',ring)}),st2=$('#cards .stage'),RG=$('.ringw'),CI=$('.cinfo'),CT=$('.ct'),CS=$('.cs'),cur=-1;
var col=function(k){return CD.map(function(c){return c[k]})};
function act2(t){
 var R=500,q=clamp((t-.45)/5.9*9,0,9),n=Math.floor(q),s=n+ss(q-n,.22,.78),e=1-out(t,-.75,.35),k=Math.round(s),near=1-Math.min(1,Math.abs(s-k)*2.6),ink=ramp(col(5),s);
 st2.style.background='linear-gradient('+ramp(col(3),s)+','+ramp(col(4),s)+')';st2.style.color=ink;
 ring.style.transform='translateZ('+(-R*U)+'px) rotateX('+(-5+my*2+e*26)+'deg) rotateZ('+(mx*1.5)+'deg)';
 cds.forEach(function(c,i){var d=i-s,p=Math.max(0,1-Math.abs(d));c.style.transform='rotateY('+(d*36+mx*5+e*150)+'deg) translateZ('+((R+p*p*130+e*420)*U).toFixed(1)+'px) translateY('+((Math.sin(T/1100+i*1.7)*7*(1-p)+p*14)*U).toFixed(1)+'px) rotateY('+(p*mx*14)+'deg) rotateX('+(p*(9-my*12))+'deg)'});
 if(k!==cur){cur=k;CI.firstElementChild.textContent=CD[k][1];CI.lastElementChild.textContent=CD[k][2]}
 var dd=s-k;put(RG,0,-70);put(CI,-dd*240,298,{o:near*(1-e)});put(CT,0,-304,{o:1-e});put(CS,0,-262,{o:1-e});
}

/* ── 3. 겹쳐 쌓이는 세 화면 ── */
var TR=$('#trust'),PN=[{h:'약속 머니',p:'모임 전에 약속금을 보관하고,<br>약속 장소에 도착하면 돌려받습니다.',l:['참여자 전원 입금 현황 공개','위치 기반 도착 인증','지각·불참 정산 기준 안내'],s:'s041',i:'promise',b:'#ffd45c',d:'#ffe59a',c:'#1c2340'},
 {h:'공개 장부 모금',p:'회비와 모금의 입금·지출 내역을<br>참여자 모두가 확인합니다.',l:['앱 설치 없이 링크로 장부 열람','지출 시 영수증 첨부','목표 금액 달성률 표시'],s:'s046',i:'ledger',b:'#2f4bb8',d:'#4763d4',c:'#fff'},
 {h:'경조사 장부',p:'보낸 금액과 받은 금액을<br>사람별로 정리해 드립니다.',l:['봉투 문구와 함께 송금','연간 보낸·받은 금액 요약','받은 기록에서 답례 보내기'],s:'s050',i:'envelope',b:'#1f7a5c',d:'#34967a',c:'#fff'}];
PN.forEach(function(p){p.e=el('<div class="pn"><div class="pin" style="background:'+p.b+';color:'+p.c+'"><div class="a disc" style="background:'+p.d+'"></div><div class="a tx"><h2>'+p.h+'</h2><p>'+p.p+'</p><ul>'+p.l.map(function(x){return'<li>'+x+'</li>'}).join('')+'</ul></div><div class="a flat"><div class="scrn"><img src="/pc/i/'+p.s+'.webp" alt=""></div></div><img class="a big" src="/pc/i/d-'+p.i+'.webp" alt=""></div></div>',TR);
 p.n=$('.pin',p.e);p.x=$('.tx',p.e);p.f=$('.flat',p.e);p.g=$('.big',p.e);p.k=$('.disc',p.e)});
function trust(t){PN.forEach(function(p,i){var a=t-i*1.6,e=1-out(a,-.95,.25),b=i<2?ss(a,.6,1.6):0,d=i%2?-1:1,w=clamp(a,0,1.6);
  p.n.style.transform='scale('+(1-b*.1)+') translateY('+(-b*3)+'%)';p.n.style.filter=b>.01?'brightness('+(1-b*.35)+')':'none';
  put(p.k,320*d+mx*-14,40-w*40,{s:1-e*.5+w*.1});put(p.x,-330*d+mx*-6,e*260-w*30,{o:1-e*.9});
  put(p.f,330*d+mx*18,30+e*620-w*46,{r:(6+e*24)*d-w*4*d,t:' perspective(1400px) rotateY('+(-14*d+mx*10)+'deg) rotateX('+(-my*8)+'deg)'});
  put(p.g,96*d+mx*64,250+e*980-w*170+Math.sin(T/1000+i)*10+my*36,{r:(-12+w*14)*d,s:.95})})}

/* ── 4. 내 자산 ── */
var fans=$('.fans'),FN=[['소비 분석','s170',-1],['내 자산','s171',0],['오늘의 환율','s172',1]].map(function(f){return{d:f[2],e:el('<div class="a fan"><div class="flat"><b>'+f[0]+'</b><div class="scrn"><img src="/pc/i/'+f[1]+'.webp" alt=""></div></div></div>',fans)}});
FN.forEach(function(f){f.f=$('.flat',f.e);f.b=$('b',f.e);f.e.style.zIndex=f.d?1:2});
var AT=$('.at'),NM=$('.num'),NS=NM.firstElementChild,shown='';
function act4(t){var c=out(t,-.2,.8),m=ss(t,1,1.8),v=Math.round(552206*c).toLocaleString('ko-KR');if(v!==shown)NS.textContent=shown=v;
 put(AT,mx*-8,-150-m*190,{o:ss(t,-.5,0)*(1-m)});put(NM,mx*lerp(-20,-6,m),20-m*302,{s:lerp(lerp(.7,1,c),.36,m)});
 FN.forEach(function(f){var a=out(t,1.05+Math.abs(f.d)*.12,1.9),w=ss(t,1.5,2.4);put(f.e,f.d*lerp(40,430,w)+mx*(f.d?14:30),lerp(900,f.d?206:196,a)-ss(t,2.2,3)*14,{r:f.d*lerp(4,3,w)});
  f.f.style.transform='rotateY('+(f.d*lerp(0,-26,w)+mx*12)+'deg) rotateX('+(my*-7+(1-a)*30)+'deg)';f.b.style.opacity=ss(t,2,2.5)})}

/* ── 5. 안심 상태, 6. 마지막 ── */
var SF=$('#safe'),SX=$('.sfx'),BI=$('.bio');
function act5(t){var e=1-out(t,-.85,.1);put(SX,-330+mx*-8,e*220-t*-120,{o:1-e*.9});put(BI,350+mx*34,20+e*420+t*-90+Math.sin(T/1100)*10+my*20,{r:(e*22)-t*10,s:1-e*.2,t:' perspective(1200px) rotateY('+(mx*22-8)+'deg) rotateX('+(-my*14)+'deg)'})}
var SV=[['충전','f1d644s4'],['송금','f1itxp30'],['QR 결제','f1goitvm'],['환전','f1nxhde3'],['포인트 전환','fa1gr38'],['출금','fnbz32c'],['이용내역','f17nec7x'],['출석체크','fop52xi'],['쿠폰함','ffjupul'],['적금','f1ebejsb'],['카드','f10rour0'],['안심 보험','fvl8l1d'],['선물하기','f9yo9p5'],['연결 계좌','fnz7a36'],['고객센터','fgkiut3'],['내 자산','fyrkf0x'],['소비 분석','f14w6lqn'],['오늘의 환율','f1ryxi7s'],['친구 초대','f1dj9dop']];
var RW=[0,1,2].map(function(r){var h=SV.slice(r*6,r*6+7).map(function(s){return'<span><img src="/i/'+s[1]+'.png" alt="">'+s[0]+'</span>'}).join('');return{e:el('<div class="row" aria-hidden="true">'+h+h+h+h+'</div>',$('.rows')),x:0,w:0}});
var FT=$('.ft'),FB=$('.fb'),FM=$('.fam');
function act6(t,dt){var e=1-out(t,-.6,.35),a=out(t,.1,1.05);put(FT,mx*-10,-216+e*160,{o:1-e});put(FB,mx*-10,-72+e*200,{o:1-e});
 put(FM,mx*30,lerp(900,268,a)+Math.sin(T/900)*6+my*12,{r:Math.sin(T/1200)*1.6+(1-a)*10});
 RW.forEach(function(r,i){if(!r.w)r.w=r.e.scrollWidth/4;var d=i%2?1:-1;r.x+=still?0:(dt*.045*U+Math.abs(vel)*.28)*d;if(r.w){r.x=((r.x%r.w)-r.w)%r.w}r.e.style.transform='translate3d('+r.x.toFixed(1)+'px,'+((40+i*100+e*180)*U).toFixed(1)+'px,0)'})}

/* ── 진행 ── */
var AC=[[A1,act1],[$('#cards'),act2],[TR,trust],[$('#asset'),act4],[SF,act5],[$('#fin'),act6]].map(function(a){return{e:a[0],f:a[1],t:0,h:0}}),nav=$('#nav');
function size(){VW=innerWidth;VH=innerHeight;U=Math.min(VW/1440,VH/800);AC.forEach(function(a){a.t=a.e.offsetTop;a.h=a.e.offsetHeight});RW.forEach(function(r){r.w=0})}
addEventListener('resize',size);addEventListener('load',size);size();if(document.fonts)document.fonts.ready.then(size);
if(!still)addEventListener('pointermove',function(e){tx=e.clientX/VW*2-1;ty=e.clientY/VH*2-1});
var last=performance.now();
function frame(now){var dt=Math.min(50,now-last),k=still?1:1-Math.pow(.0022,dt/1000),p=y;last=now;if(!still)T=now;
 y+=(scrollY-y)*(still?1:1-Math.pow(.00002,dt/1000));if(Math.abs(scrollY-y)<.2)y=scrollY;if(Math.abs(scrollY-y)>VH*3)y=scrollY;vel=y-p;
 mx+=(tx-mx)*k;my+=(ty-my)*k;
 AC.forEach(function(a){if(scrollY+VH>=a.t-VH*.1&&scrollY<=a.t+a.h)a.f((y-a.t)/VH,dt)});
 var A=AC[3].t,h=40*U,i=(scrollY+h>A&&scrollY+h<A+AC[3].h)||(scrollY>AC[2].t+1.6*VH-h&&scrollY<AC[2].t+AC[2].h-h);nav.classList.toggle('w',i);
 requestAnimationFrame(frame)}
/* 메뉴: 장면이 자리 잡은 위치로 이동 */
var GO={top:0,pay:function(){return AC[0].t+VH*1.35},cards:function(){return AC[1].t+VH*.45},trust:function(){return AC[2].t},asset:function(){return AC[3].t+VH*.8},safe:function(){return AC[4].t+VH*.1}};
document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a)return;var g=GO[a.getAttribute('href').slice(1)];if(g==null)return;e.preventDefault();scrollTo({top:typeof g==='function'?g():g,behavior:'instant'})});
document.addEventListener('focusin',function(){var s=$$('.stage');s.forEach(function(x){x.scrollTop=0;x.scrollLeft=0})});
AC.forEach(function(a){a.f((y-a.t)/VH,0)});requestAnimationFrame(frame);
})();
