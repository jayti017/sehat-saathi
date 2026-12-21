"""Experimental image type screening. This is not a clinical modality validator."""
from threading import Lock

import torch
from transformers import CLIPModel, CLIPProcessor

MODEL_ID = "openai/clip-vit-base-patch32"
_lock = Lock()
_model = None
_processor = None

PROMPTS = [
    "a frontal chest radiograph x-ray showing the lungs and ribs",
    "an MRI scan slice of the human brain showing the head and brain tissue",
    "a medical CT scan of the head",
    "a photograph, illustration, document, or other non medical image",
    "a radiograph of a body part other than the chest",
]


def screen_image(image, expected: str) -> dict:
    global _model, _processor
    # Serialize access to the shared model during loading and inference.
    with _lock:
        if _model is None:
            _processor = CLIPProcessor.from_pretrained(MODEL_ID, local_files_only=True)
            _model = CLIPModel.from_pretrained(MODEL_ID, local_files_only=True).eval()
        inputs = _processor(text=PROMPTS, images=image, return_tensors="pt", padding=True)
        with torch.inference_mode():
            logits = _model(**inputs).logits_per_image[0]
            scores = logits.softmax(dim=0)
        index = int(scores.argmax().item())
        expected_index = {"chest_xray": 0, "brain_mri": 1}[expected]
        # The margin is a heuristic, not a calibrated probability.
        gap = float(logits[expected_index] - torch.cat((logits[:expected_index], logits[expected_index + 1:])).max())
        return {"accepted": index == expected_index and gap >= 3.0,
                "needs_review": index == expected_index and gap < 3.0,
                "closest_type": ["chest X-ray", "brain MRI", "head CT", "other image", "other X-ray"][index],
                "method": "experimental_clip_screening"}
