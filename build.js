// Local browser dependencies. No document or browser request goes to a PDF or font CDN.
const { copyFileSync, cpSync, mkdirSync } = require('node:fs');
const dir = 'public/vendor';
mkdirSync(dir, { recursive: true });
for (const name of ['pdf', 'pdf.worker']) {
  copyFileSync('node_modules/pdfjs-dist/build/' + name + '.min.mjs', dir + '/' + name + '.mjs');
}
for (const folder of ['standard_fonts', 'cmaps', 'wasm', 'iccs']) {
  cpSync('node_modules/pdfjs-dist/' + folder, dir + '/' + folder, {recursive: true});
}
copyFileSync('node_modules/pdfjs-dist/LICENSE', dir + '/PDFJS-LICENSE.txt');
for (const [family,subset] of [['dm-sans','latin'], ['noto-naskh-arabic','arabic']]) {
  const from = 'node_modules/@fontsource-variable/' + family;
  copyFileSync(from + '/files/' + family + '-' + subset + '-wght-normal.woff2', dir + '/' + family + '.woff2');
  copyFileSync(from + '/LICENSE', dir + '/' + family + '-LICENSE.txt');
}
