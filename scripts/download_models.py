from __future__ import annotations

import argparse
from pathlib import Path

from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parents[1]
REPO_ID = "hitmanonholiday/openmed-medical-imaging-models"
FILES = {
    # The public model repo stores these paths with literal Windows separators.
    "pneumonia": (r"resnet50_pneumonia_full\pytorch_model.bin", "resnet50_pneumonia_full/best_resnet50_pneumonia_full_trained.pth"),
    "tuberculosis": (r"resnet50_tb_full\pytorch_model.bin", "resnet50_tb_full/best_resnet50_tb_full_trained.pth"),
    "brain_tumor": (r"resnet50_brain_tumor_full\pytorch_model.bin", "resnet50_brain_tumor_full/best_resnet50_brain_tumor_full_trained.pth"),
}

parser = argparse.ArgumentParser(description="Download Sehat Saathi research checkpoints from the referenced Hugging Face repository.")
parser.add_argument("--model", choices=["all", *FILES], default="all")
args = parser.parse_args()

for key in (FILES if args.model == "all" else [args.model]):
    source, target = FILES[key]
    output = ROOT / "checkpoints" / Path(target).parent / Path(target).name
    output.parent.mkdir(parents=True, exist_ok=True)
    cached = hf_hub_download(repo_id=REPO_ID, filename=source)
    output.write_bytes(Path(cached).read_bytes())
    print(f"Saved {key} research checkpoint: {output.relative_to(ROOT)}")
