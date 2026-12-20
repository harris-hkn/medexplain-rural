const privateEndpoint = require('../lib/private-api');
const {answerQuestion, MAX_BYTES} = require('../lib/chat');

module.exports = privateEndpoint({maxBytes:MAX_BYTES, handle:answerQuestion});
