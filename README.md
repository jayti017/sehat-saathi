# Sehat Saathi

*Your Health, Our Priority, Powered by AI.*

Sehat Saathi is a full stack research prototype with FastAPI, ResNet50 image classifiers, Grad-CAM attribution, and a web workspace. It includes a browser frontend, Python API, local SQLite analysis history, checkpoint downloader, and inference service.

The referenced [source repository](https://github.com/sriharshapy/openMed) and [model repository](https://huggingface.co/hitmanonholiday/openmed-medical-imaging-models) describe the three model checkpoint paths and label sets implemented here. The Hugging Face model card describes these weights as research/education only. Reported performance metrics from project materials are not independently verified here.

## Windows setup

Double-click [Start-SehatSaathi.bat](Start-SehatSaathi.bat). On first run it creates an isolated Python environment, installs dependencies, downloads all three model checkpoints, starts the API, and opens the workspace in your browser. Allow several minutes and an internet connection for the first setup. Python 3.11 is required. Later starts reuse the installed environment and checkpoints.

For developer use, you can also start the server directly:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\run.ps1
```

The developer command creates `.venv`, installs dependencies, and starts the app at [http://127.0.0.1:8000](http://127.0.0.1:8000). API documentation is at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). PyTorch will select CUDA when available, otherwise CPU.

## Install model checkpoints

The launcher automatically obtains model files on first run. To download or refresh them manually:

```powershell
.\.venv\Scripts\python.exe scripts\download_models.py --model all
```

This downloads the three ResNet50 state dictionaries from the referenced Hugging Face repository into `checkpoints/` (excluded from git). Download one model with `--model pneumonia`, `--model tuberculosis`, or `--model brain_tumor`. Restart the server afterward. Check `/api/health` to see each checkpoint's availability and load status. The source repository's model README shows slash paths, but the hosted files use literal backslash separators; the downloader accounts for this.

## Implemented features

- Guided study selection, built-in sample loading, and a help dialog.
- Class score bars, downloadable research summaries, and review of saved results.
- Sample images are available from the workspace. The brain MRI attribution is in `sample_images/brain_mri_attribution.txt`.
- Upload validation for PNG, JPEG, and WEBP up to 15 MB.
- Experimental image type screening runs before classification and rejects likely mismatches or uncertain matches. The user must also confirm the selected study type. CLIP can make mistakes and has not been validated for medical modality detection.
- FastAPI endpoints for health, model availability, image analysis, history, and a local result explainer.
- Pneumonia and tuberculosis chest X-ray classifiers; brain MRI tumor classifier.
- ResNet50 state-dictionary loading and Grad-CAM attributions from the final residual block.
- Browser visualization of the Grad-CAM map over the uploaded image.
- SQLite history stores model output and filename only; uploaded image bytes are not retained.
- Clear errors when a checkpoint is missing or incompatible. No fake prediction is returned.
- One public normal chest X-ray sample is included in `sample_images/` for trying the upload workflow. See that folder's README for source and attribution.

## API

- `GET /api/health`
- `GET /api/models`
- `POST /api/analyze?model=pneumonia&include_gradcam=true` with multipart fields `file` and `confirmed_type=true`
- `GET /api/history`
- `DELETE /api/history`
- `POST /api/chat` with `{ "analysis_id": "...", "message": "..." }`
- `GET /docs` for interactive API documentation
- `GET /overrides.css` serves the small supplemental UI styles.

## Conversational AI

The workspace uses a local Ollama model for contextual chat. Install Ollama and run `ollama run gemma3:4b` before using chat. No OpenAI key is required. The default model can be changed with `SEHAT_SAATHI_OLLAMA_MODEL`. Responses can contain errors and cannot establish a diagnosis.

## Limitations

## Research deployment

The Dockerfile packages the application. Mount the checkpoint and data directories to retain models and history. Build with `docker build -t sehat-saathi .`. Run locally with `docker run --rm -p 127.0.0.1:8000:8000 -v "${PWD}/checkpoints:/app/checkpoints" -v "${PWD}/data:/app/data" sehat-saathi`. The container needs the screening model cache and local speech models to be provisioned separately. Ollama on the host requires a separately configured connection. The container is intended for local research use.

Run the helper checks with `python -m unittest discover -s tests`. Monitor startup and request errors in the server logs. Back up the SQLite database while the server is stopped, and verify restoration on a separate copy.

This is a research and education prototype, not a medical device or clinical decision support system. The classifiers have not been clinically validated by this implementation. Their scores are model outputs and must not be read as calibrated patient-level probabilities. Grad-CAM is an attribution visualization, not a lesion segmentation. Do not use these outputs to diagnose, triage, or guide treatment. Use only appropriately de-identified research images.

This implementation accepts ordinary PNG/JPEG/WEBP images. It does not yet read DICOM, provide authentication, or offer a production privacy/security posture. Do not expose it to a public network or upload identifiable patient data.

The launcher also downloads the CLIP screening model on first use. Image type screening is experimental and cannot guarantee that an upload matches the selected model. A qualified reviewer must verify the image type. Restart the server after updating the code so the screening step is active.
