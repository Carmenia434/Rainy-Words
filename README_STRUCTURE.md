# 파일 구조
- index.html : 마크업 + CSS/JS 로드 순서 (순서 중요: data → core → effects → bosses → perks → test → main)
- css/base.css, boss.css, screens.css
- js/data/*   : 단어·보스·능력·위협 데이터
- js/core/*   : 상태, UI, 단어, 피해, 입력, 흐름, 루프
- js/effects/*: 능력/위협 효과
- js/bosses/* : 보스별 로직
- js/perks/*  : 보스 보상
- js/test/testPanel.js : 테스트 패널 (공개 시 index.html에서 이 script 줄만 삭제)
- js/main.js  : 시작
