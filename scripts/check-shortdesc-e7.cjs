// چک رفتاری برش جمله‌ای shortDescOf — تابع واقعی از سورس استخراج و eval می‌شود
const fs = require('fs');
const src = fs.readFileSync('/home/z/my-project/public/assets/js/views/intervention-library.js', 'utf8');
const m = src.match(/function shortDescOf[\s\S]*?\n}/);
if (!m) { console.error('shortDescOf پیدا نشد'); process.exit(1); }
eval(m[0]);

const long = 'کارت تمرین تطبیق صداها برای پایهٔ اول طراحی شده است. درمانگر هر جلسه پنج دقیقه اجرا می‌کند. اگر کودک سه بار پیاپی خطا کرد، سرعت را نصف کنید و برگردید به جفت‌های دوبیتی ساده‌تر تا موفقیت تضمین شود و انگیزه افت نکند.';
const noSentence = 'تمرین تطبیق صدا با نمرهٔ ۱.۵ در جدول پیشرفت ثبت می‌شود و ادامهٔ توضیحی که هیچ نقطه‌ای در آن نیست و همین‌طور کش می‌آید تا از مرز صد و چهل نویسه عبور کند و باز هم ادامه دارد و تمام نمی‌شود در این متن بلند بی‌نشانه';
const mid = 'توضیح کوتاه.';
const qMark = 'آیا کودک دو حرف را جا می‌اندازد؟ این کارت نشانه‌ها را می‌سنجد و نتیجه را برای جلسهٔ بعد روشن می‌کند تا درمانگر بداند کجا ایستاده‌اند و چه چیزی را تمرین کند در ادامهٔ کار';

console.log('A (برش روی آخرین جملهٔ کامل):', JSON.stringify(shortDescOf(long)));
console.log('B (بدون جملهٔ کامل → برش قدیمی):', JSON.stringify(shortDescOf(noSentence)));
console.log('C (کوتاه، دست‌نخورده):', JSON.stringify(shortDescOf(mid)));
console.log('D (پرسش وسط متن):', JSON.stringify(shortDescOf(qMark)));

const a = shortDescOf(long);
console.assert(a.startsWith('کارت تمرین تطبیق صداها برای پایهٔ اول طراحی شده است. درمانگر هر جلسه پنج دقیقه اجرا می‌کند.'), 'A باید روی پایان جملهٔ دوم ببرد');
console.assert(!a.includes('سه بار پیاپی'), 'A نباید متن جملهٔ سوم را ببرد');
console.assert(shortDescOf(noSentence).endsWith('…'), 'B همیشه سه‌نقطه دارد');
console.assert(shortDescOf(mid) === 'توضیح کوتاه.', 'C کوتاه دست‌نخورده');
console.assert(shortDescOf(qMark).includes('جا می‌اندازد؟'), 'D روی «؟» ببرد');
console.log('ALL-ASSERTIONS-DONE');
