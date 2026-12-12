/* ==========================================================================
   계산키트 (GyesanKit) — 공통 스크립트
   네비게이션 토글 · 숫자 포맷 · 금액 입력 콤마 · 결과 링크 복사 · 토스트
   외부 라이브러리 없이 동작합니다.
   ========================================================================== */
(function () {
  "use strict";

  var App = {};

  /* ---------- 숫자 처리 ---------- */

  /** '1,234만', '12 000', '3.5' 같은 입력에서 숫자만 안전하게 뽑아냅니다. */
  App.toNumber = function (value) {
    if (typeof value === "number") return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var cleaned = String(value).replace(/[^0-9.\-]/g, "");
    var n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  };

  /** 0보다 큰 값만 인정하고, 범위를 넘으면 경계값으로 잘라냅니다. */
  App.clampNumber = function (value, min, max) {
    var n = App.toNumber(value);
    if (n !== n) return min; // NaN
    if (typeof min === "number" && n < min) n = min;
    if (typeof max === "number" && n > max) n = max;
    return n;
  };

  /** 1234567 -> '1,234,567' */
  App.comma = function (n) {
    if (!isFinite(n)) return "0";
    var rounded = Math.round(n);
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };

  /** 1234567 -> '1,234,567원' */
  App.won = function (n) {
    return App.comma(n) + "원";
  };

  /** 금액을 '억/만원'으로 줄여 읽기 쉽게 */
  App.shortWon = function (n) {
    if (!isFinite(n) || n === 0) return "0원";
    var abs = Math.abs(n);
    var sign = n < 0 ? "-" : "";
    if (abs >= 100000000) {
      var eok = abs / 100000000;
      var eokText = eok >= 10 ? eok.toFixed(0) : eok.toFixed(1).replace(/\.0$/, "");
      return sign + eokText + "억원";
    }
    if (abs >= 10000) {
      var man = abs / 10000;
      var manText = man >= 100 ? Math.round(man).toString() : man.toFixed(1).replace(/\.0$/, "");
      return sign + manText + "만원";
    }
    return sign + App.comma(abs) + "원";
  };

  /** 소수 자릿수 지정 반올림 */
  App.round = function (n, digits) {
    var f = Math.pow(10, digits || 0);
    if (!isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * f) / f;
  };

  /* ---------- 내비게이션 ---------- */

  function initNav() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ---------- 현재 연도 ---------- */

  function initYear() {
    var nodes = document.querySelectorAll("[data-year]");
    var y = new Date().getFullYear();
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = String(y);
  }

  /* ---------- 금액 입력 콤마 ---------- */

  function initMoneyInputs() {
    var inputs = document.querySelectorAll("input[data-money]");
    for (var i = 0; i < inputs.length; i++) {
      (function (input) {
        input.addEventListener("input", function () {
          var start = input.selectionStart;
          var before = input.value.length;
          var raw = input.value.replace(/[^0-9]/g, "");
          if (raw === "") {
            input.value = "";
            return;
          }
          // 선행 0 제거
          raw = raw.replace(/^0+(?=\d)/, "");
          input.value = App.comma(parseFloat(raw));
          var after = input.value.length;
          if (typeof start === "number") {
            var pos = Math.max(0, start + (after - before));
            try {
              input.setSelectionRange(pos, pos);
            } catch (err) {
              /* 숫자 입력이 아닌 경우 무시 */
            }
          }
        });
        input.addEventListener("blur", function () {
          if (input.value !== "") {
            input.value = App.comma(App.toNumber(input.value));
          }
        });
      })(inputs[i]);
    }
  }

  /* ---------- 토스트 ---------- */

  var toastTimer = null;

  App.toast = function (message) {
    var el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 2200);
  };

  /* ---------- 결과 링크 복사 ---------- */

  App.currentUrl = function () {
    if (window.location.protocol === "file:") return window.location.href;
    return window.location.origin + window.location.pathname + window.location.search;
  };

  App.copyText = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  };

  function initCopyButtons() {
    var buttons = document.querySelectorAll("[data-copy-link]");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var url = App.currentUrl();
          App.copyText(url)
            .then(function () {
              App.toast("결과 링크를 복사했어요");
              var feedback = btn.parentNode.querySelector(".copy-feedback");
              if (feedback) feedback.textContent = "링크가 복사되었습니다. 붙여넣기로 공유해 보세요.";
            })
            .catch(function () {
              App.toast("복사에 실패했어요. 주소창의 링크를 복사해 주세요.");
            });
        });
      })(buttons[i]);
    }
  }

  /* ---------- URL 쿼리 ---------- */

  App.getQuery = function () {
    var out = {};
    if (!window.location.search) return out;
    var pairs = window.location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < pairs.length; i++) {
      if (!pairs[i]) continue;
      var idx = pairs[i].indexOf("=");
      var key = idx === -1 ? pairs[i] : pairs[i].slice(0, idx);
      var val = idx === -1 ? "" : pairs[i].slice(idx + 1);
      try {
        out[decodeURIComponent(key)] = decodeURIComponent(val.replace(/\+/g, " "));
      } catch (err) {
        out[key] = val;
      }
    }
    return out;
  };

  /** 현재 입력값을 주소창에 반영(새로고침·공유 시 값 유지) */
  App.setQuery = function (params) {
    if (window.location.protocol === "file:") return;
    try {
      var search = new URLSearchParams();
      Object.keys(params).forEach(function (k) {
        var v = params[k];
        if (v === "" || v === null || v === undefined) return;
        search.set(k, String(v));
      });
      var qs = search.toString();
      var url = window.location.pathname + (qs ? "?" + qs : "");
      window.history.replaceState(null, "", url);
    } catch (err) {
      /* 구형 브라우저는 조용히 넘어감 */
    }
  };

  /* ---------- 화면 읽기 안내 ---------- */

  App.announce = function (id, message) {
    var el = document.getElementById(id);
    if (el) el.textContent = message;
  };

  /* ---------- 초기화 ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initYear();
    initMoneyInputs();
    initCopyButtons();
  });

  window.App = App;
})();
