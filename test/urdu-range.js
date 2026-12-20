const assert = require('node:assert/strict');

// A text-only check cannot detect right-to-left range reversal. Measure the
// actual positions of the two ends and their unit in the fictional reply.
module.exports = async function checkUrduRange(paragraph) {
  const values = await paragraph.evaluate(node=>{
    const field = [...node.querySelectorAll('bdi')].find(el=>el.textContent==='12–16 g/dL');
    if (!field) return null;
    const positions = ['12','16','g/dL'].map(word=>{
      const i=field.textContent.indexOf(word);
      const range=document.createRange();
      range.setStart(field.firstChild,i);
      range.setEnd(field.firstChild,i+word.length);
      const box=range.getBoundingClientRect();
      return {left:box.left,top:box.top};
    });
    return {positions,text:node.textContent};
  });
  assert.ok(values,'Urdu range must be isolated from surrounding text');
  assert.match(values.text,/11\.2 g\/dL/);
  const [low,high,unit]=values.positions;
  assert.ok(low.left<high.left && high.left<unit.left,'Expected 12 then 16 then g/dL on screen');
  assert.ok(Math.abs(low.top-high.top)<2 && Math.abs(high.top-unit.top)<2);
};
