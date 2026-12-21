let records = [], selected = null, overlayVisible = true;
const byId = id => document.getElementById(id);
const canvas = byId('overlay');
const ctx = canvas.getContext('2d');
const source = new Image();
source.onload = () => draw();
function draw() {
  if (!selected || !source.complete || !source.naturalWidth) return;
  canvas.width = source.naturalWidth; canvas.height = source.naturalHeight;
  ctx.drawImage(source, 0, 0);
  if (!overlayVisible) return;
  const bytes = atob(selected.gradcam_base64);
  const heat = document.createElement('canvas'); heat.width = heat.height = 224;
  const hctx = heat.getContext('2d'), pixels = hctx.createImageData(224,224);
  for (let i=0;i<224*224;i++) {
    const t=bytes.charCodeAt(i)/255;
    pixels.data[i*4]=255; pixels.data[i*4+1]=210*(1-t);
    pixels.data[i*4+3]=Math.max(0,(t-.12)/.88)*225;
  }
  hctx.putImageData(pixels,0,0); ctx.drawImage(heat,0,0,canvas.width,canvas.height);
}
function explain() {
  if (!selected) return;
  const lang=byId('language').value;
  byId('explanation').replaceChildren(...reportExplanation(selected,lang).map(text=>{
    const p=document.createElement('p');p.textContent=text;return p;
  }));
  byId('colorLegend').textContent=(reportWords[lang]||reportWords.en).colors;
}
function choose(model) {
  const record=records.find(r=>r.model===model); if (!record) return;
  renderAnalysis(record, '/'+record.filename, 'SAMPLE ANALYSIS');
}
function renderAnalysis(record, imageUrl, kind) {
  document.querySelector('.demo-panel').hidden=false;
  selected=record;
  const model=record.model;
  byId('resultKind').textContent=kind;
  const live=kind!=='SAMPLE ANALYSIS';
  byId('sourceCaption').textContent=live?'Your image':'Original sample';
  byId('mapCaption').textContent=live?'Class activation map':'Grad-CAM attribution';
  overlayVisible=true; byId('toggleOverlay').textContent='Hide heatmap';
  document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(!live&&b.dataset.model===model)));
  byId('modelTitle').textContent=selected.model_label;
  byId('topScore').textContent=selected.result.prediction+' · '+(selected.result.confidence*100).toFixed(1)+'%';
  byId('original').src=source.src=imageUrl;
  byId('scores').replaceChildren(); byId('messages').replaceChildren();
  for (const [name,value] of Object.entries(selected.result.probabilities)) {
    const row=document.createElement('div'); row.className='score-row';
    const label=document.createElement('span'); label.textContent=name;
    const track=document.createElement('div'); track.className='score-track';
    const fill=document.createElement('div'); fill.className='score-fill'; fill.style.width=value*100+'%';
    const score=document.createElement('b'); score.textContent=(value*100).toFixed(1)+'%';
    track.append(fill); row.append(label,track,score); byId('scores').append(row);
  }
  explain(); draw();
}
function message(text,role) {
  const bubble=document.createElement('div'); bubble.className='chat-message '+role;
  const label=document.createElement('small'); label.textContent=role==='user'?'You':'Sehat Saathi';
  const p=document.createElement('p'); p.textContent=text; bubble.append(label,p); byId('messages').append(bubble);
  byId('messages').scrollTop=byId('messages').scrollHeight;
}
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>choose(b.dataset.model));
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{
  if (!selected) return;
  const words=SehatSaathiLanguage[byId('language').value];
  message(b.textContent,'user'); message(b.dataset.question==='heat'?words.colors:words.summary(selected.result.prediction,(selected.result.confidence*100).toFixed(1)+'%'),'assistant');
});
byId('language').onchange=explain;
byId('toggleOverlay').onclick=()=>{overlayVisible=!overlayVisible;byId('toggleOverlay').textContent=overlayVisible?'Hide heatmap':'Show heatmap';draw();};
byId('print').onclick=()=>window.print();
fetch('/results.json').then(r=>r.json()).then(data=>{records=data;choose('pneumonia');}).catch(()=>{byId('modelTitle').textContent='Sample data could not be loaded.';});
