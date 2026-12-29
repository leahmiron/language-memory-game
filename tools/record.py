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


LOUD = -12  # dB, the loudness of every word
PEAK = 0.8  # the strongest moment. 1 is the most a file can hold, and mp3 adds a little


def strength(sound, rate):
    """The power of each hundredth of a second."""
    step = rate // 100
    return np.array([np.mean(sound[i:i + step] ** 2) for i in range(0, len(sound) - step, step)])


def loudness(sound, rate):
    """How loud the word sounds, in dB. The ear hears high sounds better (close to ITU-R BS.1770)."""
    size = 2 * len(sound)
    freq = np.maximum(np.fft.rfftfreq(size, 1 / rate), 1)
    ear = (1 + 0.585 / (1 + (1500 / freq) ** 2)) / np.sqrt(1 + (38 / freq) ** 4)
    heard = np.fft.irfft(np.fft.rfft(sound, size) * ear, size)[:len(sound)]
    power = np.convolve(strength(heard, rate), np.ones(5) / 5, "valid")
    return 10 * np.log10(np.mean(power[power > power.max() * 0.1])) - 0.69


def limited(sound, rate):
    """Turns down only the moments that are over PEAK, slowly enough not to distort the voice."""
    reach = rate * 6 // 1000
    gain = np.pad(np.minimum(1, PEAK / np.maximum(np.abs(sound), 1e-9)), 2 * reach, constant_values=1)
    lowest = np.lib.stride_tricks.sliding_window_view(gain, 2 * reach + 1).min(axis=1)
    bell = np.hanning(2 * reach + 3)[1:-1]
    return sound * np.convolve(lowest, bell / bell.sum(), "valid")


def finish(sound, rate):
    """Cuts the silence around the word, and makes it loud: the speakers of a Chromebook are weak.

    Do not make the voice clearer by changing its low and high sounds: a t then sounds almost like a d.
    """
    step, power = rate // 100, strength(sound, rate)
    heard = np.where(np.sqrt(power) > max(np.sqrt(power.max()) * 0.02, 1e-3))[0]
    sound = sound[max(0, (heard[0] - 4) * step):(heard[-1] + 12) * step]
    most = 4 * PEAK / np.abs(sound).max()  # more than this and the voice would sound squeezed
    gain = 1
    for _ in range(5):
        gain = min(most, gain * 10 ** ((LOUD - loudness(limited(gain * sound, rate), rate)) / 20))
    return np.concatenate([np.zeros(int(rate * 0.08)), limited(gain * sound, rate), np.zeros(int(rate * 0.1))])


def save(sound, rate, file):
    file.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-b:a", "96k", str(file)],
        input=finish(sound, rate).astype("float32").tobytes(), check=True)


def main():
    from supertonic import TTS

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
            save(sound[0], tts.sample_rate, file)
            print(name)


if __name__ == "__main__":
    main()
