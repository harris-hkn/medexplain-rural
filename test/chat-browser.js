const assert = require('node:assert/strict');

// Browser, local HTTP endpoint and Gemini payload builder are real. Only the outbound call is replaced.
function mockChat(isUrdu) {
  const value = {
    kind:'explanation',
    answer:isUrdu ? 'ہیموگلوبن خون میں آکسیجن لے جاتا ہے۔ نتیجہ 11.2 g/dL ہے جو رپورٹ کی حد 12–16 g/dL سے کم ہے۔'
      : 'Hemoglobin is 11.2 g/dL. That is below the printed range of 12–16 g/dL.',
    sources:[1]
  };
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});
}

async function exerciseChat(page, url, width, fit, sent) {
  const requests=[];
  page.on('request',req=>{
    if (req.url()===url+'/api/chat') requests.push(req.postDataJSON());
  });
  await page.click('#open-chat');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'question');
  await page.locator('#chat-starters button').first().click();
  assert.equal(requests.length,0);
  await page.click('#ask');
  await page.waitForSelector('#chat-log .assistant');
  assert.equal(requests.length,1);
  assert.equal(requests[0].report.findings[0].reading,'11.2 g/dL');
  assert.equal(requests[0].report.limitations,'Some rows were unreadable.');
  assert.equal(requests[0].language,'en');
  assert.deepEqual(requests[0].history,[]);
  assert.equal(Object.hasOwn(requests[0],'pages'),false);
  assert.equal(sent.at(-1).contents[0].parts.length,1);
  assert.match(await page.innerText('.source-link'),/Page 1 · Hemoglobin/);
  await page.click('.source-link');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'finding-1');
  await page.click('#chat-ur');
  assert.equal(await page.getAttribute('#chat','dir'),'rtl');
  assert.equal(await page.getAttribute('#output','dir'),'ltr');
  await page.fill('#question','اس کا کیا مطلب ہے؟');
  await page.press('#question','Enter');
  await page.waitForSelector('.assistant p[lang="ur"]');
  assert.equal(requests[1].language,'ur');
  assert.equal(requests[1].history.length,1);
  assert.match(requests[1].history[0].answer,/11.2/);
  assert.match(await page.innerText('#chat-log'),/ہیموگلوبن/);
  await fit('chat-ur');
  await page.click('#chat-en');
  await fit('chat');
  await page.emulateMedia({media:'print'});
  assert.ok(await page.isHidden('#chat'));
  assert.ok(await page.isVisible('#output'));
  await page.emulateMedia({media:'screen'});
  if(width===1366) {
    // Verify history truncation and literal rendering of untrusted text.
    for(let n=0;n<5;n++){
      await page.fill('#question','Follow up '+n);
      await page.click('#ask');
      await page.waitForFunction(count=>document.querySelectorAll('.turn.assistant').length===count,3+n);
    }
    assert.equal(requests.at(-1).history.length,5);
    assert.equal(requests.at(-1).history[0].question,'اس کا کیا مطلب ہے؟');
    await page.fill('#question','<b>hello</b>');
    await page.click('#ask');
    await page.waitForFunction(()=>document.querySelectorAll('.turn.assistant').length===8);
    assert.equal(await page.locator('.turn b').count(),0);
    await page.route('**/api/chat',route=>route.fulfill({status:429,json:{error:'busy'}}));
    await page.fill('#question','Try this again');
    await page.click('#ask');
    await page.waitForSelector('#chat-status.trouble');
    assert.equal(await page.inputValue('#question'),'Try this again');
    await page.unroute('**/api/chat');
    await page.click('#ask');
    await page.waitForFunction(()=>document.querySelectorAll('.turn.assistant').length===9);
    assert.equal(requests.at(-1).history.at(-1).question,'<b>hello</b>');
  }
  await page.click('#clear-chat');
  assert.equal(await page.locator('.turn').count(),0);
  assert.equal(await page.inputValue('#question'),'');
  assert.ok(await page.isVisible('#output'));
  let unblock;
  const blocked = new Promise(done=>{unblock=done;});
  await page.route('**/api/chat',async route=>{
    await blocked;
    await route.fulfill({json:{answer:'Too late',sources:[1],language:'en'}}).catch(()=>{});
  });
  await page.fill('#question','Please stop');
  await page.click('#ask');
  await page.click('#stop-chat');
  assert.equal(await page.inputValue('#question'),'Please stop');
  await page.click('#ask');
  await page.click('#clear-chat');
  unblock();
  await page.unroute('**/api/chat');
  assert.equal(await page.locator('.turn').count(),0);
  await page.fill('#question','New conversation');
  await page.click('#ask');
  await page.waitForSelector('.turn.assistant');
  assert.deepEqual(requests.at(-1).history,[]);
  assert.doesNotMatch(await page.innerText('#chat-log'),/Too late/);
}
module.exports={mockChat,exerciseChat};
