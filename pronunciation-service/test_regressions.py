"""Kiểm thử offline; không tải model, không gọi provider hoặc dùng bản ghi cá nhân."""
import ast
import asyncio
import __future__
from pathlib import Path
from types import SimpleNamespace
import unittest
from time import perf_counter, sleep

class AssessmentTranscriptTest(unittest.TestCase):
    def assess(self, reference="hello world", check_event_loop=False):
        # Nạp đúng endpoint từ AST để thay model bằng fixture, không import torch.
        source = ast.parse(Path(__file__).with_name("app.py").read_text(encoding="utf-8"))
        endpoint = next(node for node in source.body if isinstance(node, ast.AsyncFunctionDef) and node.name == "assess")
        endpoint.decorator_list = []
        assessment = next(node for node in source.body if isinstance(node, ast.FunctionDef) and node.name == "assess_recording")
        def recognize(audio):
            if check_event_loop:
                sleep(0.25)
            return "hello"

        namespace = {
            "run_in_threadpool": asyncio.to_thread,
            "File": lambda *args: None, "Form": lambda value: value,
            "read_wav_mono_16k": lambda raw: ([1], 1),
            "np": SimpleNamespace(max=max, abs=lambda x: x, mean=lambda x: sum(x) / len(x)),
            "recognize_phonemes": recognize,
            "normalize_ipa_chars": list,
            "tokenize_words": str.split,
            "word_to_ipa_chars": list,
            "align_phonemes": lambda expected, actual: [1] * 5 + [0] * 5,
            "compute_fluency_and_stress": lambda audio, words: (80, [1, 1]),
            "FUNCTION_WORDS": set(),
        }
        exec(compile(ast.Module(body=[endpoint, assessment], type_ignores=[]), "app.py", "exec",
                     flags=__future__.annotations.compiler_flag), namespace)

        async def read():
            return b"synthetic"
        async def run():
            namespace["assessment_slot"] = asyncio.Lock()
            task = asyncio.create_task(namespace["assess"](SimpleNamespace(read=read), reference, "en-US"))
            if check_event_loop:
                start = perf_counter()
                await asyncio.sleep(0.01)
                self.assertFalse(task.done())
                self.assertLess(perf_counter() - start, 0.2)
            return await task

        return asyncio.run(run())

    def test_omitted_word_is_not_inserted_into_recognized_text(self):
        result = self.assess()
        self.assertEqual("", result["recognizedText"])
        self.assertEqual("Omission", result["words"][1]["errorType"])

    def test_missing_asr_does_not_present_reference_as_recognition(self):
        self.assertEqual("", self.assess()["recognizedText"])

    def test_missing_asr_for_free_speech_does_not_present_phonemes_as_recognition(self):
        self.assertEqual({"recognizedText": "", "words": []}, self.assess(reference=""))

    def test_slow_model_does_not_block_the_event_loop(self):
        self.assertEqual("", self.assess(check_event_loop=True)["recognizedText"])


if __name__ == "__main__":
    unittest.main()
