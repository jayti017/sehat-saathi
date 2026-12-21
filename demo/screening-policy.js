// Experimental heuristic. Head CT and MRI can look similar to CLIP.
export function screeningDecision(ranked, prompts, modality){
  if(ranked.length!==prompts.length||new Set(ranked.map(x=>x.label)).size!==prompts.length||ranked.some(x=>!prompts.includes(x.label)||!Number.isFinite(x.score)||x.score<0)) throw new Error('Invalid screening scores.');
  ranked=[...ranked].sort((a,b)=>b.score-a.score);
  const best=prompts.indexOf(ranked[0].label), expected=modality==='brain_mri'?1:modality==='chest_xray'?0:-1;
  if(best<0||expected<0) throw new Error('Unknown image type.');
  const gap=Math.log(Math.max(ranked[0].score,1e-12)/Math.max(ranked[1].score,1e-12));
  const types=['chest X-ray','brain MRI','head CT','other image','other X-ray'];
  // A head-like image needs the user's explicit MRI confirmation. This heuristic
  // cannot distinguish CT from MRI reliably and is not a clinical validator.
  if(modality==='brain_mri'){
    const scoreFor=i=>ranked.find(x=>x.label===prompts[i]).score;
    const head=scoreFor(1)+scoreFor(2), other=Math.max(scoreFor(0),scoreFor(3),scoreFor(4));
    const headGap=Math.log(Math.max(head,1e-12)/Math.max(other,1e-12));
    return {screened:true,accepted:head>other&&headGap>=1,closest:types[best],uncertain:head>other&&headGap<1,modalityReview:best===2};
  }
  return {screened:true,accepted:best===expected&&gap>=1,closest:types[best],uncertain:best===expected&&gap<1};
}
