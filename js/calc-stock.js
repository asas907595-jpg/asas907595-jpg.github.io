/* ==========================================================================
   주식 물타기(평단가) & 목표 수익률 계산기
   - 추가 매수 후 새 평균단가, 손익분기점, 목표가 도달 시 평가손익
   - 매도 비용(거래세·수수료)을 반영한 실현 기준으로 계산
   ========================================================================== */
(function () {
  "use strict";

  function compute(input) {
    var qty = Math.max(0, input.qty || 0);
    var avg = Math.max(0, input.avg || 0);
    var addQty = Math.max(0, input.addQty || 0);
    var addPrice = Math.max(0, input.addPrice || 0);
    var feeRate = Math.max(0, Math.min(input.feeRate === undefined ? 0.2 : input.feeRate, 10)) / 100;
    var goalMode = input.goalMode === "rate" ? "rate" : "price";

    var totalQty = qty + addQty;
    var totalCost = qty * avg + addQty * addPrice;

    var result = {
      valid: addQty > 0 && addPrice > 0,
      qty: qty,
      avg: avg,
      addQty: addQty,
      addPrice: addPrice,
      totalQty: totalQty,
      totalCost: totalCost,
      newAvg: totalQty > 0 ? totalCost / totalQty : 0,
      breakEven: 0,
      goalMode: goalMode,
      targetPrice: 0,
      targetRate: 0,
      targetAuto: false,
      proceeds: 0,
      netProfit: 0,
      returnPct: 0,
      lossAtCurrent: 0,
      feeAmount: 0,
      scenarios: []
    };

    if (!result.valid) return result;

    result.newAvg = totalCost / totalQty;
    // 손익분기: 매도 비용을 감안해 본전이 되는 주당 가격
    result.breakEven = result.newAvg / (1 - feeRate);

    // 목표 설정
    if (goalMode === "rate") {
      var rate = Number(input.targetRate) || 0;
      result.targetRate = rate;
      result.targetPrice = result.breakEven * (1 + rate / 100);
    } else {
      result.targetPrice = Math.max(0, input.targetPrice || 0);
      if (result.targetPrice <= 0) {
        // 목표가를 비워 두면 본전 가격을 기준으로 보여줍니다.
        result.targetPrice = result.breakEven;
        result.targetAuto = true;
      }
      result.targetRate = result.breakEven > 0 ? (result.targetPrice / result.breakEven - 1) * 100 : 0;
    }

    var gross = result.targetPrice * totalQty;
    result.feeAmount = gross * feeRate;
    result.proceeds = gross - result.feeAmount;
    result.netProfit = result.proceeds - totalCost;
    result.returnPct = totalCost > 0 ? (result.netProfit / totalCost) * 100 : 0;

    // 물타기 전 평단 기준 손익(참고)
    if (qty > 0 && avg > 0) {
      result.lossAtCurrent = (addPrice - avg) * qty;
    }

    // 시나리오 표
    var targets = [
      { label: "본전(손익분기)", price: result.breakEven },
      { label: "+5%", price: result.breakEven * 1.05 },
      { label: "+10%", price: result.breakEven * 1.10 },
      { label: "+20%", price: result.breakEven * 1.20 },
      { label: "+30%", price: result.breakEven * 1.30 }
    ];
    result.scenarios = targets.map(function (t) {
      var g = t.price * totalQty;
      var net = g - g * feeRate - totalCost;
      return {
        label: t.label,
        price: t.price,
        profit: net,
        returnPct: totalCost > 0 ? (net / totalCost) * 100 : 0
      };
    });

    return result;
  }

  function init() {
    var form = document.getElementById("st-form");
    if (!form) return;
    var App = window.App;

    var el = {
      qty: document.getElementById("st-qty"),
      avg: document.getElementById("st-avg"),
      addQty: document.getElementById("st-add-qty"),
      addPrice: document.getElementById("st-add-price"),
      fee: document.getElementById("st-fee"),
      target: document.getElementById("st-target"),
      targetRate: document.getElementById("st-target-rate"),
      targetField: document.getElementById("st-target-field"),
      rateField: document.getElementById("st-rate-field"),
      modes: form.querySelectorAll('input[name="st-goal-mode"]')
    };

    var out = {
      total: document.getElementById("st-total"),
      totalSub: document.getElementById("st-total-sub"),
      qtyTotal: document.getElementById("st-qty-total"),
      cost: document.getElementById("st-cost"),
      breakeven: document.getElementById("st-breakeven"),
      targetPrice: document.getElementById("st-target-price"),
      profit: document.getElementById("st-profit"),
      returnPct: document.getElementById("st-return"),
      badge: document.getElementById("st-badge"),
      note: document.getElementById("st-note"),
      scenario: document.getElementById("st-scenario-body"),
      summary: document.getElementById("st-summary"),
      box: document.getElementById("st-result-box")
    };

    function money(n) {
      return App.comma(n) + "원";
    }

    function goalMode() {
      for (var i = 0; i < el.modes.length; i++) {
        if (el.modes[i].checked) return el.modes[i].value;
      }
      return "price";
    }

    function read() {
      return {
        qty: App.toNumber(el.qty.value),
        avg: App.toNumber(el.avg.value),
        addQty: App.toNumber(el.addQty.value),
        addPrice: App.toNumber(el.addPrice.value),
        feeRate: App.clampNumber(el.fee.value, 0, 10),
        goalMode: goalMode(),
        targetPrice: App.toNumber(el.target.value),
        targetRate: App.toNumber(el.targetRate.value)
      };
    }

    function priceText(n) {
      if (!isFinite(n)) return "—";
      return App.comma(Math.round(n)) + "원";
    }

    function render() {
      var input = read();
      var mode = input.goalMode;
      el.targetField.hidden = mode !== "price";
      el.rateField.hidden = mode !== "rate";

      var r = compute(input);
      var ready = r.valid;

      out.total.textContent = ready ? App.comma(r.newAvg) : "—";
      out.qtyTotal.textContent = ready ? App.comma(r.totalQty) + "주" : "—";
      out.cost.textContent = ready ? money(r.totalCost) : "—";
      out.breakeven.textContent = ready ? priceText(r.breakEven) : "—";
      out.targetPrice.textContent = ready ? priceText(r.targetPrice) : "—";
      out.profit.textContent = ready ? (r.netProfit >= 0 ? "+" : "−") + money(Math.abs(r.netProfit)) : "—";
      out.returnPct.textContent = ready ? (r.returnPct >= 0 ? "+" : "−") + Math.abs(r.returnPct).toFixed(2) + "%" : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = "추가 매수 수량과 가격을 입력하면 새 평균단가가 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
        out.profit.style.color = "";
      } else {
        out.totalSub.textContent = "기존 " + App.comma(r.qty) + "주(" + priceText(r.avg) + ") + 추가 " +
          App.comma(r.addQty) + "주(" + priceText(r.addPrice) + ") · 목표가 " + priceText(r.targetPrice);
        out.badge.textContent = r.netProfit >= 0 ? "목표가 도달 시 이익" : "목표가 도달 시 손실";
        out.badge.className = "pill " + (r.netProfit >= 0 ? "good" : "bad");
        if (r.netProfit >= 0) out.box.classList.add("is-zero");
        else out.box.classList.add("is-warn");
      }

      var notes = [];
      if (ready) {
        notes.push("새 평균단가는 (기존 수량×평단 + 추가 수량×매수가) ÷ 총 수량입니다. 추가 매수로 평단이 " +
          priceText(r.avg) + " → " + priceText(r.newAvg) + "로 " +
          (r.newAvg < r.avg ? priceText(r.avg - r.newAvg) + " 낮아집니다." : "변화합니다."));
        notes.push("목표 수익률은 매도 비용 " + input.feeRate + "%를 뺀 실현 기준입니다. 2026년 국내 주식은 증권거래세·농어촌특별세(코스피 0.20%, 코스닥 0.20%)와 증권사 수수료를 합쳐 통상 0.2~0.25% 수준이며, 증권사·이벤트에 따라 다릅니다.");
        if (r.lossAtCurrent < 0) {
          notes.push("물타기 전 보유분만 보면 현재가(" + priceText(r.addPrice) + ") 기준 평가손익은 " +
            (r.lossAtCurrent < 0 ? "−" : "+") + money(Math.abs(r.lossAtCurrent)) + "입니다.");
        }
        if (r.qty === 0) {
          notes.push("기존 보유 수량이 0이면 신규 매수 단가가 그대로 새 평균단가가 됩니다.");
        }
        if (r.targetAuto) {
          notes.push("목표 매도가를 입력하지 않아 본전(손익분기) 가격을 기준으로 표시했습니다. 목표가를 입력하면 그 가격의 손익을 계산합니다.");
        }
      }
      out.note.innerHTML = "";
      notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.scenario.innerHTML = "";
      if (ready) {
        r.scenarios.forEach(function (s, i) {
          var tr = document.createElement("tr");
          if (i === 0) tr.className = "is-highlight";
          tr.innerHTML =
            "<td>" + s.label + "</td>" +
            "<td>" + priceText(s.price) + "</td>" +
            "<td>" + (s.profit >= 0 ? "+" : "−") + money(Math.abs(s.profit)) + "</td>" +
            "<td>" + (s.returnPct >= 0 ? "+" : "−") + Math.abs(s.returnPct).toFixed(2) + "%</td>";
          out.scenario.appendChild(tr);
        });
      } else {
        var empty = document.createElement("tr");
        empty.innerHTML = '<td colspan="4" style="text-align:center;color:#8b95a5">조건을 입력하면 시나리오가 표시됩니다</td>';
        out.scenario.appendChild(empty);
      }

      out.summary.textContent = ready
        ? "총 " + App.comma(r.totalQty) + "주 · 투자금 " + money(r.totalCost) + " · 새 평단 " + priceText(r.newAvg)
        : "";

      App.setQuery({
        q: input.qty || "",
        a: input.avg || "",
        q2: input.addQty || "",
        p2: input.addPrice || "",
        f: input.feeRate,
        g: mode,
        t: mode === "price" ? input.targetPrice || "" : "",
        r: mode === "rate" ? input.targetRate || "" : ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.q) el.qty.value = App.comma(App.toNumber(q.q));
      if (q.a) el.avg.value = App.comma(App.toNumber(q.a));
      if (q.q2) el.addQty.value = App.comma(App.toNumber(q.q2));
      if (q.p2) el.addPrice.value = App.comma(App.toNumber(q.p2));
      if (q.f !== undefined && q.f !== "") el.fee.value = q.f;
      if (q.g === "rate") {
        for (var i = 0; i < el.modes.length; i++) el.modes[i].checked = el.modes[i].value === "rate";
      }
      if (q.t) el.target.value = App.comma(App.toNumber(q.t));
      if (q.r) el.targetRate.value = q.r;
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

  window.CalcStock = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
