#!/usr/bin/env python3
"""Voice-over without Docker: Kokoro v1.0 through kokoro-onnx (same voices as the :8880 container).

Writes the MASTER_SPEC §6 voice contract per scene: <ID>.mp3 + <ID>.words.json
({scene, text, voice, audioDuration, words:[{w,start,end}], sentences:[{start,end,text}]}).
Each sentence is synthesised alone, so sentence spans are exact; word times inside a sentence are
spread by character count (estimated). Replace with tools/kokoro/word-timings.mjs when the local
Kokoro container runs.

  pip install kokoro-onnx soundfile
  python3 tools/kokoro/kokoro-onnx-vo.py job.json out_dir --model kokoro-v1.0.onnx --voices voices-v1.0.bin
job.json: {"voice":"bm_daniel","speed":1.0,"lead":0.35,"gap":0.28,"tail":0.6,
           "scenes":[{"id":"S1","sentences":["…"],"pauseAfter":{"0":2.2}}]}
"""
import argparse, json, os, re, subprocess
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ap = argparse.ArgumentParser()
ap.add_argument('job'); ap.add_argument('out')
ap.add_argument('--model', required=True); ap.add_argument('--voices', required=True)
a = ap.parse_args()
job = json.load(open(a.job))
os.makedirs(a.out, exist_ok=True)
k = Kokoro(a.model, a.voices)
voice, speed = job.get('voice', 'bm_daniel'), float(job.get('speed', 1.0))
lead, gap, tail = (float(job.get(x, d)) for x, d in (('lead', .35), ('gap', .28), ('tail', .6)))

def speakable(t):
    t = t.replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    t = t.replace('LLM-as-a-judge', 'L L M as a judge').replace('500 Internal', 'five hundred Internal')
    t = re.sub(r'\bMCP\b', 'M C P', t)
    t = re.sub(r'\bAPIs\b', 'A P Is', t); t = re.sub(r'\bAPI\b', 'A P I', t)
    t = re.sub(r'\bSQL\b', 'sequel', t)
    return t

for sc in job['scenes']:
    sr, chunks, words, spans, t = 24000, [], [], [], lead
    chunks.append(np.zeros(int(lead * sr), dtype=np.float32))
    pauses = {int(i): float(s) for i, s in (sc.get('pauseAfter') or {}).items()}
    for i, text in enumerate(sc['sentences']):
        audio, sr = k.create(speakable(text), voice=voice, speed=speed, lang='en-gb')
        audio = np.asarray(audio, dtype=np.float32)
        # trim leading/trailing near-silence so spans are tight
        nz = np.where(np.abs(audio) > 0.01)[0]
        if len(nz): audio = audio[max(0, nz[0] - 600): nz[-1] + 1200]
        dur = len(audio) / sr
        spans.append({'start': round(t, 3), 'end': round(t + dur, 3), 'text': text})
        toks = text.split()
        total = sum(len(w) + 1 for w in toks) or 1
        c = 0
        for w in toks:
            s = t + dur * c / total; c += len(w) + 1
            words.append({'w': w, 'start': round(s, 3), 'end': round(t + dur * c / total, 3)})
        chunks.append(audio); t += dur
        p = pauses.get(i, gap if i < len(sc['sentences']) - 1 else tail)
        chunks.append(np.zeros(int(p * sr), dtype=np.float32)); t += p
    full = np.concatenate(chunks)
    wav = os.path.join(a.out, f"{sc['id']}.wav")
    sf.write(wav, full, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '160k', os.path.join(a.out, f"{sc['id']}.mp3")], check=True)
    json.dump({'scene': sc['id'], 'text': ' '.join(sc['sentences']), 'voice': f'kokoro-onnx {voice}', 'audioDuration': round(len(full) / sr, 3),
               'timing': 'sentence spans exact; word times estimated by characters', 'words': words, 'sentences': spans},
              open(os.path.join(a.out, f"{sc['id']}.words.json"), 'w'), indent=1)
    print(sc['id'], f"{len(full)/sr:.1f}s", len(sc['sentences']), 'sentences', flush=True)
