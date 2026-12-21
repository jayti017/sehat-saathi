// Local end-to-end smoke test using an installed Chrome or Edge and CDP.
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root=resolve('dist'), port=18765, debug=19229;
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.jpeg':'image/jpeg','.css':'text/css','.onnx':'application/octet-stream'};
const server=createServer(async(req,res)=>{
  try {
    const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
    if(!path.startsWith(root+'\\')&&!path.startsWith(root+'/')) throw new Error('invalid path');
    const content=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(content);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const profile=await mkdtemp(join(tmpdir(),'sehat-browser-test-'));
const executable=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser=spawn(executable,['--headless=new',`--remote-debugging-port=${debug}`,`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
try {
  let tabs;
  for(let i=0;i<100;i++){try {tabs=await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json();if(tabs.length)break;}catch{} await delay(200);}
  if(!tabs?.length)throw new Error('Chrome did not start. Set CHROME_PATH to its executable.');
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});
  let id=0;const pending=new Map();
  socket.onmessage=({data})=>{const m=JSON.parse(data);if(pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(new Error(m.error.message)):r(m.result);}};
  const call=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);socket.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  await call('Page.enable');await call('Runtime.enable');await call('DOM.enable');
  await call('Page.navigate',{url:`http://127.0.0.1:${port}/`});
  for(let i=0;i<100;i++){if(await evaluate("document.readyState==='complete' && !!document.getElementById('uploadFile')"))break;await delay(200);}
  const {root:doc}=await call('DOM.getDocument');
  const {nodeId}=await call('DOM.querySelector',{nodeId:doc.nodeId,selector:'#uploadFile'});
  for(const [model,file] of [['pneumonia','sample_normal_chest_xray.jpeg'],['tuberculosis','sample_normal_chest_xray.jpeg'],['brain_tumor','sample_brain_mri.jpg']]) {
    await evaluate(`document.getElementById('uploadModel').value='${model}';document.getElementById('uploadModel').dispatchEvent(new Event('change'));`);
    await call('DOM.setFileInputFiles',{nodeId,files:[resolve('demo',file)]});
    await evaluate("document.getElementById('confirmStudy').checked=true;document.getElementById('confirmStudy').dispatchEvent(new Event('change'));document.getElementById('runUpload').click();");
    let status='';
    for(let i=0;i<600;i++){status=await evaluate("document.getElementById('uploadStatus').textContent");if(/completed|failed|could not/i.test(status))break;await delay(500);}
    if(!/completed/i.test(status)) throw new Error(`${model}: ${status}`);
    const result=await evaluate("document.getElementById('resultKind').textContent+' | '+document.getElementById('topScore').textContent");
    if(!result.includes('BROWSER ANALYSIS'))throw new Error('Missing live result');
    console.log(model+': '+result);
    // Clear the input so the next selection of the same file fires change.
    await evaluate("document.getElementById('uploadFile').value=''");
  }
  await evaluate("document.getElementById('uploadModel').value='pneumonia';document.getElementById('uploadModel').dispatchEvent(new Event('change'));");
  await call('DOM.setFileInputFiles',{nodeId,files:[resolve('demo','sample_brain_mri.jpg')]});
  await evaluate("document.getElementById('confirmStudy').checked=true;document.getElementById('confirmStudy').dispatchEvent(new Event('change'));document.getElementById('runUpload').click();");
  let blocked='';
  for(let i=0;i<600;i++){blocked=await evaluate("document.getElementById('uploadStatus').textContent");if(/does not match|could not be confirmed|unavailable|failed/i.test(blocked))break;await delay(500);}
  if(!/does not match|could not be confirmed/i.test(blocked))throw new Error('Mismatched image was not blocked: '+blocked);
  console.log('Brain MRI with pneumonia model: blocked');
  await evaluate("document.getElementById('chatInput').value='Explain the score';document.getElementById('chatForm').requestSubmit();");
  const guided=await evaluate("document.getElementById('messages').textContent");
  if(!guided.includes('Explain the score')||!guided.includes('highest score')) throw new Error('Guided chat failed');
  console.log('Typed guided chat: passed');
  await evaluate("document.getElementById('chatInput').value='explain in hindi';document.getElementById('chatForm').requestSubmit();");
  const hindi=await evaluate("document.getElementById('messages').lastElementChild.textContent");
  if(!hindi.includes('मॉडल')||!hindi.includes('पुष्टि'))throw new Error('Hindi explanation failed');
  if(await evaluate("document.getElementById('language').value")!=='hi')throw new Error('Language switch failed');
  await evaluate("document.getElementById('chatInput').value='do I need to visit a doctor';document.getElementById('chatForm').requestSubmit();");
  const doctor=await evaluate("document.getElementById('messages').lastElementChild.textContent");
  if(!doctor.includes('डॉक्टर')||!doctor.includes('तय नहीं'))throw new Error('Hindi clinician guidance failed');
  console.log('Hindi switching and clinician guidance: passed');
  await evaluate("document.getElementById('language').value='en';document.getElementById('language').dispatchEvent(new Event('change'));");
  const gpu=await evaluate("!!navigator.gpu");
  if(!gpu){
    await evaluate("document.getElementById('localAI').checked=true;document.getElementById('chatInput').value='Explain colors';document.getElementById('chatForm').requestSubmit();");
    for(let i=0;i<30;i++){if((await evaluate("document.getElementById('messages').textContent")).includes('Browser AI could not start'))break;await delay(100);}
    if(!(await evaluate("document.getElementById('messages').textContent")).includes('Browser AI could not start'))throw new Error('WebGPU fallback failed');
    console.log('WebGPU unavailable fallback: passed');
  } else console.log('WebGPU present; full model download requires a compatible GPU and network.');
} finally {
  socket?.close();browser.kill();server.close();
  await delay(1000);await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
