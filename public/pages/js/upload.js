import {setMedicalText} from '../../measurements.js';
const element = id => document.getElementById(id);
const picker = element('test');
const language = element('language');
const submit = element('submit');
const chosen = () => MEDICAL_TESTS.find(test => test.id === picker.value);
const urdu = () => language.value === 'ur';
const names = {ai:'AI explanation',cache:'Saved AI explanation',sample:'Built-in example · AI unavailable'};
const urNames = {ai:'مصنوعی ذہانت کی وضاحت',cache:'محفوظ شدہ وضاحت',sample:'پہلے سے لکھی گئی مثال • اے آئی دستیاب نہیں'};
for (const test of MEDICAL_TESTS) picker.add(new Option(test.name,test.id));
const requested = new URLSearchParams(location.search).get('test');
picker.value = MEDICAL_TESTS.some(t => t.id === requested) ? requested : 'hemoglobin';

function preview() {
  const test = chosen();
  const ur = urdu();
  element('words').dir = ur ? 'rtl' : 'ltr';
  element('words').lang = ur ? 'ur' : 'en';
  element('sample-label').textContent = ur ? 'مثالی نتیجہ' : 'Example result';
  element('value').textContent = test.value + ' ' + test.unit;
  setMedicalText(element('range'),(ur ? 'مثالی حد • ' : 'Example range • ') + test.referenceRange);
  element('source').textContent = ur ? 'نمونہ' : 'Reading the numbers';
  element('heading').textContent = ur ? test.ur.name : test.name;
  const comparison = ur ? {normal:'کے اندر',below:'سے کم',above:'سے زیادہ'} : {normal:'within',below:'below',above:'above'};
  element('meaning').textContent = ur
    ? 'یہ فرضی نتیجہ دی گئی حد ' + comparison[test.category] + ' ہے۔ وضاحت کے لیے بٹن دبائیں۔'
    : 'This fictional value is ' + comparison[test.category] + ' the example range. Choose “Explain this test” to learn what it measures.';
  element('ask').hidden = true;
  element('notice').textContent = ur ? 'یہ صرف سیکھنے کی مثال ہے۔ اپنے نتائج ڈاکٹر سے سمجھیں۔' :
    'Lab ranges vary. AI can make mistakes. Discuss real results with a health worker.';
  submit.textContent = ur ? 'ٹیسٹ کی وضاحت کریں' : 'Explain this test →';
}
picker.onchange = language.onchange = preview;
preview();

element('explain').onsubmit = async event => {
  event.preventDefault();
  const test = chosen();
  const ur = urdu();
  picker.disabled = language.disabled = submit.disabled = true;
  element('ask').hidden = true;
  element('source').textContent = submit.textContent = ur ? 'انتظار کریں…' : 'Preparing explanation…';
  let data;
  try {
    const response = await fetch('/api/explain',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:test.id,language:language.value}),signal:AbortSignal.timeout(22000)
    });
    if (!response.ok) throw Error();
    data = await response.json();
    if (!Object.hasOwn(names,data.source) || !data.explanation || !data.question) throw Error();
  } catch {
    data = {...(ur ? test.ur : test),source:'sample'};
  } finally {
    picker.disabled = language.disabled = submit.disabled = false;
  }
  preview();
  element('source').textContent = (ur ? urNames : names)[data.source];
  let explanation = data.explanation;
  if (data.source === 'sample') {
    explanation += ' ' + (ur
      ? 'یہ فرضی نتیجہ دی گئی حد ' + ({normal:'کے اندر',below:'سے کم',above:'سے زیادہ'})[test.category] + ' ہے۔'
      : 'This fictional result is ' + (test.category === 'normal' ? 'within' : test.category) + ' the example range.');
  }
  setMedicalText(element('meaning'),explanation);
  element('ask-label').textContent = ur ? 'ڈاکٹر سے پوچھیں' : 'Ask a health worker';
  setMedicalText(element('question'),data.question);
  element('visit').textContent = ur ? 'سوال ساتھ لے جائیں' : 'Take this question to my visit';
  element('visit').href = '../../formValidation/038_Haris.html#question=' + encodeURIComponent(data.question);
  element('ask').hidden = false;
  element('heading').focus();
};
