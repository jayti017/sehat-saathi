const fileInput = document.querySelector('#fileInput');
const dropzone = document.querySelector('#dropzone');
const imagePreview = document.querySelector('#imagePreview');
const uploadedImage = document.querySelector('#uploadedImage');
const heatmapImage = document.querySelector('#heatmapImage');
const heatmapBox = document.querySelector('.heatmap-box');
const heatmapFrame = document.createElement('div');
heatmapFrame.className = 'heatmap-frame';
heatmapBox.insertBefore(heatmapFrame, heatmapImage);
const heatmapSource = document.createElement('img');
heatmapSource.className = 'heatmap-source';
heatmapSource.alt = 'Original study image';
heatmapFrame.append(heatmapSource, heatmapImage);
const comparison = document.createElement('div');
comparison.className = 'scan-comparison';
const original = document.createElement('div'); original.className = 'original-scan';
const originalImage = document.createElement('img'); originalImage.alt = 'Original scan for comparison';
const originalLabel = document.createElement('span'); originalLabel.textContent = 'Original scan';
original.append(originalImage, originalLabel);
heatmapBox.before(comparison);
comparison.append(original, heatmapBox);
const analyzeBtn = document.querySelector('#analyzeBtn');
const toast = document.querySelector('#toast');
const confirmType = document.querySelector('#confirmType');
const analysisError = document.querySelector('#analysisError');
const screenStatus = document.querySelector('#screenStatus');
const confirmLabel = document.querySelector('#confirmLabel');
const confirmText = document.querySelector('#confirmText');
let screenVersion = 0;
let screenAccepted = false;
let busy = false;
function resetConfirmation() {
  screenVersion++;
  screenAccepted = false;
  confirmType.checked = false;
  confirmLabel.hidden = true;
  screenStatus.hidden = true;
  analysisError.hidden = true;
  analyzeBtn.disabled = true;
}
confirmType.addEventListener('change', () => { analyzeBtn.disabled = busy || !currentFile || !screenAccepted || !confirmType.checked; });
let currentFile = null;
let imageUrl = null;
let activeAnalysis = null;
let toastTimer;
const modelLabels = { pneumonia: 'Pneumonia screening', tuberculosis: 'Tuberculosis screening', brain_tumor: 'Brain tumor classification' };
const studyHints = { pneumonia: 'Choose a chest X-ray for pneumonia screening.', tuberculosis: 'Choose a chest X-ray for tuberculosis screening.', brain_tumor: 'Choose a brain MRI for tumor classification.' };
const studySelect = document.querySelector('#modality');
document.querySelector('#helpButton').addEventListener('click', () => document.querySelector('#helpDialog').showModal());
document.querySelector('#closeHelp').addEventListener('click', () => document.querySelector('#helpDialog').close());
document.querySelector('#loadSample').addEventListener('click', async () => {
  const kind = studySelect.value === 'brain_tumor' ? 'brain' : 'chest';
  const button = document.querySelector('#loadSample'); button.disabled = true;
  try {
    const response = await fetch(`/api/samples/${kind}`);
    if (!response.ok) throw new Error('Sample image is unavailable.');
    const blob = await response.blob();
    acceptFile(new File([blob], kind === 'brain' ? 'sample_brain_mri.jpg' : 'sample_normal_chest_xray.jpeg', { type: 'image/jpeg' }));
  } catch (error) { showToast(error.message); }
  finally { button.disabled = false; }
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}
function bytesLabel(bytes) { return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
function setBusy(busy) {
  analyzeBtn.classList.toggle('is-busy', busy);
  analyzeBtn.setAttribute('aria-busy', String(busy));
  analyzeBtn.disabled = busy || !currentFile || !screenAccepted || !confirmType.checked;
  analyzeBtn.querySelector('span:first-child').textContent = busy ? 'Running model inference…' : 'Run model analysis';
}
async function screenSelectedImage() {
  if (!currentFile) return;
  const version = ++screenVersion;
  const model = document.querySelector('#modality').value;
  const form = new FormData(); form.append('file', currentFile);
  screenStatus.hidden = false;
  screenStatus.textContent = 'Checking image type…';
  try {
    const response = await fetch(`/api/screen?model=${encodeURIComponent(model)}`, { method: 'POST', body: form });
    const data = await response.json();
    if (version !== screenVersion) return;
    if (!response.ok) throw new Error(data.detail || 'Image screening failed.');
    screenAccepted = data.accepted;
    if (!screenAccepted) {
      screenStatus.hidden = true;
      analysisError.textContent = data.needs_review
        ? 'The image type is uncertain. Upload a clearer, de-identified image for the selected study.'
        : `Image could not be confirmed as ${data.expected_type}. Closest screening match is ${data.closest_type}. Select a matching study or upload another image.`;
      analysisError.hidden = false;
      return;
    }
    screenStatus.textContent = data.needs_review
      ? `Screening suggests ${data.closest_type} with a small margin. Verify the study type before continuing.`
      : `Screening suggests ${data.closest_type}. Please verify the study type yourself.`;
    confirmText.textContent = `I confirm this is a ${data.expected_type}.`;
    confirmLabel.hidden = false;
  } catch (error) {
    if (version !== screenVersion) return;
    screenStatus.hidden = true;
    analysisError.textContent = error.message;
    analysisError.hidden = false;
  }
}
async function acceptFile(file) {
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp', 'application/dicom'].includes(file.type) && !file.name.toLowerCase().endsWith('.dcm')) return showToast('Choose a PNG, JPG, WEBP or DICOM image.');
  if (file.size > 15 * 1024 * 1024) return showToast('That image is over the 15 MB limit.');
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  currentFile = file;
  activeAnalysis = null;
  resetConversation();
  resetConfirmation();
  imageUrl = URL.createObjectURL(file);
  if (file.name.toLowerCase().endsWith('.dcm') || file.type === 'application/dicom') {
    const form = new FormData(); form.append('file', file);
    try {
      const response = await fetch('/api/image/preview', { method: 'POST', body: form });
      if (!response.ok) { const data = await response.json(); throw new Error(data.detail); }
      const blob = await response.blob();
      if (currentFile !== file) return;
      URL.revokeObjectURL(imageUrl); imageUrl = URL.createObjectURL(blob);
    } catch (error) {
      if (currentFile === file) { clearImage(); showToast(error.message || 'DICOM preview failed.'); }
      return;
    }
  }
  uploadedImage.src = imageUrl;
  heatmapImage.removeAttribute('src');
  document.querySelector('#fileName').textContent = file.name;
  document.querySelector('#fileSize').textContent = bytesLabel(file.size);
  dropzone.hidden = true;
  imagePreview.hidden = false;
  document.querySelector('#emptyState').hidden = false;
  document.querySelector('#resultsContent').hidden = true;
  document.querySelector('#clearBtn').hidden = false;
  setBusy(false);
  screenSelectedImage();
}
function clearImage() {
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  currentFile = null; imageUrl = null; activeAnalysis = null; fileInput.value = '';
  resetConversation();
  resetConfirmation();
  uploadedImage.removeAttribute('src'); heatmapImage.removeAttribute('src');
  imagePreview.hidden = true; dropzone.hidden = false; analyzeBtn.disabled = true;
  document.querySelector('#emptyState').hidden = false;
  document.querySelector('#resultsContent').hidden = true;
  document.querySelector('#clearBtn').hidden = true;
  document.querySelector('#scanOverlay').classList.remove('visible');
}
dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change', event => acceptFile(event.target.files[0]));
['dragenter', 'dragover'].forEach(type => dropzone.addEventListener(type, event => { event.preventDefault(); dropzone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach(type => dropzone.addEventListener(type, event => { event.preventDefault(); dropzone.classList.remove('dragover'); }));
dropzone.addEventListener('drop', event => acceptFile(event.dataTransfer.files[0]));
document.querySelector('#removeFile').addEventListener('click', clearImage);
document.querySelector('#clearBtn').addEventListener('click', clearImage);
document.querySelector('#dismissNotice').addEventListener('click', () => document.querySelector('.notice').remove());

document.querySelector('#modality').addEventListener('change', event => {
  document.querySelector('#studyHint').textContent = studyHints[event.target.value];
  resetConfirmation();
  activeAnalysis = null;
  resetConversation();
  document.querySelector('#resultsContent').hidden = true;
  document.querySelector('#emptyState').hidden = false;
  const label = event.target.value === 'brain_tumor' ? 'BRAIN MRI · SOURCE' : 'CHEST X-RAY · SOURCE';
  document.querySelector('#imageTag').textContent = label;
  if (currentFile) screenSelectedImage();
});

async function heatmapDataUrl(grayBase64) {
  if (!grayBase64) return null;
  const raw = atob(grayBase64);
  const canvas = document.createElement('canvas'); canvas.width = 224; canvas.height = 224;
  const heatCanvas = document.createElement('canvas'); heatCanvas.width = 224; heatCanvas.height = 224;
  const heatContext = heatCanvas.getContext('2d'); const pixels = heatContext.createImageData(224, 224);
  for (let i = 0; i < 224 * 224; i++) {
    const t = raw.charCodeAt(i) / 255;
    // Convert model attribution values into a restrained transparent color overlay.
    const alpha = Math.round(Math.max(0, (t - 0.12) / 0.88) * 225);
    pixels.data[i * 4] = 255; pixels.data[i * 4 + 1] = Math.round(210 * (1 - t));
    pixels.data[i * 4 + 2] = 0; pixels.data[i * 4 + 3] = alpha;
  }
  heatContext.putImageData(pixels, 0, 0);
  canvas.getContext('2d').drawImage(heatCanvas, 0, 0);
  return canvas.toDataURL('image/png');
}
async function showResult(data) {
  resetConversation();
  activeAnalysis = data;
  updateExplanation();
  document.querySelector('#emptyState').hidden = true;
  document.querySelector('#resultsContent').hidden = false;
  document.querySelector('.demo-ribbon').innerHTML = '<span>✦</span> MODEL INFERENCE · RESEARCH ONLY <span class="demo-line"></span>';
  document.querySelector('#findingTitle').textContent = data.result.prediction;
  document.querySelector('#confidence').textContent = `${(data.result.confidence * 100).toFixed(1)}%`;
  document.querySelector('#findingCopy').textContent = `${data.model_label}. Output scores are model scores and are not calibrated patient-level probabilities. Processing time: ${data.result.processing_ms} ms on ${data.result.device}.`;
  const probabilities = Object.entries(data.result.probabilities).map(([name, value]) => `${name}: ${(value * 100).toFixed(1)}%`).join(' · ');
  const scoreList = document.querySelector('#scoreList');
  scoreList.replaceChildren();
  Object.entries(data.result.probabilities).forEach(([name, value]) => {
    const row = document.createElement('div'); row.className = 'score-row';
    const label = document.createElement('span'); label.textContent = name;
    const track = document.createElement('div'); track.className = 'score-track';
    const fill = document.createElement('div'); fill.className = 'score-fill'; fill.style.width = `${value * 100}%`;
    const number = document.createElement('b'); number.textContent = `${(value * 100).toFixed(1)}%`;
    track.append(fill); row.append(label, track, number); scoreList.append(row);
  });
  document.querySelector('#explanationText').textContent = `Class scores: ${probabilities}. Grad-CAM shows image regions that influenced this model output; it is not a lesion boundary or a diagnosis.`;
  const cam = await heatmapDataUrl(data.gradcam_base64);
  const ratio = uploadedImage.naturalWidth / uploadedImage.naturalHeight || 1;
  heatmapFrame.style.aspectRatio = String(ratio);
  heatmapFrame.style.width = `min(100%, ${250 * ratio}px)`;
  heatmapSource.src = imageUrl;
  originalImage.src = imageUrl;
  heatmapImage.src = cam || '';
  heatmapImage.style.opacity = cam ? '1' : '0';
  document.querySelector('.heat-glow').hidden = true;
  document.querySelector('#toggleOverlay').textContent = 'Hide overlay';
  document.querySelector('#scanOverlay').classList.remove('visible');
  document.querySelector('.heat-legend').innerHTML = '<i></i> Grad-CAM attribution';
  showToast('Inference complete. Research use only; not a diagnosis.');
}

function downloadResearchSummary(data) {
  if (!data) return;
  const lines = ['Sehat Saathi research summary', `Created ${new Date(data.created_at).toLocaleString()}`, `Study ${data.filename}`, `Model ${data.model_label}`, `Top class ${data.result.prediction}`, 'Class scores', ...Object.entries(data.result.probabilities).map(([name, value]) => `${name} ${(value * 100).toFixed(1)}%`), 'Scores are model outputs. They are not calibrated patient probabilities.', 'Grad-CAM shows model attribution. It cannot establish a diagnosis or tumor boundary.', 'Research use only. Not validated for clinical care.'];
  lines.splice(1, 0, SehatSaathiLanguage[languageSelect.value].summary(data.result.prediction, (data.result.confidence * 100).toFixed(1) + '%'));
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
  const link = document.createElement('a'); link.href = url; link.download = `sehat-saathi-summary-${data.id}.txt`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.querySelector('#downloadSummary').addEventListener('click', () => downloadResearchSummary(activeAnalysis));
document.querySelector('#printReport').addEventListener('click', () => {
  if (activeAnalysis) window.print();
});
document.querySelectorAll('[data-quick]').forEach(button => button.addEventListener('click', () => {
  const target = button.dataset.quick;
  if (target === 'history') { document.querySelector('[data-view="history"]').click(); return; }
  studySelect.value = target;
  studySelect.dispatchEvent(new Event('change'));
  document.querySelector('.image-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  studySelect.focus({ preventScroll: true });
}));
const themeToggle = document.querySelector('#themeToggle');
function applyTheme(dark) {
  document.documentElement.classList.toggle('dark-theme', dark);
  themeToggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  themeToggle.setAttribute('aria-pressed', String(dark));
}
try { applyTheme(localStorage.getItem('sehat-theme') === 'dark'); } catch { applyTheme(false); }
themeToggle.addEventListener('click', () => {
  const dark = !document.documentElement.classList.contains('dark-theme');
  applyTheme(dark);
  try { localStorage.setItem('sehat-theme', dark ? 'dark' : 'light'); } catch {}
});
let savedAnalysis = null;
document.querySelector('#closeHistory').addEventListener('click', () => document.querySelector('#historyDialog').close());
document.querySelector('#downloadSaved').addEventListener('click', () => downloadResearchSummary(savedAnalysis));

analyzeBtn.addEventListener('click', async () => {
  if (!currentFile || !screenAccepted || !confirmType.checked || busy) return;
  const form = new FormData(); form.append('file', currentFile); form.append('confirmed_type', 'true');
  const model = document.querySelector('#modality').value;
  busy = true;
  analysisError.hidden = true;
  document.querySelector('#resultsContent').hidden = true;
  document.querySelector('#emptyState').hidden = false;
  setBusy(true);
  try {
    const response = await fetch(`/api/analyze?model=${encodeURIComponent(model)}&include_gradcam=true`, { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
    await showResult(data);
  } catch (error) {
    analysisError.textContent = error.message.includes('checkpoint') ? 'Model weights are not available. Run the launcher to install them.' : error.message;
    analysisError.hidden = false;
  } finally { busy = false; setBusy(false); }
});

const languageSelect = document.querySelector('#explainLanguage');
const chatInput = document.querySelector('#chatQuestion');
const chatMessages = document.querySelector('#chatMessages');
const voiceStatus = document.querySelector('#voiceStatus');
const speechLanguages = { en: 'en-US', hi: 'hi-IN', es: 'es-ES', fr: 'fr-FR', bn: 'bn-IN' };
let voiceReplies = false;
let recognition = null;
let recorder = null;
let microphoneStream = null;
let recordingGeneration = 0;
let chatHistory = [];
let chatGeneration = 0;
let chatPending = false;
let aiAvailable = false;
fetch('/api/chat/config').then(r => r.json()).then(config => {
  aiAvailable = config.ai_available === true;
}).catch(() => {});
function updateExplanation() {
  const words = SehatSaathiLanguage[languageSelect.value];
  document.querySelector('#plainTitle').textContent = words.title;
  document.querySelector('#chatTitle').textContent = words.chat;
  document.querySelector('#chatSubtitle').textContent = words.subtitle;
  document.querySelector('#suggestScore').textContent = words.score;
  document.querySelector('#suggestHeat').textContent = words.heat;
  if (activeAnalysis) {
    document.querySelector('#plainExplanation').textContent = words.summary(activeAnalysis.result.prediction, (activeAnalysis.result.confidence * 100).toFixed(1) + '%');
  }
}
function stopVoice() {
  recordingGeneration++;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  if (microphoneStream) { microphoneStream.getTracks().forEach(track => track.stop()); microphoneStream = null; }
  if (speechRequest) { speechRequest.abort(); speechRequest = null; }
  if (speechAudio) { speechAudio.pause(); URL.revokeObjectURL(speechAudio.src); speechAudio = null; }
  if (recognition) { const current = recognition; recognition = null; current.stop(); }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
function resetConversation() {
  chatGeneration++; chatPending = false; chatHistory = [];
  document.querySelector('#askButton').disabled = false;
  document.querySelector('#askButton').textContent = 'Send';
  stopVoice();
  chatMessages.replaceChildren();
  chatInput.value = '';
  voiceStatus.textContent = '';
}
let speechAudio = null;
let speechRequest = null;
async function speakHindi(text) {
  if (speechRequest) speechRequest.abort();
  if (speechAudio) { speechAudio.pause(); URL.revokeObjectURL(speechAudio.src); speechAudio = null; }
  const controller = new AbortController(); speechRequest = controller;
  voiceStatus.textContent = 'Preparing Hindi audio…';
  try {
    const response = await fetch('/api/speech/hindi', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.replace(/[*#`_]/g, '').slice(0, 2500) }), signal: controller.signal
    });
    if (!response.ok) { const data = await response.json(); throw new Error(data.detail || 'Hindi audio could not be generated.'); }
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    const audio = new Audio(URL.createObjectURL(blob)); speechAudio = audio;
    audio.onended = () => {
      URL.revokeObjectURL(audio.src);
      if (speechAudio === audio) { speechAudio = null; voiceStatus.textContent = ''; }
    };
    try {
      await audio.play();
      voiceStatus.textContent = 'Playing Hindi audio.';
    } catch (error) {
      if (error.name !== 'NotAllowedError') throw error;
      voiceStatus.textContent = 'Your browser paused automatic playback. ';
      const play = document.createElement('button'); play.type = 'button'; play.textContent = 'Play Hindi audio';
      play.addEventListener('click', () => {
        audio.play().then(() => { voiceStatus.textContent = 'Playing Hindi audio.'; })
          .catch(() => { voiceStatus.textContent = 'Could not play audio. Check your browser sound settings.'; });
      }, { once: true });
      voiceStatus.append(play);
    }
  } catch (error) {
    if (error.name !== 'AbortError') voiceStatus.textContent = error.name === 'NotAllowedError'
      ? 'Playback was blocked by your browser. Allow sound for this site.' : error.message;
  } finally { if (speechRequest === controller) speechRequest = null; }
}
function speak(text, language = languageSelect.value) {
  if (language === 'hi') { speakHindi(text); return; }
  if (!('speechSynthesis' in window)) { voiceStatus.textContent = 'Read aloud is unavailable in this browser.'; return; }
  window.speechSynthesis.cancel();
  const lang = speechLanguages[language];
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find(v => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase())
    || voices.find(v => v.lang.split(/[-_]/)[0].toLowerCase() === lang.split('-')[0].toLowerCase());
  if (!voice && language !== 'en') {
    voiceStatus.textContent = 'No matching speech voice is installed for this language. Add a Hindi or other matching voice in Windows language settings.';
    return;
  }
  let spoken = text.replace(/[*#`_]/g, '').replace(/\b(https?:\/\/\S+)/g, '').trim();
  if (language === 'hi') {
    const names = { meningioma: 'मेनिन्जियोमा', glioma: 'ग्लियोमा', pneumonia: 'निमोनिया',
      tuberculosis: 'टीबी', normal: 'सामान्य', tumor: 'गाँठ', 'grad-cam': 'ग्रैड कैम' };
    spoken = spoken.replace(/\b(meningioma|glioma|pneumonia|tuberculosis|normal|tumor|grad-cam)\b/gi,
      word => names[word.toLowerCase()] || word);
    if (!/[\u0900-\u097F]/.test(spoken) || /[A-Za-z]{3,}/.test(spoken)) {
      voiceStatus.textContent = 'Hindi playback needs a Hindi reply. Select हिन्दी and ask again.';
      return;
    }
  }
  if (!spoken) return;
  const utterance = new SpeechSynthesisUtterance(spoken);
  utterance.lang = lang;
  utterance.rate = 0.9;
  if (voice) utterance.voice = voice;
  utterance.onerror = () => { voiceStatus.textContent = 'Speech playback failed. Check your browser and Windows speech voices.'; };
  window.speechSynthesis.speak(utterance);
}
if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
function replyLanguage(question) {
  if (/\b(hindi|हिंदी|हिन्दी)\b/i.test(question) || /[\u0900-\u097F]/.test(question)) return 'hi';
  if (/\b(bengali|bangla)\b/i.test(question) || /[\u0980-\u09FF]/.test(question)) return 'bn';
  if (/\b(?:in|en) spanish\b|\ben español\b/i.test(question)) return 'es';
  if (/\b(?:in|en) french\b|\ben français\b/i.test(question)) return 'fr';
  if (/\bin english\b/i.test(question)) return 'en';
  return languageSelect.value;
}
function addMessage(text, role) {
  const bubble = document.createElement('div');
  bubble.className = 'chat-message ' + role;
  const label = document.createElement('small');
  label.textContent = role === 'user' ? 'You' : 'Sehat Saathi';
  const content = document.createElement('p'); content.textContent = text;
  bubble.append(label, content); chatMessages.append(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}
async function askAboutResult(question) {
  if (!activeAnalysis || !question.trim() || chatPending) return;
  const generation = chatGeneration;
  const button = document.querySelector('#askButton');
  const history = chatHistory.slice(-20);
  const language = replyLanguage(question);
  addMessage(question, 'user');
  chatInput.value = ''; chatPending = true; button.disabled = true; button.textContent = 'Thinking…';
  try {
    const response = await fetch(aiAvailable ? '/api/chat/stream' : '/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analysis_id: activeAnalysis.id, message: question, history,
        language, use_ai: aiAvailable, provider: 'ollama' })
    });
    if (!response.ok) {
      const error = await response.json(); throw new Error(error.detail || 'Could not get an answer.');
    }
    let answer = '';
    if (aiAvailable) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let content = null;
      while (true) {
        const { value, done } = await reader.read();
        if (generation !== chatGeneration) { await reader.cancel(); return; }
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          if (event.text) {
            if (!content) {
              addMessage('', 'assistant');
              content = chatMessages.lastElementChild.querySelector('p');
            }
            answer += event.text; content.textContent = answer;
            chatMessages.scrollTop = chatMessages.scrollHeight;
          }
        }
        if (done) break;
      }
    } else {
      const data = await response.json();
      if (generation !== chatGeneration) return;
      answer = data.answer; addMessage(answer, 'assistant');
    }
    if (!answer) throw new Error('No answer was returned. Please try again.');
    chatHistory.push({ role: 'user', content: question }, { role: 'assistant', content: answer.slice(0, 3000) });
    chatHistory = chatHistory.slice(-20);
    if (voiceReplies) speak(answer, language);
  } catch (error) {
    if (generation === chatGeneration) addMessage(error.message, 'assistant');
  } finally {
    if (generation === chatGeneration) { chatPending = false; button.disabled = false; button.textContent = 'Send'; }
  }
}
document.querySelector('#chatForm').addEventListener('submit', event => {
  event.preventDefault(); askAboutResult(chatInput.value.trim());
});
chatInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); askAboutResult(chatInput.value.trim()); }
});
document.querySelectorAll('[data-question]').forEach(button => button.addEventListener('click', () => {
  askAboutResult(button.textContent);
}));
document.querySelector('#clearChat').addEventListener('click', resetConversation);
languageSelect.addEventListener('change', () => { stopVoice(); updateExplanation(); });
document.querySelector('#readExplanation').addEventListener('click', () => speak(document.querySelector('#plainExplanation').textContent));
document.querySelector('#voiceReply').addEventListener('click', event => {
  voiceReplies = !voiceReplies;
  event.currentTarget.setAttribute('aria-pressed', String(voiceReplies));
  event.currentTarget.textContent = voiceReplies ? '🔊 Voice replies on' : '🔊 Voice replies off';
  if (!voiceReplies) { stopVoice(); voiceStatus.textContent = ''; }
});
document.querySelector('#voiceInput').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    voiceStatus.textContent = 'Microphone recording is unavailable here. Open Sehat Saathi in Edge or Chrome at 127.0.0.1.';
    return;
  }
  button.disabled = true;
  const generation = ++recordingGeneration;
  const language = languageSelect.value;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    if (generation !== recordingGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
    microphoneStream = stream;
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    const session = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorder = session;
    const chunks = [];
    session.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    session.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      if (microphoneStream === stream) microphoneStream = null;
      recorder = null; button.textContent = '🎙 Voice input'; button.disabled = false;
      if (generation !== recordingGeneration) return;
      voiceStatus.textContent = 'Transcribing locally…';
      button.disabled = true;
      try {
        const form = new FormData();
        form.append('file', new Blob(chunks, { type: session.mimeType || 'audio/webm' }), 'recording.webm');
        form.append('language', language);
        const response = await fetch('/api/speech/transcribe', { method: 'POST', body: form });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Transcription failed.');
        if (generation !== recordingGeneration) return;
        if (!data.text) { voiceStatus.textContent = 'No speech detected. Try again closer to the microphone.'; return; }
        chatInput.value = data.text;
        voiceStatus.textContent = 'Review the transcribed question, then select Send.';
      } catch (error) { if (generation === recordingGeneration) voiceStatus.textContent = error.message; }
      finally { button.disabled = false; }
    };
    session.start();
    voiceStatus.textContent = 'Recording locally. Select Stop recording when finished.';
    button.textContent = 'Stop recording';
  } catch (error) {
    if (microphoneStream) { microphoneStream.getTracks().forEach(track => track.stop()); microphoneStream = null; }
    voiceStatus.textContent = error.name === 'NotAllowedError'
      ? 'Microphone permission was denied. Allow microphone access in your browser site settings and Windows Privacy settings.'
      : error.name === 'NotFoundError' ? 'No microphone was found. Connect or enable a microphone in Windows.'
      : 'The microphone could not start. Check whether another app is using it.';
  } finally { button.disabled = false; }
});
updateExplanation();

document.querySelector('#toggleOverlay').addEventListener('click', event => {
  const img = heatmapImage;
  const shown = img.style.opacity !== '0';
  img.style.opacity = shown ? '0' : '1';
  event.target.textContent = shown ? 'Show overlay' : 'Hide overlay';
});

async function loadHistory() {
  const panel = document.querySelector('#altPanel'); panel.innerHTML = '<div class="empty-library">Loading…</div>';
  try {
    const response = await fetch('/api/history'); const data = await response.json();
    if (!data.analyses.length) { panel.innerHTML = '<div class="empty-library"><b>No saved analyses</b><p>Completed model runs appear here. Images themselves are never saved.</p></div>'; return; }
    panel.innerHTML = `<div class="history-head"><span>RECENT MODEL RUNS</span><button id="clearHistory" class="text-button">Clear history</button></div><div class="model-list">${data.analyses.map(item => `<div class="model-row"><span class="model-symbol">◉</span><div><b>${escapeHtml(item.result.prediction)} · ${escapeHtml(item.filename)}</b><small>${escapeHtml(item.model_label)} · ${new Date(item.created_at).toLocaleString()}</small></div><span class="status-badge">${(item.result.confidence * 100).toFixed(1)}%</span></div>`).join('')}</div>`;
    panel.querySelectorAll('.model-row').forEach((row, index) => {
      const button = document.createElement('button'); button.className = 'review-button'; button.textContent = 'Review';
      button.addEventListener('click', () => {
        savedAnalysis = data.analyses[index];
        const details = document.querySelector('#savedDetails'); details.replaceChildren();
        const lines = [`Study ${savedAnalysis.filename}`, savedAnalysis.model_label, `Top class ${savedAnalysis.result.prediction}`, ...Object.entries(savedAnalysis.result.probabilities).map(([name, value]) => `${name} ${ (value * 100).toFixed(1)}%`), 'Research output only. Clinical interpretation requires a qualified clinician.'];
        lines.forEach(line => { const p = document.createElement('p'); p.textContent = line; details.append(p); });
        document.querySelector('#historyDialog').showModal();
      });
      row.append(button);
    });
    document.querySelector('#clearHistory').addEventListener('click', async () => {
      if (!window.confirm('Clear all saved analysis summaries from this computer?')) return;
      const response = await fetch('/api/history', { method: 'DELETE' });
      if (!response.ok) return showToast('Could not clear history.');
      loadHistory();
    });
  } catch { panel.innerHTML = '<div class="empty-library">Could not load local history.</div>'; }
}
function escapeHtml(value) { const node = document.createElement('span'); node.textContent = value; return node.innerHTML; }
const views = {
  workspace: ['Imaging analysis', '', ''],
  history: ['Recent studies', 'Locally recorded model runs; image files are not retained.', ''],
  models: ['Model library', 'Research classifiers referenced by the Sehat Saathi project.', '<div class="model-list"><div class="model-row"><span class="model-symbol">◉</span><div><b>Pneumonia screening</b><small>Chest X-ray · Normal / Pneumonia</small></div><span class="status-badge">RESEARCH</span></div><div class="model-row"><span class="model-symbol">◉</span><div><b>Tuberculosis screening</b><small>Chest X-ray · Normal / Tuberculosis</small></div><span class="status-badge">RESEARCH</span></div><div class="model-row"><span class="model-symbol">◉</span><div><b>Brain tumor classification</b><small>Brain MRI · Glioma / Meningioma / Tumor</small></div><span class="status-badge">RESEARCH</span></div><p class="model-note">ResNet50 checkpoints from the referenced project. Research outputs require independent validation before any clinical interpretation.</p></div>']
};
document.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item === button));
  const view = button.dataset.view; const workspace = view === 'workspace';
  document.querySelector('#workspaceView').hidden = !workspace; document.querySelector('#altView').hidden = workspace;
  document.querySelector('#breadcrumbTitle').textContent = views[view][0]; document.querySelector('#altTitle').textContent = views[view][0];
  document.querySelector('#altCopy').textContent = views[view][1]; document.querySelector('#altPanel').innerHTML = views[view][2];
  if (view === 'history') loadHistory();
  if (view === 'models') fetch('/api/models').then(r => r.json()).then(({ models }) => { document.querySelectorAll('.model-row').forEach((row, i) => { const badge = row.querySelector('.status-badge'); badge.textContent = models[i]?.available ? 'READY' : 'WEIGHTS MISSING'; }); }).catch(() => {});
}));

fetch('/api/health').then(r => r.json()).then(data => {
  const missing = Object.values(data.models).filter(item => !item.available).length;
  if (missing) showToast(`${missing} model checkpoints missing. See README to install.`);
}).catch(() => showToast('Open this project through run.ps1 so the API is available.'));
window.addEventListener('beforeunload', () => { if (imageUrl) URL.revokeObjectURL(imageUrl); });
const apiBase = window.SEHAT_API_BASE || '';
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init) => nativeFetch(typeof input === 'string' && input.startsWith('/api/') ? apiBase + input : input, init);
