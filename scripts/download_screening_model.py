"""Cache the experimental image type screening model for offline use."""
from transformers import CLIPModel, CLIPProcessor

MODEL_ID = "openai/clip-vit-base-patch32"
CLIPProcessor.from_pretrained(MODEL_ID)
CLIPModel.from_pretrained(MODEL_ID)
print("Image type screening model is ready.")
