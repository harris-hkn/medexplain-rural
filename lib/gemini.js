// Shared transport for the two private endpoints. Do not log prompts or provider bodies.
class ReportError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

async function generateJSON({ instructions, parts, schema, maxOutputTokens, signal }) {
  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ReportError(503, 'setup');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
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
  if (response.status === 429) throw new ReportError(429, 'busy');
  if ([401,403,404].includes(response.status)) throw new ReportError(503, 'setup');
  if (!response.ok) throw new ReportError(502, 'provider');
  const payload = await response.json();
  const candidate = payload.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') throw new ReportError(502, 'unclear');
  const output = candidate.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('');
  try { return JSON.parse(output); }
  catch { throw new ReportError(502, 'unclear'); }
}

module.exports = {generateJSON, ReportError};
