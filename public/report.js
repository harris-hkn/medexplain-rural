import {loadPages,paint,encodePages,release} from './pages.js';
import {messages,sample,showResult} from './reading.js';
import {showChat,closeChat} from './chat.js';

const $ = id => document.getElementById(id);
const preview = $('preview');
let lang = 'en';
let view = 'start';
let pages = [], index = 0;
let zoomed = false;
let result = null, example = false, marking = false, drag = null;
let active = null, stage = '', errorCode = '';
const t = (english,urdu) => lang === 'ur' ? urdu : english;

function display(section) {
  view = section;
  for (const id of ['start','review','busy','result']) $(id).hidden = section !== id;
  showError('');
  const heading = $(section).querySelector('h1, h2');
  heading?.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function showError(code) {
  errorCode = code;
  $('error').hidden = !code;
  $('error').textContent = code ? (messages[code] || messages.invalid)[lang] : '';
  if (code) $('error').focus();
}
function busy(message) {
  stage = message;
  $('progress').textContent = messages[message][lang];
  $('progress-info').textContent = message === 'sending'
    ? t('You can cancel waiting. Pages already sent cannot be recalled.','انتظار ختم کیا جا سکتا ہے۔ بھیجے گئے صفحات واپس نہیں لیے جا سکتے۔')
    : t('Your file is still on this device.','فائل ابھی آپ کے آلے پر ہے۔');
}
function language(value) {
  lang = value;
  document.documentElement.lang = lang;
  document.documentElement.dir = t('ltr','rtl');
  document.title = t('Explain a medical report','میڈیکل رپورٹ سمجھیں') + ' | MedExplain Rural';
  for (const el of document.querySelectorAll('[data-ur]')) {
    el.dataset.en ??= el.textContent;
    el.textContent = t(el.dataset.en,el.dataset.ur);
  }
  $('en').setAttribute('aria-pressed',String(lang==='en'));
  $('ur').setAttribute('aria-pressed',String(lang==='ur'));
  $('help-open').setAttribute('aria-label', t('How it works','طریقہ کار'));
  if (view==='review') draw();
  if (view==='busy') busy(stage);
  if (view==='result') render();
  if (errorCode) showError(errorCode);
}
$('en').onclick = () => language('en');
$('ur').onclick = () => language('ur');
$('help-open').onclick = () => $('help').showModal();
$('print').onclick = () => window.print();

function resetConsent() {
  $('approve').checked = false;
  $('send').disabled = true;
}
function erase() {
  closeChat();
  active?.abort();
  active = null;
  release(pages);
  pages = [];
  index = 0;
  zoomed = false;
  marking = false;
  drag = null;
  preview.width = preview.height = 0;
  result = null;
  example = false;
  $('output').replaceChildren();
  $('file').value = '';
  resetConsent();
}
function clear() {
  erase();
  display('start');
  $('browse').focus({preventScroll:true});
}
$('discard').onclick = $('clear').onclick = clear;
window.addEventListener('pagehide',erase);
window.addEventListener('pageshow', e=>{if (e.persisted) clear();});

async function choose(files) {
  if (view !== 'start') return;
  if (files.length !== 1) return showError('one');
  erase();
  const work = active = new AbortController();
  busy('opening');
  display('busy');
  try {
    const loaded = await loadPages(files[0], work.signal);
    if (active !== work) return release(loaded);
    pages = loaded;
    display('review');
    draw();
  } catch (err) {
    if (active !== work) return;
    erase();
    display('start');
    showError(Object.hasOwn(messages,err.message) ? err.message : 'invalid');
  } finally {
    if (active === work) active = null;
  }
}
$('drop').onclick = e => { if (e.target !== $('file')) $('file').click(); };
$('file').onchange = () => choose(Array.from($('file').files));
document.addEventListener('dragover',event=>{
  event.preventDefault();
  if (view==='start') $('drop').classList.add('drag');
});
document.addEventListener('dragleave',event=>{
  if (!event.relatedTarget) $('drop').classList.remove('drag');
});
document.addEventListener('drop',event=>{
  event.preventDefault();
  $('drop').classList.remove('drag');
  choose(Array.from(event.dataTransfer.files));
});

function draw() {
  const current = pages[index];
  if (!current) return;
  paint(preview,current);
  current.reviewed = true;
  const reviewed = pages.every(page=>page.reviewed);
  $('continue').hidden = reviewed;
  $('agreement').hidden = $('send').hidden = !reviewed;
  preview.classList.toggle('zoomed',zoomed);
  $('zoom').textContent = zoomed ? t('Fit page','پورا صفحہ') : t('Zoom in','بڑا کریں');
  $('zoom').setAttribute('aria-pressed',String(zoomed));
  $('position').textContent = (index+1) + ' / ' + pages.length;
  $('prev').disabled = index === 0;
  $('next').disabled = index === pages.length-1;
  $('undo').disabled = !current.covers.length;
  $('cover').textContent = marking ? t('Done','مکمل') : t('Hide details','تفصیل چھپائیں');
  $('cover').setAttribute('aria-pressed',String(marking));
  $('draw-hint').hidden = !marking;
  preview.classList.toggle('marking',marking);
  $('send').disabled = marking || !$('approve').checked;
}
function move(delta) {
  index += delta;
  zoomed = false;
  drag = null;
  marking = false;
  draw();
  preview.parentNode.scrollTop = 0;
}
$('continue').onclick = ()=>move(1);
$('zoom').onclick = ()=>{
  zoomed = !zoomed;
  marking = false;
  draw();
  preview.parentNode.scrollTo(0,0);
};
$('prev').onclick = ()=>move(-1);
$('next').onclick = ()=>move(1);
$('cover').onclick = ()=>{ drag = null; marking = !marking; draw(); };
$('undo').onclick = ()=>{ pages[index].covers.pop(); resetConsent(); draw(); };
$('approve').onchange = ()=>{ $('send').disabled = marking || !$('approve').checked; };

function point(e) {
  const rect = preview.getBoundingClientRect();
  const x = Math.round((e.clientX-rect.left)*preview.width/rect.width);
  const y = Math.round((e.clientY-rect.top)*preview.height/rect.height);
  return {x:Math.max(0,Math.min(x,preview.width)),y:Math.max(0,Math.min(y,preview.height))};
}
function box(e) {
  const end = point(e);
  return {x:Math.min(end.x,drag.x),y:Math.min(end.y,drag.y),
    w:Math.abs(end.x-drag.x),h:Math.abs(end.y-drag.y)};
}
preview.onpointerdown = e=>{
  if (!marking || e.button!==0 || !e.isPrimary) return;
  preview.setPointerCapture(e.pointerId);
  drag = {...point(e),pointer:e.pointerId};
};
preview.onpointermove = e=>{
  if (drag?.pointer === e.pointerId) paint(preview,pages[index],box(e));
};
preview.onpointerup = e=>{
  if (drag?.pointer !== e.pointerId) return;
  const area = box(e);
  drag = null;
  if (area.w>3 && area.h>3) {
    pages[index].covers.push(area);
    resetConsent();
  }
  draw();
};
preview.onpointercancel = ()=>{drag=null;draw();};

function render() {
  if (example) result = sample(lang);
  $('origin').textContent = example ? t('Fictional sample · no upload','فرضی مثال • کوئی فائل نہیں بھیجی گئی')
    : t('AI explanation · check against the original','مصنوعی ذہانت کی وضاحت • اصل رپورٹ سے ملائیں');
  $('result-title').textContent = example ? t('A sample blood test','خون کے ٹیسٹ کی مثال') : t('Your report, explained','آپ کی رپورٹ کی وضاحت');
  $('clear').textContent = example ? t('Choose my report','اپنی رپورٹ چنیں') : t('Clear and start over','صاف کر کے دوبارہ شروع کریں');
  $('translation').hidden = result.language === lang;
  showResult($('output'),result);
  showChat(result,example,lang);
}
$('example').onclick = ()=>{
  example = true;
  render();
  display('result');
};
$('resend').onclick = ()=>{
  closeChat();
  result = null;
  $('output').replaceChildren();
  resetConsent();
  display('review');
  draw();
};
$('cancel').onclick = ()=>{
  active?.abort();
  active = null;
  resetConsent();
  if (!pages.length) clear();
  else { display('review'); draw(); }
};

async function submit() {
  if (view!=='review' || !pages.every(page=>page.reviewed) || marking || !$('approve').checked || active) return;
  const work = active = new AbortController();
  const signal = AbortSignal.any([work.signal,AbortSignal.timeout(57000)]);
  const requested = lang;
  busy('checking');
  display('busy');
  try {
    const setup = await fetch('/api/report',{cache:'no-store',signal});
    if (!setup.ok || !(await setup.json()).ready) throw Error('setup');
    const frames = await encodePages(pages,signal);
    signal.throwIfAborted();
    busy('sending');
    const response = await fetch('/api/report',{
      method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal,
      body:JSON.stringify({language:requested,pages:frames,consent:true})
    });
    if (response.status===413) throw Error('large');
    const body = await response.json();
    if (!response.ok) throw Error(body.error || 'provider');
    if (active !== work) return;
    if (body.language !== requested || !body.findings?.length) throw Error('unclear');
    result = body;
    render();
    display('result');
  } catch (err) {
    if (active !== work) return;
    display('review');
    draw();
    showError(err.name==='TimeoutError' ? 'timeout' :
      (Object.hasOwn(messages,err.message) ? err.message : 'network'));
  } finally {
    if (active === work) active = null;
  }
}
$('send').onclick = submit;
language('en');
