"""Makes the spoken clips: src/audio/clips/voice.mp3 and voice.json.

Run it again when the wording in src/game/spoken.ts changes (a test fails until you do):

    pip install kokoro-onnx soundfile
    # kokoro-v1.0.onnx and voices-v1.0.bin, from the "model-files-v1.0" release of
    # https://github.com/thewh1teagle/kokoro-onnx (Kokoro-82M, Apache 2.0)
    node scripts/voice-phrases.mjs > /tmp/phrases.json
    python scripts/make-voice.py /tmp/phrases.json <folder with the two model files>

Needs ffmpeg. All clips are in one file with silence between them; voice.json holds
phrase -> [start, length] in seconds.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

VOICE = "af_heart"  # American English
SPEED = 0.9
GAP_S = 0.15
# A word on its own gets a smeared first consonant ("C" -> "zee", "fifth" -> "vifth"). Spoken after
# this lead-in it is clear, so every phrase is made with it and cut out at the pause.
# The later ones are for the odd phrase where the voice does not pause after the first.
LEAD_INS = ["ðə nˈɛkst wˈʌn ɪz: ", "ðə nˈɛkst wˈʌn ɪz… ", "ðə nˈɛkst wˈʌn ɪz. "]
LEAD_IN_ENDS_S = (0.6, 1.35)  # the pause is looked for here
MIN_PAUSE_S = 0.04
TARGET_RMS = 0.11
PEAK = 0.9
OUT = Path(__file__).resolve().parent.parent / "src" / "audio" / "clips"

# Note names as letters. Left to itself the text model reads "A" as the article ("uh").
LETTERS = {"A": "ˈeɪ", "B": "bˈiː", "C": "sˈiː", "D": "dˈiː", "E": "ˈiː", "F": "ˈɛf", "G": "dʒˈiː"}


def phonemes(kokoro: Kokoro, phrase: str) -> str:
    """Letters from the table, everything else through the normal text-to-phoneme step."""
    parts = re.split(r"\b([A-G])\b", phrase)
    spoken = []
    for i, part in enumerate(parts):
        if i % 2:
            spoken.append(LETTERS[part])
        elif re.search(r"\w", part):
            spoken.append(kokoro.tokenizer.phonemize(part.strip(" ."), "en-us").strip())
    return " ".join(spoken) + "."


def loudness(x: np.ndarray, rate: int) -> np.ndarray:
    win = rate // 100
    return np.sqrt(np.convolve(x**2, np.ones(win) / win, "same"))


def after_lead_in(x: np.ndarray, rate: int) -> np.ndarray | None:
    """The part after the longest pause near the end of the lead-in, or None without a pause."""
    loud = loudness(x, rate)
    quiet = np.concatenate([[False], loud < 0.01 * loud.max(), [False]])
    edges = np.flatnonzero(np.diff(quiet.astype(int)))
    low, high = (round(t * rate) for t in LEAD_IN_ENDS_S)
    pauses = [(b - a, a, b) for a, b in zip(edges[::2], edges[1::2]) if a >= low and b <= high and b < len(x)]
    if not pauses or max(pauses)[0] < MIN_PAUSE_S * rate:
        return None
    length, _, b = max(pauses)
    return x[b - min(length, rate // 25) :]


def trim(x: np.ndarray, rate: int) -> np.ndarray:
    """Cuts the silence around the words, keeping a little so that soft consonants survive."""
    volume = loudness(x, rate)
    loud = np.flatnonzero(volume > 0.006 * volume.max())
    a, b = max(0, loud[0] - rate // 40), min(len(x), loud[-1] + rate // 30)
    x = x[a:b].copy()
    fade = rate // 200
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade * 3 :] *= np.linspace(1, 0, fade * 3)
    return x


def level(x: np.ndarray) -> np.ndarray:
    """Same loudness for every clip, measured where there is speech."""
    active = x[np.abs(x) > 0.05 * np.abs(x).max()]
    return x * min(TARGET_RMS / np.sqrt(np.mean(active**2)), PEAK / np.abs(x).max())


def speak(kokoro: Kokoro, phrase: str) -> tuple[np.ndarray, int]:
    for lead_in in LEAD_INS:
        audio, rate = kokoro.create(lead_in + phonemes(kokoro, phrase), voice=VOICE, speed=SPEED, is_phonemes=True)
        words = after_lead_in(np.asarray(audio, dtype=np.float64).ravel(), rate)
        if words is not None:
            return level(trim(words, rate)), rate
        print(f"{phrase!r}: no pause after {lead_in!r}")
    raise SystemExit(f"No pause found before {phrase!r}")


def main(phrases_file: str, models: str) -> None:
    phrases = json.loads(Path(phrases_file).read_text())
    kokoro = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
    pieces, index, at, rate = [], {}, 0, 24000
    for phrase in phrases:
        clip, rate = speak(kokoro, phrase)
        gap = np.zeros(round(GAP_S * rate))
        index[phrase] = [round((at + len(gap)) / rate, 3), round(len(clip) / rate, 3)]
        pieces += [gap, clip]
        at += len(gap) + len(clip)
    pieces.append(np.zeros(round(GAP_S * rate)))
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = (np.concatenate(pieces) * 32767).astype("<i2").tobytes()
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-",
         "-c:a", "libmp3lame", "-b:a", "48k", str(OUT / "voice.mp3")],
        input=pcm, check=True,
    )
    lines = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in index.items())
    (OUT / "voice.json").write_text("{\n" + lines + "\n}\n")
    print(f"{len(index)} phrases, {at / rate:.0f} s")


if __name__ == "__main__":
    main(*sys.argv[1:3])
