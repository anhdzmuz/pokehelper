'use strict';

/* =========================================================
   Gom web app cho Android/Capacitor vào thư mục www/.
   Chạy: npm run build:web
   ========================================================= */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');

const copyDir = (src, dest) => {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
};

const copyFile = (src, dest) => {
  if (!fs.existsSync(src)) {
    console.warn('  ! thiếu file', path.relative(ROOT, src));
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
};

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

copyDir(path.join(ROOT, 'renderer'), WWW);
copyDir(path.join(ROOT, 'assets', 'icons'), path.join(WWW, 'assets', 'icons'));
copyFile(path.join(ROOT, 'assets', 'icon.png'), path.join(WWW, 'assets', 'icon.png'));

for (const name of ['moves.json', 'pokemon.json', 'abilities.json', 'items.json', 'manifest.json']) {
  copyFile(path.join(ROOT, 'data', name), path.join(WWW, 'data', name));
}

const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name));
    else files.push(path.join(dir, entry.name));
  }
};
walk(WWW);
const total = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);

console.log(`✔ www/ sẵn sàng: ${files.length} file, ${(total / 1024 / 1024).toFixed(2)} MB`);
