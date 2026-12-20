import {setMedicalText} from './measurements.js';
function pair(en,ur) { return {en,ur}; }
export const messages = {
  opening:pair('Preparing your preview…','آپ کی رپورٹ دکھائی جا رہی ہے…'),
  checking:pair('Preparing the pages…','صفحات تیار ہو رہے ہیں…'),
  sending:pair('Reading your report…','آپ کی رپورٹ پڑھی جا رہی ہے…'),
  one:pair('Choose one report at a time. Combine related pages into a PDF.','ایک وقت میں ایک رپورٹ چنیں۔ متعلقہ صفحات ایک پی ڈی ایف میں جمع کریں۔'),
  invalid:pair('We couldn’t open this file. Try a different copy or a clear photo of the page.','فائل نہیں کھلی۔ دوسری کاپی یا صفحے کی صاف تصویر استعمال کریں۔'),
  format:pair('Choose a PDF, JPG, PNG or WebP file. Convert HEIC photos to JPG first.','پی ڈی ایف، جے پی جی، پی این جی یا ویب پی فائل چنیں۔'),
  size:pair('This file is over 12 MB. Choose a smaller file.','فائل ۱۲ ایم بی سے بڑی ہے۔ چھوٹی فائل چنیں۔'),
  many:pair('This PDF has more than 6 pages. Split it into shorter sections first.','اس پی ڈی ایف میں ۶ سے زیادہ صفحات ہیں۔ اسے چھوٹے حصوں میں تقسیم کریں۔'),
  locked:pair('This PDF is password protected. Use an unlocked copy or a clear photo.','یہ فائل پاس ورڈ سے بند ہے۔ کھلی کاپی یا صاف تصویر استعمال کریں۔'),
  large:pair('These images are too large to send together. Try fewer pages or a smaller copy.','یہ تصاویر ایک ساتھ بھیجنے کے لیے بہت بڑی ہیں۔ کم صفحات چنیں۔'),
  consent:pair('Confirm that you have permission before sending.','بھیجنے سے پہلے اجازت کی تصدیق کریں۔'),
  setup:pair('AI is not configured or the key or model is unavailable. Ask the site owner to check the Gemini settings.','مصنوعی ذہانت دستیاب نہیں۔ ویب سائٹ کے منتظم سے جیمنائی کی ترتیبات چیک کروائیں۔'),
  unrelated:pair('We couldn’t identify a written medical report. Use a clear photo or PDF of the written findings, rather than a scan or X-ray alone.','تحریری میڈیکل رپورٹ نہیں ملی۔ صرف ایکسرے یا اسکین کی بجائے لکھی ہوئی رپورٹ بھیجیں۔'),
  unreadable:pair('The text is hard to read. Try a well-lit photo with the full page in focus.','تحریر واضح نہیں ہے۔ اچھی روشنی میں پورے صفحے کی صاف تصویر لیں۔'),
  busy:pair('The AI service is busy or has reached its quota. Please try again later.','سروس مصروف ہے یا استعمال کی حد پوری ہو گئی ہے۔ کچھ دیر بعد دوبارہ کوشش کریں۔'),
  unclear:pair('We couldn’t get a complete explanation. Check the preview and try fewer pages or a clearer copy.','مکمل وضاحت نہیں مل سکی۔ کم صفحات یا زیادہ صاف کاپی کے ساتھ کوشش کریں۔'),
  provider:pair('The AI service couldn’t finish. Please try again in a few minutes.','سروس وضاحت مکمل نہیں کر سکی۔ چند منٹ بعد دوبارہ کوشش کریں۔'),
  timeout:pair('Reading took too long. Try fewer pages at a time.','زیادہ وقت لگ رہا ہے۔ ایک وقت میں کم صفحات بھیجیں۔'),
  network:pair('We couldn’t reach the service. Check your connection and try again.','سروس سے رابطہ نہیں ہو سکا۔ اپنا انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔')
};

// Only used when the reader explicitly chooses the fictional example.
export function sample(language) {
  const t = (en,ur) => language==='ur' ? ur : en;
  return {
    language, status:'ok',limitations:'',
    summary:t('This sample checks three parts of the blood. Hemoglobin is below the range on this example report. The other two values are within their printed ranges.',
      'اس فرضی رپورٹ میں خون کے تین اجزا کی جانچ کی گئی ہے۔ ہیموگلوبن دی گئی حد سے کم ہے۔ باقی دونوں نتائج درج شدہ حدود کے اندر ہیں۔'),
    findings:[
      {name:t('Hemoglobin','ہیموگلوبن'), reading:'11.2 g/dL', range:'12–16 g/dL',page:1,
        meaning:t('Hemoglobin carries oxygen in red blood cells. The number is below this lab’s range. The report alone cannot tell us why.',
          'ہیموگلوبن خون کے سرخ خلیوں میں آکسیجن لے جاتا ہے۔ اس مثال میں اس کی مقدار کم ہے۔ صرف اس ٹیسٹ سے وجہ معلوم نہیں ہوتی۔')},
      {name:t('White blood cells','خون کے سفید خلیے'),reading:'7.4 × 10⁹/L',range:'4–11 × 10⁹/L',page:1,
        meaning:t('These cells help your body fight infection. This count falls within the printed range.',
          'یہ خلیے جسم کو انفیکشن سے لڑنے میں مدد دیتے ہیں۔ ان کی تعداد دی گئی حد کے اندر ہے۔')},
      {name:t('Platelets','پلیٹ لیٹس'),reading:'250 × 10⁹/L',range:'150–400 × 10⁹/L',page:1,
        meaning:t('Platelets help blood form clots to stop bleeding. This count is within the printed range.',
          'پلیٹ لیٹس خون جمنے اور بہنا روکنے میں مدد دیتے ہیں۔ یہ تعداد دی گئی حد کے اندر ہے۔')}
    ],
    questions:[t('What could the low hemoglobin number mean in my case?','میرے لیے کم ہیموگلوبن کا کیا مطلب ہو سکتا ہے؟'),
      t('How do these values compare with my last blood test?','میرے پچھلے ٹیسٹ کی نسبت ان نتائج میں کیا فرق ہے؟')]
  };
}

function add(parent,tag,text,style) {
  const item = document.createElement(tag);
  if (text) setMedicalText(item,text);
  if (style) item.className = style;
  parent.append(item);
  return item;
}

// Treat all provider output as text. Isolate numbers from right-to-left labels.
export function showResult(root, result) {
  const ur = result.language === 'ur';
  const t = (en,urdu) => ur ? urdu : en;
  root.replaceChildren();
  root.lang = result.language;
  root.dir = ur ? 'rtl' : 'ltr';
  if (result.limitations) {
    add(root,'p',t('Incomplete reading — ','نامکمل وضاحت — ')+result.limitations,'warning');
  }
  add(root,'p',result.summary,'summary');
  add(root,'h2',t('What the findings mean','نتائج کا مطلب'));
  for (const [index,item] of result.findings.entries()) {
    const section = add(root,'section','','finding');
    section.id = 'finding-' + (index+1);
    section.tabIndex = -1;
    const heading = add(section,'div','','heading');
    add(heading,'h3',item.name).dir = 'auto';
    add(heading,'span',t('Page ','صفحہ ')+item.page);
    if (item.reading || item.range) {
      const row = add(section,'div','','numbers');
      for (const [label,value] of [[t('Result','نتیجہ'),item.reading],[t('Lab range','لیب کی حد'),item.range]]) {
        if (value) add(add(row,'span',label+'  '),'bdi',value).dir='ltr';
      }
    }
    add(section,'p',item.meaning);
  }
  add(root,'h2',t('Questions for your health worker','ڈاکٹر سے پوچھنے کے لیے سوالات'));
  const list = add(root,'ul');
  for (const question of result.questions) add(list,'li',question);
}
