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

  /* ---------------- 퇴직금 ---------------- */

  var sev = window.CalcSeverance;

  var sv1 = sev.compute({
    startDate: "2016-01-01", endDate: "2026-12-31",
    last3MonthsPay: 12000000, annualBonus: 4000000, annualLeavePay: 0
  });
  eq(sv1.valid, true, "퇴직금: 계산 가능");
  eq(sv1.days, 4018, "퇴직금: 재직일수 4,018일");
  eq(sv1.taxYears, 11, "퇴직금: 세금용 근속연수 11년");
  eq(sv1.periodDays, 92, "퇴직금: 3개월 92일");
  eq(sv1.avgBasis, 13000000, "퇴직금: 3개월 임금총액 1,300만 원");
  near(sv1.dailyAvg, 141304.3478, 0.01, "퇴직금: 1일 평균임금 141,304.35원");
  eq(sv1.severance, 46665276, "퇴직금: 세전 퇴직금 46,665,276원");
  eq(sv1.serviceDeduction, 17500000, "퇴직금: 근속연수공제 1,750만 원");
  eq(sv1.convertedWage, 31816664, "퇴직금: 환산급여 31,816,664원");
  eq(sv1.convertedDeduction, 22289998, "퇴직금: 환산급여공제 22,289,998원");
  eq(sv1.taxBase, 9526666, "퇴직금: 과세표준 9,526,666원");
  eq(sv1.tax, 523966, "퇴직금: 퇴직소득세 523,966원");
  eq(sv1.localTax, 52396, "퇴직금: 지방소득세 52,396원");
  eq(sv1.taxTotal, 576362, "퇴직금: 세금 합계 576,362원");
  eq(sv1.net, 46088914, "퇴직금: 실수령 46,088,914원");
  notNaN(sv1, "퇴직금 결과");

  var sv2 = sev.compute({ startDate: "2025-06-01", endDate: "2026-06-01", last3MonthsPay: 9000000 });
  eq(sv2.days, 366, "퇴직금: 366일 재직");
  eq(sv2.taxYears, 1, "퇴직금: 1년 근속 세금연수");
  eq(sv2.severance, 2911179, "퇴직금: 366일 퇴직금 2,911,179원");
  eq(sv2.taxTotal, 32854, "퇴직금: 1년 근속 세금 32,854원");

  var sv3 = sev.compute({ startDate: "2025-06-01", endDate: "2026-01-31", last3MonthsPay: 9000000 });
  eq(sv3.days, 245, "퇴직금: 245일 재직");
  eq(sv3.severance, 0, "퇴직금: 1년 미만은 0원");
  eq(sv3.notes.length > 0, true, "퇴직금: 1년 미만 안내");

  var sv4 = sev.compute({});
  eq(sv4.valid, false, "퇴직금: 빈 입력 미계산");
  notNaN(sv4, "퇴직금 빈 입력");

  var sv5 = sev.compute({ startDate: "2026-01-01", endDate: "2025-01-01", last3MonthsPay: 9000000 });
  eq(sv5.valid, false, "퇴직금: 날짜 역순 미계산");

  /* ---------------- 청약가점 ---------------- */

  var sub = window.CalcSubscription;

  var u1 = sub.compute({ noHouseYears: 7, noHouseMonths: 6, dependents: 3, bondYears: 10, bondMonths: 3, spouseBondYears: 2 });
  eq(u1.noHousePoints, 16, "청약: 무주택 7년6개월 16점");
  eq(u1.dependentPoints, 20, "청약: 부양가족 3명 20점");
  eq(u1.bondPoints, 12, "청약: 통장 10년3개월 12점");
  eq(u1.spousePoints, 3, "청약: 배우자 3점");
  eq(u1.bondTotal, 15, "청약: 통장 합계 15점");
  eq(u1.total, 51, "청약: 총점 51점");
  notNaN(u1, "청약 결과");

  var u2 = sub.compute({ noHouseYears: 20, dependents: 9, bondYears: 20, spouseBondYears: 5 });
  eq(u2.total, 84, "청약: 만점 84점");
  eq(u2.noHousePoints, 32, "청약: 무주택 만점 32점");
  eq(u2.bondTotal, 17, "청약: 통장 상한 17점");

  var u3 = sub.compute({ bondYears: 15 });
  eq(u3.noHousePoints, 0, "청약: 무주택 0년 0점");
  eq(u3.dependentPoints, 5, "청약: 부양가족 0명 5점");
  eq(u3.spousePoints, 0, "청약: 배우자 없음 0점");
  eq(u3.total, 22, "청약: 최소 조합 22점");

  var u4 = sub.compute({ noHouseYears: 1, bondYears: 0, bondMonths: 5, dependents: 0 });
  eq(u4.noHousePoints, 4, "청약: 무주택 1년 4점");
  eq(u4.bondPoints, 1, "청약: 통장 5개월 1점");
  notNaN(u4, "청약 짧은 기간");

  var u5 = sub.compute({});
  eq(u5.total, 5, "청약: 빈 입력 5점(부양가족 0명)");
  eq(u5.notes.length > 0, true, "청약: 무주택기간 안내");

  /* ---------------- 취득세 ---------------- */

  var acq = window.CalcAcquisition;

  var a1 = acq.compute({ price: 700000000, houses: 1, adjusted: false, areaOver85: true });
  eq(a1.valid, true, "취득세: 계산 가능");
  near(a1.rate, 1.6666667 / 100, 1e-9, "취득세: 7억 선형세율 1.6667%");
  eq(a1.acqTax, 11666666, "취득세: 취득세 11,666,666원");
  near(a1.eduRate, 0.0016666667, 1e-9, "취득세: 지방교육세율 0.1667%");
  eq(a1.eduTax, 1166666, "취득세: 지방교육세 1,166,666원");
  near(a1.ruralRate, 0.002, 1e-9, "취득세: 농특세율 0.2%");
  eq(a1.ruralTax, 1400000, "취득세: 농특세 1,400,000원");
  eq(a1.total, 14233332, "취득세: 합계 14,233,332원");
  notNaN(a1, "취득세 결과");

  var a2 = acq.compute({ price: 1000000000, houses: 2, adjusted: true, areaOver85: true });
  near(a2.rate, 0.08, 1e-9, "취득세: 2주택 조정 8%");
  eq(a2.acqTax, 80000000, "취득세: 2주택 취득세 8,000만 원");
  eq(a2.eduTax, 4000000, "취득세: 지방교육세 400만 원");
  near(a2.ruralRate, 0.006, 1e-9, "취득세: 농특세 0.6%");
  eq(a2.ruralTax, 6000000, "취득세: 농특세 600만 원");
  eq(a2.total, 90000000, "취득세: 2주택 합계 9,000만 원");

  var a3 = acq.compute({ price: 500000000, houses: 1, areaOver85: false, firstHome: true });
  near(a3.rate, 0.01, 1e-9, "취득세: 생애최초 1%");
  eq(a3.exemption, 2000000, "취득세: 생애최초 감면 200만 원");
  eq(a3.acqNet, 3000000, "취득세: 감면 후 취득세 300만 원");
  eq(a3.total, 3500000, "취득세: 생애최초 합계 350만 원");

  var a4 = acq.compute({ price: 1300000000, houses: 1, firstHome: true });
  near(a4.rate, 0.03, 1e-9, "취득세: 9억 초과 3%");
  eq(a4.exemption, 0, "취득세: 12억 초과 감면 없음");
  eq(a4.total, 42900000, "취득세: 13억 합계 4,290만 원");

  var a5 = acq.compute({ price: 600000000, houses: 3, adjusted: false, areaOver85: true });
  near(a5.rate, 0.08, 1e-9, "취득세: 3주택 비조정 8%");
  eq(a5.total, 54000000, "취득세: 3주택 합계 5,400만 원");

  var a6 = acq.compute({ price: 600000000, houses: 4, adjusted: false });
  near(a6.rate, 0.12, 1e-9, "취득세: 4주택 12%");
  eq(a6.eduTax, 2400000, "취득세: 4주택 지방교육세 0.4%");

  var a7 = acq.compute({});
  eq(a7.valid, false, "취득세: 빈 입력 미계산");
  eq(a7.total, 0, "취득세: 빈 입력 0원");
  notNaN(a7, "취득세 빈 입력");

  /* ---------------- 전월세 전환율 ---------------- */

  var jr = window.CalcJeonse;

  var j1 = jr.compute({ mode: "toMonthly", deposit: 300000000, newDeposit: 100000000, rate: 5.25, baseRate: 3.25 });
  eq(j1.valid, true, "전월세: 계산 가능");
  eq(j1.switched, 200000000, "전월세: 전환금액 2억");
  near(j1.legalCap, 0.0525, 1e-9, "전월세: 법정 상한 5.25%(기준금리 3.25%)");
  eq(j1.monthlyAtRate, 875000, "전월세: 2억 × 5.25% = 월 875,000원");
  eq(j1.monthlyAtCap, 875000, "전월세: 상한 월세 875,000원");
  eq(j1.annualAtRate, 10500000, "전월세: 연 1,050만 원");
  eq(j1.exceed, false, "전월세: 상한 이내");
  eq(j1.table.length, 5, "전월세: 전환율별 표 5행");
  notNaN(j1, "전월세 결과");

  var j2 = jr.compute({ mode: "toMonthly", deposit: 500000000, newDeposit: 300000000, rate: 6, baseRate: 3.25 });
  eq(j2.monthlyAtRate, 1000000, "전월세: 6% 적용 시 월 100만 원");
  eq(j2.monthlyAtCap, 875000, "전월세: 상한은 875,000원");
  eq(j2.exceed, true, "전월세: 상한 초과 판정");

  var j3 = jr.compute({ mode: "toMonthly", deposit: 100000000, newDeposit: 0, rate: 3, baseRate: 1.0 });
  near(j3.legalCap, 0.03, 1e-9, "전월세: 기준금리 1% → 상한 3%");

  var j4 = jr.compute({ mode: "toMonthly", deposit: 100000000, newDeposit: 0, rate: 3, baseRate: 9.0 });
  near(j4.legalCap, 0.10, 1e-9, "전월세: 기준금리 9% → 상한 10%");

  var j5 = jr.compute({ mode: "toJeonse", deposit: 0, newDeposit: 300000000, monthly: 800000, rate: 5.25, baseRate: 3.25 });
  eq(j5.convertedDeposit, 182857143, "전월세: 월 80만 → 보증금 182,857,143원");
  eq(j5.depositAtCap, 182857143, "전월세: 상한 적용 보증금도 동일");
  eq(j5.impliedDeposit, 482857143, "전월세: 합산 보증금 482,857,143원");
  eq(j5.exceed, false, "전월세: 상한 이내(월세→전세)");

  var j6 = jr.compute({ mode: "toMonthly", deposit: 500000000, newDeposit: 600000000, rate: 5.25, baseRate: 3.25 });
  eq(j6.valid, false, "전월세: 보증금이 전세보증금보다 크면 미계산");

  var j7 = jr.compute({});
  eq(j7.valid, false, "전월세: 빈 입력 미계산");
  eq(j7.monthlyAtRate, 0, "전월세: 빈 입력 0원");
  notNaN(j7, "전월세 빈 입력");

  /* ---------------- 증여세 ---------------- */

  var gt = window.CalcGift;

  var t1 = gt.compute({ relation: "child", amount: 100000000 });
  eq(t1.valid, true, "증여세: 계산 가능");
  eq(t1.limit, 50000000, "증여세: 자녀에게 받음 공제 5천만 원");
  eq(t1.taxBase, 50000000, "증여세: 과세표준 5천만 원");
  near(t1.rate, 0.10, 1e-9, "증여세: 10% 구간");
  eq(t1.calculatedTax, 5000000, "증여세: 산출세액 500만 원");
  eq(t1.filingCredit, 150000, "증여세: 신고세액공제 15만 원");
  eq(t1.totalTax, 4850000, "증여세: 납부세액 4,850,000원");
  near(t1.effectiveRate, 0.0485, 1e-9, "증여세: 실효세율 4.85%");
  notNaN(t1, "증여세 결과");

  var t2 = gt.compute({ relation: "spouse", amount: 700000000 });
  eq(t2.limit, 600000000, "증여세: 배우자 공제 6억 원");
  eq(t2.taxBase, 100000000, "증여세: 배우자 과세표준 1억 원");
  eq(t2.totalTax, 9700000, "증여세: 배우자 7억 → 970만 원");

  var t3 = gt.compute({ relation: "parent", amount: 300000000 });
  eq(t3.taxBase, 250000000, "증여세: 부모 3억 과세표준 2.5억");
  eq(t3.calculatedTax, 40000000, "증여세: 20% 구간 산출세액 4천만 원");
  eq(t3.totalTax, 38800000, "증여세: 부모 3억 → 3,880만 원");

  var t4 = gt.compute({ relation: "grandparent", minor: true, amount: 500000000 });
  eq(t4.limit, 20000000, "증여세: 미성년 직계존속 공제 2천만 원");
  eq(t4.calculatedTax, 86000000, "증여세: 손자녀 5억 산출세액 8,600만 원");
  eq(t4.surcharge, 25800000, "증여세: 세대생략 30% 할증 2,580만 원");
  eq(t4.filingCredit, 3354000, "증여세: 할증 포함 신고공제 3,354,000원");
  eq(t4.totalTax, 108446000, "증여세: 손자녀 5억 총세액 108,446,000원");
  near(t4.skipRate, 0.30, 1e-9, "증여세: 20억 이하 할증률 30%");

  var t5 = gt.compute({ relation: "parent", minor: true, amount: 30000000 });
  eq(t5.limit, 20000000, "증여세: 미성년 부모 공제 2천만 원");
  eq(t5.taxBase, 10000000, "증여세: 미성년 과세표준 1천만 원");
  eq(t5.totalTax, 970000, "증여세: 미성년 3천만 → 97만 원");

  var t6 = gt.compute({ relation: "parent", amount: 150000000, marriage: true });
  eq(t6.marriageGift, 100000000, "증여세: 혼인·출산 공제 1억");
  eq(t6.deduction, 150000000, "증여세: 공제 합계 1.5억");
  eq(t6.taxBase, 0, "증여세: 혼인 공제 후 과세표준 0");
  eq(t6.totalTax, 0, "증여세: 혼인 공제 세액 0원");
  eq(t6.exempt, true, "증여세: 공제 한도 이내");

  var t7 = gt.compute({ relation: "child", amount: 100000000, marriage: true });
  eq(t7.marriageGift, 0, "증여세: 자녀에게 받으면 혼인 공제 없음");

  var t8 = gt.compute({ relation: "parent", amount: 100000000, prior: 50000000 });
  eq(t8.mergedPrior, 50000000, "증여세: 10년 합산 5천만 원 반영");
  eq(t8.taxBase, 100000000, "증여세: 합산 과세표준 1억 원");
  eq(t8.totalTax, 9700000, "증여세: 합산 후 970만 원");

  var t9 = gt.compute({ relation: "parent", amount: 100000000, prior: 50000000, priorTax: 3000000 });
  eq(t9.priorCredit, 3000000, "증여세: 기납부세액 300만 원 공제");
  eq(t9.totalTax, 6700000, "증여세: 합산·기납부 반영 670만 원");

  var t10 = gt.compute({ relation: "parent", amount: 100000000, prior: 5000000 });
  eq(t10.mergedPrior, 0, "증여세: 1천만 원 미만은 합산 제외");
  eq(t10.taxBase, 50000000, "증여세: 합산 제외 과세표준 5천만 원");

  var t11 = gt.compute({ relation: "relative", amount: 20000000 });
  eq(t11.limit, 10000000, "증여세: 기타친족 공제 1천만 원");
  eq(t11.totalTax, 970000, "증여세: 기타친족 2천만 → 97만 원");

  var t12 = gt.compute({ relation: "other", amount: 400000 });
  eq(t12.taxBase, 400000, "증여세: 타인 과세표준 40만 원");
  eq(t12.totalTax, 0, "증여세: 50만 원 미만 과세최저한");
  eq(t12.exempt, true, "증여세: 과세최저한 미만 표시");

  var t13 = gt.compute({ relation: "parent", amount: 100000000, filing: false });
  eq(t13.filingCredit, 0, "증여세: 신고공제 미적용");
  eq(t13.totalTax, 5000000, "증여세: 신고공제 없으면 500만 원");

  var t14 = gt.compute({ relation: "child", amount: 2500000000 });
  near(t14.rate, 0.40, 1e-9, "증여세: 10억 초과 40% 구간");
  eq(t14.calculatedTax, 820000000, "증여세: 25억 산출세액 8억 2천만 원");
  eq(t14.surcharge, 0, "증여세: 자녀에게 받으면 할증 없음");

  var t15 = gt.compute({});
  eq(t15.valid, false, "증여세: 빈 입력 미계산");
  eq(t15.totalTax, 0, "증여세: 빈 입력 0원");
  notNaN(t15, "증여세 빈 입력");

  for (var gi = 0; gi < t1.table.length; gi++) {
    near(t1.table[gi].amount, [50000000, 100000000, 300000000, 500000000, 1000000000][gi], 1e-9, "증여세: 비교표 " + (gi + 1) + "행 금액");
  }

  return JSON.stringify({ total: passed + failures.length, passed: passed, failures: failures });
})();
