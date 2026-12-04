// Генерирует db/schema.sql из lib/schema.js
const fs = require('fs'), path = require('path'), S = require('../lib/schema');
fs.mkdirSync(path.join(__dirname, '..', 'db'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), '-- Digital Lab: схема БД (идемпотентная). Выполните целиком в Neon → SQL Editor.\n\n' + S.map(s => s + ';').join('\n\n') + '\n');
console.log('db/schema.sql written');
