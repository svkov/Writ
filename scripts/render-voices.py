"""Record new WRIT dialogue locally from the approved synthetic voices."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
VOICE = ROOT / "public" / "voice"
MODEL = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-4bit"
REVISION = "37e955a1deb861c088ae5f3a67043185f3d1a60c"


def catalog():
    entries = json.loads(subprocess.check_output([
        "node", "--experimental-strip-types", "--input-type=module", "--eval",
        "import { voiceLines } from './src/edition/voiceCatalog.ts'; console.log(JSON.stringify([...voiceLines()]))",
    ], cwd=ROOT))
    return {clip["file"]: (clip["actor"], text) for text, clip in entries}


def render(model, reference, transcript, text, target, seed):
    import mlx.core as mx
    import numpy as np
    import soundfile as sf

    mx.random.seed(seed)
    with tempfile.TemporaryDirectory() as work:
        ref = Path(work) / "reference.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-i", reference, "-ar", "24000", "-ac", "1", ref], check=True)
        result = next(model.batch_generate(
            texts=[text], ref_audio=str(ref), ref_text=transcript,
            lang_code="russian", temperature=0.73, top_p=0.94, max_tokens=580,
        ))
        wave = Path(work) / "take.wav"
        sf.write(wave, np.asarray(result.audio).flatten(), result.sample_rate)
        filters = (
            "highpass=f=58,loudnorm=I=-17:TP=-2:LRA=10,aresample=24000,"
            "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-54dB:start_silence=0.08,"
            "apad=pad_dur=0.11"
        )
        audio = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", wave, "-af", filters, "-ar", "24000", "-ac", "1",
            "-c:a", "libmp3lame", "-b:a", "112k", "-f", "mp3", "pipe:1",
        ])
        target.write_bytes(audio)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("models", type=Path, help="Local Qwen3-TTS Base weights")
    parser.add_argument("--download", action="store_true", help="Download missing weights")
    parser.add_argument("--clip", help="Record a new take of one clip, including existing lines")
    parser.add_argument("--seed", type=int, default=286)
    parser.add_argument("--pronunciation", help="Spoken text for --clip, leaving subtitles unchanged")
    args = parser.parse_args()
    clips = catalog()
    cast = json.loads(Path(__file__).with_name("voice-cast.json").read_text())
    if args.clip and args.clip not in clips:
        parser.error("Unknown clip. Use the complete filename from the voice catalog.")
    if args.pronunciation and not args.clip:
        parser.error("--pronunciation requires --clip")
    for file in sorted({p.name for p in VOICE.glob("*.mp3")} - clips.keys()):
        print("Unused clip:", file)
    pending = [args.clip] if args.clip else [file for file in clips if not (VOICE / file).exists()]
    if not pending:
        return
    for file in pending:
        actor, _ = clips[file]
        reference = cast.get(actor)
        if reference not in clips or not (VOICE / reference).is_file() or file == reference:
            parser.error(f"Choose another approved reference for {actor} in scripts/voice-cast.json")

    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    if args.download:
        from huggingface_hub import snapshot_download
        snapshot_download(MODEL, revision=REVISION, local_dir=args.models,
                          allow_patterns=["*.safetensors", "*.json", "*.txt"])
    if not (args.models / "model.safetensors").is_file():
        parser.error("Missing local model. Use --download first.")
    from mlx_audio.tts.utils import load_model
    model = load_model(str(args.models.resolve()))
    for file in pending:
        actor, line = clips[file]
        reference = cast[actor]
        render(model, VOICE / reference, clips[reference][1], args.pronunciation or line, VOICE / file, args.seed)
        print(file, flush=True)


if __name__ == "__main__":
    main()
