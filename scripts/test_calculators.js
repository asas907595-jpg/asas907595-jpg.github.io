/* ==========================================================================
   계산 로직 단위 테스트
   실행: python3 scripts/verify_site.py --run-js   (dukpy 필요)
   각 계산기 JS의 compute()를 실제로 호출해 기대값과 대조합니다.
   ========================================================================== */
(function () {
  "use strict";

  var failures = [];
  var passed = 0;

  function ok(cond, label, actual, expected) {
    if (cond) {
      passed++;
    } else {
      failures.push(label + " → 실제 " + JSON.stringify(actual) + " / 기대 " + JSON.stringify(expected));
    }
  }

  function eq(actual, expected, label) {
    ok(actual === expected, label, actual, expected);
  }

  function near(actual, expected, tol, label) {
    ok(typeof actual === "number" && isFinite(actual) && Math.abs(actual - expected) <= tol,
      label, actual, expected);
  }

  function notNaN(obj, label) {
    var bad = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (typeof v === "number" && !isFinite(v)) bad.push(k);
    });
    ok(bad.length === 0, label + " (NaN/Infinity 없음)", bad, []);
  }

  /* ---------------- 양도소득세 ---------------- */

  var cgt = window.CalcCGT;

  var caseExempt = cgt.compute({
    transferPrice: 800000000, acquisitionPrice: 500000000, expenses: 20000000,
    holdingYears: 6, residenceYears: 6, isSingleHome: true, isAdjusted: false, houses: 1
  });
  eq(caseExempt.exempt, true, "양도세: 1세대 1주택 12억 이하 비과세");
  eq(caseExempt.totalTax, 0, "양도세: 비과세 세액 0원");
  notNaN(caseExempt, "양도세 비과세");

  var caseHigh = cgt.compute({
    transferPrice: 1500000000, acquisitionPrice: 1000000000, expenses: 0,
    holdingYears: 10, residenceYears: 10, isSingleHome: true, isAdjusted: false, houses: 1
  });
  eq(caseHigh.gain, 500000000, "양도세: 양도차익 5억");
  eq(caseHigh.taxableGain, 100000000, "양도세: 고가주택 과세대상 양도차익 1억");
  near(caseHigh.deductionRate, 0.80, 1e-9, "양도세: 1주택 장특공제 80%");
  eq(caseHigh.deduction, 80000000, "양도세: 장특공제 8천만 원");
  eq(caseHigh.taxBase, 17500000, "양도세: 과세표준 1,750만 원");
  eq(caseHigh.calculatedTax, 1365000, "양도세: 산출세액 1,365,000원");
  eq(caseHigh.localTax, 136500, "양도세: 지방소득세 136,500원");
  eq(caseHigh.totalTax, 1501500, "양도세: 총 납부세액 1,501,500원");

  var caseNormal = cgt.compute({
    transferPrice: 800000000, acquisitionPrice: 500000000, expenses: 20000000,
    holdingYears: 6, residenceYears: 0, isSingleHome: false, isAdjusted: false, houses: 2
  });
  eq(caseNormal.gain, 280000000, "양도세: 일반 양도차익 2.8억");
  near(caseNormal.deductionRate, 0.12, 1e-9, "양도세: 일반 장특공제 12%");
  eq(caseNormal.deduction, 33600000, "양도세: 장특공제 3,360만 원");
  eq(caseNormal.taxBase, 243900000, "양도세: 과세표준 2억 4,390만 원");
  near(caseNormal.appliedRate, 0.38, 1e-9, "양도세: 적용세율 38%");
  eq(caseNormal.totalTax, 80016200, "양도세: 총 납부세액 80,016,200원");

  var caseHeavy = cgt.compute({
    transferPrice: 2000000000, acquisitionPrice: 1000000000, expenses: 0,
    holdingYears: 15, residenceYears: 0, isSingleHome: false, isAdjusted: true, houses: 2
  });
  near(caseHeavy.appliedRate, 0.62, 1e-9, "양도세: 2주택 중과 62%");
  eq(caseHeavy.deduction, 0, "양도세: 중과 시 장특공제 0");
  eq(caseHeavy.calculatedTax, 582510000, "양도세: 중과 산출세액 5억 8,251만 원");
  eq(caseHeavy.totalTax, 640761000, "양도세: 중과 총세액 6억 4,076만 1천 원");

  var caseShort = cgt.compute({
    transferPrice: 500000000, acquisitionPrice: 400000000, expenses: 0,
    holdingYears: 0.5, residenceYears: 0, isSingleHome: false, isAdjusted: false, houses: 1
  });
  near(caseShort.appliedRate, 0.70, 1e-9, "양도세: 1년 미만 70%");
  eq(caseShort.totalTax, 75075000, "양도세: 단기보유 총세액 75,075,000원");

  // 조정대상지역 + 거주 2년 미달 + 12억 초과: 비과세·부분과세 없이 전액 과세
  var caseNoResidence = cgt.compute({
    transferPrice: 1500000000, acquisitionPrice: 1000000000, expenses: 0,
    holdingYears: 5, residenceYears: 1, isSingleHome: true, isAdjusted: true, houses: 1
  });
  eq(caseNoResidence.highValue, false, "양도세: 거주요건 미달 시 고가주택 부분과세 미적용");
  eq(caseNoResidence.taxableGain, 500000000, "양도세: 거주요건 미달 시 양도차익 전액 과세");
  near(caseNoResidence.deductionRate, 0.24, 1e-9, "양도세: 보유 20% + 거주 4% 공제");
  eq(caseNoResidence.totalTax, 137566000, "양도세: 거주요건 미달 총세액 137,566,000원");

  var caseEmpty = cgt.compute({});
  eq(caseEmpty.totalTax, 0, "양도세: 빈 입력 세액 0원");
  eq(caseEmpty.notes.length > 0, true, "양도세: 빈 입력 안내 문구");
  notNaN(caseEmpty, "양도세 빈 입력");

  var caseLoss = cgt.compute({
    transferPrice: 400000000, acquisitionPrice: 500000000, expenses: 0,
    holdingYears: 5, isSingleHome: false, houses: 1
  });
  eq(caseLoss.totalTax, 0, "양도세: 양도차손 세액 0원");
  ok(caseLoss.gain < 0, "양도세: 양도차손 계산", caseLoss.gain, "<0");

  /* ---------------- 중개보수 ---------------- */

  var bf = window.CalcBrokerage;

  var b1 = bf.compute({ type: "sale", property: "house", amount: 800000000 });
  near(b1.rate, 0.004, 1e-9, "복비: 매매 8억 요율 0.4%");
  eq(b1.fee, 3200000, "복비: 매매 8억 320만 원");
  eq(b1.cap, null, "복비: 2억~9억 한도액 없음");

  var b2 = bf.compute({ type: "sale", property: "house", amount: 180000000 });
  eq(b2.capApplied, true, "복비: 1.8억 한도액 적용");
  eq(b2.fee, 800000, "복비: 1.8억 80만 원");

  var b3 = bf.compute({ type: "lease", property: "house", amount: 300000000 });
  near(b3.rate, 0.003, 1e-9, "복비: 전세 3억 0.3%");
  eq(b3.fee, 900000, "복비: 전세 3억 90만 원");

  var b4 = bf.compute({ type: "monthly", property: "house", amount: 30000000, monthly: 300000 });
  eq(b4.converted, 60000000, "복비: 월세 환산 6,000만 원");
  eq(b4.fee, 240000, "복비: 월세 30/30 24만 원");

  var b5 = bf.compute({ type: "monthly", property: "house", amount: 5000000, monthly: 400000 });
  eq(b5.converted, 33000000, "복비: 5천만 미만 70배 환산 3,300만 원");
  eq(b5.fee, 165000, "복비: 월세 500/40 16만 5천 원");

  var b6 = bf.compute({ type: "sale", property: "officetel", amount: 500000000 });
  near(b6.rate, 0.005, 1e-9, "복비: 오피스텔 매매 0.5%");
  eq(b6.fee, 2500000, "복비: 오피스텔 5억 250만 원");

  var b7 = bf.compute({ type: "sale", property: "store", amount: 1000000000 });
  near(b7.rate, 0.009, 1e-9, "복비: 상가 0.9%");
  eq(b7.fee, 9000000, "복비: 상가 10억 900만 원");

  var b8 = bf.compute({ type: "lease", property: "house", amount: 300000000, vat: true });
  eq(b8.vat, 90000, "복비: 부가세 9만 원");
  eq(b8.total, 990000, "복비: 부가세 포함 99만 원");

  var b9 = bf.compute({});
  eq(b9.valid, false, "복비: 빈 입력 미계산");
  eq(b9.fee, 0, "복비: 빈 입력 0원");
  notNaN(b9, "복비 빈 입력");

  /* ---------------- 대출 ---------------- */

  var loan = window.CalcLoan;

  var l1 = loan.compute({ principal: 300000000, annualRate: 4.5, months: 360, method: "equal" });
  eq(l1.valid, true, "대출: 계산 가능");
  eq(l1.methods.equal.firstPayment, 1520056, "대출: 원리금균등 첫 달 1,520,056원");
  eq(l1.methods.equal.totalInterest, 247220135, "대출: 원리금균등 총이자 247,220,135원");
  eq(l1.methods.principal.firstPayment, 1958333, "대출: 원금균등 첫 달 1,958,333원");
  eq(l1.methods.principal.totalInterest, 203062500, "대출: 원금균등 총이자 203,062,500원");
  eq(l1.methods.bullet.firstPayment, 1125000, "대출: 만기일시 첫 달 1,125,000원");
  eq(l1.methods.bullet.totalInterest, 405000000, "대출: 만기일시 총이자 4억 5백만 원");
  eq(l1.methods.bullet.lastPayment, 301125000, "대출: 만기일시 마지막 달 원금 포함");
  ok(l1.methods.principal.totalInterest < l1.methods.equal.totalInterest, "대출: 원금균등 총이자가 더 적음", 0, 0);
  notNaN(l1.methods.equal, "대출 결과");

  var l2 = loan.compute({ principal: 300000000, annualRate: 0, months: 360, method: "equal" });
  eq(l2.methods.equal.firstPayment, 833333, "대출: 금리 0% 월 833,333원");
  eq(l2.methods.equal.totalInterest, 0, "대출: 금리 0% 이자 0원");

  var l3 = loan.compute({ principal: 0, annualRate: 4.5, months: 0, method: "equal" });
  eq(l3.valid, false, "대출: 빈 입력 미계산");
  notNaN(l3, "대출 빈 입력");

  /* ---------------- 평단가 ---------------- */

  var st = window.CalcStock;

  var s1 = st.compute({ qty: 100, avg: 92000, addQty: 50, addPrice: 80000, feeRate: 0.2, goalMode: "price", targetPrice: 95000 });
  eq(s1.totalQty, 150, "평단가: 총 150주");
  eq(s1.totalCost, 13200000, "평단가: 총 투자금 1,320만 원");
  near(s1.newAvg, 88000, 1e-6, "평단가: 새 평단 88,000원");
  near(s1.breakEven, 88176.3527, 0.01, "평단가: 손익분기 88,176.35원");
  eq(s1.netProfit, 1021500, "평단가: 목표가 95,000원 손익 1,021,500원");
  near(s1.returnPct, 7.738636, 0.0001, "평단가: 수익률 7.7386%");
  notNaN(s1, "평단가 결과");

  var s2 = st.compute({ qty: 100, avg: 92000, addQty: 50, addPrice: 80000, feeRate: 0.2, goalMode: "rate", targetRate: 10 });
  near(s2.targetPrice, 96993.988, 0.01, "평단가: +10% 목표가 96,993.99원");
  near(s2.returnPct, 10, 1e-9, "평단가: 목표 수익률 10%");

  var s3 = st.compute({ qty: 0, avg: 0, addQty: 10, addPrice: 50000, feeRate: 0.2 });
  near(s3.newAvg, 50000, 1e-9, "평단가: 신규 매수 시 평단=매수가");

  var s5 = st.compute({ qty: 100, avg: 92000, addQty: 50, addPrice: 80000, feeRate: 0.2, goalMode: "price", targetPrice: 0 });
  eq(s5.targetAuto, true, "평단가: 목표가 미입력 시 본전 기준 자동 설정");
  near(s5.targetPrice, 88176.3527, 0.01, "평단가: 자동 목표가 = 손익분기");
  near(s5.netProfit, 0, 0.01, "평단가: 본전 기준 손익 0원");

  var s4 = st.compute({});
  eq(s4.valid, false, "평단가: 빈 입력 미계산");
  notNaN(s4, "평단가 빈 입력");

  /* ---------------- 실수령액 ---------------- */

  var sal = window.CalcSalary;

  var p1 = sal.compute({ annualSalary: 50000000, monthlyNonTax: 200000, family: 1, children: 0 });
  eq(p1.valid, true, "실수령액: 계산 가능");
  near(p1.monthlyGross, 4166666.667, 0.01, "실수령액: 월 세전 4,166,666.67원");
  eq(p1.pension, 188416, "실수령액: 국민연금 188,416원");
  eq(p1.health, 142601, "실수령액: 건강보험 142,601원");
  eq(p1.longTermCare, 18737, "실수령액: 장기요양 18,737원");
  eq(p1.employment, 35699, "실수령액: 고용보험 35,699원");
  eq(p1.insuranceTotal, 385453, "실수령액: 4대보험 합계 385,453원");
  eq(p1.incomeTax, 230529, "실수령액: 월 소득세 230,529원");
  eq(p1.localIncomeTax, 23052, "실수령액: 지방소득세 23,052원");
  eq(p1.totalDeduction, 639034, "실수령액: 총 공제 639,034원");
  near(p1.net, 3527632.67, 0.02, "실수령액: 월 실수령 3,527,632.67원");
  notNaN(p1, "실수령액 결과");
  near(p1.net + p1.totalDeduction, p1.monthlyGross, 0.001, "실수령액: 실수령+공제=세전");

  var p2 = sal.compute({ annualSalary: 50000000, monthlyNonTax: 200000, family: 4, children: 2 });
  ok(p2.net > p1.net, "실수령액: 부양가족·자녀가 늘면 실수령액 증가", p2.net, p1.net);

  var p3 = sal.compute({ annualSalary: 100000000, monthlyNonTax: 200000, family: 1, children: 0 });
  eq(p3.pension, 313025, "실수령액: 국민연금 상한 659만 원 적용");

  var p4 = sal.compute({});
  eq(p4.valid, false, "실수령액: 빈 입력 미계산");
  eq(p4.net, 0, "실수령액: 빈 입력 0원");
  notNaN(p4, "실수령액 빈 입력");

  var p5 = sal.compute({ annualSalary: 0, monthlyNonTax: 200000, family: 0, children: -3 });
  notNaN(p5, "실수령액: 음수·0 입력");

  return JSON.stringify({ total: passed + failures.length, passed: passed, failures: failures });
})();
