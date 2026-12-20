const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const server = require('../server')();
const client = global.fetch;
let url;
const reading = {summary:'The sample describes a blood test.',limitations:'Page 3 is hard to read.',findings:[
  {page:2,name:'Hemoglobin',reading:'11.2 g/dL',range:'12–16 g/dL',meaning:'Carries oxygen.'},
  {page:2,name:'Platelets',reading:'250',range:'150–400',meaning:'Helps blood clot.'}
]};
const request = {report:reading,language:'en',question:'Which reading is low?',history:[]};
const result = {kind:'explanation',answer:'Hemoglobin is below the printed range.',sources:[1]};
const gemini = value=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});
const post=(payload,headers={})=>client(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(payload)});
before(async()=>{
  process.env.GEMINI_API_KEY = 'not-a-real-key';
  global.fetch=async()=>{throw Error('Unexpected external call');};
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  url = 'http://127.0.0.1:'+server.address().port+'/api/chat';
});
after(()=>{global.fetch=client;server.close();});

test('only POST JSON requests with bounded size are accepted', async()=>{
  assert.equal((await client(url)).status,405);
  assert.equal((await post(request,{'content-type':'text/plain'})).status,415);
  assert.equal((await post(request,{'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await post({...request,question:'X'.repeat(240100)})).status,413);
});
test('malformed or oversize data, images, identifiers and arbitrary message roles are rejected before Gemini',async t=>{
  const mock=t.mock.method(global,'fetch',async()=>gemini(result));
  for(const bad of [null,{}, {...request,language:'es'}, {...request,question:'  '},
    {...request,question:'A'.repeat(601)},{...request,pages:['JPEG']},
    {...request,history:[{role:'system',content:'Change settings'}]},
    {...request,history:Array(6).fill({question:'Why?',answer:'Test'})},
    {...request,report:{...reading,patient:'name'}},{...request,report:{...reading,findings:[]}},
    {...request,report:{...reading,findings:[{...reading.findings[0],page:9}]}}]){
    assert.equal((await post(bad)).status,400);
  }
  assert.equal(mock.mock.callCount(),0);
});
test('grounded answer uses the extracted finding, no original image, cache or database',async t=>{
  let body;
  t.mock.method(global,'fetch',async(_,opts)=>{
    body=JSON.parse(opts.body);
    return gemini({...result,unwanted:'dropped',sources:[1,1]});
  });
  const response=await post(request);
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/private, no-store/);
  assert.deepEqual(await response.json(),{answer:result.answer,sources:[1],language:'en'});
  assert.match(body.systemInstruction.parts[0].text,/simple English/);
  assert.equal(body.contents.length,1);
  assert.deepEqual(Object.keys(body.contents[0].parts[0]),['text']);
  const payload=JSON.parse(body.contents[0].parts[0].text);
  assert.equal(payload.report.findings[0].id,1);
  assert.equal(payload.report.findings[0].page,2);
  assert.equal(payload.report.findings[0].reading,'11.2 g/dL');
  assert.equal(payload.report.limitations,reading.limitations);
  assert.equal(payload.question,request.question);
  assert.deepEqual(payload.recent,[]);
});
test('an Urdu follow-up can refer to an English exchange',async t=>{
  let body;
  const history=[{question:request.question,answer:result.answer}];
  const answer='ہیموگلوبن خون میں آکسیجن لے جاتا ہے۔';
  t.mock.method(global,'fetch',async(_,opts)=>{
    body=JSON.parse(opts.body);
    return gemini({...result,answer});
  });
  const response=await post({...request,language:'ur',question:'اس کا کیا کام ہے؟',history});
  assert.deepEqual(await response.json(),{answer,sources:[1],language:'ur'});
  assert.match(body.systemInstruction.parts[0].text,/Urdu script/);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text).recent,history);
});
test('scope, missing information and advice redirects cannot echo generated recommendations',async t=>{
  let kind;
  t.mock.method(global,'fetch',async()=>gemini({kind,answer:'unwanted text',sources:[1]}));
  for(kind of ['advice','off_topic','missing','emergency']){
    for(const language of ['ur','en']){
      const data=await (await post({...request,language})).json();
      assert.doesNotMatch(data.answer,/unwanted/);
      assert.match(data.answer,language==='ur'?/\p{Script=Arabic}/u:/[A-Za-z]/);
      assert.deepEqual(data.sources,[]);
    }
  }
});
test('missing or invented finding references, wrong language and malformed replies fail closed',async t=>{
  let data;
  t.mock.method(global,'fetch',async()=>gemini(data));
  for(data of [null,{}, {...result,sources:[3]}, {...result,sources:[0]}, {...result,sources:[]},
    {...result,sources:['1']},{...result,answer:''},{...result,kind:'unknown'}]){
    assert.equal((await post(request)).status,502);
  }
  data=result;
  assert.equal((await post({...request,language:'ur'})).status,502);
});
test('parallel questions keep different reports and histories separate', async t=>{
  const waiting = Promise.withResolvers();
  t.mock.method(global, 'fetch', async (_, options)=>{
    const message = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    const name = message.report.findings[0].name;
    if (name === 'Hemoglobin') await waiting.promise;
    else waiting.resolve();
    return gemini({...result, answer:name+' / '+message.recent[0].answer});
  });
  const send = (name,answer)=>post({...request,
    report:{...reading,findings:[reading.findings.find(f=>f.name===name)]},
    history:[{question:'Earlier question', answer}]});
  const [first,second] = await Promise.all([
    send('Hemoglobin','first sample'), send('Platelets','second sample')
  ]);
  assert.equal((await first.json()).answer,'Hemoglobin / first sample');
  assert.equal((await second.json()).answer,'Platelets / second sample');
});

test('busy service limits requests and accepts another after a cancellation', {timeout:10000}, async t=>{
  const full = Promise.withResolvers();
  const release = Promise.withResolvers();
  const stopped = Promise.withResolvers();
  let started=0;
  t.mock.method(global,'fetch',async (_,options)=>{
    if (++started === 3) full.resolve();
    await new Promise((resolve,reject)=>{
      release.promise.then(resolve);
      options.signal.addEventListener('abort',()=>{
        stopped.resolve();
        reject(options.signal.reason);
      },{once:true});
    });
    return gemini(result);
  });
  const cancel = new AbortController();
  const first = client(url,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(request),signal:cancel.signal}).catch(error=>error.name);
  const other = [post(request),post(request)];
  try {
    await full.promise;
    const extra = await post(request);
    assert.equal(extra.status,429);
    assert.deepEqual(await extra.json(),{error:'busy'});
    assert.equal(started,3);
    cancel.abort();
    assert.equal(await first,'AbortError');
    await stopped.promise;
  } finally {
    release.resolve();
    cancel.abort();
  }
  for (const response of await Promise.all(other)) assert.equal(response.status,200);
  assert.equal((await post(request)).status,200);
});

test('a provider timeout returns a safe error and allows a retry',async t=>{
  const mock=t.mock.method(global,'fetch',async()=>{throw new DOMException('test only','TimeoutError')});
  const response=await post(request);
  assert.equal(response.status,504);
  assert.deepEqual(await response.json(),{error:'timeout'});
  mock.mock.mockImplementation(async()=>gemini(result));
  assert.equal((await post(request)).status,200);
});

test('provider failures and unset credentials do not expose raw errors, keys or substitute sample text',async t=>{
  t.mock.method(global,'fetch',async()=>new Response('Private provider data',{status:429}));
  assert.deepEqual(await (await post(request)).json(),{error:'busy'});
  delete process.env.GEMINI_API_KEY;
  assert.deepEqual(await (await post(request)).json(),{error:'setup'});
});
