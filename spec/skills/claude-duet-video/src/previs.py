#!/usr/bin/env python3
"""Previsualisation: one frame per scene, built from the script and the storyboard.

Usage:
  python3 previs.py --manifest-only          # write public/previs/manifest.json (no API calls)
  python3 previs.py --dry-run                # show what would be generated and the cost cap
  DEEPINFRA_API_KEY=... python3 previs.py    # generate pending frames, capped at BUDGET_USD

Rules:
- Existing footage is used first where it is usable (see FOOTAGE).
- Only scenes with no usable footage are generated.
- The API key is read from the DEEPINFRA_API_KEY environment variable. It is never written to disk.
"""
import base64
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
SEED = ROOT / 'spec/skills/claude-duet-video/example/script-ours.json'
OUT = ROOT / 'public/previs'
MODEL = 'black-forest-labs/FLUX-1-schnell'
BUDGET_USD = 2.00
COST_PER_IMAGE_USD = 0.01   # planning estimate; check the DeepInfra dashboard for the real price
MAX_IMAGES = 20

# Usable existing footage, by scene id. Frames were taken from video.mp4.
FOOTAGE = {}
# Scenes that show you on camera only (empty when all scenes have generated mood boards or footage).
PRESENTER_SCENES = set()

STYLE = ('minimal technical line-art illustration, thin white outline icons, charcoal background #121417, '
         'amber #f5b301 and cyan #38bdf8 accents, wide 16:9 composition, lots of empty space, no text, no logos, no real people, no faces')
PROMPTS = {
    'S1': 'a smartphone in a hand with a glowing notification card sliding in over a simple app grid, a faint world map behind it',
    'S2': 'a rising step chart next to a three-step looping ring with arrows, a small glowing orb in the middle',
    'S3': 'two panels side by side: on the left a person typing into a chat bubble, on the right a chat bubble arriving on its own with a sun and clock icon',
    'S4': 'a closed laptop on a desk connected by a dotted line to a cloud server with a spinning progress ring, a small permission dialog floating beside it',
    'S5': 'three change cards floating above an outline world map with scattered glowing dots, a crossed-out hourglass',
    'S6': 'a phone screen with a vertical list of chat channels, a microphone button and three colored status dots',
    'S7': 'a phone with an app store search bar and a download arrow, a key and a login form beside it',
    'S8': 'three result cards stacked, the middle one highlighted in amber with a magnifying glass over it',
    'S9': 'three prompt cards fanned out, a calendar page with a check mark and two inbox columns beside them',
    'S10': 'three vertical bars of different heights on a baseline, the shortest one highlighted in amber',
    'S11': 'a three-step podium with a small trophy on the middle step, arrows showing the order',
    'S12': 'a three-column comparison table drawn as empty cells, with a branching decision line below it',
    'S13': 'five numbered cards snapping into a row above a dark end card with an empty button shape',
}

# The feeling each scene should leave with the viewer, plus the audio and motion that carry it.
FEELING = {
    'S1': {'feel': 'curiosity + proof: "it already found something"', 'audio': 'soft notification ping, low pulse', 'motion': 'notification slides in, then cut to the lead card'},
    'S2': {'feel': 'the thesis lands: expectations rise, so learn the loop', 'audio': 'rising ticks, then a warm loop chord', 'motion': 'steps climb, then the ring draws and spins'},
    'S3': {'feel': 'inversion: it comes to you', 'audio': 'two-note motif, message pop', 'motion': 'split panels draw, bubble arrives on its own'},
    'S4': {'feel': 'trust through control', 'audio': 'steady pad, single click on allow', 'motion': 'laptop closes, cloud ring spins, dialog appears'},
    'S5': {'feel': 'this is genuinely available now', 'audio': 'map dots tick, light whoosh', 'motion': 'cards drop, map dots light up'},
    'S6': {'feel': 'hands-on, "I can see it"', 'audio': 'UI clicks, mic blip', 'motion': 'callout circles pop one by one over the capture'},
    'S7': {'feel': 'effortless, one minute', 'audio': 'timer ticks, install chime', 'motion': 'timer counts 0:00 to 1:00'},
    'S8': {'feel': 'honest surprise: it saved me', 'audio': 'email whoosh, beat on the lead card', 'motion': 'cards flip, the lead card scales up'},
    'S9': {'feel': 'copyable, practical', 'audio': 'typing, calendar confirm', 'motion': 'prompts type, invite and columns slide in'},
    'S10': {'feel': 'objective comparison', 'audio': 'bar ticks, bass on the price', 'motion': 'bars grow to their prices'},
    'S11': {'feel': 'a ranking you can act on', 'audio': 'three-note ascending motif', 'motion': 'podium steps build bottom to top'},
    'S12': {'feel': 'balanced verdict, no hype', 'audio': 'resolving chord', 'motion': 'table cells fill, decision line draws'},
    'S13': {'feel': 'generous, urgent but calm', 'audio': 'card snaps, end-card hit', 'motion': 'five cards snap, end card holds'},
}


def load_scenes():
    return json.loads(SEED.read_text())['scenes']


def build_manifest(scenes):
    OUT.mkdir(parents=True, exist_ok=True)
    items = []
    for s in scenes:
        sid = s['id']
        entry = {
            'id': sid, 'time': s['time'], 'name': s['name'], 'path': s.get('path', 'Core'),
            'framing': s.get('framing', ''), 'stage': f"{sid} · {s['name']}",
            'title': s.get('onscreen', ''), 'vo': s['vo'], 'visual': s.get('visual', ''),
        }
        entry.update(FEELING.get(sid, {'feel': '', 'audio': '', 'motion': ''}))
        vo_audio = f'audio/{sid}.mp3'
        entry['vo_audio'] = vo_audio if (OUT / vo_audio).exists() else None
        gen_img = f'generated/{sid}.png'
        if sid in FOOTAGE:
            entry.update(source='footage', image=FOOTAGE[sid], prompt=None)
        elif sid in PRESENTER_SCENES:
            entry.update(source='presenter', image=None, prompt=None)
        elif sid in PROMPTS:
            done = (OUT / gen_img).exists()
            entry.update(source='generated' if done else 'pending',
                         image=gen_img if done else None,
                         prompt=f'{PROMPTS[sid]}, {STYLE}')
        else:
            entry.update(source='placeholder', image=None, prompt=None)
        items.append(entry)
    (OUT / 'manifest.json').write_text(json.dumps(
        {'model': MODEL, 'budget_usd': BUDGET_USD, 'frames': items}, indent=2, ensure_ascii=False))
    return items


def generate(items, dry_run):
    pending = [f for f in items if f['source'] == 'pending']
    planned = pending[:MAX_IMAGES]
    cost = len(planned) * COST_PER_IMAGE_USD
    print(f'pending frames: {len(pending)} · planned: {len(planned)} · estimated cost ${cost:.2f} (cap ${BUDGET_USD:.2f})')
    if cost > BUDGET_USD:
        sys.exit('estimated cost is over budget; reduce MAX_IMAGES')
    if dry_run:
        for f in planned:
            print(' -', f['id'], f['prompt'][:90] + '…')
        return
    key = os.environ.get('DEEPINFRA_API_KEY')
    if not key:
        sys.exit('DEEPINFRA_API_KEY is not set. Nothing generated.')
    spent = 0.0
    (OUT / 'generated').mkdir(parents=True, exist_ok=True)
    for f in planned:
        if spent + COST_PER_IMAGE_USD > BUDGET_USD:
            print('budget reached, stopping')
            break
        body = json.dumps({'prompt': f['prompt'], 'width': 1280, 'height': 720, 'num_inference_steps': 4}).encode()
        req = urllib.request.Request(
            f'https://api.deepinfra.com/v1/inference/{MODEL}', data=body,
            headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'}, method='POST')
        res = json.load(urllib.request.urlopen(req, timeout=180))
        img = res['images'][0]
        if img.startswith('data:'):
            img = img.split(',', 1)[1]
        (OUT / f'generated/{f["id"]}.png').write_bytes(base64.b64decode(img))
        spent += COST_PER_IMAGE_USD
        print('generated', f['id'])
    build_manifest(load_scenes())
    print(f'done · estimated spend ${spent:.2f}')


if __name__ == '__main__':
    scenes = load_scenes()
    items = build_manifest(scenes)
    if '--manifest-only' in sys.argv:
        print('manifest written:', len(items), 'frames')
    else:
        generate(items, dry_run='--dry-run' in sys.argv)
