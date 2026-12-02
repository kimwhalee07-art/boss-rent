# 상가 임대료·권리금 계산기 (rent.bossmargin.kr)

상가 보증금·월 임대료·관리비·권리금·시설비와 월 매출·원가율·인건비·기타 고정비를 입력해
**권리금 회수기간**, **업종별 적정 임대료율 판정**, **총 투자 회수기간**, **손익분기 매출**,
**연 임대료 상승 5년 시나리오**를 계산하는 무료 웹 계산기.

- 라이브: https://rent.bossmargin.kr/
- 보스마진 패밀리: [사장님 순수익 계산기](https://bossmargin.kr/) ·
  [알바 실부담금 계산기](https://alba.bossmargin.kr/) ·
  [소상공인 대출 이자 계산기](https://loan.bossmargin.kr/)
- 정적 사이트(HTML/CSS/Vanilla JS) · Cloudflare Pages 배포
- 입력값은 브라우저 localStorage에만 저장되며 서버로 전송되지 않습니다.
- 수익 링크 자리는 애드센스 승인 전까지 비워 둡니다(가짜 링크 금지).

## 구조
```
index.html            계산기 + 실전 가이드 + FAQ
about/privacy/terms/contact.html   정보 페이지 (생성: work/docsgen/build_docs.py)
css/style.css, css/doc.css
js/calculator.js      계산 엔진 (DOM 비의존)
js/app.js             UI 컨트롤러
sitemap.xml, robots.txt
```

## 계산 기준
- 권리금 회수기간 = 권리금 ÷ 월 순수익
- 적정 임대료율 = 월 임대료 ÷ 월 매출 (음식점 8~12%, 카페·서비스 10~15%, 소매 5~10%)
- 손익분기 매출 = 고정비 합계 ÷ (1 − 원가율)
- 보증금 환산 = 보증금 ÷ 월 임대료
