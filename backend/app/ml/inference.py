"""
Inference. Real generation loads the base model + trained LoRA adapter and
streams tokens as they're produced. A mock generator is used automatically
when the version was trained in mock mode (no real adapter on disk) so the
Run Model chat page works end-to-end without a GPU.
"""
import time
import random
from typing import Iterator

_MOCK_REPLIES = [
    "Based on the files you trained me on, here's what stands out: the entry point sets things up, then "
    "delegates to smaller, focused functions for the actual work.",
    "Good question. Looking at the patterns in your dataset, I'd keep this modular so it stays easy to test "
    "and reason about.",
    "That's covered in what I was trained on. Short version: favor explicit error handling over silent failures.",
    "Here's a breakdown of the relevant part: validation happens first, then the core logic runs, then results "
    "are returned in a consistent shape.",
]

# Cache of loaded (model, tokenizer, adapter_path) so repeated chats against
# the same version don't reload weights every request.
_model_cache: dict[str, tuple] = {}


def mock_stream(message: str) -> Iterator[str]:
    reply = random.choice(_MOCK_REPLIES)
    words = reply.split(" ")
    for w in words:
        time.sleep(0.03)
        yield w + " "


def _load(base_model: str, adapter_path: str):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    from peft import PeftModel

    cache_key = adapter_path
    if cache_key in _model_cache:
        return _model_cache[cache_key]

    tokenizer = AutoTokenizer.from_pretrained(adapter_path)
    base = AutoModelForCausalLM.from_pretrained(
        base_model, device_map="auto",
        torch_dtype=torch.bfloat16 if torch.cuda.is_available() else torch.float32,
    )
    model = PeftModel.from_pretrained(base, adapter_path)
    model.eval()

    _model_cache[cache_key] = (model, tokenizer)
    return model, tokenizer


def real_stream(base_model: str, adapter_path: str, message: str, max_new_tokens: int = 400) -> Iterator[str]:
    import torch
    from threading import Thread
    from transformers import TextIteratorStreamer

    model, tokenizer = _load(base_model, adapter_path)

    inputs = tokenizer(message, return_tensors="pt").to(model.device)
    streamer = TextIteratorStreamer(tokenizer, skip_prompt=True, skip_special_tokens=True)

    generation_kwargs = dict(
        **inputs, streamer=streamer, max_new_tokens=max_new_tokens,
        do_sample=True, temperature=0.7, top_p=0.9,
    )
    thread = Thread(target=model.generate, kwargs=generation_kwargs)
    thread.start()

    for token_text in streamer:
        yield token_text
    thread.join()
