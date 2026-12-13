/* ==========================================================================
   최소 DOM 스텁 (DOM 단위 테스트용)
   실제 브라우저 없이 계산기 페이지의 render() 배선을 실행하기 위한 도구입니다.
   Python 검증 스크립트가 PAGE_IDS 배열을 먼저 주입합니다.
   ========================================================================== */

if (typeof Event === "undefined") {
  var Event = function (type) { this.type = type; };
}

function El(id, tag) {
  this.id = id || "";
  this.tagName = (tag || "div").toUpperCase();
  this.value = "";
  this.textContent = "";
  this._html = "";
  this.checked = false;
  this.disabled = false;
  this.hidden = false;
  this.className = "";
  this.style = {};
  this.children = [];
  this.parentNode = null;
  this.selectionStart = 0;
  this._handlers = {};
  this._queryMap = {};
  var set = {};
  this.classList = {
    add: function (c) { set[c] = 1; },
    remove: function (c) { delete set[c]; },
    contains: function (c) { return !!set[c]; },
    toggle: function (c) { if (set[c]) { delete set[c]; return false; } set[c] = 1; return true; }
  };
}

El.prototype.addEventListener = function (ev, fn) {
  (this._handlers[ev] = this._handlers[ev] || []).push(fn);
};

El.prototype.fire = function (ev) {
  var list = this._handlers[ev] || [];
  for (var i = 0; i < list.length; i++) {
    list[i]({ preventDefault: function () {}, target: this });
  }
};

El.prototype.appendChild = function (child) {
  this.children.push(child);
  child.parentNode = this;
  return child;
};

El.prototype.removeChild = function (child) {
  for (var i = 0; i < this.children.length; i++) {
    if (this.children[i] === child) { this.children.splice(i, 1); break; }
  }
};

// innerHTML = "" 로 비우면 자식 노드도 함께 사라지도록 접근자를 정의합니다.
Object.defineProperty(El.prototype, "innerHTML", {
  get: function () { return this._html || ""; },
  set: function (v) {
    this._html = v;
    if (v === "") this.children = [];
  }
});

El.prototype.setAttribute = function (k, v) { this[k] = v; };
El.prototype.getAttribute = function (k) { return this[k] === undefined ? null : this[k]; };
El.prototype.hasAttribute = function (k) { return Object.prototype.hasOwnProperty.call(this, k); };
El.prototype.dispatchEvent = function (ev) { this.fire((ev && ev.type) || "input"); };
El.prototype.setSelectionRange = function () {};
El.prototype.select = function () {};
El.prototype.focus = function () {};
El.prototype.querySelector = function (sel) { return this._queryMap[sel] || null; };
El.prototype.querySelectorAll = function (sel) { return this._queryMap[sel] || []; };

var REG = {};
var LISTENERS = {};

for (var _i = 0; _i < PAGE_IDS.length; _i++) {
  REG[PAGE_IDS[_i]] = new El(PAGE_IDS[_i]);
}

var document = {
  body: new El("body", "body"),
  createElement: function (tag) { return new El("", tag); },
  getElementById: function (id) { return REG[id] || null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  addEventListener: function (ev, fn) { (LISTENERS[ev] = LISTENERS[ev] || []).push(fn); }
};

var window = {};
var navigator = {};
navigator.clipboard = null;
window.isSecureContext = false;
window.location = {
  protocol: "https:",
  search: "",
  pathname: "/calculators/test.html",
  href: "https://asas907595-jpg.github.io/calculators/test.html",
  origin: "https://asas907595-jpg.github.io"
};
var location = window.location;
var history = { replaceState: function () {} };

function dispatch(ev) {
  var list = LISTENERS[ev] || [];
  for (var i = 0; i < list.length; i++) {
    list[i]({ preventDefault: function () {} });
  }
}
