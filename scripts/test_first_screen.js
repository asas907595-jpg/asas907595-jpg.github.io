/* ==========================================================================
   첫 화면 결과 테스트

   페이지를 처음 열었을 때(공유 링크 없음) 예시 기본값이 채워지고
   계산 결과가 바로 표시되는지 확인합니다.
   PAGE_SPEC은 검증 스크립트가 실제 HTML에서 뽑아 주입합니다.
     { form, result, values:{id:value}, selects:{id:value},
       checks:[id], radios:{"name":[{value, checked}]} }
   ========================================================================== */
(function () {
  "use strict";

  var failures = [];
  var passed = 0;

  function ok(cond, msg) {
    if (cond) passed++;
    else failures.push(msg);
  }

  var form = PAGE_SPEC.form ? REG[PAGE_SPEC.form] : null;

  for (var id in PAGE_SPEC.values) {
    if (REG[id]) REG[id].value = PAGE_SPEC.values[id];
  }
  for (var sid in PAGE_SPEC.selects) {
    if (REG[sid]) REG[sid].value = PAGE_SPEC.selects[sid];
  }
  for (var c = 0; c < PAGE_SPEC.checks.length; c++) {
    if (REG[PAGE_SPEC.checks[c]]) REG[PAGE_SPEC.checks[c]].checked = true;
  }
  if (form) {
    for (var name in PAGE_SPEC.radios) {
      var list = [];
      var defs = PAGE_SPEC.radios[name];
      for (var r = 0; r < defs.length; r++) {
        var radio = new El("", "input");
        radio.value = defs[r].value;
        if (defs[r].checked) radio.checked = true;
        list.push(radio);
      }
      form._queryMap['input[name="' + name + '"]'] = list;
    }
  }

  dispatch("DOMContentLoaded");

  var target = REG[PAGE_SPEC.result];
  ok(!!target, "결과 요소 없음: " + PAGE_SPEC.result);
  var text = target ? String(target.textContent).trim() : "";
  ok(text !== "" && text !== "—", "첫 화면 결과가 비어 있음(" + PAGE_NAME + "): " + JSON.stringify(text));
  ok(/[0-9]/.test(text), "첫 화면 결과에 숫자 없음(" + PAGE_NAME + "): " + JSON.stringify(text));

  // 예시 기본값이 화면에도 남아 있는지 (render가 값을 지우지 않았는지)
  for (var vid in PAGE_SPEC.values) {
    var el = REG[vid];
    if (!el) continue;
    ok(String(el.value) !== "", "기본값이 화면에서 지워짐(" + vid + ")");
  }

  return JSON.stringify({ failures: failures, passed: passed, total: passed + failures.length });
})();
