/* All inference runs locally. No image data is sent to a server. */
importScripts('/ort/ort.wasm.min.js');
ort.env.wasm.wasmPaths='/ort/';
ort.env.wasm.numThreads=1;
const sessions=new Map();
let manifest;
self.onmessage=async ({data})=>{
  try {
    if (!manifest) manifest=await (await fetch('/models/manifest.json')).json();
    const spec=manifest[data.model];
    if (!spec) throw new Error('Unknown study type.');
    if (!sessions.has(data.model)) {
      self.postMessage({status:'Loading model files. The first download can take a few minutes.'});
      sessions.set(data.model,await ort.InferenceSession.create(spec.file,{executionProviders:['wasm']}));
    }
    self.postMessage({status:'Analyzing image on this device…'});
    const start=performance.now();
    const output=await sessions.get(data.model).run({image:new ort.Tensor('float32',new Float32Array(data.tensor),[1,3,224,224])});
    const logits=Array.from(output.logits.data), max=Math.max(...logits);
    const exp=logits.map(v=>Math.exp(v-max)), sum=exp.reduce((a,b)=>a+b,0);
    const scores=exp.map(v=>v/sum), target=scores.indexOf(Math.max(...scores));
    const features=output.features.data, spatial=49, weights=spec.weights[target];
    if (features.length!==weights.length*spatial) throw new Error('Unexpected feature map dimensions.');
    const cam=new Float32Array(spatial);
    for(let c=0;c<weights.length;c++) for(let i=0;i<spatial;i++) cam[i]+=weights[c]*features[c*spatial+i];
    let peak=0; for(let i=0;i<spatial;i++){cam[i]=Math.max(0,cam[i]);peak=Math.max(peak,cam[i]);}
    const bytes=new Uint8Array(224*224);
    for(let y=0;y<224;y++) for(let x=0;x<224;x++) {
      const gx=Math.min(6,Math.max(0,(x+.5)/32-.5)), gy=Math.min(6,Math.max(0,(y+.5)/32-.5));
      const x0=Math.floor(gx), y0=Math.floor(gy), x1=Math.min(6,x0+1), y1=Math.min(6,y0+1), dx=gx-x0, dy=gy-y0;
      const v=(1-dy)*((1-dx)*cam[y0*7+x0]+dx*cam[y0*7+x1])+dy*((1-dx)*cam[y1*7+x0]+dx*cam[y1*7+x1]);
      bytes[y*224+x]=peak?Math.round(255*v/peak):0;
    }
    let binary=''; for(let i=0;i<bytes.length;i+=4096) binary+=String.fromCharCode(...bytes.subarray(i,i+4096));
    self.postMessage({result:{model:data.model,model_label:spec.label,gradcam_base64:btoa(binary),result:{prediction:spec.classes[target],confidence:scores[target],probabilities:Object.fromEntries(spec.classes.map((c,i)=>[c,scores[i]])),processing_ms:performance.now()-start}}});
  } catch(error) { self.postMessage({error:error.message||'Browser inference failed.'}); }
};
