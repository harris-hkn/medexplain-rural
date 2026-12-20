// Preserve older A4 example links.
const oldSample = new URLSearchParams(location.search).get('test');
location.replace(oldSample ? 'sample.html?test=' + encodeURIComponent(oldSample) : '/');
