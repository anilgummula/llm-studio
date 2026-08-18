"""
Training pipeline.

run_mock_training()  — fast simulated loop for dev machines without a GPU.
                        Never touches disk beyond the caller's on_progress callback.

run_qlora_training()  — real 4-bit QLoRA fine-tune using transformers + peft
                        + bitsandbytes. Only import the heavy ML stack lazily,
                        inside this function, so the API server and a mock-only
                        worker don't need torch/transformers installed at all.
"""
import random
import time
from typing import Callable

ProgressCB = Callable[[int, int, int, float, int], None]
# on_progress(current_epoch, current_step, total_steps, loss, gpu_pct)


def run_mock_training(epochs: int, dataset_chunks: int, on_progress: ProgressCB, cancel_check: Callable[[], bool]):
    """
    Simulates a realistic-looking training curve without a GPU:
    decaying loss, incrementing steps/epochs, jittered GPU utilization.
    """
    steps_per_epoch = max(20, dataset_chunks * 4)
    total_steps = steps_per_epoch * epochs
    loss = 2.1

    step = 0
    for epoch in range(1, epochs + 1):
        for _ in range(steps_per_epoch):
            if cancel_check():
                return
            step += 1
            loss = max(0.30, loss - random.uniform(0.0005, 0.004))
            gpu_pct = random.randint(55, 92)
            on_progress(epoch, step, total_steps, round(loss, 4), gpu_pct)
            time.sleep(0.05)


def run_qlora_training(
    base_model: str,
    dataset_chunks: list[str],
    output_dir: str,
    epochs: int,
    learning_rate: float,
    batch_size: int,
    max_sequence_length: int,
    on_progress: ProgressCB,
    cancel_check: Callable[[], bool],
) -> str:
    """
    Real 4-bit QLoRA fine-tune. Requires a CUDA GPU and the ML extras in
    requirements-gpu.txt. Saves the trained LoRA adapter to `output_dir`
    and returns that path.
    """
    import torch
    from datasets import Dataset
    from transformers import (
        AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig,
        TrainingArguments, Trainer, TrainerCallback, DataCollatorForLanguageModeling,
    )
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training

    if not torch.cuda.is_available():
        raise RuntimeError("USE_MOCK_TRAINING is false but no CUDA GPU was detected.")

    if not dataset_chunks:
        raise RuntimeError("Dataset produced no trainable text — check the uploaded files.")

    tokenizer = AutoTokenizer.from_pretrained(base_model)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_use_double_quant=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16,
    )
    model = AutoModelForCausalLM.from_pretrained(
        base_model, quantization_config=bnb_config, device_map="auto",
    )
    model = prepare_model_for_kbit_training(model)

    lora_config = LoraConfig(
        r=16, lora_alpha=32, lora_dropout=0.05, bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    )
    model = get_peft_model(model, lora_config)

    def tokenize(batch):
        out = tokenizer(
            batch["text"], truncation=True, max_length=max_sequence_length, padding="max_length",
        )
        out["labels"] = out["input_ids"].copy()
        return out

    raw_ds = Dataset.from_dict({"text": dataset_chunks})
    tokenized_ds = raw_ds.map(tokenize, batched=True, remove_columns=["text"])

    total_steps = max(1, (len(tokenized_ds) // batch_size) * epochs)

    class ProgressCallback(TrainerCallback):
        def on_step_end(self, args, state, control, **kwargs):
            if cancel_check():
                control.should_training_stop = True
                return control
            loss = state.log_history[-1].get("loss") if state.log_history else None
            epoch = int(state.epoch) + 1 if state.epoch else 1
            gpu_pct = int(torch.cuda.utilization()) if hasattr(torch.cuda, "utilization") else 80
            on_progress(min(epoch, epochs), state.global_step, total_steps, loss or 0.0, gpu_pct)
            return control

    args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=epochs,
        per_device_train_batch_size=batch_size,
        learning_rate=learning_rate,
        logging_steps=1,
        save_strategy="no",
        report_to=[],
        bf16=True,
    )

    trainer = Trainer(
        model=model,
        args=args,
        train_dataset=tokenized_ds,
        data_collator=DataCollatorForLanguageModeling(tokenizer, mlm=False),
        callbacks=[ProgressCallback()],
    )

    trainer.train()

    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)
    return output_dir
