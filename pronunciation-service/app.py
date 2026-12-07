import io
import os
import re
import wave
from difflib import SequenceMatcher
from typing import Any

import eng_to_ipa as ipa
import numpy as np
import requests
import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from scipy.signal import resample_poly
from transformers import AutoProcessor, AutoModelForCTC

MODEL_ID = os.getenv("PHONEME_MODEL_ID", "vitouphy/wav2vec2-xls-r-300m-phoneme")
TARGET_SR = 16000


def load_groq_key() -> str:
    if os.getenv("GROQ_API_KEY"):
        return os.getenv("GROQ_API_KEY", "").strip()
    env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                if line.startswith("GROQ_API_KEY="):
                    return line.split("=", 1)[1].strip()
    return ""


def transcribe_with_groq(raw_wav: bytes) -> str:
    api_key = load_groq_key()
    if not api_key:
        return ""
    try:
        resp = requests.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {api_key}"},
            data={"model": "whisper-large-v3-turbo", "language": "en", "response_format": "json"},
            files={"file": ("recording.wav", raw_wav, "audio/wav")},
            timeout=20,
        )
        if resp.ok:
            return (resp.json().get("text") or "").strip()
    except Exception:
        pass
    return ""

FUNCTION_WORDS = {
    "a", "an", "the", "to", "in", "on", "at", "of", "for", "from", "by", "with",
    "is", "am", "are", "was", "were", "be", "been", "being", "do", "does", "did",
    "have", "has", "had", "i", "you", "he", "she", "it", "we", "they", "me", "him",
    "her", "us", "them", "my", "your", "his", "its", "our", "their", "and", "but",
    "or", "so", "if", "that", "this", "as",
}

app = FastAPI(title="Local Pronunciation & Prosody Service")

_processor = None
_model = None


def get_model():
    global _processor, _model
    if _processor is None or _model is None:
        _processor = AutoProcessor.from_pretrained(MODEL_ID)
        _model = AutoModelForCTC.from_pretrained(MODEL_ID)
        _model.eval()
    return _processor, _model


def read_wav_mono_16k(raw: bytes) -> tuple[np.ndarray, float]:
    with wave.open(io.BytesIO(raw), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sr = wf.getframerate()
        frames = wf.readframes(wf.getnframes())

    if sampwidth == 2:
        audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        audio = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError("Unsupported WAV sample width")

    if channels > 1:
        audio = audio.reshape(-1, channels).mean(axis=1)

    if len(audio) == 0:
        return np.zeros(0, dtype=np.float32), 0.0

    duration_sec = len(audio) / float(sr)
    if sr != TARGET_SR:
        from math import gcd
        g = gcd(sr, TARGET_SR)
        audio = resample_poly(audio, TARGET_SR // g, sr // g).astype(np.float32)

    peak = np.max(np.abs(audio))
    if peak > 1e-6:
        audio = audio / max(peak, 0.1)
    return audio, duration_sec


def tokenize_words(text: str) -> list[str]:
    return re.findall(r"[A-Za-z']+", text or "")


# Map IPA variants (eng_to_ipa vs wav2vec2-xls-r-300m-phoneme) to canonical symbols
IPA_CHAR_MAP = {
    "ɡ": "g",
    "ɹ": "r",
    "ɾ": "t",
    "ʔ": "t",
    "ɫ": "l",
    "ʍ": "w",
    "ʝ": "j",
    "ɒ": "ɑ",
    "ɜ": "ə",
    "ʌ": "ə",
}

# Phoneme similarity groups: phonemes in the same group get partial credit (0.75)
PHONEME_GROUPS = [
    {"i", "ɪ", "y"},
    {"u", "ʊ"},
    {"e", "ɛ", "æ"},
    {"ɑ", "ɔ", "o", "a"},
    {"ə", "ɜ", "ʌ"},
    {"t", "d", "ɾ"},
    {"p", "b"},
    {"k", "g"},
    {"f", "v"},
    {"θ", "ð", "s", "z"},
    {"ʃ", "ʒ"},
    {"n", "ŋ", "m"},
]

_GROUP_LOOKUP: dict[str, int] = {}
for _gid, _grp in enumerate(PHONEME_GROUPS):
    for _ch in _grp:
        _GROUP_LOOKUP[_ch] = _gid


def normalize_ipa_chars(raw_ipa: str) -> list[str]:
    cleaned = (
        raw_ipa.replace("*", "")
        .replace("ˈ", "")
        .replace("ˌ", "")
        .replace("ː", "")
        .replace("ʰ", "")
        .replace("ʲ", "")
        .replace("ʷ", "")
        .replace("͡", "")
        .replace("ɚ", "ər")
        .replace("ɝ", "ər")
    )
    out: list[str] = []
    for ch in cleaned:
        if ch.isspace():
            continue
        out.append(IPA_CHAR_MAP.get(ch, ch))
    return out


def word_to_ipa_chars(word: str) -> list[str]:
    raw_ipa = ipa.convert(word.lower()).strip()
    chars = normalize_ipa_chars(raw_ipa)
    if not chars:
        chars = list(word.lower())
    return chars


def phoneme_similarity(a: str, b: str) -> float:
    if a == b:
        return 1.0
    ga = _GROUP_LOOKUP.get(a)
    gb = _GROUP_LOOKUP.get(b)
    if ga is not None and ga == gb:
        return 0.75
    return 0.0


def align_phonemes(expected: list[str], actual: list[str]) -> list[float]:
    """Needleman-Wunsch alignment returning a [0..1] match score per expected phoneme."""
    n, m = len(expected), len(actual)
    if n == 0:
        return []
    if m == 0:
        return [0.0] * n

    gap = -0.35
    dp = [[0.0] * (m + 1) for _ in range(n + 1)]
    back = [[0] * (m + 1) for _ in range(n + 1)]  # 1: diag, 2: up (del expected), 3: left (ins actual)

    for i in range(1, n + 1):
        dp[i][0] = i * gap
        back[i][0] = 2
    for j in range(1, m + 1):
        dp[0][j] = j * gap
        back[0][j] = 3

    for i in range(1, n + 1):
        ei = expected[i - 1]
        for j in range(1, m + 1):
            sim = phoneme_similarity(ei, actual[j - 1])
            sub_score = 1.0 if sim == 1.0 else (0.55 if sim > 0.0 else -0.6)
            diag = dp[i - 1][j - 1] + sub_score
            up = dp[i - 1][j] + gap
            left = dp[i][j - 1] + gap
            if diag >= up and diag >= left:
                dp[i][j] = diag
                back[i][j] = 1
            elif up >= left:
                dp[i][j] = up
                back[i][j] = 2
            else:
                dp[i][j] = left
                back[i][j] = 3

    scores = [0.0] * n
    i, j = n, m
    while i > 0 or j > 0:
        move = back[i][j]
        if move == 1 and i > 0 and j > 0:
            scores[i - 1] = phoneme_similarity(expected[i - 1], actual[j - 1])
            i -= 1
            j -= 1
        elif move == 2 and i > 0:
            scores[i - 1] = 0.0
            i -= 1
        else:
            j -= 1
    return scores


def match_transcript_words(ref_words: list[str], transcript: str) -> set[int]:
    """Return indices of ref_words that were clearly recognized in ASR transcript."""
    hyp_words = [w.lower() for w in tokenize_words(transcript)]
    if not hyp_words:
        return set()
    ref_lower = [w.lower() for w in ref_words]
    matcher = SequenceMatcher(None, ref_lower, hyp_words, autojunk=False)
    matched: set[int] = set()
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for idx in range(i1, i2):
                matched.add(idx)
    return matched


def recognize_phonemes(audio: np.ndarray) -> str:
    processor, model = get_model()
    inputs = processor(audio, sampling_rate=TARGET_SR, return_tensors="pt", padding=True)
    with torch.no_grad():
        logits = model(inputs.input_values).logits
    pred_ids = torch.argmax(logits, dim=-1)
    transcription = processor.batch_decode(pred_ids)[0]
    return transcription.strip()


def compute_fluency_and_stress(audio: np.ndarray, words: list[str]) -> tuple[float, list[float]]:
    if len(audio) < TARGET_SR * 0.2 or not words:
        return 60.0, [1.0] * len(words)

    frame_len = int(0.025 * TARGET_SR)
    hop = int(0.010 * TARGET_SR)
    rms_frames = []
    for start in range(0, max(1, len(audio) - frame_len), hop):
        chunk = audio[start:start + frame_len]
        rms_frames.append(float(np.sqrt(np.mean(chunk * chunk) + 1e-12)))
    rms = np.array(rms_frames, dtype=np.float32)
    if len(rms) == 0:
        return 60.0, [1.0] * len(words)

    # Trim leading/trailing silence before computing speech ratio & per-word energy
    silence_gate = max(0.015, float(np.max(rms)) * 0.08)
    active_idx = np.where(rms > silence_gate)[0]
    active_rms = rms[active_idx[0]:active_idx[-1] + 1] if len(active_idx) > 0 else rms

    threshold = max(0.015, float(np.max(active_rms)) * 0.12)
    speech_ratio = float(np.mean(active_rms > threshold))
    fluency = min(98.0, max(50.0, 58.0 + speech_ratio * 42.0))

    n = len(words)
    segments = np.array_split(active_rms, n)
    word_energies = [float(np.mean(seg)) if len(seg) else 0.0 for seg in segments]
    mean_energy = float(np.mean(word_energies)) + 1e-6
    rel_energies = [e / mean_energy for e in word_energies]
    return round(fluency, 2), rel_energies


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL_ID}


@app.post("/assess")
async def assess(
    file: UploadFile = File(...),
    reference: str = Form(""),
    locale: str = Form("en-US"),
) -> dict[str, Any]:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio file")

    try:
        audio, duration_sec = read_wav_mono_16k(raw)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid WAV: {exc}") from exc

    if duration_sec < 0.15 or float(np.max(np.abs(audio))) < 0.005:
        return {"recognizedText": "", "words": []}

    recognized_ipa = recognize_phonemes(audio)
    rec_chars = normalize_ipa_chars(recognized_ipa)
    if not rec_chars:
        return {"recognizedText": "", "words": []}

    transcribed = transcribe_with_groq(raw)
    ref_words = tokenize_words(reference)
    if not ref_words and transcribed:
        reference = transcribed
        ref_words = tokenize_words(reference)
    if not ref_words:
        return {"recognizedText": recognized_ipa, "words": []}

    asr_matched = match_transcript_words(ref_words, transcribed) if transcribed else set()

    expected_per_word = [word_to_ipa_chars(w) for w in ref_words]
    flat_expected: list[str] = []
    word_spans: list[tuple[int, int]] = []
    for chars in expected_per_word:
        start = len(flat_expected)
        flat_expected.extend(chars)
        word_spans.append((start, len(flat_expected)))

    phoneme_scores = align_phonemes(flat_expected, rec_chars)

    fluency_score, rel_energies = compute_fluency_and_stress(audio, ref_words)
    total_ms = int(duration_sec * 1000)
    step_ms = max(1, total_ms // max(1, len(ref_words)))

    word_results = []
    spoken_count = 0
    word_acc_list = []

    for idx, word in enumerate(ref_words):
        start_i, end_i = word_spans[idx]
        expected_chars = expected_per_word[idx]
        w_scores = phoneme_scores[start_i:end_i]
        ratio = sum(w_scores) / max(1, len(expected_chars))

        # If Whisper ASR clearly recognized this word, protect against strict IPA symbol drift
        in_asr = idx in asr_matched
        if in_asr:
            if len(expected_chars) <= 2:
                ratio = max(ratio, 0.78)
            elif ratio >= 0.25:
                ratio = max(ratio, 0.72)

        acc = round(min(100.0, max(15.0, ratio * 100.0)), 2)

        is_function = word.lower() in FUNCTION_WORDS
        rel_e = rel_energies[idx] if idx < len(rel_energies) else 1.0

        if acc < 30.0 and not in_asr:
            error_type = "Omission"
        elif acc < 55.0:
            error_type = "Mispronunciation"
        elif not is_function and rel_e < 0.45 and len(ref_words) >= 3:
            # Content word spoken too weakly -> needs stress
            error_type = "MONOTONE"
        else:
            error_type = "None"
            spoken_count += 1

        if error_type in ("Mispronunciation", "MONOTONE"):
            spoken_count += 1

        word_acc_list.append(acc)
        phonemes = []
        for p_idx, ch in enumerate(expected_chars):
            p_sim = w_scores[p_idx] if p_idx < len(w_scores) else 0.0
            if in_asr and p_sim == 0.0:
                p_sim = 0.65
            phonemes.append({
                "expectedIpa": ch,
                "accuracy": round(max(45.0, p_sim * 95.0), 1),
                "offsetMs": idx * step_ms,
                "endMs": (idx + 1) * step_ms,
            })

        word_results.append({
            "word": word,
            "accuracyScore": None if error_type == "Omission" else acc,
            "errorType": error_type,
            "offsetMs": None if error_type == "Omission" else idx * step_ms,
            "endMs": None if error_type == "Omission" else (idx + 1) * step_ms,
            "phonemes": phonemes if error_type != "Omission" else [],
        })

    if spoken_count == 0:
        return {"recognizedText": "", "words": []}

    accuracy_score = round(float(np.mean(word_acc_list)), 2)
    completeness_score = round(100.0 * spoken_count / len(ref_words), 2)
    pron_score = round(0.55 * accuracy_score + 0.25 * fluency_score + 0.20 * completeness_score, 2)

    return {
        "recognizedText": reference.strip(),
        "pronScore": pron_score,
        "accuracyScore": accuracy_score,
        "fluencyScore": fluency_score,
        "completenessScore": completeness_score,
        "words": word_results,
    }
