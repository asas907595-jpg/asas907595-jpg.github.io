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

  return JSON.stringify({ page: PAGE_NAME, total: passed + failures.length, passed: passed, failures: failures });
})();
