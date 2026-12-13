/* ==========================================================================
   퇴직금 · 퇴직소득세 계산기 (2026년 기준)
   - 퇴직금: 1일 평균임금 × 30일 × (재직일수 ÷ 365)
     · 평균임금 = (퇴직 전 3개월 임금총액 + 연간 상여금×3/12 + 연차수당×3/12) ÷ 3개월 역법상 일수
     · 근로자퇴직급여 보장법 제8조, 근로기준법 시행령 제2조
   - 퇴직소득세: 근속연수공제 → 환산급여 → 환산급여공제 → 기본세율 → 연분연승
     · 소득세법 제48조·제55조 제2항, 2023년 이후 퇴직분 공제표
   - 지방소득세 10%
   ========================================================================== */
(function () {
  "use strict";

  var DAY = 86400000;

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

  /** 'YYYY-MM-DD' → UTC 타임스탬프(ms). 형식이 틀리면 null. */
  function parseDate(value) {
    if (!value) return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, mo - 1, d);
    var check = new Date(t);
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
      return null;
    }
    return t;
  }

  /** 시작일·종료일을 모두 포함한 일수 */
  function daysInclusive(from, to) {
    return Math.floor((to - from) / DAY) + 1;
  }

  /** 퇴직일이 속한 달의 직전 3개월에 해당하는 일수 (예: 12/31 퇴사 → 10/1~12/31, 92일) */
  function averagePeriodDays(endTs) {
    var end = new Date(endTs);
    var startTs = Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 3, end.getUTCDate());
    return daysInclusive(startTs, endTs);
  }

  /** 완료된 근속 연수(달력 기준) */
  function completedYears(startTs, endTs) {
    var s = new Date(startTs);
    var e = new Date(endTs);
    var y = e.getUTCFullYear() - s.getUTCFullYear();
    var anniversary = Date.UTC(s.getUTCFullYear() + y, s.getUTCMonth(), s.getUTCDate());
    if (anniversary > endTs) y -= 1;
    return Math.max(0, y);
  }

  /** 세금 계산용 근속연수 — 1년 미만 끝수는 1년으로 올림 */
  function taxServiceYears(startTs, endTs) {
    var y = completedYears(startTs, endTs);
    var s = new Date(startTs);
    var anniversary = Date.UTC(s.getUTCFullYear() + y, s.getUTCMonth(), s.getUTCDate());
    if (anniversary === endTs) return Math.max(1, y);
    return Math.max(1, y + 1);
  }

  /** 근속연수공제 (소득세법 제48조, 2023년 이후 퇴직분) */
  function serviceYearDeduction(years) {
    var n = Math.max(0, Math.floor(years));
    if (n <= 5) return 1000000 * n;
    if (n <= 10) return 5000000 + 2000000 * (n - 5);
    if (n <= 20) return 15000000 + 2500000 * (n - 10);
    return 40000000 + 3000000 * (n - 20);
  }

  /** 환산급여공제 (소득세법 제48조 제1항 제2호) */
  function convertedWageDeduction(wage) {
    var w = Math.max(0, wage);
    if (w <= 8000000) return w;
    if (w <= 70000000) return 8000000 + (w - 8000000) * 0.6;
    if (w <= 100000000) return 45200000 + (w - 70000000) * 0.55;
    if (w <= 300000000) return 61700000 + (w - 100000000) * 0.45;
    return 151700000 + (w - 300000000) * 0.35;
  }

  /**
   * @param {Object} input
   *  startDate      입사일 'YYYY-MM-DD'
   *  endDate        퇴사일(마지막 근무일) 'YYYY-MM-DD'
   *  last3MonthsPay 최근 3개월 급여 총액(세전, 원)
   *  annualBonus    연간 상여금 총액(원) — 3/12만 반영
   *  annualLeavePay 연간 연차수당(원) — 3/12만 반영
   */
  function compute(input) {
    input = input || {};
    var result = {
      valid: false,
      days: 0,
      years: 0,
      taxYears: 0,
      periodDays: 0,
      avgBasis: 0,
      dailyAvg: 0,
      severance: 0,
      serviceDeduction: 0,
      convertedWage: 0,
      convertedDeduction: 0,
      taxBase: 0,
      convertedTax: 0,
      tax: 0,
      localTax: 0,
      taxTotal: 0,
      net: 0,
      effectiveRate: 0,
      notes: []
    };

    var start = parseDate(input.startDate);
    var end = parseDate(input.endDate);
    var pay = Math.max(0, input.last3MonthsPay || 0);
    var bonus = Math.max(0, input.annualBonus || 0);
    var leavePay = Math.max(0, input.annualLeavePay || 0);

    if (start === null || end === null) {
      result.notes.push("입사일과 퇴사일을 모두 선택하면 재직일수와 퇴직금이 계산됩니다.");
      return result;
    }
    if (end < start) {
      result.notes.push("퇴사일이 입사일보다 빠릅니다. 날짜를 다시 확인해 주세요.");
      return result;
    }
    if (pay <= 0) {
      result.notes.push("최근 3개월 급여 총액을 입력하면 1일 평균임금과 퇴직금이 계산됩니다.");
      result.days = daysInclusive(start, end);
      result.years = result.days / 365;
      return result;
    }

    var days = daysInclusive(start, end);
    var periodDays = averagePeriodDays(end);
    var bonusPart = (bonus + leavePay) * 3 / 12;
    var avgBasis = pay + bonusPart;
    var dailyAvg = avgBasis / periodDays;

    // 1년 미만 계속근로는 법정 퇴직금 지급 대상이 아닙니다.
    var eligible = days >= 365;
    var severance = eligible ? Math.floor(dailyAvg * 30 * days / 365) : 0;

    result.valid = true;
    result.days = days;
    result.years = days / 365;
    result.taxYears = taxServiceYears(start, end);
    result.periodDays = periodDays;
    result.avgBasis = avgBasis;
    result.dailyAvg = dailyAvg;
    result.severance = severance;

    if (!eligible) {
      result.notes.push("계속근로기간이 1년 미만이면 근로자퇴직급여 보장법상 법정 퇴직금 지급 대상이 아닙니다(1일 평균임금 " +
        comma(dailyAvg) + "원). 사내 규정이나 근로계약에서 별도로 정한 경우에만 지급됩니다.");
      result.notes.push("재직일수 " + days + "일 · 근속 " + result.years.toFixed(2) + "년(세금 계산 시 " + result.taxYears + "년)으로 계산했습니다.");
      return result;
    }

    // 퇴직소득세
    var taxYears = result.taxYears;
    var serviceDeduction = Math.min(severance, serviceYearDeduction(taxYears));
    var afterService = Math.max(0, severance - serviceDeduction);
    var convertedWage = Math.floor(afterService * 12 / taxYears);
    var convertedDeduction = Math.min(convertedWage, Math.floor(convertedWageDeduction(convertedWage)));
    var taxBase = Math.max(0, Math.floor(convertedWage - convertedDeduction));
    var bracket = bracketOf(taxBase);
    var convertedTax = Math.max(0, taxBase * bracket.rate - bracket.progressive);
    var tax = Math.floor(convertedTax * taxYears / 12);
    var localTax = Math.floor(tax * 0.10);

    result.serviceDeduction = serviceDeduction;
    result.convertedWage = convertedWage;
    result.convertedDeduction = convertedDeduction;
    result.taxBase = taxBase;
    result.convertedTax = convertedTax;
    result.tax = tax;
    result.localTax = localTax;
    result.taxTotal = tax + localTax;
    result.net = severance - result.taxTotal;
    result.effectiveRate = severance > 0 ? (result.taxTotal / severance) * 100 : 0;

    result.notes.push("평균임금은 퇴직 전 3개월(" + periodDays + "일) 임금총액에 상여금·연차수당의 3/12을 더해 계산했습니다.");
    result.notes.push("퇴직소득세는 근속연수 " + taxYears + "년 기준으로 근속연수공제 → 환산급여 → 환산급여공제 → 기본세율 → 연분연승 순서로 계산했습니다.");
    if (result.taxTotal === 0) {
      result.notes.push("공제만으로 과세표준이 0원이 되어 떼는 세금이 없습니다.");
    }
    result.notes.push("중간정산을 받았거나 DC형·IRP로 적립한 금액, 임원 퇴직금 한도는 반영하지 않았습니다. 실제 세액은 퇴직소득 원천징수영수증으로 확인하세요.");

    return result;
  }

  function comma(n) {
    if (!isFinite(n)) return "0";
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  /* ------------------------- 화면 연결 ------------------------- */

  function init() {
    var form = document.getElementById("sev-form");
    if (!form) return;
    var App = window.App;

    var el = {
      start: document.getElementById("sev-start"),
      end: document.getElementById("sev-end"),
      pay: document.getElementById("sev-pay"),
      bonus: document.getElementById("sev-bonus"),
      leave: document.getElementById("sev-leave")
    };

    var out = {
      total: document.getElementById("sev-total"),
      totalSub: document.getElementById("sev-total-sub"),
      days: document.getElementById("sev-days"),
      years: document.getElementById("sev-years"),
      taxYears: document.getElementById("sev-tax-years"),
      periodDays: document.getElementById("sev-period-days"),
      basis: document.getElementById("sev-basis"),
      daily: document.getElementById("sev-daily"),
      serviceDeduction: document.getElementById("sev-service-deduction"),
      converted: document.getElementById("sev-converted"),
      convertedDeduction: document.getElementById("sev-converted-deduction"),
      taxBase: document.getElementById("sev-tax-base"),
      tax: document.getElementById("sev-tax"),
      local: document.getElementById("sev-local"),
      taxTotal: document.getElementById("sev-tax-total"),
      net: document.getElementById("sev-net"),
      rate: document.getElementById("sev-rate"),
      badge: document.getElementById("sev-badge"),
      note: document.getElementById("sev-note"),
      box: document.getElementById("sev-result-box"),
      summary: document.getElementById("sev-summary")
    };

    function money(n) {
      return comma(n) + "원";
    }

    function read() {
      return {
        startDate: el.start.value,
        endDate: el.end.value,
        last3MonthsPay: App.toNumber(el.pay.value),
        annualBonus: App.toNumber(el.bonus.value),
        annualLeavePay: App.toNumber(el.leave.value)
      };
    }

    function render() {
      var input = read();
      var r = compute(input);
      var ready = r.valid;

      out.total.textContent = ready ? comma(r.severance) : "—";
      out.days.textContent = r.days > 0 ? comma(r.days) + "일" : "—";
      out.years.textContent = r.days > 0 ? r.years.toFixed(2) + "년" : "—";
      out.taxYears.textContent = r.days > 0 ? r.taxYears + "년" : "—";
      out.periodDays.textContent = r.periodDays > 0 ? r.periodDays + "일" : "—";
      out.basis.textContent = ready ? money(r.avgBasis) : "—";
      out.daily.textContent = ready ? comma(r.dailyAvg) + "원" : "—";
      out.serviceDeduction.textContent = ready ? money(r.serviceDeduction) : "—";
      out.converted.textContent = ready ? money(r.convertedWage) : "—";
      out.convertedDeduction.textContent = ready ? money(r.convertedDeduction) : "—";
      out.taxBase.textContent = ready ? money(r.taxBase) : "—";
      out.tax.textContent = ready ? money(r.tax) : "—";
      out.local.textContent = ready ? money(r.localTax) : "—";
      out.taxTotal.textContent = ready ? money(r.taxTotal) : "—";
      out.net.textContent = ready ? money(r.net) : "—";
      out.rate.textContent = ready && r.severance > 0 ? r.effectiveRate.toFixed(2) + "%" : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = r.days > 0
          ? "최근 3개월 급여를 입력하면 예상 퇴직금이 계산됩니다."
          : "입사일과 퇴사일을 선택하면 예상 퇴직금이 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else if (r.severance === 0) {
        out.box.classList.add("is-warn");
        out.totalSub.textContent = "계속근로 1년 미만은 법정 퇴직금 지급 대상이 아닙니다.";
        out.badge.textContent = "1년 미만";
        out.badge.className = "pill warn";
      } else {
        out.totalSub.textContent = "1일 평균임금 " + comma(r.dailyAvg) + "원 × 30일 × (" +
          r.days + "일 ÷ 365) · 세후 실수령 " + money(r.net);
        out.badge.textContent = r.taxTotal === 0 ? "세금 없음" : "퇴직소득세 반영";
        out.badge.className = "pill " + (r.taxTotal === 0 ? "good" : "neutral");
      }

      out.note.innerHTML = "";
      r.notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.summary.textContent = r.days > 0
        ? "재직 " + r.days + "일 · 근속 " + r.years.toFixed(2) + "년 · 3개월 급여 " + money(input.last3MonthsPay) +
          (input.annualBonus > 0 ? " · 상여금 " + money(input.annualBonus) : "") +
          (input.annualLeavePay > 0 ? " · 연차수당 " + money(input.annualLeavePay) : "")
        : "";

      App.setQuery({
        s: input.startDate || "",
        e: input.endDate || "",
        p: input.last3MonthsPay || "",
        b: input.annualBonus || "",
        l: input.annualLeavePay || ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.s) el.start.value = q.s;
      if (q.e) el.end.value = q.e;
      if (q.p) el.pay.value = App.comma(App.toNumber(q.p));
      if (q.b) el.bonus.value = App.comma(App.toNumber(q.b));
      if (q.l) el.leave.value = App.comma(App.toNumber(q.l));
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
    document.body.setAttribute("data-ready", "true");
  }

  window.CalcSeverance = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
