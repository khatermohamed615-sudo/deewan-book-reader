require('dotenv').config();
const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const Anthropic = require('@anthropic-ai/sdk');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024 } // 40MB
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// رفع الكتاب واستخراج النص
app.post('/api/extract', upload.single('book'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'مفيش ملف متبعت.' });
    }
    if (req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ error: 'الملف لازم يكون PDF.' });
    }

    const data = await pdfParse(req.file.buffer);
    const text = (data.text || '').trim();

    if (text.length < 50) {
      return res.status(422).json({
        error: 'مش لاقي نص كافي في الملف. يمكن يكون الكتاب صور ممسوحة (سكانر) — ده لسه مش مدعوم.'
      });
    }

    res.json({
      text,
      pages: data.numpages,
      charCount: text.length
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'حصل خطأ أثناء قراءة الملف: ' + err.message });
  }
});

// تلخيص وتشخيص النص
app.post('/api/summarize', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.length < 50) {
      return res.status(400).json({ error: 'مفيش نص كافي للتلخيص.' });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({
        error: 'مفتاح Anthropic API مش متضاف على السيرفر. ضيف ANTHROPIC_API_KEY في إعدادات Railway.'
      });
    }

    const trimmed = text.slice(0, 100000);

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1200,
      messages: [
        {
          role: 'user',
          content:
            'دا نص مستخرج من كتاب PDF. اكتب تشخيصًا وتلخيصًا للكتاب بالعربي على الشكل ده بالظبط:\n' +
            '١. نبذة عامة عن الكتاب (٢-٣ جمل)\n' +
            '٢. أهم ٤-٦ أفكار أو نقاط رئيسية (نقاط)\n' +
            '٣. لمين الكتاب ده مناسب\n\n' +
            'خليك مختصر وواضح ومباشر. النص:\n\n' + trimmed
        }
      ]
    });

    const summary = message.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('\n')
      .trim();

    res.json({ summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'حصل خطأ أثناء التلخيص: ' + err.message });
  }
});

// وكيل (proxy) لـ ElevenLabs عشان المفتاح ميتبعتش من المتصفح مباشرة لو المستخدم مش عايز يحطه في الفرونت
app.post('/api/tts-eleven', express.json(), async (req, res) => {
  try {
    const { text, apiKey, voiceId } = req.body;
    if (!apiKey || !text) {
      return res.status(400).json({ error: 'محتاج نص ومفتاح API.' });
    }
    const voice = voiceId || '21m00Tcm4TlvDq8ikWAM';

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2'
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: 'ElevenLabs: ' + errText });
    }

    const arrayBuffer = await response.arrayBuffer();
    res.set('Content-Type', 'audio/mpeg');
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'حصل خطأ أثناء توليد الصوت: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log(`ديوان شغال على بورت ${PORT}`);
});
