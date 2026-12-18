#!/usr/bin/env python3
"""Clean-plate green screen keyer for the A-roll (MASTER_SPEC §23).

A fixed key colour fails when a light hits the screen behind the talent: the hotspot is almost white
there, so chromakey either leaves it in or eats the hair rim. The camera is locked off, so this keyer
compares every pixel with the SAME pixel of the empty screen (the clean plate) instead.

  aroll-key.py plate  <mov> <plate.png>                 build the plate from frames where the talent moved
  aroll-key.py still  <mov> <plate.png> <t> <out.png>   keyed still over navy (before / after checks)
  aroll-key.py shot   <mov> <plate.png> <job.json>      composite one shot: {bg, out, box, parts, speed, grade}

Needs numpy, scipy, Pillow and ffmpeg. The plate alpha channel is the garbage matte: outside the screen
(softbox, stands, wall) is always transparent.
"""
import json
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

X, Y, W, H = 640, 380, 800, 700      # source region that holds the talent (1920x1080 camera frame)
FPS = 30
LO, HI = 0.34, 0.74                  # share of plate green: below LO solid, above HI gone


def grab(mov, t):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', mov, '-frames:v', '1', '-vf', f'crop={W}:{H}:{X}:{Y}',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.uint16).reshape(H, W, 3).astype(np.float32) / 65535 if len(b) == W * H * 6 else None


def build_plate(mov, out):
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mov], capture_output=True, text=True).stdout)
    # dense at both ends (walking in and out of frame leaves the screen empty), sparse in between
    ts = list(np.arange(0, 4, .5)) + list(np.linspace(4, dur - 70, 80)) + list(np.arange(dur - 70, dur - 1, 2))
    fs = np.stack([f for f in (grab(mov, t) for t in ts) if f is not None])
    r, g, b = fs[..., 0], fs[..., 1], fs[..., 2]
    green = ((g - np.maximum(r, b)) > .07) & (b < .9 * g)
    top = np.sort(np.where(green, g, 0), 0)[-4]
    ok = green & (g >= .96 * top[None])
    with np.errstate(all='ignore'):
        plate = np.nanmedian(np.where(ok[..., None], fs, np.nan), 0)
    seen = green.mean(0) > .04
    seen = nd.binary_opening(seen, iterations=3)
    lab, _ = nd.label(seen)
    screen = nd.binary_fill_holes(lab == np.argmax(np.bincount(lab[lab > 0])))
    screen = nd.binary_erosion(nd.binary_opening(screen, iterations=12), iterations=6, border_value=1)
    bad = ~np.isfinite(plate[..., 0]) | (top < .2)

    def blur(p, hole, s):
        w = (~hole).astype(float)
        return nd.gaussian_filter(np.where(hole, 0, np.nan_to_num(p)), s) / np.maximum(nd.gaussian_filter(w, s), 1e-6)

    res = plate
    for _ in range(3):                # hands and face that slipped in differ from their surroundings
        rough = np.stack([blur(res[..., c], bad | ~screen, 14) for c in range(3)], -1)
        bad |= (np.nan_to_num(np.abs(plate - rough).max(-1), nan=9) > .07) & screen
        res = np.where(bad[..., None], rough, plate)
    res = np.stack([nd.gaussian_filter(np.nan_to_num(res[..., c]), 1.5) for c in range(3)], -1)
    screen &= nd.gaussian_filter(res[..., 1] - np.maximum(res[..., 0], res[..., 2]), 3) > .085   # wall and stands are not green
    screen = nd.binary_erosion(screen, iterations=4, border_value=1)
    screen[:12] = False; screen[:, 764:] = False                     # lamp pole and studio wall, outside every crop
    lab, _ = nd.label(screen)
    screen = lab == np.argmax(np.bincount(lab[lab > 0]))              # one piece: the screen behind the talent
    rgba = np.dstack([res.clip(0, 1) * 255, screen * 255.]).round().astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(out)
    print(f'plate: {len(fs)} frames, {100 * (bad & screen).sum() / screen.sum():.1f}% of the screen repaired')


def load_plate(p):
    a = np.asarray(Image.open(p)).astype(np.float32) / 255
    P, S = a[..., :3], a[..., 3] > .5
    return P, S, np.maximum(P[..., 1] - np.maximum(P[..., 0], P[..., 2]), .04), 1 / (P + .08)


def key(C, plate):
    P, S, dB, invP = plate
    d = C[..., 1] - np.maximum(C[..., 0], C[..., 2])
    # screen share: how much of the plate's green is here, capped by brightness (dark hair in front of a
    # white-green hotspot can never be "mostly screen", whatever its spill)
    t = np.minimum(d / dB, ((C + .08) * invP).min(-1) * 1.12).clip(0, 1)
    a = 1 - ((t - LO) / (HI - LO)).clip(0, 1)
    a = np.where(S, a, 0).astype(np.float32)
    core = nd.binary_opening(a > .5, iterations=2)
    a *= nd.binary_dilation(core, iterations=5)                       # drop speckle away from the talent
    F = np.where(a[..., None] > .05, (C - (1 - a[..., None]) * P) / np.maximum(a[..., None], .05), C).clip(0, 1)
    F[..., 1] = np.minimum(F[..., 1], .55 * F[..., 0] + .405 * F[..., 2])   # despill: pull green only, keep skin warmth
    a = nd.gaussian_filter(.5 * a + .5 * nd.grey_erosion(a, 3), .6)         # light erode + blur on the alpha only
    return F, a


def shot(mov, plate, job):
    J = json.load(open(job))
    speed, box = J['speed'], J['box']
    bg = np.asarray(Image.open(J['bg']).convert('RGB'))
    n = sum(p['frames'] for p in J['parts'])
    rw, rh, ox, oy = box['w'], box['h'], box['x'], box['y']
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-framerate', str(FPS), '-i', J['bg'],
                            '-f', 'rawvideo', '-pix_fmt', 'rgba64le', '-s', f'{rw}x{rh}', '-r', str(FPS), '-i', '-', '-filter_complex',
                            f"[1:v]split[c][m];[m]alphaextract,format=gray[al];[c]format=yuv444p,{J['grade']}[g];[g][al]alphamerge[fg];"
                            f"[0:v][fg]overlay={ox}:{oy}:shortest=1,format=yuv420p[o]", '-map', '[o]', '-frames:v', str(n), '-r', str(FPS),
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', J['out']], stdin=subprocess.PIPE)
    for p in J['parts']:
        cw, ch, cx, cy = p['crop']
        dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f"{p['src']:.4f}", '-t', f"{p['frames'] / FPS * speed + .2:.4f}", '-i', mov, '-vf',
                                f'setpts=PTS/{speed},fps={FPS},crop={W}:{H}:{X}:{Y}', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], stdout=subprocess.PIPE)
        last = None
        for _ in range(p['frames']):
            b = dec.stdout.read(W * H * 6)
            if len(b) == W * H * 6:
                C = np.frombuffer(b, np.uint16).reshape(H, W, 3).astype(np.float32) / 65535
                F, a = key(C, plate)
                x0, y0 = cx - X, cy - Y
                sl = (slice(max(0, y0), min(H, y0 + ch)), slice(max(0, x0), min(W, x0 + cw)))
                chans = [*(F[..., c][sl] for c in range(3)), a[sl]]
                last = np.stack([np.asarray(Image.fromarray(c, 'F').resize((rw, rh), Image.LANCZOS)) for c in chans], -1)
                last = (last.clip(0, 1) * 65535).astype(np.uint16).tobytes()
            enc.stdin.write(last)                                       # a short read repeats the last frame
        dec.stdout.close(); dec.wait()
    enc.stdin.close()
    if enc.wait():
        raise SystemExit(f"encode failed: {J['out']}")


if __name__ == '__main__':
    mode, mov, plate = sys.argv[1:4]
    if mode == 'plate':
        build_plate(mov, plate)
    elif mode == 'still':
        F, a = key(grab(mov, float(sys.argv[4])), load_plate(plate))
        o = F * a[..., None] + np.array([16, 26, 51], np.float32) / 255 * (1 - a[..., None])
        Image.fromarray((o.clip(0, 1) * 255).astype(np.uint8)).save(sys.argv[5])
    else:
        shot(mov, load_plate(plate), sys.argv[4])
