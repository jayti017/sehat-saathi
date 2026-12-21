import { mkdir, copyFile, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const file of ['language.js', 'styles.css', 'overrides.css', 'workspace.css']) {
  await copyFile(file, `dist/${file}`);
}
for (const file of ['index.html', 'demo.js', 'demo.css', 'results.json', 'sample_normal_chest_xray.jpeg', 'sample_brain_mri.jpg', 'ATTRIBUTION.txt']) {
  await copyFile(`demo/${file}`, `dist/${file}`);
}
console.log('Sehat Saathi frontend built in dist/');
