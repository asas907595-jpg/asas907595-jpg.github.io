/* ==========================================================================
   전월세 전환율·적정 월세 계산기
   근거: 주택임대차보호법 제7조의2(월차임 전환 시 산정률의 제한),
         같은 법 시행령 제9조(월차임 전환 시 산정률)
   - 법정 상한 = min(연 10%, 한국은행 기준금리 + 연 2%p)
     · 2026-11-26 기준금리 3.25% → 상한 5.25%
   - 전세 → 월세: (전세보증금 − 조정 후 보증금) × 전환율 ÷ 12
   - 월세 → 전세: 월세 × 12 ÷ 전환율
   ========================================================================== */
(function () {
  "use strict";

  var LEGAL_MAX = 0.10;   // 시행령 제9조 제1항: 연 1할
  var BASE_SPREAD = 2;    // 시행령 제9조 제2항: 기준금리 + 연 2%p

  function legalCapRate(baseRatePct) {
    var byBase = (Math.max(0, baseRatePct) + BASE_SPREAD) / 100;
    return Math.min(LEGAL_MAX, byBase);
  }

  function rateRows(rate, cap) {
    var list = [0.04, 0.045, 0.05, rate, cap, 0.06];
    var seen = {};
    var out = [];
    list.forEach(function (r) {
      if (!(r > 0)) return;
      var key = (Math.round(r * 10000) / 10000).toFixed(4);
      if (seen[key]) return;
      seen[key] = 1;
      out.push(Math.round(r * 10000) / 10000);
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  /**
   * @param {Object} input
   *  mode       'toMonthly' | 'toJeonse'
   *  deposit    전세보증금(원)
   *  newDeposit 조정 후 보증금(원) — 월세로 돌리지 않고 남기는 보증금
   *  monthly    현재 월세(원) — mode가 toJeonse일 때
   *  rate       적용 전환율(연 %, 예: 5.25)
   *  baseRate   한국은행 기준금리(연 %)
   */
  function compute(input) {
    var mode = input.mode === "toJeonse" ? "toJeonse" : "toMonthly";
    var deposit = Math.max(0, input.deposit || 0);
    var newDeposit = Math.max(0, input.newDeposit || 0);
    var monthly = Math.max(0, input.monthly || 0);
    var baseRate = Math.max(0, input.baseRate || 0);
    var cap = legalCapRate(baseRate);
    var rate = Math.max(0, input.rate || 0) / 100;

    var result = {
      mode: mode,
      legalCap: cap,
      rate: rate,
      baseRate: baseRate,
      switched: 0,
      monthlyAtRate: 0,
      monthlyAtCap: 0,
      annualAtRate: 0,
      convertedDeposit: 0,
      depositAtCap: 0,
      impliedDeposit: 0,
      effectiveRate: rate,
      exceed: false,
      valid: false,
      table: [],
      notes: []
    };

    if (mode === "toMonthly") {
      result.switched = Math.max(0, deposit - newDeposit);
      result.valid = deposit > 0 && result.switched > 0 && rate > 0;
      if (result.valid) {
        result.monthlyAtRate = Math.floor(result.switched * rate / 12);
        result.monthlyAtCap = Math.floor(result.switched * cap / 12);
        result.annualAtRate = result.monthlyAtRate * 12;
        result.exceed = rate > cap + 1e-12;
      }
    } else {
      result.valid = monthly > 0 && rate > 0;
      if (result.valid) {
        result.convertedDeposit = Math.round(monthly * 12 / rate);
        result.depositAtCap = Math.round(monthly * 12 / cap);
        result.impliedDeposit = newDeposit + result.convertedDeposit;
        result.monthlyAtRate = monthly;
        result.exceed = rate > cap + 1e-12;
      }
    }

    if (result.valid) {
      rateRows(rate, cap).forEach(function (r) {
        var row = { rate: r, isCap: Math.abs(r - cap) < 1e-9, isApplied: Math.abs(r - rate) < 1e-9 };
        if (mode === "toMonthly") {
          row.value = Math.floor(result.switched * r / 12);
        } else {
          row.value = Math.round(monthly * 12 / r);
        }
        result.table.push(row);
      });
    }

    if (result.valid && result.exceed) {
      result.notes.push("입력한 전환율 " + (rate * 100).toFixed(2).replace(/\.?0+$/, "") +
        "%는 법정 상한 " + (cap * 100).toFixed(2).replace(/\.?0+$/, "") + "%를 넘습니다. 상한을 넘는 부분의 월차임은 임차인에게 불리한 약정으로 효력이 부정될 수 있습니다(주택임대차보호법 제7조의2).");
    }
    return result;
  }

  function pct(rate) {
    return (rate * 100).toFixed(2).replace(/\.?0+$/, "") + "%";
  }

  function init() {
    var form = document.getElementById("jr-form");
    if (!form) return;
    var App = window.App;

    var el = {
      mode: document.getElementById("jr-mode"),
      deposit: document.getElementById("jr-deposit"),
      newDeposit: document.getElementById("jr-new-deposit"),
      monthly: document.getElementById("jr-monthly"),
      monthlyField: document.getElementById("jr-monthly-field"),
      rate: document.getElementById("jr-rate"),
      baseRate: document.getElementById("jr-base")
    };

    var out = {
      total: document.getElementById("jr-total"),
      unit: document.getElementById("jr-total-unit"),
      totalSub: document.getElementById("jr-total-sub"),
      badge: document.getElementById("jr-badge"),
      switched: document.getElementById("jr-switched"),
      rateView: document.getElementById("jr-rate-view"),
      cap: document.getElementById("jr-cap"),
      capMonthly: document.getElementById("jr-cap-monthly"),
      annual: document.getElementById("jr-annual"),
      effective: document.getElementById("jr-effective"),
      depositLabel: document.getElementById("jr-deposit-label"),
      newDepositLabel: document.getElementById("jr-new-deposit-label"),
      note: document.getElementById("jr-note"),
      summary: document.getElementById("jr-summary"),
      tableBody: document.getElementById("jr-table-body"),
      compareBody: document.getElementById("jr-compare-body"),
      box: document.getElementById("jr-result-box")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function read() {
      return {
        mode: el.mode.value,
        deposit: App.toNumber(el.deposit.value),
        newDeposit: App.toNumber(el.newDeposit.value),
        monthly: App.toNumber(el.monthly.value),
        rate: App.toNumber(el.rate.value),
        baseRate: App.toNumber(el.baseRate.value)
      };
    }

    function render() {
      var input = read();
      var toMonthly = input.mode !== "toJeonse";
      el.monthlyField.hidden = toMonthly;
      out.depositLabel.textContent = toMonthly ? "전세보증금" : "환산할 기준 보증금";
      out.newDepositLabel.textContent = toMonthly ? "조정 후 보증금 (남길 보증금)" : "현재 보증금";

      var r = compute(input);
      out.box.classList.remove("is-zero", "is-warn");

      if (!r.valid) {
        out.total.textContent = "—";
        out.unit.textContent = toMonthly ? "원 / 월" : "원";
        out.totalSub.textContent = toMonthly
          ? "전세보증금과 조정 후 보증금을 입력하면 적정 월세가 계산됩니다."
          : "월세와 전환율을 입력하면 환산 보증금이 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
        out.switched.textContent = "—";
        out.rateView.textContent = "—";
        out.cap.textContent = pct(r.legalCap) + " (기준금리 " + input.baseRate + "% + 2%p)";
        out.capMonthly.textContent = "—";
        out.annual.textContent = "—";
        out.effective.textContent = "—";
        out.summary.textContent = "";
      } else {
        if (toMonthly) {
          out.total.textContent = App.comma(r.monthlyAtRate);
          out.unit.textContent = "원 / 월";
          out.totalSub.textContent = "전환금액 " + money(r.switched) + " × " + pct(r.rate) +
            " ÷ 12 · 상한 기준 " + money(r.monthlyAtCap) + "/월";
        } else {
          out.total.textContent = App.comma(r.convertedDeposit);
          out.unit.textContent = "원 (환산 보증금)";
          out.totalSub.textContent = "월세 " + money(input.monthly) + " × 12 ÷ " + pct(r.rate) +
            " · 합산 보증금 " + money(r.impliedDeposit);
        }
        if (r.exceed) {
          out.badge.textContent = "법정 상한 초과";
          out.badge.className = "pill bad";
          out.box.classList.add("is-warn");
        } else {
          out.badge.textContent = "법정 상한 내";
          out.badge.className = "pill good";
        }
        out.switched.textContent = toMonthly
          ? money(r.switched)
          : money(input.monthly * 12) + " (연 월세)";
        out.rateView.textContent = pct(r.rate) + (r.exceed ? " (상한 초과)" : " (상한 이내)");
        out.cap.textContent = pct(r.legalCap) + " (기준금리 " + input.baseRate + "% + 2%p)";
        out.capMonthly.textContent = toMonthly
          ? money(r.monthlyAtCap) + " / 월"
          : money(r.depositAtCap) + " (최소 보증금)";
        out.annual.textContent = toMonthly
          ? money(r.annualAtRate) + " (연)"
          : money(input.monthly * 12) + " (연)";
        out.effective.textContent = pct(r.effectiveRate);
        out.summary.textContent = toMonthly
          ? "전세 " + money(input.deposit) + " → 보증금 " + money(input.newDeposit) + " + 월 " + money(r.monthlyAtRate)
          : "보증금 " + money(input.newDeposit) + " + 월 " + money(input.monthly) + " → 전세 환산 " + money(r.impliedDeposit);
      }

      out.note.innerHTML = "";
      var notes = r.notes.slice();
      notes.push("법정 상한은 한국은행 기준금리 + 연 2%p와 연 10% 중 낮은 비율입니다. 기준금리가 바뀌면 상한도 함께 바뀝니다.");
      notes.push("전환율은 당사자가 협의해 정할 수 있지만 상한을 넘을 수 없습니다. 계약갱신요구권을 행사하거나 계약 중 증액을 청구할 때는 보증금·월세를 5%까지만 올릴 수 있습니다.");
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      // 전환율별 표
      out.tableBody.innerHTML = "";
      if (r.valid) {
        r.table.forEach(function (row) {
          var tr = document.createElement("tr");
          if (row.isApplied) tr.className = "is-highlight";
          var label = pct(row.rate) + (row.isCap ? " (법정 상한)" : "");
          tr.innerHTML = "<td>" + label + "</td><td>" +
            (toMonthly ? money(row.value) + " / 월" : money(row.value)) + "</td>";
          out.tableBody.appendChild(tr);
        });
      } else {
        var empty = document.createElement("tr");
        empty.innerHTML = '<td colspan="2" style="text-align:center;color:#8b95a5">금액을 입력하면 전환율별 금액이 표시됩니다</td>';
        out.tableBody.appendChild(empty);
      }

      // 상한 대비 비교표 (전세 → 월세일 때만 의미 있는 금액)
      out.compareBody.innerHTML = "";
      if (r.valid) {
        var rows = toMonthly
          ? [
              ["입력한 전환율 " + pct(r.rate), money(r.monthlyAtRate) + " / 월", money(r.annualAtRate)],
              ["법정 상한 " + pct(r.legalCap), money(r.monthlyAtCap) + " / 월", money(r.monthlyAtCap * 12)]
            ]
          : [
              ["입력한 전환율 " + pct(r.rate), money(r.convertedDeposit), money(r.impliedDeposit)],
              ["법정 상한 " + pct(r.legalCap), money(r.depositAtCap), money(input.newDeposit + r.depositAtCap)]
            ];
        rows.forEach(function (cells, i) {
          var tr = document.createElement("tr");
          if (i === 1) tr.className = "is-highlight";
          tr.innerHTML = "<td>" + cells[0] + "</td><td>" + cells[1] + "</td><td>" + cells[2] + "</td>";
          out.compareBody.appendChild(tr);
        });
      } else {
        var empty2 = document.createElement("tr");
        empty2.innerHTML = '<td colspan="3" style="text-align:center;color:#8b95a5">금액을 입력하면 비교표가 표시됩니다</td>';
        out.compareBody.appendChild(empty2);
      }

      App.setQuery({
        m: input.mode,
        d: input.deposit || "",
        n: input.newDeposit || "",
        w: input.monthly || "",
        r: input.rate || "",
        b: input.baseRate || ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.m) el.mode.value = q.m;
      if (q.d) el.deposit.value = App.comma(App.toNumber(q.d));
      if (q.n) el.newDeposit.value = App.comma(App.toNumber(q.n));
      if (q.w) el.monthly.value = App.comma(App.toNumber(q.w));
      if (q.r) el.rate.value = q.r;
      if (q.b) el.baseRate.value = q.b;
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

  window.CalcJeonse = { compute: compute, legalCapRate: legalCapRate };
  document.addEventListener("DOMContentLoaded", init);
})();
