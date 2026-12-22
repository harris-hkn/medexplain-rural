// Shared by report reading and follow-up chat. Keep provider responses private.
const {setTimeout: sleep} = require('node:timers/promises');
const REQUEST_MS = 48000;
const MIN_RETRY_MS = 8000;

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

function logFailure(operation, http, status, reason, suffix = '') {
  console.error('[MedExplain Gemini] operation=' + operation + ' http=' +
    (http || 'none') + ' status=' + status + ' reason=' + reason + suffix);
}

// Respect both forms of Retry-After and Google's RetryInfo minimum delay.
function retryDelay(response, details) {
  const header = response.headers?.get('retry-after')?.trim();
  const hint = details.find(item=>item?.['@type']==='type.googleapis.com/google.rpc.RetryInfo');
  const seconds = /^(\d+(?:\.\d+)?)s$/.exec(hint?.retryDelay || '')?.[1];
  let minimum = Number(seconds || 0) * 1000;
  if (header) {
    const wait = /^\d+$/.test(header) ? Number(header)*1000 : Date.parse(header)-Date.now();
    if (!Number.isNaN(wait)) minimum = Math.max(minimum,wait);
  }
  return Math.ceil(Math.max(1000,minimum) + Math.random()*500);
}

// Only an explicit upstream 503 is retried. Don't resend after an ambiguous
// timeout, user cancellation, invalid input, quota or credential failure.
async function handleFailure(response, operation, attempt, deadline, signal, useFallback) {
  let error;
  try { error = (await response.json())?.error; }
  catch { /* The provider can also send a non-JSON error page. */ }
  const status = statuses.has(error?.status) ? error.status : 'UNSPECIFIED';
  const details = Array.isArray(error?.details) ? error.details : [];
  const reason = details.find(detail=>reasons.has(detail?.reason))?.reason;
  signal.throwIfAborted();
  if (response.status === 503 && attempt === 1) {
    const delay = retryDelay(response,details);
    if (deadline-performance.now() >= delay+MIN_RETRY_MS) {
      logFailure(operation,503,status,reason || 'UNSPECIFIED',
        ' attempt=1 retry=' + (useFallback ? 'fallback' : 'same-model'));
      await sleep(delay,undefined,{signal});
      signal.throwIfAborted();
      if (deadline-performance.now() >= MIN_RETRY_MS) return;
    }
  }
  logFailure(operation,response.status,status,reason || 'UNSPECIFIED',' attempt='+attempt+' retry=none');
  if (response.status === 503) throw new ReportError(503, 'busy');
  if (response.status === 429) throw new ReportError(429, 'busy');
  if ([401,403,404].includes(response.status)) throw new ReportError(503, 'setup');
  throw new ReportError(502, 'provider');
}

async function generateJSON({ instructions, parts, schema, maxOutputTokens, signal }) {
  const operation = parts.some(part=>part.inlineData) ? 'report' : 'chat';
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
  // A second model is opt-in. Use only the same Google endpoint and account.
  const backup = process.env.GEMINI_FALLBACK_MODEL?.trim() || model;
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    logFailure(operation, 0, 'SETUP', 'MISSING_KEY');
    throw new ReportError(503, 'setup');
  }

  // Both attempts share the same deadline and identical request contents.
  const deadline = performance.now() + REQUEST_MS;
  const combined = AbortSignal.any([signal, AbortSignal.timeout(REQUEST_MS)]);
  const body = JSON.stringify({
    systemInstruction: {parts: [{text: instructions}]},
    contents: [{role: 'user', parts}],
    generationConfig: {responseMimeType: 'application/json', responseSchema: schema, maxOutputTokens}
  });
  let response, payload, attempt;
  for (attempt=1; attempt<=2; attempt++) {
    response = undefined;
    try {
      combined.throwIfAborted();
      const selected = attempt===1 ? model : backup;
      response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(selected) + ':generateContent', {
        method: 'POST', redirect: 'error',
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
        signal: combined, body
      });
      if (!response.ok) {
        await handleFailure(response,operation,attempt,deadline,combined,backup!==model);
        continue;
      }
      payload = await response.json();
      break;
    } catch (err) {
      if (err instanceof ReportError || signal.aborted) throw err;
      const code = err?.cause?.code || err?.code;
      const reason = combined.aborted || err?.name === 'TimeoutError' ? 'TIMEOUT' :
        networkCodes.has(code) ? code : response ? 'RESPONSE_READ_FAILED' : 'FETCH_FAILED';
      logFailure(operation,response?.status,'TRANSPORT',reason,' attempt='+attempt);
      combined.throwIfAborted();
      throw err;
    }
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
  let answer;
  try { answer = JSON.parse(output); }
  catch { unclear('INVALID_JSON'); }
  if (attempt===2) console.info('[MedExplain Gemini] operation='+operation+' status=RECOVERED attempt=2');
  return answer;
}

module.exports = {generateJSON, ReportError};
