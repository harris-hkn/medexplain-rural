const {test,after,before} = require('node:test');
const assert = require('node:assert/strict');
const {explain,generate} = require('../lib/agent');
const catalog = require('../public/tests');
const server = require('../server')();
const request = {id:'hemoglobin', language:'en'};
const answer = {explanation:'An example.',question:'What does this measure?'};
delete process.env.MONGODB_URI;
delete process.env.GEMINI_API_KEY;
let url;
before(async()=>{await new Promise(done=>server.listen(0,'127.0.0.1',done));url='http://127.0.0.1:'+server.address().port;});
after(()=>server.close());
const post = (body,type='application/json') => fetch(url+'/api/explain',{method:'POST',headers:{'content-type':type},body});
test('public site serves assets but excludes private files',async()=>{
 for(const route of ['/','/tests.js','/assets/images/report.png']) assert.equal((await fetch(url+route)).status,200);
 for(const route of ['/server.js','/.env.local','/lib/agent.js','/package.json','/..%2fserver.js']) assert.equal((await fetch(url+route)).status,404);
});
test('rejects missing, invalid and personal inputs',async()=>{
 for(const body of ['{','null','{}','[]',JSON.stringify({...request,id:'unknown'}),JSON.stringify({...request,language:'xx'}),JSON.stringify({...request,patient:'X'})])
   assert.equal((await post(body)).status,400);
 assert.equal((await post('{}','text/plain')).status,415);
 assert.equal((await fetch(url+'/api/explain')).status,405);
});
test('all 16 built-in answers via HTTP with no keys',async()=>{
 assert.equal(new Set(catalog.map(t=>t.id)).size,8);
 for (const sample of catalog) for (const language of ['en','ur']) {
   const data=await (await post(JSON.stringify({id:sample.id,language}))).json();
   assert.equal(data.source,'sample');assert.equal(data.stored,false);
   assert.ok(data.question && data.explanation);
   if(language==='ur')assert.match(data.explanation,/[ء-ی]/);
 }
});
test('AI answers saved, reused and separated by language',async()=>{
 const docs=new Map();
 const db=async()=>({findOne:({_id})=>docs.get(_id),updateOne:({_id},{$set},opts)=>{assert.equal(opts.upsert,true);docs.set(_id,$set);}});
 let calls=0;
 const ask=async()=>{calls++;return answer};
 assert.equal((await explain(request,db,ask)).source,'ai');
 assert.equal((await explain(request,db,ask)).source,'cache');
 assert.equal((await explain({...request,language:'ur'},db,ask)).source,'ai');
 assert.equal(calls,2);assert.equal(docs.size,2);
});
test('AI failure stores a distinct sample and retries on recovery',async()=>{
 let key;
 const db=async()=>({findOne:()=>null,updateOne:({_id})=>{key=_id;}});
 assert.equal((await explain(request,db,()=>{throw Error()})).source,'sample');
 assert.match(key,/^sample:/);
 assert.equal((await explain(request,db,()=>answer)).source,'ai');
 assert.equal((await explain(request,db,()=>({question:42}))).source,'sample');
});
test('database failure still returns a generated answer',async()=>{
 for(const db of [()=>{throw Error()},()=>({findOne:()=>null,updateOne:()=>{throw Error()}})])
 assert.deepEqual(await explain(request,db,()=>answer),{...answer,source:'ai',stored:false});
});
test('Gemini request uses fixed sample facts and reads structured output',async t=>{
 process.env.GEMINI_API_KEY='fake';
 t.after(()=>delete process.env.GEMINI_API_KEY);
 t.mock.method(global,'fetch',async(url,opts)=>{
  assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'));
  assert.equal(opts.headers['x-goog-api-key'],'fake');
  assert.match(opts.body,/Urdu/);assert.match(opts.body,/Hemoglobin/);
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]});
 });
 assert.deepEqual(await generate(catalog[5],'ur'),answer);
});
