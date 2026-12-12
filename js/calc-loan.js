/* ==========================================================================
   대출 이자 & 상환방식 비교 계산기
   - 원리금균등분할상환 / 원금균등분할상환 / 만기일시상환
   - 월 단위 시뮬레이션으로 총 이자·총 상환액을 계산합니다.
   ========================================================================== */
(function () {
  "use strict";

  var MAX_MONTHS = 600; // 50년

  function simulate(principal, annualRate, months, method) {
    var i = annualRate / 100 / 12;
    var n = months;
    var first, last, totalInterest = 0, totalPayment = 0, payments = [];

    if (method === "equal") {
      var monthly = i === 0 ? principal / n : (principal * i) / (1 - Math.pow(1 + i, -n));
      first = monthly;
      last = monthly;
      totalPayment = monthly * n;
      totalInterest = totalPayment - principal;
      payments = null;
    } else if (method === "principal") {
      var principalPart = principal / n;
      var remaining = principal;
      first = 0;
      for (var m = 0; m < n; m++) {
        var interest = remaining * i;
        var pay = principalPart + interest;
        if (m === 0) first = pay;
        last = pay;
        totalInterest += interest;
        totalPayment += pay;
        remaining -= principalPart;
      }
    } else {
      // 만기일시상환: 매달 이자만, 만기에 원금
      var monthlyInterest = principal * i;
      first = monthlyInterest;
      last = monthlyInterest + principal;
      totalInterest = monthlyInterest * n;
      totalPayment = principal + totalInterest;
    }

    return {
      method: method,
      monthlyPayment: method === "equal" ? first : null,
      firstPayment: Math.round(first),
      lastPayment: Math.round(last),
      averagePayment: Math.round(totalPayment / n),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(totalPayment),
      principalPart: Math.round(principal)
    };
  }

  function compute(input) {
    var principal = Math.max(0, input.principal || 0);
    var annualRate = Math.max(0, Math.min(input.annualRate || 0, 100));
    var months = Math.round(Math.max(0, Math.min(input.months || 0, MAX_MONTHS)));
    var method = input.method || "equal";

    var result = {
      principal: principal,
      months: months,
      annualRate: annualRate,
      monthlyRate: annualRate / 100 / 12,
      valid: principal > 0 && months > 0,
      selected: null,
      methods: {},
      interestRatio: 0
    };

    if (!result.valid) return result;

    ["equal", "principal", "bullet"].forEach(function (m) {
      result.methods[m] = simulate(principal, annualRate, months, m);
    });
    result.selected = result.methods[method] || result.methods.equal;
    result.interestRatio = principal > 0 ? result.selected.totalInterest / principal : 0;

    return result;
  }

  var METHOD_LABEL = {
    equal: "원리금균등분할상환",
    principal: "원금균등분할상환",
    bullet: "만기일시상환"
  };

  function init() {
    var form = document.getElementById("loan-form");
    if (!form) return;
    var App = window.App;

    var el = {
      principal: document.getElementById("loan-principal"),
      rate: document.getElementById("loan-rate"),
      term: document.getElementById("loan-term"),
      unit: document.getElementById("loan-term-unit"),
      methods: form.querySelectorAll('input[name="loan-method"]')
    };

    var out = {
      total: document.getElementById("loan-first"),
      totalSub: document.getElementById("loan-first-sub"),
      avg: document.getElementById("loan-avg"),
      interest: document.getElementById("loan-interest"),
      repay: document.getElementById("loan-repay"),
      ratio: document.getElementById("loan-ratio"),
      methodName: document.getElementById("loan-method-name"),
      badge: document.getElementById("loan-badge"),
      note: document.getElementById("loan-note"),
      compare: document.getElementById("loan-compare-body"),
      box: document.getElementById("loan-result-box"),
      summary: document.getElementById("loan-summary"),
      chart: document.getElementById("loan-chart")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function currentMethod() {
      for (var i = 0; i < el.methods.length; i++) {
        if (el.methods[i].checked) return el.methods[i].value;
      }
      return "equal";
    }

    function read() {
      var unit = el.unit.value === "year" ? 12 : 1;
      var termValue = App.clampNumber(el.term.value, 0, el.unit.value === "year" ? 50 : 600);
      return {
        principal: App.toNumber(el.principal.value),
        annualRate: App.clampNumber(el.rate.value, 0, 100),
        months: Math.round(termValue * unit),
        method: currentMethod()
      };
    }

    function render() {
      var input = read();
      var r = compute(input);
      var ready = r.valid;

      out.methodName.textContent = METHOD_LABEL[input.method];
      out.total.textContent = ready ? App.comma(r.selected.firstPayment) : "—";
      out.avg.textContent = ready ? money(r.selected.averagePayment) : "—";
      out.interest.textContent = ready ? money(r.selected.totalInterest) : "—";
      out.repay.textContent = ready ? money(r.selected.totalPayment) : "—";
      out.ratio.textContent = ready ? (r.interestRatio * 100).toFixed(1) + "%" : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = "대출원금과 기간을 입력하면 매달 납입금이 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else {
        out.totalSub.textContent = METHOD_LABEL[input.method] + " · " + r.months + "개월(약 " +
          Math.round((r.months / 12) * 10) / 10 + "년) · 연 " + input.annualRate + "%";
        out.badge.textContent = input.method === "bullet" ? "만기 일시상환" : input.method === "principal" ? "원금균등" : "원리금균등";
        out.badge.className = "pill neutral";
      }

      var notes = [];
      if (ready) {
        if (input.method === "bullet") {
          notes.push("만기일시상환은 매달 이자만 내다가 만기에 원금을 한꺼번에 갚습니다. 월 부담은 가장 적지만 총 이자는 가장 많고, 만기 때 목돈 마련 계획이 필요합니다.");
        }
        if (input.method === "equal") {
          notes.push("원리금균등분할상환은 매달 납입액이 같아 가계 계획을 세우기 쉽습니다. 초기에는 이자 비중이 크고 원금은 천천히 줄어듭니다.");
        }
        if (input.method === "principal") {
          notes.push("원금균등분할상환은 첫 달 부담이 가장 크지만 원금이 빨리 줄어 총 이자가 가장 적습니다. 소득이 안정적이고 초기 여유가 있을 때 유리합니다.");
        }
        notes.push("중도상환수수료(통상 상환금액의 0.5~1.4%, 3년 경과 시 면제 등)는 별도입니다. 실제 금리는 은행별 우대금리·기준금리에 따라 달라집니다.");
      }
      out.note.innerHTML = "";
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      // 3가지 방식 비교표
      out.compare.innerHTML = "";
      if (ready) {
        ["equal", "principal", "bullet"].forEach(function (m) {
          var d = r.methods[m];
          var tr = document.createElement("tr");
          if (m === input.method) tr.className = "is-highlight";
          tr.innerHTML =
            "<td>" + METHOD_LABEL[m] + "</td>" +
            "<td>" + money(d.firstPayment) + "</td>" +
            "<td>" + money(d.lastPayment) + "</td>" +
            "<td>" + money(d.totalInterest) + "</td>" +
            "<td>" + money(d.totalPayment) + "</td>";
          out.compare.appendChild(tr);
        });
      } else {
        var empty = document.createElement("tr");
        empty.innerHTML = '<td colspan="5" style="text-align:center;color:#8b95a5">대출 조건을 입력하면 세 가지 상환방식이 비교됩니다</td>';
        out.compare.appendChild(empty);
      }

      // 간단한 막대 비교(총 이자)
      if (out.chart) {
        out.chart.innerHTML = "";
        if (ready) {
          var maxInterest = Math.max(
            r.methods.equal.totalInterest,
            r.methods.principal.totalInterest,
            r.methods.bullet.totalInterest,
            1
          );
          ["equal", "principal", "bullet"].forEach(function (m) {
            var d = r.methods[m];
            var pct = Math.max(2, Math.round((d.totalInterest / maxInterest) * 100));
            var row = document.createElement("div");
            row.style.cssText = "margin:0 0 8px";
            row.innerHTML =
              '<div style="display:flex;justify-content:space-between;font-size:.8rem;color:#5f6b7c;margin-bottom:3px">' +
              "<span>" + METHOD_LABEL[m] + "</span><span>" + money(d.totalInterest) + "</span></div>" +
              '<div style="height:8px;border-radius:999px;background:#e8eef8;overflow:hidden">' +
              '<div style="height:100%;width:' + pct + '%;background:' + (m === input.method ? "#2563eb" : "#93b4e6") + '"></div></div>';
            out.chart.appendChild(row);
          });
        }
      }

      out.summary.textContent = ready
        ? "원금 " + money(input.principal) + " · 연 " + input.annualRate + "% · " + r.months + "개월"
        : "";

      App.setQuery({
        p: input.principal || "",
        r: input.annualRate || "",
        t: el.term.value,
        u: el.unit.value,
        m: input.method
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.p) el.principal.value = App.comma(App.toNumber(q.p));
      if (q.r) el.rate.value = q.r;
      if (q.t) el.term.value = q.t;
      if (q.u) el.unit.value = q.u;
      if (q.m) {
        for (var i = 0; i < el.methods.length; i++) {
          el.methods[i].checked = el.methods[i].value === q.m;
        }
      }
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

  window.CalcLoan = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
