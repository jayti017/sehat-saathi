// Experimental heuristic. Fail closed when the best match is uncertain.
export function screeningDecision(ranked, prompts, modality){
  if(ranked.length<2||ranked.some(x=>!Number.isFinite(x.score)||x.score<0)) throw new Error('Invalid screening scores.');
  const best=prompts.indexOf(ranked[0].label), expected=modality==='brain_mri'?1:modality==='chest_xray'?0:-1;
  if(best<0||expected<0) throw new Error('Unknown image type.');
  const gap=Math.log(Math.max(ranked[0].score,1e-12)/Math.max(ranked[1].score,1e-12));
  const types=['chest X-ray','brain MRI','head CT','other image','other X-ray'];
  return {screened:true,accepted:best===expected&&gap>=1,closest:types[best],uncertain:best===expected&&gap<1};
}
