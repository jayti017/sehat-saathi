// Guided explanations work offline. Browser AI runs in a local WebGPU worker.
const chatForm=byId('chatForm'), chatInput=byId('chatInput'), localAI=byId('localAI');
const voiceToggle=byId('voiceToggle'), voiceStatus=byId('voiceStatus');
let voiceEnabled=false, lastReply='', turns=[], recognition=null, chatBusy=false, generation=0;
const locales={en:'en-US',hi:'hi-IN',es:'es-ES',fr:'fr-FR',bn:'bn-IN'};
function stopSpeech(){if('speechSynthesis' in window) speechSynthesis.cancel();voiceStatus.textContent='';}
function speakReply(){
  if(!lastReply) {voiceStatus.textContent='Ask a question first.';return;}
  if(!('speechSynthesis' in window)){voiceStatus.textContent='Speech playback is unavailable in this browser.';return;}
  stopSpeech();const utterance=new SpeechSynthesisUtterance(lastReply);
  utterance.lang=locales[byId('language').value]||'en-US';
  const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()===utterance.lang.toLowerCase());
  if(voice) utterance.voice=voice;
  utterance.onstart=()=>{if(voiceEnabled||manualSpeaking) voiceStatus.textContent='Playing reply…';};
  utterance.onend=()=>{manualSpeaking=false;voiceStatus.textContent='';};
  utterance.onerror=()=>{manualSpeaking=false;voiceStatus.textContent='Speech playback failed. Check the voices installed on your device.';};
  speechSynthesis.speak(utterance);
}
let manualSpeaking=false;
byId('speak').onclick=()=>{manualSpeaking=true;speakReply();};
voiceToggle.onclick=()=>{voiceEnabled=!voiceEnabled;voiceToggle.setAttribute('aria-pressed',String(voiceEnabled));voiceToggle.textContent=voiceEnabled?'Voice replies on':'Voice replies off';if(!voiceEnabled){manualSpeaking=false;stopSpeech();}};
function resetChat(){generation++;turns=[];lastReply='';manualSpeaking=false;stopSpeech();byId('messages').replaceChildren();}
function reply(text){lastReply=text;message(text,'assistant');if(voiceEnabled)speakReply();}
const renderOriginal=renderAnalysis;
renderAnalysis=function(...args){resetChat();return renderOriginal(...args);};
function guided(question){
  const lang=byId('language').value, words=SehatSaathiLanguage[lang];
  if(/color|colour|heat|map|grad.?cam|रंग|colores|couleur|রং/i.test(question)) return words.colors;
  if(/score|result|report|explain|meaning|mean|स्कोर|रिपोर्ट|puntuaci|score|résultat|স্কোর|রিপোর্ট/i.test(question)) return words.summary(selected.result.prediction,(selected.result.confidence*100).toFixed(1)+'%');
  return words.fallback+' '+words.summary(selected.result.prediction,(selected.result.confidence*100).toFixed(1)+'%');
}
async function ask(question){
  if(!selected||chatBusy||!question.trim()) return;
  const q=question.trim().slice(0,1500), current=generation;
  message(q,'user');chatInput.value='';chatBusy=true;byId('sendChat').disabled=true;
  try {
    let answer;
    if(localAI.checked){
      const r=selected.result, language=byId('language').value;
      answer=await browserChat([{role:'system',content:`Explain research image model outputs in simple language. Reply in ${locales[language]}. Do not diagnose, triage, recommend treatment or claim the score is a patient probability. Encourage clinician review for personal medical questions. Study: ${selected.model_label}. Model scores: ${JSON.stringify(r.probabilities)}. No actual image is provided.`},...turns,{role:'user',content:q}],text=>{if(current===generation)voiceStatus.textContent=text;});
      if(!answer) throw new Error('Browser AI returned an empty reply.');
      voiceStatus.textContent='';
    } else answer=guided(q);
    if(current!==generation) return;
    turns.push({role:'user',content:q},{role:'assistant',content:answer});turns=turns.slice(-12);reply(answer);
  } catch(error) {
    if(current===generation){voiceStatus.textContent='';message('Browser AI could not start. '+(error.message||'Check WebGPU support.')+' Guided answer follows.','assistant');reply(guided(q));}
  } finally {chatBusy=false;byId('sendChat').disabled=false;}
}
chatForm.onsubmit=e=>{e.preventDefault();ask(chatInput.value);};
// Replace the sample buttons' default handlers with the same conversation flow.
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>ask(b.textContent));
localAI.onchange=()=>{byId('chatDescription').textContent=localAI.checked?'Browser AI is enabled. The model downloads when you send your first question.':'Guided explanations are available.';};
byId('mic').onclick=()=>{
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){voiceStatus.textContent='Voice input is unavailable in this browser. Type your question instead.';return;}
  if(recognition){recognition.stop();return;}
  recognition=new Recognition();recognition.lang=locales[byId('language').value]||'en-US';recognition.interimResults=false;
  recognition.onstart=()=>{voiceStatus.textContent='Listening…';byId('mic').textContent='Stop listening';};
  recognition.onresult=e=>{chatInput.value+=(chatInput.value?' ':'')+e.results[0][0].transcript;};
  recognition.onerror=e=>{voiceStatus.textContent='Voice input failed ('+e.error+'). Check microphone permission or type instead.';};
  recognition.onend=()=>{recognition=null;byId('mic').textContent='🎙 Voice input';if(voiceStatus.textContent==='Listening…')voiceStatus.textContent='';};
  try{recognition.start();}catch{recognition=null;voiceStatus.textContent='Voice input could not start.';}
};
