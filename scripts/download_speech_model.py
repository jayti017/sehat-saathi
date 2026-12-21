from pathlib import Path

from huggingface_hub import snapshot_download


if __name__ == "__main__":
    destination = Path(__file__).resolve().parents[1] / "data" / "whisper-small"
    snapshot_download(
        "Systran/faster-whisper-small",
        local_dir=str(destination),
        allow_patterns=["config.json", "model.bin", "tokenizer.json", "vocabulary.*", "preprocessor_config.json"],
    )
    print("Local speech transcription model is ready.")
