// Optional integration test. Uses a dedicated local test server and synthetic data only.
const assert = require('node:assert/strict');
process.env.MONGODB_URI='mongodb://127.0.0.1:28943';
process.env.GEMINI_MODEL='local-integration-test';
delete process.env.GEMINI_API_KEY;
const {explain}=require('../lib/agent');
const db=require('../lib/mongodb');
(async()=>{
  const input={id:'sodium',language:'ur'};
  const sample=await explain(input,db,()=>null);
  assert.equal(sample.stored,true);
  const fixture={question:'Database test?',explanation:'Fictional test'};
  const result=await explain(input,db,()=>fixture);
  assert.ok(['ai','cache'].includes(result.source));
  const cached=await explain(input);
  assert.equal(cached.source,'cache');
  assert.equal(cached.question,fixture.question);
  console.log('Local MongoDB write and read passed');
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});
