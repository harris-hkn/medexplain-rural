// Only run on explicit request. Sends the bundled fictional JPEG to Google once. Add --chat to send a follow-up.
// The regular npm test and npm run test:ui suites do not use this file or live API keys.
const fs = require('node:fs');
const path = require('node:path');
const makeServer = require('../server');

async function run() {
  if (!process.env.GEMINI_API_KEY) throw Error('Add GEMINI_API_KEY to .env.local first.');
  const language = process.argv[2] || 'en';
  if (!['en','ur'].includes(language)) throw Error('Choose en or ur.');
  const photo = fs.readFileSync(path.join(__dirname,'fixtures/photo.jpg')).toString('base64');
  const server = makeServer();
  try {
    await new Promise(done=>server.listen(0,'127.0.0.1',done));
    const res = await fetch('http://127.0.0.1:'+server.address().port+'/api/report',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({pages:[photo],language,consent:true})
    });
    const data=await res.json();
    if (!res.ok) throw Error('Provider test failed ('+data.error+'). See README.md.');
    console.log('Live response received:',data.language,data.status);
    console.log(data.summary);
    for (const row of data.findings) console.log(row.name, row.reading, row.range);
    if (process.argv.includes('--chat')) {
      const {summary,limitations,findings}=data;
      const question=language==='ur' ? 'ہیموگلوبن کا نتیجہ کیا ہے اور اس کا کیا مطلب ہے؟' :
        'What is the hemoglobin result and what does it mean?';
      const reply=await fetch('http://127.0.0.1:'+server.address().port+'/api/chat',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({report:{summary,limitations,findings},question,language,history:[]})
      });
      const chat=await reply.json();
      if (!reply.ok) throw Error('Chat failed ('+chat.error+'). See README.md.');
      console.log(question,chat.answer);
      for (const id of chat.sources) console.log('Linked finding',id,findings[id-1].name);
    }
    console.log('Compare the output with test/fixtures/photo.jpg. Clinical accuracy needs independent review.');
  } finally {
    server.close();
  }
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
