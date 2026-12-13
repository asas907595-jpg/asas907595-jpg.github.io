/* ==========================================================================
   증여세 계산기
   근거: 상속세 및 증여세법(2026.1.1 시행, 법률 제21219호)
   - 제53조 증여재산공제(10년 누계): 배우자 6억, 직계존속 5천만(미성년 2천만),
     직계비속 5천만, 4촌 이내 혈족·3촌 이내 인척 1천만
   - 제53조의2 혼인·출산 증여재산공제: 직계존속에게서 1억(별도, 합계 1억 한도)
   - 제47조: 동일인 10년 이내 증여 과세가액 1천만 원 이상이면 합산
   - 제55조 과세최저한 50만 원, 제56조·제26조 세율 10~50%
   - 제57조 세대생략 할증 30%(미성년 20억 초과 40%)
   - 제69조 신고세액공제 3%(산출세액 + 할증)
   ========================================================================== */
(function () {
  "use strict";

  var DEDUCTION = {
    spouse: 600000000,
    parent: 50000000,       // 증여자가 부모(직계존속)
    grandparent: 50000000,  // 증여자가 조부모(직계존속·세대생략)
    child: 50000000,        // 증여자가 자녀(직계비속)
    relative: 10000000,
    other: 0
  };

  var MINOR_PARENT_DEDUCTION = 20000000;

  // [과세표준 상한, 세율, 누진공제]
  var BRACKETS = [
    [100000000, 0.10, 0],
    [500000000, 0.20, 10000000],
    [1000000000, 0.30, 60000000],
    [3000000000, 0.40, 160000000],
    [Infinity, 0.50, 460000000]
  ];

  var MERGE_THRESHOLD = 10000000;   // 10년 합산 기준 1천만 원
  var MIN_TAX_BASE = 500000;        // 과세최저한 50만 원
  var FILING_CREDIT = 0.03;         // 신고세액공제 3%

  function bracketFor(base) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i][0]) return { rate: BRACKETS[i][1], progressive: BRACKETS[i][2], index: i };
    }
    var last = BRACKETS[BRACKETS.length - 1];
    return { rate: last[1], progressive: last[2], index: BRACKETS.length - 1 };
  }

  function deductionLimit(relation, minor) {
    if ((relation === "parent" || relation === "grandparent") && minor) return MINOR_PARENT_DEDUCTION;
    var v = DEDUCTION[relation];
    return typeof v === "number" ? v : 0;
  }

  function relationLabel(relation, minor) {
    if (relation === "spouse") return "배우자에게 받음";
    if (relation === "parent") return "부모에게 받음" + (minor ? " · 미성년" : "");
    if (relation === "grandparent") return "조부모에게 받음(세대생략)" + (minor ? " · 미성년" : "");
    if (relation === "child") return "자녀에게 받음";
    if (relation === "relative") return "기타친족에게 받음";
    return "타인에게 받음(공제 없음)";
  }

  function taxOn(base) {
    if (base < MIN_TAX_BASE) return { tax: 0, rate: 0, progressive: 0, applied: 0 };
    var b = bracketFor(base);
    var tax = Math.max(0, Math.floor(base * b.rate - b.progressive));
    return { tax: tax, rate: b.rate, progressive: b.progressive, applied: b.index };
  }

  /**
   * @param {Object} input
   *  relation   'spouse' | 'parent' | 'grandparent' | 'child' | 'relative' | 'other'
   *             (증여자가 수증자의 무엇인지 기준)
   *  minor      수증자가 미성년자인지
   *  amount     이번 증여재산가액(원)
   *  prior      10년 이내 동일인(직계존속은 부부 합산) 증여 과세가액 합계(원)
   *  priorTax   그때 낸 증여세(기납부세액, 원)
   *  marriage   혼인·출산 증여재산공제 적용 여부
   *  filing     자진신고 세액공제 적용 여부
   */
  function compute(input) {
    var relation = input.relation || "child";
    var minor = !!input.minor;
    var amount = Math.max(0, input.amount || 0);
    var prior = Math.max(0, input.prior || 0);
    var priorTax = Math.max(0, input.priorTax || 0);
    var marriage = !!input.marriage;
    var filing = input.filing === undefined ? true : !!input.filing;

    var limit = deductionLimit(relation, minor);
    var marriageGift = marriage && (relation === "parent" || relation === "grandparent") ? 100000000 : 0;
    var mergedPrior = prior >= MERGE_THRESHOLD ? prior : 0;
    var giftBase = amount + mergedPrior;
    var deductionCap = limit + marriageGift;
    var deduction = Math.min(deductionCap, giftBase);
    var taxBase = Math.max(0, giftBase - deduction);

    var t = taxOn(taxBase);
    var calculatedTax = t.tax;

    var generationSkip = relation === "grandparent";
    var skipRate = generationSkip ? (minor && amount > 2000000000 ? 0.40 : 0.30) : 0;
    var surcharge = Math.floor(calculatedTax * skipRate);
    var taxBeforeCredit = calculatedTax + surcharge;

    var filingCredit = filing ? Math.floor(taxBeforeCredit * FILING_CREDIT) : 0;
    var priorCredit = Math.min(priorTax, Math.max(0, taxBeforeCredit - filingCredit));
    var totalTax = Math.max(0, taxBeforeCredit - filingCredit - priorCredit);

    var result = {
      valid: amount > 0,
      relation: relation,
      relationLabel: relationLabel(relation, minor),
      minor: minor,
      amount: amount,
      prior: prior,
      mergedPrior: mergedPrior,
      giftBase: giftBase,
      limit: limit,
      marriageGift: marriageGift,
      deductionCap: deductionCap,
      deduction: deduction,
      taxBase: taxBase,
      rate: t.rate,
      progressive: t.progressive,
      calculatedTax: calculatedTax,
      generationSkip: generationSkip,
      skipRate: skipRate,
      surcharge: surcharge,
      filingCredit: filingCredit,
      priorCredit: priorCredit,
      totalTax: totalTax,
      effectiveRate: amount > 0 ? totalTax / amount : 0,
      exempt: taxBase < MIN_TAX_BASE,
      fullyDeducted: giftBase > 0 && taxBase === 0,
      notes: [],
      table: []
    };

    if (result.valid && taxBase < MIN_TAX_BASE) {
      result.notes.push("과세표준이 50만 원 미만이라 증여세를 부과하지 않습니다(상속세 및 증여세법 제55조 제2항).");
    }
    if (prior > 0 && prior < MERGE_THRESHOLD) {
      result.notes.push("10년 이내 증여 과세가액이 1천만 원 미만이면 합산하지 않습니다(같은 법 제47조 제2항).");
    }
    if (marriage && !(relation === "parent" || relation === "grandparent")) {
      result.notes.push("혼인·출산 증여재산공제는 직계존속에게서 받은 경우에만 적용됩니다.");
    }
    if (generationSkip) {
      result.notes.push("조부모처럼 증여자의 자녀가 아닌 직계비속이 받으면 산출세액의 30%를 할증합니다. 미성년자가 20억 원을 넘겨 받으면 40%입니다(제57조).");
    }

    // 증여재산가액 구간별 비교표 (현재 관계·공제 기준, 10년 합산 제외)
    [50000000, 100000000, 300000000, 500000000, 1000000000].forEach(function (amt) {
      var ded = Math.min(deductionCap, amt);
      var base = Math.max(0, amt - ded);
      var calc = taxOn(base).tax;
      var sur = Math.floor(calc * skipRate);
      var credit = filing ? Math.floor((calc + sur) * FILING_CREDIT) : 0;
      result.table.push({
        amount: amt,
        deduction: ded,
        taxBase: base,
        total: Math.max(0, calc + sur - credit)
      });
    });

    return result;
  }

  function init() {
    var form = document.getElementById("gt-form");
    if (!form) return;
    var App = window.App;

    var el = {
      relation: document.getElementById("gt-relation"),
      minor: document.getElementById("gt-minor"),
      amount: document.getElementById("gt-amount"),
      prior: document.getElementById("gt-prior"),
      priorTax: document.getElementById("gt-prior-tax"),
      marriage: document.getElementById("gt-marriage"),
      filing: document.getElementById("gt-filing")
    };

    var out = {
      total: document.getElementById("gt-total"),
      totalSub: document.getElementById("gt-total-sub"),
      badge: document.getElementById("gt-badge"),
      limit: document.getElementById("gt-limit"),
      deduction: document.getElementById("gt-deduction"),
      taxBase: document.getElementById("gt-tax-base"),
      rate: document.getElementById("gt-rate"),
      calcTax: document.getElementById("gt-calc-tax"),
      surcharge: document.getElementById("gt-surcharge"),
      credit: document.getElementById("gt-credit"),
      effective: document.getElementById("gt-effective"),
      note: document.getElementById("gt-note"),
      summary: document.getElementById("gt-summary"),
      stepsBody: document.getElementById("gt-steps-body"),
      compareBody: document.getElementById("gt-compare-body"),
      box: document.getElementById("gt-result-box")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function read() {
      return {
        relation: el.relation.value,
        minor: el.minor.checked,
        amount: App.toNumber(el.amount.value),
        prior: App.toNumber(el.prior.value),
        priorTax: App.toNumber(el.priorTax.value),
        marriage: el.marriage.checked,
        filing: el.filing.checked
      };
    }

    function render() {
      var input = read();
      var minorAllowed = input.relation === "parent" || input.relation === "grandparent";
      el.minor.disabled = !minorAllowed;
      if (!minorAllowed && el.minor.checked) el.minor.checked = false;
      input.minor = el.minor.checked;

      var marriageAllowed = input.relation === "parent" || input.relation === "grandparent";
      el.marriage.disabled = !marriageAllowed;
      if (!marriageAllowed && el.marriage.checked) el.marriage.checked = false;
      input.marriage = el.marriage.checked;

      var r = compute(input);
      out.box.classList.remove("is-zero", "is-warn");

      out.limit.textContent = money(r.limit) + (r.marriageGift ? " + 혼인·출산 1억" : "");

      if (!r.valid) {
        out.total.textContent = "—";
        out.totalSub.textContent = "증여재산가액을 입력하면 예상 증여세가 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
        out.deduction.textContent = "—";
        out.taxBase.textContent = "—";
        out.rate.textContent = "—";
        out.calcTax.textContent = "—";
        out.surcharge.textContent = "—";
        out.credit.textContent = "—";
        out.effective.textContent = "—";
        out.summary.textContent = "";
      } else {
        out.total.textContent = App.comma(r.totalTax);
        out.deduction.textContent = money(r.deduction) + (r.deductionCap > r.deduction ? " (" + money(r.deductionCap) + " 한도)" : "");
        out.taxBase.textContent = money(r.taxBase);
        out.rate.textContent = r.taxBase > 0 ? (r.rate * 100).toFixed(0) + "% (누진공제 " + money(r.progressive) + ")" : "—";
        out.calcTax.textContent = money(r.calculatedTax);
        out.surcharge.textContent = r.generationSkip ? money(r.surcharge) + " (" + Math.round(r.skipRate * 100) + "%)" : "해당 없음";
        out.credit.textContent = money(r.filingCredit) + (r.priorCredit > 0 ? " + 기납부 " + money(r.priorCredit) : "");
        out.effective.textContent = (r.effectiveRate * 100).toFixed(2) + "%";

        if (r.totalTax === 0) {
          out.badge.textContent = r.fullyDeducted ? "공제 한도 이내" : "과세최저한 미만";
          out.badge.className = "pill good";
          out.box.classList.add("is-zero");
        } else if (r.generationSkip) {
          out.badge.textContent = "세대생략 할증";
          out.badge.className = "pill warn";
        } else {
          out.badge.textContent = "과세 대상";
          out.badge.className = "pill neutral";
        }

        out.totalSub.textContent = "산출세액 " + money(r.calculatedTax) +
          (r.surcharge ? " + 할증 " + money(r.surcharge) : "") +
          " − 신고공제 " + money(r.filingCredit) +
          (r.priorCredit ? " − 기납부 " + money(r.priorCredit) : "");
        out.summary.textContent = r.relationLabel + " · 증여재산 " + money(r.amount) +
          (r.mergedPrior ? " + 10년 합산 " + money(r.mergedPrior) : "") +
          " · 과세표준 " + money(r.taxBase);
      }

      out.note.innerHTML = "";
      var notes = r.notes.slice();
      notes.push("증여재산공제는 10년 누계 한도입니다. 직계존속(부모·조부모)은 부부 합산으로 계산합니다.");
      notes.push("자진신고하면 산출세액의 3%를 공제받습니다. 신고기한은 증여받은 날이 속하는 달의 말일부터 3개월입니다.");
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.stepsBody.innerHTML = "";
      if (r.valid) {
        var steps = [
          ["증여재산가액", money(r.amount) + (r.mergedPrior ? " + 합산 " + money(r.mergedPrior) : "")],
          ["증여재산공제", "-" + money(r.deduction) + " (한도 " + money(r.deductionCap) + ")"],
          ["과세표준", money(r.taxBase)],
          ["세율 적용", (r.taxBase > 0 ? (r.rate * 100).toFixed(0) + "%" : "—") + (r.progressive ? " − " + money(r.progressive) : "")],
          ["산출세액", money(r.calculatedTax)],
          ["세대생략 할증", r.generationSkip ? money(r.surcharge) : "0원"],
          ["신고세액공제 3%", (r.filingCredit > 0 ? "-" : "") + money(r.filingCredit)],
          ["기납부세액 공제", (r.priorCredit > 0 ? "-" : "") + money(r.priorCredit)],
          ["납부할 세액", money(r.totalTax)]
        ];
        steps.forEach(function (row, i) {
          var tr = document.createElement("tr");
          if (i === steps.length - 1) tr.className = "is-highlight";
          tr.innerHTML = "<td>" + row[0] + "</td><td>" + row[1] + "</td>";
          out.stepsBody.appendChild(tr);
        });
      } else {
        var empty = document.createElement("tr");
        empty.innerHTML = '<td colspan="2" style="text-align:center;color:#8b95a5">금액을 입력하면 계산 과정이 표시됩니다</td>';
        out.stepsBody.appendChild(empty);
      }

      out.compareBody.innerHTML = "";
      if (r.valid) {
        r.table.forEach(function (row) {
          var tr = document.createElement("tr");
          if (Math.abs(row.amount - r.amount) < 1) tr.className = "is-highlight";
          tr.innerHTML = "<td>" + money(row.amount) + "</td><td>" + money(row.deduction) +
            "</td><td>" + money(row.taxBase) + "</td><td>" + money(row.total) + "</td>";
          out.compareBody.appendChild(tr);
        });
      } else {
        var empty2 = document.createElement("tr");
        empty2.innerHTML = '<td colspan="4" style="text-align:center;color:#8b95a5">금액을 입력하면 구간별 비교가 표시됩니다</td>';
        out.compareBody.appendChild(empty2);
      }

      App.setQuery({
        rel: input.relation,
        mi: input.minor ? 1 : "",
        a: input.amount || "",
        p: input.prior || "",
        pt: input.priorTax || "",
        ma: input.marriage ? 1 : "",
        f: input.filing ? 1 : ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.rel) el.relation.value = q.rel;
      if (q.mi === "1") el.minor.checked = true;
      if (q.a) el.amount.value = App.comma(App.toNumber(q.a));
      if (q.p) el.prior.value = App.comma(App.toNumber(q.p));
      if (q.pt) el.priorTax.value = App.comma(App.toNumber(q.pt));
      if (q.ma === "1") el.marriage.checked = true;
      if (q.f === "0") el.filing.checked = false;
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

  window.CalcGift = { compute: compute, deductionLimit: deductionLimit };
  document.addEventListener("DOMContentLoaded", init);
})();
