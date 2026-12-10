'use strict';

/* =========================================================
   Kiểm tra nhanh dữ liệu trước khi build (dùng cho CI).
   Chạy: npm run verify
   ========================================================= */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const ICONS = path.join(ROOT, 'assets', 'icons');

const TYPES = new Set([
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark',
  'steel', 'fairy',
]);

const errors = [];
const warnings = [];

const readJson = (file) => {
  const full = path.join(DATA, file);
  if (!fs.existsSync(full)) {
    errors.push(`Thiếu file data/${file}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    errors.push(`data/${file} không phải JSON hợp lệ: ${err.message}`);
    return null;
  }
};

const movesDoc = readJson('moves.json');
const monDoc = readJson('pokemon.json');
const abilityDoc = readJson('abilities.json');
const itemDoc = readJson('items.json');
const manifest = readJson('manifest.json');

const moves = movesDoc?.moves || [];
const mons = monDoc?.pokemon || [];
const abilities = abilityDoc?.abilities || [];
const items = itemDoc?.items || [];

if (!moves.length) errors.push('data/moves.json không có move nào.');
if (!mons.length) errors.push('data/pokemon.json không có Pokémon nào.');

/* ---------- Số lượng so với manifest ---------- */
if (manifest?.counts) {
  const pairs = [
    ['moves', moves.length],
    ['pokemon', mons.length],
    ['abilities', abilities.length],
    ['items', items.length],
  ];
  for (const [key, actual] of pairs) {
    const expected = manifest.counts[key];
    if (Number.isFinite(expected) && expected !== actual) {
      errors.push(`Số lượng ${key} lệch manifest: manifest=${expected}, thực tế=${actual}. Chạy lại npm run build:data.`);
    }
  }
}

/* ---------- Move ---------- */
const moveIds = new Set();
for (const m of moves) {
  const label = `move "${m.name || m.id || '?'}"`;
  if (!m.id) errors.push(`${label} thiếu id.`);
  if (!m.name) errors.push(`${label} thiếu name.`);
  if (m.id && moveIds.has(m.id)) errors.push(`Trùng id move: ${m.id}`);
  if (m.id) moveIds.add(m.id);

  if (!TYPES.has(m.type)) errors.push(`${label} có type lạ: "${m.type}"`);
  if (!['physical', 'special', 'status'].includes(m.category)) {
    errors.push(`${label} có category lạ: "${m.category}"`);
  }
  if (m.power !== null && !(Number.isFinite(m.power) && m.power >= 0 && m.power <= 400)) {
    errors.push(`${label} power không hợp lệ: ${m.power}`);
  }
  if (m.accuracy !== null && !(Number.isFinite(m.accuracy) && m.accuracy >= 0 && m.accuracy <= 100)) {
    errors.push(`${label} accuracy không hợp lệ: ${m.accuracy}`);
  }
  if (m.alwaysHits && m.accuracy !== null) {
    warnings.push(`${label} alwaysHits nhưng vẫn có accuracy.`);
  }
  if (!Number.isFinite(m.priority)) errors.push(`${label} priority không phải số: ${m.priority}`);
  if (!Array.isArray(m.tags)) warnings.push(`${label} tags không phải mảng.`);
  if (!Array.isArray(m.learnedBy)) warnings.push(`${label} learnedBy không phải mảng.`);
  if (m.learnedBy && m.learnCount !== m.learnedBy.length) {
    warnings.push(`${label} learnCount (${m.learnCount}) ≠ learnedBy.length (${m.learnedBy.length}).`);
  }
  if (m.tags?.some((t) => /^[—–-]+$/.test(t))) warnings.push(`${label} còn tag rỗng "—".`);
}

/* ---------- Pokémon ---------- */
const monNames = new Set();
for (const p of mons) {
  const label = `Pokémon "${p.name || p.id || '?'}"`;
  if (!p.id) errors.push(`${label} thiếu id.`);
  if (!p.name) errors.push(`${label} thiếu name.`);
  if (p.name && monNames.has(p.name)) errors.push(`Trùng tên Pokémon: ${p.name}`);
  if (p.name) monNames.add(p.name);

  if (!Array.isArray(p.types) || !p.types.length) errors.push(`${label} thiếu types.`);
  for (const t of p.types || []) {
    if (!TYPES.has(t)) errors.push(`${label} có type lạ: "${t}"`);
  }

  const st = p.baseStats || {};
  for (const k of ['hp', 'atk', 'def', 'spa', 'spd', 'spe']) {
    const v = st[k];
    if (!Number.isFinite(v) || v < 1 || v > 255) errors.push(`${label} baseStat ${k} không hợp lệ: ${v}`);
  }
  const sum = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].reduce((a, k) => a + (Number(st[k]) || 0), 0);
  if (p.total !== sum) warnings.push(`${label} total (${p.total}) ≠ tổng base stats (${sum}).`);

  if (!Array.isArray(p.abilities)) errors.push(`${label} abilities không phải mảng.`);
  if (!Array.isArray(p.movepool)) errors.push(`${label} movepool không phải mảng.`);

  for (const ref of p.movepool || []) {
    if (!moveIds.has(ref)) errors.push(`${label} movepool tham chiếu move không tồn tại: "${ref}"`);
  }

  if (p.icon) {
    const iconPath = path.join(ROOT, 'assets', p.icon.replace(/^icons\//, 'icons/'));
    if (!fs.existsSync(iconPath)) errors.push(`${label} thiếu file icon: assets/${p.icon}`);
  } else {
    warnings.push(`${label} không có icon.`);
  }
}

/* ---------- Ability / Item ---------- */
const abilNames = new Set(abilities.map((a) => String(a.name || '').toLowerCase()));
for (const p of mons) {
  for (const a of p.abilities || []) {
    const name = String(a?.name || a || '');
    if (!abilNames.has(name.toLowerCase())) warnings.push(`Ability "${name}" của ${p.name} không có trong abilities.json.`);
  }
}
for (const a of abilities) {
  if (!a.name) errors.push('Có ability thiếu name.');
}
for (const i of items) {
  if (!i.name) errors.push('Có item thiếu name.');
}

/* ---------- Icon ---------- */
if (fs.existsSync(ICONS)) {
  const iconFiles = fs.readdirSync(ICONS).filter((f) => f.toLowerCase().endsWith('.png'));
  if (iconFiles.length < mons.length) {
    warnings.push(`Chỉ có ${iconFiles.length} icon cho ${mons.length} Pokémon.`);
  }
} else {
  errors.push('Thiếu thư mục assets/icons.');
}

/* ---------- Báo cáo ---------- */
console.log('Champions Dex — kiểm tra dữ liệu');
console.log(`  moves     : ${moves.length}`);
console.log(`  pokemon   : ${mons.length}`);
console.log(`  abilities : ${abilities.length}`);
console.log(`  items     : ${items.length}`);

if (warnings.length) {
  console.log(`\n⚠ ${warnings.length} cảnh báo:`);
  for (const w of warnings.slice(0, 30)) console.log('  - ' + w);
  if (warnings.length > 30) console.log(`  … và ${warnings.length - 30} cảnh báo khác`);
}

if (errors.length) {
  console.error(`\n✖ ${errors.length} lỗi:`);
  for (const e of errors.slice(0, 40)) console.error('  - ' + e);
  if (errors.length > 40) console.error(`  … và ${errors.length - 40} lỗi khác`);
  process.exit(1);
}

console.log('\n✔ Dữ liệu hợp lệ.');
