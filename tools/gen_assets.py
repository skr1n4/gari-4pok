#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Генератор оригинальной пиксель-графики для файтинга.
Вся арт-графика рисуется кодом (примитивы + ASCII-шаблоны) — это авторский
пиксель-арт, вдохновлённый вселенной, без использования чужих ассетов.
Запуск: python3 tools/gen_assets.py
"""
import json
import os
import random

from PIL import Image, ImageDraw

S = 4                      # спрайт-лист 256x320: более мелкая пиксельная сетка
PORTRAIT_SCALE = 6         # портреты 156x156 для высокого внутреннего canvas
BG_SCALE = 4               # фоны 960x540
FW, FH = 64, 80            # размер кадра в юнитах
BW, BH = 240, 135          # размер фона в юнитах (апскейл x4 -> 960x540)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
os.makedirs(ASSETS, exist_ok=True)


def C(hexs):
    hexs = hexs.lstrip("#")
    return (int(hexs[0:2], 16), int(hexs[2:4], 16), int(hexs[4:6], 16), 255)


# -----------------------------------------------------------------------------
# персонажи
# -----------------------------------------------------------------------------
CHARACTERS = [
    {
        "id": "harry", "name": "ГАРРИ ПОТТЕР", "title": "МАЛЬЧИК, КОТОРЫЙ ВЫЖИЛ",
        "skin": "#f0c8a0", "hair": "#26201c", "robe": "#7a1f1f", "robe_d": "#5a1414",
        "trim": "#d4a017", "wand": "#6b4a2f", "accent": "#ffd24a",
        "hair_style": "short", "hat": None, "glasses": True, "scar": True,
        "freckles": False, "beard": False, "height": 0, "eyes": "#181818",
        "accessory": "feather", "nose": "normal",
    },
    {
        "id": "hermione", "name": "ГЕРМИОНА ГРЕЙНДЖЕР", "title": "САМАЯ УМНАЯ ВЕДЬМА",
        "skin": "#f0c8a0", "hair": "#6b4226", "robe": "#8a2424", "robe_d": "#651818",
        "trim": "#d4a017", "wand": "#8a6a3a", "accent": "#ffd24a",
        "hair_style": "bushy", "hat": None, "glasses": False, "scar": False,
        "freckles": False, "beard": False, "height": -1, "eyes": "#181818",
        "accessory": "book", "nose": "normal",
    },
    {
        "id": "ron", "name": "РОН УИЗЛИ", "title": "ВЕРНЫЙ ДРУГ",
        "skin": "#f0c8a0", "hair": "#c86018", "robe": "#7a1f1f", "robe_d": "#5a1414",
        "trim": "#d4a017", "wand": "#7a5230", "accent": "#ffd24a",
        "hair_style": "short", "hat": None, "glasses": False, "scar": False,
        "freckles": True, "beard": False, "height": 1, "eyes": "#181818",
        "accessory": "none", "nose": "normal",
    },
    {
        "id": "draco", "name": "ДРАКО МАЛФОЙ", "title": "НАСЛЕДНИК СЛИЗЕРИНА",
        "skin": "#f0d0b0", "hair": "#e8e0c8", "robe": "#1e4630", "robe_d": "#14301f",
        "trim": "#b8c0c8", "wand": "#4a3a26", "accent": "#c0ffd2",
        "hair_style": "short", "hat": None, "glasses": False, "scar": False,
        "freckles": False, "beard": False, "height": 0, "eyes": "#3a4a5a",
        "accessory": "snake", "nose": "normal",
    },
    {
        "id": "dumbledore", "name": "АЛЬБУС ДАМБЛДОР", "title": "ДИРЕКТОР ХОГВАРТСА",
        "skin": "#f0d0b0", "hair": "#e8e8e8", "robe": "#4a2a6a", "robe_d": "#341c4c",
        "trim": "#c0a0e0", "wand": "#3a2a1a", "accent": "#ffe9a0",
        "hair_style": "long", "hat": "wizard", "glasses": True, "scar": False,
        "freckles": False, "beard": True, "height": 2, "eyes": "#4a6a9a",
        "accessory": "feather", "nose": "normal", "glasses_style": "half",
    },
    {
        "id": "snape", "name": "СЕВЕРУС СНЕЙП", "title": "МАСТЕР ЗЕЛИЙ",
        "skin": "#e8dcc8", "hair": "#181818", "robe": "#1c1c22", "robe_d": "#101014",
        "trim": "#3a3a44", "wand": "#2a2018", "accent": "#a0ffc8",
        "hair_style": "greasy", "hat": None, "glasses": False, "scar": False,
        "freckles": False, "beard": False, "height": 1, "eyes": "#40c080",
        "accessory": "potion", "nose": "long",
    },
    {
        "id": "mcgonagall", "name": "МИНЕРВА МАКГОНАГГАЛ", "title": "ГЛАВА ГРИФФОРА",
        "skin": "#f0c8a0", "hair": "#3a2a1a", "robe": "#1e4630", "robe_d": "#14301f",
        "trim": "#c0c0c0", "wand": "#5a4a30", "accent": "#d2ffe0",
        "hair_style": "bun", "hat": "witch", "glasses": True, "scar": False,
        "freckles": False, "beard": False, "height": 0, "eyes": "#181818",
        "accessory": "cat", "nose": "normal",
    },
    {
        "id": "voldemort", "name": "ВОЛДЕМОРТ", "title": "ТОЙ, КОГО НЕЛЬЗЯ НАЗЫВАТЬ",
        "skin": "#d8d4cc", "hair": "#181818", "robe": "#141416", "robe_d": "#0a0a0c",
        "trim": "#2a4a2a", "wand": "#e8e0d0", "accent": "#7aff5a",
        "hair_style": "bald", "hat": None, "glasses": False, "scar": False,
        "freckles": False, "beard": False, "height": 1, "eyes": "#c02020",
        "accessory": "snake", "nose": "none",
    },
]

# исправление опечатки в титуле (чтобы не держать странное выражение выше)
for ch in CHARACTERS:
    if ch["id"] == "mcgonagall":
        ch["title"] = "ГЛАВА ГРИФФОРА"

FRAMES = ["idle_a", "idle_b", "crouch_a", "crouch_b",
          "walk_a", "walk_b", "walk_c", "walk_d", "jump",
          "roll_a", "roll_b", "roll_c", "roll_d",
          "airRoll_a", "airRoll_b", "airRoll_c", "airRoll_d",
          "punch", "kick", "cast", "hit", "block", "down", "win", "special"]


# -----------------------------------------------------------------------------
# базовые хелперы рисования (в юнитах)
# -----------------------------------------------------------------------------
def new_frame():
    return Image.new("RGBA", (FW, FH), (0, 0, 0, 0))


def rect(d, x0, y0, x1, y1, c):
    if x1 < x0:
        x0, x1 = x1, x0
    if y1 < y0:
        y0, y1 = y1, y0
    d.rectangle([x0, y0, x1, y1], fill=c)


def hline(d, x0, x1, y, c):
    rect(d, x0, y, x1, y, c)


def vline(d, x, y0, y1, c):
    rect(d, x, y0, x, y1, c)


def line(d, x0, y0, x1, y1, c, thick=1):
    """Линия Брезенхэма; thick=2 даёт палочку толщиной 2 юнита."""
    dx = abs(x1 - x0)
    dy = -abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx + dy
    while True:
        rect(d, x0, y0, x0 + thick - 1, y0 + thick - 1, c)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def poly(d, pts, fill, outline=None):
    d.polygon(pts, fill=fill, outline=outline)


# -----------------------------------------------------------------------------
# части тела
# -----------------------------------------------------------------------------
def draw_head(d, p, cfg, hx, hy):
    """Голова 14x14, лицом вправо."""
    skin = C(p["skin"])
    hair = C(p["hair"])
    dark = C("#14100c")
    style = cfg["hair_style"]

    rows = [(0, 4, 9), (1, 2, 11)] + [(y, 1, 12) for y in range(2, 12)] + \
           [(12, 2, 11), (13, 4, 9)]
    for (y, x0, x1) in rows:
        hline(d, hx + x0 - 1, hx + x1 + 1, hy + y, dark)
    for (y, x0, x1) in rows:
        hline(d, hx + x0, hx + x1, hy + y, skin)

    # волосы
    if style != "bald":
        hline(d, hx + 3, hx + 10, hy - 2, hair)
        hline(d, hx + 1, hx + 12, hy - 1, hair)
        hline(d, hx + 0, hx + 13, hy + 0, hair)
        if style == "short":
            hline(d, hx + 1, hx + 6, hy + 1, hair)      # чёлка
            vline(d, hx + 0, hy + 1, hy + 12, hair)      # затылок
            vline(d, hx + 1, hy + 1, hy + 11, hair)
        elif style == "bushy":
            hline(d, hx - 1, hx + 13, hy - 3, hair)
            hline(d, hx - 2, hx + 13, hy - 2, hair)
            hline(d, hx - 2, hx + 13, hy - 1, hair)
            vline(d, hx - 2, hy - 1, hy + 14, hair)
            vline(d, hx - 1, hy - 1, hy + 15, hair)
            vline(d, hx + 0, hy + 0, hy + 15, hair)
            hline(d, hx + 2, hx + 7, hy + 1, hair)
            hline(d, hx - 2, hx + 1, hy + 16, hair)      # на плечах
        elif style == "long":  # дамблдор: длинные волосы по бокам
            hline(d, hx + 2, hx + 11, hy - 3, hair)
            vline(d, hx + 0, hy - 1, hy + 26, hair)
            vline(d, hx + 1, hy + 0, hy + 24, hair)
            hline(d, hx + 2, hx + 6, hy + 1, hair)
        elif style == "greasy":  # снейп: свисающие пряди
            hline(d, hx + 2, hx + 11, hy - 2, hair)
            hline(d, hx + 1, hx + 12, hy - 1, hair)
            vline(d, hx + 1, hy + 0, hy + 19, hair)
            vline(d, hx + 2, hy + 1, hy + 17, hair)
            vline(d, hx + 0, hy + 1, hy + 14, hair)
            hline(d, hx + 2, hx + 6, hy + 1, hair)
        elif style == "bun":
            hline(d, hx + 2, hx + 11, hy - 2, hair)
            vline(d, hx + 0, hy - 1, hy + 12, hair)
            vline(d, hx + 1, hy + 0, hy + 11, hair)
            hline(d, hx + 2, hx + 7, hy + 1, hair)
            rect(d, hx - 4, hy - 5, hx - 2, hy - 3, hair)   # пучок
            rect(d, hx - 3, hy - 6, hx - 2, hy - 3, hair)

    # глаз
    eye = C(cfg["eyes"])
    rect(d, hx + 10, hy + 6, hx + 11, hy + 7, eye)
    # рот
    if style != "bald":
        hline(d, hx + 10, hx + 11, hy + 11, C("#8a4030"))
    else:
        hline(d, hx + 9, hx + 11, hy + 11, C("#7a2020"))

    # очки
    if cfg["glasses"]:
        gd = C("#101010")
        vline(d, hx + 9, hy + 5, hy + 8, gd)
        vline(d, hx + 12, hy + 5, hy + 8, gd)
        hline(d, hx + 9, hx + 12, hy + 5, gd)
        hline(d, hx + 9, hx + 12, hy + 8, gd)
        hline(d, hx + 3, hx + 8, hy + 6, gd)  # дужка

    # шрам
    if cfg["scar"]:
        sr = C("#c03028")
        rect(d, hx + 10, hy + 2, hx + 10, hy + 2, sr)
        rect(d, hx + 11, hy + 3, hx + 11, hy + 3, sr)
        rect(d, hx + 10, hy + 4, hx + 10, hy + 4, sr)

    # веснушки
    if cfg["freckles"]:
        fr = C("#b07040")
        rect(d, hx + 8, hy + 9, hx + 8, hy + 9, fr)
        rect(d, hx + 10, hy + 10, hx + 10, hy + 10, fr)
        rect(d, hx + 12, hy + 9, hx + 12, hy + 9, fr)

    draw_recognizable_details(d, p, cfg, hx, hy)


def draw_recognizable_details(d, p, cfg, hx, hy):
    """Крупные фирменные черты лица, читаемые даже на маленьком спрайте."""
    skin = C(p["skin"])
    dark = C("#14100c")
    white = C("#fff4dc")
    eye = C(cfg["eyes"])
    char_id = cfg["id"]

    # Два крупных глаза вместо одного едва заметного пикселя.
    if char_id == "voldemort":
        rect(d, hx + 5, hy + 6, hx + 8, hy + 8, C("#3a1010"))
        rect(d, hx + 10, hy + 6, hx + 13, hy + 8, C("#3a1010"))
        rect(d, hx + 6, hy + 6, hx + 7, hy + 7, eye)
        rect(d, hx + 11, hy + 6, hx + 12, hy + 7, eye)
        rect(d, hx + 6, hy + 6, hx + 6, hy + 6, C("#ff8070"))
        rect(d, hx + 11, hy + 6, hx + 11, hy + 6, C("#ff8070"))
    else:
        rect(d, hx + 5, hy + 6, hx + 7, hy + 8, white)
        rect(d, hx + 10, hy + 6, hx + 12, hy + 8, white)
        rect(d, hx + 6, hy + 7, hx + 7, hy + 8, eye)
        rect(d, hx + 11, hy + 7, hx + 12, hy + 8, eye)

    # Нос: у Снейпа он длинный, у Волдеморта вообще отсутствует.
    if char_id == "snape":
        rect(d, hx + 12, hy + 7, hx + 14, hy + 10, skin)
        rect(d, hx + 14, hy + 9, hx + 14, hy + 10, dark)
    elif char_id != "voldemort":
        rect(d, hx + 12, hy + 8, hx + 13, hy + 9, skin)
        rect(d, hx + 13, hy + 9, hx + 13, hy + 9, C("#b07860"))

    # Брови делают выражение лица узнаваемым.
    if char_id in ("snape", "dumbledore"):
        brow = C(p["hair"])
        hline(d, hx + 4, hx + 7, hy + 5, brow)
        hline(d, hx + 10, hx + 13, hy + 5, brow)
    elif char_id == "draco":
        hline(d, hx + 5, hx + 7, hy + 5, C("#b8a878"))
        hline(d, hx + 10, hx + 12, hy + 5, C("#b8a878"))

    # Очки Гарри и Макгонаггал — крупная квадратная оправа с перемычкой.
    if cfg["glasses"]:
        gd = C("#101010")
        if cfg.get("glasses_style") == "half":
            hline(d, hx + 4, hx + 8, hy + 8, gd)
            hline(d, hx + 10, hx + 14, hy + 8, gd)
            vline(d, hx + 4, hy + 6, hy + 8, gd)
            vline(d, hx + 14, hy + 6, hy + 8, gd)
        else:
            rect(d, hx + 4, hy + 5, hx + 8, hy + 9, gd)
            rect(d, hx + 5, hy + 6, hx + 7, hy + 8, white)
            rect(d, hx + 6, hy + 7, hx + 7, hy + 8, eye)
            rect(d, hx + 9, hy + 5, hx + 14, hy + 9, gd)
            rect(d, hx + 10, hy + 6, hx + 13, hy + 8, white)
            rect(d, hx + 11, hy + 7, hx + 12, hy + 8, eye)
            hline(d, hx + 8, hx + 10, hy + 6, gd)
            hline(d, hx + 2, hx + 4, hy + 6, gd)

    # Молния на лбу Гарри — отдельный яркий знак, а не случайная точка.
    if cfg["scar"]:
        sr = C("#d83028")
        rect(d, hx + 7, hy + 1, hx + 8, hy + 2, sr)
        rect(d, hx + 6, hy + 3, hx + 7, hy + 3, sr)
        rect(d, hx + 7, hy + 4, hx + 8, hy + 4, sr)
        rect(d, hx + 8, hy + 5, hx + 9, hy + 5, sr)

    # Веснушки Рона рисуем шире, чтобы рыжий облик читался на расстоянии.
    if cfg["freckles"]:
        fr = C("#a85828")
        for fx, fy in ((5, 9), (8, 10), (11, 9), (13, 10), (7, 11)):
            rect(d, hx + fx, hy + fy, hx + fx, hy + fy, fr)

    # Лёгкие зелёные прожилки на бледном лице Волдеморта.
    if char_id == "voldemort":
        vein = C("#607060")
        rect(d, hx + 4, hy + 10, hx + 4, hy + 11, vein)
        rect(d, hx + 13, hy + 10, hx + 13, hy + 11, vein)


def draw_hat(d, p, cfg, hx, hy):
    hat = cfg["hat"]
    if not hat:
        return
    robe = C(p["robe"])
    trim = C(p["trim"])
    dark = C("#0c0a08")
    if hat == "wizard":
        for j in range(12):
            w = 7 - j // 2
            x = hx + 7 + j // 3
            hline(d, x - w, x + w, hy - 12 + j, robe)
        hline(d, hx + 5, hx + 9, hy - 1, dark)
        hline(d, hx + 7, hx + 15, hy - 1, dark)
        hline(d, hx + 6, hx + 14, hy - 2, trim)   # лента
        hline(d, hx + 5, hx + 15, hy - 1, robe)
    elif hat == "witch":
        hline(d, hx - 4, hx + 18, hy - 2, dark)
        hline(d, hx - 3, hx + 17, hy - 3, robe)
        for j in range(9):
            w = 5 - j // 2
            hline(d, hx + 7 - w, hx + 7 + w, hy - 4 - j + 1, robe)
        hline(d, hx + 3, hx + 11, hy - 6, trim)


def draw_accessory(d, p, cfg, ty, hx, hy):
    """Характерный предмет или эмблема поверх мантии."""
    kind = cfg.get("accessory", "none")
    if kind == "book":
        # Книга Гермионы слева от корпуса.
        rect(d, 14, ty + 8, 22, ty + 22, C("#4a2a18"))
        rect(d, 15, ty + 9, 21, ty + 20, C("#e8d8a8"))
        vline(d, 18, ty + 9, ty + 20, C("#b89a60"))
        hline(d, 15, 21, ty + 10, C("#d4a017"))
        hline(d, 15, 21, ty + 19, C("#d4a017"))
    elif kind == "potion":
        # Маленький зелёный флакон у Снейпа.
        rect(d, 14, ty + 10, 20, ty + 21, C("#20202a"))
        rect(d, 15, ty + 13, 19, ty + 20, C("#40c080"))
        rect(d, 16, ty + 8, 18, ty + 10, C("#c0c0c0"))
        rect(d, 17, ty + 7, 17, ty + 8, C("#6b4a2f"))
        rect(d, 16, ty + 14, 16, ty + 16, C("#b0ffd0"))
    elif kind == "snake":
        # Змеиная эмблема на груди Слизерина/Волдеморта.
        rect(d, 29, ty + 7, 34, ty + 16, C("#0a0a0c"))
        line(d, 31, ty + 8, 34, ty + 10, C("#70ff70"))
        line(d, 34, ty + 10, 31, ty + 12, C("#70ff70"))
        line(d, 31, ty + 12, 33, ty + 14, C("#70ff70"))
        rect(d, 30, ty + 13, 31, ty + 14, C("#b0ffb0"))
    elif kind == "feather":
        # Золотое перо Феникса на плече Гарри и Дамблдора.
        feather = C("#ffd24a")
        line(d, 23, ty + 5, 27, ty + 14, feather)
        line(d, 24, ty + 7, 21, ty + 10, feather)
        line(d, 25, ty + 9, 29, ty + 11, feather)
        rect(d, 27, ty + 13, 28, ty + 14, C("#fff2b0"))
    elif kind == "cat":
        # Маленькая кошка Макгонаггал слева от мантии.
        rect(d, 14, ty + 18, 20, ty + 25, C("#302030"))
        rect(d, 14, ty + 15, 16, ty + 18, C("#302030"))
        rect(d, 19, ty + 15, 21, ty + 18, C("#302030"))
        rect(d, 15, ty + 16, 15, ty + 16, C("#d2ffe0"))
        rect(d, 20, ty + 16, 20, ty + 16, C("#d2ffe0"))
        line(d, 20, ty + 23, 23, ty + 20, C("#302030"))


def draw_torso(d, p, cfg, ty, lean=0, skirt=50, bob=0):
    """Мантия: плечи (ty) -> бёдра (ty+22) -> подол (ty+skirt)."""
    robe = C(p["robe"])
    robe_d = C(p["robe_d"])
    trim = C(p["trim"])
    dark = C("#14100c")
    acc = C(p["accent"])

    # торс
    pts = [(24 + lean, ty), (38 + lean, ty), (40, ty + 22), (22, ty + 22)]
    poly(d, pts, robe, dark)
    # воротник
    hline(d, 26 + lean, 36 + lean, ty, trim)
    hline(d, 27 + lean, 35 + lean, ty + 1, trim)
    # полочка и пуговицы
    vline(d, 35 + lean, ty + 3, ty + 19, robe_d)
    rect(d, 34 + lean, ty + 5, 34 + lean, ty + 5, dark)
    rect(d, 34 + lean, ty + 10, 34 + lean, ty + 10, dark)
    rect(d, 34 + lean, ty + 15, 34 + lean, ty + 15, dark)
    # юбка мантии
    hem = ty + skirt
    pts = [(22, ty + 22), (40, ty + 22), (43, hem), (19, hem)]
    poly(d, pts, robe, dark)
    # складки
    vline(d, 26, ty + 24, hem - 2, robe_d)
    vline(d, 32, ty + 24, hem - 2, robe_d)
    vline(d, 37, ty + 24, hem - 2, robe_d)
    # пояс
    hline(d, 22, 40, ty + 20, trim)
    hline(d, 22, 40, ty + 21, trim)
    rect(d, 28, ty + 19, 29, ty + 22, acc)
    # подол
    hline(d, 19, 43, hem - 1, trim)


def draw_arm_back(d, p, cfg, ty, pose="down"):
    robe_d = C(p["robe_d"])
    skin = C(p["skin"])
    dark = C("#14100c")
    if pose == "down":
        rect(d, 25, ty + 3, 29, ty + 16, robe_d)
        rect(d, 25, ty + 15, 29, ty + 17, dark)
        rect(d, 26, ty + 17, 28, ty + 19, skin)
    elif pose == "fwd":
        rect(d, 27, ty + 7, 41, ty + 11, robe_d)
        rect(d, 41, ty + 7, 43, ty + 10, skin)
    elif pose == "back":
        rect(d, 18, ty + 2, 26, ty + 6, robe_d)
        rect(d, 16, ty + 2, 18, ty + 5, skin)


def draw_arm_front(d, p, cfg, ty, pose="down", lean=0):
    robe = C(p["robe"])
    skin = C(p["skin"])
    trim = C(p["trim"])
    sx = 36 + lean
    if pose == "down":
        rect(d, sx - 1, ty + 3, sx + 3, ty + 18, robe)
        hline(d, sx - 1, sx + 3, ty + 18, trim)
        rect(d, sx, ty + 19, sx + 2, ty + 22, skin)
    elif pose == "fwd":
        rect(d, sx, ty + 2, sx + 16, ty + 6, robe)
        hline(d, sx + 14, sx + 16, ty + 2, trim)
        hline(d, sx + 14, sx + 16, ty + 6, trim)
        rect(d, sx + 16, ty + 2, sx + 18, ty + 5, skin)
    elif pose == "fwd_up":
        rect(d, sx, ty - 4, sx + 14, ty, robe)
        vline(d, sx + 13, ty - 4, ty, trim)
        rect(d, sx + 14, ty - 4, sx + 16, ty - 1, skin)
    elif pose == "up":
        rect(d, sx - 1, ty - 15, sx + 3, ty + 2, robe)
        hline(d, sx - 1, sx + 3, ty - 15, trim)
        rect(d, sx, ty - 18, sx + 2, ty - 15, skin)
    elif pose == "back":
        rect(d, sx - 16, ty + 2, sx - 2, ty + 6, robe)
        rect(d, sx - 18, ty + 2, sx - 16, ty + 5, skin)
    elif pose == "block":
        rect(d, sx, ty + 4, sx + 12, ty + 8, robe)
        vline(d, sx + 11, ty + 4, ty + 8, trim)
        rect(d, sx + 12, ty + 4, sx + 14, ty + 7, skin)
    return sx


def draw_wand(d, p, cfg, hx, hy, pose="down"):
    wood = C(p["wand"])
    acc = C(p["accent"])
    if pose == "none":
        return
    if pose == "down":
        line(d, hx, hy, hx + 4, hy + 13, wood)
        rect(d, hx + 4, hy + 13, hx + 5, hy + 14, acc)
    elif pose == "fwd":
        line(d, hx, hy, hx + 15, hy, wood)
        rect(d, hx + 15, hy, hx + 16, hy + 1, acc)
    elif pose == "up":
        line(d, hx, hy, hx + 2, hy - 15, wood)
        rect(d, hx + 2, hy - 17, hx + 3, hy - 16, acc)
    elif pose == "diag":
        line(d, hx, hy, hx + 13, hy - 10, wood)
        rect(d, hx + 13, hy - 11, hx + 14, hy - 10, acc)
    elif pose == "block_wand":
        line(d, hx, hy, hx + 12, hy, wood)
        rect(d, hx + 12, hy, hx + 13, hy + 1, acc)


def draw_shoes(d, p, cfg, ty, skirt=50, shoe_up=False):
    hem = ty + skirt
    shoe = C("#1c1410")
    rect(d, 24, hem + 1, 28, hem + 3, shoe)
    rect(d, 24, hem + 3, 28, hem + 4, C("#0c0806"))
    if shoe_up:
        rect(d, 33, hem - 1, 37, hem + 1, shoe)
        rect(d, 33, hem + 1, 37, hem + 2, C("#0c0806"))
    else:
        rect(d, 34, hem + 1, 38, hem + 3, shoe)
        rect(d, 34, hem + 3, 38, hem + 4, C("#0c0806"))


def draw_kick_leg(d, p, cfg, ty):
    robe = C(p["robe"])
    shoe = C("#1c1410")
    # задняя нога
    rect(d, 28, ty + 30, 32, ty + 46, C(p["robe_d"]))
    rect(d, 27, ty + 46, 32, ty + 49, shoe)
    # передняя нога вытянута
    rect(d, 38, ty + 22, 52, ty + 26, robe)
    rect(d, 51, ty + 21, 55, ty + 26, shoe)
    rect(d, 51, ty + 21, 55, ty + 22, C("#0c0806"))


def draw_beard(d, p, cfg, hx, hy):
    beard = C(p["hair"])
    dark = C("#14100c")
    pts = [(hx + 2, hy + 12), (hx + 12, hy + 12), (hx + 15, hy + 30),
           (hx + 12, hy + 34), (hx + 8, hy + 37), (hx + 4, hy + 34),
           (hx + 1, hy + 30)]
    poly(d, pts, beard, dark)
    hline(d, hx + 6, hx + 12, hy + 11, C("#c8c8c8"))  # усы


def draw_lying(d, p, cfg):
    """Кадр падения: тело горизонтально, голова влево."""
    robe = C(p["robe"])
    robe_d = C(p["robe_d"])
    skin = C(p["skin"])
    dark = C("#14100c")
    hair = C(p["hair"])
    # тело
    rect(d, 20, 56, 48, 66, robe)
    rect(d, 20, 56, 48, 57, dark)
    rect(d, 20, 65, 48, 66, dark)
    # ноги
    rect(d, 48, 58, 56, 62, robe_d)
    rect(d, 48, 64, 56, 68, robe_d)
    rect(d, 55, 57, 59, 61, C("#1c1410"))
    rect(d, 55, 63, 59, 67, C("#1c1410"))
    # голова
    rect(d, 10, 56, 18, 64, skin)
    rect(d, 10, 56, 18, 57, dark)
    rect(d, 10, 63, 18, 64, dark)
    rect(d, 9, 57, 9, 63, dark)
    rect(d, 19, 57, 19, 63, dark)
    rect(d, 11, 55, 17, 55, hair if cfg["hair_style"] != "bald" else skin)
    rect(d, 11, 54, 16, 54, hair if cfg["hair_style"] != "bald" else skin)
    rect(d, 12, 59, 13, 60, C(cfg["eyes"]))  # закрытый глаз
    # рука вверх
    rect(d, 30, 48, 34, 56, robe)
    rect(d, 30, 46, 32, 48, skin)
    # палочка упала
    line(d, 40, 72, 50, 75, C(p["wand"]))


# -----------------------------------------------------------------------------
# позы
# -----------------------------------------------------------------------------
POSES = {
    "idle_a":  dict(bob=0, arm="down", wand="down", hx=28, hy=12, lean=0, skirt=50, arm_b="down"),
    "idle_b":  dict(bob=1, arm="down", wand="down", hx=28, hy=13, lean=0, skirt=50, arm_b="down"),
    "crouch_a": dict(bob=0, arm="down", wand="down", hx=28, hy=12, lean=0, skirt=50, arm_b="down", crouch=True),
    "crouch_b": dict(bob=1, arm="down", wand="down", hx=28, hy=13, lean=0, skirt=50, arm_b="down", crouch=True),
    "walk_a":  dict(bob=0, arm="down", wand="down", hx=29, hy=12, lean=1, skirt=50, arm_b="down", step=1),
    "walk_b":  dict(bob=1, arm="down", wand="down", hx=27, hy=13, lean=-1, skirt=50, arm_b="down", shoe_up=True, step=0),
    "walk_c":  dict(bob=0, arm="down", wand="down", hx=27, hy=12, lean=-1, skirt=50, arm_b="down", step=-1),
    "walk_d":  dict(bob=1, arm="down", wand="down", hx=29, hy=13, lean=1, skirt=50, arm_b="down", step=0),
    "jump":    dict(bob=2, arm="down", wand="down", hx=28, hy=10, lean=0, skirt=50, arm_b="down", jump=True),
    "punch":   dict(bob=1, arm="fwd", wand="fwd", hx=29, hy=13, lean=2, skirt=50, arm_b="down"),
    "kick":    dict(bob=1, arm="back", wand="down", hx=26, hy=13, lean=-2, skirt=44, arm_b="back", kick=True),
    "cast":    dict(bob=0, arm="fwd_up", wand="diag", hx=29, hy=12, lean=1, skirt=50, arm_b="down"),
    "hit":     dict(bob=1, arm="back", wand="down", hx=25, hy=13, lean=-3, skirt=50, arm_b="back"),
    "block":   dict(bob=2, arm="block", wand="block_wand", hx=28, hy=14, lean=-1, skirt=52, arm_b="down"),
    "down":    dict(lying=True),
    "win":     dict(bob=0, arm="up", wand="up", hx=28, hy=10, lean=0, skirt=50, arm_b="down"),
    "special": dict(bob=1, arm="fwd", wand="diag", hx=29, hy=13, lean=3, skirt=50, arm_b="fwd"),
}

# The high-density renderer turns these poses into tumbling frames.  Aliases
# also keep the legacy generator usable when it is called directly.
for _roll_name in ("roll_a", "roll_b", "roll_c", "roll_d"):
    POSES[_roll_name] = POSES["crouch_a"]
for _air_roll_name in ("airRoll_a", "airRoll_b", "airRoll_c", "airRoll_d"):
    POSES[_air_roll_name] = POSES["jump"]


def draw_frame(cfg, pose_name):
    img = new_frame()
    d = ImageDraw.Draw(img)
    p = cfg
    pose = POSES[pose_name]

    if pose.get("lying"):
        draw_lying(d, p, cfg)
        return img

    bob = pose["bob"]
    ty = 26 + bob + cfg["height"]          # плечи
    hx = pose["hx"]
    hy = pose["hy"] + cfg["height"]
    lean = pose["lean"]
    skirt = pose["skirt"]

    draw_arm_back(d, p, cfg, ty, pose["arm_b"])
    draw_torso(d, p, cfg, ty, lean=lean, skirt=skirt, bob=bob)
    draw_accessory(d, p, cfg, ty, hx, hy)
    if cfg["beard"]:
        draw_beard(d, p, cfg, hx, hy)
    draw_head(d, p, cfg, hx, hy)
    draw_hat(d, p, cfg, hx, hy)
    # рука + палочка
    if pose["arm"] == "down":
        sx = 36 + lean
        hand = (sx + 1, ty + 21)
    elif pose["arm"] == "fwd":
        sx = 36 + lean
        hand = (sx + 17, ty + 3)
    elif pose["arm"] == "fwd_up":
        sx = 36 + lean
        hand = (sx + 15, ty - 3)
    elif pose["arm"] == "up":
        sx = 36 + lean
        hand = (sx + 1, ty - 17)
    elif pose["arm"] == "back":
        sx = 36 + lean
        hand = (sx - 17, ty + 3)
    elif pose["arm"] == "block":
        sx = 36 + lean
        hand = (sx + 13, ty + 5)
    else:
        hand = (37, ty + 21)
    draw_arm_front(d, p, cfg, ty, pose["arm"], lean=lean)
    draw_wand(d, p, cfg, hand[0], hand[1], pose["wand"])

    if pose.get("kick"):
        draw_kick_leg(d, p, cfg, ty)
    else:
        draw_shoes(d, p, cfg, ty, skirt=skirt, shoe_up=pose.get("shoe_up", False))
    return img


# -----------------------------------------------------------------------------
# фоны
# -----------------------------------------------------------------------------
def upscale(img, k, smooth=False):
    # Мягкий апскейл даёт более детальную, но всё ещё пиксельную графику.
    resample = Image.Resampling.BILINEAR if smooth else Image.Resampling.NEAREST
    return img.resize((img.width * k, img.height * k), resample)


def bg_great_hall():
    img = Image.new("RGBA", (BW, BH), C("#1a1230"))
    d = ImageDraw.Draw(img)
    # стена с градиентом
    for y in range(0, 100):
        t = y / 100.0
        col = (int(26 + 14 * t), int(18 + 10 * t), int(48 + 20 * t), 255)
        hline(d, 0, BW - 1, y, col)
    # панели
    for x in range(0, BW, 20):
        vline(d, x, 0, 99, C("#120c22"))
    # окна с арками
    for wx in (28, 104, 180):
        for j in range(60):
            w = 20 - abs(j - 30) * 2 // 3 if j < 12 else 20
            hline(d, wx + 20 - w, wx + 20 + w, 12 + j, C("#0c1030"))
        vline(d, wx, 12, 72, C("#2a2040"))
        vline(d, wx + 40, 12, 72, C("#2a2040"))
        hline(d, wx - 1, wx + 41, 72, C("#2a2040"))
        hline(d, wx - 2, wx + 42, 73, C("#0c0818"))
        rng = random.Random(wx)
        for _ in range(24):
            x = rng.randint(wx + 3, wx + 37)
            y = rng.randint(15, 68)
            d.point((x, y), fill=C("#ffe9a0"))
        # луна в среднем окне
    mx, my, mr = 124, 30, 7
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=C("#f0e8c8"))
    d.ellipse([mx - mr + 2, my - mr + 2, mx + mr - 3, my + mr - 3], fill=C("#e0d4a8"))
    # баннеры факультетов
    for bx, c1, c2 in ((72, "#7a1f1f", "#d4a017"), (146, "#1e4630", "#b8c0c8")):
        rect(d, bx, 18, bx + 10, 40, C(c1))
        poly(d, [(bx, 40), (bx + 10, 40), (bx + 5, 47)], C(c1))
        rect(d, bx, 18, bx + 10, 19, C(c2))
        rect(d, bx + 2, 24, bx + 8, 34, C(c2))
    # свечи
    rng = random.Random(7)
    for i in range(12):
        cx = 8 + i * 20 + rng.randint(-4, 4)
        cy = 16 + rng.randint(0, 34)
        vline(d, cx, cy, cy + 4, C("#e8e0c0"))
        rect(d, cx, cy - 2, cx, cy - 1, C("#ffd24a"))
        rect(d, cx - 1, cy - 2, cx + 1, cy - 1, C("#ff9a3a"))
    # пол
    for y in range(100, BH):
        t = (y - 100) / 35.0
        col = (int(90 - 30 * t), int(58 - 20 * t), int(34 - 12 * t), 255)
        hline(d, 0, BW - 1, y, col)
    for y in range(102, BH, 6):
        hline(d, 0, BW - 1, y, C("#3a2415"))
    for i in range(10):
        x = (i * 27 + 13) % BW
        vline(d, x, 100 + (i % 3) * 9, 108 + (i % 3) * 9, C("#3a2415"))
    # скамьи/столы по краям
    rect(d, 0, 92, 26, 100, C("#241610"))
    rect(d, BW - 26, 92, BW - 1, 100, C("#241610"))
    rect(d, 0, 92, 26, 93, C("#3a2415"))
    rect(d, BW - 26, 92, BW - 1, 93, C("#3a2415"))
    return img


def bg_forest():
    img = Image.new("RGBA", (BW, BH), C("#06140e"))
    d = ImageDraw.Draw(img)
    for y in range(0, 100):
        t = y / 100.0
        col = (int(6 + 8 * t), int(20 + 16 * t), int(14 + 10 * t), 255)
        hline(d, 0, BW - 1, y, col)
    rng = random.Random(11)
    for _ in range(40):
        d.point((rng.randint(0, BW - 1), rng.randint(0, 50)), fill=C("#cfe8d8"))
    # луна
    d.ellipse([186, 12, 206, 32], fill=C("#e8f0d8"))
    d.ellipse([190, 15, 203, 29], fill=C("#d0ddc0"))
    # дальний лес
    for i in range(9):
        x = i * 28 + rng.randint(-6, 6)
        h = rng.randint(40, 62)
        rect(d, x, 96 - h, x + 4, 96, C("#0c2a1c"))
        d.ellipse([x - 8, 96 - h - 12, x + 12, 96 - h + 6], fill=C("#0e3020"))
    # средний лес
    for i in range(6):
        x = i * 44 + rng.randint(-8, 8)
        h = rng.randint(52, 78)
        rect(d, x, 100 - h, x + 6, 100, C("#081c12"))
        d.ellipse([x - 12, 100 - h - 16, x + 18, 100 - h + 8], fill=C("#0a2416"))
    # земля
    for y in range(96, BH):
        t = (y - 96) / 39.0
        col = (int(10 + 8 * t), int(26 + 10 * t), int(16 + 6 * t), 255)
        hline(d, 0, BW - 1, y, col)
    for _ in range(60):
        x = rng.randint(0, BW - 1)
        y = rng.randint(98, BH - 1)
        d.point((x, y), fill=C("#123a22"))
    # туман
    ov = Image.new("RGBA", (BW, BH), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for i in range(5):
        y = 88 + i * 9
        od.ellipse([-20, y, BW + 20, y + 10], fill=(154, 184, 168, 26))
    img = Image.alpha_composite(img, ov)
    d = ImageDraw.Draw(img)
    # ближнее дерево слева
    rect(d, 0, 0, 12, BH, C("#04100a"))
    d.ellipse([-30, -20, 50, 40], fill=C("#04100a"))
    return img


def bg_quidditch():
    img = Image.new("RGBA", (BW, BH), C("#7ab8e8"))
    d = ImageDraw.Draw(img)
    for y in range(0, 80):
        t = y / 80.0
        col = (int(122 + 60 * t), int(184 + 40 * t), int(232 + 15 * t), 255)
        hline(d, 0, BW - 1, y, col)
    rng = random.Random(3)
    for _ in range(6):  # облака
        x = rng.randint(0, BW - 40)
        y = rng.randint(6, 40)
        d.ellipse([x, y, x + 26, y + 8], fill=(240, 248, 255, 255))
        d.ellipse([x + 8, y - 4, x + 22, y + 6], fill=(240, 248, 255, 255))
    # трибуны
    rect(d, 0, 52, BW, 78, C("#2a2a34"))
    for y in range(55, 76, 3):
        for x in range(2, BW, 4):
            c = rng.choice(["#c04040", "#d4a017", "#4060c0", "#c0c0c0", "#40a060"])
            d.point((x, y), fill=C(c))
    hline(d, 0, BW, 52, C("#4a4a58"))
    hline(d, 0, BW, 78, C("#1a1a22"))
    # поле
    for y in range(78, BH):
        t = (y - 78) / 57.0
        col = (int(42 - 12 * t), int(122 - 40 * t), int(52 - 16 * t), 255)
        hline(d, 0, BW - 1, y, col)
    for i in range(8):
        if i % 2 == 0:
            rect(d, i * 30, 78, i * 30 + 30, BH, (60, 150, 66, 255))
    hline(d, 0, BW, 78, C("#e8f0e8"))
    # кольца
    for side_x in (16, BW - 16):
        for j, h in enumerate((22, 34, 46)):
            x = side_x - 10 if side_x < BW // 2 else side_x
            vline(d, side_x, 78 - h - 6, 78, C("#6a4a26"))
            d.ellipse([x - 4, 78 - h - 10, x + 24, 78 - h + 6], outline=C("#d4a017"))
    return img


# -----------------------------------------------------------------------------
# сборка
# -----------------------------------------------------------------------------
def legacy_main():
    sheet = Image.new("RGBA", (len(FRAMES) * FW * S, len(CHARACTERS) * FH * S),
                      (24, 18, 32, 255))
    portrait_size = 26 * PORTRAIT_SCALE
    portraits = Image.new("RGBA", (len(CHARACTERS) * portrait_size, portrait_size),
                          (30, 22, 40, 255))
    manifest = {"frames": FRAMES, "frame_w": FW * S, "frame_h": FH * S,
                "portrait_size": portrait_size, "chars": []}

    for ci, cfg in enumerate(CHARACTERS):
        for fi, fname in enumerate(FRAMES):
            img = draw_frame(cfg, fname)
            img = upscale(img, S, smooth=True)
            sheet.paste(img, (fi * FW * S, ci * FH * S))
        idle = draw_frame(cfg, "idle_a")
        # портрет: область головы с шляпой
        crop = idle.crop((20, 0, 46, 26))
        crop = upscale(crop, PORTRAIT_SCALE, smooth=True)
        portraits.paste(crop, (ci * portrait_size, 0))
        # Цветная рамка помогает отличать персонажей даже в маленьком HUD.
        pd = ImageDraw.Draw(portraits)
        px = ci * portrait_size
        pd.rectangle([px, 0, px + portrait_size - 1, portrait_size - 1],
                     outline=C(cfg["accent"]))
        pd.rectangle([px + 2, portrait_size - 4, px + portrait_size - 3, portrait_size - 1],
                     fill=C(cfg["accent"]))
        manifest["chars"].append({
            "id": cfg["id"], "name": cfg["name"], "title": cfg["title"],
            "row": ci, "portrait": ci,
        })

    sheet.save(os.path.join(ASSETS, "sprites.png"))
    portraits.save(os.path.join(ASSETS, "portraits.png"))
    with open(os.path.join(ASSETS, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)

    bgs = [("bg_hall.png", bg_great_hall()), ("bg_forest.png", bg_forest()),
           ("bg_quidditch.png", bg_quidditch())]
    for name, im in bgs:
        upscale(im, BG_SCALE, smooth=True).save(os.path.join(ASSETS, name))

    # контакт-лист для визуальной проверки
    cs = Image.new("RGBA", (len(FRAMES) * FW + 8, len(CHARACTERS) * FH + 8),
                   (40, 32, 48, 255))
    for ci, cfg in enumerate(CHARACTERS):
        for fi, fname in enumerate(FRAMES):
            im = draw_frame(cfg, fname)
            cs.paste(im, (4 + fi * FW, 4 + ci * FH))
    cs = upscale(cs, 2)
    cs.save(os.path.join(ROOT, "tools", "contact_sheet.png"))

    print("OK: assets/sprites.png", sheet.size, "| portraits", portraits.size,
          "| backgrounds:", [b[0] for b in bgs])


def main():
    # The detailed renderer keeps the original character/pose data above while
    # producing smoother, higher-density pixel-style artwork.
    try:
        from .hd_assets import generate_hd
    except ImportError:
        from hd_assets import generate_hd
    generate_hd(CHARACTERS, FRAMES, POSES, ASSETS, ROOT)


if __name__ == "__main__":
    main()
