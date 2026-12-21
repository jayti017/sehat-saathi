let browserEngine=null, browserWorker=null;
const browserModel='Qwen2.5-1.5B-Instruct-q4f32_1-MLC';
async function browserChat(messages,onProgress){
  if(!navigator.gpu) throw new Error('WebGPU is unavailable in this browser. Try a recent Chrome or Edge on a compatible device.');
  if(!browserEngine){
    const adapter=await navigator.gpu.requestAdapter();
    if(!adapter) throw new Error('No compatible GPU was found. Guided explanations are available.');
    const {CreateWebWorkerMLCEngine}=await import('/webllm.js');
    browserWorker=new Worker('/llm-worker.js',{type:'module'});
    try {browserEngine=await CreateWebWorkerMLCEngine(browserWorker,browserModel,{initProgressCallback:report=>onProgress(report.text||'Loading browser AI…')});}
    catch(error){browserWorker.terminate();browserWorker=null;throw error;}
  }
  const response=await browserEngine.chat.completions.create({messages,temperature:0.3,max_tokens:384});
  return response.choices[0]?.message?.content?.trim();
}
