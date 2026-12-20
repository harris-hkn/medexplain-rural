const {ReportError} = require('./gemini');

// Bound concurrent provider work in this runtime. Hosting quotas are still important.
let running = 0;
function privateEndpoint({maxBytes, handle, readiness = false}) {
  return async function endpoint(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    const error = (status,code) => res.status(status).json({error:code});
    if (req.headers['sec-fetch-site'] === 'cross-site') return error(403,'invalid');
    if (req.method === 'GET' && readiness) {
      return res.status(200).json({ready:Boolean(process.env.GEMINI_API_KEY)});
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', readiness ? 'GET, POST' : 'POST');
      return error(405,'invalid');
    }
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return error(415,'invalid');
    if (Number(req.headers['content-length']) > maxBytes) return error(413,'large');
    if (running >= 3) return error(429,'busy');
    const controller = new AbortController();
    const onClose = () => controller.abort();
    res.once('close',onClose);
    running++;
    try {
      const result = await handle(req.body,controller.signal);
      if (!controller.signal.aborted) return res.status(200).json(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ReportError) return error(err.status,err.message);
      if (err.name === 'TimeoutError') return error(504,'timeout');
      return error(502,'provider');
    } finally {
      running--;
      res.removeListener('close',onClose);
    }
  };
}
module.exports = privateEndpoint;
