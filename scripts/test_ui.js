/* ==========================================================================
   입력 편의 기능 테스트 (금액 한글 표시 · 빠른 금액 버튼 · 예시 기본값)

   SPEC은 검증 스크립트가 실제 HTML에서 뽑아 주입합니다.
     [{ id, value, default, quick, money, unit }]
   common.js의 DOMContentLoaded 초기화를 그대로 실행한 뒤,
   보조 표시 문구와 버튼 동작을 확인합니다.
   ========================================================================== */
(function () {
  "use strict";

  var failures = [];
  var passed = 0;

  function ok(cond, msg) {
    if (cond) passed++;
    else failures.push(msg);
  }

  function textOf(el) {
    return el && el.textContent !== undefined ? String(el.textContent) : "";
  }

  // 한글 금액 함수 단위 확인
  ok(window.App.koreanWon(350000000) === "3억 5,000만", "koreanWon(3.5억)");
  ok(window.App.koreanWon(100000000) === "1억", "koreanWon(1억)");
  ok(window.App.koreanWon(50000000) === "5,000만", "koreanWon(5,000만)");
  ok(window.App.koreanWon(12345678) === "1,234만 5,678", "koreanWon(1,234만 5,678)");
  ok(window.App.koreanWon(92000) === "9만 2,000", "koreanWon(92,000)");
  ok(window.App.koreanWon(8500) === "8,500원", "koreanWon(8,500원)");
  ok(window.App.koreanWon(0) === "", "koreanWon(0) 빈 값");

  // 실제 페이지 입력칸 모양을 흉내 낸 DOM 구성
  var moneyInputs = [];
  var quickInputs = [];
  var defaultInputs = [];
  var rows = [];

  for (var s = 0; s < SPEC.length; s++) {
    var item = SPEC[s];
    var field = new El("", "div");
    field.className = "field";
    var wrap = new El("", "div");
    wrap.className = "input-wrap";
    var unit = new El("", "span");
    unit.className = "unit";
    unit.textContent = item.unit || "";
    wrap._queryMap[".unit"] = unit;

    var input = new El(item.id, "input");
    input.value = item.value || "";
    if (item.money) input["data-money"] = "";
    if (item.quick) input["data-quick"] = item.quick;
    if (item["default"]) input["data-default"] = item["default"];

    wrap.appendChild(input);
    field.appendChild(wrap);

    rows.push({ item: item, input: input, field: field, wrap: wrap });
    if (item.money) moneyInputs.push(input);
    if (item.quick) quickInputs.push(input);
    if (item["default"]) defaultInputs.push(input);
  }

  document.querySelectorAll = function (sel) {
    if (sel === "input[data-money]") return moneyInputs;
    if (sel === "input[data-quick]") return quickInputs;
    if (sel === "input[data-default]") return defaultInputs;
    return [];
  };

  dispatch("DOMContentLoaded");

  function childrenByClass(field, cls) {
    var out = [];
    for (var i = 0; i < field.children.length; i++) {
      if (field.children[i].className === cls) out.push(field.children[i]);
    }
    return out;
  }

  function quickAmount(label) {
    var s = String(label).replace(/[,\s]/g, "");
    var m = s.match(/^([0-9]*\.?[0-9]+)(조|억|천만|백만|만|원)$/);
    if (!m) return 0;
    var mult = { "조": 1000000000000, "억": 100000000, "천만": 10000000, "백만": 1000000, "만": 10000, "원": 1 };
    return Math.round(parseFloat(m[1]) * mult[m[2]]);
  }

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var item2 = row.item;
    var isWon = (item2.unit || "").trim() === "원";

    // 예시 기본값: 빈 칸이면 채워지고, 원 단위 금액은 콤마 형식으로 표시
    if (item2["default"]) {
      var expected = window.App.comma(window.App.toNumber(item2["default"]));
      if (!item2.value) ok(row.input.value === expected, "기본값 적용(" + item2.id + "): " + row.input.value);
    }

    // 한글 금액 보조 표시는 '원' 단위 칸에만 붙습니다
    var hints = childrenByClass(row.field, "money-hint");
    var hadHint = row.field.children.length > 0 && hints.length === 1;
    ok(isWon ? hints.length === 1 : hints.length === 0, "보조 표시 생성(" + item2.id + ")");
    if (isWon && hadHint) {
      var n = window.App.toNumber(row.input.value);
      if (n >= 100000) {
        var want = window.App.koreanWon(n);
        if (!/원$/.test(want)) want += " 원";
        ok(textOf(hints[0]) === want, "보조 표시 문구(" + item2.id + "): " + textOf(hints[0]) + " / 기대 " + want);
        ok(hints[0].hidden !== true, "보조 표시 보임(" + item2.id + ")");
      } else {
        ok(textOf(hints[0]) === "" && hints[0].hidden === true, "10만 원 미만은 보조 표시 숨김(" + item2.id + ")");
      }
    }

    // 빠른 금액 버튼
    var boxes = childrenByClass(row.field, "quick-amounts");
    if (item2.quick) {
      var labels = item2.quick.split(",");
      ok(boxes.length === 1, "빠른 금액 버튼 그룹(" + item2.id + ")");
      if (boxes.length === 1) {
        var btns = boxes[0].children;
        ok(btns.length === labels.length, "빠른 금액 버튼 개수(" + item2.id + "): " + btns.length + " / 기대 " + labels.length);
        var first = btns[0];
        ok(first.type === "button", "빠른 금액 버튼 type=button(" + item2.id + ")");
        first.fire("click");
        var expected2 = window.App.comma(quickAmount(first.textContent));
        ok(quickAmount(first.textContent) > 0, "버튼 라벨 해석(" + item2.id + "): " + first.textContent);
        ok(row.input.value === expected2, "버튼 클릭 값(" + item2.id + "): " + row.input.value + " / 기대 " + expected2);
        var hintAfter = childrenByClass(row.field, "money-hint");
        if (isWon && hintAfter.length === 1) {
          ok(textOf(hintAfter[0]) !== "" || window.App.toNumber(row.input.value) < 100000, "버튼 클릭 후 보조 표시 갱신(" + item2.id + ")");
        }
      }
    } else {
      ok(boxes.length === 0, "빠른 금액 버튼 없음(" + item2.id + ")");
    }
  }

  return JSON.stringify({ failures: failures, passed: passed, total: passed + failures.length });
})();
