# PTPAY

Promise + Trust. 약속과 기록을 지키는 금융 서비스의 모바일 웹입니다.

- 디자인: Figma `금융모바일` 파일 (❖ Design All — 모바일, ❖ PC Design — PC 소개 페이지)
- 배포: Vercel (main 브랜치에 올리면 자동 배포)

## 구조

```
index.html   시작 주소 → app/P-001 (스플래시)로 이동
app/         모바일 화면 169쪽 (P-001 ~ P-169), base.css, nav.js
i/           화면에 쓰인 이미지 (Figma에서 내보냄)
s/           아이콘 SVG (Figma에서 내보냄)
assets/      글꼴 등 공통 파일
tools/       Figma 화면을 HTML로 옮길 때 쓴 스크립트
vercel.json  배포 설정
```

## 진행 상태

- [x] 저장소·배포 세팅
- [x] 모바일 화면 169쪽 — Figma v2 화면을 그대로 옮기고 프로토타입의 화면 이동을 연결
- [ ] 입력·계산 등 실제 동작 (현재는 화면 이동만 됨)
- [ ] PC 소개 페이지
