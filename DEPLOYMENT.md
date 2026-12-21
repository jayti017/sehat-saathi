# Deploy the Sehat Saathi portfolio demo

The Vercel site is a static, interactive research demo. It includes bundled example scans, saved model predictions, Grad-CAM overlays, multilingual explanations, guided questions and printable reports. It does not accept personal uploads or run live AI. The full local application remains available through Start-SehatSaathi.bat.

## Publish

1. Create a GitHub repository named `sehat-saathi`.
2. Commit the project source, including the files under `demo/`. Exclude `.venv/`, `data/`, `checkpoints/` and `dist/`.
3. In Vercel, select Add New Project and import the GitHub repository.
4. Keep the settings from `vercel.json`. The build command is `node scripts/build_frontend.mjs` and the output directory is `dist`.
5. Deploy and open the generated HTTPS URL. No API keys or backend are required for the static demo.

Docker remains available for local backend development with `docker build -t sehat-saathi .`. The static Vercel deployment does not use the Docker image. A live hosted inference backend requires separate resources and deployment planning.

Image attribution is in `demo/ATTRIBUTION.txt` and is linked from the demo. The examples are research outputs and have no independently validated clinical meaning.
