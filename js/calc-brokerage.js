/* ==========================================================================
   부동산 중개보수(복비) 계산기
   근거: 공인중개사법 시행규칙 제20조 및 별표 1·2 (2021.10.19 개정, 2026.8.28 시행 반영)
   - 주택 매매·임대차 상한요율 및 한도액
   - 월세 거래금액 환산(보증금 + 월세×100, 5천만 원 미만이면 월세×70)
   - 오피스텔(전용 85㎡ 이하·시설 요건) 별표 2, 그 밖의 상가 등 0.9% 이내 협의
   ========================================================================== */
(function () {
  "use strict";

  // [거래금액 상한, 상한요율, 한도액]
  var TABLE = {
    sale: [
      [50000000, 0.006, 250000],
      [200000000, 0.005, 800000],
      [900000000, 0.004, null],
      [1200000000, 0.005, null],
      [1500000000, 0.006, null],
      [Infinity, 0.007, null]
    ],
    lease: [
      [50000000, 0.005, 200000],
      [100000000, 0.004, 300000],
      [600000000, 0.003, null],
      [1200000000, 0.004, null],
      [1500000000, 0.005, null],
      [Infinity, 0.006, null]
    ]
  };

  function rateRow(rows, amount) {
    for (var i = 0; i < rows.length; i++) {
      if (amount < rows[i][0]) {
        return { rate: rows[i][1], cap: rows[i][2], index: i };
      }
    }
    var last = rows[rows.length - 1];
    return { rate: last[1], cap: last[2], index: rows.length - 1 };
  }

  /**
   * @param {Object} input
   *  type      'sale' | 'lease' | 'monthly'
   *  amount    매매가액 또는 보증금(원)
   *  monthly   월세(원) — type이 monthly일 때
   *  property  'house' | 'officetel' | 'store'
   *  vat       부가세 포함 여부(일반과세 10%)
   */
  function compute(input) {
    var type = input.type || "sale";
    var property = input.property || "house";
    var deposit = Math.max(0, input.amount || 0);
    var monthly = Math.max(0, input.monthly || 0);
    var withVat = !!input.vat;

    var result = {
      converted: deposit,
      conversionNote: "",
      rate: 0,
      cap: null,
      capApplied: false,
      fee: 0,
      vat: 0,
      total: 0,
      rawFee: 0,
      basis: "",
      table: [],
      valid: deposit > 0 || monthly > 0
    };

    if (type === "monthly" && monthly > 0) {
      var byHundred = deposit + monthly * 100;
      if (byHundred < 50000000) {
        result.converted = deposit + monthly * 70;
        result.conversionNote = "보증금 + 월세×100이 5천만 원 미만이라 월세×70으로 다시 계산했습니다.";
      } else {
        result.converted = byHundred;
        result.conversionNote = "월세는 보증금 + (월세 × 100)으로 환산합니다.";
      }
    }

    var amount = result.converted;
    if (!result.valid || amount <= 0) return result;

    var rows;
    if (property === "house") {
      rows = type === "sale" ? TABLE.sale : TABLE.lease;
      var picked = rateRow(rows, amount);
      result.rate = picked.rate;
      result.cap = picked.cap;
      result.basis = type === "sale" ? "주택 매매·교환 상한요율" : "주택 임대차 상한요율";
    } else if (property === "officetel") {
      // 전용 85㎡ 이하 + 전용입식 부엌·수세식 화장실·목욕시설 요건을 갖춘 오피스텔
      result.rate = type === "sale" ? 0.005 : 0.004;
      result.cap = null;
      result.basis = "오피스텔(전용 85㎡ 이하·시설 요건 충족) 상한요율";
    } else {
      result.rate = 0.009;
      result.cap = null;
      result.basis = "주택 외 중개대상물(상가 등) 0.9% 이내 협의";
    }

    var rawFee = amount * result.rate;
    var fee = rawFee;
    if (result.cap !== null && fee > result.cap) {
      fee = result.cap;
      result.capApplied = true;
    }
    fee = Math.floor(fee);

    result.rawFee = Math.floor(rawFee);
    result.fee = fee;
    result.vat = withVat ? Math.floor(fee * 0.1) : 0;
    result.total = fee + result.vat;

    // 협의 비율별 비교표 (80%·70%·반값)
    var ratios = property === "house" ? [1, 0.9, 0.8, 0.5] : [1, 0.8, 0.5];
    result.table = ratios.map(function (ratio) {
      var f = fee * ratio;
      if (result.cap !== null && f > result.cap) f = result.cap;
      f = Math.floor(f);
      return {
        ratio: ratio,
        label: ratio === 1 ? "법정 상한요율 100%" : ratio === 0.5 ? "반값(50%)" : Math.round(ratio * 100) + "% 협의",
        fee: f,
        vat: withVat ? Math.floor(f * 0.1) : 0,
        total: f + (withVat ? Math.floor(f * 0.1) : 0)
      };
    });

    return result;
  }

  function init() {
    var form = document.getElementById("bf-form");
    if (!form) return;
    var App = window.App;

    var el = {
      type: document.getElementById("bf-type"),
      amount: document.getElementById("bf-amount"),
      monthly: document.getElementById("bf-monthly"),
      monthlyField: document.getElementById("bf-monthly-field"),
      amountLabel: document.getElementById("bf-amount-label"),
      property: document.getElementById("bf-property"),
      vat: document.getElementById("bf-vat")
    };

    var out = {
      total: document.getElementById("bf-total"),
      totalSub: document.getElementById("bf-total-sub"),
      fee: document.getElementById("bf-fee"),
      vat: document.getElementById("bf-vat-amount"),
      rate: document.getElementById("bf-rate"),
      cap: document.getElementById("bf-cap"),
      converted: document.getElementById("bf-converted"),
      basis: document.getElementById("bf-basis"),
      badge: document.getElementById("bf-badge"),
      note: document.getElementById("bf-note"),
      compare: document.getElementById("bf-compare-body"),
      summary: document.getElementById("bf-summary"),
      box: document.getElementById("bf-result-box")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function read() {
      return {
        type: el.type.value,
        amount: App.toNumber(el.amount.value),
        monthly: App.toNumber(el.monthly.value),
        property: el.property.value,
        vat: el.vat.checked
      };
    }

    function render() {
      var input = read();
      var isMonthly = input.type === "monthly";
      el.monthlyField.hidden = !isMonthly;
      el.amountLabel.textContent = isMonthly ? "보증금" : input.type === "sale" ? "매매가액" : "전세보증금";

      var r = compute(input);
      var ready = input.amount > 0 || (isMonthly && input.monthly > 0);

      out.rate.textContent = ready ? (r.rate * 100).toFixed(1).replace(/\.0$/, "") + "%" : "—";
      out.cap.textContent = r.cap === null
        ? (ready ? "없음" : "—")
        : ready ? money(r.cap) + (r.capApplied ? " (한도 적용)" : " (미적용)") : "—";
      out.fee.textContent = ready ? money(r.fee) : "—";
      out.vat.textContent = ready ? money(r.vat) : "—";
      out.total.textContent = ready ? App.comma(r.total) : "—";
      out.basis.textContent = ready ? r.basis : "—";
      out.converted.textContent = ready ? money(r.converted) : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = "거래 금액을 입력하면 최대 중개보수가 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else {
        out.totalSub.textContent = "중개보수 " + money(r.fee) +
          (r.vat > 0 ? " + 부가세 " + money(r.vat) : " (부가세 별도)") +
          " · 거래금액 " + money(r.converted);
        out.badge.textContent = r.capApplied ? "한도액 적용" : "상한요율 적용";
        out.badge.className = "pill " + (r.capApplied ? "warn" : "neutral");
      }

      var notes = [];
      if (r.conversionNote) notes.push(r.conversionNote);
      notes.push("중개보수는 법정 상한일 뿐이며, 이 범위 안에서 중개의뢰인과 개업공인중개사가 협의해 정합니다. 매도인·매수인(임대인·임차인)이 각각 자기 몫을 부담합니다.");
      if (input.property === "officetel") {
        notes.push("오피스텔은 전용면적 85㎡ 이하이면서 전용입식 부엌·전용수세식 화장실·목욕시설을 모두 갖춘 경우 별표 2 요율(매매 0.5%, 임대차 0.4%)이 적용됩니다. 요건을 갖추지 못하면 0.9% 이내 협의 대상입니다.");
      }
      if (input.property === "store") {
        notes.push("상가·토지 등 주택 외 중개대상물은 거래금액의 0.9% 이내에서 협의해 정합니다(한도액 없음).");
      }
      if (input.vat.checked) {
        notes.push("부가세 10%는 중개사가 일반과세자인 경우에만 부과됩니다(간이과세자는 부가세 없음). 세금계산서·현금영수증 발급을 요청하세요.");
      }
      out.note.innerHTML = "";
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      // 비교표
      out.compare.innerHTML = "";
      if (ready) {
        r.table.forEach(function (row, i) {
          var tr = document.createElement("tr");
          if (i === 0) tr.className = "is-highlight";
          tr.innerHTML =
            "<td>" + row.label + "</td>" +
            "<td>" + money(row.fee) + "</td>" +
            "<td>" + (input.vat ? money(row.vat) : "별도") + "</td>" +
            "<td>" + money(row.total) + "</td>";
          out.compare.appendChild(tr);
        });
      } else {
        var empty = document.createElement("tr");
        empty.innerHTML = '<td colspan="4" style="text-align:center;color:#8b95a5">금액을 입력하면 비교표가 표시됩니다</td>';
        out.compare.appendChild(empty);
      }

      var typeLabel = input.type === "sale" ? "매매" : input.type === "monthly" ? "월세" : "전세";
      var propLabel = input.property === "house" ? "주택" : input.property === "officetel" ? "오피스텔" : "상가";
      out.summary.textContent = ready
        ? propLabel + " " + typeLabel + " · 거래금액 " + money(r.converted) + (r.converted !== input.amount ? " (환산)" : "")
        : "";

      App.setQuery({
        t: input.type,
        p: input.property,
        a: input.amount || "",
        m: input.monthly || "",
        v: input.vat ? 1 : ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.t) el.type.value = q.t;
      if (q.p) el.property.value = q.p;
      if (q.a) el.amount.value = App.comma(App.toNumber(q.a));
      if (q.m) el.monthly.value = App.comma(App.toNumber(q.m));
      if (q.v === "1") el.vat.checked = true;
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

  window.CalcBrokerage = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
