/* ==========================================================================
   DOM 배선 테스트
   compute() 테스트로는 잡히지 않는 render() 배선 오류(없는 id, null 접근,
   표시값 불일치)를 확인합니다. PAGE_NAME / PAGE_IDS 는 검증 스크립트가 주입합니다.
   ========================================================================== */
(function () {
  "use strict";

  var failures = [];
  var passed = 0;

  function eqText(id, expected, label) {
    var el = REG[id];
    var actual = el ? el.textContent : null;
    if (actual === expected) { passed++; }
    else { failures.push(label + " → " + id + " 실제 " + JSON.stringify(actual) + " / 기대 " + JSON.stringify(expected)); }
  }

  function has(id, label) {
    if (REG[id]) { passed++; }
    else { failures.push(label + " → 요소 없음: " + id); }
  }

  function truthy(cond, label) {
    if (cond) { passed++; } else { failures.push(label); }
  }

  // 라디오 그룹 구성 (실제 HTML에서 script로 구성되는 부분)
  if (PAGE_NAME === "loan") {
    var loanForm = REG["loan-form"];
    var rEq = new El("", "input"); rEq.value = "equal"; rEq.checked = true;
    var rPri = new El("", "input"); rPri.value = "principal";
    var rBul = new El("", "input"); rBul.value = "bullet";
    loanForm._queryMap['input[name="loan-method"]'] = [rEq, rPri, rBul];
  }
  if (PAGE_NAME === "stock") {
    var stockForm = REG["st-form"];
    var rPrice = new El("", "input"); rPrice.value = "price"; rPrice.checked = true;
    var rRate = new El("", "input"); rRate.value = "rate";
    stockForm._queryMap['input[name="st-goal-mode"]'] = [rPrice, rRate];
  }
  if (PAGE_NAME === "salary") {
    var salForm = REG["sal-form"];
    var rAnnual = new El("", "input"); rAnnual.value = "annual"; rAnnual.checked = true;
    var rMonthly = new El("", "input"); rMonthly.value = "monthly";
    salForm._queryMap['input[name="sal-mode"]'] = [rAnnual, rMonthly];
  }

  dispatch("DOMContentLoaded");

  if (PAGE_NAME === "cgt") {
    has("cgt-total", "양도세: 결과 요소");
    var form = REG["cgt-form"];
    truthy(!!form, "양도세: 폼 요소");

    // 빈 상태
    form.fire("input");
    eqText("cgt-total", "—", "양도세: 빈 입력 표시");

    REG["cgt-transfer"].value = "1500000000";
    REG["cgt-acquisition"].value = "1000000000";
    REG["cgt-expense"].value = "";
    REG["cgt-holding"].value = "10";
    REG["cgt-residence"].value = "10";
    REG["cgt-single"].checked = true;
    REG["cgt-adjusted"].checked = false;
    form.fire("input");

    eqText("cgt-total", "1,501,500", "양도세: 고가주택 총세액 표시");
    eqText("cgt-taxable-gain", "100,000,000원", "양도세: 과세대상 양도차익 표시");
    eqText("cgt-deduction", "80,000,000원", "양도세: 장특공제 표시");
    eqText("cgt-rate", "15%", "양도세: 세율 표시(과세표준 1,750만 원 구간)");
    eqText("cgt-badge", "고가주택 부분과세", "양도세: 배지 표시");
    truthy(REG["cgt-note"].children.length > 0, "양도세: 안내 문구 생성");

    // 비과세 전환
    REG["cgt-transfer"].value = "800000000";
    REG["cgt-acquisition"].value = "500000000";
    REG["cgt-expense"].value = "20000000";
    REG["cgt-holding"].value = "6";
    form.fire("input");
    eqText("cgt-total", "0", "양도세: 비과세 0원 표시");
    eqText("cgt-badge", "비과세", "양도세: 비과세 배지");
  }

  if (PAGE_NAME === "bf") {
    var bfForm = REG["bf-form"];
    truthy(!!bfForm, "복비: 폼 요소");
    eqText("bf-total", "—", "복비: 빈 입력 표시");

    REG["bf-type"].value = "sale";
    REG["bf-property"].value = "house";
    REG["bf-amount"].value = "180000000";
    bfForm.fire("input");
    eqText("bf-total", "800,000", "복비: 한도 적용 금액 표시");
    eqText("bf-cap", "800,000원 (한도 적용)", "복비: 한도 표시");
    truthy(REG["bf-compare-body"].children.length === 4, "복비: 비교표 4행 생성");

    REG["bf-type"].value = "lease";
    REG["bf-amount"].value = "300000000";
    bfForm.fire("change");
    eqText("bf-total", "900,000", "복비: 전세 3억 표시");

    REG["bf-type"].value = "monthly";
    REG["bf-amount"].value = "30000000";
    REG["bf-monthly"].value = "300000";
    bfForm.fire("change");
    eqText("bf-total", "240,000", "복비: 월세 표시");
    eqText("bf-converted", "60,000,000원", "복비: 환산 거래금액 표시");
    truthy(REG["bf-monthly-field"].hidden === false, "복비: 월세 입력란 노출");
  }

  if (PAGE_NAME === "loan") {
    var loanForm2 = REG["loan-form"];
    truthy(!!loanForm2, "대출: 폼 요소");

    REG["loan-principal"].value = "300000000";
    REG["loan-rate"].value = "4.5";
    REG["loan-term"].value = "30";
    REG["loan-term-unit"].value = "year";
    loanForm2.fire("input");
    eqText("loan-first", "1,520,056", "대출: 원리금균등 첫 달 표시");
    eqText("loan-interest", "247,220,135원", "대출: 총이자 표시");
    truthy(REG["loan-compare-body"].children.length === 3, "대출: 비교표 3행 생성");
    truthy(REG["loan-chart"].children.length === 3, "대출: 막대 그래프 3개 생성");

    var radios = loanForm2.querySelectorAll('input[name="loan-method"]');
    radios[0].checked = false;
    radios[2].checked = true;
    loanForm2.fire("change");
    eqText("loan-first", "1,125,000", "대출: 만기일시 전환 표시");
    eqText("loan-method-name", "만기일시상환", "대출: 방식 이름 표시");
  }

  if (PAGE_NAME === "stock") {
    var stForm = REG["st-form"];
    truthy(!!stForm, "평단가: 폼 요소");

    REG["st-qty"].value = "100";
    REG["st-avg"].value = "92000";
    REG["st-add-qty"].value = "50";
    REG["st-add-price"].value = "80000";
    REG["st-fee"].value = "0.2";
    REG["st-target"].value = "95000";
    stForm.fire("input");
    eqText("st-total", "88,000", "평단가: 새 평단 표시");
    eqText("st-qty-total", "150주", "평단가: 총 수량 표시");
    eqText("st-breakeven", "88,176원", "평단가: 손익분기 표시");
    eqText("st-profit", "+1,021,500원", "평단가: 손익 표시");
    eqText("st-return", "+7.74%", "평단가: 수익률 표시");
    truthy(REG["st-scenario-body"].children.length === 5, "평단가: 시나리오 5행 생성");

    // 목표 수익률 방식
    var modes = stForm.querySelectorAll('input[name="st-goal-mode"]');
    modes[0].checked = false;
    modes[1].checked = true;
    REG["st-target-rate"].value = "10";
    stForm.fire("change");
    eqText("st-target-price", "96,994원", "평단가: 목표 수익률 방식 표시");
    truthy(REG["st-target-field"].hidden === true, "평단가: 목표가 입력란 숨김");
  }

  if (PAGE_NAME === "salary") {
    var salForm2 = REG["sal-form"];
    truthy(!!salForm2, "실수령액: 폼 요소");

    REG["sal-amount"].value = "50000000";
    REG["sal-nontax"].value = "200,000";
    REG["sal-family"].value = "1";
    REG["sal-children"].value = "0";
    salForm2.fire("input");
    eqText("sal-net", "3,527,633", "실수령액: 월 실수령 표시");
    eqText("sal-pension", "188,416원", "실수령액: 국민연금 표시");
    eqText("sal-health", "142,601원", "실수령액: 건강보험 표시");
    eqText("sal-deduction", "639,034원", "실수령액: 총 공제 표시");
    eqText("sal-gross", "4,166,667원", "실수령액: 월 세전 표시");

    // 월급 입력 모드
    var modes2 = salForm2.querySelectorAll('input[name="sal-mode"]');
    modes2[0].checked = false;
    modes2[1].checked = true;
    REG["sal-amount"].value = "3000000";
    salForm2.fire("change");
    eqText("sal-gross", "3,000,000원", "실수령액: 월급 입력 모드 표시");
    eqText("sal-amount-label", "월 급여(세전)", "실수령액: 라벨 전환");
  }

  if (PAGE_NAME === "sev") {
    var sevForm = REG["sev-form"];
    truthy(!!sevForm, "퇴직금: 폼 요소");

    // 빈 상태 (입사일·퇴사일 모두 비어 있음)
    eqText("sev-total", "—", "퇴직금: 빈 입력 표시");
    eqText("sev-badge", "입력 대기", "퇴직금: 빈 입력 배지");
    eqText("sev-days", "—", "퇴직금: 빈 입력 재직일수");

    REG["sev-start"].value = "2016-01-01";
    REG["sev-end"].value = "2026-12-31";
    REG["sev-pay"].value = "12,000,000";
    REG["sev-bonus"].value = "4,000,000";
    REG["sev-leave"].value = "";
    sevForm.fire("input");

    eqText("sev-total", "46,665,276", "퇴직금: 세전 퇴직금 표시");
    eqText("sev-days", "4,018일", "퇴직금: 재직일수 표시");
    eqText("sev-years", "11.01년", "퇴직금: 근속연수 표시");
    eqText("sev-tax-years", "11년", "퇴직금: 세금용 근속연수 표시");
    eqText("sev-period-days", "92일", "퇴직금: 3개월 산정기간 표시");
    eqText("sev-basis", "13,000,000원", "퇴직금: 3개월 임금총액 표시");
    eqText("sev-daily", "141,304원", "퇴직금: 1일 평균임금 표시");
    eqText("sev-service-deduction", "17,500,000원", "퇴직금: 근속연수공제 표시");
    eqText("sev-converted", "31,816,664원", "퇴직금: 환산급여 표시");
    eqText("sev-converted-deduction", "22,289,998원", "퇴직금: 환산급여공제 표시");
    eqText("sev-tax-base", "9,526,666원", "퇴직금: 과세표준 표시");
    eqText("sev-tax", "523,966원", "퇴직금: 퇴직소득세 표시");
    eqText("sev-local", "52,396원", "퇴직금: 지방소득세 표시");
    eqText("sev-tax-total", "576,362원", "퇴직금: 세금 합계 표시");
    eqText("sev-net", "46,088,914원", "퇴직금: 세후 실수령 표시");
    eqText("sev-rate", "1.24%", "퇴직금: 실효세율 표시");
    eqText("sev-badge", "퇴직소득세 반영", "퇴직금: 세금 반영 배지");
    truthy(REG["sev-total-sub"].textContent.indexOf("1일 평균임금") === 0, "퇴직금: 요약 문구 생성");
    truthy(REG["sev-note"].children.length > 0, "퇴직금: 안내 문구 생성");

    // 1년 미만 근속
    REG["sev-start"].value = "2025-06-01";
    REG["sev-end"].value = "2026-01-31";
    REG["sev-pay"].value = "9,000,000";
    REG["sev-bonus"].value = "";
    sevForm.fire("change");
    eqText("sev-total", "0", "퇴직금: 1년 미만 0원 표시");
    eqText("sev-days", "245일", "퇴직금: 245일 재직 표시");
    eqText("sev-badge", "1년 미만", "퇴직금: 1년 미만 배지");
  }

  if (PAGE_NAME === "sub") {
    var subForm = REG["sub-form"];
    truthy(!!subForm, "청약: 폼 요소");

    // 빈 상태 — 부양가족 0명 5점만 남습니다.
    eqText("sub-total", "5", "청약: 빈 입력 5점 표시");
    eqText("sub-badge", "전략 필요", "청약: 빈 입력 배지");
    eqText("sub-bond", "0점", "청약: 통장 미가입 0점 표시");

    REG["sub-no-house-years"].value = "7";
    REG["sub-no-house-months"].value = "6";
    REG["sub-dependents"].value = "3";
    REG["sub-bond-years"].value = "10";
    REG["sub-bond-months"].value = "3";
    REG["sub-spouse-years"].value = "2";
    REG["sub-spouse-months"].value = "0";
    subForm.fire("input");

    eqText("sub-total", "51", "청약: 총점 51점 표시");
    eqText("sub-no-house", "16점", "청약: 무주택 점수 표시");
    eqText("sub-no-house-label", "7년 6개월", "청약: 무주택 기간 표시");
    eqText("sub-dependent", "20점", "청약: 부양가족 점수 표시");
    eqText("sub-dependent-label", "3명", "청약: 부양가족 수 표시");
    eqText("sub-bond", "12점", "청약: 통장 점수 표시");
    eqText("sub-bond-label", "10년 3개월", "청약: 통장 기간 표시");
    eqText("sub-spouse", "+3점", "청약: 배우자 합산 표시");
    eqText("sub-bond-total", "15점", "청약: 통장 합계 표시");
    eqText("sub-percent", "60.7%", "청약: 만점 대비 표시");
    eqText("sub-grade", "도전권", "청약: 구간 표시");
    eqText("sub-badge", "전략 필요", "청약: 배지 표시(51점)");
    eqText("sub-total-sub", "무주택 16점 + 부양가족 20점 + 통장 15점 (84점 만점)", "청약: 항목 합산 문구");
    truthy(REG["sub-bar-no-house"].style.width === "50.0%", "청약: 무주택 막대 50%");
    truthy(REG["sub-bar-dependent"].style.width === "57.1%", "청약: 부양가족 막대 57.1%");
    truthy(REG["sub-bar-bond"].style.width === "88.2%", "청약: 통장 막대 88.2%");
    truthy(REG["sub-advice"].textContent.indexOf("50점대") !== -1, "청약: 구간 조언 문구");
    truthy(REG["sub-note"].children.length > 0, "청약: 안내 문구 생성");

    // 만점 조합
    REG["sub-no-house-years"].value = "20";
    REG["sub-no-house-months"].value = "0";
    REG["sub-dependents"].value = "6";
    REG["sub-bond-years"].value = "20";
    REG["sub-spouse-years"].value = "5";
    subForm.fire("change");
    eqText("sub-total", "84", "청약: 만점 84점 표시");
    eqText("sub-bond-total", "17점", "청약: 통장 17점 상한 표시");
    eqText("sub-badge", "경쟁권 이상", "청약: 배지 표시(84점)");
    eqText("sub-grade", "상위권", "청약: 구간 표시(84점)");
    truthy(REG["sub-bar-bond"].style.width === "100.0%", "청약: 통장 막대 100%");
  }

  if (PAGE_NAME === "acq") {
    var acqForm = REG["acq-form"];
    truthy(!!acqForm, "취득세: 폼 요소");

    // 빈 상태
    eqText("acq-total", "—", "취득세: 빈 입력 표시");
    eqText("acq-badge", "입력 대기", "취득세: 빈 입력 배지");

    REG["acq-price"].value = "700,000,000";
    REG["acq-houses"].value = "1";
    REG["acq-area"].value = "over";
    REG["acq-adjusted"].checked = false;
    REG["acq-first"].checked = false;
    acqForm.fire("input");

    eqText("acq-total", "14,233,332", "취득세: 7억 총세액 표시");
    eqText("acq-rate", "1.67%", "취득세: 선형세율 표시");
    eqText("acq-rate-label", "1주택 1.67%", "취득세: 세율 구간 이름");
    eqText("acq-tax", "11,666,666원", "취득세: 취득세 표시");
    eqText("acq-edu-rate", "0.17%", "취득세: 지방교육세율 표시");
    eqText("acq-edu", "1,166,666원", "취득세: 지방교육세 표시");
    eqText("acq-rural-rate", "0.2%", "취득세: 농특세율 표시");
    eqText("acq-rural", "1,400,000원", "취득세: 농특세 표시");
    eqText("acq-exemption", "0원", "취득세: 감면 없음 표시");
    eqText("acq-net", "11,666,666원", "취득세: 감면 후 취득세 표시");
    eqText("acq-effective", "2.03%", "취득세: 실효세율 표시");
    eqText("acq-badge", "일반세율", "취득세: 일반세율 배지");
    truthy(REG["acq-total-sub"].textContent.indexOf("취득가액 700,000,000원") === 0, "취득세: 계산 근거 문구");
    truthy(REG["acq-note"].children.length > 0, "취득세: 안내 문구 생성");

    // 2주택 조정대상지역 중과
    REG["acq-price"].value = "1,000,000,000";
    REG["acq-houses"].value = "2";
    REG["acq-adjusted"].checked = true;
    REG["acq-area"].value = "over";
    acqForm.fire("change");
    eqText("acq-total", "90,000,000", "취득세: 2주택 조정 합계 표시");
    eqText("acq-rate", "8%", "취득세: 중과세율 표시");
    eqText("acq-rate-label", "2주택 조정대상지역 8%", "취득세: 중과 구간 이름");
    eqText("acq-badge", "다주택 중과", "취득세: 중과 배지");

    // 생애최초 · 85㎡ 이하
    REG["acq-price"].value = "500,000,000";
    REG["acq-houses"].value = "1";
    REG["acq-adjusted"].checked = false;
    REG["acq-area"].value = "under";
    REG["acq-first"].checked = true;
    acqForm.fire("change");
    eqText("acq-total", "3,500,000", "취득세: 생애최초 합계 표시");
    eqText("acq-exemption", "−2,000,000원", "취득세: 생애최초 감면 표시");
    eqText("acq-rural-rate", "해당 없음", "취득세: 85㎡ 이하 농특세 없음");
    eqText("acq-badge", "생애최초 감면", "취득세: 생애최초 배지");
    eqText("acq-effective", "0.70%", "취득세: 생애최초 실효세율 표시");
  }

  if (PAGE_NAME === "jr") {
    var jrForm = REG["jr-form"];
    truthy(!!jrForm, "전월세: 폼 요소");

    // 빈 상태
    eqText("jr-total", "—", "전월세: 빈 입력 표시");
    eqText("jr-badge", "입력 대기", "전월세: 빈 입력 배지");

    REG["jr-base"].value = "3.25";
    REG["jr-rate"].value = "5.25";
    jrForm.fire("input");
    eqText("jr-cap", "5.25% (기준금리 3.25% + 2%p)", "전월세: 법정 상한 표시");

    REG["jr-mode"].value = "toMonthly";
    REG["jr-deposit"].value = "500000000";
    REG["jr-new-deposit"].value = "300000000";
    REG["jr-base"].value = "3.25";
    REG["jr-rate"].value = "5.25";
    jrForm.fire("input");

    eqText("jr-total", "875,000", "전월세: 적정 월세 표시");
    eqText("jr-total-unit", "원 / 월", "전월세: 금액 단위 표시");
    eqText("jr-switched", "200,000,000원", "전월세: 전환금액 표시");
    eqText("jr-cap-monthly", "875,000원 / 월", "전월세: 상한 월세 표시");
    eqText("jr-annual", "10,500,000원 (연)", "전월세: 연간 금액 표시");
    eqText("jr-badge", "법정 상한 내", "전월세: 상한 이내 배지");
    truthy(REG["jr-monthly-field"].hidden === true, "전월세: 월세 입력란 숨김(전세→월세)");
    truthy(REG["jr-table-body"].children.length === 5, "전월세: 전환율별 표 5행 생성");
    truthy(REG["jr-compare-body"].children.length === 2, "전월세: 상한 비교표 2행 생성");
    truthy(REG["jr-note"].children.length > 0, "전월세: 안내 문구 생성");

    // 상한 초과
    REG["jr-rate"].value = "6";
    jrForm.fire("change");
    eqText("jr-total", "1,000,000", "전월세: 6% 적용 월세 표시");
    eqText("jr-badge", "법정 상한 초과", "전월세: 상한 초과 배지");

    // 월세 → 전세
    REG["jr-mode"].value = "toJeonse";
    REG["jr-rate"].value = "5.25";
    REG["jr-monthly"].value = "800000";
    jrForm.fire("change");
    eqText("jr-total", "182,857,143", "전월세: 환산 보증금 표시");
    eqText("jr-total-unit", "원 (환산 보증금)", "전월세: 환산 보증금 단위");
    truthy(REG["jr-monthly-field"].hidden === false, "전월세: 월세 입력란 노출(월세→전세)");
    eqText("jr-badge", "법정 상한 내", "전월세: 월세→전세 상한 이내");
  }

  if (PAGE_NAME === "gt") {
    var gtForm = REG["gt-form"];
    truthy(!!gtForm, "증여세: 폼 요소");

    // 빈 상태
    eqText("gt-total", "—", "증여세: 빈 입력 표시");
    eqText("gt-badge", "입력 대기", "증여세: 빈 입력 배지");
    eqText("gt-limit", "50,000,000원", "증여세: 공제 한도 표시(부모)");

    REG["gt-relation"].value = "parent";
    REG["gt-amount"].value = "100000000";
    REG["gt-prior"].value = "";
    REG["gt-prior-tax"].value = "";
    REG["gt-minor"].checked = false;
    REG["gt-marriage"].checked = false;
    REG["gt-filing"].checked = true;
    gtForm.fire("input");

    eqText("gt-total", "4,850,000", "증여세: 납부세액 표시");
    eqText("gt-deduction", "50,000,000원", "증여세: 공제액 표시");
    eqText("gt-tax-base", "50,000,000원", "증여세: 과세표준 표시");
    eqText("gt-rate", "10% (누진공제 0원)", "증여세: 세율·누진공제 표시");
    eqText("gt-calc-tax", "5,000,000원", "증여세: 산출세액 표시");
    eqText("gt-credit", "150,000원", "증여세: 신고공제 표시");
    eqText("gt-effective", "4.85%", "증여세: 실효세율 표시");
    eqText("gt-badge", "과세 대상", "증여세: 과세 대상 배지");
    truthy(REG["gt-steps-body"].children.length === 9, "증여세: 계산 과정 9행 생성");
    truthy(REG["gt-compare-body"].children.length === 5, "증여세: 구간별 비교 5행 생성");

    // 혼인 공제
    REG["gt-amount"].value = "150000000";
    REG["gt-marriage"].checked = true;
    gtForm.fire("change");
    eqText("gt-total", "0", "증여세: 혼인공제 세액 0원 표시");
    eqText("gt-badge", "공제 한도 이내", "증여세: 공제 한도 이내 배지");
    eqText("gt-limit", "50,000,000원 + 혼인·출산 1억", "증여세: 공제 한도에 혼인공제 표시");

    // 세대생략 할증
    REG["gt-relation"].value = "grandparent";
    REG["gt-marriage"].checked = false;
    REG["gt-minor"].checked = true;
    REG["gt-amount"].value = "500000000";
    gtForm.fire("change");
    eqText("gt-total", "108,446,000", "증여세: 세대생략 총세액 표시");
    eqText("gt-surcharge", "25,800,000원 (30%)", "증여세: 할증 표시");
    eqText("gt-badge", "세대생략 할증", "증여세: 세대생략 배지");
  }

  return JSON.stringify({ page: PAGE_NAME, total: passed + failures.length, passed: passed, failures: failures });
})();
