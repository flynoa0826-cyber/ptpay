// 신청·전환·등록한 결과가 잔액과 목록에 실제로 반영되는지 흐름별로 확인. 사용: node tools/check-state.js [흐름 이름 일부] [캡처 폴더]
const {chromium}=require('playwright');const only=process.argv[2]||'',shots=process.argv[3]||'';
const U=(process.env.B||'http://localhost:8765')+'/app/',F={};
F['조회 조건']=async t=>{
  await t.at('P-069');const all=await t.rows();t.ok(all>=4,'예시 내역 '+all+'건');
  await t.tap('충전');await t.w(300);t.ok(await t.rows()===1,'충전 칩 → 1건');await t.tap('전체');
  await t.lab('조회 조건');await t.on('P-070');await t.tap('입금');await t.tap('과거순');await t.tap('조회');await t.on('P-069');await t.w(400);
  const a=await t.amts();t.ok(a.length>0&&a.every(x=>x[0]==='+'),'입금만 '+a.join(' '));t.ok(/조회했습니다/.test(await t.toast()),'건수 안내');await t.shot('조회결과');
  await t.lab('조회 조건');await t.on('P-070');await t.w(200);t.ok(await t.sel(1)==='입금'&&await t.sel(2)==='과거순','고른 조건 유지');await t.tap('초기화');t.ok(await t.sel(1)==='전체'&&await t.sel(2)==='최신순','초기화');await t.tap('6개월');await t.shot('조회조건');await t.tap('조회');await t.on('P-069');await t.w(400);t.ok(await t.rows()===all,'6개월 전체 '+all+'건');
};
F['출금']=async t=>{
  await t.at('P-034');const b=(await t.st()).bal;await t.keys('10000');await t.tap(/^(다음|출금하기)$/);await t.w(800);await t.tap('출금하기');await t.w(900);if(await t.has(/비밀번호/))await t.pin();await t.w(1500);const s=await t.st();t.ok(s.bal===b-10000,'머니 '+b+' → '+s.bal);t.ok(s.accb['하나은행']>0&&s.log[0].f==='withdraw','계좌 잔액 '+s.accb['하나은행']+' / 내역 기록');
  await t.at('P-013');t.ok(await t.has(new RegExp(s.accb['하나은행'].toLocaleString('en-US'))),'충전 화면에 바뀐 계좌 잔액');await t.at('P-069');t.ok(await t.has(/^머니 출금$/),'이용내역에 출금');await t.tap('머니 출금');await t.on('P-071');t.ok(await t.has(/^출금 완료$/),'상세 화면');await t.shot('출금상세');
};
F['포인트']=async t=>{
  await t.at('P-031');await t.tap('NPAY 포인트');await t.on('P-032');await t.w(300);await t.shot('포인트전환');t.ok(await t.has(/NPAY 포인트/)&&await t.has(/3,400/),'고른 제휴사로 열림');
  await t.keys('3400');await t.tap(/^(다음|전환하기)$/);await t.w(1500);const s=await t.st();t.ok(s.pts&&s.pts.N===0,'NPAY 잔액 '+JSON.stringify(s.pts));t.ok(s.bal===130050+3400||s.log[0].amt===3400,'머니 '+s.bal);await t.shot('포인트완료');
  await t.at('P-106');t.ok(await t.has(/^\+3,400$/),'전환 내역에 추가');await t.shot('포인트내역');await t.at('P-171');t.ok(await t.has(/^20,400원$/),'내 자산 포인트 20,400원');await t.at('P-031');t.ok(await t.has(/^0$/),'포인트 목록 0');
};
F['선물']=async t=>{
  await t.at('P-062');const b=(await t.st()).bal;await t.tap(/선물(하기| 보내기)$/);await t.w(500);await t.shot('선물확인');await t.tap('선물 보내기');await t.on('P-124');await t.w(500);const s=await t.st();t.ok(s.bal<b&&s.log[0].f==='gift','머니 '+b+' → '+s.bal);t.ok(await t.has(/님에게 보낸 선물$/),'보낸 선물 탭');await t.shot('선물함');await t.at('P-069');t.ok(await t.has(/선물하기 · /),'이용내역에 선물');
  await t.at('P-062',{bal:100});await t.tap(/선물(하기| 보내기)$/);await t.w(500);t.ok(await t.has(/보유 머니가 부족합니다/),'잔액 부족 안내');
};
F['적금']=async t=>{
  await t.at('P-120');t.ok(await t.has(/^5$/),'기존 회원 5개');await t.tap('매일모아 적금');await t.on('P-121');await t.tap('납입 금액 변경');await t.w(500);await t.tap('10,000원');await t.w(700);t.ok((await t.st()).prod.sav.d===10000,'납입 금액 변경');
  const b=(await t.st()).bal;await t.tap('중도 해지');await t.w(500);await t.shot('해지확인');await t.tap('해지하기');await t.on('P-120');await t.w(500);t.ok((await t.st()).bal>b&&!await t.has(/^매일모아 적금$/),'해지 → 목록에서 빠지고 머니 입금');await t.shot('해지후');
  await t.at('P-059');await t.tap('10,000원');await t.w(200);t.ok(await t.has(/^3,650,000원$/),'원금 계산');await t.agree();await t.shot('적금가입');await t.cta();await t.on('P-120');await t.w(700);t.ok(await t.has(/적금 가입이 완료/),'완료 안내');await t.shot('적금완료');await t.tap('확인');await t.w(600);t.ok(await t.has(/^납입 1회 · /),'내 가입 상품에 추가');await t.tap('매일모아 적금');await t.on('P-121');await t.shot('새적금');
  await t.at('P-171');t.ok(await t.has(/^10,000원$/),'내 자산 적금');
};
F['카드']=async t=>{
  await t.at('P-122',{prod:{card:null}});await t.at('P-060');await t.agree();await t.cta();await t.w(500);t.ok(await t.id()==='P-060'||await t.id()==='P-120','동의 후');if(await t.id()==='P-060'){await t.fill(0,'서울 강남구 테헤란로 152');await t.cta()}await t.on('P-120');await t.w(700);t.ok(await t.has(/카드 신청이 완료/),'완료 안내');await t.shot('카드완료');await t.tap('확인');await t.w(600);t.ok(await t.has(/^배송 중$/),'목록에 배송 중');await t.tap('패밀리 체크카드');await t.on('P-122');t.ok(await t.has(/^패밀리 체크카드$/)&&await t.has(/^배송 중$/),'관리 화면에 신청한 카드');await t.shot('새카드');
  await t.at('P-122',{prod:{}});await t.tap(/^분실 신고·재발급/);await t.w(500);await t.tap('분실 신고');await t.w(700);t.ok((await t.st()).prod.card.st==='재발급 중','분실 신고 반영');t.ok((await t.st()).prod.card.list.length===3&&(await t.st()).prod.card.list[1].st==='사용 중','다른 카드는 그대로');await t.at('P-120');t.ok(await t.has(/^글로벌 체크카드$/)&&await t.has(/^대한항공 체크카드$/)&&await t.has(/^재발급 중$/),'가입 상품에 카드 3장');await t.shot('카드3장');
};
F['보험']=async t=>{
  await t.at('P-123');await t.tap('해지');await t.w(500);await t.tap('해지하기');await t.on('P-120');await t.w(400);t.ok(!await t.has(/^착오송금 안심 보험$/),'해지 반영');await t.at('P-061');await t.agree();await t.cta();await t.on('P-123');await t.w(700);t.ok(await t.has(/보험 가입이 완료/),'완료 안내');await t.shot('보험완료');await t.at('P-120');t.ok(await t.has(/^착오송금 안심 보험$/),'목록에 추가');
};
F['문의']=async t=>{
  await t.at('P-078');await t.cta();await t.w(300);t.ok(await t.id()==='P-078','빈 문의는 막음: '+await t.toast());await t.fill(0,'충전이 되지 않습니다.');await t.fill(1,'계좌에서 출금이 되지 않습니다.');await t.cta();await t.on('P-129');await t.w(500);t.ok(await t.has(/^충전이 되지 않습니다\.$/),'문의 내역에 추가');await t.shot('문의내역');
};
F['약관']=async t=>{
  const seen={};for(const n of ['서비스 이용약관','전자금융거래 이용약관','개인정보 처리방침','위치기반 서비스 이용약관','약속 머니 서비스 이용약관','적금 상품 약관','상품 설명서','카드 발급 약관','보험 약관','마케팅 정보 수신 동의','개인정보 제3자 제공 동의']){await t.at('P-088',{term:n});const b=await t.txts();t.ok(b.includes(n),n+' 제목');const k=b.filter(x=>x.length>40)[0];t.ok(k&&!seen[k],n+' 본문 다름');seen[k]=1}
  await t.shot('약관');await t.tap('이전 약관');await t.w(300);await t.tap(/ 시행\)$/);await t.w(300);t.ok(await t.has(/현재 약관으로 바뀌기 전/),'이전 약관 본문');await t.shot('이전약관');
  await t.at('P-079');await t.tap('약관 및 정책');await t.w(300);await t.tap(/개인정보/);await t.on('P-088');t.ok(await t.has(/개인정보/),'고객센터 약관 목록 → 본문');
};
F['공지']=async t=>{await t.at('P-079');await t.tap(/당첨자/);await t.on('P-098');t.ok(await t.has(/당첨 인원/),'공지별 본문');await t.shot('공지')};
F['모금']=async t=>{
  await t.at('P-047');const b=(await t.st()).bal;await t.fill(0,'박경환');await t.cta();await t.on('P-046');await t.w(400);let s=await t.st();t.ok(s.bal<b&&s.funds[0].c===17,'참여 → 머니 '+s.bal+', 17명');t.ok(await t.has(/^박경환$/),'장부에 추가');await t.shot('모금장부');
  await t.at('P-114');await t.shot('공개장부');await t.at('P-045');await t.fill(0,'독서 모임 회비');await t.fill(1,'200000');await t.cta();await t.w(900);const id=await t.id();t.ok(id==='P-046','모금 만들기 '+id+' '+await t.toast());await t.shot('새모금');await t.at('P-044');await t.tap('내가 만든 모금');await t.w(300);t.ok(await t.has(/^독서 모임 회비$/),'내가 만든 모금에 추가');
};
F['경조사']=async t=>{
  await t.at('P-051');await t.tap('장례');await t.w(200);t.ok(await t.has(/고인의 명복/),'종류별 문구');await t.shot('경조사');const b=(await t.st()).bal;await t.cta();await t.on('P-050');await t.w(400);const s=await t.st();t.ok(s.bal<b,'머니 '+b+' → '+s.bal);t.ok(await t.has(/ 장례$/),'장부에 추가');await t.shot('경조사장부');await t.tap('최도윤 부친상');await t.on('P-053');t.ok(await t.has(/^최도윤$/),'최도윤 상세');await t.shot('경조사상세');
};
F['약속']=async t=>{
  await t.at('P-037');await t.shot('약속목록');await t.tap(/신년 산행$/);await t.on('P-041');t.ok(await t.has(/신년 산행/),'신년 산행 상세');await t.shot('약속상세');
  await t.at('P-111',{mid:'a'});await t.tap(/^약속 취소/);await t.w(500);const b=(await t.st()).bal;await t.tap('약속 취소');await t.on('P-037');await t.w(300);const s=await t.st();t.ok(s.bal===b+10000&&s.meets.length===1,'취소 → 약속금 반환');
  await t.at('P-039');await t.cta();await t.on('P-040');await t.shot('초대');await t.cta();await t.w(900);const x=await t.st();t.ok(await t.id()==='P-041'&&x.meets.length===2,'새 약속 '+await t.id()+' '+await t.toast());await t.shot('새약속');await t.at('P-037');await t.shot('약속목록2');
};
F['예약·계좌·쿠폰']=async t=>{
  await t.at('P-107');await t.fill(0,'30000');await t.cta();await t.w(900);t.ok(await t.id()==='P-108','예약 '+await t.id()+' '+await t.toast());t.ok(await t.has(/^3$/),'예약 3건');await t.shot('예약');
  await t.at('P-074');await t.tap('금융사 더보기');await t.w(300);await t.tap('신한');await t.fill(0,'110123456789');await t.shot('계좌추가');await t.cta();await t.w(600);await t.fill(1,'1234').catch(()=>t.fill(0,'1234'));await t.tap('확인');await t.on('P-073');await t.w(400);t.ok(await t.has(/^신한은행$/),'계좌 추가');await t.shot('계좌');await t.tap('변경');await t.w(500);await t.tap(/신한은행 110/);await t.w(800);t.ok((await t.st()).banks[0].n==='신한은행','주 계좌 변경');await t.at('P-013');t.ok(await t.has(/^신한은행/),'충전 기본 계좌');await t.shot('충전계좌');
  await t.at('P-125');await t.tap('받기');await t.w(300);await t.at('P-067');t.ok(await t.has(/^사용 가능 5$/),'쿠폰함 5장');await t.shot('쿠폰함');await t.tap(/^CGV|^스타벅스/);await t.on('P-068');await t.shot('쿠폰상세');
};
F['탈퇴·기타']=async t=>{
  await t.at('P-089');await t.shot('탈퇴');await t.cta();await t.w(500);t.ok(await t.has(/아직 탈퇴하실 수 없습니다/),'머니가 남으면 막음');await t.at('P-016');await t.tap('저장').catch(()=>{});await t.w(500);t.ok(/저장했습니다/.test(await t.toast()),'자동충전 저장 안내');
  await t.at('P-065');await t.tap(/코드 복사/);await t.w(200);t.ok(/복사/.test(await t.toast()),'코드 복사');await t.at('P-069');await t.tap('이서연');await t.on('P-022');await t.at('P-069');await t.tap('머니 충전');await t.on('P-071');t.ok(await t.has(/^충전 완료$/),'충전 상세');await t.shot('충전상세');
};
F['조회 기간']=async t=>{
  await t.at('P-070');await t.tap('직접 입력');const d=(await t.txts()).filter(x=>/^\d{4}\.\d\d\.\d\d$/.test(x));t.ok(d.length>=2,'날짜 칸 '+d.join(' ~ '));
  await t.tap(d[1]);await t.w(700);await t.shot('날짜창');await t.tap(/^1$/);await t.w(200);await t.tap(/^(선택|확인|적용|선택 완료)$/).catch(()=>{});await t.w(900);const e=(await t.txts()).filter(x=>/^\d{4}\.\d\d\.\d\d$/.test(x));t.ok(e[1]!==d[1],'종료일 변경 '+e.join(' ~ '));t.ok(await t.sel(0)==='직접 입력','직접 입력 선택');
  await t.tap(e[0]);await t.w(700);await t.tap(/^20$/);await t.w(200);await t.tap(/^(선택|확인|적용|선택 완료)$/).catch(()=>{});await t.w(900);await t.tap('조회');await t.w(600);const f=(await t.txts()).filter(x=>/^\d{4}\.\d\d\.\d\d$/.test(x)),id=await t.id();t.ok(f[0]>f[1]?id==='P-070':id==='P-069',f.join(' ~ ')+' → '+id+' '+await t.toast());
  await t.at('P-069');await t.tap('2026년 12월');await t.w(700);await t.tap(/^18$/);await t.w(200);await t.tap(/^(선택|확인|적용|선택 완료)$/).catch(()=>{});await t.w(900);t.ok(await t.rows()===2,'12월 18일 2건: '+await t.rows());
};
F['모금 지출·정산']=async t=>{
  await t.at('P-048');await t.fill(0,'다과 구입');await t.fill(1,'999999');await t.cta();await t.on('P-155');t.ok(await t.has(/^남은 금액\(220,000원\)보다/)&&await t.p.locator('.pg:not(.off) .fld').first().inputValue()==='다과 구입','한도 초과 → 등록 실패 화면에 입력값 유지');await t.shot('지출실패');await t.fill(1,'999999');await t.cta();await t.w(300);t.ok(await t.id()==='P-155','그대로 다시 등록하면 막음');await t.at('P-048');await t.fill(0,'다과 구입');await t.fill(1,'30000');await t.cta();await t.w(300);t.ok(/영수증/.test(await t.toast()),'영수증 없으면 막음');
  await t.tap(/^0 \/ 3$/);await t.w(900);if(await t.id()==='P-048'&&!await t.has(/^[1-3] \/ 3$/)){await t.tap(/^(카메라|사진|앨범|촬영|갤러리)/).catch(()=>{});await t.w(900)}await t.shot('영수증');
  if(await t.has(/^[1-3] \/ 3$/)||await t.id()!=='P-048'){await t.cta();await t.w(900);t.ok(await t.id()==='P-046'&&await t.has(/^다과 구입$/),'지출 등록 '+await t.id())}else t.ok(0,'영수증 첨부 안 됨 '+(await t.txts()).slice(-12).join('/'));
  await t.shot('지출장부');const b=(await t.st()).bal;await t.at('P-115');await t.cta();await t.w(900);const s=await t.st();t.ok(await t.id()==='P-046'&&s.bal>b,'정산 '+b+' → '+s.bal);await t.shot('정산');
};
F['약속 수정·인증']=async t=>{
  await t.at('P-111');await t.fill(0,'송년 저녁 모임');await t.cta();await t.on('P-041');t.ok(await t.has(/^송년 저녁 모임$/),'수정 반영');const b=(await t.st()).bal;await t.at('P-042');await t.cta();await t.w(1500);const s=await t.st();t.ok(await t.id()==='P-043'&&s.bal===b+10000,'도착 인증 → 약속금 반환 '+await t.id());await t.shot('인증');await t.at('P-113');t.ok(await t.has(/^송년 저녁 모임$/),'지난 약속에 추가');await t.shot('지난약속');await t.at('P-037');t.ok(await t.has(/^진행 중 1$/),'진행 중 1');
};
F['받은 기록']=async t=>{await t.at('P-052');await t.fill(0,'');await t.cta();await t.w(300);const m=await t.toast(),i=await t.id();await t.fill(0,'정하늘');await t.fill(1,'70000');await t.cta();await t.w(900);t.ok(await t.id()==='P-050'&&await t.has(/^정하늘 /)&&await t.has(/^670,000$/),'받은 기록 추가 (빈 값: '+i+' '+m+')');await t.shot('받은기록');await t.tap(/^정하늘 /);await t.on('P-117');t.ok(await t.has(/^정하늘 님이/),'받은 봉투 이름');await t.shot('봉투')};
F['계좌 삭제·쿠폰 코드']=async t=>{
  await t.at('P-073');await t.tap('삭제');await t.w(500);await t.tap('연결 해제');await t.w(1000);t.ok(!await t.has(/^국민은행$/)&&await t.has(/^1$/),'계좌 삭제');await t.shot('계좌삭제');
  await t.at('P-067');await t.tap('쿠폰 코드 등록');await t.w(600);await t.fill(0,'OTTER26GIFTS').catch(e=>t.ok(0,e.message));await t.tap('등록');await t.w(900);t.ok((await t.st()).cpl.length===1&&await t.has(/^사용 가능 5$/),'코드 쿠폰 추가 '+await t.toast());await t.shot('코드쿠폰');
};
F['쿠폰 선물·받은 선물']=async t=>{
  await t.at('P-062');await t.tap('쿠폰 선물');await t.w(400);const b=(await t.st()).bal;await t.tap(/^스타벅스/);await t.w(500);await t.tap(/보내기$/);await t.w(900);const s=await t.st();t.ok(s.bal<b&&s.sent.length===1,'쿠폰 선물 '+b+' → '+s.bal);
  await t.at('P-124');await t.tap('받기');await t.w(700);await t.tap(/받기$/).catch(()=>{});await t.w(700);const x=await t.st();t.ok(x.bal>s.bal,'받은 선물 '+s.bal+' → '+x.bal);
};
F['고객 확인']=async t=>{await t.at('P-082');await t.tap('선택');await t.w(500);t.ok(await t.has(/^직업을 선택해 주세요\.$/)&&!/필수 항목/.test(await t.toast()),'동의 전에도 직업 선택 창');await t.tap('회사원');await t.w(600);t.ok(await t.has(/^회사원$/),'직업 반영');await t.tap('선택');await t.w(500);await t.tap('저축·투자');await t.w(600);t.ok(await t.has(/^저축·투자$/),'거래 목적 반영');await t.tap('다음');await t.w(400);t.ok(/필수 항목에 동의/.test(await t.toast())&&await t.id()==='P-082','다음은 동의 필요');};
F['최대 금액']=async t=>{const amt=()=>t.p.evaluate(()=>{const v=[...document.querySelectorAll('.pg p')].filter(e=>parseFloat(e.style.fontSize)>=28).pop();return v.textContent.replace(/\u2060/g,'')}),key=async k=>{await t.p.locator('[data-key="'+k+'"]').last().click();await t.w(80)};
  await t.at('P-013',{bal:1000});for(const k of '5000032')await key(k);t.ok(await amt()==='1,240,000'&&/계좌 잔액/.test(await t.toast()),'계좌 잔액까지');
  await t.at('P-013',{bal:1500000});for(const k of '600000')await key(k);t.ok(await amt()==='500,000'&&/보유 한도/.test(await t.toast()),'보유 한도까지')};
F['마일리지']=async t=>{await t.at('P-031');await t.tap('대한항공 마일리지');await t.on('P-032');await t.w(300);t.ok(await t.has(/보유 800마일/),'단위 마일');await t.tap('대한항공 마일리지');await t.w(500);t.ok(await t.has(/^SSG MONEY$/)&&await t.has(/^보유 12,000포인트$/),'선택 창 이름');await t.at('P-031');await t.tap('대한항공 마일리지');await t.on('P-032');await t.w(300);await t.keys('900');await t.w(300);t.ok(/800마일까지 전환/.test(await t.toast())&&await t.has(/^800$/),'한도 안내');await t.shot('마일');await t.at('P-031');await t.tap('대한항공 마일리지');await t.on('P-032');await t.keys('700');await t.tap('전환하기');await t.w(1500);t.ok((await t.st()).pts.K<800,'전환');await t.shot('마일완료');await t.at('P-106');await t.shot('마일내역')};
F['새 회원']=async t=>{
  await t.at('P-085');await t.w(400);const s=await t.st();t.ok(s.nw===1&&s.bal===1000,'가입 완료 보유 머니 '+s.bal);await t.at('P-120');t.ok(await t.has(/가입 중인 상품이 없습니다/),'상품 없음');await t.shot('빈상품');await t.at('P-057');t.ok(await t.has(/^내 가입 상품 0개$/),'0개');await t.at('P-171');t.ok(await t.has(/^가입한 적금이 없습니다/),'자산 적금 없음');await t.shot('새자산');
  await t.at('P-059');await t.tap('5,000원');await t.agree();await t.cta();await t.w(600);t.ok(await t.has(/보유 머니가 부족합니다/),'잔액 부족 안내');
};
F['탈퇴 완료·확인증']=async t=>{
  await t.at('P-089',{bal:0,meets:[],nw:1});await t.cta();await t.w(400);t.ok(await t.id()==='P-089'&&/확인해 주세요/.test(await t.toast()),'확인 전 막음');await t.tap(/^안내 사항을 모두 확인/);await t.cta();await t.w(900);t.ok(await t.id()==='P-001'||await t.id()==='P-002','탈퇴 후 '+await t.id());
  await t.at('P-013');await t.tap('+1만');await t.tap('다음');await t.w(800);await t.pin();await t.w(1500);await t.at('P-069');await t.tap('머니 충전');await t.on('P-071');await t.tap('영수증 저장');await t.w(900);t.ok(await t.id()==='P-105'||/저장/.test(await t.toast()),'영수증 '+await t.id());await t.shot('확인증');
};
F['미션·신청 안내']=async t=>{await t.at('P-194');await t.tap('자동충전 설정');await t.on('P-016');t.ok(1,'미션 이동');await t.at('P-060');t.ok(1,'카드 신청 '+await t.id());await t.at('P-057');await t.shot('상품홈')};
F['새 회원 화면']=async t=>{
  await t.at('P-085');await t.w(400);await t.at('P-007');t.ok(await t.has(/^1,000$/),'홈 보유 머니');await t.shot('새회원홈');await t.at('P-069');t.ok(!await t.has(/^GS25/),'예시 내역 없음');
  await t.at('P-066');await t.tap('오늘 출석하고 10머니 받기');await t.w(500);const s=await t.st();t.ok(s.bal===1010&&s.attN===1,'새 회원 출석 '+s.bal);
};
F['착오송금 반환']=async t=>{
  await t.at('P-069');await t.tap('이서연');await t.on('P-022');await t.shot('송금상세');await t.tap('착오송금 반환 신청');await t.on('P-101');t.ok(await t.has(/^이\*연 \(010-\*\*\*\*-1234\)$/)&&await t.has(/^30,000원$/),'보낸 분과 금액 이어짐');await t.tap('중복 송금');await t.shot('반환신청');await t.cta();await t.on('P-102');await t.w(400);t.ok(await t.has(/^이\*연 님에게 30,000원$/)&&await t.has(/^박\*호 님에게/),'신청 내역 맨 위에 추가');await t.shot('반환내역');
  await t.p.goBack();await t.on('P-022');t.ok(await t.has(/^착오송금 반환 신청 내역$/),'송금 상세에 신청됨 표시');await t.tap('착오송금 반환 신청 내역');await t.on('P-102');t.ok((await t.st()).rets.length===1,'중복 신청 없음');
};
F['모금 더보기·신고']=async t=>{
  await t.at('P-046');await t.lab('모금 더보기');await t.w(500);await t.shot('더보기');await t.tap('모금 정산');await t.on('P-115');t.ok(1,'정산으로 이동');await t.at('P-046');await t.lab('모금 더보기');await t.w(500);await t.tap('지출 등록');await t.on('P-048');t.ok(1,'지출 등록으로 이동');
  await t.at('P-044');await t.tap('반려동물 보호소 후원');await t.w(500);await t.shot('공개모금');await t.tap('모금 신고');await t.on('P-116');await t.cta();await t.w(300);t.ok(await t.id()==='P-116','빈 신고 막음');await t.fill(0,'증빙이 맞지 않습니다.');await t.cta();await t.on('P-044');await t.w(400);t.ok(/접수/.test(await t.toast()),'신고 접수');await t.tap('반려동물 보호소 후원');await t.w(500);await t.tap('모금 신고');await t.w(700);t.ok(await t.id()==='P-044'&&/이미 신고/.test(await t.toast()),'중복 신고 막음');
  await t.at('P-114');await t.shot('공개장부');await t.lab('모금 더보기');await t.w(500);await t.tap('모금 신고');await t.on('P-116');await t.fill(0,'지출이 의심됩니다.');await t.cta();await t.on('P-114');t.ok(1,'공개 장부에서 신고 후 돌아옴');
};
F['일정·보내기 실패']=async t=>{
  await t.at('P-050');await t.shot('장부');await t.lab('경조사 일정');await t.on('P-119');await t.shot('일정');await t.cta();await t.w(500);await t.fill(0,'이서연 결혼');await t.tap('날짜 선택');await t.w(900);await t.shot('일정날짜');await t.tap(/^30$/);await t.w(200);await t.tap(/^(선택|확인|적용|선택 완료)$/).catch(()=>{});await t.w(900);t.ok(await t.has(/^이서연 결혼$/)&&await t.has(/^3$/)&&await t.has(/^2026\.12\.30 \(수\)$/),'일정 추가 '+await t.toast());await t.shot('일정추가');
  await t.tap('이서연 결혼');await t.w(500);await t.tap('삭제');await t.w(700);t.ok(!await t.has(/^이서연 결혼$/)&&await t.has(/^2$/),'일정 삭제');
  await t.at('P-051');await t.fill(0,'정하늘');const b=(await t.st()).bal;await t.cta();await t.on('P-156');t.ok((await t.st()).bal===b,'미가입자에게는 보내지지 않음');await t.shot('보내기실패');await t.tap('링크와 함께 보내기');await t.on('P-050');await t.w(400);t.ok((await t.st()).bal===b-100000&&await t.has(/^정하늘 결혼$/),'초대 링크와 함께 보냄');await t.shot('링크보냄');
};
F['인증 실패']=async t=>{const key=async s=>{for(const k of s){await t.p.locator('.pg:not(.off) [data-key="'+k+'"]').last().click();await t.w(80)}};
  await t.at('P-004');await t.fill(1,'759901-1');await t.cta();await t.on('P-130');t.ok(await t.has(/남은 횟수 4회/)&&await t.p.locator('.pg:not(.off) .fld').nth(1).inputValue()==='759901-1','정보 불일치');await t.shot('정보불일치');await t.cta();await t.w(300);t.ok(await t.id()==='P-130','고치지 않으면 막음');await t.fill(1,'750101-1');await t.cta();await t.on('P-004');t.ok(await t.p.locator('.pg:not(.off) .fld').nth(1).inputValue()==='750101-1','고친 값 유지');
  await t.fill(3,'000000');await t.cta();await t.on('P-131');await t.shot('인증번호오류');await t.cta();await t.w(300);t.ok(await t.id()==='P-131','틀린 번호 막음');await t.fill(1,'482913');await t.cta();await t.on('P-081');t.ok(1,'맞는 번호로 다음');
  await t.lab('플래시');await t.w(300);await t.shot('플래시');await t.cta();await t.on('P-132');await t.shot('인식실패');await t.tap('다시 촬영');await t.on('P-081');await t.cta();await t.on('P-082');t.ok(1,'플래시를 끄고 다시 촬영');
  await t.fill(1,'751340-1');await t.agree();await t.cta();await t.on('P-133');await t.shot('진위실패');await t.at('P-082');await t.agree();await t.cta();await t.w(900);t.ok(await t.id()==='P-083','정상 정보는 다음 '+await t.id());
  await key('0000');await t.on('P-134');await t.shot('1원실패');await key('0000');await t.w(700);t.ok(await t.has(/남은 횟수 1회/),'남은 횟수 줄어듦');await key('3815');await t.on('P-005');t.ok(1,'맞는 번호로 비밀번호 설정');
};
F['새 회원 빈 화면']=async t=>{await t.at('P-085');await t.w(400);await t.at('P-102');t.ok(await t.has(/반환을 신청한 내역이 없습니다/),'반환 내역 없음');await t.shot('새반환');await t.at('P-119');t.ok(await t.has(/등록한 일정이 없습니다/)&&await t.has(/^0$/),'일정 없음');await t.shot('새일정');
  await t.at('P-013');await t.tap('변경');await t.on('P-164');t.ok(!await t.has(/^국민은행/),'충전 계좌는 연결한 1개만');await t.shot('새계좌');await t.tap(/^하나은행 3107$/);await t.w(700);t.ok(await t.id()==='P-013','고르면 충전 화면으로 '+await t.id());await t.at('P-017');t.ok(await t.has(/^내 연락처$/),'최근 보낸 사람 대신 연락처');await t.shot('새송금');await t.at('P-052');await t.shot('새기록');await t.at('P-076');await t.tap('로그인 기기 관리');await t.w(500);t.ok(await t.has(/^로그인된 기기 1대$/)&&!await t.has(/iPad/),'로그인 기기 1대')};
F['계좌 선택']=async t=>{const b3=[{n:'하나은행',l:'3107'},{n:'국민은행',l:'3756'},{n:'신한은행',l:'5126'},{n:'카카오뱅크',l:'7777',m:'333-***-**7777'}];
  await t.at('P-013');await t.tap('변경');await t.on('P-164');t.ok(await t.has(/^국민은행 3756$/)&&!await t.has(/^신한은행/),'연결한 2개만');await t.shot('계좌2');await t.tap('국민은행 3756');await t.w(900);t.ok(await t.id()==='P-013'&&await t.has(/^국민은행/)&&await t.has(/680,000/),'국민은행으로 바뀜');
  await t.at('P-013',{banks:b3});await t.tap('변경');await t.on('P-164');await t.shot('계좌4');await t.tap('카카오뱅크 7777');await t.w(900);t.ok(await t.id()==='P-013'&&await t.has(/^카카오뱅크/),'추가한 계좌로 바뀜');await t.at('P-014');await t.shot('계좌전체');
};
(async()=>{const b=await chromium.launch(),names=Object.keys(F).filter(k=>k.includes(only));let bad=0;
const res=await Promise.all(names.map(async k=>{const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1.5}),p=await c.newPage(),out=[],errs=[];p.on('pageerror',e=>errs.push(e.message));let last=null;
  const pt=(re,nth)=>p.evaluate(([s,rx,nth])=>{const r=document.querySelector('#stage .ov')||document.querySelector('.pg:not(.off)'),R=rx&&new RegExp(s);const f=x=>[...x.querySelectorAll('p,span,div,button')].filter(e=>e.getClientRects().length&&(e.tagName!=='DIV'||!e.children.length)).filter(e=>{const v=e.textContent.replace(/\u2060/g,'').trim();return rx?R.test(v):v===s});let L=f(r);if(!L.length)L=f(document.querySelector('#stage'));if(!L.length)return null;const e=L[nth||0].tagName?(L.filter(e=>e.closest('[data-go],[data-act]'))[nth||0]||L[0]):L[0];e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]},[re.source||re,!!re.source,nth]);
  const t={p:p,w:ms=>p.waitForTimeout(ms),ok:(v,m)=>{out.push((v?'  ○ ':'  ✕ ')+m);if(!v)bad++},
    st:()=>p.evaluate(()=>JSON.parse(JSON.stringify(PTPAY.state()))),id:()=>p.evaluate(()=>PTPAY.top().id),
    at:async(id,set)=>{if(set||!last){if(!last){await p.goto(U+'P-012.html');await p.waitForTimeout(400)}if(set)await p.evaluate(o=>{const s=PTPAY.state();Object.assign(s,o);localStorage.setItem('ptpay.state.v2',JSON.stringify(s))},set)}last=id;await p.goto(U+id+'.html');await p.waitForFunction(()=>window.PTPAY&&PTPAY.top());await p.waitForTimeout(500)},
    on:async id=>{for(let i=0;i<40;i++){if(await t.id()===id){await t.w(450);return}await t.w(100)}throw new Error(id+' 화면으로 가지 않음 (현재 '+await t.id()+', 안내 '+await t.toast()+')')},
    tap:async(re,n)=>{const q=await pt(re,n);if(!q)throw new Error('글자 없음 '+re);await t.w(60);const q2=await pt(re,n);await p.touchscreen.tap(...(q2||q));await t.w(140)},
    keys:async s=>{for(const k of s)await t.tap(k)},pin:async()=>{for(let i=0;i<6;i++){await t.tap('1')}},
    lab:async s=>{const q=await p.evaluate(s=>{const e=[...document.querySelectorAll('.pg:not(.off) [data-go="P-070"],.pg:not(.off) [aria-label]')].find(e=>e.getClientRects().length&&(e.getAttribute('data-go')==='P-070'||e.getAttribute('aria-label').includes(s)));const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]},s);await p.touchscreen.tap(...q);await t.w(150)},
    txts:()=>p.evaluate(()=>[...document.querySelectorAll('#stage .pg:not(.off) p,#stage .ov p,#stage .pg:not(.off) .fl *')].filter(e=>e.getClientRects().length&&!e.children.length).map(e=>e.textContent.replace(/\u2060/g,'').trim())),
    has:async re=>(await t.txts()).some(x=>re.test(x)),amts:async()=>(await t.txts()).filter(x=>/^[+-][\d,]+$/.test(x)),rows:async()=>(await t.amts()).length,
    toast:()=>p.evaluate(()=>(document.querySelector('.tst')||{}).textContent||''),
    sel:i=>p.evaluate(i=>{const g=[...document.querySelectorAll('.pg:not(.off) div')].filter(x=>x._seg)[i];return [...g.children].filter(c=>/28, 35, 64|255, 197, 51/.test(getComputedStyle(c).backgroundColor)).map(c=>c.textContent.replace(/\u2060/g,'').trim())[0]},i),
    fill:async(i,v)=>{await p.locator('.pg:not(.off) .fld:visible, .ov .fld:visible').nth(i).fill(v);await t.w(80)},
    agree:async()=>{await p.evaluate(()=>[...document.querySelectorAll('.pg:not(.off) [aria-label$=" 동의"][data-act]')].filter(e=>e.style.width==='40px'&&e.getAttribute('aria-checked')!=='true').forEach(e=>e.click()));await t.w(250)},
    cta:async()=>{const q=await p.evaluate(()=>{const e=[...document.querySelectorAll('.pg:not(.off) [data-go],.pg:not(.off) [data-act]')].filter(e=>e.getClientRects().length&&parseFloat(e.style.height)===48&&parseFloat(e.style.width)>200).pop();e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});await p.touchscreen.tap(...q);await t.w(200)},
    shot:async n=>{if(shots)await t.w(1500);if(shots)await p.screenshot({path:shots+'/'+k.slice(0,2)+'-'+n+'.png'})}};
  try{await F[k](t)}catch(e){out.push('  ✕ 멈춤: '+e.message.split('\n')[0]);bad++;await t.shot('멈춤').catch(()=>{})}if(errs.length){bad++;out.push('  ✕ 오류 '+[...new Set(errs)].slice(0,3).join(' / '))}await c.close();return k+'\n'+out.join('\n')}));
console.log(res.join('\n'));console.log(bad?'문제 '+bad+'건':'모두 통과');await b.close()})();
