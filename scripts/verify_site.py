#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
계산키트 사이트 검증 스크립트

1) 구조·메타·링크·중복 id·JSON-LD 검사
2) (선택) 계산 로직 단위 테스트 실행  —  --run-js

사용법:
    python3 scripts/verify_site.py
    python3 scripts/verify_site.py --run-js      # pip install dukpy 필요
"""

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# 배포 위치: GitHub Pages 루트 도메인(유저 사이트)
BASE_URL = "https://asas907595-jpg.github.io"
BASE_PATH = ""  # 루트 도메인이므로 하위 경로 없음

PAGES = [
    "index.html",
    "about.html",
    "contact.html",
    "privacy.html",
    "terms.html",
    "404.html",
    "calculators/capital-gains-tax.html",
    "calculators/brokerage-fee.html",
    "calculators/loan-interest.html",
    "calculators/stock-averaging.html",
    "calculators/salary-net.html",
    "calculators/severance-pay.html",
    "calculators/subscription-score.html",
    "calculators/acquisition-tax.html",
    "calculators/jeonse-monthly-rent.html",
    "calculators/gift-tax.html",
    "guides/index.html",
    "guides/capital-gains-tax-2026.html",
    "guides/loan-repayment-comparison.html",
    "guides/severance-and-irp-tax.html",
    "guides/salary-2026-deductions.html",
    "guides/subscription-strategy-2026.html",
    "guides/dsr-stress-loan-limit.html",
    "guides/acquisition-tax-exemption-2026.html",
    "guides/brokerage-fee-negotiation-guide.html",
    "guides/stock-averaging-and-tax-2026.html",
    "guides/year-end-tax-settlement-2026.html",
    "guides/jeonse-vs-monthly-rent-2026.html",
    "guides/gift-tax-exemption-2026.html",
    "guides/comprehensive-real-estate-tax-2026.html",
    "guides/youth-housing-dream-loan-2026.html",
    "guides/isa-account-tax-benefit-2026.html",
    "guides/housing-lease-report-2026.html",
]

CALC_PAGES = {
    "calculators/capital-gains-tax.html": "js/calc-capital-gains.js",
    "calculators/brokerage-fee.html": "js/calc-brokerage.js",
    "calculators/loan-interest.html": "js/calc-loan.js",
    "calculators/stock-averaging.html": "js/calc-stock.js",
    "calculators/salary-net.html": "js/calc-salary.js",
    "calculators/severance-pay.html": "js/calc-severance.js",
    "calculators/subscription-score.html": "js/calc-subscription.js",
    "calculators/acquisition-tax.html": "js/calc-acquisition.js",
    "calculators/jeonse-monthly-rent.html": "js/calc-jeonse.js",
    "calculators/gift-tax.html": "js/calc-gift.js",
}

DOM_NAMES = {
    "calculators/capital-gains-tax.html": "cgt",
    "calculators/brokerage-fee.html": "bf",
    "calculators/loan-interest.html": "loan",
    "calculators/stock-averaging.html": "stock",
    "calculators/salary-net.html": "salary",
    "calculators/severance-pay.html": "sev",
    "calculators/subscription-score.html": "sub",
    "calculators/acquisition-tax.html": "acq",
    "calculators/jeonse-monthly-rent.html": "jr",
    "calculators/gift-tax.html": "gt",
}

# 본문 분량 기준(공백 제외 글자 수)
CONTENT_PAGES = list(CALC_PAGES.keys()) + [
    "guides/index.html",
    "guides/capital-gains-tax-2026.html",
    "guides/loan-repayment-comparison.html",
    "guides/severance-and-irp-tax.html",
    "guides/salary-2026-deductions.html",
    "guides/subscription-strategy-2026.html",
    "guides/dsr-stress-loan-limit.html",
    "guides/acquisition-tax-exemption-2026.html",
    "guides/brokerage-fee-negotiation-guide.html",
    "guides/stock-averaging-and-tax-2026.html",
    "guides/year-end-tax-settlement-2026.html",
    "guides/jeonse-vs-monthly-rent-2026.html",
    "guides/gift-tax-exemption-2026.html",
    "guides/comprehensive-real-estate-tax-2026.html",
    "guides/youth-housing-dream-loan-2026.html",
    "guides/isa-account-tax-benefit-2026.html",
    "guides/housing-lease-report-2026.html",
]
MIN_CONTENT_CHARS = 2500

ADSENSE_CLIENT = "ca-pub-2724184968728867"
ADS_TXT_LINE = "google.com, pub-2724184968728867, DIRECT, f08c47fec0942fa0"

REQUIRED_ASSETS = [
    "css/style.css",
    "js/common.js",
    "assets/favicon.svg",
    "sitemap.xml",
    "robots.txt",
    "ads.txt",
    "README.md",
]

PREFERRED_TEXT = [
    "asas907595@gmail.com",
]

failures = []
warnings = []


def fail(msg):
    failures.append(msg)


def warn(msg):
    warnings.append(msg)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = None
        self.ids = []
        self.links = []          # (tag, attr, value)
        self.titles = []
        self.descriptions = []
        self.canonical = []
        self.h1 = 0
        self.details = 0
        self.tables = 0
        self.ad_slots = 0
        self.jsonld = []
        self.body_text = []
        self._in_title = False
        self._title_buf = []
        self._script_type = None
        self._script_buf = []
        self._in_body = False
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if "id" in a:
            self.ids.append(a["id"])
        if tag in ("a", "link", "script", "img", "source"):
            for key in ("href", "src"):
                if key in a:
                    self.links.append((tag, key, a[key]))
        if tag == "title":
            self._in_title = True
            self._title_buf = []
        if tag == "meta":
            name = (a.get("name") or "").lower()
            prop = (a.get("property") or "").lower()
            if name == "description":
                self.descriptions.append(a.get("content", ""))
            if prop == "og:title":
                pass
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href", ""))
        if tag == "h1":
            self.h1 += 1
        if tag == "details":
            self.details += 1
        if tag == "table":
            self.tables += 1
        if "ad-slot" in (a.get("class") or ""):
            self.ad_slots += 1
        if tag == "body":
            self._in_body = True
        if tag in ("script", "style"):
            if self._in_body:
                self._skip_depth += 1
        if tag == "script":
            self._script_type = a.get("type")
            self._script_buf = []

    def handle_endtag(self, tag):
        if tag == "title" and self._in_title:
            self._in_title = False
            self.titles.append("".join(self._title_buf).strip())
        if tag == "script":
            if self._script_type == "application/ld+json":
                self.jsonld.append("".join(self._script_buf).strip())
            self._script_type = None
            self._script_buf = []
        if tag in ("script", "style") and self._skip_depth > 0:
            self._skip_depth -= 1
        if tag == "body":
            self._in_body = False

    def handle_data(self, data):
        if self._in_title:
            self._title_buf.append(data)
        if self._script_type == "application/ld+json":
            self._script_buf.append(data)
        if self._in_body and self._skip_depth == 0:
            self.body_text.append(data)


def resolve(page_rel, value):
    """내부 링크를 실제 파일 경로로 변환. 외부/특수 링크면 None."""
    if not value:
        return None
    if value.startswith(("http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
        return None
    value = value.split("#", 1)[0].split("?", 1)[0]
    if not value:
        return None
    if value.startswith("/"):
        target = ROOT / value.lstrip("/")
    else:
        target = (ROOT / page_rel).parent / value
    if str(value).endswith("/"):
        target = target / "index.html"
    try:
        return target.resolve().relative_to(ROOT)
    except ValueError:
        return None


IDS_BY_PAGE = {}


def check_structure():
    for asset in REQUIRED_ASSETS:
        if not (ROOT / asset).exists():
            fail(f"필수 파일 없음: {asset}")

    titles = {}
    for page in PAGES:
        path = ROOT / page
        if not path.exists():
            fail(f"페이지 없음: {page}")
            continue

        html = path.read_text(encoding="utf-8")
        parser = PageParser()
        parser.feed(html)
        parser.close()
        IDS_BY_PAGE[page] = parser.ids

        label = page

        if parser.lang != "ko":
            fail(f"{label}: html lang='ko' 아님 ({parser.lang})")
        if '<meta charset="utf-8">' not in html.lower():
            fail(f"{label}: charset 선언 없음")
        if 'name="viewport"' not in html:
            fail(f"{label}: viewport 메타 없음")

        if len(parser.titles) != 1 or not parser.titles[0]:
            fail(f"{label}: title 태그가 1개가 아니거나 비어 있음")
        else:
            t = parser.titles[0]
            if len(t) > 70:
                warn(f"{label}: title 길이 {len(t)}자 (70자 이하 권장)")
            if t in titles:
                fail(f"{label}: title이 {titles[t]}와 중복")
            titles[t] = label

        if not parser.descriptions:
            fail(f"{label}: meta description 없음")
        else:
            d = parser.descriptions[0]
            if not (50 <= len(d) <= 200):
                warn(f"{label}: description 길이 {len(d)}자 (50~200자 권장)")

        if page != "404.html":
            if not parser.canonical:
                fail(f"{label}: canonical 없음")
            else:
                expected = BASE_URL + BASE_PATH + "/" + ("" if page == "index.html" else page)
                dir_form = expected[: -len("index.html")] if page.endswith("/index.html") else None
                if parser.canonical[0] != expected and parser.canonical[0] != dir_form:
                    fail(f"{label}: canonical 불일치 — {parser.canonical[0]} (기대 {expected})")

            # AdSense 스크립트(게시자 ID) 포함 여부
            if ADSENSE_CLIENT not in html:
                fail(f"{label}: AdSense 스크립트({ADSENSE_CLIENT}) 없음")

            # 상단 내비게이션에 가이드 링크 포함
            if 'guides/index.html">가이드' not in html:
                fail(f"{label}: 내비게이션에 가이드 링크 없음")

        # 본문 분량(공백 제외)
        if page in CONTENT_PAGES:
            text = "".join(parser.body_text)
            compact = re.sub(r"\s+", "", text)
            if len(compact) < MIN_CONTENT_CHARS:
                fail(f"{label}: 본문 {len(compact)}자 (기준 {MIN_CONTENT_CHARS}자 이상)")

        if parser.h1 != 1:
            fail(f"{label}: h1 개수 {parser.h1} (1개여야 함)")

        if len(parser.ids) != len(set(parser.ids)):
            dupes = sorted({i for i in parser.ids if parser.ids.count(i) > 1})
            fail(f"{label}: 중복 id — {', '.join(dupes)}")

        # 내부 링크
        for tag, attr, value in parser.links:
            target = resolve(page, value)
            if target is None:
                continue
            if not (ROOT / target).exists():
                fail(f"{label}: 깨진 {tag}[{attr}]='{value}'")

        # 앵커 링크 확인
        for tag, attr, value in parser.links:
            if tag == "a" and value.startswith("#") and len(value) > 1:
                anchor = value[1:]
                if anchor not in parser.ids:
                    fail(f"{label}: 앵커 대상 없음 '#{anchor}'")

        # JSON-LD
        for block in parser.jsonld:
            try:
                json.loads(block)
            except json.JSONDecodeError as exc:
                fail(f"{label}: JSON-LD 파싱 실패 — {exc}")

        # 계산기 페이지 추가 검사
        if page in CALC_PAGES:
            if parser.details < 4:
                fail(f"{label}: FAQ(details) {parser.details}개 (4개 이상 필요)")
            if parser.tables < 2:
                fail(f"{label}: 표 {parser.tables}개 (2개 이상 필요)")
            if parser.ad_slots < 1:
                warn(f"{label}: 광고 슬롯 없음")
            if "<h2>자주 묻는 질문</h2>" not in html:
                fail(f"{label}: FAQ 섹션 제목 없음")
            # JS id 연결 확인
            js_rel = CALC_PAGES[page]
            js_path = ROOT / js_rel
            if not js_path.exists():
                fail(f"{label}: 계산 스크립트 없음 {js_rel}")
            else:
                js = js_path.read_text(encoding="utf-8")
                used_ids = set(re.findall(r'getElementById\("([^"]+)"\)', js))
                missing = sorted(used_ids - set(parser.ids))
                if missing:
                    fail(f"{label}: JS가 참조하는 id가 HTML에 없음 — {', '.join(missing)}")
                if "calc-" not in js_rel:
                    fail(f"{label}: 스크립트 이름 규칙 확인")

        if "TODO" in html or "FIXME" in html:
            fail(f"{label}: TODO/FIXME 남아 있음")

        for text in PREFERRED_TEXT:
            if page in ("index.html", "about.html", "contact.html", "privacy.html", "terms.html"):
                if text not in html:
                    warn(f"{label}: '{text}' 문의처 표기 없음")

    # sitemap 검증
    sitemap = (ROOT / "sitemap.xml")
    if sitemap.exists():
        sm = sitemap.read_text(encoding="utf-8")
        locs = re.findall(r"<loc>([^<]+)</loc>", sm)
        indexable = [p for p in PAGES if p != "404.html"]
        if len(locs) != len(indexable):
            fail(f"sitemap URL {len(locs)}개 (색인 대상 페이지 {len(indexable)}개)")
        listed = set()
        for loc in locs:
            rel = loc.replace(BASE_URL + BASE_PATH + "/", "")
            if rel == "":
                rel = "index.html"
            elif rel.endswith("/"):
                rel = rel + "index.html"
            if not (ROOT / rel).exists():
                fail(f"sitemap: 존재하지 않는 URL {loc}")
                continue
            listed.add(rel)
        for page in indexable:
            if page not in listed:
                fail(f"sitemap: {page} 누락")
        if "404.html" in sm:
            fail("sitemap: 404 페이지가 포함되어 있음")

    # robots / ads
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8") if (ROOT / "robots.txt").exists() else ""
    if "Sitemap:" not in robots:
        fail("robots.txt: Sitemap 항목 없음")
    if "Mediapartners-Google" not in robots:
        warn("robots.txt: AdSense 크롤러 허용 항목 없음")

    ads = (ROOT / "ads.txt").read_text(encoding="utf-8") if (ROOT / "ads.txt").exists() else ""
    if "pub-" not in ads:
        warn("ads.txt: 게시자 ID 안내 없음")
    active = [ln.strip() for ln in ads.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    if ADS_TXT_LINE not in active:
        fail("ads.txt: 활성 레코드 누락 또는 형식 오류")


def check_js():
    try:
        import dukpy  # noqa: F401
    except ImportError:
        fail("--run-js: dukpy가 설치되어 있지 않습니다 (pip install dukpy)")
        return

    prelude = """
var window = {};
var document = {
  addEventListener: function () {},
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; }
};
var navigator = {};
var location = { protocol: "https:", search: "", pathname: "/", href: "" };
var history = { replaceState: function () {} };
"""
    parts = [prelude]
    for js in ["calc-capital-gains", "calc-brokerage", "calc-loan", "calc-stock", "calc-salary",
               "calc-severance", "calc-subscription", "calc-acquisition", "calc-jeonse", "calc-gift"]:
        parts.append((ROOT / "js" / (js + ".js")).read_text(encoding="utf-8"))
    parts.append((ROOT / "scripts" / "test_calculators.js").read_text(encoding="utf-8"))

    import dukpy

    try:
        raw = dukpy.evaljs("\n".join(parts))
    except Exception as exc:  # dukpy.JSRuntimeError
        fail(f"단위 테스트 실행 오류: {exc}")
        return

    result = json.loads(raw)
    if result["failures"]:
        for f in result["failures"]:
            fail("계산 테스트: " + f)
    print(f"  계산 로직 테스트: {result['passed']}/{result['total']} 통과")


def check_dom():
    try:
        import dukpy
    except ImportError:
        fail("--run-js: dukpy가 설치되어 있지 않습니다 (pip install dukpy)")
        return

    stub = (ROOT / "scripts" / "dom_stub.js").read_text(encoding="utf-8")
    common = (ROOT / "js" / "common.js").read_text(encoding="utf-8")
    test = (ROOT / "scripts" / "test_dom.js").read_text(encoding="utf-8")

    for page, js_rel in CALC_PAGES.items():
        name = DOM_NAMES[page]
        ids = IDS_BY_PAGE.get(page, [])
        prelude = "var PAGE_NAME = %s;\nvar PAGE_IDS = %s;\n" % (
            json.dumps(name), json.dumps(ids))
        calc = (ROOT / js_rel).read_text(encoding="utf-8")
        code = "\n".join([prelude, stub, common, calc, test])
        try:
            raw = dukpy.evaljs(code)
        except Exception as exc:
            fail(f"DOM 테스트({name}) 실행 오류: {exc}")
            continue
        result = json.loads(raw)
        for f in result["failures"]:
            fail(f"DOM 테스트({name}): {f}")
        print(f"  DOM 배선 테스트({name}): {result['passed']}/{result['total']} 통과")


def main():
    ap = argparse.ArgumentParser(description="계산키트 사이트 검증")
    ap.add_argument("--run-js", action="store_true", help="계산 로직 단위 테스트도 실행")
    args = ap.parse_args()

    print("계산키트 사이트 검증")
    print("=" * 52)
    check_structure()
    if args.run_js:
        check_js()
        check_dom()

    if warnings:
        print("\n경고:")
        for w in warnings:
            print("  · " + w)

    print("\n결과:")
    if failures:
        for f in failures:
            print("  ✗ " + f)
        print(f"\n실패 {len(failures)}건")
        return 1
    print("  ✓ 모든 검사 통과")
    return 0


if __name__ == "__main__":
    sys.exit(main())
