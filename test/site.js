const checkUrduRange=require('./urdu-range');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
// Check a running local copy with synthetic data. Never send an image to the server.
const port=Number(process.argv[2] || 3000);
assert.ok(Number.isInteger(port) && port>0 && port<=65535,'Pass the port number only.');
const base='http://127.0.0.1:'+port;
const fixtures=__dirname+'/fixtures/';
async function go(){
  const r=await fetch(base+'/api/report');
  assert.equal(r.status,200,'Missing /api/report. Check the project folder and port before running this test.');
  const readiness=await r.json();
  console.log('Actual service',base,'Gemini configured',readiness.ready);
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(base+'/api/chat')).status,405);
  const post = (path,value)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
  assert.equal((await post('/api/chat',{})).status,400);
  assert.equal((await post('/api/report',{language:'en',pages:[],consent:false})).status,400);
  if(!readiness.ready){
    const question={question:'Is the sample in range?',language:'en',history:[],report:{summary:'Fictional result',limitations:'',findings:[{name:'Hemoglobin',reading:'11.2 g/dL',range:'12–16 g/dL',meaning:'Carries oxygen',page:1}]}};
    const noKey=await post('/api/chat',question);
    assert.equal(noKey.status,503);assert.deepEqual(await noKey.json(),{error:'setup'});
    console.log('Missing-key responses passed');
  }
  // Extra sample calls can create cache entries. Enable only with a disposable database or no database.
  if(!readiness.ready && process.argv.includes('--samples')){
    const list=require('../public/tests.js');
    for(const test of list) for (const language of ['en','ur']){
      const actual=await post('/api/explain',{id:test.id,language});
      assert.equal(actual.status,200);
      const answer=await actual.json();
      assert.equal(answer.source,'sample');assert.equal(answer.stored,false);
      assert.ok(answer.explanation);
      if(language==='ur') assert.match(answer.explanation,/\p{Script=Arabic}/u);
    }
    console.log('All 16 offline examples and API error states passed');
  }
  const browser=await chromium.launch(require('node:fs').existsSync('/usr/bin/chromium') ? {executablePath:'/usr/bin/chromium'} : {});
  try{
    const paths=new Set(),problems=[];
    const observe=page=>{
      page.setDefaultTimeout(20000);
      page.on('pageerror',e=>problems.push(e.message));
      page.on('console',msg=>{if(msg.type()==='error')problems.push((msg.location().url||'').split('?')[0]+' '+msg.text().slice(0,130))});
      page.on('response',r=>{if(r.status()>=400)problems.push(new URL(r.url()).pathname+' '+r.status())});
      page.on('request',req=>{if(req.url().startsWith('http')&&!req.url().startsWith(base+'/'))problems.push('external '+new URL(req.url()).origin)});
    };
    const fit=async (page,label)=>{
      const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      if(extra>0)problems.push(label+' overflow '+extra);
    };
    const page = await browser.newPage();
    observe(page);
    for(const path of ['/','/pages/html/sample.html','/pages/html/results.html','/pages/html/community.html','/formValidation/038_Haris.html']){
      const answer=await page.goto(base+path,{waitUntil:'networkidle'}); assert.equal(answer.status(),200);
      await page.waitForSelector('h1'); await fit(page,path);
      assert.ok(await page.locator('link[rel=icon]').count(), 'Missing tab icon on '+path);
      const targets=await page.locator('a[href]').evaluateAll(as=>as.filter(a=>a.origin===location.origin).map(a=>a.pathname+a.search));
      targets.forEach(link=>paths.add(link));
      const bad=await page.evaluate(()=>[...document.images].filter(img=>img.complete&&!img.naturalWidth).map(img=>img.getAttribute('src')));
      if(bad.length)problems.push({path,bad});
      const ids=await page.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id));
      assert.equal(ids.length,new Set(ids).size,'duplicate IDs at '+path);
    }
    for(const path of paths){const res=await fetch(base+path);if(res.status!==200)problems.push('link '+path+' '+res.status);await res.arrayBuffer()}
    console.log('Five main pages and',paths.size,'internal links checked');
    for (const [suffix,expect] of [['','/'],['?test=sodium','/pages/html/sample.html?test=sodium']]){
      await page.goto(base+'/pages/html/upload.html'+suffix);
      await page.waitForURL(base+expect);
    }
    await page.close();
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]){
      const mobile = width<800;
      const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
      const outgoing=[];
      p.on('request',req=>{if(req.method()==='POST') outgoing.push(req.url())});
      observe(p);
      const tap=async locator=>{const l=typeof locator==='string'?p.locator(locator):locator; if(mobile) await l.tap(); else await l.click()};
      await p.goto(base); await p.waitForSelector('#browse');
      for (const lang of ['en','ur']){
        await tap('#'+lang);
        await fit(p,'home '+width+lang);
        await tap('#help-open');await p.waitForSelector('#help[open]');
        await p.keyboard.press('Escape');await p.waitForSelector('#help',{state:'hidden'});
        await tap('#example');await tap('#open-chat');
        for(const i of [0,1])await tap(p.locator('#chat-starters button').nth(i));
        assert.equal(await p.locator('.turn.assistant').count(),2);
        if(lang==='ur') await checkUrduRange(p.locator('.turn.assistant p').first());
        await fit(p,'chat '+width+lang);
        await tap(p.locator('.source-link').last());
        assert.equal(await p.evaluate(()=>document.activeElement.id),'finding-3');
        await tap('#clear-chat'); assert.equal(await p.locator('.turn').count(),0);
        await tap('#clear');
      }
      await tap('#en');
      await p.setInputFiles('#file',fixtures+'sample.pdf');
      await p.waitForSelector('#review');
      assert.ok(await p.isHidden('#approve'));
      await tap('#continue');assert.equal(await p.innerText('#position'),'2 / 2');
      assert.ok(await p.isDisabled('#send'));await tap('#approve');
      assert.ok(await p.isEnabled('#send'));
      await fit(p,'preview '+width);
      if(!readiness.ready){
        // Even if the server configuration changes during the test, block outbound report POSTs.
        await p.route('**/api/report',route=>route.request().method()==='POST' ? route.abort() : route.continue());
        await tap('#send');await p.waitForSelector('#error');
        assert.match(await p.innerText('#error'),/not configured/);
      }
      await tap('#discard');await p.setInputFiles('#file',fixtures+'photo.jpg');
      await p.waitForSelector('#review');assert.equal(await p.innerText('#position'),'1 / 1');
      await tap('#discard');
      assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length+document.cookie.length),0);
      assert.deepEqual(outgoing,[],'unexpected POST '+width);
      await p.close();
      console.log('Checked '+width+'×'+height+', '+(mobile?'touch':'mouse')+', both languages, examples, help, consent, PDF, JPEG and clear');
    }
    assert.deepEqual(problems,[]);
    console.log('No failed resources, console errors, page overflow, saved state or unexpected upload');
  }finally{await browser.close()}
}
go().catch(e=>{console.error(e);process.exitCode=1});
