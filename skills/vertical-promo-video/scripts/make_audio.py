#!/usr/bin/env python3
"""Generate neural voiceover, exact timeline.js and SRT from promo/script.json.

Usage:
  python3 make_audio.py --dir /path/to/project/promo [--only 2]
"""
import argparse
import asyncio
import json
import os
import subprocess
import wave
import edge_tts

SR = 48000


def srt_time(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def to_wav(mp3, wav):
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", mp3, "-ar", str(SR), "-ac", "2",
         "-c:a", "pcm_s16le", wav], check=True)


def read_pcm(path):
    with wave.open(path, "rb") as w:
        assert w.getframerate() == SR and w.getnchannels() == 2 and w.getsampwidth() == 2
        return w.readframes(w.getnframes())


async def synth(text, voice, rate, path):
    comm = edge_tts.Communicate(text, voice, rate=rate, pitch="+0Hz")
    await comm.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=os.getcwd(), help="promo directory containing script.json")
    ap.add_argument("--script", default=None)
    ap.add_argument("--slug", default=None)
    ap.add_argument("--only", type=int, default=None, help="regenerate only one 1-based segment")
    args = ap.parse_args()

    script_path = args.script or os.path.join(args.dir, "script.json")
    with open(script_path, encoding="utf8") as f:
        cfg = json.load(f)
    slug = args.slug or cfg.get("slug", "intro")
    voice = cfg.get("voice", "zh-CN-XiaoxiaoNeural")
    rate = cfg.get("rate", "+6%")
    gap = float(cfg.get("gap", 0.42))
    head = float(cfg.get("head", 0.55))
    tail = float(cfg.get("tail", 1.30))
    segments = cfg["segments"]
    audio_dir = os.path.join(args.dir, "audio")
    os.makedirs(audio_dir, exist_ok=True)

    async def run_all():
        for i, seg in enumerate(segments, 1):
            mp3 = os.path.join(audio_dir, f"seg_{i:02d}.mp3")
            if args.only == i and os.path.exists(mp3):
                os.remove(mp3)
            if args.only is not None and args.only != i and os.path.exists(mp3):
                continue
            if os.path.exists(mp3) and os.path.getsize(mp3) > 1000:
                continue
            await synth(seg["text"], voice, rate, mp3)

    asyncio.run(run_all())

    sil = lambda sec: b"\x00" * (int(round(sec * SR)) * 2 * 2)
    pcm_list = [sil(head)]
    segments_out, subs_out = [], []
    cursor = head

    for i, seg in enumerate(segments, 1):
        mp3 = os.path.join(audio_dir, f"seg_{i:02d}.mp3")
        wav = os.path.join(audio_dir, f"seg_{i:02d}.wav")
        to_wav(mp3, wav)
        pcm = read_pcm(wav)
        dur = len(pcm) / (SR * 2 * 2)
        start, end = cursor, cursor + dur
        pcm_list.append(pcm)
        segments_out.append({"id": i, "scene": seg["scene"], "text": seg["text"],
                             "start": round(start, 3), "end": round(end, 3)})
        lines = seg["sub"]
        weights = [max(4, len(line.replace(" ", ""))) for line in lines]
        total_w = sum(weights)
        t = start
        for line, w in zip(lines, weights):
            chunk = dur * w / total_w
            subs_out.append({"start": round(t, 3), "end": round(t + chunk, 3), "text": line})
            t += chunk
        cursor = end
        if i < len(segments):
            pcm_list.append(sil(gap))
            cursor += gap
    pcm_list.append(sil(tail))
    total = cursor + tail

    with wave.open(os.path.join(audio_dir, "voiceover.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(pcm_list))

    scenes = []
    for seg in segments_out:
        if not scenes or scenes[-1]["name"] != seg["scene"]:
            scenes.append({"name": seg["scene"], "start": seg["start"]})
    for i, sc in enumerate(scenes):
        sc["end"] = scenes[i + 1]["start"] if i + 1 < len(scenes) else round(total, 3)

    timeline = {
        "duration": round(total, 3), "voice": voice, "rate": rate,
        "fps": int(cfg.get("fps", 30)), "width": int(cfg.get("width", 1080)),
        "height": int(cfg.get("height", 1920)),
        "scenes": scenes, "segments": segments_out, "subs": subs_out,
    }
    with open(os.path.join(args.dir, "timeline.js"), "w", encoding="utf8") as f:
        f.write("window.PROMO_TIMELINE = " + json.dumps(timeline, ensure_ascii=False, indent=2) + ";\n")
    with open(os.path.join(args.dir, f"{slug}.srt"), "w", encoding="utf8") as f:
        for i, cue in enumerate(subs_out, 1):
            f.write(f"{i}\n{srt_time(cue['start'])} --> {srt_time(cue['end'])}\n{cue['text']}\n\n")

    print(f"Duration: {total:.2f}s | scenes: {len(scenes)} | cues: {len(subs_out)}")
    for sc in scenes:
        print(f"  {sc['name']:12s} {sc['start']:6.2f} -> {sc['end']:6.2f}")


if __name__ == "__main__":
    main()
