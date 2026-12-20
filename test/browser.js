const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const server = require('../server')();
delete process.env.GEMINI_API_KEY;
delete process.env.MONGODB_URI;

async function run(){
  const browser = await chromium.launch(fs.existsSync('/usr/bin/chromium') ? {executablePath:'/usr/bin/chromium'} : {});
  try {
    await new Promise(done=>server.listen(0,'127.0.0.1',done));
    const url = 'http://127.0.0.1:'+server.address().port;
    await require('./reader')(browser,url);
    for (const width of [1366,390,320]) {
      const page = await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
      page.setDefaultTimeout(4000);
      const errors=[];
      page.on('pageerror',err=>errors.push(String(err)));
      page.on('response',res=>{if(res.status()>=400) errors.push(res.url());});
      const check=async name=>{
        if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+width+'.png'});
        const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(extra>0)errors.push(name+' overflow '+extra);
      };
      await page.goto(url+'/pages/html/sample.html');
      await page.waitForSelector('#test');
      await check('test');
      await page.selectOption('#language','ur');
      await page.click('#submit');
      await page.waitForSelector('#visit');
      assert.match(await page.innerText('#question'),/[ء-ی]/);
      const question=await page.innerText('#question');
      await check('urdu');
      await page.click('#visit');
      await page.waitForSelector('#notes');
      assert.equal(await page.inputValue('#notes'),question);
      await page.click('#visit-form [type=submit]');
      assert.ok(await page.isVisible('.input-error'));
      await page.fill('#full-name','Test User');
      await page.fill('#email','example@example.org');
      await page.fill('#phone','03001234567');
      await page.fill('#age','25');
      await page.selectOption('#district',{index:1});
      await page.locator('[name=visitType]').first().check();
      await page.check('#consent');
      await page.click('#visit-form [type=submit]');
      await page.waitForSelector('#summary-preview');
      assert.ok((await page.innerText('#summary-output')).includes(question));
      await page.click('#reset-btn');
      assert.equal(await page.innerText('#summary-output'),'');
      await check('form');
      await page.goto(url+'/pages/html/community.html');
      await page.click('[data-topic=Nutrition]');
      assert.ok(await page.locator('.tip').count()>0);
      await page.fill('#tip-search','zzzzzz');
      await page.waitForSelector('.tip-empty');
      await check('community');
      await page.goto(url+'/pages/html/results.html');
      assert.equal(await page.locator('.result-card').count(),8);
      await page.click('[data-status=above]');
      assert.equal(await page.locator('.result-card').count(),2);
      await page.click('[data-status=all]');
      await page.selectOption('#test-sort','name-asc');
      assert.match(await page.locator('.result-card h3').first().innerText(),/Blood sugar/);
      await page.fill('#test-search','sodium');
      await page.click('[data-action=toggle-shortlist]');
      await page.click('[data-action=remove-shortlist]');
      await check('report');
      await page.click('.result-actions a');
      await page.waitForSelector('#test');
      assert.equal(await page.inputValue('#test'),'sodium');
      await page.route('**/api/explain',route=>route.fulfill({json:{source:'ai',explanation:'<b>Mock text</b>',question:'What does it measure?'}}));
      await page.click('#submit');await page.waitForSelector('#visit');
      assert.equal(await page.innerText('#meaning'),'<b>Mock text</b>');
      await page.unroute('**/api/explain');
      await page.route('**/api/explain',route=>route.abort());
      await page.click('#submit');await page.waitForSelector('#visit');
      assert.match(await page.innerText('#source'),/built-in/i);
      if(errors.length) {console.error(width,errors);process.exitCode=1;}else console.log('Passed at '+width+'px');
      await page.close();
    }
  } finally {server.close();await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
