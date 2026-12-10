'use strict';

/* =========================================================
   Build dữ liệu Champions Dex từ nguồn:
     data-source/pokemon_champions_database.xlsx
     data-source/pokemon_champions_data.json
   Xuất ra:
     data/moves.json
     data/pokemon.json
     data/abilities.json
     data/items.json
     data/manifest.json
     assets/icons/<slug>.png   (icon 128px, tách từ sheet Pokemon)

   Chạy:  npm run build:data
   ========================================================= */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const AdmZip = require('adm-zip');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(ROOT, 'data-source');
const OUT_DIR = path.join(ROOT, 'data');
const ICON_DIR = path.join(ROOT, 'assets', 'icons');

const args = process.argv.slice(2);
const argVal = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const XLSX_PATH = path.resolve(argVal('--xlsx', path.join(SOURCE_DIR, 'pokemon_champions_database.xlsx')));
const JSON_PATH = path.resolve(argVal('--json', path.join(SOURCE_DIR, 'pokemon_champions_data.json')));
const BUILD_ICONS = !args.includes('--no-icons');

/* --------------------------------------------------------- */

const norm = (s) => String(s ?? '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd');

const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

const toInt = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};

const toFloat = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = parseFloat(String(v).replace('%', '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const TARGET_MAP = {
  'User': 'self',
  'One target': 'single',
  'Any one target': 'single',
  'One foe': 'single',
  'Both foes': 'all-opponents',
  'Everyone else': 'all-adjacent',
  "User's side": 'own-side',
  'User’s side': 'own-side',
  "User's team": 'own-side',
  'User’s team': 'own-side',
  'Whole field': 'entire-field',
  'Ally': 'ally',
  'User and ally': 'ally',
  'User or ally': 'ally',
  'A random foe': 'random',
  "Foes' side": 'opponent-side',
  'Foes’ side': 'opponent-side',
  'Last attacker': 'last-attacker',
};

const NEGATIVE_PRIORITY_FALLBACK = {
  'metal-burst': -5,
  'comeuppance': -5,
};

const TARGET_LABEL_EN = {
  self: 'User', single: 'One target', 'all-opponents': 'Both foes',
  'all-adjacent': 'Everyone else', 'own-side': "User's side", 'entire-field': 'Whole field',
  ally: 'User or ally', random: 'A random foe', 'opponent-side': "Foes' side",
  'last-attacker': 'Last attacker',
};

function fail(msg) {
  console.error('\n✖ ' + msg + '\n');
  process.exit(1);
}

/* --------------------------------------------------------- */

function main() {
  if (!fs.existsSync(XLSX_PATH)) fail(`Không thấy file xlsx: ${XLSX_PATH}`);
  if (!fs.existsSync(JSON_PATH)) fail(`Không thấy file json: ${JSON_PATH}`);

  console.log('• Đọc nguồn…');
  const wb = XLSX.readFile(XLSX_PATH);
  const sheet = (name) => XLSX.utils.sheet_to_json(wb.Sheets[name] || {}, { defval: '' });

  const rowsMon = sheet('Pokemon');
  const rowsMoves = sheet('Moves');
  const rowsAbilities = sheet('Abilities');
  const rowsItems = sheet('Items');
  const rowsPM = sheet('Pokemon_Move');

  const jsonMons = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  if (!rowsMon.length) fail('Sheet "Pokemon" rỗng hoặc không tồn tại.');
  if (!rowsMoves.length) fail('Sheet "Moves" rỗng hoặc không tồn tại.');

  /* ---------- Ability effects ---------- */
  const abilityInfo = new Map();
  for (const a of rowsAbilities) {
    const name = text(a.Ability);
    if (!name) continue;
    abilityInfo.set(norm(name), {
      name,
      role: text(a['Vai trò']),
      usage: toFloat(a.Usage),
      count: toInt(a['Số Pokémon sở hữu']),
      owners: text(a['Pokémon sở hữu']).split(',').map((s) => s.trim()).filter(Boolean),
      effect: text(a['Hiệu ứng']),
    });
  }

  /* ---------- Moves ---------- */
  console.log('• Dựng moves…');

  const learnersByMove = new Map();
  for (const row of rowsPM) {
    const moveName = text(row.Move);
    const monName = text(row['Pokémon']);
    if (!moveName || !monName) continue;
    if (!learnersByMove.has(moveName)) learnersByMove.set(moveName, []);
    const list = learnersByMove.get(moveName);
    if (!list.includes(monName)) list.push(monName);
  }

  const moves = [];
  const moveBySlug = new Map();
  const priorityFixed = [];

  for (const raw of rowsMoves) {
    const name = text(raw.Move);
    if (!name) continue;

    const id = slug(name);
    const category = text(raw['Loại']).toLowerCase();
    const effect = text(raw['Hiệu ứng']);
    const targetLabel = text(raw.Target);
    const target = TARGET_MAP[targetLabel] || slug(targetLabel) || '';

    let priority = toInt(raw.Priority);
    if (priority === null) {
      const m = /(?:[(,]\s*)?([−–-]\s*\d|\+\s*\d)\s*priority/i.exec(effect);
      if (m) {
        priority = Number(m[1].replace(/[−–\s+]/g, (c) => (c === '+' ? '' : '-')));
        priorityFixed.push(`${name} ${priority >= 0 ? '+' : ''}${priority}`);
      }
    }
    if (priority === null && NEGATIVE_PRIORITY_FALLBACK[id] !== undefined) {
      priority = NEGATIVE_PRIORITY_FALLBACK[id];
      priorityFixed.push(`${name} ${priority} (fallback)`);
    }
    if (priority === null) priority = 0;

    const accRaw = text(raw.Acc);
    const alwaysHits = accRaw === '∞';
    const accuracy = alwaysHits ? null : toFloat(accRaw);

    const tags = text(raw.Tag)
      .split(',')
      .map((s) => s.trim())
      .filter((t) => t && !/^[—–-]+$/.test(t));

    const learners = learnersByMove.get(name) || [];

    const move = {
      id,
      name,
      type: text(raw['Hệ']).toLowerCase(),
      category: ['physical', 'special', 'status'].includes(category) ? category : 'status',
      power: toInt(raw.Power),
      accuracy,
      alwaysHits,
      pp: toInt(raw.PP),
      priority,
      target,
      targetLabel: targetLabel || TARGET_LABEL_EN[target] || '',
      tags,
      effect,
      usage: toFloat(raw.Usage),
      learnedBy: learners,
      learnCount: learners.length,
    };

    moves.push(move);
    moveBySlug.set(id, move);
  }

  moves.sort((a, b) => a.name.localeCompare(b.name));

  /* ---------- Pokémon ---------- */
  console.log('• Dựng Pokémon (base stats suy ra từ stat Lv.50)…');

  const jsonByName = new Map();
  for (const p of jsonMons) jsonByName.set(norm(p.name), p);

  const pokemon = [];
  const unresolvedMoves = new Set();
  const noJson = [];
  let derivedChecked = 0;

  for (const row of rowsMon) {
    const name = text(row['Tên Pokémon']);
    if (!name) continue;
    const src = jsonByName.get(norm(name));
    if (!src) noJson.push(name);

    const hp = toInt(row.HP);
    const baseStats = {
      hp: Math.max(1, (hp ?? 0) - 75),
      atk: Math.max(1, (toInt(row.Atk) ?? 0) - 20),
      def: Math.max(1, (toInt(row.Def) ?? 0) - 20),
      spa: Math.max(1, (toInt(row.SpA) ?? 0) - 20),
      spd: Math.max(1, (toInt(row.SpD) ?? 0) - 20),
      spe: Math.max(1, (toInt(row.Spe) ?? 0) - 20),
    };
    if (hp !== null) derivedChecked += 1;

    const abilityNames = text(row['Ability có thể có']).split(',').map((s) => s.trim()).filter(Boolean);
    const abilities = abilityNames.map((a) => {
      const info = abilityInfo.get(norm(a));
      return { name: a, effect: info?.effect || '' };
    });

    const rawMoveNames = text(row['Move có thể học']).split(' - ').map((s) => s.trim()).filter(Boolean);
    const moveRefs = [];
    for (const moveName of rawMoveNames) {
      const id = slug(moveName);
      if (moveBySlug.has(id)) {
        if (!moveRefs.includes(id)) moveRefs.push(id);
      } else {
        unresolvedMoves.add(moveName);
      }
    }

    const types = (src?.types || [row['Hệ 1'], row['Hệ 2']])
      .filter(Boolean)
      .map((t) => text(t).toLowerCase());

    pokemon.push({
      id: src?.slug || slug(name),
      name,
      dex: toInt(src?.dex) ?? toInt(row['Dex']) ?? null,
      types,
      abilities,
      baseStats,
      total: Object.values(baseStats).reduce((a, b) => a + b, 0),
      movepool: moveRefs,
      icon: '',
    });
  }

  pokemon.sort((a, b) => (a.dex - b.dex) || a.name.localeCompare(b.name));

  /* ---------- Icons ---------- */
  console.log('• Tách icon từ xlsx…');
  if (!fs.existsSync(ICON_DIR)) fs.mkdirSync(ICON_DIR, { recursive: true });
  if (BUILD_ICONS) {
    try {
      extractIcons(rowsMon, pokemon);
    } catch (err) {
      console.warn('  ! Không tách được icon:', err.message);
    }
  }

  /* ---------- Abilities + Items (bonus) ---------- */
  const abilities = [...abilityInfo.values()].sort((a, b) => a.name.localeCompare(b.name));

  const items = rowsItems.map((raw) => ({
    name: text(raw.Item),
    type: text(raw['Hệ (nếu có)']).toLowerCase(),
    isNew: /^yes$/i.test(text(raw['Mới (M-D)'])),
    how: text(raw['Cách có / Giá']),
    price: text(raw['Giá']),
    usage: toFloat(raw['Usage (% đội)']),
    effect: text(raw['Hiệu ứng']),
  })).filter((i) => i.name).sort((a, b) => (b.usage ?? 0) - (a.usage ?? 0));

  /* ---------- Ghi file ---------- */
  console.log('• Ghi file…');
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  const generatedAt = new Date().toISOString();
  const gameMeta = { game: 'Pokémon Champions', generatedAt, source: 'pokemon_champions_database.xlsx' };

  writeJson('moves.json', { ...gameMeta, count: moves.length, moves });
  writeJson('pokemon.json', {
    ...gameMeta,
    count: pokemon.length,
    note: 'baseStats được suy ra từ stat Lv.50 (31 IV / 0 EV / nature trung tính): HP - 75, các stat khác - 20.',
    pokemon,
  });
  writeJson('abilities.json', { ...gameMeta, count: abilities.length, abilities });
  writeJson('items.json', { ...gameMeta, count: items.length, items });
  writeJson('manifest.json', {
    ...gameMeta,
    counts: {
      moves: moves.length,
      pokemon: pokemon.length,
      abilities: abilities.length,
      items: items.length,
    },
    dataQuality: {
      movesWithLearners: moves.filter((m) => m.learnCount > 0).length,
      movesAlwaysHit: moves.filter((m) => m.alwaysHits).length,
      movesNoPower: moves.filter((m) => m.power === null).length,
      movesNegativePriority: moves.filter((m) => m.priority < 0).length,
      pokemonWithIcon: pokemon.filter((p) => p.icon).length,
      unresolvedMoveNames: [...unresolvedMoves],
      priorityInferred: priorityFixed,
      unresolvedPokemonJson: noJson,
    },
  });

  /* ---------- Báo cáo ---------- */
  const unresolved = [...unresolvedMoves];
  console.log('\n✔ Xong');
  console.log(`  moves     : ${moves.length}`);
  console.log(`  pokemon   : ${pokemon.length}  (icon: ${pokemon.filter((p) => p.icon).length})`);
  console.log(`  abilities : ${abilities.length}`);
  console.log(`  items     : ${items.length}`);
  console.log(`  priority suy ra từ mô tả: ${priorityFixed.length}`);
  if (unresolved.length) console.log(`  ⚠ movepool không khớp move list (${unresolved.length}): ${unresolved.slice(0, 12).join(', ')}`);
  const noIcon = pokemon.filter((p) => !p.icon).map((p) => p.name);
  if (noIcon.length) console.log(`  ⚠ thiếu icon (${noIcon.length}): ${noIcon.slice(0, 10).join(', ')}`);
  console.log('');

  /* ---------- helpers ---------- */

  function writeJson(file, payload) {
    const dest = path.join(OUT_DIR, file);
    fs.writeFileSync(dest, JSON.stringify(payload, null, 2), 'utf8');
    const kb = (fs.statSync(dest).size / 1024).toFixed(0);
    console.log(`  → data/${file} (${kb} KB)`);
  }

  async function extractIcons(monRows, mons) {
    const zip = new AdmZip(XLSX_PATH);
    const drawingEntry = zip.getEntry('xl/drawings/drawing1.xml');
    const relsEntry = zip.getEntry('xl/drawings/_rels/drawing1.xml.rels');
    if (!drawingEntry || !relsEntry) throw new Error('không thấy drawing1.xml');

    const drawing = drawingEntry.getData().toString('utf8');
    const relsXml = relsEntry.getData().toString('utf8');

    const rels = new Map();
    for (const tag of relsXml.match(/<Relationship[^>]*>/g) || []) {
      const id = /Id="([^"]+)"/.exec(tag)?.[1];
      const target = /Target="([^"]+)"/.exec(tag)?.[1];
      if (id && target) rels.set(id, target.replace(/^\/?/, ''));
    }

    // Excel có thể ghi <oneCellAnchor> hoặc <xdr:oneCellAnchor> tuỳ namespace
    const anchors = drawing.match(/<(?:xdr:)?(oneCellAnchor|twoCellAnchor)[\s\S]*?<\/(?:xdr:)?\1>/g) || [];
    const iconByRow = new Map();
    for (const a of anchors) {
      const row = Number(/<(?:xdr:)?row>(\d+)<\/(?:xdr:)?row>/.exec(a)?.[1]);
      const rid = /r:embed="([^"]+)"/.exec(a)?.[1];
      const media = rid ? rels.get(rid) : null;
      if (Number.isFinite(row) && media) iconByRow.set(row, media);
    }

    let done = 0;
    let failed = 0;
    const tasks = [];

    for (let i = 0; i < monRows.length; i += 1) {
      const media = iconByRow.get(i + 1);
      if (!media) continue;
      const name = text(monRows[i]['Tên Pokémon']);
      const mon = mons.find((p) => norm(p.name) === norm(name));
      if (!mon) continue;

      const entry = zip.getEntry(media);
      if (!entry) { failed += 1; continue; }

      const outName = `${mon.id}.png`;
      const outPath = path.join(ICON_DIR, outName);
      mon.icon = `icons/${outName}`;

      tasks.push(
        sharp(entry.getData())
          .trim({ threshold: 8 })
          .resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png({ compressionLevel: 9, palette: true })
          .toFile(outPath)
          .then(() => { done += 1; })
          .catch(() => { failed += 1; mon.icon = ''; }),
      );
    }

    await Promise.all(tasks);
    console.log(`  → icons: ${done} ảnh (lỗi: ${failed})`);
  }
}

main();
