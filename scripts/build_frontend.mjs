import { mkdir, copyFile, rm, cp } from 'node:fs/promises';
import { build } from 'esbuild';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const file of ['language.js', 'styles.css', 'overrides.css', 'workspace.css']) {
  await copyFile(file, `dist/${file}`);
}
for (const file of ['index.html', 'demo.js', 'demo.css', 'browser-ai.js', 'inference-worker.js', 'chat.js', 'llm-client.js', 'results.json', 'sample_normal_chest_xray.jpeg', 'sample_brain_mri.jpg', 'ATTRIBUTION.txt']) {
  await copyFile(`demo/${file}`, `dist/${file}`);
}
await build({entryPoints:['demo/llm-worker.js'],outfile:'dist/llm-worker.js',bundle:true,format:'esm',platform:'browser',target:'es2022'});
await build({entryPoints:['demo/webllm-entry.js'],outfile:'dist/webllm.js',bundle:true,format:'esm',platform:'browser',target:'es2022'});
await cp('demo/models', 'dist/models', { recursive: true });
await mkdir('dist/ort', { recursive: true });
for (const file of ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copyFile(`node_modules/onnxruntime-web/dist/${file}`, `dist/ort/${file}`);
}
console.log('Sehat Saathi frontend built in dist/');
