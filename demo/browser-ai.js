const uploadFile=byId('uploadFile'), uploadModel=byId('uploadModel'), runUpload=byId('runUpload'), uploadStatus=byId('uploadStatus');
const confirmStudy=byId('confirmStudy');
let inferenceWorker=null, screeningWorker=null, uploadUrl=null, pendingUrl=null, busy=false;
let screenVersion=0, validated=null, screeningBusy=false, cancelScreen=null;
function screenUpload(file,modality){
  return new Promise(async(resolve,reject)=>{
    try {
      if(!screeningWorker) screeningWorker=new Worker('/screening-worker.js',{type:'module'});
      const worker=screeningWorker;
      const timer=setTimeout(()=>{worker.terminate();if(screeningWorker===worker)screeningWorker=null;cancelScreen=null;reject(new Error('Image screening timed out. Check your connection and try again.'));},300000);
      cancelScreen=()=>{clearTimeout(timer);worker.terminate();if(screeningWorker===worker)screeningWorker=null;cancelScreen=null;reject(new Error('Image selection changed.'));};
      screeningWorker.onmessage=({data})=>{
        if(data.status) uploadStatus.textContent=data.status;
        if(data.screenError||data.screened){clearTimeout(timer);cancelScreen=null;data.screenError?reject(new Error('Image screening unavailable. Analysis was stopped. '+data.screenError)):resolve(data);}
      };
      screeningWorker.onerror=event=>{clearTimeout(timer);worker.terminate();if(screeningWorker===worker)screeningWorker=null;cancelScreen=null;reject(new Error('Image screening could not start. Analysis was stopped. '+(event.message||'')));};
      const image=await file.arrayBuffer();if(screeningWorker!==worker)return;worker.postMessage({image,type:file.type,modality},[image]);
    } catch(error){reject(error);}
  });
}
function updateUpload() { runUpload.disabled=busy||screeningBusy||!validated||!confirmStudy.checked; }
confirmStudy.onchange=updateUpload;
async function checkSelectedImage(){
  const version=++screenVersion, file=uploadFile.files[0], model=uploadModel.value;
  validated=null;confirmStudy.checked=false;confirmStudy.disabled=true;screeningBusy=false;
  // Cancel work for a previous selection so a late result cannot enable Run.
  if(cancelScreen)cancelScreen();
  document.querySelector('.demo-panel').hidden=true;
  updateUpload();
  if(!file){uploadStatus.textContent='Choose an image to begin.';return;}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024||!file.size){uploadStatus.textContent='Choose a non-empty JPEG, PNG or WEBP under 15 MB.';return;}
  screeningBusy=true;uploadStatus.textContent='Checking image type…';
  let url;
  try{
    url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();
    if(image.naturalWidth*image.naturalHeight>20000000)throw new Error('Image dimensions are too large.');
    if(version!==screenVersion)return;
    const modality=model==='brain_tumor'?'brain_mri':'chest_xray';
    const screening=await identifyBundledSample(file,modality)||await screenUpload(file,modality);
    if(version!==screenVersion)return;
    if(!screening.accepted){
      const expected=modality==='brain_mri'?'brain MRI':'chest X-ray';
      uploadStatus.textContent=screening.uncertain?`Image type could not be confirmed as ${expected}. Choose another image.`:`Image appears closest to ${screening.closest}, which does not match ${expected}. Choose a matching image or study.`;
      return;
    }
    validated={file,model};confirmStudy.disabled=false;
    uploadStatus.textContent=screening.modalityReview?'Head-like image detected. Verify from the source that it is an MRI, then confirm.':'Image-type check passed. Confirm the study type to enable analysis.';
  }catch(error){if(version===screenVersion)uploadStatus.textContent=error.message||'Image screening failed. Analysis is unavailable.';}
  finally{if(url)URL.revokeObjectURL(url);if(version===screenVersion){screeningBusy=false;updateUpload();}}
}
uploadFile.onchange=checkSelectedImage;
uploadModel.onchange=()=>{byId('confirmText').textContent=uploadModel.value==='brain_tumor'?'I confirm this is a brain MRI, not a CT scan.':'I confirm the image is a chest X-ray.';checkSelectedImage();};
uploadModel.onchange();
function finishUpload() { busy=false; uploadFile.disabled=false; uploadModel.disabled=false; updateUpload(); }
runUpload.onclick=async()=>{
  const file=uploadFile.files[0]; if(!file||busy||!validated||validated.file!==file||validated.model!==uploadModel.value||!confirmStudy.checked) return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){uploadStatus.textContent='Choose a JPEG, PNG or WEBP under 15 MB.';return;}
  busy=true; uploadFile.disabled=true;uploadModel.disabled=true;updateUpload();
  document.querySelector('.demo-panel').hidden=true;
  pendingUrl=URL.createObjectURL(file);
  try {
    const image=new Image(); image.src=pendingUrl; await image.decode();
    if(image.naturalWidth*image.naturalHeight>20000000) throw new Error('Image dimensions are too large.');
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
