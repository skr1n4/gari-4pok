#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Detailed, high-density pixel-style renderer used by gen_assets.py.

The game still uses a compact logical canvas.  The artwork is rendered with
sub-pixel shapes and then sampled into a 256x320 sprite sheet, so faces,
cloth folds and environments retain detail without becoming photorealistic.
All artwork is original and generated locally with Pillow.
"""
import json
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter


SPRITE_W, SPRITE_H = 256, 320
LOGICAL_W, LOGICAL_H = 128, 160
PORTRAIT_SIZE = 156


def C(value):
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


def mix(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(4))


def shade(color, amount):
    if amount >= 0:
        return mix(color, (255, 248, 225, color[3]), amount)
    return mix(color, (8, 6, 14, color[3]), -amount)


def with_alpha(color, alpha):
    return (color[0], color[1], color[2], max(0, min(255, int(alpha))))


class Canvas:
    """Coordinates are expressed in a small logical canvas; SS gives AA detail."""

    def __init__(self, width, height, scale=4, background=(0, 0, 0, 0)):
        self.width = width
        self.height = height
        self.scale = scale
        self.image = Image.new('RGBA', (width * scale, height * scale), background)
        self.draw = ImageDraw.Draw(self.image)

    def _box(self, box):
        s = self.scale
        x0, y0, x1, y1 = box
        return [int(round(x0 * s)), int(round(y0 * s)),
                int(round(x1 * s)), int(round(y1 * s))]

    def _points(self, points):
        s = self.scale
        return [(int(round(x * s)), int(round(y * s))) for x, y in points]

    def rectangle(self, box, fill, outline=None, width=1, radius=0):
        if radius:
            self.draw.rounded_rectangle(
                self._box(box), radius=int(radius * self.scale), fill=fill,
                outline=outline, width=max(1, int(width * self.scale)))
        else:
            self.draw.rectangle(self._box(box), fill=fill, outline=outline,
                                width=max(1, int(width * self.scale)))

    def ellipse(self, box, fill, outline=None, width=1):
        self.draw.ellipse(self._box(box), fill=fill, outline=outline,
                          width=max(1, int(width * self.scale)))

    def polygon(self, points, fill, outline=None, width=1):
        pts = self._points(points)
        self.draw.polygon(pts, fill=fill)
        if outline:
            self.draw.line(pts + [pts[0]], fill=outline,
                           width=max(1, int(width * self.scale)), joint='curve')

    def line(self, points, fill, width=1, joint='curve'):
        self.draw.line(self._points(points), fill=fill,
                       width=max(1, int(width * self.scale)), joint=joint)

    def finish(self, size=None):
        if size is None:
            size = (self.width, self.height)
        return self.image.resize(size, Image.Resampling.LANCZOS)

    def glow(self, box, color, blur=5, alpha=100):
        layer = Image.new('RGBA', self.image.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.ellipse(self._box(box), fill=with_alpha(color, alpha))
        layer = layer.filter(ImageFilter.GaussianBlur(blur * self.scale))
        self.image = Image.alpha_composite(self.image, layer)
        self.draw = ImageDraw.Draw(self.image)


def limb(c, points, color, outline, width=8):
    c.line(points, outline, width=width + 2)
    c.line(points, color, width=width)
    # Rounded sleeve/joint contours keep the silhouette less blocky.
    for x, y in (points[0], points[-1]):
        c.ellipse((x - width / 2, y - width / 2,
                   x + width / 2, y + width / 2), color)


def hand(c, x, y, skin, dark, size=5):
    c.ellipse((x - size, y - size * 0.65, x + size, y + size * 0.65),
              skin, dark, width=0.7)
    c.line([(x + 1, y - 1), (x + size + 1, y + 1)], shade(skin, -0.18), 0.6)
    c.line([(x + 1, y + 2), (x + size, y + 3)], shade(skin, -0.12), 0.5)


def draw_wand(c, x, y, end_x, end_y, cfg, glow=True):
    wood = C(cfg['wand'])
    accent = C(cfg['accent'])
    c.line([(x, y), (end_x, end_y)], (8, 6, 10, 255), width=3.2)
    c.line([(x, y), (end_x, end_y)], wood, width=1.7)
    c.line([(x + 1, y - 1), (end_x - 1, end_y - 1)], shade(wood, 0.28), 0.45)
    if glow:
        c.glow((end_x - 5, end_y - 5, end_x + 5, end_y + 5), accent,
               blur=2.2, alpha=90)
    c.ellipse((end_x - 2.2, end_y - 2.2, end_x + 2.2, end_y + 2.2),
              accent, shade(accent, -0.35), width=0.5)
    c.ellipse((end_x - 0.8, end_y - 1.2, end_x + 0.8, end_y - 0.2),
              (255, 255, 230, 220))


def draw_hair_back(c, cfg, cx, cy):
    hair = C(cfg['hair'])
    dark = shade(hair, -0.35)
    style = cfg['hair_style']
    if style == 'bald':
        return
    if style in ('long', 'bushy', 'greasy'):
        length = 42 if style == 'long' else 25
        width = 19 if style == 'bushy' else 16
        c.ellipse((cx - width, cy - 18, cx + width, cy + length), hair, dark, 1)
        c.polygon([(cx - width + 2, cy + 3), (cx - width + 7, cy + length - 2),
                   (cx - 7, cy + length - 5), (cx - 8, cy + 8)],
                  shade(hair, -0.12))
    elif style == 'bun':
        c.ellipse((cx - 22, cy - 19, cx - 10, cy - 7), hair, dark, 1)
        c.ellipse((cx - 20, cy - 17, cx - 13, cy - 10), shade(hair, 0.18))


def draw_head(c, cfg, cx, cy):
    skin = C(cfg['skin'])
    hair = C(cfg['hair'])
    dark = C('#171018')
    eye = C(cfg['eyes'])
    style = cfg['hair_style']
    char_id = cfg['id']

    draw_hair_back(c, cfg, cx, cy)
    # Ears and neck are separate from the face, giving a less flat profile.
    c.rectangle((cx - 5, cy + 13, cx + 5, cy + 31), shade(skin, -0.12), dark, 0.7, 2)
    c.ellipse((cx - 17, cy - 2, cx - 11, cy + 8), skin, dark, 0.7)
    c.ellipse((cx + 11, cy - 2, cx + 17, cy + 8), skin, dark, 0.7)
    c.ellipse((cx - 14, cy - 17, cx + 14, cy + 17), skin, dark, 1)
    # Subtle cheek and temple shading.
    c.polygon([(cx + 7, cy - 12), (cx + 14, cy - 7), (cx + 12, cy + 11),
               (cx + 5, cy + 15)], shade(skin, -0.10))
    c.ellipse((cx - 10, cy - 12, cx - 5, cy - 7), shade(skin, 0.16))

    # Hair cap and characteristic fringe.
    if style != 'bald':
        c.ellipse((cx - 15, cy - 20, cx + 15, cy - 3), hair, dark, 0.8)
        if style == 'short':
            c.polygon([(cx - 14, cy - 9), (cx - 7, cy - 17), (cx + 9, cy - 15),
                       (cx + 13, cy - 7), (cx + 5, cy - 10), (cx - 2, cy - 6),
                       (cx - 9, cy - 8)], hair)
            c.line([(cx - 13, cy - 7), (cx - 13, cy + 12)], hair, 3)
        elif style == 'bushy':
            c.ellipse((cx - 19, cy - 21, cx + 18, cy - 5), hair, dark, 0.8)
            c.polygon([(cx - 16, cy - 7), (cx - 8, cy - 16), (cx + 11, cy - 13),
                       (cx + 15, cy - 5), (cx + 4, cy - 9), (cx - 5, cy - 5)], hair)
            c.line([(cx - 16, cy - 4), (cx - 17, cy + 22)], hair, 4)
        elif style == 'long':
            c.polygon([(cx - 14, cy - 10), (cx - 5, cy - 18), (cx + 12, cy - 14),
                       (cx + 14, cy - 5), (cx + 3, cy - 10), (cx - 7, cy - 6)], hair)
            c.line([(cx - 14, cy - 5), (cx - 15, cy + 30)], hair, 4)
            c.line([(cx + 13, cy - 5), (cx + 14, cy + 25)], shade(hair, -0.15), 3)
        elif style == 'greasy':
            c.polygon([(cx - 14, cy - 9), (cx - 4, cy - 18), (cx + 12, cy - 13),
                       (cx + 14, cy - 5), (cx + 2, cy - 9), (cx - 6, cy - 4)], hair)
            c.line([(cx - 13, cy - 4), (cx - 15, cy + 25)], hair, 3)
            c.line([(cx + 12, cy - 5), (cx + 14, cy + 19)], shade(hair, -0.2), 2)
        elif style == 'bun':
            c.ellipse((cx - 15, cy - 20, cx + 15, cy - 4), hair, dark, 0.8)
            c.polygon([(cx - 13, cy - 8), (cx - 4, cy - 17), (cx + 12, cy - 13),
                       (cx + 13, cy - 6), (cx + 2, cy - 10), (cx - 7, cy - 5)], hair)

    # Eyebrows, eyes and small catchlights.
    eye_y = cy - 1
    brow = shade(hair, -0.12) if style != 'bald' else C('#5a5050')
    c.line([(cx - 11, eye_y - 6), (cx - 4, eye_y - 7)], brow, 1.2)
    c.line([(cx + 3, eye_y - 7), (cx + 10, eye_y - 6)], brow, 1.2)
    for ex in (cx - 7, cx + 6):
        c.ellipse((ex - 4.5, eye_y - 3.5, ex + 4.5, eye_y + 3.5),
                  C('#fff4e4'), dark, 0.55)
        c.ellipse((ex - 2, eye_y - 2.5, ex + 2.2, eye_y + 2.5), eye)
        c.ellipse((ex - 0.8, eye_y - 1.2, ex + 1.1, eye_y + 1.4), C('#100d12'))
        c.ellipse((ex - 1.5, eye_y - 1.8, ex - 0.4, eye_y - 0.7),
                  (255, 255, 245, 230))

    # Nose and mouth; Snape and Voldemort have deliberately distinct faces.
    if char_id == 'snape':
        c.polygon([(cx + 1, cy + 1), (cx + 10, cy + 8), (cx + 7, cy + 11),
                   (cx + 1, cy + 8)], shade(skin, -0.08), dark, 0.6)
        c.line([(cx + 7, cy + 9), (cx + 10, cy + 8)], shade(skin, -0.3), 0.6)
    elif char_id != 'voldemort':
        c.polygon([(cx + 1, cy + 1), (cx + 5, cy + 7), (cx + 1, cy + 8)],
                  shade(skin, -0.06), shade(skin, -0.25), 0.5)
        c.line([(cx + 1, cy + 7), (cx + 5, cy + 7)], shade(skin, -0.25), 0.5)
    c.line([(cx - 5, cy + 12), (cx + 5, cy + 12)],
           C('#7b3540') if char_id != 'voldemort' else C('#4a2028'), 1)
    c.line([(cx - 3, cy + 14), (cx + 4, cy + 13)], shade(skin, -0.22), 0.55)

    if cfg.get('glasses'):
        frame = C('#17131a')
        half = cfg.get('glasses_style') == 'half'
        for ex in (cx - 7, cx + 6):
            if half:
                c.line([(ex - 5, eye_y + 2), (ex + 5, eye_y + 2)], frame, 1.1)
                c.line([(ex - 5, eye_y - 2), (ex - 5, eye_y + 2)], frame, 0.8)
                c.line([(ex + 5, eye_y - 2), (ex + 5, eye_y + 2)], frame, 0.8)
            else:
                c.rectangle((ex - 5.5, eye_y - 5, ex + 5.5, eye_y + 5),
                            None, frame, 0.9, 1.5)
        c.line([(cx - 2, eye_y - 1), (cx + 1, eye_y - 1)], frame, 1)
        c.line([(cx - 13, eye_y - 1), (cx - 17, eye_y - 3)], frame, 0.8)
        c.line([(cx + 12, eye_y - 1), (cx + 16, eye_y - 3)], frame, 0.8)

    if cfg.get('scar'):
        scar = C('#d84a3a')
        c.line([(cx - 2, cy - 15), (cx + 1, cy - 11), (cx - 1, cy - 8),
                (cx + 3, cy - 4)], scar, 1.1)
    if cfg.get('freckles'):
        freckle = C('#a85b35')
        for fx, fy in ((-9, 7), (-5, 9), (7, 7), (10, 9), (-1, 9)):
            c.ellipse((cx + fx - 0.6, cy + fy - 0.6,
                       cx + fx + 0.6, cy + fy + 0.6), freckle)
    if char_id == 'voldemort':
        vein = C('#65716b')
        c.line([(cx - 11, cy + 7), (cx - 8, cy + 10), (cx - 9, cy + 13)], vein, 0.55)
        c.line([(cx + 10, cy + 6), (cx + 8, cy + 9)], vein, 0.55)

    if cfg.get('beard'):
        beard = C(cfg['hair'])
        c.polygon([(cx - 12, cy + 8), (cx - 8, cy + 18), (cx - 10, cy + 36),
                   (cx - 4, cy + 43), (cx + 3, cy + 40), (cx + 10, cy + 32),
                   (cx + 12, cy + 15), (cx + 7, cy + 10)], beard, dark, 0.8)
        c.line([(cx - 8, cy + 10), (cx - 1, cy + 14), (cx + 7, cy + 10)],
               shade(beard, 0.25), 2)
        c.line([(cx - 5, cy + 22), (cx - 2, cy + 35)], shade(beard, -0.18), 0.8)
        c.line([(cx + 4, cy + 20), (cx + 5, cy + 32)], shade(beard, 0.2), 0.8)


def draw_hat(c, cfg, cx, cy):
    hat = cfg.get('hat')
    if not hat:
        return
    robe = C(cfg['robe'])
    trim = C(cfg['trim'])
    dark = C('#100d16')
    if hat == 'wizard':
        c.ellipse((cx - 23, cy - 20, cx + 23, cy - 14), robe, dark, 1)
        c.polygon([(cx - 13, cy - 18), (cx + 12, cy - 18), (cx + 7, cy - 31),
                   (cx + 2, cy - 35), (cx - 3, cy - 32), (cx - 7, cy - 24)],
                  robe, dark, 1)
        c.polygon([(cx - 8, cy - 20), (cx + 8, cy - 20), (cx + 4, cy - 28),
                   (cx - 2, cy - 25)], shade(robe, 0.16))
        c.line([(cx - 12, cy - 21), (cx + 11, cy - 21)], trim, 2.2)
        c.line([(cx - 2, cy - 32), (cx + 4, cy - 29)], shade(robe, 0.25), 1)
    elif hat == 'witch':
        c.ellipse((cx - 24, cy - 19, cx + 24, cy - 13), robe, dark, 1)
        c.polygon([(cx - 12, cy - 17), (cx + 11, cy - 17), (cx + 5, cy - 29),
                   (cx - 1, cy - 35), (cx - 4, cy - 27)], robe, dark, 1)
        c.line([(cx - 11, cy - 20), (cx + 10, cy - 20)], trim, 2)
        c.ellipse((cx - 4, cy - 35, cx + 2, cy - 30), shade(robe, 0.18))


def draw_house_emblem(c, cfg, cx, y):
    accent = C(cfg['accent'])
    dark = C('#17131b')
    # Small house shield, with a simple lion/serpent/eagle/badger mark.
    c.polygon([(cx - 6, y), (cx + 6, y), (cx + 5, y + 8), (cx, y + 12),
               (cx - 5, y + 8)], dark, accent, 0.7)
    cid = cfg['id']
    if cid in ('harry', 'ron'):
        c.line([(cx - 3, y + 7), (cx - 1, y + 3), (cx + 2, y + 5), (cx + 3, y + 2)],
               accent, 1)
    elif cid in ('draco', 'snape', 'voldemort'):
        c.line([(cx - 3, y + 8), (cx + 2, y + 4), (cx - 1, y + 2), (cx + 3, y + 3)],
               accent, 1)
    elif cid == 'hermione':
        c.polygon([(cx, y + 2), (cx + 3, y + 7), (cx, y + 10), (cx - 3, y + 7)], accent)
    else:
        c.ellipse((cx - 3, y + 3, cx + 3, y + 9), None, accent, 0.8)
        c.line([(cx - 3, y + 3), (cx - 4, y + 1)], accent, 0.7)
        c.line([(cx + 3, y + 3), (cx + 4, y + 1)], accent, 0.7)


def draw_accessory(c, cfg, cx, shoulder_y, hip_y):
    kind = cfg.get('accessory', 'none')
    dark = C('#171018')
    if kind == 'book':
        x, y = cx - 39, shoulder_y + 22
        c.rectangle((x, y, x + 15, y + 23), C('#4b2b1c'), dark, 1, 1)
        c.rectangle((x + 2, y + 2, x + 13, y + 19), C('#ead9ac'), dark, 0.6)
        c.line([(x + 7, y + 2), (x + 7, y + 19)], C('#b28d55'), 0.7)
        c.line([(x + 2, y + 5), (x + 13, y + 5)], C('#d4a017'), 0.8)
        c.line([(x + 2, y + 17), (x + 13, y + 17)], C('#d4a017'), 0.8)
    elif kind == 'potion':
        x, y = cx - 37, shoulder_y + 24
        c.rectangle((x + 3, y, x + 9, y + 5), C('#b8b8c4'), dark, 0.7, 1)
        c.rectangle((x, y + 5, x + 12, y + 21), C('#26232e'), dark, 0.8, 3)
        c.rectangle((x + 2, y + 10, x + 10, y + 19), C('#42c890'), None, radius=2)
        c.line([(x + 3, y + 7), (x + 3, y + 15)], C('#c8ffe0'), 1)
        c.rectangle((x + 4, y - 2, x + 8, y + 1), C('#6b4a2f'), dark, 0.5)
    elif kind == 'snake':
        draw_house_emblem(c, cfg, cx + 1, shoulder_y + 12)
    elif kind == 'feather':
        x, y = cx + 12, shoulder_y + 2
        c.line([(x, y + 18), (x + 8, y)], C('#ffd24a'), 1.4)
        for i in range(4):
            c.line([(x + 2 + i * 1.5, y + 13 - i * 3),
                    (x - 3 + i * 1.5, y + 10 - i * 3)], C('#ffe89a'), 0.8)
            c.line([(x + 3 + i * 1.5, y + 12 - i * 3),
                    (x + 10 + i * 1.2, y + 8 - i * 3)], C('#d4a017'), 0.7)
    elif kind == 'cat':
        x, y = cx - 39, hip_y + 2
        c.ellipse((x, y, x + 13, y + 10), C('#30243a'), dark, 0.7)
        c.ellipse((x + 1, y - 5, x + 11, y + 4), C('#30243a'), dark, 0.7)
        c.polygon([(x + 2, y - 3), (x + 3, y - 9), (x + 6, y - 4)], C('#30243a'))
        c.polygon([(x + 7, y - 4), (x + 10, y - 9), (x + 11, y - 2)], C('#30243a'))
        c.ellipse((x + 4, y - 1, x + 5, y), C('#d2ffe0'))
        c.ellipse((x + 8, y - 1, x + 9, y), C('#d2ffe0'))
        c.line([(x + 12, y + 7), (x + 19, y + 2), (x + 17, y - 3)], C('#30243a'), 2)


def draw_boot(c, x, y, facing_right=True):
    """A separate boot makes the lower body readable below the robe."""
    shoe = C('#211713')
    dark = C('#0d0a0c')
    direction = 1 if facing_right else -1
    c.polygon([(x - 5, y - 8), (x + 4, y - 8), (x + 5, y + 1),
               (x + 10 * direction, y + 4), (x + 9 * direction, y + 7),
               (x - 6, y + 7), (x - 7, y + 2)], shoe, dark, 0.8)
    c.line([(x - 4, y - 5), (x + 3, y - 5)], shade(shoe, 0.28), 0.8)
    c.line([(x - 5, y + 6), (x + 8 * direction, y + 6)], C('#4a3528'), 0.8)


def draw_leg(c, cfg, hip_x, hip_y, foot_x, foot_y, front=False):
    """Draw a knee and shin separately instead of hiding legs under a robe."""
    pants = shade(C(cfg['robe_d']), -0.05)
    dark = C('#0d0a0c')
    knee_x = (hip_x + foot_x) * 0.5 + (2 if front else -2)
    knee_y = (hip_y + foot_y) * 0.5
    limb(c, [(hip_x, hip_y), (knee_x, knee_y), (foot_x, foot_y - 6)],
         pants, dark, 7)
    c.line([(knee_x - 1, knee_y - 2), (foot_x - 1, foot_y - 9)],
           shade(pants, 0.20), 0.8)
    c.ellipse((knee_x - 3, knee_y - 3, knee_x + 3, knee_y + 3),
              shade(pants, 0.10), dark, 0.45)
    draw_boot(c, foot_x, foot_y, front)


def draw_legs(c, cfg, cx, hip_y, foot_y, pose):
    # Four poses give a readable walk cycle; the feet lift alternately.
    step = pose.get('step', 0)
    if pose.get('crouch'):
        pants = shade(C(cfg['robe_d']), -0.05)
        dark = C('#0d0a0c')
        for side in (-1, 1):
            hip_x = cx + side * 9
            knee_x = cx + side * 25
            foot_x = cx + side * 20
            limb(c, [(hip_x, hip_y + 2), (knee_x, hip_y + 18),
                     (foot_x, foot_y - 6)], pants, dark, 7)
            c.line([(knee_x, hip_y + 17), (foot_x, foot_y - 9)],
                   shade(pants, 0.20), 0.8)
            draw_boot(c, foot_x, foot_y, side > 0)
        return
    if pose.get('jump'):
        draw_leg(c, cfg, cx - 9, hip_y + 3, cx - 19, foot_y - 9, False)
        draw_leg(c, cfg, cx + 9, hip_y + 3, cx + 20, foot_y - 23, True)
        return
    back_x = cx - 10 - step * 9
    front_x = cx + 10 + step * 9
    back_y = foot_y - (5 if step < 0 else 0)
    front_y = foot_y - (5 if step > 0 else 0)
    draw_leg(c, cfg, cx - 9, hip_y + 2, back_x, back_y, False)
    draw_leg(c, cfg, cx + 9, hip_y + 2, front_x, front_y, True)


def draw_kick_legs(c, cfg, cx, hip_y, foot_y):
    # The support leg stays planted while the other leg delivers the kick.
    draw_leg(c, cfg, cx - 9, hip_y + 2, cx - 13, foot_y, False)
    pants = shade(C(cfg['robe_d']), -0.18)
    dark = C('#0d0a0c')
    limb(c, [(cx + 8, hip_y + 3), (cx + 29, hip_y + 13),
             (cx + 47, hip_y + 17)], pants, dark, 8)
    c.line([(cx + 18, hip_y + 10), (cx + 40, hip_y + 16)],
           shade(pants, 0.22), 0.8)
    draw_boot(c, cx + 49, hip_y + 17, True)


def draw_lying(c, cfg):
    robe = C(cfg['robe'])
    robe_d = C(cfg['robe_d'])
    skin = C(cfg['skin'])
    dark = C('#171018')
    hair = C(cfg['hair'])
    c.ellipse((18, 112, 111, 137), (0, 0, 0, 70))
    c.polygon([(39, 105), (91, 105), (108, 116), (107, 130), (42, 132), (34, 122)],
              robe, dark, 1)
    c.polygon([(91, 108), (111, 111), (119, 117), (111, 121), (94, 119)], robe_d, dark, 0.8)
    c.polygon([(108, 122), (121, 125), (121, 132), (105, 130)], robe_d, dark, 0.8)
    c.ellipse((112, 116, 124, 123), C('#211713'), dark, 0.7)
    c.ellipse((112, 127, 124, 134), C('#211713'), dark, 0.7)
    c.ellipse((20, 101, 46, 127), skin, dark, 1)
    c.ellipse((18, 99, 42, 108), hair if cfg['hair_style'] != 'bald' else skin, dark, 0.7)
    c.line([(28, 114), (33, 114)], dark, 0.8)
    c.line([(37, 114), (41, 114)], dark, 0.8)
    c.line([(28, 121), (38, 121)], shade(skin, -0.25), 0.7)
    c.line([(55, 108), (65, 91), (72, 91)], robe, 8)
    hand(c, 73, 91, skin, dark, 4)
    c.line([(76, 139), (101, 145)], C(cfg['wand']), 2)
    c.line([(55, 119), (83, 119)], shade(robe, 0.18), 1)
    c.line([(48, 127), (91, 127)], robe_d, 1)


def render_character(cfg, pose_name, poses):
    c = Canvas(LOGICAL_W, LOGICAL_H, scale=4)
    pose = poses[pose_name]
    if pose.get('lying'):
        draw_lying(c, cfg)
        return c.finish((SPRITE_W, SPRITE_H))

    height = cfg.get('height', 0)
    bob = pose.get('bob', 0)
    lean = pose.get('lean', 0)
    cx = 64 + lean * 1.5 + (pose.get('hx', 28) - 28) * 0.35
    crouching = pose.get('crouch', False)
    cy = (52 if crouching else 33) + bob + height
    shoulder_y = (80 if crouching else 62) + bob + height
    hip_y = (116 if crouching else 108) + bob
    # A shorter hem exposes the animated legs; feet remain on the floor.
    # Kick, jump and crouch lift or gather the cloth to show the pose.
    if crouching:
        hem_y = 132 + bob
    else:
        hem_y = (118 if pose.get('kick') or pose.get('jump') else 128) + bob
    foot_y = 150
    robe = C(cfg['robe'])
    robe_d = C(cfg['robe_d'])
    trim = C(cfg['trim'])
    accent = C(cfg['accent'])
    skin = C(cfg['skin'])
    dark = C('#171018')
    swing = pose.get('step', 0) * 4

    # Rear arm and legs sit behind the robe.
    arm_b = pose.get('arm_b', 'down')
    if arm_b == 'back':
        limb(c, [(cx - 15, shoulder_y + 4), (cx - 31, shoulder_y + 12),
                 (cx - 38, shoulder_y + 10)], robe_d, dark, 8)
        hand(c, cx - 39, shoulder_y + 10, skin, dark, 4)
    elif arm_b == 'fwd':
        limb(c, [(cx - 15, shoulder_y + 5), (cx - 28, hip_y - 4),
                 (cx - 34, hip_y + 5)], robe_d, dark, 8)
        hand(c, cx - 35, hip_y + 5, skin, dark, 4)
    else:
        limb(c, [(cx - 16, shoulder_y + 5), (cx - 22 + swing, hip_y - 5),
                 (cx - 20 + swing, hip_y + 12)], robe_d, dark, 8)
        hand(c, cx - 20 + swing, hip_y + 12, skin, dark, 4)

    if pose.get('kick'):
        draw_kick_legs(c, cfg, cx, hip_y, foot_y)
    else:
        draw_legs(c, cfg, cx, hip_y, foot_y, pose)

    # Robe torso and skirt with layered cloth shading.
    torso = [(cx - 19, shoulder_y), (cx + 17, shoulder_y - 2),
             (cx + 23, hip_y), (cx - 22, hip_y)]
    c.polygon(torso, robe, dark, 1.2)
    c.polygon([(cx + 9, shoulder_y + 1), (cx + 17, shoulder_y),
               (cx + 23, hip_y), (cx + 13, hip_y)], robe_d)
    c.polygon([(cx - 17, shoulder_y + 2), (cx - 10, shoulder_y + 1),
               (cx - 14, hip_y - 2), (cx - 20, hip_y - 2)], shade(robe, 0.13))
    skirt = [(cx - 22, hip_y - 2), (cx + 23, hip_y - 2),
             (cx + 32, hem_y), (cx - 31, hem_y)]
    c.polygon(skirt, robe, dark, 1.2)
    c.polygon([(cx + 10, hip_y), (cx + 23, hip_y), (cx + 32, hem_y),
               (cx + 17, hem_y)], robe_d)
    c.polygon([(cx - 27, hem_y - 2), (cx - 19, hip_y + 2),
               (cx - 12, hip_y + 2), (cx - 18, hem_y - 2)], shade(robe, 0.14))
    for offset in (-15, -5, 7, 18):
        c.line([(cx + offset * 0.55, hip_y + 4),
                (cx + offset, hem_y - 3)], robe_d, 0.8)
        c.line([(cx + offset * 0.55 + 2, hip_y + 5),
                (cx + offset + 2, hem_y - 5)], shade(robe, 0.13), 0.45)
    # Collar, lapels, belt and hem.
    c.polygon([(cx - 12, shoulder_y - 1), (cx - 3, shoulder_y + 7),
               (cx - 7, shoulder_y + 15), (cx - 17, shoulder_y + 2)], trim, dark, 0.6)
    c.polygon([(cx + 11, shoulder_y - 1), (cx + 3, shoulder_y + 7),
               (cx + 7, shoulder_y + 15), (cx + 16, shoulder_y + 2)], trim, dark, 0.6)
    c.rectangle((cx - 22, hip_y - 5, cx + 23, hip_y), trim, dark, 0.7)
    c.rectangle((cx - 4, hip_y - 6, cx + 4, hip_y + 1), accent, dark, 0.7, 1)
    c.line([(cx - 28, hem_y - 2), (cx + 29, hem_y - 2)], trim, 1.5)
    for button_y in (shoulder_y + 19, shoulder_y + 28, shoulder_y + 37):
        c.ellipse((cx + 5, button_y, cx + 8, button_y + 3), accent, dark, 0.4)
    draw_house_emblem(c, cfg, cx - 7, shoulder_y + 13)
    draw_accessory(c, cfg, cx, shoulder_y, hip_y)

    # Head, hair, facial features and beard.
    draw_head(c, cfg, cx, cy)
    draw_hat(c, cfg, cx, cy)

    # Front sleeve and hand.  Wand poses share the same skeletal anchors as the game.
    arm = pose.get('arm', 'down')
    if arm == 'fwd':
        elbow = (cx + 28, shoulder_y + 8)
        hand_pos = (cx + 43, shoulder_y + 11)
        wand_end = (cx + 61, shoulder_y + 11)
    elif arm == 'fwd_up':
        elbow = (cx + 28, shoulder_y - 3)
        hand_pos = (cx + 42, shoulder_y - 8)
        wand_end = (cx + 56, shoulder_y - 23)
    elif arm == 'up':
        elbow = (cx + 23, shoulder_y - 17)
        hand_pos = (cx + 25, shoulder_y - 31)
        wand_end = (cx + 28, shoulder_y - 51)
    elif arm == 'back':
        elbow = (cx - 25, shoulder_y + 8)
        hand_pos = (cx - 36, shoulder_y + 10)
        wand_end = (cx - 53, shoulder_y + 10)
    elif arm == 'block':
        elbow = (cx + 28, shoulder_y + 12)
        hand_pos = (cx + 39, shoulder_y + 17)
        wand_end = (cx + 54, shoulder_y + 17)
    else:
        elbow = (cx + 23 - swing, shoulder_y + 17)
        hand_pos = (cx + 25 - swing, hip_y + 3)
        wand_end = (cx + 29 - swing, hem_y - 8)
    limb(c, [(cx + 14, shoulder_y + 4), elbow, hand_pos], robe, dark, 10)
    cuff_x, cuff_y = hand_pos
    c.line([(cuff_x - 5, cuff_y - 4), (cuff_x - 5, cuff_y + 4)], trim, 2)
    hand(c, cuff_x, cuff_y, skin, dark, 4.5)
    draw_wand(c, cuff_x + 2, cuff_y, wand_end[0], wand_end[1], cfg)

    if pose.get('kick'):
        # The raised boot is already drawn; add a small sole highlight.
        c.line([(cx + 44, hip_y + 22), (cx + 54, hip_y + 22)], C('#4a3528'), 0.8)
    return c.finish((SPRITE_W, SPRITE_H))


def rotate_sprite(image, angle):
    """Rotate in place so tumbling keeps the character's readable size."""
    # Expanding the canvas would shrink diagonal/90-degree poses dramatically
    # when they are fitted back into the sprite cell.  The character occupies
    # only the central part of the cell, so an in-place rotation crops very
    # little and preserves the pixel-art scale.
    return image.rotate(angle, resample=Image.Resampling.BICUBIC, expand=False)


def render_frame(cfg, frame_name, poses):
    """Render ordinary poses and the generated ground/air roll sequences."""
    if frame_name.startswith('roll_'):
        index = ord(frame_name[-1]) - ord('a')
        base = render_character(cfg, 'crouch_a', poses)
        return rotate_sprite(base, index * 90)
    if frame_name.startswith('airRoll_'):
        index = ord(frame_name[-1]) - ord('a')
        base = render_character(cfg, 'jump', poses)
        return rotate_sprite(base, index * 90)
    return render_character(cfg, frame_name, poses)


def gradient(c, top, bottom, y0=0, y1=None):
    if y1 is None:
        y1 = c.height
    for y in range(int(y0), int(y1)):
        t = (y - y0) / max(1, y1 - y0 - 1)
        c.rectangle((0, y, c.width, y + 1), mix(top, bottom, t))


def bg_hall():
    c = Canvas(480, 270, scale=4, background=C('#171326'))
    gradient(c, C('#171329'), C('#4a302c'), 0, 190)
    # Stone blocks and columns.
    for y in range(18, 184, 22):
        c.line([(0, y), (480, y)], C('#2b2135'), 0.7)
        offset = 0 if (y // 22) % 2 else 28
        for x in range(-offset, 480, 56):
            c.line([(x, y), (x, y + 22)], C('#2b2135'), 0.6)
    for x in (24, 214, 438):
        c.rectangle((x - 10, 25, x + 10, 190), C('#2b2333'), C('#100e1b'), 1)
        c.rectangle((x - 7, 28, x + 5, 187), C('#3b2d3d'))
        c.rectangle((x - 14, 20, x + 14, 29), C('#49343e'), C('#171022'), 1)
        c.rectangle((x - 14, 183, x + 14, 193), C('#49343e'), C('#171022'), 1)
    # Tall arched windows with night sky and moon.
    for wx in (78, 268):
        c.rectangle((wx - 29, 42, wx + 29, 153), C('#0b1028'), C('#796044'), 2, 28)
        c.ellipse((wx - 29, 13, wx + 29, 75), C('#0b1028'), C('#796044'), 2)
        c.rectangle((wx - 25, 48, wx + 25, 149), C('#10183a'))
        c.ellipse((wx - 25, 19, wx + 25, 73), C('#10183a'))
        c.line([(wx, 26), (wx, 150)], C('#5d4c56'), 1.5)
        c.line([(wx - 25, 91), (wx + 25, 91)], C('#5d4c56'), 1.5)
        rng = random.Random(wx)
        for _ in range(22):
            x = rng.randint(wx - 21, wx + 21)
            y = rng.randint(30, 86)
            c.ellipse((x, y, x + 1, y + 1), C('#fff0b0'))
    c.glow((270, 25, 302, 57), C('#fff0b0'), blur=5, alpha=100)
    c.ellipse((276, 28, 296, 48), C('#f4e8c4'))
    c.ellipse((282, 25, 301, 44), C('#10183a'))
    # House banners.
    for bx, color, emblem in ((155, '#7a1f1f', '#d4a017'), (345, '#1e4630', '#c0c0c0')):
        c.line([(bx, 24), (bx, 113)], C('#b89a60'), 1)
        c.polygon([(bx - 13, 31), (bx + 13, 31), (bx + 13, 83), (bx, 94), (bx - 13, 83)],
                  C(color), C('#171018'), 1)
        c.rectangle((bx - 13, 31, bx + 13, 35), C(emblem))
        c.polygon([(bx, 45), (bx + 8, 65), (bx, 79), (bx - 8, 65)], C(emblem))
    # Floating candles and warm pools of light.
    for i, (x, y) in enumerate(((48, 49), (188, 69), (302, 48), (421, 77), (117, 119), (390, 126))):
        c.glow((x - 10, y - 12, x + 10, y + 10), C('#ffb43c'), blur=4, alpha=85)
        c.rectangle((x - 2, y, x + 2, y + 13), C('#e8dfc4'), C('#6b5540'), 0.5, 1)
        c.ellipse((x - 2, y - 6, x + 2, y + 1), C('#ffcf4a'))
        c.ellipse((x - 1, y - 4, x + 1, y), C('#fff3b0'))
    # Perspective floor tiles.
    c.polygon([(0, 184), (480, 184), (480, 270), (0, 270)], C('#332a32'))
    for y in (194, 207, 224, 246):
        c.line([(0, y), (480, y)], C('#51403e'), 0.8)
    for x in range(-80, 560, 64):
        c.line([(240 + (x - 240) * 0.25, 184), (x, 270)], C('#51403e'), 0.7)
    c.rectangle((0, 184, 480, 188), C('#6b4b3d'))
    return c.finish((960, 540))


def bg_forest():
    c = Canvas(480, 270, scale=4, background=C('#17243a'))
    gradient(c, C('#25334f'), C('#b27655'), 0, 170)
    c.glow((330, 20, 410, 100), C('#ffd58a'), blur=12, alpha=75)
    c.ellipse((354, 35, 382, 63), C('#f5d89a'))
    # Distant hills.
    c.polygon([(0, 135), (55, 91), (105, 127), (166, 79), (230, 132),
               (302, 86), (365, 126), (430, 82), (480, 121), (480, 190), (0, 190)],
              C('#354b51'))
    c.polygon([(0, 158), (72, 119), (138, 157), (214, 111), (289, 158),
               (371, 117), (480, 151), (480, 205), (0, 205)], C('#263e40'))
    # Tree trunks and layered canopies.
    rng = random.Random(41)
    for i in range(15):
        x = rng.randint(-10, 490)
        base = rng.randint(174, 231)
        h = rng.randint(55, 112)
        width = rng.randint(5, 11)
        c.polygon([(x - width, base), (x - 2, base - h), (x + 3, base - h),
                   (x + width, base)], C('#3b2b2c'), C('#1b2028'), 0.8)
        c.line([(x, base - 5), (x + 2, base - h + 8)], C('#6b4435'), 1)
        for j in range(4):
            cx = x + rng.randint(-22, 22)
            cy = base - h + rng.randint(-14, 20)
            r = rng.randint(14, 27)
            c.ellipse((cx - r, cy - r * 0.65, cx + r, cy + r * 0.65),
                      C(['#24443e', '#2e5144', '#1d3837'][j % 3]), C('#172d2d'), 0.6)
    # Path and grass.
    c.polygon([(202, 270), (275, 270), (249, 177), (228, 177)], C('#8a6950'))
    c.polygon([(224, 270), (251, 270), (239, 177), (232, 177)], C('#a17b58'))
    for i in range(150):
        x = rng.randint(0, 480)
        y = rng.randint(184, 270)
        c.line([(x, y), (x + rng.randint(-2, 2), y - rng.randint(2, 7))],
               C(['#42614a', '#58734e', '#2e4d3e'][i % 3]), 0.7)
    for i in range(28):
        x = rng.randint(15, 465)
        y = rng.randint(105, 220)
        c.glow((x - 2, y - 2, x + 2, y + 2), C('#e7ff8a'), blur=2, alpha=100)
        c.ellipse((x, y, x + 1, y + 1), C('#f4ffb0'))
    return c.finish((960, 540))


def bg_quidditch():
    c = Canvas(480, 270, scale=4, background=C('#26344e'))
    gradient(c, C('#29405f'), C('#d58b62'), 0, 160)
    # Clouds and distant mountains.
    for x, y, w in ((45, 43, 65), (185, 30, 80), (350, 54, 72)):
        c.ellipse((x, y, x + w, y + 18), C('#71809a'))
        c.ellipse((x + 12, y - 8, x + 45, y + 14), C('#8992a6'))
    c.polygon([(0, 144), (70, 100), (135, 143), (215, 91), (285, 143),
               (365, 105), (480, 145), (480, 177), (0, 177)], C('#485264'))
    # Grandstands and crowd.
    c.polygon([(0, 126), (480, 126), (480, 181), (0, 181)], C('#3b3440'))
    for row in range(4):
        y = 132 + row * 11
        c.line([(0, y + 8), (480, y + 8)], C('#67505a'), 1)
        for x in range(8 + row * 5, 480, 15):
            color = C(['#a65b50', '#d1a24e', '#4e7180', '#76558a'][(x + row) % 4])
            c.ellipse((x, y, x + 5, y + 6), color)
            c.rectangle((x + 1, y + 5, x + 4, y + 9), shade(color, -0.2))
    # Pitch in perspective.
    c.polygon([(0, 177), (480, 177), (480, 270), (0, 270)], C('#39734e'))
    for i in range(8):
        c.polygon([(i * 60, 177), ((i + 1) * 60, 177),
                   ((i + 1) * 60 + 20, 270), (i * 60 - 20, 270)],
                  C('#438557') if i % 2 == 0 else C('#397449'))
    c.line([(240, 177), (240, 270)], C('#d5dfc0'), 1.2)
    c.ellipse((207, 196, 273, 240), None, C('#d5dfc0'), 1)
    c.line([(0, 205), (480, 205)], C('#d5dfc0'), 1)
    c.rectangle((0, 177, 480, 181), C('#d5dfc0'))
    # Goal hoops.
    for x in (48, 432):
        c.line([(x, 151), (x, 211)], C('#d8d8c8'), 2)
        c.ellipse((x - 14, 151, x + 14, 169), None, C('#f0e6c8'), 2)
        c.line([(x - 12, 169), (x - 12, 184)], C('#d8d8c8'), 1)
        c.line([(x + 12, 169), (x + 12, 184)], C('#d8d8c8'), 1)
    # Floodlights.
    for x in (85, 395):
        c.line([(x, 177), (x, 80)], C('#252b38'), 3)
        c.rectangle((x - 15, 72, x + 15, 83), C('#252b38'), C('#171c28'), 1)
        for lx in (x - 10, x, x + 10):
            c.glow((lx - 5, 67, lx + 5, 77), C('#fff1b0'), blur=3, alpha=100)
            c.ellipse((lx - 3, 72, lx + 3, 78), C('#fff4c4'))
    return c.finish((960, 540))


def add_background_texture(image, seed):
    """Very light film grain keeps large backgrounds from looking plastic."""
    rng = random.Random(seed)
    pixels = image.load()
    for _ in range(image.width * image.height // 95):
        x = rng.randrange(image.width)
        y = rng.randrange(image.height)
        r, g, b, a = pixels[x, y]
        if a < 200:
            continue
        delta = rng.choice((-5, -3, 3, 5))
        pixels[x, y] = (max(0, min(255, r + delta)),
                        max(0, min(255, g + delta)),
                        max(0, min(255, b + delta)), a)
    return image


def generate_hd(characters, frames, poses, assets_dir, root):
    os.makedirs(assets_dir, exist_ok=True)
    sheet = Image.new('RGBA', (len(frames) * SPRITE_W, len(characters) * SPRITE_H),
                      (0, 0, 0, 0))
    portraits = Image.new('RGBA', (len(characters) * PORTRAIT_SIZE, PORTRAIT_SIZE),
                          (24, 18, 34, 255))
    manifest = {'frames': frames, 'frame_w': SPRITE_W, 'frame_h': SPRITE_H,
                'portrait_size': PORTRAIT_SIZE, 'chars': []}

    for ci, cfg in enumerate(characters):
        for fi, frame_name in enumerate(frames):
            sprite = render_frame(cfg, frame_name, poses)
            sheet.paste(sprite, (fi * SPRITE_W, ci * SPRITE_H))
        idle = render_character(cfg, 'idle_a', poses)
        # A square head-and-shoulders crop works for hats as well as bare heads.
        crop = idle.crop((78, 0, 178, 100)).resize((140, 140), Image.Resampling.LANCZOS)
        tile = Image.new('RGBA', (PORTRAIT_SIZE, PORTRAIT_SIZE), (24, 18, 34, 255))
        tile.alpha_composite(crop, (8, 8))
        pd = ImageDraw.Draw(tile)
        accent = C(cfg['accent'])
        pd.rectangle((0, 0, PORTRAIT_SIZE - 1, PORTRAIT_SIZE - 1),
                     outline=accent, width=3)
        pd.rectangle((3, PORTRAIT_SIZE - 5, PORTRAIT_SIZE - 4, PORTRAIT_SIZE - 4),
                     fill=accent)
        portraits.paste(tile, (ci * PORTRAIT_SIZE, 0))
        manifest['chars'].append({'id': cfg['id'], 'name': cfg['name'],
                                  'title': cfg['title'], 'row': ci, 'portrait': ci})

    sheet.save(os.path.join(assets_dir, 'sprites.png'))
    portraits.save(os.path.join(assets_dir, 'portraits.png'))
    with open(os.path.join(assets_dir, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)

    backgrounds = [('bg_hall.png', bg_hall()), ('bg_forest.png', bg_forest()),
                   ('bg_quidditch.png', bg_quidditch())]
    for index, (name, image) in enumerate(backgrounds):
        add_background_texture(image, 100 + index)
        image.save(os.path.join(assets_dir, name))

    # A compact contact sheet is useful when changing the procedural artwork.
    contact = Image.new('RGBA', (len(frames) * 128 + 8, len(characters) * 160 + 8),
                        (35, 28, 43, 255))
    for ci, cfg in enumerate(characters):
        for fi, frame_name in enumerate(frames):
            sprite = render_frame(cfg, frame_name, poses).resize((128, 160), Image.Resampling.LANCZOS)
            contact.paste(sprite, (4 + fi * 128, 4 + ci * 160), sprite)
    contact.save(os.path.join(root, 'tools', 'contact_sheet.png'))
    print('OK: detailed sprites', sheet.size, '| portraits', portraits.size,
          '| backgrounds:', [item[0] for item in backgrounds])
