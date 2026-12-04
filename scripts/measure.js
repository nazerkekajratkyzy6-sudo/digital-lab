// Замер начальной загрузки участника: node scripts/measure.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const root = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(\/[^"#?]+\.(?:js|css))[^"]*"/g)].map(m => m[1]);
const files = ['/index.html', ...refs];
let raw = 0, gz = 0, br = 0;
console.log('Файл'.padEnd(28), 'raw'.padStart(9), 'gzip'.padStart(9), 'brotli'.padStart(9));
files.forEach(f => {
  const b = fs.readFileSync(path.join(root, f));
  const g = zlib.gzipSync(b, { level: 9 }).length, r = zlib.brotliCompressSync(b).length;
  raw += b.length; gz += g; br += r;
  console.log(f.padEnd(28), String(b.length).padStart(9), String(g).padStart(9), String(r).padStart(9));
});
console.log('ИТОГО'.padEnd(28), String(raw).padStart(9), String(gz).padStart(9), String(br).padStart(9), ' запросов:', files.length);
console.log('gzip: ' + (gz / 1024).toFixed(1) + ' КБ, brotli: ' + (br / 1024).toFixed(1) + ' КБ (цель ≤ 300–500 КБ)');
