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
    'S1': 'a tangled enterprise systems diagram with disconnected database cylinders, legacy servers and permission locks linked by dotted lines, one bright amber missing link between a purchase card and a recurring cost meter',
    'S2': 'a split illustration: a half-finished kitchen remodel on one side and a folded roadmap with small stepped coin stacks on the other, a warning speedometer needle in amber',
    'S3': 'four connected pillars around a generic engineer silhouette with no face: plugging into legacy systems, a fast idea lightbulb, a wrench fixing a problem on the spot, and shared knowledge nodes; a tidy repo grid on the left versus a tangled enterprise repo on the right',
    'S4': 'a five-node circular feedback loop with arrows, a central neural backpropagation curve, and a small checklist of five trait icons, wide 16:9, thin white outline icons',
    'S5': 'four role columns as empty cards above a comparison table, a stepped incremental spending bar rising in small segments, and a J-curve with one highlighted emerging point',
    'S6': 'a workflow map with people and agent nodes, a rising wage-premium bar chart, six hexagonal archetype badges with one highlighted in amber, and a clean end-card panel with an empty button shape',
}

# The feeling each scene should leave with the viewer, plus the audio and motion that carry it.
FEELING = {
    'S1': {'feel': 'curiosity + stakes: buying AI is not paying for AI', 'audio': 'low pulse, soft system clicks', 'motion': 'messy diagram draws, missing link pulses amber, cost question lands'},
    'S2': {'feel': 'urgency + caution: speed without prep burns money', 'audio': 'ticking speedometer, coin drops', 'motion': 'speedometer climbs, map unfolds, small coin stacks appear'},
    'S3': {'feel': 'clarity: multiple hats, high tech + high touch', 'audio': 'four ascending ticks, warm pad', 'motion': 'four pillars pop in, repo panels slide, high-touch line connects'},
    'S4': {'feel': 'trust through a tight loop', 'audio': 'five steady beats, loop chord', 'motion': 'loop draws node by node, backprop curve traces, traits check off'},
    'S5': {'feel': 'objective comparison, hope on the J-curve', 'audio': 'bar ticks, resolving chord', 'motion': 'comparison columns fill, spend bar grows in increments, J-curve draws'},
    'S6': {'feel': 'opportunity + invitation', 'audio': 'rising motif, end-card hit', 'motion': 'workflow nodes connect, wage bars rise, archetype badges snap, end card holds'},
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
