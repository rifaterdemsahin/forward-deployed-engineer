#!/usr/bin/env python3
"""YouTube thumbnail: drop the presenter's cut-out face onto a thumbnail that has a placeholder silhouette.
MASTER_SPEC §6 (publish package). Background removal: rembg (isnet-general-use, downloaded from GitHub).
Profile-photo extras are removed: a green #OPENTOWORK-style band (green pixels), letters outside the
person on the left, and the background (incl. any logo) by the matting itself.
  pip install "rembg[cpu]" pillow numpy scipy
  python3 tools/render/compose-thumbnail.py public/video/assets/thumbnail/base-silhouette.jpg \
      public/video/assets/thumbnail/headshot.jpg public/video/assets/cards/youtube-thumbnail.png
"""

import sys
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
from scipy import ndimage
BASE, FACE, OUT = sys.argv[1:4]  # optional 4th arg: a pre-cut RGBA PNG
CUT = sys.argv[4] if len(sys.argv) > 4 else None
if CUT: cut = Image.open(CUT).convert('RGBA')
else:
    from rembg import remove, new_session
    cut = remove(Image.open(FACE).convert('RGB'), session=new_session('isnet-general-use')).convert('RGBA')
a = np.array(cut).astype(float); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
H, W = al.shape
al[(g > r * 1.12) & (g > b * 1.04) & (g > 35)] = 0              # green #OPENTOWORK band
lab, n = ndimage.label(al > 100)                                  # keep the person, drop the band letters
if n:
    keep = 1 + int(np.argmax(ndimage.sum(np.ones_like(al), lab, range(1, n + 1))))
    al[ndimage.binary_dilation(lab == keep, iterations=3) == 0] = 0
# rebuild the shoulder the band covered: mirror the right edge around the face centre
cx = int(np.median([np.where(al[y] > 128)[0].mean() for y in range(150, 300) if (al[y] > 128).any()]))
jacket = np.median(a[int(H * .63):int(H * .72), int(W * .70):int(W * .80), :3].reshape(-1, 3), axis=0)
fill = np.zeros((H, W), bool)
rows = range(int(H * .52), H)
lefts = {}
for y in rows:
    xs = np.where(al[y] > 128)[0]
    if len(xs): lefts[y] = (max(0, 2 * cx - xs.max()), xs.min())
ys = sorted(lefts); sm = np.convolve([lefts[y][0] for y in ys], np.ones(25) / 25, mode='same') if ys else []
y0 = ys[0] if ys else 0; lo0 = lefts[y0][1] if ys else 0
for y, l in zip(ys, sm):                      # smoothed mirrored edge, sloping out from the collar like a shoulder
    l = int(max(l, lo0 - 1.1 * (y - y0))); lo = lefts[y][1]
    if l < lo: fill[y, l:lo + 2] = True
fill |= (np.arange(H)[:, None] > H * .62) & (al < 128) & (np.arange(W)[None, :] > 0) & ndimage.binary_fill_holes(al > 128 | fill)
for i in range(3): a[..., i][fill] = jacket[i]
al[fill] = 255
lab, n = ndimage.label(al > 100)
if n:
    keep = 1 + int(np.argmax(ndimage.sum(np.ones_like(al), lab, range(1, n + 1))))
    al[lab != keep] = 0
a[..., 3] = ndimage.gaussian_filter(al, 1.2)
cut = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
base0 = Image.open(BASE).convert('RGBA'); BW, BH = base0.size
# cover the placeholder silhouette (and its dashed outline) with the background gradient
grad = np.zeros((BH, BW, 4), dtype='uint8'); t = np.linspace(0, 1, BH)[:, None]
for i, (c0, c1) in enumerate(zip((36, 50, 62), (23, 33, 42))): grad[..., i] = (c0 + (c1 - c0) * t).astype('uint8')
mask = Image.new('L', base0.size, 0); d = ImageDraw.Draw(mask)
d.polygon([(0, 160), (1010, 160), (1010, 1050), (1265, 1150), (1265, BH), (0, BH)], fill=255)
grad[..., 3] = np.array(mask.filter(ImageFilter.GaussianBlur(14)))
base = Image.alpha_composite(base0, Image.fromarray(grad))
# person: the band-covered rows end at the frame's bottom edge
scale = 2.35; cw, ch = int(W * scale), int(H * scale)
cut = cut.resize((cw, ch), Image.LANCZOS)
x, y = 560 - int(cx * scale), BH - int(H * .74 * scale)
glow = Image.new('RGBA', cut.size, (56, 189, 248, 0))
glow.putalpha(cut.split()[3].filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * .5)))
# the person fades out sideways before the headline column (no hard vertical edge)
lay = Image.new('RGBA', base.size, (0, 0, 0, 0)); lay.alpha_composite(glow, (x, y)); lay.alpha_composite(cut, (x, y))
la = np.array(lay).astype(float); X = np.arange(BW)[None, :]
la[..., 3] *= np.clip((1330 - X) / 200, 0, 1)
base.alpha_composite(Image.fromarray(la.astype('uint8')))
# the panels stay in front of the person (soft edge); the headline letters sit on top with a shadow
front = Image.new('L', base0.size, 0); ImageDraw.Draw(front).rectangle((1040, 230, BW, 1030), fill=255)
base.paste(base0, (0, 0), front.filter(ImageFilter.GaussianBlur(18)))
crop = np.array(base0.convert('RGB').crop((1265, 1110, BW, 1350))).astype(int)
txt = (crop.mean(-1) > 165) | ((crop[..., 1] > 120) & (crop[..., 1] > crop[..., 0] + 40))   # white PASSED + green 92% and tick
txt = ndimage.binary_closing(txt, iterations=2)
tm = Image.new('L', base0.size, 0); tm.paste(Image.fromarray((txt * 255).astype('uint8')), (1265, 1110))
shadow = Image.new('RGBA', base.size, (8, 12, 18, 0)); shadow.putalpha(tm.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * .85)))
base.alpha_composite(shadow)
base.paste(base0, (0, 0), tm.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.5)))
base.convert('RGB').resize((1280, 720), Image.LANCZOS).save(OUT)
base.convert('RGB').save(OUT.rsplit('.', 1)[0] + '-full.jpg', quality=93)
print('cx', cx, 'pos', x, y, 'size', cw, ch)
