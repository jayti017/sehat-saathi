// Exact SHA-256 hashes of the attributed, bundled demonstration images.
// This recognizes file contents, never filenames or arbitrary uploads.
const sampleTypes = new Map([
  ['82995c5d788ed900763d927e4699973c958d358a8e189796805d8bdfcf938924','brain_mri'],
  ['f17a003185299f171440c2cb408c2e5bacea90376971ed81ecc9812465e209fb','chest_xray']
]);
function sampleDecision(hash, modality){
  const type=sampleTypes.get(hash);
  if(!type) return null;
  return {screened:true,accepted:type===modality,closest:type==='brain_mri'?'brain MRI':'chest X-ray',uncertain:false};
}
async function identifyBundledSample(file,modality){
  if(!globalThis.crypto?.subtle) return null;
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  return sampleDecision(hash,modality);
}
