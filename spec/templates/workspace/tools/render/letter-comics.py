#!/usr/bin/env python3
"""Letter the text-free generated comic panels (MASTER_SPEC §6 generated shots: generate without
text, add the words ourselves so spelling is always right). Crops each 1920x1088 fal.ai panel to
1920x1080 and draws the banner, stamps and labels the screenplay asks for.

Usage: python3 tools/render/letter-comics.py   (reads/writes public/video/assets/generated/)
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math

D = 'public/video/assets/generated/'
BOLD = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
F = lambda n: ImageFont.truetype(BOLD, n)
AMBER, NAVY, RED, INK = (245, 158, 11), (11, 16, 32), (220, 38, 38), (17, 17, 17)

def fit(src, box=None):
    im = Image.open(D + src).convert('RGB')
    if box: im = im.crop(box)
    w, h = im.size; s = max(1920 / w, 1080 / h)
    im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    w, h = im.size; l, t = (w - 1920) // 2, (h - 1080) // 2
    return im.crop((l, t, l + 1920, t + 1080))

def banner(im, text, sub=None):
    d = ImageDraw.Draw(im, 'RGBA'); f = F(54)
    w = d.textlength(text, font=f) + 70
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((48, 48, 48 + w, 48 + 96), 18, fill=(0, 0, 0, 150))
    im.paste(sh.filter(ImageFilter.GaussianBlur(10)), (0, 0), sh.filter(ImageFilter.GaussianBlur(10)))
    d.rounded_rectangle((40, 40, 40 + w, 40 + 96), 18, fill=AMBER, outline=INK, width=6)
    d.text((40 + 35, 40 + 48), text, font=f, fill=INK, anchor='lm')
    if sub:
        fs = F(30); ws = d.textlength(sub, font=fs) + 40
        d.rounded_rectangle((40, 148, 40 + ws, 148 + 54), 12, fill=NAVY + (230,))
        d.text((60, 175), sub, font=fs, fill=(229, 231, 235), anchor='lm')

def stamp(im, text, xy, size=150, angle=-12, color=RED):
    f = F(size); tmp = Image.new('RGBA', (1400, 500), (0, 0, 0, 0)); d = ImageDraw.Draw(tmp)
    w = d.textlength(text, font=f); x0, y0 = (1400 - w) / 2 - 30, 250 - size / 2 - 40
    d.rounded_rectangle((x0, y0, x0 + w + 60, y0 + size + 80), 24, outline=color + (235,), width=16)
    d.text((700, 250), text, font=f, fill=color + (235,), anchor='mm')
    tmp = tmp.rotate(angle, resample=Image.BICUBIC, expand=False)
    im.paste(tmp, (xy[0] - 700, xy[1] - 250), tmp)

def burst(im, text, c, r=120, size=64):
    d = ImageDraw.Draw(im); pts = []
    for i in range(24):
        a = i * math.pi / 12; rr = r if i % 2 == 0 else r * 0.62
        pts.append((c[0] + rr * math.cos(a), c[1] + rr * 0.8 * math.sin(a)))
    d.polygon(pts, fill=(253, 224, 71), outline=INK); d.line(pts + [pts[0]], fill=INK, width=6)
    d.text(c, text, font=F(size), fill=RED, anchor='mm', stroke_width=4, stroke_fill=INK)

def label(im, box, text, size=44, fill=(186, 230, 253), color=NAVY, angle=0):
    x0, y0, x1, y1 = box; tmp = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0)); d = ImageDraw.Draw(tmp)
    d.rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), 14, fill=fill + (255,), outline=INK, width=5)
    d.multiline_text(((x1 - x0) / 2, (y1 - y0) / 2), text, font=F(size), fill=color, anchor='mm', align='center', spacing=6)
    if angle: tmp = tmp.rotate(angle, resample=Image.BICUBIC, expand=True)
    im.paste(tmp, (x0, y0), tmp)

# S1 T-Rex lecture
im = fit('s1-trex-lecture-fal-v2.jpg'); banner(im, 'THE DINOSAUR ERA OF EDUCATION', 'one-way lectures · static theory')
im.save(D + 's1-trex-lecture-lettered.jpg', quality=90)

# S1 attempt #1: rejected
im = fit('s1-attempt1-rejected-fal-v3.jpg'); banner(im, 'UNIVERSITY ATTEMPT #1')
label(im, (840, 800, 1300, 1000), '🧩 AI AGENTS\n& MCP'.replace('🧩 ', ''), size=60, angle=8)
stamp(im, 'REJECTED', (1480, 760), size=120, angle=-14)
burst(im, 'THUD!', (1060, 160), r=120, size=58)
im.save(D + 's1-attempt1-rejected-lettered.jpg', quality=90)

# S1 attempt #2: denied (crop the white strips and the corner signature)
im = fit('s1-attempt2-denied-fal-v3.jpg', (60, 46, 1920, 1040)); banner(im, 'UNIVERSITY ATTEMPT #2')
stamp(im, 'DENIED', (1160, 300), size=150, angle=-8)
label(im, (1040, 760, 1420, 860), 'SYLLABUS 2014', size=46, fill=(214, 211, 209), color=INK, angle=-3)
d = ImageDraw.Draw(im)
for i, (x, y, s) in enumerate([(470, 300, 54), (530, 240, 66), (600, 170, 80)]):
    d.text((x, y), 'Z', font=F(s), fill=(255, 255, 255), stroke_width=5, stroke_fill=INK)
burst(im, 'BOING!', (1760, 150), r=130, size=50)
im.save(D + 's1-attempt2-denied-lettered.jpg', quality=90)
print('lettered 3 panels')
