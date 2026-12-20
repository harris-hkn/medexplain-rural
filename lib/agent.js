const tests = require('../public/tests.js');
const getCollection = require('./mongodb');
const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';

function validAnswer(answer) {
  return ['explanation','question'].every(key =>
    typeof answer?.[key] === 'string' && answer[key].trim() && answer[key].length <= 800);
}

async function generate(test, language) {
  if (!process.env.GEMINI_API_KEY) return null;
  const instructions = [
    'MedExplain Rural teaches families about fictional lab reports.',
    'Use plain ' + (language === 'ur' ? 'Urdu in Urdu script' : 'English') + '.',
    'In two short sentences explain what the test measures and how the example compares with its fictional range.',
    'Include one short question a patient could ask a health worker.',
    'Do not diagnose, assess urgency, reassure, suggest treatments, or give individual advice.',
    'Use only these facts: ' + JSON.stringify(test)
  ].join(' ');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent', {
    method: 'POST', signal: AbortSignal.timeout(12000),
    headers: {'Content-Type':'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY},
    body: JSON.stringify({
      contents:[{parts:[{text:instructions}]}],
      generationConfig:{responseMimeType:'application/json',responseSchema:{
        type:'OBJECT',properties:{explanation:{type:'STRING'},question:{type:'STRING'}},
        required:['explanation','question']
      }}
    })
  });
  if (!response.ok) throw Error('AI provider HTTP ' + response.status);
  const payload = await response.json();
  const answer = JSON.parse(payload.candidates[0].content.parts[0].text);
  if (!validAnswer(answer)) throw Error('Unexpected answer');
  return answer;
}

// Only fixed examples and two languages are allowed. No patient input is sent.
async function explain(body, db = getCollection, ask = generate) {
  const test = tests.find(t => t.id === body?.id);
  const language = body?.language;
  if (!test || !['en','ur'].includes(language) || Object.keys(body).length !== 2) return null;
  const key = ['v1',model,test.id,language].join(':');
  let store;
  try {
    store = await db();
    const cached = await store?.findOne({_id:key});
    if (cached?.source === 'ai' && validAnswer(cached))
      return {explanation:cached.explanation,question:cached.question,source:'cache',stored:true};
  } catch { console.warn('Database read unavailable'); }

  let answer;
  try { answer = await ask(test, language); }
  catch (err) { console.warn('AI unavailable', err.name); }
  const source = validAnswer(answer) ? 'ai' : 'sample';
  if (source === 'sample') answer = language === 'ur' ? test.ur : test;
  const result = {explanation:answer.explanation, question:answer.question, source};
  if (store) {
    try {
      // Separate keys prevent a fallback from overwriting a generated answer.
      await store.updateOne({_id:source === 'ai' ? key : 'sample:'+test.id+':'+language},
        {$set:{...result,testId:test.id,language,updatedAt:new Date()}},{upsert:true});
      return {...result,stored:true};
    } catch { console.warn('Database write unavailable'); }
  }
  return {...result,stored:false};
}
module.exports = {explain,generate};
