/* ==========================================================================
   청약가점 계산기 (민영주택 일반공급 가점제 · 84점 만점)
   - 무주택기간 32점 / 부양가족 수 35점 / 청약통장 가입기간 17점
   - 근거: 주택공급에 관한 규칙 별표 1(가점제 적용기준)
   - 배우자 통장 가입기간은 50% 환산 후 최대 3점, 본인+배우자 합계 17점 한도
   ========================================================================== */
(function () {
  "use strict";

  var MAX_NO_HOUSE = 32;
  var MAX_DEPENDENT = 35;
  var MAX_BOND = 17;

  /** 무주택기간: 1년 미만 2점, 1년마다 2점, 15년 이상 32점 */
  function noHousePoints(months) {
    var m = Math.max(0, Math.floor(months));
    if (m <= 0) return 0;
    return Math.min(2 + 2 * Math.floor(m / 12), MAX_NO_HOUSE);
  }

  /** 부양가족 수: 0명 5점, 1명마다 5점, 6명 이상 35점 */
  function dependentPoints(count) {
    var n = Math.max(0, Math.floor(count));
    return Math.min(5 + 5 * n, MAX_DEPENDENT);
  }

  /** 청약통장 가입기간: 미가입 0점, 6개월 미만 1점, 6개월~1년 미만 2점, 1년마다 1점, 15년 이상 17점 */
  function bondPoints(months) {
    var m = Math.max(0, Math.floor(months));
    if (m <= 0) return 0;
    if (m < 6) return 1;
    if (m < 12) return 2;
    return Math.min(2 + Math.floor(m / 12), MAX_BOND);
  }

  /** 배우자 통장: 가입기간의 50%를 점수표에 넣고 최대 3점 */
  function spouseBondPoints(months) {
    if (!(months > 0)) return 0;
    var half = Math.max(0, Math.floor(months / 2));
    return Math.min(bondPoints(half), 3);
  }

  function gradeOf(total) {
    if (total >= 70) {
      return {
        label: "상위권",
        text: "84점 만점 중 70점 이상은 서울·수도권 인기 단지도 노려 볼 수 있는 구간입니다. 다만 인기 단지 일반공급은 커트라인이 단지마다 크게 달라지므로, 공고문의 예상 가점과 함께 판단하세요."
      };
    }
    if (total >= 60) {
      return {
        label: "경쟁권",
        text: "60점대는 수도권 주요 단지에서 당첨권과 경쟁권을 오가는 구간입니다. 청약통장 가입기간이 1년 늘 때마다 1점씩 오르므로, 가점이 아깝다면 특별공급(신혼부부·생애최초·신생아)도 함께 검토하세요."
      };
    }
    if (total >= 50) {
      return {
        label: "도전권",
        text: "50점대는 수도권 외곽이나 중소도시 단지, 경쟁이 덜한 지역에서 유효한 구간입니다. 일반공급만 고집하기보다 특별공급과 추첨 물량을 같이 노리는 편이 현실적입니다."
      };
    }
    if (total >= 40) {
      return {
        label: "추첨 병행",
        text: "40점대는 가점만으로 인기 단지를 뚫기 어려운 구간입니다. 지방·미분양 단지, 추첨제 물량, 특별공급을 중심으로 전략을 세우는 것이 좋습니다."
      };
    }
    return {
      label: "특별공급 중심",
      text: "40점 미만은 가점 경쟁보다 특별공급·추첨 물량이 현실적인 구간입니다. 무주택기간 기산일이 잘못 잡혀 점수가 낮게 나오는 경우도 많으니 기산일을 먼저 확인하세요."
    };
  }

  /**
   * @param {Object} input
   *  noHouseYears  무주택기간 년
   *  noHouseMonths 무주택기간 개월(0~11)
   *  dependents    부양가족 수(본인 제외)
   *  bondYears     청약통장 가입기간 년
   *  bondMonths    청약통장 가입기간 개월(0~11)
   *  spouseBondYears 배우자 통장 가입기간 년(선택)
   *  spouseBondMonths 배우자 통장 가입기간 개월(선택)
   */
  function compute(input) {
    input = input || {};
    var noHouseMonthsTotal = Math.max(0, Math.floor(input.noHouseYears || 0) * 12 + Math.floor(input.noHouseMonths || 0));
    var bondMonthsTotal = Math.max(0, Math.floor(input.bondYears || 0) * 12 + Math.floor(input.bondMonths || 0));
    var spouseMonthsTotal = Math.max(0, Math.floor(input.spouseBondYears || 0) * 12 + Math.floor(input.spouseBondMonths || 0));
    var dependents = Math.max(0, Math.min(10, Math.floor(input.dependents || 0)));

    var noHouse = noHousePoints(noHouseMonthsTotal);
    var dependent = dependentPoints(dependents);
    var bond = bondPoints(bondMonthsTotal);
    var spouse = spouseBondPoints(spouseMonthsTotal);
    var bondTotal = Math.min(bond + spouse, MAX_BOND);
    var total = noHouse + dependent + bondTotal;

    var notes = [];
    if (noHouseMonthsTotal <= 0) {
      notes.push("무주택기간이 0으로 입력되었습니다. 유주택이거나 만 30세 미만 미혼 무주택이면 무주택기간 점수는 0점이 맞습니다. 무주택이라면 기산일(만 30세가 되는 날, 30세 전 혼인 시 혼인신고일)을 확인해 기간을 넣어 주세요.");
    }
    if (spouse > 0) {
      notes.push("배우자 통장 가입기간은 50%만 인정되어 " + spouse + "점을 더했고, 본인·배우자 합계는 17점을 넘지 않도록 계산했습니다.");
    }
    if (bondMonthsTotal >= 180) {
      notes.push("청약통장 가입기간이 15년 이상이면 통장 점수는 최고 17점입니다.");
    }
    notes.push("모든 기간은 입주자모집공고일 기준입니다. 공고일 이후에 세대원이 바뀌어도 그 청약에는 반영되지 않습니다.");
    notes.push("부양가족은 본인을 제외하고 세요. 배우자, 3년 이상 같은 등본에 있는 직계존속, 미혼 직계비속이 대상이며 공고일 현재 함께 거주해야 인정됩니다.");

    return {
      noHouseMonths: noHouseMonthsTotal,
      noHousePoints: noHouse,
      dependents: dependents,
      dependentPoints: dependent,
      bondMonths: bondMonthsTotal,
      bondPoints: bond,
      spousePoints: spouse,
      bondTotal: bondTotal,
      total: total,
      max: 84,
      percent: (total / 84) * 100,
      grade: gradeOf(total),
      notes: notes
    };
  }

  /* ------------------------- 화면 연결 ------------------------- */

  function init() {
    var form = document.getElementById("sub-form");
    if (!form) return;
    var App = window.App;

    var el = {
      noHouseYears: document.getElementById("sub-no-house-years"),
      noHouseMonths: document.getElementById("sub-no-house-months"),
      dependents: document.getElementById("sub-dependents"),
      bondYears: document.getElementById("sub-bond-years"),
      bondMonths: document.getElementById("sub-bond-months"),
      spouseYears: document.getElementById("sub-spouse-years"),
      spouseMonths: document.getElementById("sub-spouse-months")
    };

    var out = {
      total: document.getElementById("sub-total"),
      totalSub: document.getElementById("sub-total-sub"),
      noHouse: document.getElementById("sub-no-house"),
      noHouseLabel: document.getElementById("sub-no-house-label"),
      dependent: document.getElementById("sub-dependent"),
      dependentLabel: document.getElementById("sub-dependent-label"),
      bond: document.getElementById("sub-bond"),
      bondLabel: document.getElementById("sub-bond-label"),
      spouse: document.getElementById("sub-spouse"),
      bondTotal: document.getElementById("sub-bond-total"),
      percent: document.getElementById("sub-percent"),
      grade: document.getElementById("sub-grade"),
      advice: document.getElementById("sub-advice"),
      badge: document.getElementById("sub-badge"),
      note: document.getElementById("sub-note"),
      box: document.getElementById("sub-result-box"),
      summary: document.getElementById("sub-summary"),
      barNoHouse: document.getElementById("sub-bar-no-house"),
      barDependent: document.getElementById("sub-bar-dependent"),
      barBond: document.getElementById("sub-bar-bond")
    };

    function read() {
      return {
        noHouseYears: App.clampNumber(el.noHouseYears.value, 0, 50),
        noHouseMonths: App.clampNumber(el.noHouseMonths.value, 0, 11),
        dependents: App.clampNumber(el.dependents.value, 0, 10),
        bondYears: App.clampNumber(el.bondYears.value, 0, 50),
        bondMonths: App.clampNumber(el.bondMonths.value, 0, 11),
        spouseBondYears: App.clampNumber(el.spouseYears.value, 0, 50),
        spouseBondMonths: App.clampNumber(el.spouseMonths.value, 0, 11)
      };
    }

    function periodLabel(months) {
      var y = Math.floor(months / 12);
      var m = months % 12;
      if (months <= 0) return "0년";
      if (y === 0) return m + "개월";
      return y + "년" + (m > 0 ? " " + m + "개월" : "");
    }

    function render() {
      var input = read();
      var r = compute(input);

      out.total.textContent = String(r.total);
      out.noHouse.textContent = r.noHousePoints + "점";
      out.noHouseLabel.textContent = periodLabel(r.noHouseMonths);
      out.dependent.textContent = r.dependentPoints + "점";
      out.dependentLabel.textContent = r.dependents + "명";
      out.bond.textContent = r.bondPoints + "점";
      out.bondLabel.textContent = periodLabel(r.bondMonths);
      out.spouse.textContent = "+" + r.spousePoints + "점";
      out.bondTotal.textContent = r.bondTotal + "점";
      out.percent.textContent = r.percent.toFixed(1) + "%";
      out.grade.textContent = r.grade.label;
      out.advice.textContent = r.grade.text;
      out.totalSub.textContent = "무주택 " + r.noHousePoints + "점 + 부양가족 " + r.dependentPoints +
        "점 + 통장 " + r.bondTotal + "점 (84점 만점)";

      out.badge.textContent = r.total >= 60 ? "경쟁권 이상" : "전략 필요";
      out.badge.className = "pill " + (r.total >= 60 ? "good" : "neutral");

      out.barNoHouse.style.width = (r.noHousePoints / 32 * 100).toFixed(1) + "%";
      out.barDependent.style.width = (r.dependentPoints / 35 * 100).toFixed(1) + "%";
      out.barBond.style.width = (r.bondTotal / 17 * 100).toFixed(1) + "%";

      out.note.innerHTML = "";
      r.notes.forEach(function (text) {
        var p = document.createElement("p");
        p.textContent = text;
        p.style.margin = "0 0 6px";
        out.note.appendChild(p);
      });

      out.summary.textContent = "무주택 " + periodLabel(r.noHouseMonths) + " · 부양가족 " + r.dependents +
        "명 · 통장 " + periodLabel(r.bondMonths) + (r.spousePoints > 0 ? " (배우자 +" + r.spousePoints + "점)" : "");

      App.setQuery({
        ny: input.noHouseYears || "",
        nm: input.noHouseMonths || "",
        d: input.dependents || "",
        by: input.bondYears || "",
        bm: input.bondMonths || "",
        sy: input.spouseBondYears || "",
        sm: input.spouseBondMonths || ""
      });
    }

    (function restore() {
      var q = App.getQuery();
      if (!q || Object.keys(q).length === 0) return;
      if (q.ny) el.noHouseYears.value = q.ny;
      if (q.nm) el.noHouseMonths.value = q.nm;
      if (q.d) el.dependents.value = q.d;
      if (q.by) el.bondYears.value = q.by;
      if (q.bm) el.bondMonths.value = q.bm;
      if (q.sy) el.spouseYears.value = q.sy;
      if (q.sm) el.spouseMonths.value = q.sm;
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

  window.CalcSubscription = { compute: compute };
  document.addEventListener("DOMContentLoaded", init);
})();
