"""Rebuild WRIT's local Russian dialogue. See public/voice/CREDITS.txt."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import onnxruntime as rt
from piper_tts import PiperVoice, SynthesisConfig

rt.disable_telemetry_events()
ROOT = Path(__file__).resolve().parents[1]
REVISION = "c6f97394e50f7b497d4c739188a49a0f1b532767"
MODELS = {
    "denis": (
        "879bc365cb14d1380e3f5ed6044162ccf54c99f6161871569b7f830aec3ce841",
        "5891b94580ae739a8cdc5d17591db6800333f85164d13599aca893883d99b9eb",
    ),
    "dmitri": (
        "9ed9941bac7373f2ec1be36627e0e71a349a59ca5522d4363fd50701db05193a",
        "c3741c9c1558fc38e902fd80d39155c32a7d019d7d17e3a43eac66b7bd3fbe09",
    ),
    "natasha": (
        "e8b6fda373e043e0e45d806c92eb782aec3b92e7c04633f44eecde6cd9538b7e",
        "f3d579337ceba34873c7ef473c522eb83d00587e09863b7991afdc886846e64c",
    ),
}

# Stock voice, pitch, syllable duration. Keep each role consistent across scenes.
CAST = {
    "yan": ("denis", 1.02, 0.96),
    "king": ("dmitri", 0.89, 1.01),
    "marta": ("natasha", 1.00, 0.97),
    "archer": ("natasha", 1.08, 1.01),
    "healer": ("natasha", 0.96, 1.05),
    "paladin": ("denis", 0.93, 0.96),
    "zara": ("natasha", 1.04, 0.93),
    "kaios": ("dmitri", 0.86, 0.91),
    "grim": ("denis", 0.88, 0.95),
    "merchant": ("dmitri", 1.04, 0.98),
    "broker": ("denis", 0.97, 0.92),
    "side1": ("dmitri", 0.98, 1.03),
    "side2": ("natasha", 0.99, 0.94),
    "side3": ("dmitri", 0.93, 0.91),
    "trial_lyra": ("denis", 1.07, 0.98),
    "trial_eitan": ("natasha", 0.91, 0.91),
    "narrator": ("denis", 1.02, 0.96),
}


def load_voice(directory, name, download):
    base = f"ru_RU-{name}-medium.onnx"
    for file, digest in zip([base, base + ".json"], MODELS[name]):
        path = directory / file
        if download and not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            url = f"https://huggingface.co/rhasspy/piper-voices/resolve/{REVISION}/ru/ru_RU/{name}/medium/{file}"
            subprocess.run(["curl", "-fsSL", "--retry", "2", "-o", str(path), url], check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected model checksum: {path}")
    return PiperVoice.load(directory / base)


def render(voice, text, actor, path):
    _, pitch, duration = CAST[actor]
    for word, stress in {
        "Радан": "Рада́н", "Эйтан": "Э́йтан", "полки": "полки́", "Полки": "Полки́",
        "Сердца оживляет": "Сердца́ оживляет", "на помощь духов": "на помощь ду́хов",
    }.items():
        text = text.replace(word, stress)
    config = SynthesisConfig(length_scale=duration, noise_scale=0.5, noise_w_scale=0.333)
    rate = voice.config.sample_rate
    gap = bytes(2 * round(rate * 0.16))
    audio = gap.join(chunk.audio_int16_bytes for chunk in voice.synthesize(text, syn_config=config))
    # Match perceived level even between contrasting voices, leaving room for music.
    filters = f"asetrate={round(rate * pitch)},aresample={rate},highpass=f=70,loudnorm=I=-17:TP=-2:LRA=7"
    out = subprocess.run([
        "ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "pipe:0",
        "-af", filters, "-ar", str(rate), "-ac", "1", "-c:a", "libmp3lame", "-b:a", "56k",
        "-f", "mp3", "pipe:1",
    ], input=audio, capture_output=True, check=True)
    path.write_bytes(out.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("models", type=Path)
    parser.add_argument("--download", action="store_true", help="Download missing weights only")
    parser.add_argument("--force", action="store_true", help="Re-render unchanged text too")
    args = parser.parse_args()
    catalog = json.loads(subprocess.check_output([
        "node", "--experimental-strip-types", "--input-type=module", "--eval",
        "import { voiceLines } from './src/edition/voiceCatalog.ts'; console.log(JSON.stringify([...voiceLines()]))",
    ], cwd=ROOT))
    output = ROOT / "public" / "voice"
    output.mkdir(parents=True, exist_ok=True)
    voices = {}
    for line, clip in catalog:
        target = output / clip["file"]
        if target.exists() and not args.force:
            continue
        actor = clip["actor"]
        name = CAST[actor][0]
        if name not in voices:
            voices[name] = load_voice(args.models, name, args.download)
        render(voices[name], line, actor, target)
        print(target.name, flush=True)
    obsolete = {p.name for p in output.glob("*.mp3")} - {clip["file"] for _, clip in catalog}
    for file in sorted(obsolete):
        print("Unused clip:", file)


if __name__ == "__main__":
    main()
