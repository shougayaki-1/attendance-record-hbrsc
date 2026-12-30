// Next.js's existing local font-test hook. Synthetic builds only; no fonts are retrieved externally.
const path = require('node:path');
const fontPath = path.join(path.dirname(require.resolve('next/package.json')), 'dist/next-devtools/server/font/geist-latin.woff2');
module.exports = new Proxy({}, { get: (_unused, url) => {
  if (typeof url !== 'string') return undefined;
  const family = (new URL(url).searchParams.get('family') || '').split(':')[0].replaceAll('+', ' ');
  if (!['Inter','Poppins','Noto Sans JP'].includes(family)) throw new Error('Unexpected fixture font family');
  return `/* latin */\n@font-face { font-family: '${family}'; font-style: normal; font-weight: 100 900; font-display: swap; src: url(${fontPath}) format('woff2'); unicode-range: U+0000-00FF; }`;
} });
