/* ==========================================================================
   주택 취득세 계산기 (2026년 기준 · 개인 유상취득)
   - 취득세: 1주택 1~3%(6억 이하 1%·6억~9억 선형·9억 초과 3%), 2주택 조정 8%,
             3주택 조정 12%·비조정 8%, 4주택 이상 12%
   - 지방교육세: 취득세율의 10%, 최대 0.4%
   -농어촌특별세: 전용 85㎡ 초과 시 (취득세율-2%p)×10%, 2% 이하면 0.2%
   - 생애최초 감면: 산출 취득세에서 200만 원 한도 공제(지방세특례제한법 제36조의3)
   ========================================================================== */
(function () {
  "use strict";

  var FIRST_HOME_LIMIT = 2000000;   // 생애최초 일반 주택 감면 한도
  var FIRST_HOME_MAX_PRICE = 1200000000; // 감면 대상 취득당시가액 12억 원 이하

  /** 1주택(일반세율) 1~3% */
  function singleHouseRate(price) {
    if (price <= 600000000) return 0.01;
    if (price <= 900000000) return (price * 2 / 300000000 - 3) / 100;
    return 0.03;
  }

  /**
   * @param {Object} input
   *  price     취득가액(원)
   *  houses    취득 후 세대 주택 수 1·2·3·4(4는 4주택 이상)
   *  adjusted  조정대상지역 여부
   *  areaOver85 전용면적 85㎡ 초과 여부
   *  firstHome 생애최초 주택 취득 감면 대상 여부
   */
  function compute(input) {
    input = input || {};
    var price = Math.max(0, input.price || 0);
    var houses = parseInt(input.houses, 10);
    if (!(houses >= 1 && houses <= 4)) houses = 1;
    var adjusted = !!input.adjusted;
    var areaOver85 = !!input.areaOver85;
    var firstHome = !!input.firstHome;

    var result = {
      valid: price > 0,
      price: price,
      houses: houses,
      adjusted: adjusted,
      areaOver85: areaOver85,
      firstHome: firstHome,
      rate: 0,
      acqTax: 0,
      eduRate: 0,
      eduTax: 0,
      ruralRate: 0,
      ruralTax: 0,
      exemption: 0,
      acqNet: 0,
      total: 0,
      effectiveRate: 0,
      label: "",
      notes: []
    };

    if (!result.valid) {
      result.notes.push("취득가액을 입력하면 취득세·지방교육세·농어촌특별세와 합계를 계산합니다.");
      return result;
    }

    // 생애최초 감면 대상이면 다주택 중과세율을 적용하지 않고 1주택 일반세율로 계산합니다.
    if (firstHome && houses > 1) {
      houses = 1;
      result.houses = 1;
      result.notes.push("생애최초 감면은 본인·배우자가 주택을 소유한 적 없는 경우에만 적용되므로 주택 수를 1주택으로 계산했습니다.");
    }

    var rate;
    if (firstHome || houses === 1) {
      rate = singleHouseRate(price);
    } else if (houses === 2) {
      rate = adjusted ? 0.08 : singleHouseRate(price);
    } else if (houses === 3) {
      rate = adjusted ? 0.12 : 0.08;
    } else {
      rate = 0.12;
    }

    var acqTax = Math.floor(price * rate);
    var eduRate = Math.min(rate * 0.1, 0.004);
    var eduTax = Math.floor(price * eduRate);
    var ruralRate = 0;
    var ruralTax = 0;
    if (areaOver85) {
      ruralRate = rate > 0.02 ? (rate - 0.02) * 0.1 : 0.002;
      ruralTax = Math.floor(price * ruralRate);
    }

    // 생애최초 감면 (취득세에서만 공제)
    var exemption = 0;
    if (firstHome && price <= FIRST_HOME_MAX_PRICE) {
      exemption = Math.floor(Math.min(FIRST_HOME_LIMIT, acqTax));
    } else if (firstHome && price > FIRST_HOME_MAX_PRICE) {
      result.notes.push("취득당시가액이 12억 원을 넘으면 생애최초 감면 대상이 아니므로 감면을 적용하지 않았습니다.");
    }

    var acqNet = Math.max(0, acqTax - exemption);
    var total = acqNet + eduTax + ruralTax;

    result.rate = rate;
    result.acqTax = acqTax;
    result.eduRate = eduRate;
    result.eduTax = eduTax;
    result.ruralRate = ruralRate;
    result.ruralTax = ruralTax;
    result.exemption = exemption;
    result.acqNet = acqNet;
    result.total = total;
    result.effectiveRate = price > 0 ? (total / price) * 100 : 0;

    // 표시용 세율 구간 이름
    if (firstHome) {
      result.label = "생애최초 감면";
    } else if (houses === 1) {
      result.label = "1주택 " + (rate * 100).toFixed(rate * 100 % 1 === 0 ? 0 : 2) + "%";
    } else if (houses === 2) {
      result.label = adjusted ? "2주택 조정대상지역 8%" : "2주택 일반세율";
    } else if (houses === 3) {
      result.label = adjusted ? "3주택 조정대상지역 12%" : "3주택 비조정 8%";
    } else {
      result.label = "4주택 이상 12%";
    }

    result.notes.push("취득세는 취득일부터 60일 안에 신고·납부해야 하며, 기한을 넘기면 무신고·납부지연 가산세가 붙습니다.");
    if (rate !== singleHouseRate(price) && !firstHome && price <= 900000000) {
      result.notes.push("6억 원 이하 주택이라도 조정대상지역 2주택 이상이면 1%가 아니라 중과세율(8%·12%)이 적용됩니다.");
    }
    if (areaOver85) {
      result.notes.push("농어촌특별세는 전용면적 85㎡ 초과 주택에만 붙으며, 취득세율에 따라 0.2%~1.0%가 적용됩니다.");
    }
    if (exemption > 0) {
      result.notes.push("생애최초 감면은 산출 취득세에서 " + comma(exemption) + "원을 공제한 금액입니다. 소형(60㎡ 이하·일정 가액 이하 비아파트)이나 인구감소지역 주택은 300만 원 한도가 적용될 수 있습니다.");
    }
    result.notes.push("지방교육세·농어촌특별세는 감면 전 취득세를 기준으로 계산했습니다. 감면은 취득세에만 적용됩니다.");
    result.notes.push("상속·증여·원시취득, 법인 취득, 오피스텔·토지, 지방자치단체 조례에 따른 세율 감면은 반영하지 않았습니다.");

    return result;
  }

  function comma(n) {
    if (!isFinite(n)) return "0";
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  /* ------------------------- 화면 연결 ------------------------- */

  function init() {
    var form = document.getElementById("acq-form");
    if (!form) return;
    var App = window.App;

    var el = {
      price: document.getElementById("acq-price"),
      houses: document.getElementById("acq-houses"),
      adjusted: document.getElementById("acq-adjusted"),
      area: document.getElementById("acq-area"),
      first: document.getElementById("acq-first")
    };

    var out = {
      total: document.getElementById("acq-total"),
      totalSub: document.getElementById("acq-total-sub"),
      rate: document.getElementById("acq-rate"),
      rateLabel: document.getElementById("acq-rate-label"),
      acq: document.getElementById("acq-tax"),
      eduRate: document.getElementById("acq-edu-rate"),
      edu: document.getElementById("acq-edu"),
      ruralRate: document.getElementById("acq-rural-rate"),
      rural: document.getElementById("acq-rural"),
      exemption: document.getElementById("acq-exemption"),
      acqNet: document.getElementById("acq-net"),
      effective: document.getElementById("acq-effective"),
      badge: document.getElementById("acq-badge"),
      note: document.getElementById("acq-note"),
      box: document.getElementById("acq-result-box"),
      summary: document.getElementById("acq-summary")
    };

    function money(n) {
      return comma(n) + "원";
    }

    function pct(r) {
      var v = r * 100;
      return (Math.round(v * 100) / 100).toString().replace(/\.0+$/, "") + "%";
    }

    function read() {
      return {
        price: App.toNumber(el.price.value),
        houses: parseInt(el.houses.value, 10) || 1,
        adjusted: el.adjusted.checked,
        areaOver85: el.area.value === "over",
        firstHome: el.first.checked
      };
    }

    function render() {
      var input = read();
      var r = compute(input);
      var ready = r.valid;

      out.total.textContent = ready ? comma(r.total) : "—";
      out.rate.textContent = ready ? pct(r.rate) : "—";
      out.rateLabel.textContent = ready ? r.label : "—";
      out.acq.textContent = ready ? money(r.acqTax) : "—";
      out.eduRate.textContent = ready ? pct(r.eduRate) : "—";
      out.edu.textContent = ready ? money(r.eduTax) : "—";
      out.ruralRate.textContent = ready ? (r.areaOver85 ? pct(r.ruralRate) : "해당 없음") : "—";
      out.rural.textContent = ready ? money(r.ruralTax) : "—";
      out.exemption.textContent = ready ? (r.exemption > 0 ? "−" + money(r.exemption) : "0원") : "—";
      out.acqNet.textContent = ready ? money(r.acqNet) : "—";
      out.effective.textContent = ready ? r.effectiveRate.toFixed(2) + "%" : "—";

      out.box.classList.remove("is-zero", "is-warn");
      if (!ready) {
        out.totalSub.textContent = "취득가액을 입력하면 취득세·지방교육세·농어촌특별세 합계가 계산됩니다.";
        out.badge.textContent = "입력 대기";
        out.badge.className = "pill neutral";
      } else if (r.total === 0) {
        out.box.classList.add("is-zero");
        out.totalSub.textContent = "감면으로 낼 세금이 0원입니다.";
        out.badge.textContent = "전액 감면";
        out.badge.className = "pill good";
      } else {
        if (r.rate >= 0.08) out.box.classList.add("is-warn");
        out.totalSub.textContent = "취득가액 " + money(r.price) + " × " + pct(r.rate) +
          " + 지방교육세 " + money(r.eduTax) + (r.ruralTax > 0 ? " + 농특세 " + money(r.ruralTax) : "") +
          (r.exemption > 0 ? " − 감면 " + money(r.exemption) : "") + " · 실효 " + r.effectiveRate.toFixed(2) + "%";
        out.badge.textContent = r.rate >= 0.08 ? "다주택 중과" : (r.exemption > 0 ? "생애최초 감면" : "일반세율");
        out.badge.className = "pill " + (r.rate >= 0.08 ? "warn" : "neutral");
      }

      out.note.innerHTML = "";
      r.notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.summary.textContent = ready
        ? "취득가액 " + money(r.price) + " · " + r.houses + "주택" + (r.houses === 4 ? " 이상" : "") +
          " · " + (r.adjusted ? "조정대상지역" : "조정대상지역 아님") +
          " · 전용 " + (r.areaOver85 ? "85㎡ 초과" : "85㎡ 이하")
        : "";

      App.setQuery({
        p: input.price || "",
        h: input.houses,
        j: input.adjusted ? 1 : "",
        a: input.areaOver85 ? "over" : "under",
        f: input.firstHome ? 1 : ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.p) el.price.value = App.comma(App.toNumber(q.p));
      if (q.h) el.houses.value = q.h;
      if (q.j === "1") el.adjusted.checked = true;
      if (q.a === "over") el.area.value = "over";
      if (q.f === "1") el.first.checked = true;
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

  window.CalcAcquisition = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
