"""Writes ja-readings.js: how common Japanese words with kanji are read.

The recognizer writes what it heard as some real word, so match.js needs the
reading to compare the sound. Run it again only to change which words are listed:

    pip install mecab-python3 ipadic wordfreq
    python tools/ja-readings.py > ja-readings.js
"""
import re
import ipadic
import MeCab
import wordfreq

MIN_FREQUENCY = 3.6  # Zipf scale: about 4 uses in a million words
MAX_BEATS = 5        # longer than this never sounds like a word in the game

tagger = MeCab.Tagger(ipadic.MECAB_ARGS)


def reading(line):
    fields = line.split("\t")[1].split(",")
    return fields[7] if len(fields) > 7 else "*"


def readings(word):
    """Every reading of the whole word, or of its parts if it is not in the dictionary."""
    whole, parts = [], None
    for guess in tagger.parseNBest(8, word).split("EOS\n"):
        lines = [x for x in guess.split("\n") if "\t" in x]
        kana = "".join(map(reading, lines))
        if not lines or "*" in kana:
            continue
        parts = parts or kana
        if len(lines) == 1:
            whole.append(kana)
    return whole or [parts] if parts else []


def hiragana(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


table = {}
for word in wordfreq.get_frequency_dict("ja", "best"):
    if (re.fullmatch(r"[぀-ヿ一-鿿々]+", word) and re.search(r"[一-鿿々]", word)
            and wordfreq.zipf_frequency(word, "ja", "best") >= MIN_FREQUENCY):
        for kana in dict.fromkeys(map(hiragana, readings(word))):
            if len(re.sub("[ゃゅょっー]", "", kana)) <= MAX_BEATS:
                table.setdefault(kana, []).append(word)

print("// Made by tools/ja-readings.py. Each line: a reading, then the words that are read that way.")
print("// Readings: IPADIC (licenses/ipadic.txt). Choice of common words: wordfreq by Robyn Speer.")
print("(typeof window === \"undefined\" ? globalThis : window).JA_READINGS = `")
print("\n".join(k + " " + " ".join(v) for k, v in sorted(table.items())))
print("`;")
