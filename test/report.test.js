const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const makeServer = require('../server');
const server = makeServer();
const photo = fs.readFileSync(path.join(__dirname,'fixtures/photo.jpg')).toString('base64');
const request = {pages:[photo], consent:true, language:'en'};
const result = {
  status:'ok', limitations:'',summary:'One item was read.',
  findings:[{name:'Hemoglobin',reading:'11.2 g/dL',range:'12–16 g/dL',meaning:'This carries oxygen.',page:1}],
  questions:['What does this mean for me?']
};
const client = global.fetch;
let url;
before(async()=>{
  process.env.GEMINI_API_KEY='test-key';
  process.env.GEMINI_MODEL='fixture';
  // Outgoing network is never allowed in this suite. Calls to the server use the saved client.
  global.fetch = async()=>{throw Error('No live requests in automated tests');};
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  url='http://127.0.0.1:'+server.address().port+'/api/report';
});
after(()=>{global.fetch=client;server.close();});
const post = (body,headers={})=>client(url,{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json',...headers}});
function gemini(value,finishReason='STOP') {
  return Response.json({candidates:[{finishReason,content:{parts:[{text:JSON.stringify(value)}]}}]});
}
test('GET only signals readiness and missing configuration cannot yield a report',async()=>{
  delete process.env.GEMINI_API_KEY;
  assert.deepEqual(await (await client(url)).json(),{ready:false});
  const response=await post(request);
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:'setup'});
  process.env.GEMINI_API_KEY='test-key';
  assert.deepEqual(await (await client(url)).json(),{ready:true});
});
test('malformed reports, identifiers, absent consent, unsupported languages and excess pages are rejected',async()=>{
  for(const bad of [null,{}, {...request,filename:'test'}, {...request,consent:false}, {...request,language:'French'},
    {...request,pages:[]},{...request,pages:[null]},{...request,pages:['https://example.invalid']},
    {...request,pages:[Buffer.alloc(300).toString('base64')]},{...request,pages:Array(7).fill(photo)}]){
    assert.equal((await post(bad)).status,400);
  }
  assert.equal((await post(request,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await post(request,{'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await client(url,{method:'PUT'})).status,405);
  assert.equal((await post({...request,pages:['Y'.repeat(4000004)]})).status,413);
});
test('two images reach Gemini inline, no database, no-store, only intended fields returned',async t=>{
  let seen;
  t.mock.method(global,'fetch',async(endpoint,options)=>{
    seen={endpoint,options,body:JSON.parse(options.body)};
    return gemini({...result,personalIdentifier:'discarded'});
  });
  const response=await post({...request,pages:[photo,photo]});
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await response.json(),{...result,language:'en'});
  assert.equal(seen.endpoint,'https://generativelanguage.googleapis.com/v1beta/models/fixture:generateContent');
  assert.equal(seen.options.headers['x-goog-api-key'],'test-key');
  assert.match(seen.body.systemInstruction.parts[0].text,/simple English/);
  assert.equal(seen.body.generationConfig.responseMimeType,'application/json');
  const parts=seen.body.contents[0].parts;
  assert.equal(parts.length,3);
  for(const part of parts.slice(0,2)) assert.deepEqual(part.inlineData,{data:photo,mimeType:'image/jpeg'});
});
test('Urdu partial answers retain units and limitations',async t=>{
  let instruction;
  t.mock.method(global,'fetch',async(_,opt)=>{
    instruction=JSON.parse(opt.body).systemInstruction.parts[0].text;
    return gemini({...result,status:'partial',summary:'ایک ٹیسٹ پڑھا گیا۔',limitations:'کچھ متن واضح نہیں۔',
      findings:[{...result.findings[0],meaning:'یہ آکسیجن لے جاتا ہے۔'}],questions:['کیا مطلب ہے؟']});
  });
  const answer=await (await post({...request,language:'ur'})).json();
  assert.match(instruction,/Urdu in Urdu script/);
  assert.equal(answer.status,'partial');
  assert.equal(answer.findings[0].reading,'11.2 g/dL');
  assert.equal(answer.limitations,'کچھ متن واضح نہیں۔');
});
test('unreadable or unrelated documents return only a safe error',async t=>{
  let status;
  t.mock.method(global,'fetch',async()=>gemini({status,summary:'private'}));
  for(status of ['unreadable','unrelated']){
    const response=await post(request);
    assert.equal(response.status,422);
    assert.deepEqual(await response.json(),{error:status});
  }
});
test('missing content, wrong language, invalid pages and truncated output never become a sample',async t=>{
  let candidate;
  t.mock.method(global,'fetch',async()=>candidate);
  for(candidate of [gemini({...result,findings:[]}),gemini({...result,findings:[{...result.findings[0],page:2}]}),
    gemini({}),gemini(result,'MAX_TOKENS'),Response.json({candidates:[]})]){
    const response=await post(request);
    assert.equal(response.status,502);
    assert.deepEqual(await response.json(),{error:'unclear'});
  }
  candidate=gemini(result);
  assert.equal((await post({...request,language:'ur'})).status,502);
});
test('raw provider failures are never echoed',async t=>{
  let status;
  t.mock.method(global,'fetch',async()=>new Response('private error',{status}));
  for(const [upstream,expected,code] of [[429,429,'busy'],[403,503,'setup'],[500,502,'provider']]){
    status=upstream;
    const response=await post(request);
    assert.equal(response.status,expected);
    assert.deepEqual(await response.json(),{error:code});
  }
});
