import json
import re
from collections import Counter
from pathlib import Path
from typing import Dict, Iterable, List, Optional

# Normalisasi singkatan & slang pendaki Indonesia (domain-specific, tanpa pretrained tokenizer)
ABBREVIATION_MAP: Dict[str, str] = {
    "sb": "sleeping bag",
    "tp": "trekking pole",
    "hl": "headlamp",
    "rc": "rain cover",
    "pb": "powerbank",
    "fly": "flysheet",
    "2p": "2 orang",
    "3p": "3 orang",
    "4p": "4 orang",
    "5p": "5 orang",
    "6p": "6 orang",
    "3-4p": "3 4 orang",
    "4-5p": "4 5 orang",
    "keril": "carrier",
    "carir": "carrier",
    "carier": "carrier",
    "caryer": "carrier",
    "hydropak": "hydropack",
    "daypak": "daypack",
    "tnda": "tenda",
    "septu": "sepatu",
    "treking": "trekking",
    "hikng": "hiking",
    "campng": "camping",
    "kompr": "kompor",
    "matrs": "matras",
    "org": "orang",
    "hr": "hari",
    "ltr": "liter",
    "lt": "liter",
    "uk": "ukuran",
    "bbq": "grill pan bakar daging",
    "tektok": "tektok day hike 1 hari ringan",
    "summit": "summit attack puncak",
    "telor": "telur telor",
}

PAD_TOKEN = "<PAD>"
UNK_TOKEN = "<UNK>"
PAD_ID = 0
UNK_ID = 1


def normalize_indonesian_text(text: str) -> str:
    """Lowercase, expand outdoor abbreviations, clean punctuation, collapse spaces."""
    if not text:
        return ""
    s = str(text).lower().strip()
    # Pertahankan pola kapasitas seperti 3-4p atau 4-5p sebelum pembersihan tanda baca
    s = re.sub(r"\b3\s*-\s*4\s*p\b", " 3 4 orang ", s)
    s = re.sub(r"\b4\s*-\s*5\s*p\b", " 4 5 orang ", s)
    s = re.sub(r"\b([2-6])\s*p\b", r" \1 orang ", s)
    # Ekspansi liter seperti 45l / 60l -> 45 liter / 60 liter
    s = re.sub(r"\b(\d{2})\s*l\b", r" \1 liter ", s)
    # Bersihkan tanda baca selain huruf & angka
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    tokens = s.split()

    expanded: List[str] = []
    for tok in tokens:
        if tok in ABBREVIATION_MAP:
            expanded.extend(ABBREVIATION_MAP[tok].split())
        else:
            expanded.append(tok)

    # Jika konteks "tektok" hadir, ganti kata generik "alat" -> "perlengkapan" agar tidak bias ke Alat Masak
    if "tektok" in expanded:
        expanded = ["perlengkapan" if t == "alat" else t for t in expanded]

    return " ".join(expanded)


def tokenize_words_and_subwords(
    text: str,
    include_char_ngrams: bool = True,
    ngram_n: int = 3,
    max_ngrams_per_word: int = 8,
) -> List[str]:
    """Produce word-level tokens + character n-gram subword tokens from scratch."""
    norm = normalize_indonesian_text(text)
    if not norm:
        return []
    words = norm.split()
    tokens: List[str] = []
    for w in words:
        tokens.append(w)
        if include_char_ngrams and len(w) >= ngram_n:
            padded = f"^{w}$"
            grams = [f"c{ngram_n}:{padded[i:i+ngram_n]}" for i in range(len(padded) - ngram_n + 1)]
            tokens.extend(grams[:max_ngrams_per_word])
    return tokens


class CustomVocab:
    """Domain vocabulary built 100% from scratch (no pretrained tokenizer)."""

    def __init__(self, token_to_id: Optional[Dict[str, int]] = None) -> None:
        if token_to_id is not None:
            self.token_to_id = dict(token_to_id)
        else:
            self.token_to_id = {PAD_TOKEN: PAD_ID, UNK_TOKEN: UNK_ID}
        self.id_to_token = {v: k for k, v in self.token_to_id.items()}

    def __len__(self) -> int:
        return len(self.token_to_id)

    @classmethod
    def build_from_texts(
        cls,
        texts: Iterable[str],
        min_word_freq: int = 1,
        min_subword_freq: int = 2,
        max_vocab_size: int = 12000,
    ) -> "CustomVocab":
        word_counts: Counter = Counter()
        subword_counts: Counter = Counter()

        for text in texts:
            for tok in tokenize_words_and_subwords(text, include_char_ngrams=True):
                if tok.startswith("c3:"):
                    subword_counts[tok] += 1
                else:
                    word_counts[tok] += 1

        vocab = cls()
        # Masukkan semua word token dulu, lalu char 3-gram subwords
        for tok, cnt in sorted(word_counts.items(), key=lambda kv: (-kv[1], kv[0])):
            if cnt >= min_word_freq and tok not in vocab.token_to_id and len(vocab.token_to_id) < max_vocab_size:
                vocab.token_to_id[tok] = len(vocab.token_to_id)

        for tok, cnt in sorted(subword_counts.items(), key=lambda kv: (-kv[1], kv[0])):
            if cnt >= min_subword_freq and tok not in vocab.token_to_id and len(vocab.token_to_id) < max_vocab_size:
                vocab.token_to_id[tok] = len(vocab.token_to_id)

        vocab.id_to_token = {v: k for k, v in vocab.token_to_id.items()}
        return vocab

    def encode(self, text: str, max_len: int = 64) -> List[int]:
        toks = tokenize_words_and_subwords(text, include_char_ngrams=True)
        ids = [self.token_to_id.get(t, UNK_ID) for t in toks[:max_len]]
        if not ids:
            ids = [UNK_ID]
        if len(ids) < max_len:
            ids.extend([PAD_ID] * (max_len - len(ids)))
        return ids

    def save(self, path: str | Path) -> None:
        p = Path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "pad_token": PAD_TOKEN,
            "unk_token": UNK_TOKEN,
            "vocab_size": len(self.token_to_id),
            "token_to_id": self.token_to_id,
        }
        with open(p, "w", encoding="utf-8", newline="\n") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

    @classmethod
    def load(cls, path: str | Path) -> "CustomVocab":
        with open(path, encoding="utf-8") as f:
            payload = json.load(f)
        return cls(payload["token_to_id"])
