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


def word_to_ipa_chars(word: str) -> list[str]:
    raw_ipa = ipa.convert(word.lower()).replace("*", "").replace("ˈ", "").replace("ˌ", "").strip()
    chars = [c for c in raw_ipa if not c.isspace()]
    if not chars:
        chars = list(word.lower())
    return chars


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
        return 60.0, [0.5] * len(words)

    frame_len = int(0.025 * TARGET_SR)
    hop = int(0.010 * TARGET_SR)
    rms_frames = []
    for start in range(0, max(1, len(audio) - frame_len), hop):
        chunk = audio[start:start + frame_len]
        rms_frames.append(float(np.sqrt(np.mean(chunk * chunk) + 1e-12)))
    rms = np.array(rms_frames, dtype=np.float32)

    threshold = max(0.02, float(np.percentile(rms, 30)) * 1.5)
    speech_ratio = float(np.mean(rms > threshold))
    fluency = min(98.0, max(45.0, 55.0 + speech_ratio * 45.0))

    # Split active energy across words proportionally
    n = len(words)
    segments = np.array_split(rms, n)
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
    rec_chars = [c for c in recognized_ipa if not c.isspace()]
    if not rec_chars:
        return {"recognizedText": "", "words": []}

    ref_words = tokenize_words(reference)
    if not ref_words:
        transcribed = transcribe_with_groq(raw)
        if transcribed:
            reference = transcribed
            ref_words = tokenize_words(reference)
    if not ref_words:
        return {"recognizedText": recognized_ipa, "words": []}

    expected_per_word = [word_to_ipa_chars(w) for w in ref_words]
    flat_expected: list[str] = []
    word_spans: list[tuple[int, int]] = []
    for chars in expected_per_word:
        start = len(flat_expected)
        flat_expected.extend(chars)
        word_spans.append((start, len(flat_expected)))

    matcher = SequenceMatcher(None, flat_expected, rec_chars, autojunk=False)
    matched_indices = set()
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for idx in range(i1, i2):
                matched_indices.add(idx)

    fluency_score, rel_energies = compute_fluency_and_stress(audio, ref_words)
    total_ms = int(duration_sec * 1000)
    step_ms = max(1, total_ms // max(1, len(ref_words)))

    word_results = []
    spoken_count = 0
    word_acc_list = []

    for idx, word in enumerate(ref_words):
        start_i, end_i = word_spans[idx]
        expected_chars = expected_per_word[idx]
        hits = sum(1 for pos in range(start_i, end_i) if pos in matched_indices)
        ratio = hits / max(1, len(expected_chars))
        # Scale ratio to realistic 0-100 pronunciation accuracy
        acc = round(min(100.0, max(15.0, ratio * 100.0)), 2)

        is_function = word.lower() in FUNCTION_WORDS
        rel_e = rel_energies[idx] if idx < len(rel_energies) else 1.0

        if acc < 35.0:
            error_type = "Omission"
        elif acc < 68.0:
            error_type = "Mispronunciation"
        elif not is_function and rel_e < 0.65 and len(ref_words) >= 3:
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
            p_hit = (start_i + p_idx) in matched_indices
            phonemes.append({
                "expectedIpa": ch,
                "accuracy": 92.0 if p_hit else 45.0,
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
