const checkUrduRange = require('./urdu-range');
const {mockChat,exerciseChat} = require('./chat-browser');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = name=>path.join(__dirname,'fixtures',name);

// Launch the real server and browser. Replace only the final network hop to Gemini.
async function checkReader(browser, url) {
  const realFetch = global.fetch;
  let sent = [], mode='ok';
  process.env.GEMINI_API_KEY = 'mock';
  global.fetch = async(endpoint,options) => {
    assert.ok(endpoint.startsWith('https://generativelanguage.googleapis.com/'));
    const body=JSON.parse(options.body);
    sent.push(body);
    const isUrdu = body.systemInstruction.parts[0].text.includes('Urdu script');
    if (body.generationConfig.responseSchema.properties.kind) return mockChat(isUrdu);
    const reading={
      status:mode,
      summary:isUrdu?'یہ فرضی رپورٹ ہے۔':'A sample <b>report</b>',
      limitations:mode==='partial'?'Some rows were unreadable.':'',
      findings:[{page:1,name:'Hemoglobin',reading:'11.2 g/dL',range:'12–16 g/dL',
        meaning:isUrdu?'یہ آکسیجن لے جاتا ہے۔ نتیجہ 11.2 g/dL ہے، جبکہ دی گئی حد 12–16 g/dL ہے۔':'This helps carry oxygen.'}],
      questions:[isUrdu?'اس کا کیا مطلب ہے؟':'What does this mean?']
    };
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(reading)}]}}]});
  };
  try {
    for (const width of [320,390,1366]) {
      const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
      page.setDefaultTimeout(15000);
      const errors=[], uploads=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{
        if (r.url()===url+'/api/report' && r.method()==='POST') uploads.push(r.postDataJSON());
      });
      const fit=async name=>{
        if (process.env.CAPTURE) await page.screenshot({path:process.env.CAPTURE+'/'+name+width+'.png',fullPage:true});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,name+' at '+width);
      };
      const file=async name=>page.setInputFiles('#file',fixture(name));
      await page.goto(url);
      await fit('home');
      await page.click('#help-open');await page.click('dialog button');
      await page.click('#example');
      await page.waitForSelector('#result');
      assert.equal(await page.locator('.finding').count(),3);
      await page.click('#ur');
      assert.equal(await page.getAttribute('#output','dir'),'rtl');
      await page.locator('#chat-starters button').first().click();
      assert.ok(await page.isHidden('#chat-form'));
      assert.match(await page.innerText('#chat-log'),/ہیموگلوبن/);
      await checkUrduRange(page.locator('.turn.assistant p').first());
      assert.equal(uploads.length,0);
      await fit('sample-ur');
      await page.click('#clear');
      assert.equal(await page.innerText('#output'),'');
      await page.click('#en');
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('#browse')]);
      await chooser.setFiles(fixture('sample.pdf'));
      await page.waitForSelector('#review');
      assert.equal(await page.innerText('#position'),'1 / 2');
      assert.ok(await page.isHidden('#send'));
      await page.click('#continue');
      assert.equal(await page.innerText('#position'),'2 / 2');
      await page.click('#prev');
      assert.ok(await page.isDisabled('#send'));
      await fit('review');
      await page.click('#zoom');
      await fit('zoom');
      await page.click('#zoom');
      await page.click('#cover');
      const rect=await page.locator('#preview').boundingBox();
      const mask=async()=>{
        await page.mouse.move(rect.x+rect.width*.04,rect.y+rect.height*.16);
        await page.mouse.down();
        await page.mouse.move(rect.x+rect.width*.70,rect.y+rect.height*.22,{steps:4});
        await page.mouse.up();
      };
      await mask();
      assert.ok(await page.isEnabled('#undo'));
      await page.click('#undo');
      assert.ok(await page.isDisabled('#undo'));
      await mask();
      await page.click('#cover');
      await page.check('#approve');
      assert.equal(uploads.length,0);
      mode='partial';
      await page.click('#send');
      // Encoding a PDF and sending it to the local handler can be slow on shared runners.
      await page.waitForSelector('#result:visible, #error:visible',{timeout:60000});
      assert.ok(await page.isVisible('#result'), 'Report failed at '+width+'px. '+await page.innerText('#error'));
      assert.equal(uploads.length,1);
      assert.deepEqual(Object.keys(uploads[0]).sort(),['consent','language','pages']);
      const parts = sent.at(-1).contents[0].parts;
      assert.equal(parts.length,3);
      assert.equal(parts[0].inlineData.data,uploads[0].pages[0]);
      assert.notEqual(parts[0].inlineData.data,parts[1].inlineData.data);
      const pixel = await page.evaluate(async base64=>{
        const image=new Image(); image.src='data:image/jpeg;base64,'+base64; await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);
        return [...ctx.getImageData(image.width*.28,image.height*.20,1,1).data];
      },parts[0].inlineData.data);
      assert.ok(pixel[0]<40 && pixel[1]<60 && pixel[2]<70,'Mask absent in outgoing JPEG: '+pixel);
      assert.equal(await page.innerText('#output .summary'),'A sample <b>report</b>');
      assert.equal(await page.locator('#output b').count(),0);
      assert.ok(await page.isVisible('#output .warning'));
      await fit('answer');
      await exerciseChat(page,url,width,fit,sent);
      await page.click('#ur');
      assert.equal(uploads.length,1);
      await page.click('#resend');
      assert.equal(await page.locator('.turn').count(),0);
      assert.ok(await page.isDisabled('#send'));
      await page.check('#approve');
      mode='ok';
      await page.click('#send');
      // Encoding a PDF and sending it to the local handler can be slow on shared runners.
      await page.waitForSelector('#result:visible, #error:visible',{timeout:60000});
      assert.ok(await page.isVisible('#result'), 'Report failed at '+width+'px. '+await page.innerText('#error'));
      assert.equal(uploads[1].language,'ur');
      assert.match(await page.innerText('#output'),/یہ فرضی رپورٹ/);
      assert.equal(await page.getAttribute('#output','dir'),'rtl');
      assert.equal(await page.getAttribute('#chat','dir'),'rtl');
      assert.equal(await page.locator('.turn').count(),0);
      await page.fill('#question','کون سا ٹیسٹ ہے؟');
      await page.click('#ask');
      await page.waitForSelector('.assistant p[lang="ur"]');
      assert.deepEqual(JSON.parse(sent.at(-1).contents[0].parts[0].text).recent,[]);
      await checkUrduRange(page.locator('#output .finding p').first());
      await checkUrduRange(page.locator('.assistant p[lang="ur"]').last());
      await fit('answer-ur');
      await page.click('#clear');
      assert.equal(await page.evaluate(()=>document.querySelector('#preview').width),0);
      assert.equal(await page.locator('.turn').count(),0);
      assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
      await page.click('#en');
      await file('photo.jpg');
      await page.waitForSelector('#review');
      assert.equal(await page.innerText('#position'),'1 / 1');
      await page.check('#approve');
      mode='unreadable';
      await page.click('#send');
      await page.waitForSelector('#error');
      assert.match(await page.innerText('#error'),/hard to read/);
      assert.ok(await page.isHidden('#result'));
      await page.click('#discard');
      if (width===1366) {
        for (const [name,regex] of [['locked.pdf',/password/],['long.pdf',/more than 6/]]){
          await file(name);
          await page.waitForSelector('#error');
          assert.match(await page.innerText('#error'),regex);
        }
        await page.setInputFiles('#file',{name:'wrong.jpg',mimeType:'image/jpeg',buffer:Buffer.from('unrelated text')});
        await page.waitForSelector('#error');
        assert.match(await page.innerText('#error'),/Choose a PDF/);
        await page.evaluate(()=>{
          const dt = new DataTransfer();
          dt.items.add(new File([new Uint8Array(12*1024*1024+1)],'large.pdf',{type:'application/pdf'}));
          document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}));
        });
        await page.waitForSelector('#error');
        assert.match(await page.innerText('#error'),/over 12/);
        // Drop PNG and WebP versions of the same fictional fixture.
        for(const type of ['png','webp']){
          await page.evaluate(async({encoded,type})=>{
            const img=new Image();img.src='data:image/jpeg;base64,'+encoded;await img.decode();
            const canvas=document.createElement('canvas');
            canvas.width=img.width;canvas.height=img.height;
            canvas.getContext('2d').drawImage(img,0,0);
            const blob=await new Promise(done=>canvas.toBlob(done,'image/'+type));
            const dt=new DataTransfer();
            dt.items.add(new File([blob],'example.'+type,{type:blob.type}));
            document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}));
          },{encoded:fs.readFileSync(fixture('photo.jpg')).toString('base64'),type});
          await page.waitForSelector('#review');await page.click('#discard');
        }
        // Hold the readiness check so cancelling can be verified without a page upload.
        let resume;
        const held=new Promise(done=>{resume=done});
        await page.route('**/api/report',async route=>{await held;await route.fulfill({json:{ready:true}}).catch(()=>{});});
        const beforeCancel=uploads.length;
        await file('photo.jpg');await page.check('#approve');await page.click('#send');
        await page.click('#cancel');resume();
        await page.unroute('**/api/report');
        assert.equal(uploads.length,beforeCancel);
        assert.ok(await page.isDisabled('#send'));
        await page.click('#discard');
        delete process.env.GEMINI_API_KEY;
        const count=uploads.length;
        await file('photo.jpg');await page.check('#approve');await page.click('#send');
        await page.waitForSelector('#error');
        assert.match(await page.innerText('#error'),/configured/);
        assert.equal(uploads.length,count);
        process.env.GEMINI_API_KEY='mock';
      }
      assert.deepEqual(errors,[]);
      console.log('Reader passed at '+width+'px');
      await page.close();
    }
  } finally {
    delete process.env.GEMINI_API_KEY;
    global.fetch=realFetch;
  }
}
module.exports=checkReader;
