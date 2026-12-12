/* ==========================================================================
   연봉 실수령액 계산기 (2026년 요율 기준 · 근로자 부담분)
   - 국민연금 4.75% (기준소득월액 상한 659만 원 / 하한 41만 원)
   - 건강보험 3.595%, 장기요양 건강보험료의 13.14%, 고용보험 0.9%
   - 소득세: 근로소득공제 → 기본공제·연금보험료공제 → 기본세율
             → 근로소득세액공제·자녀세액공제·표준세액공제 (연말정산 근사)
   ========================================================================== */
(function () {
  "use strict";

  var RATE = {
    pension: 0.0475,
    pensionBaseMin: 410000,
    pensionBaseMax: 6590000,
    health: 0.03595,          // 7.19% ÷ 2
    longTermCareOfHealth: 0.1314,
    employment: 0.009
  };

  var BRACKETS = [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ];

  function bracketOf(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i][0]) {
        return { rate: BRACKETS[i][1], progressive: BRACKETS[i][2] };
      }
    }
    return { rate: 0.45, progressive: 65940000 };
  }

  /** 근로소득공제(2026년) */
  function earnedIncomeDeduction(salary) {
    if (salary <= 0) return 0;
    if (salary <= 5000000) return salary * 0.7;
    if (salary <= 15000000) return 3500000 + (salary - 5000000) * 0.4;
    if (salary <= 45000000) return 7500000 + (salary - 15000000) * 0.15;
    if (salary <= 100000000) return 12000000 + (salary - 45000000) * 0.05;
    return 14750000 + (salary - 100000000) * 0.02;
  }

  /** 근로소득세액공제 한도 */
  function earnedTaxCreditLimit(salary) {
    if (salary <= 33000000) return 740000;
    if (salary <= 70000000) return 660000;
    return 500000;
  }

  /** 자녀세액공제(연간) */
  function childTaxCredit(children) {
    var n = Math.floor(children);
    if (n <= 0) return 0;
    if (n === 1) return 150000;
    if (n === 2) return 300000;
    return 300000 + (n - 2) * 300000;
  }

  function compute(input) {
    var annualSalary = Math.max(0, input.annualSalary || 0);
    var monthlyNonTax = Math.max(0, input.monthlyNonTax || 0);
    var family = Math.max(1, Math.floor(input.family || 1));
    var children = Math.max(0, Math.floor(input.children || 0));

    var result = {
      valid: annualSalary > 0,
      annualSalary: annualSalary,
      monthlyGross: annualSalary / 12,
      monthlyNonTax: 0,
      monthlyTaxable: 0,
      pension: 0,
      health: 0,
      longTermCare: 0,
      employment: 0,
      insuranceTotal: 0,
      incomeTax: 0,
      localIncomeTax: 0,
      totalDeduction: 0,
      net: 0,
      annualNet: 0,
      deductionRate: 0,
      annualIncomeTax: 0
    };

    if (!result.valid) return result;

    var monthlyGross = annualSalary / 12;
    var nonTax = Math.min(monthlyNonTax, monthlyGross);
    var monthlyTaxable = Math.max(0, monthlyGross - nonTax);

    result.monthlyNonTax = nonTax;
    result.monthlyTaxable = monthlyTaxable;

    // 4대보험 (근로자 부담)
    var pensionBase = monthlyTaxable;
    if (pensionBase > 0) {
      pensionBase = Math.min(Math.max(pensionBase, RATE.pensionBaseMin), RATE.pensionBaseMax);
    }
    var pension = Math.floor(pensionBase * RATE.pension);
    var health = Math.floor(monthlyTaxable * RATE.health);
    var longTermCare = Math.floor(health * RATE.longTermCareOfHealth);
    var employment = Math.floor(monthlyTaxable * RATE.employment);
    var insuranceTotal = pension + health + longTermCare + employment;

    // 소득세 (연간 기준으로 계산 후 12로 나눔)
    var annualTaxableSalary = monthlyTaxable * 12;
    var earnedDeduction = earnedIncomeDeduction(annualTaxableSalary);
    var earnedIncome = Math.max(0, annualTaxableSalary - earnedDeduction);
    var basicDeduction = family * 1500000;
    var pensionDeduction = pension * 12;
    var incomeDeductions = basicDeduction + pensionDeduction;
    var taxBase = Math.max(0, earnedIncome - incomeDeductions);

    var bracket = bracketOf(taxBase);
    var calculatedTax = Math.max(0, taxBase * bracket.rate - bracket.progressive);

    // 세액공제
    var earnedCredit;
    if (calculatedTax <= 1300000) {
      earnedCredit = calculatedTax * 0.55;
    } else {
      earnedCredit = 1300000 * 0.55 + (calculatedTax - 1300000) * 0.30;
    }
    earnedCredit = Math.min(earnedCredit, earnedTaxCreditLimit(annualTaxableSalary));
    var childCredit = childTaxCredit(children);
    var standardCredit = 70000;

    var annualIncomeTax = Math.max(0, Math.floor(calculatedTax - earnedCredit - childCredit - standardCredit));
    var monthlyIncomeTax = Math.floor(annualIncomeTax / 12);
    var localIncomeTax = Math.floor(monthlyIncomeTax * 0.1);
    var totalDeduction = insuranceTotal + monthlyIncomeTax + localIncomeTax;
    var net = monthlyGross - totalDeduction;

    result.pension = pension;
    result.health = health;
    result.longTermCare = longTermCare;
    result.employment = employment;
    result.insuranceTotal = insuranceTotal;
    result.incomeTax = monthlyIncomeTax;
    result.localIncomeTax = localIncomeTax;
    result.totalDeduction = totalDeduction;
    result.net = net;
    result.annualNet = net * 12;
    result.annualIncomeTax = annualIncomeTax;
    result.deductionRate = monthlyGross > 0 ? (totalDeduction / monthlyGross) * 100 : 0;

    return result;
  }

  function init() {
    var form = document.getElementById("sal-form");
    if (!form) return;
    var App = window.App;

    var el = {
      amount: document.getElementById("sal-amount"),
      amountLabel: document.getElementById("sal-amount-label"),
      nonTax: document.getElementById("sal-nontax"),
      family: document.getElementById("sal-family"),
      children: document.getElementById("sal-children"),
      modes: form.querySelectorAll('input[name="sal-mode"]')
    };

    var out = {
      net: document.getElementById("sal-net"),
      netSub: document.getElementById("sal-net-sub"),
      gross: document.getElementById("sal-gross"),
      taxable: document.getElementById("sal-taxable"),
      pension: document.getElementById("sal-pension"),
      health: document.getElementById("sal-health"),
      ltc: document.getElementById("sal-ltc"),
      employment: document.getElementById("sal-employment"),
      insurance: document.getElementById("sal-insurance"),
      incomeTax: document.getElementById("sal-income-tax"),
      localTax: document.getElementById("sal-local-tax"),
      deduction: document.getElementById("sal-deduction"),
      rate: document.getElementById("sal-rate"),
      annualNet: document.getElementById("sal-annual-net"),
      badge: document.getElementById("sal-badge"),
      note: document.getElementById("sal-note"),
      box: document.getElementById("sal-result-box"),
      summary: document.getElementById("sal-summary")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function mode() {
      for (var i = 0; i < el.modes.length; i++) {
        if (el.modes[i].checked) return el.modes[i].value;
      }
      return "annual";
    }

    function read() {
      var m = mode();
      var amount = App.toNumber(el.amount.value);
      return {
        mode: m,
        annualSalary: m === "annual" ? amount : amount * 12,
        monthlyNonTax: App.toNumber(el.nonTax.value),
        family: App.clampNumber(el.family.value, 1, 10) || 1,
        children: App.clampNumber(el.children.value, 0, 10)
      };
    }

    function render() {
      var input = read();
      var m = input.mode;
      el.amountLabel.textContent = m === "annual" ? "연봉" : "월 급여(세전)";

      var r = compute(input);
      var ready = r.valid;

      out.net.textContent = ready ? App.comma(r.net) : "—";
      out.gross.textContent = ready ? money(r.monthlyGross) : "—";
      out.taxable.textContent = ready ? money(r.monthlyTaxable) : "—";
      out.pension.textContent = ready ? money(r.pension) : "—";
      out.health.textContent = ready ? money(r.health) : "—";
      out.ltc.textContent = ready ? money(r.longTermCare) : "—";
      out.employment.textContent = ready ? money(r.employment) : "—";
      out.insurance.textContent = ready ? money(r.insuranceTotal) : "—";
      out.incomeTax.textContent = ready ? money(r.incomeTax) : "—";
      out.localTax.textContent = ready ? money(r.localIncomeTax) : "—";
      out.deduction.textContent = ready ? money(r.totalDeduction) : "—";
      out.rate.textContent = ready ? r.deductionRate.toFixed(1) + "%" : "—";
      out.annualNet.textContent = ready ? money(r.annualNet) : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.netSub.textContent = "연봉 또는 월급을 입력하면 예상 실수령액이 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else {
        out.netSub.textContent = "월 세전 " + money(r.monthlyGross) + " − 공제 " + money(r.totalDeduction) +
          " · 공제율 " + r.deductionRate.toFixed(1) + "%";
        out.badge.textContent = "근로자 부담 기준";
        out.badge.className = "pill neutral";
      }

      var notes = [];
      if (ready) {
        notes.push("국민연금은 비과세를 뺀 기준소득월액에 4.75%를 적용하고, 2026년 7월~2027년 6월 기준 상한 659만 원·하한 41만 원을 반영했습니다.");
        notes.push("소득세는 연말정산을 간단히 재현한 추정치입니다. 실제 원천징수액은 국세청 간이세액표와 회사 처리 방식에 따라 달라질 수 있습니다.");
        if (input.children > 0) {
          notes.push("자녀 " + input.children + "명 세액공제(연 " + money(childTaxCredit(input.children)) + ")와 표준세액공제 7만 원을 반영했습니다.");
        }
        notes.push("식대 비과세는 월 20만 원까지 가능하며(현금 지급 시), 부양가족 수는 본인을 포함해 입력하세요.");
      }
      out.note.innerHTML = "";
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.summary.textContent = ready
        ? (m === "annual" ? "연봉 " + money(input.annualSalary) : "월급 " + money(input.annualSalary / 12)) +
          " · 부양가족 " + input.family + "명" + (input.children ? " · 자녀 " + input.children + "명" : "")
        : "";

      App.setQuery({
        m: m,
        a: App.toNumber(el.amount.value) || "",
        n: input.monthlyNonTax || "",
        f: input.family,
        c: input.children || ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.m === "monthly") {
        for (var i = 0; i < el.modes.length; i++) el.modes[i].checked = el.modes[i].value === "monthly";
      }
      if (q.a) el.amount.value = App.comma(App.toNumber(q.a));
      if (q.n) el.nonTax.value = App.comma(App.toNumber(q.n));
      if (q.f) el.family.value = q.f;
      if (q.c) el.children.value = q.c;
    })();

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    var reset = form.querySelector('[type="reset"]');
    if (reset) reset.addEventListener("click", function () { setTimeout(render, 0); });

    render();
  }

  window.CalcSalary = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
