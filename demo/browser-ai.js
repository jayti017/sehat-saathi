const uploadFile=byId('uploadFile'), uploadModel=byId('uploadModel'), runUpload=byId('runUpload'), uploadStatus=byId('uploadStatus');
const confirmStudy=byId('confirmStudy');
let inferenceWorker=null, screeningWorker=null, uploadUrl=null, pendingUrl=null, busy=false;
function screenUpload(file,modality){
  return new Promise(async(resolve,reject)=>{
    try {
      if(!screeningWorker) screeningWorker=new Worker('/screening-worker.js',{type:'module'});
      const timer=setTimeout(()=>{screeningWorker?.terminate();screeningWorker=null;reject(new Error('Image screening timed out. Check your connection and try again.'));},300000);
      screeningWorker.onmessage=({data})=>{
        if(data.status) uploadStatus.textContent=data.status;
        if(data.screenError||data.screened){clearTimeout(timer);data.screenError?reject(new Error('Image screening unavailable. Analysis was stopped. '+data.screenError)):resolve(data);}
      };
      screeningWorker.onerror=event=>{clearTimeout(timer);screeningWorker?.terminate();screeningWorker=null;reject(new Error('Image screening could not start. Analysis was stopped. '+(event.message||'')));};
      const image=await file.arrayBuffer();screeningWorker.postMessage({image,type:file.type,modality},[image]);
    } catch(error){reject(error);}
  });
}
function updateUpload() { runUpload.disabled=busy||!uploadFile.files.length||!confirmStudy.checked; }
confirmStudy.onchange=updateUpload;
uploadFile.onchange=()=>{confirmStudy.checked=false;updateUpload();uploadStatus.textContent=uploadFile.files.length?'Confirm the study type matches the image.':'Choose an image to begin.';};
uploadModel.onchange=()=>{confirmStudy.checked=false;updateUpload();uploadStatus.textContent='Confirm the selected study type matches your image.';};
function finishUpload() { busy=false; uploadFile.disabled=false; uploadModel.disabled=false; updateUpload(); }
runUpload.onclick=async()=>{
  const file=uploadFile.files[0]; if(!file||busy) return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){uploadStatus.textContent='Choose a JPEG, PNG or WEBP under 15 MB.';return;}
  busy=true; uploadFile.disabled=true;uploadModel.disabled=true;updateUpload();
  document.querySelector('.demo-panel').hidden=true;
  pendingUrl=URL.createObjectURL(file);
  try {
    const image=new Image(); image.src=pendingUrl; await image.decode();
    if(image.naturalWidth*image.naturalHeight>20000000) throw new Error('Image dimensions are too large.');
    uploadStatus.textContent='Checking image type…';
    const modality=uploadModel.value==='brain_tumor'?'brain_mri':'chest_xray';
    const screening=await screenUpload(file,modality);
    if(!screening.accepted){
      const expected=modality==='brain_mri'?'brain MRI':'chest X-ray';
      throw new Error(screening.uncertain?`Image type could not be confirmed as ${expected}. Try a clearer matching image.`:`Image appears closest to ${screening.closest}, which does not match ${expected}. Select the matching study or choose another image.`);
    }
    const c=document.createElement('canvas');c.width=c.height=224;
    const context=c.getContext('2d',{willReadFrequently:true}); context.fillStyle='black';context.fillRect(0,0,224,224);context.drawImage(image,0,0,224,224);
    const pixels=context.getImageData(0,0,224,224).data, tensor=new Float32Array(3*224*224);
    const mean=[.485,.456,.406],std=[.229,.224,.225];
    for(let i=0;i<224*224;i++) for(let c=0;c<3;c++) tensor[c*224*224+i]=(pixels[i*4+c]/255-mean[c])/std[c];
    if(!inferenceWorker) inferenceWorker=new Worker('/inference-worker.js');
    inferenceWorker.onmessage=({data})=>{
      if(data.status) uploadStatus.textContent=data.status;
      if(data.error){uploadStatus.textContent='Analysis failed: '+data.error;URL.revokeObjectURL(pendingUrl);pendingUrl=null;finishUpload();}
      if(data.result){if(uploadUrl) URL.revokeObjectURL(uploadUrl);uploadUrl=pendingUrl;pendingUrl=null;
        renderAnalysis(data.result,uploadUrl,'YOUR IMAGE · BROWSER ANALYSIS');
        document.querySelector('.demo-panel').hidden=false;
        uploadStatus.textContent='Analysis completed on this device. Results are for research only.';
        byId('modelTitle').scrollIntoView({behavior:'smooth',block:'center'});finishUpload();}
    };
    inferenceWorker.onerror=()=>{uploadStatus.textContent='Browser inference could not start. Try a current Chrome or Edge browser.';inferenceWorker.terminate();inferenceWorker=null;URL.revokeObjectURL(pendingUrl);pendingUrl=null;finishUpload();};
    uploadStatus.textContent='Preparing image and model…';
    inferenceWorker.postMessage({model:uploadModel.value,tensor:tensor.buffer},[tensor.buffer]);
  } catch(error) {URL.revokeObjectURL(pendingUrl);pendingUrl=null;confirmStudy.checked=false;uploadStatus.textContent=error.message||'Could not read image.';finishUpload();}
};
