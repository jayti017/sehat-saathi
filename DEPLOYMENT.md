# Sehat Saathi browser deployment

The Vercel build serves a static frontend and three ONNX models. Image decoding, classification and class activation maps run in the visitor's browser. The public app does not send image bytes to an inference server or save a study history. Optional WebLLM chat runs in a browser worker on compatible WebGPU devices. It downloads a language model on first use. Guided explanations remain available when WebGPU is unsupported. No Ollama installation or API key is required. Use only de-identified images. Outputs are research demonstrations and require qualified clinical review.

Voice input and playback use browser speech APIs. Availability depends on browser permissions, speech services and installed voices. Speech recognition may send audio to the browser vendor's service. Chat receives model scores and text, not the scan itself. The separate local application retains its Ollama integration.

## Build and test locally

Install Node.js 22 or newer, then run from the repository root.

```powershell
npm ci
node scripts/build_frontend.mjs
python -m http.server 8080 --directory dist
```

Open http://localhost:8080. Select a study type, choose a JPEG, PNG or WEBP under 15 MB, confirm the type and run browser analysis. The first use of each classifier downloads about 90 MiB. The two bundled sample files are recognized by their exact SHA-256 content hashes. Other images use an experimental CLIP screening model downloaded from Hugging Face on first use. Analysis stops if screening fails or the image appears mismatched or uncertain. CLIP can confuse head CT and MRI. For head-like images the user must verify MRI from the original source. This heuristic can misclassify images and has no clinical validation. A modern desktop browser with WebAssembly and sufficient memory is recommended.

## Deploy on Vercel

1. Commit the frontend source, `package.json`, `package-lock.json` and `demo/models/` to GitHub. Each ONNX file is below GitHub's 100 MiB per-file limit. Do not commit `.venv/`, `node_modules/`, `data/`, `checkpoints/` or `dist/`.
2. In the existing Vercel project, use the repository root, the **Other** framework preset, and the settings in `vercel.json`. The build command is `node scripts/build_frontend.mjs` and the output directory is `dist`. Vercel installs npm dependencies before building.
3. Redeploy the latest commit. Test one image for each model on the deployed URL. Large model downloads consume bandwidth and platform quotas apply.

## Model maintenance

The exported models come from the existing local research checkpoints. The class activation map uses the final feature maps and classifier weights for this global-average-pooling ResNet50. It highlights model influence and does not identify a lesion boundary. Browser resizing can differ slightly from Pillow preprocessing.

To regenerate models, install `onnx` in the local Python environment and run `python scripts/export_browser_models.py`. Run `python scripts/verify_browser_models.py` with `onnxruntime` installed to compare outputs against PyTorch. On Windows with Chrome installed, `node scripts/test_browser_ui.mjs` tests the built UI with the bundled sample images. These checks verify software behavior, not clinical accuracy.

See `demo/ATTRIBUTION.txt` for sample image attribution and the [source model card](https://huggingface.co/hitmanonholiday/openmed-medical-imaging-models) for model provenance and licensing. The Docker and Windows launcher workflows continue to serve the separate local application.
