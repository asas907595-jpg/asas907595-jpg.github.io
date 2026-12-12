/* ==========================================================================
   부동산 양도소득세 계산기 (2026년 현행법 기준 · 주택)
   - 기본세율 8단계 누진, 지방소득세 10%
   - 1세대 1주택 12억 원 이하 비과세, 초과분 부분과세
   - 장기보유특별공제(일반 연 2%·최대 30%, 1세대 1주택 보유 4%+거주 4%·최대 80%)
   - 2026-05-10 이후 조정대상지역 다주택 중과(2주택 +20%p, 3주택 이상 +30%p, 장특공제 배제)
   ========================================================================== */
(function () {
  "use strict";

  var BASIC_DEDUCTION = 2500000;      // 양도소득 기본공제
  var HIGH_VALUE_LIMIT = 1200000000;  // 1세대 1주택 고가주택 기준 12억 원
  var SURCHARGE = { "2": 0.20, "3": 0.30 };

  // 기본세율(소득세법 §55①, 2023년 이후): [상한, 세율, 누진공제]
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
        return { rate: BRACKETS[i][1], progressive: BRACKETS[i][2], index: i };
      }
    }
    return { rate: 0.45, progressive: 65940000, index: 7 };
  }

  /** 한도까지 연 단위로 요율을 더하는 방식 (예: 연 2% × 보유연수) */
  function yearsRate(years, perYear, maxRate, maxYears) {
    var y = Math.floor(Math.max(0, years));
    var capped = Math.min(y, maxYears);
    var rate = Math.min(capped * perYear, maxRate);
    return rate;
  }

  /**
   * @param {Object} input
   *  transferPrice  양도가액(원)
   *  acquisitionPrice 취득가액(원)
   *  expenses       필요경비(원) — 취득세·중개보수·자본적지출 등
   *  holdingYears   보유기간(년)
   *  residenceYears 거주기간(년)
   *  isSingleHome   1세대 1주택 여부
   *  isAdjusted     양도 주택이 조정대상지역인지
   *  houses         세대 주택 수(1·2·3)
   */
  function compute(input) {
    var transferPrice = Math.max(0, input.transferPrice || 0);
    var acquisitionPrice = Math.max(0, input.acquisitionPrice || 0);
    var expenses = Math.max(0, input.expenses || 0);
    var holding = Math.max(0, input.holdingYears || 0);
    var residence = Math.max(0, input.residenceYears || 0);
    var isSingleHome = !!input.isSingleHome;
    var isAdjusted = !!input.isAdjusted;
    var houses = input.houses === 2 || input.houses === 3 ? input.houses : 1;

    var result = {
      gain: 0,
      exempt: false,
      exemptReason: "",
      taxableGain: 0,
      highValue: false,
      highValueRatio: 0,
      deductionRate: 0,
      deduction: 0,
      incomeAmount: 0,
      basicDeduction: BASIC_DEDUCTION,
      taxBase: 0,
      marginalRate: 0,
      surcharge: 0,
      appliedRate: 0,
      calculatedTax: 0,
      localTax: 0,
      totalTax: 0,
      effectiveRate: 0,
      notes: []
    };

    if (transferPrice <= 0 || acquisitionPrice <= 0) {
      result.notes.push("양도가액과 취득가액을 모두 입력해 주세요.");
      return result;
    }

    var gain = transferPrice - acquisitionPrice - expenses;
    result.gain = gain;

    if (gain <= 0) {
      result.notes.push("양도차익이 0원 이하이므로 납부할 양도소득세가 없습니다. 다만 다른 양도소득과 통산하거나 이월결손금 요건을 확인해 보세요.");
      return result;
    }

    var meetsResidence = residence >= 2;
    var meetsHolding = holding >= 2;

    // 1. 1세대 1주택 비과세 / 고가주택 부분과세
    var exemptEligible =
      isSingleHome &&
      houses === 1 &&
      meetsHolding &&
      (!isAdjusted || meetsResidence);

    if (exemptEligible && transferPrice <= HIGH_VALUE_LIMIT) {
      result.exempt = true;
      result.exemptReason = "1세대 1주택 비과세 요건(2년 이상 보유" +
        (isAdjusted ? "·2년 이상 거주" : "") + ", 양도가액 12억 원 이하)을 충족합니다.";
      result.taxableGain = 0;
      result.notes.push("비과세 대상이면 양도소득세·지방소득세가 0원입니다. 다만 취득세·중개보수 등은 돌려받을 수 없고, 비과세 요건은 세대 단위로 판정됩니다.");
      return result;
    }

    var taxableGain = gain;
    if (exemptEligible && transferPrice > HIGH_VALUE_LIMIT) {
      result.highValue = true;
      result.highValueRatio = (transferPrice - HIGH_VALUE_LIMIT) / transferPrice;
      taxableGain = gain * result.highValueRatio;
      result.notes.push("양도가액이 12억 원을 넘는 1세대 1주택은 12억 원 초과 비율만큼의 양도차익에만 과세합니다.");
    }

    result.taxableGain = taxableGain;

    // 2. 다주택 중과 여부 (2026-05-10 이후 조정대상지역)
    var heavy = houses >= 2 && isAdjusted;
    var surcharge = heavy ? SURCHARGE[String(houses)] : 0;
    result.surcharge = surcharge;

    // 3. 장기보유특별공제
    var deductionRate = 0;
    if (heavy) {
      deductionRate = 0;
      result.notes.push("조정대상지역 다주택 중과 대상이면 장기보유특별공제가 적용되지 않습니다.");
    } else if (isSingleHome && houses === 1) {
      if (holding >= 3) {
        var holdRate = Math.min(Math.floor(holding), 10) * 0.04;
        var liveRate = Math.min(Math.floor(residence), 10) * 0.04;
        deductionRate = Math.min(holdRate + liveRate, 0.80);
      }
    } else if (holding >= 3) {
      deductionRate = yearsRate(holding, 0.02, 0.30, 15);
    }

    var deduction = Math.max(0, taxableGain * deductionRate);
    var incomeAmount = Math.max(0, taxableGain - deduction);
    var taxBase = Math.max(0, incomeAmount - BASIC_DEDUCTION);

    result.deductionRate = deductionRate;
    result.deduction = deduction;
    result.incomeAmount = incomeAmount;
    result.taxBase = taxBase;

    if (taxBase <= 0) {
      result.notes.push("장기보유특별공제와 기본공제를 적용하면 과세표준이 0원이 되어 납부할 세액이 없습니다.");
      return result;
    }

    // 4. 세율 적용
    var bracket = bracketOf(taxBase);
    var baseRate = bracket.rate;
    var appliedRate = baseRate + surcharge;

    var progressiveTax = Math.max(0, taxBase * appliedRate - bracket.progressive);

    // 5. 단기보유 세율(주택): 1년 미만 70%, 1~2년 60% — 중과와 경합하면 큰 세액
    var shortRate = 0;
    if (holding < 1) shortRate = 0.70;
    else if (holding < 2) shortRate = 0.60;

    var calculatedTax = progressiveTax;
    if (shortRate > 0) {
      var shortTax = taxBase * shortRate;
      if (shortTax > progressiveTax) {
        calculatedTax = shortTax;
        appliedRate = shortRate;
        result.notes.push("보유기간 2년 미만 주택은 단기보유 세율(1년 미만 70%, 2년 미만 60%)이 적용됩니다.");
      }
    }

    if (heavy) {
      result.notes.push("2026년 5월 10일 이후 조정대상지역 주택을 양도하는 다주택자는 기본세율에 " +
        (surcharge * 100) + "%p를 더한 중과세율이 적용됩니다(장기보유특별공제 배제).");
    }

    calculatedTax = Math.floor(calculatedTax);
    var localTax = Math.floor(calculatedTax * 0.10);
    var totalTax = calculatedTax + localTax;

    result.marginalRate = baseRate;
    result.appliedRate = appliedRate;
    result.calculatedTax = calculatedTax;
    result.localTax = localTax;
    result.totalTax = totalTax;
    result.effectiveRate = gain > 0 ? (totalTax / gain) * 100 : 0;

    if (!isSingleHome && houses >= 2 && !isAdjusted) {
      result.notes.push("조정대상지역 밖 주택은 다주택자라도 중과세율이 적용되지 않고 기본세율·장기보유특별공제가 그대로 적용됩니다.");
    }
    if (isSingleHome && !meetsHolding) {
      result.notes.push("1세대 1주택이라도 보유기간이 2년 미만이면 비과세가 적용되지 않습니다.");
    }
    if (isSingleHome && isAdjusted && !meetsResidence && meetsHolding) {
      result.notes.push("취득 당시 조정대상지역 주택은 2년 이상 거주해야 1세대 1주택 비과세를 받을 수 있습니다.");
      if (transferPrice > HIGH_VALUE_LIMIT) {
        result.notes.push("12억 원 초과 1주택의 '초과분만 과세'는 비과세 요건을 갖춘 경우에만 적용되므로, 이 경우 양도차익 전액이 과세됩니다.");
      }
    }

    return result;
  }

  /* ------------------------- 화면 연결 ------------------------- */

  function money(n) {
    return window.App ? window.App.comma(n) : String(n);
  }

  function init() {
    var form = document.getElementById("cgt-form");
    if (!form) return;

    var el = {
      transfer: document.getElementById("cgt-transfer"),
      acquisition: document.getElementById("cgt-acquisition"),
      expense: document.getElementById("cgt-expense"),
      holding: document.getElementById("cgt-holding"),
      residence: document.getElementById("cgt-residence"),
      single: document.getElementById("cgt-single"),
      adjusted: document.getElementById("cgt-adjusted"),
      houses: document.getElementById("cgt-houses")
    };

    var out = {
      total: document.getElementById("cgt-total"),
      totalSub: document.getElementById("cgt-total-sub"),
      gain: document.getElementById("cgt-gain"),
      taxableGain: document.getElementById("cgt-taxable-gain"),
      deduction: document.getElementById("cgt-deduction"),
      deductionRate: document.getElementById("cgt-deduction-rate"),
      income: document.getElementById("cgt-income"),
      taxBase: document.getElementById("cgt-tax-base"),
      rate: document.getElementById("cgt-rate"),
      tax: document.getElementById("cgt-tax"),
      local: document.getElementById("cgt-local"),
      effective: document.getElementById("cgt-effective"),
      badge: document.getElementById("cgt-badge"),
      note: document.getElementById("cgt-note"),
      box: document.getElementById("cgt-result-box"),
      summary: document.getElementById("cgt-summary")
    };

    function read() {
      var App = window.App;
      return {
        transferPrice: App.toNumber(el.transfer.value),
        acquisitionPrice: App.toNumber(el.acquisition.value),
        expenses: App.toNumber(el.expense.value),
        holdingYears: App.clampNumber(el.holding.value, 0, 100),
        residenceYears: App.clampNumber(el.residence.value, 0, 100),
        isSingleHome: el.single.checked,
        isAdjusted: el.adjusted.checked,
        houses: parseInt(el.houses.value, 10) || 1
      };
    }

    function render() {
      var App = window.App;
      var input = read();
      var r = compute(input);

      // 1세대 1주택이면 세대 주택 수는 1로 고정
      if (input.isSingleHome) {
        el.houses.value = "1";
        el.houses.disabled = true;
      } else {
        el.houses.disabled = false;
      }
      input = read();
      r = compute(input);

      var ready = input.transferPrice > 0 && input.acquisitionPrice > 0;

      out.gain.textContent = ready ? money(r.gain) + "원" : "—";
      out.taxableGain.textContent = ready ? money(r.taxableGain) + "원" : "—";
      out.deduction.textContent = ready ? money(r.deduction) + "원" : "—";
      out.deductionRate.textContent = ready ? (r.deductionRate * 100).toFixed(0) + "%" : "—";
      out.income.textContent = ready ? money(r.incomeAmount) + "원" : "—";
      out.taxBase.textContent = ready ? money(r.taxBase) + "원" : "—";
      out.rate.textContent = ready && r.taxBase > 0
        ? (r.appliedRate * 100).toFixed(0) + "%" + (r.surcharge > 0 ? " (중과 포함)" : "")
        : "—";
      out.tax.textContent = ready ? money(r.calculatedTax) + "원" : "—";
      out.local.textContent = ready ? money(r.localTax) + "원" : "—";
      out.total.textContent = ready ? App.comma(r.totalTax) : "—";
      out.effective.textContent = ready ? r.effectiveRate.toFixed(2) + "%" : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = "양도가액과 취득가액을 입력하면 예상 세액이 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else if (r.exempt) {
        out.box.classList.add("is-zero");
        out.totalSub.textContent = r.exemptReason;
        out.badge.textContent = "비과세";
        out.badge.className = "pill good";
      } else if (r.gain <= 0) {
        out.box.classList.add("is-zero");
        out.totalSub.textContent = "양도차익이 없어 납부할 세액이 0원입니다.";
        out.badge.textContent = "차익 없음";
        out.badge.className = "pill neutral";
      } else if (r.totalTax === 0) {
        out.totalSub.textContent = "공제 후 과세표준이 0원이라 납부할 세액이 없습니다.";
        out.badge.textContent = "세액 0원";
        out.badge.className = "pill neutral";
      } else {
        if (r.highValue) out.box.classList.add("is-warn");
        out.totalSub.textContent = "산출세액 " + money(r.calculatedTax) + "원 + 지방소득세 " +
          money(r.localTax) + "원 · 양도차익 대비 실효세율 " + r.effectiveRate.toFixed(2) + "%";
        out.badge.textContent = r.highValue ? "고가주택 부분과세" : (r.surcharge > 0 ? "다주택 중과" : "일반 과세");
        out.badge.className = "pill " + (r.surcharge > 0 ? "warn" : "neutral");
      }

      if (r.notes.length) {
        out.note.innerHTML = "";
        r.notes.forEach(function (text) {
          var p = document.createElement("p");
          p.textContent = text;
          p.style.margin = "0 0 6px";
          out.note.appendChild(p);
        });
      } else {
        out.note.textContent = "";
      }

      var summary = [];
      if (ready) {
        summary.push("양도가액 " + money(input.transferPrice) + "원");
        summary.push("취득가액 " + money(input.acquisitionPrice) + "원");
        if (input.expenses > 0) summary.push("필요경비 " + money(input.expenses) + "원");
        summary.push("보유 " + input.holdingYears + "년");
        if (input.isSingleHome) summary.push("1세대 1주택");
        else summary.push(input.houses + "주택 세대");
        summary.push(input.isAdjusted ? "조정대상지역" : "조정대상지역 아님");
      }
      out.summary.textContent = summary.join(" · ");

      App.setQuery({
        t: input.transferPrice || "",
        a: input.acquisitionPrice || "",
        e: input.expenses || "",
        h: input.holdingYears,
        r: input.residenceYears,
        s: input.isSingleHome ? 1 : "",
        j: input.isAdjusted ? 1 : "",
        n: input.houses
      });
    }

    // URL 쿼리로 값 복원
    (function restore() {
      var q = window.App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.t) el.transfer.value = window.App.comma(window.App.toNumber(q.t));
      if (q.a) el.acquisition.value = window.App.comma(window.App.toNumber(q.a));
      if (q.e) el.expense.value = window.App.comma(window.App.toNumber(q.e));
      if (q.h !== undefined) el.holding.value = q.h;
      if (q.r !== undefined) el.residence.value = q.r;
      if (q.s === "1") el.single.checked = true;
      if (q.j === "1") el.adjusted.checked = true;
      if (q.n) el.houses.value = q.n;
    })();

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    var reset = form.querySelector('[type="reset"]');
    if (reset) {
      reset.addEventListener("click", function () {
        setTimeout(render, 0);
      });
    }

    render();
    document.body.setAttribute("data-ready", "true");
  }

  window.CalcCGT = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
