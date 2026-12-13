# 계산키트 (GyesanKit)

생활·금융·부동산·주식 계산기 **10종**과 심층 가이드 **16편**, 모두 **32개 페이지**로 구성한 **정적 멀티페이지 사이트**입니다.
빌드 도구 없이 HTML/CSS/JS만으로 동작하며, Cloudflare Pages · Vercel · GitHub Pages · Netlify 어디에나 그대로 올릴 수 있습니다.

---

## 1. 폴더 구조

```
asas907595-jpg.github.io/
├── index.html                        메인 허브 (계산기 카드, 소개, FAQ, 사이트 소식)
├── about.html                        사이트 소개 (계산 기준·검증·편집 원칙)
├── contact.html                      문의 (메일 앱 연동 폼, 서버 저장 없음)
├── privacy.html                      개인정보처리방침 (AdSense 제3자 쿠키 조항 포함)
├── terms.html                        이용약관 (계산 결과 참고용·면책)
├── 404.html                          없는 페이지 안내
├── calculators/
│   ├── capital-gains-tax.html        부동산 양도소득세 계산기
│   ├── acquisition-tax.html          주택 취득세 계산기
│   ├── brokerage-fee.html            부동산 중개보수(복비) 계산기
│   ├── loan-interest.html            대출 이자 & 상환방식 비교 계산기
│   ├── stock-averaging.html          주식 물타기(평단가) & 목표 수익률 계산기
│   ├── salary-net.html               연봉 실수령액 계산기
│   ├── severance-pay.html            퇴직금 계산기
│   ├── subscription-score.html       청약가점 계산기
│   ├── jeonse-monthly-rent.html      전월세 전환율·적정 월세 계산기
│   └── gift-tax.html                 증여세 계산기
├── guides/
│   ├── index.html                    가이드 허브 (16편)
│   ├── capital-gains-tax-2026.html   1세대 1주택 비과세와 일시적 2주택
│   ├── loan-repayment-comparison.html 상환방식별 총이자 비교
│   ├── severance-and-irp-tax.html    퇴직금과 IRP 세금
│   ├── salary-2026-deductions.html   4대보험과 연봉별 실수령액
│   ├── subscription-strategy-2026.html 청약가점 84점 전략
│   ├── dsr-stress-loan-limit.html    2026년 스트레스 DSR과 대출 한도
│   ├── acquisition-tax-exemption-2026.html 생애최초 취득세 감면
│   ├── brokerage-fee-negotiation-guide.html 중개보수 상한요율과 협의
│   ├── stock-averaging-and-tax-2026.html 물타기 손익분기와 거래세
│   ├── year-end-tax-settlement-2026.html 연말정산 환급 구조
│   ├── jeonse-vs-monthly-rent-2026.html 전월세 전환율과 보증금·월세 유불리
│   ├── gift-tax-exemption-2026.html  증여세 면제한도와 혼인·출산 공제
│   ├── comprehensive-real-estate-tax-2026.html 종합부동산세 기준
│   ├── youth-housing-dream-loan-2026.html 청년주택드림 통장과 대출
│   ├── isa-account-tax-benefit-2026.html ISA 계좌 절세 구조
│   └── housing-lease-report-2026.html 전월세 신고제
├── css/
│   └── style.css                     공통 스타일 (모바일 우선 반응형)
├── js/
│   ├── common.js                     네비 토글·숫자 포맷·콤마 입력·한글 금액 보조 표시·빠른 금액 버튼·링크 복사·토스트
│   ├── calc-capital-gains.js         양도세 계산 로직 (CalcCGT.compute)
│   ├── calc-brokerage.js             중개보수 계산 로직 (CalcBrokerage.compute)
│   ├── calc-loan.js                  대출 계산 로직 (CalcLoan.compute)
│   ├── calc-stock.js                 평단가 계산 로직 (CalcStock.compute)
│   ├── calc-salary.js                실수령액 계산 로직 (CalcSalary.compute)
│   ├── calc-severance.js             퇴직금 계산 로직 (CalcSeverance.compute)
│   ├── calc-subscription.js          청약가점 계산 로직 (CalcSubscription.compute)
│   ├── calc-acquisition.js           취득세 계산 로직 (CalcAcquisition.compute)
│   ├── calc-jeonse.js                전월세 전환율 계산 로직 (CalcJeonse.compute)
│   └── calc-gift.js                  증여세 계산 로직 (CalcGift.compute)
├── assets/
│   └── favicon.svg
├── og-image.png                      소셜 공유 이미지 (1200x630, og:image)
├── scripts/
│   ├── verify_site.py                구조·링크·메타·계산 로직 검증 스크립트
│   ├── make_og_image.py              og-image.png 생성 스크립트 (PIL)
│   ├── test_calculators.js           계산 로직 단위 테스트 (dukpy/JS 엔진에서 실행)
│   ├── test_dom.js                   화면 배선(DOM) 테스트
│   ├── test_ui.js                    금액 보조 표시·빠른 버튼·기본값 테스트
│   └── dom_stub.js                   DOM 테스트용 최소 스텁
├── sitemap.xml
├── robots.txt
├── ads.txt                           AdSense 게시자 ID 자리 (주석 처리)
└── README.md
```

---

## 2. 로컬에서 확인하기

`file://`로 열어도 계산은 동작하지만, 링크 복사·쿼리 유지 기능은 서버에서 여는 편이 정확합니다.

```bash
cd asas907595-jpg.github.io
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

Node.js가 있다면:

```bash
npx serve .
```

---

## 3. 무료 배포

### Cloudflare Pages (권장)
1. GitHub에 이 폴더를 푸시합니다.
2. Cloudflare 대시보드 → Workers & Pages → Create → Pages → **Connect to Git**.
3. Build command는 비워 두고, **Build output directory** 를 저장소 루트로 지정합니다.
4. 배포 후 `https://프로젝트명.pages.dev` 주소가 생성됩니다. 커스텀 도메인은 Pages → Custom domains에서 연결합니다.

### Vercel
1. `vercel` CLI 실행 또는 대시보드에서 저장소 Import.
2. Framework Preset: **Other**, Build Command: 없음, Output Directory: 프로젝트 루트.
3. 도메인 연결은 Settings → Domains.

### GitHub Pages (현재 배포 중)
- 저장소: `asas907595-jpg/asas907595-jpg.github.io` (유저 사이트, 루트 도메인)
- 배포 주소: **https://asas907595-jpg.github.io/**
- `main` 브랜치 루트에 파일이 있으므로 푸시하면 GitHub Pages가 자동으로 반영합니다.
  (Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / `/ (root)`)
- 유저 사이트는 하위 경로가 없으므로 `BASE_PATH`가 비어 있습니다. 다른 저장소에 하위 경로로 올릴 때는
  `scripts/verify_site.py`의 `BASE_URL`·`BASE_PATH`와 canonical/og:url, sitemap, robots를 함께 맞추세요.

### Netlify
- 폴더를 드래그 앤 드롭하면 즉시 배포됩니다.

---

## 4. 도메인·연락처 바꾸기

현재 배포 도메인은 `https://asas907595-jpg.github.io`(GitHub Pages 루트)이며, 다음 위치에 반영되어 있습니다.
커스텀 도메인으로 옮길 때는 아래를 일괄 치환합니다.

```bash
# 예: asas907595-jpg.github.io → 내도메인.com
grep -rl "asas907595-jpg.github.io" . --exclude-dir=.git | xargs sed -i 's/asas907595-jpg\.github\.io/내도메인.com/g'
```

`scripts/verify_site.py`의 `BASE_URL`(과 필요하면 `BASE_PATH`)도 같은 값으로 바꾼 뒤
`python3 scripts/verify_site.py --run-js`로 검증하세요.

바꿔야 하는 항목:

| 항목 | 위치 |
| --- | --- |
| canonical, og:url | 모든 HTML의 `<head>` |
| sitemap.xml의 `<loc>` | `sitemap.xml` |
| robots.txt의 `Sitemap:` | `robots.txt` |
| 문의 이메일 (현재 `asas907595@gmail.com`) | HTML 전체, about/contact/privacy, footer |

- **문의 이메일**은 실제로 수신 가능한 주소로 바꿔야 합니다. AdSense 심사에서 연락 수단이 확인됩니다.
- 도메인 없이 `*.pages.dev` 주소만 쓸 경우 canonical을 해당 주소로 바꾸거나, 중복 색인 방지를 위해 canonical 태그를 제거하세요.

---

## 5. Google AdSense 신청 체크리스트

1. **사이트 배포 및 도메인 연결** — HTTPS로 접속되는지 확인.
2. **필수 페이지 확인** — 소개(about), 문의(contact), 개인정보처리방침(privacy), 이용약관(terms) 모두 공개 상태여야 합니다.
3. **검색엔진 색인** — Google Search Console에 도메인 등록 → `sitemap.xml` 제출 → 색인 생성 요청.
4. **AdSense 가입** — adsense.google.com에서 사이트 URL 등록. 심사는 보통 며칠~2주 걸립니다.
5. **소유권 확인 코드 삽입** — AdSense가 주는 `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXX" crossorigin="anonymous"></script>`를 모든 페이지 `<head>`에 넣습니다. 또는 `ads.txt` 방식으로 확인.
6. **ads.txt 활성화** — 게시자 ID를 확인해 `ads.txt`의 주석을 풀고 `pub-0000000000000000`을 실제 ID로 교체합니다.
7. **광고 단위 삽입** — 빈 광고 자리 표시(`.ad-slot`)는 모두 제거했습니다. 광고를 넣을 위치(예: 계산기 패널 아래, 본문 중간)에 아래 형태로 직접 넣습니다.

```html
<!-- 광고 영역 예시: data-ad-slot 값은 AdSense에서 생성한 광고 단위 ID -->
<ins class="adsbygoogle"
     style="display:block"
     data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
     data-ad-slot="1234567890"
     data-ad-format="auto"
     data-full-width-responsive="true"></ins>
<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
```

8. **필수 정책 페이지 최신화** — 광고·쿠키 조항은 privacy.html에 이미 포함되어 있습니다. Google Analytics를 추가하면 해당 내용도 방침에 적어야 합니다.
9. **EEA·영국·스위스 이용자** — 맞춤 광고를 위해 Google 인증 CMP(동의 관리 플랫폼)가 필요합니다. AdSense → 개인정보 보호 및 메시지에서 메시지를 설정하세요.
10. **콘텐츠 정책** — 계산기만 있고 설명이 없는 페이지는 '가치가 낮은 콘텐츠'로 반려될 수 있습니다. 각 계산기 페이지의 본문(계산 원리·표·FAQ)을 유지하고, 새 계산기를 추가할 때도 같은 분량의 설명을 함께 작성하세요.

---

## 6. 계산 로직 메모 (2026년 12월 기준)

### 양도소득세 (`calc-capital-gains.js`)
- 기본세율 8단계(6~45%) + 누진공제, 지방소득세 10%.
- 1세대 1주택: 보유 2년 이상(+취득 당시 조정대상지역이면 거주 2년) & 양도가 12억 이하 → 비과세.
- 양도가 12억 초과 시 `과세대상 양도차익 = 양도차익 × (양도가 − 12억) ÷ 양도가`.
- 장특공제: 일반 3년 이상 연 2%·최대 30% / 1세대 1주택 3년 이상 보유 연 4% + 거주 연 4%·최대 80%.
- 조정대상지역 다주택(2026-05-10 이후): 2주택 +20%p, 3주택 이상 +30%p, 장특공제 배제.
- 보유 2년 미만 주택은 70%(1년 미만)·60%(2년 미만)와 중과세율 중 큰 세액.
- 기본공제 250만 원.

### 중개보수 (`calc-brokerage.js`)
- 주택 매매/임대차 상한요율·한도액: 공인중개사법 시행규칙 별표 1.
- 오피스텔(전용 85㎡ 이하·시설 요건): 매매 0.5%, 임대차 0.4% (별표 2).
- 그 밖의 상가·토지 등: 0.9% 이내 협의.
- 월세 환산: 보증금 + 월세×100, 5천만 원 미만이면 보증금 + 월세×70.

### 대출 이자 (`calc-loan.js`)
- 월이율 = 연이율 ÷ 12, 월 단위 시뮬레이션.
- 원리금균등 `P·i/(1−(1+i)^−n)`, 원금균등 `P/n + 잔액·i`, 만기일시 `P·i` + 만기 원금.

### 실수령액 (`calc-salary.js`)
- 2026년: 국민연금 4.75%(기준소득월액 41만~659만), 건강보험 3.595%, 장기요양 건강보험료의 13.14%, 고용보험 0.9%.
- 소득세: 근로소득공제 → 기본공제(150만×인원) + 연금보험료공제 → 기본세율 → 근로소득세액공제·자녀세액공제·표준세액공제(7만) → 12로 나눔. **간이세액 근사치**입니다.

### 평단가 (`calc-stock.js`)
- 새 평단 = (기존 수량×평단 + 추가 수량×가격) ÷ 총 수량.
- 손익분기 = 새 평단 ÷ (1 − 매도 비용률). 목표 수익률은 비용 차감 후 실현 기준.

### 전월세 전환율 (`calc-jeonse.js`)
- 법정 상한 = min(연 10%, 한국은행 기준금리 + 연 2%p). 2026-11-26 기준금리 3.25% → 5.25%.
- 전세 → 월세: (전세보증금 − 남기는 보증금) × 전환율 ÷ 12.
- 월세 → 전세: 월세 × 12 ÷ 전환율 (이 방향은 법정 상한 없음).
- 기준금리·전환율을 입력하면 상한 초과 여부를 판정하고 전환율별 금액표를 만듭니다.

### 증여세 (`calc-gift.js`)
- 증여재산공제 10년 누계: 배우자 6억, 직계존속 5천만(미성년 2천만), 직계비속 5천만, 기타친족 1천만.
- 혼인·출산 공제 1억 별도(직계존속에게서 받을 때), 10년 합산은 1천만 원 이상일 때.
- 세율 10~50% + 누진공제, 과세최저한 50만 원, 세대생략 할증 30%(미성년 20억 초과 40%).
- 신고세액공제 3%(산출세액+할증), 합산 시 기납부세액 공제.

### 요율이 바뀌면
국민연금·건강보험 요율은 매년 1월, 중개보수·양도세·증여세는 법령 개정 시, 전월세 전환율 상한은 한국은행 기준금리 결정 시 바뀝니다.
`js/calc-*.js` 상단의 상수와 각 페이지의 요율표·기준일을 함께 수정한 뒤, 아래 테스트를 다시 실행하세요.

---

## 7. 검증 스크립트

```bash
# 1) 구조·링크·메타·ID 검사 (외부 패키지 불필요)
python3 scripts/verify_site.py

# 2) 계산 로직 단위 테스트 (dukpy 설치 필요: pip install dukpy)
python3 scripts/verify_site.py --run-js
```

검증 항목:
- 필수 파일 존재 여부(og-image.png 포함)·og-image 크기(1200x630)
- HTML의 title·description·canonical·h1·lang·viewport
- 모든 내부 링크·이미지·스크립트 경로가 실제 파일로 연결되는지
- 중복 id, JS가 참조하는 id가 HTML에 존재하는지
- JSON-LD 파싱
- og:image·twitter:image·twitter:card 전 페이지 적용, 문의 메일 오타 0건
- 금액·숫자 입력칸의 `inputmode` 누락 0건, 빈 광고 자리 표시 0건, AdSense 스크립트 유지
- 계산기 페이지의 예시 기본값(data-default) 존재 여부
- 계산 로직 기대값 대조(양도세·중개보수·대출·평단가·실수령액·퇴직금·청약가점·취득세·전월세 전환율·증여세)
- 화면 배선(DOM) 테스트: 각 계산기 페이지의 요소 id와 render() 연결 확인
- 입력 편의 테스트: 한글 금액 보조 표시, 빠른 금액 버튼, 예시 기본값이 첫 화면에 적용되는지
- 첫 화면 테스트: 페이지를 처음 열었을 때 바로 계산 결과(숫자)가 표시되는지
- 빈 입력·0원·음수·매우 큰 값에서 NaN이 나오지 않는지

---

## 8. 라이선스·주의

- 콘텐츠와 계산 로직은 사이트 운영자에게 있습니다. 법령·고시 원문은 해당 기관의 이용 조건을 따릅니다.
- 모든 계산 결과는 **참고용**이며 세무·법률·투자 자문이 아닙니다. 실제 신고·계약 전 공식 창구 확인이 필요합니다.
- 광고 코드(AdSense) 삽입 전에는 광고가 뜨지 않습니다. 빈 회색 박스로 보이던 `.ad-slot` placeholder는 제거했고, `<head>`의 AdSense 스크립트는 그대로 유지되어 있습니다.

## 9. 소셜 공유 이미지

`og-image.png`(1200x630)는 `scripts/make_og_image.py`로 다시 만들 수 있습니다. 모든 페이지 `<head>`의 `og:image`·`twitter:image`가 이 파일을 가리킵니다(404.html 제외).

```bash
python3 scripts/make_og_image.py   # Pillow 필요
```
