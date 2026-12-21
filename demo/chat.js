// Guided explanations work offline. Browser AI runs in a local WebGPU worker.
const chatForm=byId('chatForm'), chatInput=byId('chatInput'), localAI=byId('localAI');
const voiceToggle=byId('voiceToggle'), voiceStatus=byId('voiceStatus');
let voiceEnabled=false, lastReply='', turns=[], recognition=null, chatBusy=false, generation=0;
const locales={en:'en-US',hi:'hi-IN',es:'es-ES',fr:'fr-FR',bn:'bn-IN'};
let conversationLanguage=null, lastQuestion='', lastIntent='';
function requestedLanguage(question){
  if(/hindi|हिंदी|हिन्दी/i.test(question)) return 'hi';
  if(/\benglish\b|अंग्रेजी/i.test(question)) return 'en';
  if(/\bspanish\b|español/i.test(question)) return 'es';
  if(/\bfrench\b|français/i.test(question)) return 'fr';
  if(/\bbengali\b|বাংলা/i.test(question)) return 'bn';
  if(/[\u0900-\u097F]/.test(question)) return 'hi';
  return conversationLanguage||byId('language').value;
}
function setConversationLanguage(lang){
  if(conversationLanguage!==lang){turns=[];conversationLanguage=lang;}
  byId('language').value=lang;explain();
}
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
function resetChat(){generation++;turns=[];conversationLanguage=null;lastQuestion='';lastIntent='';lastReply='';manualSpeaking=false;stopSpeech();byId('messages').replaceChildren();}
function reply(text){lastReply=text;message(text,'assistant');if(voiceEnabled)speakReply();}
const renderOriginal=renderAnalysis;
renderAnalysis=function(...args){resetChat();return renderOriginal(...args);};
function guided(question,lang=byId('language').value){
  const words=SehatSaathiLanguage[lang];
  if(/simple|simpler|technical terms|understand|affected|have a disease|has a disease|does (this|it) mean.*(disease|sick)/i.test(question)){
    const name=selected.result.prediction;
    const plain={
      en:`The computer picked ${name} as the closest match among the choices it knows. That does not tell us whether the person actually has a disease. A doctor needs to look at the original scan and the person’s health information.`,
      hi:`कंप्यूटर ने अपनी उपलब्ध श्रेणियों में ${name} को सबसे करीब चुना। इससे यह पता नहीं चलता कि व्यक्ति को सच में बीमारी है। डॉक्टर को मूल तस्वीर और स्वास्थ्य की जानकारी देखनी चाहिए।`,
      es:`El sistema eligió ${name} entre sus opciones. Esto no confirma que la persona tenga una enfermedad. Un profesional debe revisar la imagen y la información clínica.`,
      fr:`Le système a choisi ${name} parmi ses options. Cela ne confirme pas une maladie. Un professionnel doit examiner l’image et les informations cliniques.`,
      bn:`কম্পিউটার তার বিকল্পগুলোর মধ্যে ${name} বেছে নিয়েছে। এতে ব্যক্তির রোগ নিশ্চিত হয় না। চিকিৎসকের মূল ছবি ও স্বাস্থ্যতথ্য দেখা দরকার।`
    };return plain[lang]||plain.en;
  }
  const intent=explanationIntent(question), doctor=intent==='doctor';
  if(doctor&&lang==='hi') return 'इस स्कोर से यह तय नहीं हो सकता कि आपको डॉक्टर के पास जाना चाहिए। अगर आपको अपनी सेहत की चिंता है या लक्षण हैं, तो डॉक्टर से बात करें। साँस लेने में बहुत परेशानी हो तो तुरंत आपातकालीन मदद लें।';
  if(doctor&&lang==='en') return 'This score cannot tell you whether you need to see a doctor. If you have symptoms or health concerns, speak with a clinician. Seek urgent help for severe breathing difficulty.';
  const details=reportWords[lang]||reportWords.en;
  const specific=contextualAnswer(question,selected,lang,lastIntent);
  if(specific)return specific;
  if(intent==='mapMethod')return mapMethod(lang);
  if(intent==='colors')return details.colors;
  if(intent==='heat')return details.heat+' '+details.colors;
  if(intent==='score')return scoreExplanation(selected,lang);
  if(intent==='report'||/hindi|हिंदी|हिन्दी|english|spanish|french|bengali|भाषा/i.test(question)) return reportExplanation(selected,lang).join('\n\n');
  return words.fallback;
}
async function ask(question){
  if(!selected||chatBusy||!question.trim()) return;
  const q=question.trim().slice(0,1500), current=generation;
  const lang=requestedLanguage(q);setConversationLanguage(lang);
  const languageOnly=/^(please\s+)?(explain|reply|answer|say|translate)(\s+.*)?\s+(hindi|english|spanish|french|bengali)[.!\s]*$/i.test(q);
  const followUp=/^(and |what about (that|it)|why\??$|how so\??$|tell me more|more detail|elaborat|simplify|explain simply|और बत)/i.test(q);
  const effectiveQuestion=languageOnly&&lastQuestion?lastQuestion:q;
  message(q,'user');chatInput.value='';chatBusy=true;byId('sendChat').disabled=true;
  try {
    let answer;
    const intent=explanationIntent(effectiveQuestion);
    if(localAI.checked){
      const r=selected.result;
      answer=await browserChat([{role:'system',content:`You are a helpful research report explainer. Answer the exact question in plain everyday language, using the conversation for follow-ups. Avoid technical terms or explain them immediately. If asked for simpler words, rephrase the previous answer simply. Reply in ${locales[lang]}. Scores are model category scores, never a person's likelihood of disease or health. Never infer symptoms or advise that someone is safe. Do not diagnose or recommend treatment. Explain that a clinician must review the scan for personal medical questions. Study: ${selected.model_label}. Model scores: ${JSON.stringify(r.probabilities)}. Red/orange means stronger attribution and faint yellow weaker attribution, not disease severity. No actual image is provided.`},...turns,{role:'user',content:effectiveQuestion}],text=>{if(current===generation)voiceStatus.textContent=text;});
      if(!answer) throw new Error('Browser AI returned an empty reply.');
      voiceStatus.textContent='';
    } else answer=guided(effectiveQuestion,lang);
    if(current!==generation) return;
    if(!followUp&&!languageOnly){lastQuestion=effectiveQuestion;lastIntent=intent;}
    turns.push({role:'user',content:q},{role:'assistant',content:answer});turns=turns.slice(-12);reply(answer);
  } catch(error) {
    if(current===generation){voiceStatus.textContent='';message('AI chat is unavailable on this device. Showing a limited offline explanation. '+(error.message||'Check WebGPU support.'),'assistant');reply(guided(effectiveQuestion,lang));}
  } finally {chatBusy=false;byId('sendChat').disabled=false;}
}
chatForm.onsubmit=e=>{e.preventDefault();ask(chatInput.value);};
// Replace the sample buttons' default handlers with the same conversation flow.
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>ask(b.textContent));
localAI.onchange=()=>{byId('chatDescription').textContent=localAI.checked?'AI chat is enabled. The model downloads when you send your first question.':'Limited offline explanations are enabled.';};
byId('language').addEventListener('change',()=>{conversationLanguage=byId('language').value;turns=[];});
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
