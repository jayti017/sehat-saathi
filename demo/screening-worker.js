import { pipeline, env } from '@huggingface/transformers';
import { screeningDecision } from './screening-policy.js';

env.allowLocalModels=false;
env.backends.onnx.wasm.wasmPaths='/screen-ort/';
env.backends.onnx.wasm.numThreads=1;
const prompts=[
  'a frontal chest radiograph x-ray showing the lungs and ribs',
  'an MRI scan slice of the human brain showing the head and brain tissue',
  'a medical CT scan of the head',
  'a photograph, illustration, document, or other non medical image',
  'a radiograph of a body part other than the chest'
];
let classifier;
self.onmessage=async({data})=>{
  try {
    if(!classifier){
      self.postMessage({status:'Loading image screening model. First use may take several minutes.'});
      classifier=await pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{device:'wasm',dtype:'q8'});
    }
    self.postMessage({status:'Checking image type…'});
    const image=URL.createObjectURL(new Blob([data.image],{type:data.type}));
    let outputs;
    try {outputs=await classifier(image,prompts,{hypothesis_template:'{}'});}
    finally {URL.revokeObjectURL(image);}
    const ranked=[...outputs].sort((a,b)=>b.score-a.score);
    self.postMessage(screeningDecision(ranked,prompts,data.modality));
  } catch(error){self.postMessage({screenError:error.message||'Image screening failed.'});}
};
