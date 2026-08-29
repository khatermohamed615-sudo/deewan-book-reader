let extractedText = "";
let summaryText = "";
let isPaused = false;
let voiceMode = 'free';

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const fileChipWrap = document.getElementById('fileChipWrap');
const uploadSpinner = document.getElementById('uploadSpinner');
const uploadStatusText = document.getElementById('uploadStatusText');
const summarizeBtn = document.getElementById('summarizeBtn');
const sumSpinner = document.getElementById('sumSpinner');
const sumStatusText = document.getElementById('sumStatusText');
const summaryBox = document.getElementById('summaryBox');
const playBtn = document.getElementById('playBtn');
const playerRow = document.getElementById('playerRow');
const pauseBtn = document.getElementById('pauseBtn');
const progressFill = document.getElementById('progressFill');
const voiceFree = document.getElementById('voiceFree');
const voicePremium = document.getElementById('voicePremium');
const premiumKeyRow = document.getElementById('premiumKeyRow');

fileInput.addEventListener('change', e => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

voiceFree.addEventListener('click', () => {
  voiceMode = 'free';
  voiceFree.classList.add('active');
  voicePremium.classList.remove('active');
  premiumKeyRow.style.display = 'none';
});
voicePremium.addEventListener('click', () => {
  voiceMode = 'premium';
  voicePremium.classList.add('active');
  voiceFree.classList.remove('active');
  premiumKeyRow.style.display = 'block';
});

async function handleFile(file){
  if (file.type !== 'application/pdf'){
    uploadStatusText.textContent = 'الملف لازم يكون PDF.';
    return;
  }

  fileChipWrap.innerHTML = `<div class="file-chip"><span>📄 ${file.name}</span><button id="removeFile">إزالة</button></div>`;
  document.getElementById('removeFile').addEventListener('click', () => {
    fileChipWrap.innerHTML = '';
    extractedText = '';
    summarizeBtn.disabled = true;
    fileInput.value = '';
  });

  uploadSpinner.classList.add('on');
  uploadStatusText.textContent = 'جاري رفع الكتاب واستخراج النص...';
  summarizeBtn.disabled = true;

  const formData = new FormData();
  formData.append('book', file);

  try {
    const res = await fetch('/api/extract', { method: 'POST', body: formData });
    const data = await res.json();
    uploadSpinner.classList.remove('on');

    if (!res.ok){
      uploadStatusText.textContent = data.error || 'حصل خطأ غير متوقع.';
      return;
    }

    extractedText = data.text;
    uploadStatusText.textContent = `تم استخراج ${data.charCount.toLocaleString()} حرف من ${data.pages} صفحة.`;
    summarizeBtn.disabled = false;
  } catch (err){
    uploadSpinner.classList.remove('on');
    uploadStatusText.textContent = 'حصل خطأ أثناء الاتصال بالسيرفر: ' + err.message;
  }
}

summarizeBtn.addEventListener('click', async () => {
  if (!extractedText) return;
  sumSpinner.classList.add('on');
  sumStatusText.textContent = 'جاري تحليل الكتاب وتلخيصه...';
  summarizeBtn.disabled = true;
  summaryBox.textContent = '';

  try {
    const res = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: extractedText })
    });
    const data = await res.json();

    if (!res.ok){
      sumStatusText.textContent = data.error || 'حصل خطأ غير متوقع أثناء التلخيص.';
      return;
    }

    summaryText = data.summary;
    summaryBox.textContent = summaryText;
    playBtn.disabled = false;
    sumStatusText.textContent = 'تم التلخيص بنجاح.';
  } catch (err){
    sumStatusText.textContent = 'حصل خطأ أثناء الاتصال بالسيرفر: ' + err.message;
  } finally {
    sumSpinner.classList.remove('on');
    summarizeBtn.disabled = false;
  }
});

playBtn.addEventListener('click', () => {
  if (!summaryText) return;

  if (voiceMode === 'premium'){
    const key = document.getElementById('elevenKey').value.trim();
    if (!key){
      alert('مفيش مفتاح ElevenLabs متسجل — هنستخدم الصوت المجاني بدل منه.');
      playWithWebSpeech();
      return;
    }
    playWithElevenLabs(key);
  } else {
    playWithWebSpeech();
  }
});

function playWithWebSpeech(){
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(summaryText);
  utterance.lang = 'ar-SA';
  utterance.rate = 0.95;
  playerRow.style.display = 'flex';
  progressFill.style.width = '0%';
  isPaused = false;
  pauseBtn.textContent = '⏸';

  const totalLen = summaryText.length;
  utterance.onboundary = (e) => {
    const pct = Math.min(100, (e.charIndex / totalLen) * 100);
    progressFill.style.width = pct + '%';
  };
  utterance.onend = () => { progressFill.style.width = '100%'; };
  window.speechSynthesis.speak(utterance);

  pauseBtn.onclick = () => {
    if (!isPaused){ window.speechSynthesis.pause(); isPaused = true; pauseBtn.textContent = '▶'; }
    else { window.speechSynthesis.resume(); isPaused = false; pauseBtn.textContent = '⏸'; }
  };
}

async function playWithElevenLabs(key){
  playerRow.style.display = 'flex';
  progressFill.style.width = '10%';
  try {
    const res = await fetch('/api/tts-eleven', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: summaryText, apiKey: key })
    });
    if (!res.ok){
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'تعذّر الاتصال بـ ElevenLabs');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    progressFill.style.width = '0%';
    audio.ontimeupdate = () => {
      progressFill.style.width = ((audio.currentTime / audio.duration) * 100) + '%';
    };
    audio.play();
    pauseBtn.onclick = () => {
      if (audio.paused){ audio.play(); pauseBtn.textContent = '⏸'; }
      else { audio.pause(); pauseBtn.textContent = '▶'; }
    };
  } catch (err){
    alert(err.message + ' — هنجرب الصوت المجاني بدل منه.');
    playWithWebSpeech();
  }
}
