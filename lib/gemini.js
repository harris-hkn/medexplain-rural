// Shared by report reading and follow-up chat. Keep provider responses private.
class ReportError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

// Use only fixed codes. Error messages, provider bodies, model names, headers,
// keys, questions and reports must never be written to the logs.
const statuses = new Set([
  'INVALID_ARGUMENT','UNAUTHENTICATED','PERMISSION_DENIED','NOT_FOUND',
  'FAILED_PRECONDITION','RESOURCE_EXHAUSTED','CANCELLED','DEADLINE_EXCEEDED',
  'INTERNAL','UNAVAILABLE','UNKNOWN','OUT_OF_RANGE','UNIMPLEMENTED'
]);
const reasons = new Set([
  'API_KEY_INVALID','API_KEY_EXPIRED','API_KEY_NOT_FOUND','API_KEY_SERVICE_BLOCKED',
  'API_KEY_HTTP_REFERRER_BLOCKED','API_KEY_IP_ADDRESS_BLOCKED','SERVICE_DISABLED',
  'BILLING_DISABLED','RATE_LIMIT_EXCEEDED','QUOTA_EXCEEDED','CONSUMER_INVALID',
  'API_KEY_BLOCKED','API_KEY_REVOKED','PERMISSION_DENIED','ACCESS_TOKEN_SCOPE_INSUFFICIENT'
]);
const networkCodes = new Set([
  'ECONNRESET','ECONNREFUSED','ENOTFOUND','ETIMEDOUT','EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET','UND_ERR_HEADERS_TIMEOUT',
  'ERR_INVALID_CHAR','ERR_INVALID_HTTP_TOKEN','ERR_TLS_CERT_ALTNAME_INVALID'
]);

function logFailure(operation, http, status, reason) {
  console.error('[MedExplain Gemini] operation=' + operation + ' http=' +
    (http || 'none') + ' status=' + status + ' reason=' + reason);
}

async function handleFailure(response, operation) {
  let error;
  try { error = (await response.json())?.error; }
  catch { /* The provider can also send a non-JSON error page. */ }
  const status = statuses.has(error?.status) ? error.status : 'UNSPECIFIED';
  const details = Array.isArray(error?.details) ? error.details : [];
  const reason = details.find(detail=>reasons.has(detail?.reason))?.reason;
  logFailure(operation, response.status, status, reason || 'UNSPECIFIED');
  if (response.status === 429) throw new ReportError(429, 'busy');
  if ([401,403,404].includes(response.status)) throw new ReportError(503, 'setup');
  throw new ReportError(502, 'provider');
}

async function generateJSON({ instructions, parts, schema, maxOutputTokens, signal }) {
  const operation = parts.some(part=>part.inlineData) ? 'report' : 'chat';
  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    logFailure(operation, 0, 'SETUP', 'MISSING_KEY');
    throw new ReportError(503, 'setup');
  }

  let response, payload;
  try {
    response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent', {
      method: 'POST', redirect: 'error',
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
      signal: AbortSignal.any([signal, AbortSignal.timeout(48000)]),
      body: JSON.stringify({
        systemInstruction: {parts: [{text: instructions}]},
        contents: [{role: 'user', parts}],
        generationConfig: {responseMimeType: 'application/json', responseSchema: schema, maxOutputTokens}
      })
    });
    if (!response.ok) return handleFailure(response,operation);
    payload = await response.json();
  } catch (err) {
    if (!signal.aborted) {
      const code = err?.cause?.code || err?.code;
      const reason = err?.name === 'TimeoutError' ? 'TIMEOUT' :
        networkCodes.has(code) ? code : response ? 'RESPONSE_READ_FAILED' : 'FETCH_FAILED';
      logFailure(operation, response?.status, 'TRANSPORT', reason);
    }
    throw err;
  }

  const unclear = reason=>{
    logFailure(operation,response.status,'INCOMPLETE',reason);
    throw new ReportError(502,'unclear');
  };
  const candidate = payload?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') {
    const known = ['MAX_TOKENS','SAFETY','RECITATION','OTHER','LANGUAGE','BLOCKLIST','PROHIBITED_CONTENT'];
    unclear(known.includes(candidate?.finishReason) ? candidate.finishReason : 'NO_COMPLETE_ANSWER');
  }
  const content = candidate.content?.parts;
  if (!Array.isArray(content)) unclear('MISSING_CONTENT');
  const output = content.filter(p=>p && !p.thought && typeof p.text==='string').map(p=>p.text).join('');
  try { return JSON.parse(output); }
  catch { unclear('INVALID_JSON'); }
}

module.exports = {generateJSON, ReportError};