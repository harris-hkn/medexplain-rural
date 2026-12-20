const privateEndpoint = require('../lib/private-api');
const {validateRequest, analyze} = require('../lib/report');

module.exports = privateEndpoint({
  maxBytes: 4100000,
  readiness: true,
  handle(body, signal) {
    validateRequest(body);
    return analyze(body, signal);
  }
});
