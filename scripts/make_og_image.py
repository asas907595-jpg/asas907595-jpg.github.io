#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
계산키트 소셜 공유 이미지(og:image) 생성 스크립트

1200x630 PNG 1장을 저장소 루트에 만듭니다.
한글 폰트(Noto Sans CJK KR)가 없으면 시스템에서 찾을 수 있는 한글 폰트를 쓰고,
그마저 없으면 영문 문구만으로 그립니다.

사용법:
    python3 scripts/make_og_image.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "og-image.png"

W, H = 1200, 630

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgun.ttf",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
]

NAVY = (11, 27, 51)
NAVY_LIGHT = (22, 48, 79)
BLUE = (37, 99, 235)
BLUE_LIGHT = (157, 192, 255)
WHITE = (255, 255, 255)
MUTED = (150, 172, 205)


def find_font():
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return path
    return None


def font(size, path):
    if path:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    return ImageFont.load_default()


def text(draw, xy, value, fnt, fill, bold=False, anchor="la", spacing=0):
    """한글 폰트가 얇아 보이지 않도록 살짝 겹쳐 그려 굵게 만듭니다."""
    x, y = xy
    if bold:
        for dx, dy in ((1, 0), (0, 1), (1, 1)):
            draw.text((x + dx, y + dy), value, font=fnt, fill=fill, anchor=anchor, spacing=spacing)
    draw.text((x, y), value, font=fnt, fill=fill, anchor=anchor, spacing=spacing)


def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def build():
    img = Image.new("RGB", (W, H), NAVY)
    draw = ImageDraw.Draw(img)

    # 배경: 위에서 아래로 짙어지는 네이비 그라데이션
    for y in range(H):
        t = y / (H - 1)
        color = tuple(int(NAVY[i] + (NAVY_LIGHT[i] - NAVY[i]) * (1 - t) * 0.9) for i in range(3))
        draw.line([(0, y), (W, y)], fill=color)

    # 우상단 파란 빛무리
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([760, -320, 1560, 360], fill=120)
    mask = mask.filter(ImageFilter.GaussianBlur(150))
    img = Image.composite(Image.new("RGB", (W, H), (24, 56, 122)), img, mask)
    draw = ImageDraw.Draw(img)

    font_path = find_font()
    f_title = font(104, font_path)
    f_sub = font(40, font_path)
    f_chip = font(23, font_path)
    f_foot = font(24, font_path)
    f_card_label = font(24, font_path)
    f_card_big = font(58, font_path)
    f_card_row = font(22, font_path)
    f_pill = font(21, font_path)

    # 브랜드 마크 (사이트 파비콘과 같은 계산기 아이콘)
    rounded(draw, [80, 74, 172, 166], 22, fill=WHITE)
    mx, my = 80, 74
    draw.rounded_rectangle([mx + 20, my + 16, mx + 72, my + 76], radius=8, outline=NAVY, width=5)
    draw.line([(mx + 30, my + 34), (mx + 62, my + 34)], fill=NAVY, width=5)
    draw.line([(mx + 30, my + 48), (mx + 42, my + 48)], fill=NAVY, width=5)
    draw.line([(mx + 50, my + 48), (mx + 62, my + 48)], fill=NAVY, width=5)
    draw.line([(mx + 30, my + 62), (mx + 42, my + 62)], fill=NAVY, width=5)
    draw.line([(mx + 50, my + 62), (mx + 62, my + 62)], fill=NAVY, width=5)

    text(draw, (192, 88), "계산키트", f_title, WHITE, bold=True)
    text(draw, (196, 206), "생활·세금·금융 무료 계산기", f_sub, BLUE_LIGHT, bold=True)

    # 설명 한 줄
    f_desc = font(27, font_path)
    text(draw, (198, 268), "로그인 없이 브라우저에서 바로 계산하고,", f_desc, MUTED)
    text(draw, (198, 306), "계산 근거와 법령 조문까지 함께 확인하세요.", f_desc, MUTED)

    # 계산기 칩
    chips = ["양도소득세", "취득세", "증여세", "전월세 전환율", "퇴직금", "대출이자"]
    x, y = 198, 366
    for label in chips:
        w = draw.textlength(label, font=f_chip) + 40
        if x + w > 640:
            x, y = 198, y + 56
        rounded(draw, [x, y, x + w, y + 46], 23, fill=(25, 47, 84), outline=(53, 90, 148), width=1)
        text(draw, (x + 20, y + 11), label, f_chip, (206, 224, 255))
        x += w + 12

    # 하단 주소
    draw.line([(80, 528), (1120, 528)], fill=(44, 71, 112), width=2)
    text(draw, (80, 556), "asas907595-jpg.github.io", f_foot, (222, 233, 248), bold=True)
    text(draw, (1120, 556), "계산기 10종 · 심층 가이드 16편 · 무료", f_foot, MUTED, anchor="ra")

    # 결과 카드 (오른쪽)
    card = [708, 118, 1128, 470]
    shadow_mask = Image.new("L", (W, H), 0)
    sd = ImageDraw.Draw(shadow_mask)
    sd.rounded_rectangle([card[0] - 10, card[1] - 6, card[2] + 16, card[3] + 22], radius=32, fill=150)
    shadow_mask = shadow_mask.filter(ImageFilter.GaussianBlur(22))
    img = Image.composite(Image.new("RGB", (W, H), (4, 12, 26)), img, shadow_mask)
    draw = ImageDraw.Draw(img)

    rounded(draw, card, 28, fill=WHITE)
    rounded(draw, [card[0], card[1], card[2], card[1] + 10], 5, fill=BLUE)

    text(draw, (card[0] + 34, card[1] + 40), "예상 취득세", f_card_label, (95, 107, 124))
    f_card_big = font(48, font_path)
    text(draw, (card[0] + 34, card[1] + 76), "12,833,332원", f_card_big, NAVY, bold=True)

    draw.line([(card[0] + 34, card[1] + 168), (card[2] - 34, card[1] + 168)], fill=(227, 232, 239), width=2)

    rows = [("취득가액", "7억 원"), ("주택 수", "1주택 · 85㎡ 이하")]
    ry = card[1] + 190
    for k, v in rows:
        text(draw, (card[0] + 34, ry), k, f_card_row, (110, 122, 140))
        text(draw, (card[2] - 34, ry), v, f_card_row, NAVY, bold=True, anchor="ra")
        ry += 40

    rounded(draw, [card[0] + 34, card[3] - 72, card[0] + 34 + 226, card[3] - 28], 22, fill=(239, 245, 255))
    text(draw, (card[0] + 54, card[3] - 62), "2026년 요율 · 근거 표시", f_pill, (29, 78, 216), bold=True)

    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
