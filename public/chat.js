import {setMedicalText} from './measurements.js';
// Each reading owns one conversation in this tab. Never save chat to disk or a URL.
const $ = id => document.getElementById(id);
const root = $('chat');
const input = $('question');
const log = $('chat-log');
let language = 'en';
let context = null;
let demo = false;
let recent = [];
let pending = null;
let failure = '';
const text = (en,ur) => language === 'ur' ? ur : en;

function setLanguage(next) {
  language = next;
  root.lang = language;
  root.dir = text('ltr','rtl');
  $('chat-en').setAttribute('aria-pressed',String(next === 'en'));
  $('chat-ur').setAttribute('aria-pressed',String(next === 'ur'));
  $('reply-label').textContent = text('Reply in','جواب کی زبان');
  $('chat-title').textContent = demo ? text('Sample chat','نمونہ گفتگو') : text('Ask about this report','رپورٹ کے بارے میں پوچھیں');
  $('chat-hint').textContent = demo
    ? text('Choose a practice question. These answers are built in.', 'نمونے کا سوال چنیں۔ یہاں جوابات پہلے سے لکھے ہوئے ہیں۔')
    : text('Gemini receives your question, report findings and recent chat. Leave out personal details.',
           'آپ کا سوال، رپورٹ کے نتائج اور حالیہ گفتگو جیمنائی کو بھیجے جاتے ہیں۔ ذاتی معلومات نہ لکھیں۔');
  input.placeholder = text('Ask a follow-up question…','مزید سوال پوچھیں…');
  input.setAttribute('aria-label',text('Question about this report','اس رپورٹ کے بارے میں سوال'));
  $('ask-label').textContent = text('Send','بھیجیں');
  $('stop-chat').textContent = text('Stop','روکیں');
  $('clear-chat').textContent = text('Clear chat','گفتگو صاف کریں');
  $('chat-note').textContent = demo
    ? text('Free-text chat is available after uploading a report.', 'اپنا سوال لکھنے کے لیے پہلے رپورٹ اپ لوڈ کریں۔')
    : text('AI may be wrong. Check with a health professional.', 'اے آئی غلطی کر سکتی ہے۔ ڈاکٹر سے تصدیق کریں۔');
  starters();
  refresh();
}

function starters() {
  const box = $('chat-starters');
  box.replaceChildren();
  const choices = demo
    ? [text('Which result is low?', 'کون سا نتیجہ کم ہے؟'), text('What are platelets?', 'پلیٹ لیٹس کیا ہیں؟')]
    : [text('What stands out?', 'کون سی بات اہم ہے؟'), text('What should I ask my doctor?', 'میں ڈاکٹر سے کیا پوچھوں؟')];
  choices.forEach((label,i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = ()=>{
      if (demo) {
        bubble('user',label,language);
        const reply = i === 0
          ? text('Hemoglobin is 11.2 g/dL, below the example range of 12–16 g/dL. The test alone does not explain why.',
                 'ہیموگلوبن کی مقدار 11.2 g/dL ہے، جو نمونے کی حد 12–16 g/dL سے کم ہے۔ صرف اس ٹیسٹ سے وجہ معلوم نہیں ہوتی۔')
          : text('Platelets help blood clot to stop bleeding. The sample count is within the printed range.',
                 'پلیٹ لیٹس خون کو جمنے میں مدد دیتے ہیں۔ اس مثال میں ان کی تعداد دی گئی حد کے اندر ہے۔');
        bubble('assistant',reply,language,[i === 0 ? 1 : 3]);
        refresh();
      } else {
        input.value = label;
        refresh();
        input.focus();
      }
    };
    box.append(button);
  });
}

function refresh() {
  log.hidden = !log.childElementCount;
  $('chat-starters').hidden = !demo && (!log.hidden || Boolean(input.value));
  $('chat-form').hidden = demo;
  input.readOnly = Boolean(pending);
  $('ask').hidden = Boolean(pending);
  $('ask').disabled = Boolean(pending) || !input.value.trim();
  $('stop-chat').hidden = !pending;
  $('clear-chat').hidden = log.hidden && !input.value && !failure;
  const status = $('chat-status');
  status.hidden = !pending && !failure;
  status.classList.toggle('trouble',Boolean(failure));
  status.textContent = pending ? text('Reading your question…','آپ کا سوال پڑھا جا رہا ہے…')
    : failure ? errorMessage(failure) : '';
}

function errorMessage(code) {
  switch (code) {
    case 'busy': return text('The AI service is busy. Try again later.','سروس مصروف ہے۔ کچھ دیر بعد کوشش کریں۔');
    case 'setup': return text('The Gemini key or model is unavailable. Check the server settings.','جیمنائی دستیاب نہیں۔ سرور کی ترتیبات چیک کریں۔');
    case 'unclear': return text('I couldn’t verify the reply. Try asking about one finding.','جواب کی تصدیق نہیں ہو سکی۔ کسی ایک نتیجے کے بارے میں پوچھیں۔');
    case 'invalid': return text('Try a shorter question about this report.','اس رپورٹ کے بارے میں چھوٹا سوال پوچھیں۔');
    case 'timeout': return text('The reply took too long. Please try again.','جواب میں زیادہ وقت لگ گیا۔ دوبارہ کوشش کریں۔');
    default: return text('No reply received. Check your connection and try again.','جواب نہیں ملا۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔');
  }
}

function bubble(who, copy, lang, sources=[]) {
  const row = document.createElement('div');
  row.className = 'turn ' + who;
  const message = document.createElement('p');
  setMedicalText(message,copy);
  // Urdu answers can start with an English test name. Keep the paragraph RTL.
  message.dir = who === 'user' ? 'auto' : (lang === 'ur' ? 'rtl' : 'ltr');
  message.lang = who === 'user' ? (/\p{Script=Arabic}/u.test(copy) ? 'ur' : 'en') : lang;
  row.append(message);
  for (const id of sources) {
    const finding = context.findings[id-1];
    const source = document.createElement('button');
    source.type = 'button';
    source.className = 'source-link';
    source.textContent = (lang === 'ur' ? 'صفحہ ' : 'Page ') + finding.page + ' · ' + finding.name;
    source.dir = lang === 'ur' ? 'rtl' : 'ltr';
    source.lang = lang;
    source.onclick = ()=>{
      const target = $('finding-'+id);
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center'});
    };
    row.append(source);
  }
  log.hidden = false;
  log.append(row);
  log.scrollTop = log.scrollHeight;
  return row;
}

function stop(restore) {
  if (!pending) return;
  const work = pending;
  pending = null;
  work.controller.abort();
  work.row.remove();
  if (restore) input.value = work.question;
}
function reset() {
  stop(false);
  recent = [];
  failure = '';
  input.value = '';
  log.replaceChildren();
  refresh();
}
export function closeChat() {
  reset();
  context = null;
  root.hidden = true;
  $('chat-starters').replaceChildren();
}
export function showChat(result, example, lang) {
  // The language switch can re-render the same reading without discarding its chat.
  if (!context || example !== demo || (!example && result !== context)) reset();
  demo = example;
  context = result;
  root.hidden = false;
  $('jump-label').textContent = example
    ? (lang === 'ur' ? 'نمونہ گفتگو دیکھیں' : 'Try a sample question')
    : (lang === 'ur' ? 'سوال پوچھیں' : 'Ask a question');
  setLanguage(lang);
}

function focusChat() {
  root.scrollIntoView({block:'center'});
  (demo ? $('chat-title') : input).focus({preventScroll:true});
}
$('open-chat').onclick = focusChat;
$('chat-en').onclick = ()=>setLanguage('en');
$('chat-ur').onclick = ()=>setLanguage('ur');
$('clear-chat').onclick = ()=>{reset(); focusChat();};
$('stop-chat').onclick = ()=>{stop(true); refresh(); input.focus();};
input.oninput = ()=>{failure=''; refresh();};
input.onkeydown = e=>{
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!pending && input.value.trim()) $('chat-form').requestSubmit();
  }
};

$('chat-form').onsubmit = async event=>{
  event.preventDefault();
  const question = input.value.trim();
  if (!context || demo || pending || !question || question.length>600) return;
  const requested = language;
  const {summary,limitations,findings} = context;
  const work = {controller:new AbortController(),question,row:bubble('user',question,requested)};
  pending = work;
  failure = '';
  input.value = '';
  refresh();
  $('chat-form').scrollIntoView({block:'nearest'});
  try {
    const response = await fetch('/api/chat',{
      method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.any([work.controller.signal,AbortSignal.timeout(55000)]),
      body:JSON.stringify({report:{summary,limitations,findings},language:requested,history:recent,question})
    });
    const body = await response.json();
    if (pending !== work) return;
    if (!response.ok) throw Error(body.error || 'provider');
    if (body.language !== requested || typeof body.answer !== 'string' || !body.answer.trim() ||
        !Array.isArray(body.sources) || body.sources.some(id=>!Number.isInteger(id) || !findings[id-1])) {
      throw Error('unclear');
    }
    bubble('assistant',body.answer,requested,body.sources);
    recent = [...recent,{question,answer:body.answer}].slice(-5);
  } catch (e) {
    if (pending !== work) return;
    work.row.remove();
    input.value = question;
    failure = e.name === 'TimeoutError' ? 'timeout' : e.message;
  } finally {
    if (pending === work) {
      pending = null;
      refresh();
      if (root.getBoundingClientRect().bottom>0 && root.getBoundingClientRect().top<innerHeight) {
        $('chat-form').scrollIntoView({block:'nearest'});
      }
    }
  }
};
