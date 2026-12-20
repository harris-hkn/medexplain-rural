const {explain} = require('../lib/agent');
module.exports = async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return res.status(405).json({error:'Use POST.'});
  }
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    return res.status(415).json({error:'Use JSON.'});
  try {
    const result = await explain(req.body);
    if (!result) return res.status(400).json({error:'Choose a sample and language.'});
    return res.status(200).json(result);
  } catch {
    return res.status(500).json({error:'Please try again.'});
  }
};
