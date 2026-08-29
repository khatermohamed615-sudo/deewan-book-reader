# ديوان — قارئ الكتب الناطق

تطبيق ويب: رفع كتاب PDF → استخراج النص → تلخيص وتشخيص عبر Claude → استماع بصوت مجاني أو صوت طبيعي (ElevenLabs).

## التشغيل محليًا
```
npm install
cp .env.example .env   # وحط مفتاح Anthropic بتاعك جوه .env
npm start
```
يفتح على http://localhost:3000

## النشر على Railway
1. ارفع المشروع على GitHub (ريبو جديد، زي "deewan-book-reader")
2. من Railway: New Project → Deploy from GitHub repo → اختار الريبو
3. من تبويب Variables في Railway، ضيف:
   - `ANTHROPIC_API_KEY` = مفتاح Anthropic API بتاعك (من console.anthropic.com)
4. Railway هيبني وينشر المشروع تلقائي، وهيديك رابط زي `https://deewan-production.up.railway.app`

## ملاحظات
- الكتب المدعومة: PDF بنص حقيقي (مش صور سكانر) — لسه محتاجين OCR للنوع ده
- الحد الأقصى لحجم الملف: 40MB
- الصوت المجاني شغال فورًا من غير أي إعداد، والصوت المدفوع محتاج المستخدم يحط مفتاح ElevenLabs بتاعه في الواجهة وقت الاستخدام
