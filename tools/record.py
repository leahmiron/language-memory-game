"""Records words with a computer voice: voice/<language>/<word>.mp3

    pip install supertonic
    python tools/record.py                 every word that has no recording yet
    python tools/record.py ko/bird 3       one word again, take number 3

Needs node (to read words.js) and ffmpeg. The voice is F3 of Supertonic 3, which is
downloaded once (400 MB). Each take of a word sounds a little different, so if one is
not clear, try another number.

say.json has the words that the voice reads wrongly as they are on the card: Russian with
the stress marked, Arabic with all its vowels, and a few words spelled as they sound.
Add every new Russian word of more than one syllable, and every new Arabic word.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from supertonic import TTS

ROOT = Path(__file__).resolve().parent.parent
LANGS = ["en", "fr", "es", "ru", "ko", "ar", "ja"]


def words():
    code = "require('./words.js'); console.log(JSON.stringify(globalThis.WORDS))"
    return json.loads(subprocess.run(["node", "-e", code], cwd=ROOT, capture_output=True, check=True).stdout)


SAY = json.loads((ROOT / "tools" / "say.json").read_text(encoding="utf-8"))


def written(word, lang):
    """The text to read: what say.json has for the word, or else what is on the card."""
    forms = word["forms"][lang]
    if word["id"] in SAY.get(lang, {}):
        return SAY[lang][word["id"]]
    # Kanji give a Japanese word its melody: rain and candy are both あめ.
    if lang == "ja" and re.fullmatch("[\u3041-\u309f]+", forms[0]):
        return next((f for f in forms[1:2] if re.search("[\u4e00-\u9fff]", f)), forms[0])
    return forms[0]


def finish(sound, rate):
    """Cuts the silence around the word and evens the loudness."""
    step = rate // 100
    power = np.array([np.mean(sound[i:i + step] ** 2) for i in range(0, len(sound) - step, step)])
    loud = np.where(np.sqrt(power) > max(np.sqrt(power.max()) * 0.02, 1e-3))[0]
    sound = sound[max(0, (loud[0] - 4) * step):(loud[-1] + 12) * step]
    sound = sound * 0.11 / np.sqrt(np.mean(power[power > power.max() * 0.05]))
    sound = sound * min(1, 0.89 / np.abs(sound).max())
    return np.concatenate([np.zeros(int(rate * 0.08)), sound, np.zeros(int(rate * 0.1))])


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    take = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    tts = TTS()
    voice = tts.get_voice_style("F3")
    for lang in LANGS:
        for word in words():
            name = f"{lang}/{word['id'].replace(' ', '-')}"
            file = ROOT / "voice" / f"{name}.mp3"
            if name != only if only else file.exists():
                continue
            np.random.seed(take)
            sound, _ = tts.synthesize(written(word, lang), voice_style=voice, lang=lang, speed=0.9)
            file.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(tts.sample_rate), "-ac", "1", "-i", "-", "-b:a", "64k", str(file)],
                input=finish(sound[0], tts.sample_rate).astype("float32").tobytes(), check=True)
            print(name)


main()
