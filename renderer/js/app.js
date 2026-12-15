'use strict';

/* =========================================================
   Champions Dex — logic giao diện
   Dữ liệu được nạp từ main process (data/moves.json + data/pokemon.json).
   Bộ chuẩn hoá bên dưới chấp nhận nhiều "kiểu" JSON khác nhau:
   - Schema riêng của app (xem HUONG-DAN-DATA.md)
   - PokeAPI (type.name, damage_class.name, stats[], effect_entries…)
   - Dạng map: { "thunderbolt": { ... }, ... }
   ========================================================= */

(() => {
  const { TYPE_COLORS, TYPE_NAMES_VI, TYPES, effectiveness } = window.DexTypes;
  const ANDROID = window.Android || null;
  const androidBridge = () => window.Android || ANDROID;
  const IS_MOBILE = !!ANDROID || /Android/i.test(navigator.userAgent);
  const IS_EMBED = /[?&]embed=1/.test(location.search);
  const ASSET_BASE = location.protocol === 'file:' ? '../assets/' : 'assets/';

  /* ---------------------------------------------------------
     Tiện ích
     --------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(
    /^[.#\[]/.test(sel) || /[\s>+~]/.test(sel) ? sel : `#${sel}`,
  );
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);

  const norm = (s) => String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

  const fold = (s) => norm(s).replace(/\s+/g, ' ').trim();
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const pretty = (s) => String(s ?? '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

  const int = (v, def = 0) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : def;
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const numOrNull = (v) => {
    if (v === null || v === undefined || v === '' || v === false) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  /* ---------------------------------------------------------
     Tuỳ chọn giao diện
     - 7 bộ màu theo Pokémon huyền thoại (+ bộ Champions mặc định)
     - chế độ Tối / Sáng / Theo máy / Theo giờ
     - màu chủ đạo và nền tách riêng
     - độ mờ nền bảng overlay
     --------------------------------------------------------- */

  const PREF_THEME = 'cd-theme';
  const PREF_OPACITY = 'cd-opacity';
  const PREF_SKIN = 'cd-skin';
  const PREF_ACCENT = 'cd-accent';
  const PREF_BG = 'cd-bg';
  const PREF_MODE = 'cd-mode';
  const PREF_UI = 'cd-ui';
  const overlayBridge = () => window.AndroidOverlay || null;

  /* Một bộ giao diện gồm: accent (màu chủ đạo), top/bottom (nền),
     header (thanh tiêu đề do Android vẽ) và dot (chấm màu trong danh sách). */
  const SKINS = [
    {
      id: 'champions', name: 'Mặc định', dot: '#ffcb3d',
      dark: { accent: '#ffcb3d', top: '#1a1b1f', bottom: '#0b0c0f', header: '#1c1d22' },
      light: { accent: '#b07d00', top: '#ffffff', bottom: '#eef2f9', header: '#f2f5fb' },
    },
    {
      id: 'rayquaza', name: 'Rayquaza', dot: '#3ddc84',
      dark: { accent: '#3ddc84', top: '#112b1c', bottom: '#08130d', header: '#163626' },
      light: { accent: '#0d7a44', top: '#f7fdf9', bottom: '#e6f7ee', header: '#f1fbf5' },
    },
    {
      id: 'mew', name: 'Mew', dot: '#ff8ad4',
      dark: { accent: '#ff8ad4', top: '#2a142c', bottom: '#120a14', header: '#331a38' },
      light: { accent: '#b62a7c', top: '#fff7fc', bottom: '#fbe9f4', header: '#fdf2f9' },
    },
    {
      id: 'zapdos', name: 'Zapdos', dot: '#ffd93b',
      dark: { accent: '#ffd93b', top: '#29220a', bottom: '#120f05', header: '#31290b' },
      light: { accent: '#8a6a00', top: '#fffdf2', bottom: '#fbf3d8', header: '#fdf8e3' },
    },
    {
      id: 'kyogre', name: 'Kyogre', dot: '#4d9fff',
      dark: { accent: '#4d9fff', top: '#0f2136', bottom: '#070d18', header: '#15304a' },
      light: { accent: '#1257a8', top: '#f6faff', bottom: '#e6f0fc', header: '#eef6ff' },
    },
    {
      id: 'groudon', name: 'Groudon', dot: '#ff5f3d',
      dark: { accent: '#ff5f3d', top: '#2f140c', bottom: '#150806', header: '#39190f' },
      light: { accent: '#bc3f1c', top: '#fff8f5', bottom: '#fbeae3', header: '#fdf1ec' },
    },
    {
      id: 'giratina', name: 'Giratina', dot: '#a97bff',
      dark: { accent: '#a97bff', top: '#201530', bottom: '#0d0818', header: '#291c40' },
      light: { accent: '#6636c4', top: '#faf8ff', bottom: '#efe9fb', header: '#f4f0ff' },
    },
    {
      id: 'arceus', name: 'Arceus', dot: '#ffe08a',
      dark: { accent: '#ffe08a', top: '#272113', bottom: '#130f0a', header: '#2e2819' },
      light: { accent: '#8a6a12', top: '#fffdf6', bottom: '#f7efdc', header: '#fbf5e6' },
    },
  ];

  const BG_PRESETS = [
    { id: 'auto', name: 'Theo bộ', dot: null },
    {
      id: 'violet', name: 'Tím đậm', dot: '#6b4bd6',
      dark: { top: '#1b1533', bottom: '#0c0a18', header: '#221a3d' },
      light: { top: '#f6f3fc', bottom: '#ece6f7', header: '#f9f6fe' },
    },
    {
      id: 'black', name: 'Đen sâu', dot: '#26272c',
      dark: { top: '#121216', bottom: '#060608', header: '#191a1f' },
      light: { top: '#f5f6f8', bottom: '#e9ebef', header: '#f2f3f5' },
    },
    {
      id: 'navy', name: 'Xanh đậm', dot: '#1f4c96',
      dark: { top: '#0e1b33', bottom: '#060b16', header: '#12233f' },
      light: { top: '#f2f6fd', bottom: '#e5ecf9', header: '#eef4fc' },
    },
  ];

  const MODES = [
    { id: 'dark', label: 'Tối' },
    { id: 'light', label: 'Sáng' },
    { id: 'system', label: 'Theo máy' },
    { id: 'hour', label: 'Theo giờ' },
  ];

  const ui = { skin: 'champions', accent: '', bg: 'auto', mode: 'dark' };

  function readPref(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function writePref(key, value) {
    try { localStorage.setItem(key, value); } catch { /* bỏ qua */ }
  }

  function skinById(id) {
    return SKINS.find((s) => s.id === id) || SKINS[0];
  }

  function bgById(id) {
    return BG_PRESETS.find((b) => b.id === id) || BG_PRESETS[0];
  }

  /* "Theo máy" đọc cài đặt hệ thống, "Theo giờ" sáng 6h–18h. */
  function prefersLight() {
    if (ui.mode === 'light') return true;
    if (ui.mode === 'dark') return false;
    if (ui.mode === 'system') {
      try { return !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches); } catch { return false; }
    }
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  }

  function hexToRgb(hex) {
    const h = String(hex || '').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const withAlpha = (hex, a) => {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  };

  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /* Bộ màu thực tế = bộ giao diện + (màu chủ đạo riêng) + (nền riêng) + chế độ sáng/tối. */
  function resolvedPalette() {
    const light = prefersLight();
    const skin = skinById(ui.skin);
    const base = light ? skin.light : skin.dark;
    const bg = bgById(ui.bg);
    const bgc = bg.id === 'auto' ? null : (light ? bg.light : bg.dark);
    const accentSkin = skinById(ui.accent || ui.skin);
    const accent = (light ? accentSkin.light : accentSkin.dark).accent;

    return {
      light,
      accent,
      top: bgc ? bgc.top : base.top,
      bottom: bgc ? bgc.bottom : base.bottom,
      header: bgc ? bgc.header : base.header,
    };
  }

  /* Áp bộ màu lên web + gửi màu cho Android vẽ header/nền khung overlay. */
  function paintUi() {
    const p = resolvedPalette();
    const body = document.body;
    body.classList.toggle('theme-light', p.light);

    const s = body.style;
    s.setProperty('--accent', p.accent);
    s.setProperty('--accent-soft', withAlpha(p.accent, p.light ? 0.13 : 0.15));
    s.setProperty('--accent-fg', luminance(p.accent) > 0.33 ? '#10131a' : '#ffffff');
    s.setProperty('--skin-a', p.top);
    s.setProperty('--skin-b', p.bottom);
    s.setProperty('--skin-glow', withAlpha(p.accent, p.light ? 0.1 : 0.13));
    s.setProperty('--skin-glow2', withAlpha(p.accent, p.light ? 0.06 : 0.08));
    s.setProperty('--sheet-bg', p.light ? '#ffffff' : p.top);

    const btn = $('btnTheme');
    if (btn) {
      btn.setAttribute('aria-pressed', p.light ? 'true' : 'false');
      btn.title = p.light ? 'Chuyển giao diện tối' : 'Chuyển giao diện sáng';
    }

    const colors = JSON.stringify({
      light: p.light, accent: p.accent, top: p.top, bottom: p.bottom, header: p.header,
    });
    for (const bridge of [overlayBridge(), androidBridge()]) {
      if (!bridge) continue;
      try {
        if (bridge.setSkin) bridge.setSkin(colors);
        else if (bridge.setTheme) bridge.setTheme(p.light);
      } catch { /* bỏ qua */ }
    }

    const prefs = JSON.stringify({ skin: ui.skin, accent: ui.accent, bg: ui.bg, mode: ui.mode });
    writePref(PREF_UI, prefs);
    writePref(PREF_THEME, p.light ? 'light' : 'dark');
    for (const bridge of [overlayBridge(), androidBridge()]) {
      if (bridge && bridge.saveUi) {
        try { bridge.saveUi(prefs); } catch { /* bỏ qua */ }
      }
    }
  }

  function setMode(mode, persist = true) {
    ui.mode = MODES.some((m) => m.id === mode) ? mode : 'dark';
    if (persist) writePref(PREF_MODE, ui.mode);
    paintUi();
    syncSkinSheet();
  }

  function applyTheme(light, persist = true) {
    setMode(light ? 'light' : 'dark', persist);
  }

  /* Đọc cấu hình: localStorage của WebView hiện tại, ưu tiên bản Android lưu
     (SharedPreferences) để app chính và overlay dùng chung một bộ màu. */
  function loadUi() {
    ui.skin = skinById(readPref(PREF_SKIN) || 'champions').id;
    const savedAccent = readPref(PREF_ACCENT) || '';
    ui.accent = savedAccent && SKINS.some((s) => s.id === savedAccent) ? savedAccent : '';
    ui.bg = bgById(readPref(PREF_BG) || 'auto').id;
    const savedMode = readPref(PREF_MODE);
    ui.mode = MODES.some((m) => m.id === savedMode)
      ? savedMode
      : (readPref(PREF_THEME) === 'light' ? 'light' : 'dark');

    let raw = '';
    try {
      const bridge = overlayBridge() || androidBridge();
      if (bridge && bridge.loadUi) raw = bridge.loadUi() || '';
    } catch { raw = ''; }
    if (!raw) raw = readPref(PREF_UI) || '';

    if (raw) {
      try {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          if (o.skin && SKINS.some((s) => s.id === o.skin)) ui.skin = o.skin;
          if (typeof o.accent === 'string'
            && (!o.accent || SKINS.some((s) => s.id === o.accent))) ui.accent = o.accent;
          if (o.bg && BG_PRESETS.some((b) => b.id === o.bg)) ui.bg = o.bg;
          if (o.mode && MODES.some((m) => m.id === o.mode)) ui.mode = o.mode;
        }
      } catch { /* dữ liệu cũ hỏng thì bỏ qua */ }
    }
  }

  function applyAppOpacity(value, persist = true) {
    const v = clamp(Number(value) || 1, 0.3, 1);
    const slider = $('appOpacity');
    const label = $('appOpacityVal');
    if (slider) slider.value = String(Math.round(v * 100));
    if (label) label.textContent = `${Math.round(v * 100)}%`;

    const bridge = overlayBridge();
    const native = !!(bridge && bridge.setOpacity);
    if (native) {
      try { bridge.setOpacity(v); } catch { /* bỏ qua */ }
    }
    // Có bridge: Android vẽ nền + chỉnh alpha nền (chữ/viền không đổi).
    // Không có bridge (xem trước): tự làm mờ lớp nền web.
    document.body.classList.toggle('native-bg', native);
    document.documentElement.style.setProperty('--app-bg-alpha', native ? '0' : String(v));

    if (persist) writePref(PREF_OPACITY, String(v));
  }

  function setupQuickTools() {
    $('btnTheme')?.addEventListener('click', () => {
      applyTheme(!document.body.classList.contains('theme-light'));
    });
    const slider = $('appOpacity');
    if (slider) {
      const onInput = (e) => applyAppOpacity(Number(e.target.value) / 100);
      slider.addEventListener('input', onInput);
      slider.addEventListener('change', onInput);
    }

    const savedOpacity = readPref(PREF_OPACITY);
    // Luôn gọi (kể cả mặc định 100%) để bật/tắt lớp nền web đúng chế độ.
    applyAppOpacity(savedOpacity ? Number(savedOpacity) : 1, false);
  }

  // Áp dụng sớm để không bị nháy màu khi mở app
  loadUi();
  paintUi();

  /* ---------------- Bảng tuỳ chỉnh giao diện ---------------- */

  function buildSkinSheet() {
    const grid = $('skinGrid');
    if (!grid) return;

    grid.innerHTML = SKINS.map((s) => `
      <button type="button" class="skin-tile" data-skin="${s.id}" role="option" aria-selected="false">
        <span class="skin-dot" style="--dot:${s.dot}"></span>
        <span class="skin-name">${esc(s.name)}</span>
      </button>`).join('');

    const accents = $('accentRow');
    if (accents) {
      const auto = '<button type="button" class="swatch auto" data-accent="" title="Theo bộ giao diện" aria-label="Theo bộ giao diện"></button>';
      accents.innerHTML = auto + SKINS.filter((s) => s.id !== 'champions').map((s) => (
        `<button type="button" class="swatch" data-accent="${s.id}" style="--sw:${s.dot}" title="Màu ${esc(s.name)}" aria-label="Màu ${esc(s.name)}"></button>`
      )).join('');
    }

    const modes = $('modeSeg');
    if (modes) {
      modes.innerHTML = MODES.map((m) => `<button type="button" data-mode="${m.id}">${esc(m.label)}</button>`).join('');
    }

    const bgRow = $('bgRow');
    if (bgRow) {
      bgRow.innerHTML = BG_PRESETS.map((b) => {
        const a = b.dark ? b.dark.top : '#1a1b1f';
        const c = b.dark ? b.dark.bottom : '#0b0c0f';
        return `
          <button type="button" class="bg-tile" data-bg="${b.id}">
            <span class="bg-fill" style="--a:${a};--b:${c}"></span>
            <span class="bg-name">${esc(b.name)}</span>
          </button>`;
      }).join('');
    }

    syncSkinSheet();
  }

  function syncSkinSheet() {
    $$('#skinGrid [data-skin]').forEach((el) => {
      const on = el.dataset.skin === ui.skin;
      el.classList.toggle('active', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('#accentRow [data-accent]').forEach((el) => {
      el.classList.toggle('active', (el.dataset.accent || '') === ui.accent);
    });
    $$('#modeSeg [data-mode]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mode === ui.mode);
    });
    $$('#bgRow [data-bg]').forEach((el) => {
      el.classList.toggle('active', el.dataset.bg === ui.bg);
    });

    const autoFill = $('#bgRow [data-bg="auto"] .bg-fill');
    if (autoFill) {
      const p = resolvedPalette();
      autoFill.style.setProperty('--a', p.top);
      autoFill.style.setProperty('--b', p.bottom);
    }
  }

  function setupSkinSheet() {
    buildSkinSheet();

    const overlay = $('skinOverlay');
    const closeSheet = () => { if (overlay) overlay.hidden = true; };

    $('btnSkin')?.addEventListener('click', () => {
      if (!overlay) return;
      syncSkinSheet();
      overlay.hidden = false;
    });
    $('skinClose')?.addEventListener('click', closeSheet);
    overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeSheet(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && !overlay.hidden) closeSheet();
    });

    $('skinGrid')?.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-skin]');
      if (!tile) return;
      ui.skin = skinById(tile.dataset.skin).id;
      writePref(PREF_SKIN, ui.skin);
      paintUi();
      syncSkinSheet();
    });

    $('accentRow')?.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-accent]');
      if (!sw) return;
      const id = sw.dataset.accent || '';
      ui.accent = id && SKINS.some((s) => s.id === id) ? id : '';
      writePref(PREF_ACCENT, ui.accent);
      paintUi();
      syncSkinSheet();
    });

    $('bgRow')?.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-bg]');
      if (!tile) return;
      ui.bg = bgById(tile.dataset.bg).id;
      writePref(PREF_BG, ui.bg);
      paintUi();
      syncSkinSheet();
    });

    $('modeSeg')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      setMode(btn.dataset.mode);
    });

    watchMode();
  }

  /* Chế độ "Theo máy" / "Theo giờ" tự cập nhật khi hệ thống đổi theme hoặc sang giờ khác. */
  function watchMode() {
    try {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const onChange = () => { if (ui.mode === 'system') paintUi(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch { /* trình duyệt cũ */ }

    setInterval(() => {
      if (ui.mode !== 'hour') return;
      const want = prefersLight();
      if (document.body.classList.contains('theme-light') !== want) paintUi();
    }, 60000);
  }

  const CAT_LABEL = { physical: 'Vật lý', special: 'Đặc biệt', status: 'Trạng thái', unknown: 'Chưa rõ' };
  const CAT_SHORT = { physical: 'PHYS', special: 'SPEC', status: 'STATUS', unknown: '—' };

  const TARGET_LABEL = {
    single: '1 mục tiêu', adjacent: '1 mục tiêu kề', 'all-adjacent': 'Tất cả kề bên',
    all: 'Tất cả Pokémon', self: 'Bản thân', ally: 'Đồng đội', 'adjacent-ally': 'Đồng đội kề',
    'all-allies': 'Toàn bộ đồng đội', 'own-side': 'Sân của mình', 'opponent-side': 'Sân đối phương',
    'all-opponents': 'Mọi đối thủ', random: 'Mục tiêu ngẫu nhiên', 'entire-field': 'Toàn sân',
    user: 'Bản thân', 'user-and-allies': 'Bản thân & đồng đội',
  };

  const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const STAT_LABEL = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
  const POKEAPI_STAT = {
    hp: 'hp', attack: 'atk', defense: 'def',
    'special-attack': 'spa', 'special-defense': 'spd', speed: 'spe',
  };

  const state = {
    moves: [],
    moveIndex: new Map(),
    moveAlias: new Map(),
    pokemon: [],
    monIndex: new Map(),
    monAlias: new Map(),
    tab: 'moves',
    view: 'list',          // list | detail
    currentMoveId: null,
    currentMonId: null,
    monMoveCat: 'physical',
    query: '',
    type: null,
    cat: '',
    cursor: 0,
    results: [],
    dexResults: [],
    history: [],
    meta: {},
    calc: { atkId: '', defId: '', moveId: '' },
    booted: false,
  };

  /* ---------------------------------------------------------
     Chuẩn hoá dữ liệu
     --------------------------------------------------------- */

  function toList(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') {
      const arr = Object.values(value).find(Array.isArray);
      if (arr) return arr;
      const vals = Object.entries(value);
      if (vals.length && vals.every(([, v]) => v && typeof v === 'object' && !Array.isArray(v))) {
        return vals.map(([k, v]) => ({ id: v.id || k, name: v.name || k, ...v }));
      }
    }
    return [];
  }

  const MOVE_KEYS = ['moves', 'moves_list', 'moveList', 'entries', 'items', 'list', 'data'];
  const MON_KEYS = ['pokemon', 'pokedex', 'species', 'entries', 'items', 'list', 'data'];

  function looksLikeMove(o) {
    return !!o && typeof o === 'object' && !Array.isArray(o)
      && ('power' in o || 'basePower' in o || 'base_power' in o || 'pp' in o || 'damage_class' in o || 'maxpp' in o);
  }

  function readText(raw) {
    const candidates = [
      raw.effect, raw.desc, raw.description, raw.shortDesc, raw.short_desc,
      raw.short_effect, raw.effect_text, raw.text, raw.notes, raw.note,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    if (Array.isArray(raw.effect_entries)) {
      const en = raw.effect_entries.find((e) => e.language?.name === 'en') || raw.effect_entries[0];
      if (en) {
        const t = (en.short_effect || en.effect || '').trim();
        if (t) return t;
      }
    }
    if (Array.isArray(raw.flavor_text_entries)) {
      const en = raw.flavor_text_entries.find((e) => e.language?.name === 'en') || raw.flavor_text_entries[0];
      if (en?.flavor_text) return en.flavor_text.replace(/[\n\f\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    return '';
  }

  function readFlags(raw) {
    if (Array.isArray(raw.flags)) return raw.flags.map((f) => String(f)).filter(Boolean);
    if (raw.flags && typeof raw.flags === 'object') {
      return Object.entries(raw.flags).filter(([, v]) => v).map(([k]) => k);
    }
    return [];
  }

  function readList(value) {
    const list = toList(value);
    return list.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        return item.name || item.pokemon?.name || item.move?.name || item.species?.name || '';
      }
      return '';
    }).filter(Boolean);
  }

  function normType(value) {
    const raw = typeof value === 'string' ? value : (value?.type?.name || value?.name || '');
    const t = String(raw).toLowerCase().trim();
    return t;
  }

  function normalizeMove(raw, i = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const name = raw.name || raw.move || raw.title || `Move ${i + 1}`;
    const type = normType(raw.type ?? raw.move_type ?? raw.elemental_type ?? '');

    const catRaw = String(
      raw.category?.name ?? raw.category ?? raw.damage_class?.name ?? raw.damage_class ?? raw.class ?? '',
    ).toLowerCase();
    let category = 'unknown';
    if (catRaw.includes('phys')) category = 'physical';
    else if (catRaw.includes('spec')) category = 'special';
    else if (catRaw.includes('stat')) category = 'status';
    else if (raw.power === null || raw.power === undefined) category = 'status';

    const power = numOrNull(raw.power ?? raw.basePower ?? raw.base_power ?? raw.power_points);
    const pp = numOrNull(raw.pp ?? raw.maxpp ?? raw.max_pp);
    const priority = int(raw.priority ?? 0, 0);
    const alwaysHits = raw.alwaysHits === true;
    const accuracy = alwaysHits ? null : numOrNull(raw.accuracy ?? raw.acc);
    const learnedBy = readList(
      raw.learnedBy || raw.learned_by || raw.learned_by_pokemon || raw.learners || raw.pokemon || raw.learnset,
    );

    return {
      id: slug(raw.id || raw.slug || raw.key || name) || `move-${i}`,
      name: String(name),
      nameVi: String(raw.nameVi || raw.name_vi || raw.vi || raw.vietnamese || ''),
      type,
      category,
      power,
      accuracy,
      alwaysHits,
      pp,
      priority,
      target: String(raw.target?.name ?? raw.target ?? ''),
      targetLabel: String(raw.targetLabel || raw.target_label || ''),
      usage: numOrNull(raw.usage),
      effect: readText(raw),
      flags: readFlags(raw),
      learnedBy,
      learnCount: Number.isFinite(Number(raw.learnCount)) ? Number(raw.learnCount) : learnedBy.length,
      notes: String(raw.notes_vi || raw.note || ''),
    };
  }

  function normalizeMon(raw, i = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const name = raw.name || raw.pokemon || raw.species || raw.title || `Pokémon ${i + 1}`;

    const types = toList(raw.types).map(normType).filter(Boolean);

    const baseStats = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const bs = raw.baseStats || raw.base_stats || raw.stats || raw.base;
    if (Array.isArray(bs)) {
      for (const s of bs) {
        const rawKey = String(s?.stat?.name || s?.name || s?.key || '').toLowerCase();
        const key = POKEAPI_STAT[rawKey] || rawKey;
        if (key in baseStats) baseStats[key] = int(s?.base_stat ?? s?.value ?? s?.base ?? 0);
      }
    } else if (bs && typeof bs === 'object') {
      for (const [k, v] of Object.entries(bs)) {
        const key = POKEAPI_STAT[String(k).toLowerCase()] || String(k).toLowerCase();
        if (key in baseStats) baseStats[key] = int(v);
      }
    }

    const abilities = toList(raw.abilities).map((a) => {
      if (typeof a === 'string') return { name: pretty(a), effect: '' };
      const name = a?.ability?.name || a?.name || '';
      return { name: pretty(name), effect: String(a?.effect || a?.shortDesc || a?.desc || '') };
    }).filter((a) => a.name);

    const movepool = readList(
      raw.movepool || raw.moves || raw.learnset || raw.learnedMoves || raw.learnable_moves,
    );

    return {
      id: slug(raw.id || raw.slug || raw.key || name) || `mon-${i}`,
      name: String(name),
      nameVi: String(raw.nameVi || raw.name_vi || raw.vi || ''),
      dex: numOrNull(raw.dex ?? raw.num ?? raw.number),
      types,
      baseStats,
      total: Number(raw.total) || STAT_KEYS.reduce((sum, k) => sum + baseStats[k], 0),
      abilities,
      movepool,
      icon: String(raw.icon || ''),
      notes: String(raw.notes_vi || raw.note || ''),
    };
  }

  function mergeIndex() {
    state.moveIndex = new Map();
    state.moveAlias = new Map();
    for (const m of state.moves) {
      state.moveIndex.set(m.id, m);
      state.moveAlias.set(fold(m.name), m);
      state.moveAlias.set(fold(m.nameVi), m);
      state.moveAlias.set(slug(m.name), m);
    }

    state.monIndex = new Map();
    state.monAlias = new Map();
    for (const p of state.pokemon) {
      state.monIndex.set(p.id, p);
      state.monAlias.set(fold(p.name), p);
      state.monAlias.set(slug(p.name), p);
    }
  }

  function findMove(ref) {
    if (!ref) return null;
    if (typeof ref === 'object') return state.moveIndex.get(ref.id) || findMove(ref.name);
    const byId = state.moveIndex.get(ref);
    if (byId) return byId;
    return state.moveAlias.get(fold(ref)) || state.moveAlias.get(slug(ref)) || null;
  }

  function findMon(ref) {
    if (!ref) return null;
    if (typeof ref === 'object') return state.monIndex.get(ref.id) || findMon(ref.name);
    const byId = state.monIndex.get(ref);
    if (byId) return byId;
    return state.monAlias.get(fold(ref)) || state.monAlias.get(slug(ref)) || null;
  }

  /* ---------------------------------------------------------
     Nạp dữ liệu từ main process
     --------------------------------------------------------- */

  function collectList(value, keys) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') {
      for (const k of keys) {
        if (Array.isArray(value[k])) return value[k];
      }
      const arr = Object.values(value).find(Array.isArray);
      if (arr) return arr;
      const entries = Object.entries(value)
        .filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v));
      if (entries.length) {
        return entries.map(([k, v]) => ({ id: v.id || k, name: v.name || k, ...v }));
      }
    }
    return [];
  }

  function ingest(payload) {
    const keep = {
      moveId: state.currentMoveId,
      monId: state.currentMonId,
      tab: state.tab,
      view: state.view,
    };

    let moveList = [];
    let monList = [];

    if (Array.isArray(payload)) {
      if (looksLikeMove(payload[0])) moveList = payload;
      else monList = payload;
    } else if (payload && typeof payload === 'object') {
      moveList = collectList(payload.moves, MOVE_KEYS);
      monList = collectList(payload.pokemon, MON_KEYS);
      if (!moveList.length) moveList = collectList(payload, MOVE_KEYS);
      if (!monList.length) monList = collectList(payload, MON_KEYS);
    }

    state.moves = moveList.map(normalizeMove).filter(Boolean);
    state.pokemon = monList.map(normalizeMon).filter(Boolean);
    state.meta = payload?.meta || payload?.__meta || state.meta || {};
    mergeIndex();

    // Giữ nguyên màn hình đang xem nếu item còn tồn tại
    state.currentMoveId = state.moveIndex.has(keep.moveId) ? keep.moveId : null;
    state.currentMonId = state.monIndex.has(keep.monId) ? keep.monId : null;
    state.view = (state.currentMoveId || state.currentMonId) && keep.view === 'detail' ? 'detail' : 'list';
    state.history = [];

    $('countMoves').textContent = state.moves.length;
    $('countDex').textContent = state.pokemon.length;

    rebuildCalcSelectors();
    renderAll();
    updateStatus();
  }

  /* ---------------------------------------------------------
     Tìm kiếm
     --------------------------------------------------------- */

  function scoreOne(hay, q) {
    if (!hay) return 0;
    if (hay === q) return 100;
    if (hay.startsWith(q)) return 72 + Math.min(18, q.length);
    if (hay.includes(` ${q}`)) return 55;
    if (hay.includes(q)) return 40;
    let i = 0;
    for (let c = 0; c < hay.length && i < q.length; c += 1) {
      if (hay[c] === q[i]) i += 1;
    }
    return i === q.length ? 12 + Math.min(10, q.length) : 0;
  }

  function matchMove(m, q) {
    const fields = [m.name, m.nameVi, m.id, m.type, m.category, ...(m.flags || [])];
    let best = 0;
    for (const f of fields) {
      const s = scoreOne(fold(f), q);
      if (s > best) best = s;
      if (best === 100) break;
    }
    return best;
  }

  function matchMon(p, q) {
    const fields = [p.name, p.nameVi, p.id, ...(p.types || []), ...(p.abilities || []).map((a) => a.name)];
    let best = 0;
    for (const f of fields) {
      const s = scoreOne(fold(f), q);
      if (s > best) best = s;
      if (best === 100) break;
    }
    return best;
  }

  const powerLabel = (m) => (m.power === null ? (m.category === 'status' ? '—' : 'VAR') : m.power);
  const accuracyLabel = (m) => (m.alwaysHits ? '∞' : m.accuracy === null ? '—' : `${m.accuracy}%`);

  /* Thang màu 150 cho Power:
     0 = xanh dương · 1–50 = vàng · 51–70 = cam · 71–120 = hồng · >120 = đỏ */
  function powerTone(power) {
    if (power === null || power === undefined || Number.isNaN(Number(power))) return null;
    const p = Number(power);
    if (p <= 0) return 0;
    if (p <= 50) return 1;
    if (p <= 70) return 2;
    if (p <= 120) return 3;
    return 4;
  }

  /* Màu Priority: +1 xanh · +2 vàng · +3 cam · +4 hồng · ≥+5 hoặc âm (Trick Room…) = đỏ */
  function priorityTone(priority) {
    const p = Number(priority) || 0;
    if (!p) return null;
    if (p < 0) return 4;
    if (p === 1) return 0;
    if (p === 2) return 1;
    if (p === 3) return 2;
    if (p === 4) return 3;
    return 4;
  }

  const toneClass = (tone) => (tone === null ? '' : ` lv${tone}`);

  /* Sắp xếp move theo yêu cầu:
     - Vật lý / Đặc biệt / Ưu tiên: ưu tiên cao trước, rồi Power cao → thấp.
     - Trạng thái: ưu tiên cao trước, rồi tên A→Z. */
  function sortMovesForCategory(list, cat) {
    const prio = (m) => Number(m.priority) || 0;
    const pow = (m) => (typeof m.power === 'number' ? m.power : 0);
    if (cat === 'status') {
      return list.sort((a, b) => prio(b) - prio(a) || a.name.localeCompare(b.name));
    }
    if (cat === 'physical' || cat === 'special' || cat === 'priority') {
      return list.sort((a, b) => prio(b) - prio(a) || pow(b) - pow(a) || a.name.localeCompare(b.name));
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  function filterMoves() {
    const q = fold(state.query);
    let list = state.moves;

    if (state.type) list = list.filter((m) => m.type === state.type);
    if (state.cat === 'priority') list = list.filter((m) => (Number(m.priority) || 0) !== 0);
    else if (state.cat) list = list.filter((m) => m.category === state.cat);

    if (!q) return sortMovesForCategory(list.slice(), state.cat);

    return list
      .map((m) => ({ m, s: matchMove(m, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.m.name.localeCompare(b.m.name))
      .map((x) => x.m);
  }

  function filterMons() {
    const q = fold(state.query);
    let list = state.pokemon;
    if (!q) return list.slice().sort((a, b) => a.name.localeCompare(b.name));
    return list
      .map((p) => ({ p, s: matchMon(p, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name))
      .map((x) => x.p);
  }

  /* ---------------------------------------------------------
     Render: danh sách move
     --------------------------------------------------------- */

  const MAX_ROWS = IS_MOBILE ? 220 : 400;

  function typeBadge(type) {
    const t = String(type || '').toLowerCase();
    const label = (t || '???').toUpperCase();
    const vi = TYPE_NAMES_VI[t] || '';
    return `<span class="type" data-type="${esc(t)}" title="${esc(vi)}">${esc(label)}</span>`;
  }

  function moveRowHTML(m, idx, opts = {}) {
    const pTone = powerTone(m.power);
    const prTone = priorityTone(m.priority);
    const powerText = powerLabel(m);
    const powerHtml = pTone === null
      ? `<span class="pw">${esc(powerText)}</span>`
      : `<span class="pw${toneClass(pTone)}">Power ${esc(powerText)}</span>`;
    const stats = [
      powerHtml,
      `<span class="acc">${esc(accuracyLabel(m))}</span>`,
    ];
    const prioHtml = m.priority
      ? `<span class="prio${toneClass(prTone)}">${m.priority > 0 ? '+' : ''}${m.priority}</span>`
      : '';
    const cls = opts.act ? 'row mp-row' : `row${idx === state.cursor ? ' focused' : ''}`;
    const attrs = opts.act
      ? `data-act="move" data-ref="${esc(m.id)}"`
      : `data-id="${esc(m.id)}" data-idx="${idx}"`;

    return `
      <button class="${cls}" ${attrs}>
        <span class="row-main">
          <span class="row-name">${esc(m.name)}${prioHtml}${m.nameVi ? `<em>${esc(m.nameVi)}</em>` : ''}</span>
          <span class="row-sub">
            ${typeBadge(m.type)}
            <span class="cat" data-cat="${esc(m.category)}">${CAT_SHORT[m.category] || '—'}</span>
          </span>
        </span>
        <span class="row-stats">${stats.join('')}</span>
      </button>`;
  }

  function renderMoves() {
    const listEl = $('movesList');
    const emptyEl = $('movesEmpty');
    const panel = $('movesPanel');
    const detail = $('movesDetail');

    if (state.view === 'detail' && state.currentMoveId) {
      panel.hidden = true;
      detail.hidden = false;
      renderMoveDetail(state.currentMoveId);
      return;
    }

    panel.hidden = false;
    detail.hidden = true;

    state.results = filterMoves();
    state.cursor = clamp(state.cursor, 0, Math.max(0, state.results.length - 1));

    if (!state.results.length) {
      listEl.innerHTML = '';
      emptyEl.hidden = false;
      $('.empty-title', emptyEl).textContent = state.moves.length
        ? 'Không tìm thấy move nào'
        : 'Chưa có dữ liệu move';
      $('.empty-sub', emptyEl).textContent = state.moves.length
        ? 'Thử bỏ bộ lọc hoặc gõ tên khác.'
        : 'Thả file moves.json vào thư mục data/ hoặc nạp trực tiếp.';
    } else {
      emptyEl.hidden = true;
      const shown = state.results.slice(0, MAX_ROWS);
      let html = shown.map((m, i) => moveRowHTML(m, i)).join('');
      if (state.results.length > shown.length) {
        html += `<div class="empty-sub" style="padding:9px 12px;text-align:center">
          … còn ${state.results.length - shown.length} kết quả, gõ thêm để thu hẹp
        </div>`;
      }
      listEl.innerHTML = html;
    }
  }

  /* ---------------------------------------------------------
     Render: chi tiết move
     --------------------------------------------------------- */

  function renderMoveDetail(id) {
    const m = state.moveIndex.get(id);
    const el = $('movesDetail');
    if (!m) { el.innerHTML = ''; return; }

    const flags = m.flags.length
      ? m.flags.map((f) => `<span class="pill">${esc(f)}</span>`).join('')
      : '<span class="pill more">Không có</span>';

    let learners;
    if (m.learnedBy.length) {
      const shown = m.learnedBy.slice(0, 60);
      learners = shown.map((p) => {
        const mon = findMon(p);
        return mon
          ? `<span class="pill link" data-act="mon" data-ref="${esc(mon.id)}">${esc(mon.name)}</span>`
          : `<span class="pill">${esc(p)}</span>`;
      }).join('');
      if (m.learnedBy.length > shown.length) {
        learners += `<span class="pill more">+${m.learnedBy.length - shown.length}</span>`;
      }
    } else {
      learners = '<span class="pill more">Chưa có dữ liệu — thêm trường "learnedBy"</span>';
    }

    const stats = [
      { k: 'Power', v: powerLabel(m), tone: powerTone(m.power) },
      { k: 'Accuracy', v: accuracyLabel(m), tone: null },
      { k: 'PP', v: m.pp === null ? '—' : m.pp, tone: null },
      { k: 'Priority', v: m.priority > 0 ? `+${m.priority}` : String(m.priority), tone: priorityTone(m.priority) },
    ].map((s) => `<div class="stat"><span class="k">${s.k}</span><span class="v${toneClass(s.tone)}">${esc(s.v)}</span></div>`).join('');

    const metaPills = [
      m.usage > 0 ? `<span class="pill">Usage ${(m.usage * 100).toFixed(1)}%</span>` : '',
      m.learnCount ? `<span class="pill">${m.learnCount} Pokémon học</span>` : '',
      m.alwaysHits ? '<span class="pill">Luôn trúng</span>' : '',
    ].filter(Boolean).join('');

    el.innerHTML = `
      <div class="detail-head">
        <button class="back" data-act="back" title="Quay lại (Esc)">
          <svg viewBox="0 0 20 20"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="detail-titles">
          <h2>${esc(m.name)}</h2>
          <p>${m.nameVi ? esc(m.nameVi) + ' · ' : ''}${esc(m.id)}</p>
        </div>
      </div>

      <div class="badge-row">
        ${typeBadge(m.type)}
        <span class="type" style="--c:var(--text-dim);border-color:var(--line-strong);background:rgba(255,255,255,.05)">
          ${esc(CAT_LABEL[m.category] || 'Chưa rõ')}
        </span>
        ${m.priority ? `<span class="type prio-pill${toneClass(priorityTone(m.priority))}">PRIORITY ${m.priority > 0 ? '+' : ''}${m.priority}</span>` : ''}
        ${m.target ? `<span class="type" style="--c:var(--text-dim);border-color:var(--line);background:rgba(255,255,255,.04)">${esc(TARGET_LABEL[m.target] || m.targetLabel || pretty(m.target))}</span>` : ''}
      </div>

      ${metaPills ? `<div class="pills meta-pills">${metaPills}</div>` : ''}

      <div class="statgrid">${stats}</div>

      <div class="section">
        <h3>Hiệu ứng</h3>
        <p>${m.effect ? esc(m.effect) : 'Chưa có mô tả cho move này.'}</p>
      </div>

      ${m.notes ? `<div class="section"><h3>Ghi chú</h3><p>${esc(m.notes)}</p></div>` : ''}

      <div class="section">
        <h3>Đặc điểm</h3>
        <div class="pills">${flags}</div>
      </div>

      <div class="section">
        <h3>Học bởi (${m.learnedBy.length})</h3>
        <div class="pills">${learners}</div>
      </div>
    `;
    el.scrollTop = 0;
  }

  /* ---------------------------------------------------------
     Render: Pokédex
     --------------------------------------------------------- */

  function monThumb(p, cls = '') {
    const initials = (p.name.replace(/[^A-Za-z]/g, '').slice(0, 2) || '?').toUpperCase();
    const img = p.icon
      ? `<img class="mon-icon" src="${esc(ASSET_BASE + p.icon)}" alt="" loading="lazy" draggable="false" />`
      : '';
    return `<span class="mon-thumb ${cls}"><span class="thumb-fallback">${esc(initials)}</span>${img}</span>`;
  }

  function monRowHTML(p, idx) {
    const typeBadges = p.types.map(typeBadge).join('');
    return `
      <button class="row dex-row" data-id="${esc(p.id)}" data-idx="${idx}" data-act="mon">
        ${monThumb(p)}
        <span class="row-main">
          <span class="row-name">${esc(p.name)}${p.nameVi ? `<em>${esc(p.nameVi)}</em>` : ''}</span>
          <span class="row-sub">${typeBadges || '<span class="cat">—</span>'}</span>
        </span>
        <span class="row-stats"><span class="pw">${p.total || '—'}</span><span class="acc">BST</span></span>
      </button>`;
  }

  function renderDex() {
    const listEl = $('dexList');
    const emptyEl = $('dexEmpty');
    const panel = $('dexPanel');
    const detail = $('dexDetail');

    if (state.view === 'detail' && state.currentMonId) {
      panel.hidden = true;
      detail.hidden = false;
      renderMonDetail(state.currentMonId);
      return;
    }

    panel.hidden = false;
    detail.hidden = true;

    state.dexResults = filterMons();
    state.cursor = clamp(state.cursor, 0, Math.max(0, state.dexResults.length - 1));

    if (!state.dexResults.length) {
      listEl.innerHTML = '';
      emptyEl.hidden = false;
      $('.empty-title', emptyEl).textContent = state.pokemon.length
        ? 'Không tìm thấy Pokémon nào'
        : 'Chưa có dữ liệu Pokémon';
      $('.empty-sub', emptyEl).textContent = state.pokemon.length
        ? 'Thử gõ tên khác hoặc bỏ tìm kiếm.'
        : 'Thả file pokemon.json vào thư mục data/ hoặc nạp trực tiếp.';
      return;
    }

    emptyEl.hidden = true;
    listEl.innerHTML = state.dexResults.slice(0, MAX_ROWS).map(monRowHTML).join('');
  }

  function statColor(v) {
    if (v >= 130) return '#4ade80';
    if (v >= 100) return '#a3e635';
    if (v >= 70) return '#facc15';
    if (v >= 45) return '#fb923c';
    return '#f87171';
  }

  /* ---------- Movepool: 4 nhóm giống tab Moves ---------- */

  const MON_MOVE_CATS = ['physical', 'special', 'priority', 'status'];
  const MON_CAT_LABEL = { physical: 'Vật lý', special: 'Đặc biệt', priority: 'Ưu tiên', status: 'Trạng thái' };

  function movepoolOf(p) {
    return (p.movepool || []).map((ref) => findMove(ref)).filter(Boolean);
  }

  function movepoolCounts(pool) {
    const counts = { physical: 0, special: 0, priority: 0, status: 0 };
    for (const m of pool) {
      if (m.category === 'physical') counts.physical += 1;
      if (m.category === 'special') counts.special += 1;
      if (m.category === 'status') counts.status += 1;
      if ((Number(m.priority) || 0) !== 0) counts.priority += 1;
    }
    return counts;
  }

  function movepoolList(pool, cat) {
    const list = cat === 'priority'
      ? pool.filter((m) => (Number(m.priority) || 0) !== 0)
      : pool.filter((m) => m.category === cat);
    return sortMovesForCategory(list.slice(), cat);
  }

  function movepoolHTML(list) {
    if (!list.length) return '<div class="mp-empty">Không có chiêu nào trong nhóm này.</div>';
    return list.map((m, i) => moveRowHTML(m, i, { act: true })).join('');
  }

  function updateMonMovepool() {
    const p = state.monIndex.get(state.currentMonId);
    const listEl = $('monMovepool');
    const tabsEl = $('monMoveTabs');
    if (!p || !listEl) return;

    listEl.innerHTML = movepoolHTML(movepoolList(movepoolOf(p), state.monMoveCat));
    if (tabsEl) {
      $$('.mp-tab', tabsEl).forEach((t) => {
        const on = t.dataset.mpCat === state.monMoveCat;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
  }

  function renderMonDetail(id) {
    const p = state.monIndex.get(id);
    const el = $('dexDetail');
    if (!p) { el.innerHTML = ''; return; }

    const g1 = TYPE_COLORS[p.types[0]] || '#4d90d5';
    const g2 = TYPE_COLORS[p.types[1]] || g1;

    const bars = STAT_KEYS.map((k) => {
      const v = p.baseStats[k];
      return `
        <div class="bar-row">
          <span class="lbl">${STAT_LABEL[k]}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${clamp((v / 160) * 100, 2, 100)}%;background:${statColor(v)}"></span></span>
          <span class="num">${v}</span>
        </div>`;
    }).join('');

    const abilities = p.abilities.length
      ? `<div class="ability-list">${p.abilities.map((a) => `
          <div class="ability">
            <span class="ability-name">${esc(a.name)}</span>
            ${a.effect ? `<p>${esc(a.effect)}</p>` : ''}
          </div>`).join('')}</div>`
      : '<span class="pill more">Chưa có</span>';

    const pool = movepoolOf(p);
    const counts = movepoolCounts(pool);
    if (!MON_MOVE_CATS.includes(state.monMoveCat) || !counts[state.monMoveCat]) {
      state.monMoveCat = MON_MOVE_CATS.find((c) => counts[c]) || 'physical';
    }
    const cat = state.monMoveCat;

    const dexNo = p.dex ? `#${String(p.dex).padStart(3, '0')}` : '';

    el.innerHTML = `
      <div class="detail-head">
        <button class="back" data-act="back" title="Quay lại (Esc)">
          <svg viewBox="0 0 20 20"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="detail-titles">
          <h2>${esc(p.name)}</h2>
          <p>${[p.nameVi, dexNo].filter(Boolean).map(esc).join(' · ') || esc(p.id)}</p>
        </div>
      </div>

      <div class="mon-hero" style="--c1:${g1};--c2:${g2}">
        ${monThumb(p, 'lg')}
        <div class="mon-hero-info">
          <div class="mon-hero-line"><span>BST</span><b>${p.total || '—'}</b></div>
          <div class="badge-row" style="margin:0">${p.types.map(typeBadge).join('') || '<span class="cat">—</span>'}</div>
        </div>
      </div>

      <div class="section">
        <h3>Base stats</h3>
        <div class="bars">${bars}</div>
      </div>

      <div class="section">
        <h3>Ability</h3>
        ${abilities}
      </div>

      ${p.notes ? `<div class="section"><h3>Ghi chú</h3><p>${esc(p.notes)}</p></div>` : ''}

      <div class="section">
        <h3>Movepool (${pool.length})</h3>
        <div class="mp-tabs" id="monMoveTabs" role="tablist" aria-label="Nhóm chiêu của Pokémon">
          ${MON_MOVE_CATS.map((c) => `
            <button type="button" class="mp-tab${c === cat ? ' active' : ''}" data-mp-cat="${c}" role="tab" aria-selected="${c === cat}">
              <span class="mp-label">${esc(MON_CAT_LABEL[c])}</span><span class="mp-count">${counts[c]}</span>
            </button>`).join('')}
        </div>
        <div class="mp-list" id="monMovepool">${movepoolHTML(movepoolList(pool, cat))}</div>
      </div>
    `;
    el.scrollTop = 0;
  }

  /* ---------------------------------------------------------
     Điều hướng
     --------------------------------------------------------- */

  function snapshot() {
    return {
      tab: state.tab,
      view: state.view,
      moveId: state.currentMoveId,
      monId: state.currentMonId,
    };
  }

  function pushHistory() {
    state.history.push(snapshot());
    if (state.history.length > 40) state.history.shift();
  }

  function openMove(ref) {
    const m = findMove(ref);
    if (!m) return;
    pushHistory();
    state.tab = 'moves';
    state.view = 'detail';
    state.currentMoveId = m.id;
    state.currentMonId = null;
    showTab('moves', false);
    renderMoves();
    $('movesDetail')?.scrollTo({ top: 0 });
  }

  function openMon(ref) {
    const p = findMon(ref);
    if (!p) return;
    pushHistory();
    state.tab = 'dex';
    state.view = 'detail';
    state.currentMonId = p.id;
    state.currentMoveId = null;
    showTab('dex', false);
    renderDex();
    $('dexDetail')?.scrollTo({ top: 0 });
  }

  function goBack() {
    const prev = state.history.pop();
    if (!prev) {
      state.view = 'list';
      state.currentMoveId = null;
      state.currentMonId = null;
      state.tab = state.tab === 'calc' ? 'moves' : state.tab;
      showTab(state.tab, false);
      renderAll();
      return;
    }
    state.tab = prev.tab;
    state.view = prev.view;
    state.currentMoveId = prev.moveId;
    state.currentMonId = prev.monId;
    if (state.tab === 'calc') state.tab = 'moves';
    showTab(state.tab, false);
    renderAll();
  }

  function showTab(tab, reset = true) {
    state.tab = tab;
    if (reset) {
      hideAppKeyboard();
      state.view = 'list';
      state.currentMoveId = null;
      state.currentMonId = null;
      state.history = [];
      state.cursor = 0;
    }

    $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $('view-moves').hidden = tab !== 'moves';
    $('view-dex').hidden = tab !== 'dex';
    $('view-calc').hidden = tab !== 'calc';

    const search = $('search');
    search.placeholder = tab === 'dex'
      ? 'Tìm Pokémon… (tên, hệ, ability)'
      : tab === 'calc'
        ? 'Gõ để quay lại tra move…'
        : 'Tìm move / Pokémon…  (gõ tên, không dấu cũng được)';

    if (tab === 'moves') renderMoves();
    if (tab === 'dex') renderDex();
    if (tab === 'calc') runCalc();
  }

  function setQuery(value) {
    state.query = value;
    state.cursor = 0;
    if (state.view === 'detail') {
      state.view = 'list';
      state.currentMoveId = null;
      state.currentMonId = null;
      state.history = [];
    }
    const clear = $('btnClear');
    if (clear) clear.hidden = !value;
    if (state.tab === 'calc') showTab('moves', false);
    if (state.tab === 'dex') renderDex();
    else renderMoves();
  }

  function renderAll() {
    if (state.tab === 'moves') renderMoves();
    if (state.tab === 'dex') renderDex();
    if (state.tab === 'calc') runCalc();
    updateStatus();
  }

  /* ---------------------------------------------------------
     Bàn phím
     --------------------------------------------------------- */

  function listEl() {
    return state.tab === 'moves' ? $('movesList') : $('dexList');
  }

  function paintFocus() {
    const el = listEl();
    if (!el) return;
    const rows = $$('.row', el);
    rows.forEach((r) => r.classList.toggle('focused', Number(r.dataset.idx) === state.cursor));
    rows.find((r) => Number(r.dataset.idx) === state.cursor)?.scrollIntoView({ block: 'nearest' });
  }

  function moveCursor(delta) {
    const items = state.tab === 'moves' ? state.results : state.dexResults;
    if (!items.length) return;
    state.cursor = clamp(state.cursor + delta, 0, items.length - 1);
    paintFocus();
  }

  function activateCursor() {
    if (state.tab === 'moves') {
      const m = state.results[state.cursor];
      if (m) openMove(m.id);
    } else if (state.tab === 'dex') {
      const p = state.dexResults[state.cursor];
      if (p) openMon(p.id);
    }
  }

  /* ---------------------------------------------------------
     Status bar
     --------------------------------------------------------- */

  function updateStatus() {
    const dot = $('dataDot');
    const info = $('dataInfo');
    const mv = state.meta?.movesFile || '';
    const pk = state.meta?.pokemonFile || '';
    const isSample = /sample/i.test(mv) || /sample/i.test(pk);
    const none = !state.moves.length && !state.pokemon.length;

    dot.className = `dot ${none ? 'error' : isSample ? 'sample' : 'ok'}`;

    const parts = [];
    if (state.moves.length) parts.push(`${state.moves.length} moves`);
    if (state.pokemon.length) parts.push(`${state.pokemon.length} Pokémon`);
    if (!parts.length) parts.push('Chưa có dữ liệu');
    if (isSample) parts.push('dữ liệu mẫu');
    info.textContent = parts.join(' · ');
    info.title = state.meta?.dataDir
      ? `Thư mục dữ liệu: ${state.meta.dataDir}\nMove: ${mv || '—'}\nPokémon: ${pk || '—'}`
      : '';
  }

  let toastTimer = null;
  function toast(message, kind = '', ms = 2600) {
    const el = $('toast');
    el.textContent = message;
    el.className = `toast show${kind ? ` ${kind}` : ''}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.className = 'toast';
      setTimeout(() => { el.hidden = true; }, 220);
    }, ms);
  }

  /* ---------------------------------------------------------
     Bảng tính sát thương
     --------------------------------------------------------- */

  const calcEls = {};
  function cacheCalcEls() {
    Object.assign(calcEls, {
      atk: $('calcAtk'), def: $('calcDef'), move: $('calcMove'),
      level: $('calcLevel'), weather: $('calcWeather'), terrain: $('calcTerrain'), hits: $('calcHits'),
      atkStat: $('calcAtkStat'), defStat: $('calcDefStat'), hp: $('calcHp'),
      crit: $('calcCrit'), screen: $('calcScreen'), burn: $('calcBurn'), stab: $('calcStab'),
      lblAtk: $('lblAtkStat'), lblDef: $('lblDefStat'),
      outDmg: $('outDmg'), outSub: $('outSub'), outPct: $('outPct'),
      outEff: $('outEff'), hpFill: $('hpFill'),
    });
  }

  /* Công thức Champions (Lv.50): HP = base + SP + 75; stat khác = (base + SP + 20) × nature.
     Tối đa 32 SP mỗi chỉ số (66 SP tổng) · nature ×1.1 cho chỉ số mạnh.
     Dùng công thức chung để vẫn tôn trọng ô Level, ở Lv.50 cho kết quả trùng công thức trên. */
  const CALC_SP = 32;
  const NATURE_BOOST = 1.1;

  function statAtLevel(base, level, isHp = false, sp = 0, nature = 1) {
    if (!base) return 0;
    const core = Math.floor(((2 * base + 31) * level) / 100);
    if (isHp) return core + level + 10 + sp;
    return Math.floor((core + 5 + sp) * nature);
  }

  function selectedMon(select) {
    return select.value ? state.monIndex.get(select.value) || null : null;
  }

  function sortedMons() {
    return state.pokemon.slice().sort((a, b) => a.name.localeCompare(b.name));
  }

  function rebuildCalcSelectors() {
    if (!calcEls.atk) return;
    const keep = {
      atk: calcEls.atk.value,
      def: calcEls.def.value,
      move: calcEls.move.value,
    };

    const monOptions = sortedMons()
      .map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)
      .join('');

    calcEls.atk.innerHTML = `<option value="">— Tự nhập chỉ số —</option>${monOptions}`;
    calcEls.def.innerHTML = `<option value="">— Tự nhập chỉ số —</option>${monOptions}`;

    const mons = sortedMons();
    if (keep.atk && state.monIndex.has(keep.atk)) calcEls.atk.value = keep.atk;
    else if (mons.length) calcEls.atk.value = mons[0].id;
    if (keep.def && state.monIndex.has(keep.def)) calcEls.def.value = keep.def;
    else if (mons.length) calcEls.def.value = mons[Math.min(1, mons.length - 1)].id;

    fillMoveOptions(keep.move);
    syncCalcStats(true);
  }

  function fillMoveOptions(preferId) {
    if (!calcEls.move) return;
    const attacker = selectedMon(calcEls.atk);
    const attackerMoves = new Set((attacker?.movepool || []).map((ref) => findMove(ref)?.id).filter(Boolean));

    const damaging = state.moves
      .filter((m) => m.power !== null && m.power > 0)
      .sort((a, b) => a.name.localeCompare(b.name));

    const known = [];
    const rest = [];
    for (const m of damaging) (attackerMoves.has(m.id) ? known : rest).push(m);

    const opt = (m) => `<option value="${esc(m.id)}">${esc(m.name)} · ${m.power ?? (m.category === 'status' ? '—' : 'VAR')}</option>`;
    let html = '<option value="">— Chọn move —</option>';
    if (known.length) {
      html += `<optgroup label="Movepool của ${esc(attacker?.name || '')}">${known.map(opt).join('')}</optgroup>`;
    }
    if (rest.length) {
      html += `<optgroup label="${known.length ? 'Move khác' : 'Tất cả move'}">${rest.map(opt).join('')}</optgroup>`;
    }

    calcEls.move.innerHTML = html;
    if (preferId && state.moveIndex.has(preferId)) calcEls.move.value = preferId;
    else if (known.length) calcEls.move.value = known[0].id;
    syncPickerLabels();
  }

  /* ---------------------------------------------------------
     Picker chọn Pokémon / move (thay popup <select> trên Android)
     --------------------------------------------------------- */

  let pickerKind = null;

  function calcSelectFor(kind) {
    if (kind === 'atk') return calcEls.atk;
    if (kind === 'def') return calcEls.def;
    if (kind === 'weather') return calcEls.weather;
    if (kind === 'terrain') return calcEls.terrain;
    return calcEls.move;
  }

  const PICKER_BTN = {
    atk: 'pickAtk', def: 'pickDef', move: 'pickMove',
    weather: 'pickWeather', terrain: 'pickTerrain',
  };

  /* Chấm màu cho picker Thời tiết / Sân (2 picker này không cần bàn phím ảo). */
  const PICKER_DOT = {
    weather: { none: '#7c87a0', sun: '#ff9f43', rain: '#4d9fff', snow: '#73cec0', sand: '#d9a441' },
    terrain: { none: '#7c87a0', electric: '#f7d02c', grassy: '#63bc5a', psychic: '#f95587', misty: '#ec8fe6' },
  };
  const SIMPLE_PICKERS = ['weather', 'terrain'];

  function syncPickerLabels() {
    for (const kind of ['atk', 'def', 'move', 'weather', 'terrain']) {
      const sel = calcSelectFor(kind);
      const btn = $(PICKER_BTN[kind]);
      if (!sel || !btn) continue;
      const text = $('.picker-text', btn);
      const opt = sel.selectedOptions && sel.selectedOptions[0];
      if (text) text.textContent = opt ? opt.textContent.trim() : '— Chọn —';
    }
  }

  function renderPickerList(filter = '') {
    const listEl = $('pickerList');
    const sel = calcSelectFor(pickerKind);
    if (!listEl || !sel) return;

    const q = fold(filter);
    const current = sel.value;
    const rows = [];
    let total = 0;
    const MAX_PICK = 260;
    for (const opt of sel.options) {
      if (q && !fold(opt.textContent).includes(q)) continue;
      total += 1;
      if (rows.length < MAX_PICK) rows.push(opt);
    }

    if (!rows.length) {
      listEl.innerHTML = '<div class="picker-empty">Không tìm thấy — thử tên khác</div>';
      return;
    }

    const html = rows.map((opt) => {
      const active = opt.value === current ? ' active' : '';
      const dot = PICKER_DOT[pickerKind]?.[opt.value];
      if (dot) {
        const tick = opt.value === current ? '<span class="picker-tick" aria-hidden="true">✓</span>' : '';
        return `<button type="button" class="picker-item with-dot${active}" data-value="${esc(opt.value)}">`
          + `<span class="picker-dot" style="--c:${dot}"></span>`
          + `<span class="picker-label">${esc(opt.textContent.trim())}</span>${tick}</button>`;
      }
      return `<button type="button" class="picker-item${active}" data-value="${esc(opt.value)}">${esc(opt.textContent.trim())}</button>`;
    }).join('');
    const more = total > rows.length
      ? `<div class="picker-empty">Hiển thị ${rows.length}/${total} — gõ để tìm nhanh hơn</div>`
      : '';
    listEl.innerHTML = html + more;
  }

  function openPicker(kind) {
    const sel = calcSelectFor(kind);
    const overlay = $('pickerOverlay');
    if (!sel || !overlay) return;

    pickerKind = kind;
    const simple = SIMPLE_PICKERS.includes(kind);
    overlay.classList.toggle('picker-simple', simple);
    const title = {
      atk: 'Pokémon tấn công', def: 'Pokémon phòng thủ', move: 'Chọn move',
      weather: 'Thời tiết', terrain: 'Sân (terrain)',
    }[kind] || 'Chọn';
    $('pickerTitle').textContent = title;
    hideAppKeyboard();
    const input = $('pickerSearch');
    if (input) {
      input.value = '';
      // Thời tiết / Sân chỉ có vài lựa chọn: ẩn ô tìm + bàn phím ảo cho gọn.
      input.placeholder = simple ? '' : (input.dataset.ph || 'Tìm theo tên…');
    }
    renderPickerList('');
    overlay.hidden = false;

    requestAnimationFrame(() => {
      const active = $('.picker-item.active', $('pickerList'));
      if (active) active.scrollIntoView({ block: 'center' });
      if (!IS_MOBILE && !simple) input?.focus();
    });
  }

  function closePicker() {
    const overlay = $('pickerOverlay');
    if (overlay) {
      overlay.hidden = true;
      overlay.classList.remove('picker-simple');
    }
    pickerKind = null;
  }

  function choosePicker(value) {
    const sel = calcSelectFor(pickerKind);
    if (!sel) return;
    sel.value = value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    syncPickerLabels();
    closePicker();
  }

  function setupPickers() {
    const overlay = $('pickerOverlay');
    if (!overlay) return;

    const search = $('pickerSearch');
    if (IS_MOBILE && search) {
      // Chặn bàn phím hệ thống: dùng bàn phím ảo bên dưới thay thế
      search.readOnly = true;
      search.setAttribute('inputmode', 'none');
      search.placeholder = 'Gõ bằng bàn phím ảo…';
      search.addEventListener('focus', () => search.blur());
    }
    if (search) search.dataset.ph = search.placeholder;
    buildVirtualKeyboard();

    $$('.picker-btn').forEach((btn) => {
      btn.addEventListener('click', () => openPicker(btn.dataset.picker));
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closePicker();
    });
    $('pickerClose')?.addEventListener('click', closePicker);
    $('pickerSearch')?.addEventListener('input', (e) => renderPickerList(e.target.value));
    $('pickerSearch')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = $('.picker-item', $('pickerList'));
        if (first) choosePicker(first.dataset.value);
      }
    });
    $('pickerList')?.addEventListener('click', (e) => {
      const item = e.target.closest('.picker-item');
      if (item) choosePicker(item.dataset.value);
    });
  }

  /* Bàn phím ảo: chữ cái + số + dấu cách + xoá + Xong */
  const VK_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

  function vkKeyHTML(k) {
    const key = typeof k === 'string' ? { label: k, action: 'char' } : k;
    const ch = key.action === 'char' ? (key.char || key.label) : '';
    return `<button type="button" class="vk-key ${key.cls || ''}" data-vk="${key.action}" data-char="${esc(ch)}">${esc(key.label)}</button>`;
  }

  function vkRowHTML(row, cls = '') {
    return `<div class="vk-row ${cls}">${row.map(vkKeyHTML).join('')}</div>`;
  }

  function vkTextRowsHTML() {
    return [
      vkRowHTML(VK_ROWS[0].split('')),
      vkRowHTML(VK_ROWS[1].split('')),
      vkRowHTML(VK_ROWS[2].split('')),
      vkRowHTML([
        ...VK_ROWS[3].split(''),
        { label: '⌫', action: 'back', cls: 'mod' },
      ]),
      vkRowHTML([
        { label: 'dấu cách', action: 'space', cls: 'mod space' },
        { label: 'Xong', action: 'done', cls: 'mod done' },
      ]),
    ].join('');
  }

  function vkNumberRowsHTML() {
    return [
      vkRowHTML(['1', '2', '3'], 'num'),
      vkRowHTML(['4', '5', '6'], 'num'),
      vkRowHTML(['7', '8', '9'], 'num'),
      vkRowHTML([
        { label: '⌫', action: 'back', cls: 'mod' },
        { label: '0', action: 'char' },
        { label: 'Xong', action: 'done', cls: 'mod done' },
      ], 'num'),
    ].join('');
  }

  function buildVirtualKeyboard() {
    const kb = $('pickerKeyboard');
    if (!kb || kb.dataset.ready === '1') return;

    kb.innerHTML = vkTextRowsHTML();
    kb.dataset.ready = '1';

    kb.addEventListener('click', (e) => {
      const key = e.target.closest('.vk-key');
      if (!key) return;
      const action = key.dataset.vk;
      if (action === 'char') vkType(key.dataset.char);
      else if (action === 'space') vkType(' ');
      else if (action === 'back') vkBackspace();
      else if (action === 'done') {
        const first = $('.picker-item', $('pickerList'));
        if (first) choosePicker(first.dataset.value);
        else closePicker();
      }
    });
  }

  function vkType(ch) {
    const input = $('pickerSearch');
    if (!input) return;
    input.value = (input.value + ch).slice(0, 40);
    renderPickerList(input.value);
  }

  function vkBackspace() {
    const input = $('pickerSearch');
    if (!input) return;
    input.value = input.value.slice(0, -1);
    renderPickerList(input.value);
  }

  /* ---------------------------------------------------------
     Bàn phím ảo dùng chung: tìm kiếm + các ô số trong Calc
     (mobile chặn bàn phím hệ thống, mọi thao tác gõ đều qua đây)
     --------------------------------------------------------- */

  let appKbTarget = null;
  let appKbFresh = false;

  function kbInsertText(el, text) {
    if (!el) return;
    const value = el.value || '';
    let start = el.selectionStart;
    let end = el.selectionEnd;
    if (typeof start !== 'number' || typeof end !== 'number') {
      start = value.length;
      end = value.length;
    }
    let next = value.slice(0, start) + text + value.slice(end);
    if (el.type === 'number') {
      next = next.replace(/[^\d]/g, '').slice(0, 4);
    } else if (el.maxLength > 0) {
      next = next.slice(0, el.maxLength);
    }
    el.value = next;
    if (el.type !== 'number') {
      const pos = Math.min(next.length, start + text.length);
      try { el.setSelectionRange(pos, pos); } catch { /* bỏ qua */ }
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function kbBackspace(el) {
    if (!el) return;
    const value = el.value || '';
    let start = el.selectionStart;
    let end = el.selectionEnd;
    if (typeof start !== 'number' || typeof end !== 'number') {
      start = value.length;
      end = value.length;
    }
    if (start === end && start > 0) start -= 1;
    el.value = value.slice(0, start) + value.slice(end);
    if (el.type !== 'number') {
      try { el.setSelectionRange(start, start); } catch { /* bỏ qua */ }
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function openAppKeyboard(input, mode = 'text') {
    const kb = $('appKeyboard');
    if (!kb || !input) return;
    const wasHidden = kb.hidden;
    if (appKbTarget && appKbTarget !== input) appKbTarget.classList.remove('kb-active');
    const switching = appKbTarget !== input;
    appKbTarget = input;
    const sign = mode === 'number' ? 'number' : 'text';
    if (kb.dataset.mode !== sign) {
      kb.innerHTML = sign === 'number' ? vkNumberRowsHTML() : vkTextRowsHTML();
      kb.dataset.mode = sign;
    }
    kb.hidden = false;
    // Ô số: lần gõ đầu tiên thay thế giá trị cũ (giống select-all trên mobile)
    appKbFresh = sign === 'number' && (switching || wasHidden);
    input.classList.add('kb-active');
    const len = (input.value || '').length;
    try { input.setSelectionRange(len, len); } catch { /* ô số không hỗ trợ */ }
  }

  function hideAppKeyboard() {
    const kb = $('appKeyboard');
    if (kb) kb.hidden = true;
    if (appKbTarget) {
      appKbTarget.classList.remove('kb-active');
      try { appKbTarget.blur(); } catch { /* bỏ qua */ }
    }
    appKbTarget = null;
    appKbFresh = false;
  }

  function setupAppKeyboard() {
    const kb = $('appKeyboard');
    if (!kb || kb.dataset.ready === '1') return;
    kb.dataset.ready = '1';

    kb.addEventListener('click', (e) => {
      const key = e.target.closest('.vk-key');
      if (!key || !appKbTarget) return;
      const action = key.dataset.vk;
      if (action === 'char' || action === 'space') {
        if (appKbFresh && appKbTarget.type === 'number') {
          appKbTarget.value = '';
        }
        appKbFresh = false;
        kbInsertText(appKbTarget, action === 'space' ? ' ' : key.dataset.char);
      } else if (action === 'back') {
        if (appKbFresh) {
          appKbTarget.value = '';
          appKbFresh = false;
          appKbTarget.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          kbBackspace(appKbTarget);
        }
      } else if (action === 'done') {
        const target = appKbTarget;
        if (target.type === 'number') {
          target.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (target === $('search')) {
          clearTimeout(queryTimer);
          setQuery(target.value);
        }
        target.blur();
        hideAppKeyboard();
      }
    });
  }

  /* Trên mobile: mọi ô cần gõ đều readonly + inputmode=none,
     chạm vào là mở bàn phím ảo thay cho bàn phím hệ thống. */
  function setupVirtualInputs() {
    if (!IS_MOBILE) return;
    const search = $('search');
    if (search) {
      search.readOnly = true;
      search.setAttribute('inputmode', 'none');
      const open = () => openAppKeyboard(search, 'text');
      search.addEventListener('focus', open);
      search.addEventListener('click', open);
    }
    for (const el of [calcEls.level, calcEls.hits, calcEls.atkStat, calcEls.defStat, calcEls.hp]) {
      if (!el) continue;
      el.readOnly = true;
      el.setAttribute('inputmode', 'none');
      const open = () => openAppKeyboard(el, 'number');
      el.addEventListener('focus', open);
      el.addEventListener('click', open);
    }
  }

  function syncCalcStats(fillValues = true) {
    const attacker = selectedMon(calcEls.atk);
    const defender = selectedMon(calcEls.def);
    const move = state.moveIndex.get(calcEls.move.value) || null;
    const level = clamp(int(calcEls.level.value, 50), 1, 100);

    const useAtk = move?.category !== 'special';
    const useDef = move?.category !== 'physical';

    calcEls.lblAtk.textContent = useAtk ? 'Atk (tấn công)' : 'SpA (tấn công)';
    calcEls.lblDef.textContent = useDef ? 'Def (phòng thủ)' : 'SpD (phòng thủ)';

    if (fillValues) {
      if (attacker) {
        const base = useAtk ? attacker.baseStats.atk : attacker.baseStats.spa;
        calcEls.atkStat.value = statAtLevel(base, level, false, CALC_SP, NATURE_BOOST);
      }
      if (defender) {
        const base = useDef ? defender.baseStats.def : defender.baseStats.spd;
        calcEls.defStat.value = statAtLevel(base, level, false, CALC_SP, NATURE_BOOST);
        calcEls.hp.value = statAtLevel(defender.baseStats.hp, level, true, CALC_SP);
      }
    }
  }

  /* Bão cát: SpD của Pokémon hệ Rock / Ground / Steel ×1.5 với đòn đặc biệt. */
  const SAND_SPD_TYPES = ['rock', 'ground', 'steel'];

  /* Sân (terrain) Gen IX: move cùng hệ được ×1.3. */
  const TERRAIN_INFO = {
    electric: { type: 'electric', label: 'sàn Điện' },
    grassy: { type: 'grass', label: 'sàn Cỏ' },
    psychic: { type: 'psychic', label: 'sàn Tâm linh' },
    misty: { type: 'fairy', label: 'sàn Sương mù' },
  };

  function runCalc() {
    if (!calcEls.outDmg) return;
    const move = state.moveIndex.get(calcEls.move.value) || null;
    const attacker = selectedMon(calcEls.atk);
    const defender = selectedMon(calcEls.def);

    const level = clamp(int(calcEls.level.value, 50), 1, 100);
    const hits = clamp(int(calcEls.hits.value, 1), 1, 10);
    const atk = Math.max(1, int(calcEls.atkStat.value, 100));
    const def = Math.max(1, int(calcEls.defStat.value, 100));
    const hp = Math.max(1, int(calcEls.hp.value, 150));

    if (!move) {
      calcEls.outDmg.textContent = '—';
      calcEls.outSub.textContent = 'Chọn một move để tính sát thương';
      calcEls.outPct.textContent = '—';
      calcEls.outEff.textContent = '';
      calcEls.outEff.className = 'out-eff';
      calcEls.hpFill.style.width = '0%';
      return;
    }

    if (move.power === null || move.power <= 0) {
      const variable = move.category !== 'status';
      calcEls.outDmg.textContent = variable ? 'VAR' : '0';
      calcEls.outSub.textContent = variable
        ? `${move.name}: sát thương thay đổi / cố định — xem phần mô tả`
        : `${move.name} là move trạng thái — không gây sát thương`;
      calcEls.outPct.textContent = variable ? '—' : '—';
      calcEls.outEff.textContent = variable ? 'POWER TUỲ ĐIỀU KIỆN' : (CAT_LABEL[move.category] || '');
      calcEls.outEff.className = 'out-eff';
      calcEls.hpFill.style.width = '0%';
      return;
    }

    const defenderTypes = defender?.types || [];
    const eff = defenderTypes.length ? effectiveness(move.type, defenderTypes) : 1;

    const stabOn = calcEls.stab.checked && (attacker?.types || []).includes(move.type);
    const crit = calcEls.crit.checked;
    const screen = calcEls.screen.checked && !crit;
    const burn = calcEls.burn.checked && move.category === 'physical';
    const weather = calcEls.weather.value;

    let weatherMul = 1;
    let weatherNote = '';
    if (weather === 'sun') {
      if (move.type === 'fire') { weatherMul = 1.5; weatherNote = ' · nắng'; }
      else if (move.type === 'water') { weatherMul = 0.5; weatherNote = ' · nắng'; }
    } else if (weather === 'rain') {
      if (move.type === 'water') { weatherMul = 1.5; weatherNote = ' · mưa'; }
      else if (move.type === 'fire') { weatherMul = 0.5; weatherNote = ' · mưa'; }
    } else if (weather === 'snow') {
      // Gen IX: tuyết tăng Def của Pokémon hệ Ice ×1.5 (chỉ đòn vật lý)
      if (move.category === 'physical' && (defender?.types || []).includes('ice')) {
        weatherNote = ' · tuyết (Def Ice ×1.5)';
      } else {
        weatherNote = ' · tuyết';
      }
    } else if (weather === 'sand') {
      // Bão cát: tăng SpD của Pokémon hệ Rock / Ground / Steel ×1.5 (chỉ đòn đặc biệt)
      if (move.category === 'special' && (defender?.types || []).some((t) => SAND_SPD_TYPES.includes(t))) {
        weatherNote = ' · bão cát (SpD Rock/Ground/Steel ×1.5)';
      } else {
        weatherNote = ' · bão cát';
      }
    }

    // Tuyết: Def hiệu dụng của Pokémon hệ Ice ×1.5 với đòn vật lý
    // Bão cát: SpD hiệu dụng của Pokémon hệ Rock / Ground / Steel ×1.5 với đòn đặc biệt
    const iceDefBoost = weather === 'snow' && move.category === 'physical' && (defender?.types || []).includes('ice');
    const sandSpdBoost = weather === 'sand' && move.category === 'special'
      && (defender?.types || []).some((t) => SAND_SPD_TYPES.includes(t));
    const defUsed = (iceDefBoost || sandSpdBoost) ? Math.floor(def * 1.5) : def;

    const terrain = calcEls.terrain?.value || 'none';
    const terrainInfo = TERRAIN_INFO[terrain] || null;
    let terrainMul = 1;
    let terrainNote = '';
    if (terrainInfo && move.type === terrainInfo.type) {
      terrainMul = 1.3;
      terrainNote = ` · ${terrainInfo.label}`;
    }

    const base = Math.floor(
      (Math.floor((2 * level) / 5 + 2) * move.power * atk) / defUsed / 50,
    ) + 2;

    let mod = eff;
    if (stabOn) mod *= 1.5;
    if (crit) mod *= 1.5;
    if (screen) mod *= 2 / 3;
    if (burn) mod *= 0.5;
    mod *= weatherMul * terrainMul;

    const dmgMax = Math.max(1, Math.floor(base * mod));
    const dmgMin = Math.max(1, Math.floor(dmgMax * 0.85));
    const totalMin = dmgMin * hits;
    const totalMax = dmgMax * hits;
    const pctMin = (totalMin / hp) * 100;
    const pctMax = (totalMax / hp) * 100;

    calcEls.outDmg.textContent = hits > 1 ? `${totalMin}–${totalMax}` : (dmgMin === dmgMax ? `${dmgMax}` : `${dmgMin}–${dmgMax}`);
    calcEls.outSub.textContent = `${attacker?.name || 'Attacker'} → ${defender?.name || 'Defender'} · ${move.name}${hits > 1 ? ` ×${hits}` : ''}${weatherNote}${terrainNote}`;
    calcEls.outPct.textContent = `${Math.round(pctMin)}–${Math.round(pctMax)}%`;
    calcEls.hpFill.style.width = `${clamp(pctMax, 0, 100)}%`;

    const effLabel = eff === 0 ? '×0  miễn nhiễm'
      : eff === 0.25 ? '×¼  kháng mạnh'
        : eff === 0.5 ? '×½  kháng'
          : eff === 1 ? '×1  bình thường'
            : eff === 2 ? '×2  hiệu quả'
              : eff === 4 ? '×4  siêu hiệu quả'
                : `×${eff}`;

    calcEls.outEff.textContent = effLabel;
    calcEls.outEff.className = 'out-eff '
      + (eff === 0 ? 'eff-0' : eff < 1 ? (eff <= 0.25 ? 'eff-025' : 'eff-05') : eff >= 4 ? 'eff-4' : eff >= 2 ? 'eff-2' : '');

    if (!defenderTypes.length) {
      calcEls.outSub.textContent += ' · chưa rõ hệ phòng thủ';
    }
  }

  /* ---------------------------------------------------------
     Sự kiện
     --------------------------------------------------------- */

  let queryTimer = 0;

  function wireEvents() {
    setupPickers();
    setupAppKeyboard();
    setupVirtualInputs();
    setupQuickTools();
    setupSkinSheet();

    // Android / mobile: ẩn nút desktop, hiện nút overlay nổi
    if (IS_MOBILE) document.body.classList.add('is-mobile');
    if (IS_EMBED) document.body.classList.add('is-embed');
    if (IS_MOBILE) {
      const overlayBtn = $('btnOverlay');
      if (overlayBtn) {
        overlayBtn.hidden = false;
        overlayBtn.addEventListener('click', () => {
          const bridge = androidBridge();
          if (!bridge) {
            toast('Overlay nổi chỉ chạy trong app Android', 'warn');
            return;
          }
          try {
            bridge.toggleOverlay();
          } catch {
            toast('Không mở được overlay — kiểm tra quyền hiển thị trên ứng dụng khác', 'error');
          }
        });
      }
    }

    // Tìm kiếm (debounce trên mobile: gõ nhanh không phải render lại 500 row mỗi phím)
    const search = $('search');
    const flushQuery = () => {
      clearTimeout(queryTimer);
      setQuery(search.value);
    };
    search.addEventListener('input', (e) => {
      const value = e.target.value;
      clearTimeout(queryTimer);
      queryTimer = setTimeout(() => setQuery(value), IS_MOBILE ? 90 : 30);
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        flushQuery();
        search.blur();
        moveCursor(1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        flushQuery();
        activateCursor();
      }
    });

    $('btnClear').addEventListener('click', () => {
      clearTimeout(queryTimer);
      search.value = '';
      setQuery('');
      search.focus();
    });

    // Tabs
    $$('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        if (tab === state.tab) {
          if (state.view === 'detail') goBack();
          return;
        }
        showTab(tab);
      });
    });

    // Bộ lọc hệ
    const strip = $('typeStrip');
    const allChip = document.createElement('button');
    allChip.className = 'type-chip active';
    allChip.dataset.type = '';
    allChip.textContent = 'Tất cả';
    strip.appendChild(allChip);

    for (const t of TYPES) {
      const b = document.createElement('button');
      b.className = 'type-chip';
      b.dataset.type = t;
      b.textContent = TYPE_NAMES_VI[t] || t;
      strip.appendChild(b);
    }

    strip.addEventListener('click', (e) => {
      const chip = e.target.closest('.type-chip');
      if (!chip) return;
      state.type = chip.dataset.type || null;
      $$('.type-chip + .type-chip, .type-chip', strip).forEach((c) => {
        if (c !== chip) c.classList.remove('active');
      });
      chip.classList.add('active');
      state.cursor = 0;
      renderMoves();
    });

    // Bộ lọc category
    $('catStrip').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.cat = chip.dataset.cat || '';
      $$('.chip', $('catStrip')).forEach((c) => c.classList.toggle('active', c === chip));
      state.cursor = 0;
      renderMoves();
    });

    // Click list / detail (event delegation)
    $('movesList').addEventListener('click', (e) => {
      const row = e.target.closest('.row');
      if (!row) return;
      state.cursor = Number(row.dataset.idx) || 0;
      openMove(row.dataset.id);
    });

    $('dexList').addEventListener('click', (e) => {
      const row = e.target.closest('.row');
      if (!row) return;
      state.cursor = Number(row.dataset.idx) || 0;
      openMon(row.dataset.id);
    });

    $('movesDetail').addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'back') goBack();
        if (act.dataset.act === 'mon') openMon(act.dataset.ref);
        return;
      }
      if (e.target.closest('.back')) goBack();
    });

    $('dexDetail').addEventListener('click', (e) => {
      const mpTab = e.target.closest('[data-mp-cat]');
      if (mpTab) {
        state.monMoveCat = mpTab.dataset.mpCat;
        updateMonMovepool();
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'back') goBack();
        if (act.dataset.act === 'move') openMove(act.dataset.ref);
        return;
      }
      if (e.target.closest('.back')) goBack();
    });

    // Calc
    calcEls.atk.addEventListener('change', () => {
      fillMoveOptions(calcEls.move.value);
      syncCalcStats(true);
      runCalc();
    });
    calcEls.def.addEventListener('change', () => {
      syncCalcStats(true);
      runCalc();
    });
    calcEls.move.addEventListener('change', () => {
      syncCalcStats(true);
      runCalc();
    });
    for (const el of [calcEls.level, calcEls.weather, calcEls.terrain, calcEls.hits, calcEls.atkStat, calcEls.defStat, calcEls.hp]) {
      el.addEventListener('input', runCalc);
      el.addEventListener('change', runCalc);
    }
    for (const el of [calcEls.crit, calcEls.screen, calcEls.burn, calcEls.stab]) {
      el.addEventListener('change', runCalc);
    }
    for (const el of [calcEls.weather, calcEls.terrain]) {
      el.addEventListener('change', syncPickerLabels);
    }

    // Phím tắt toàn cục trong app
    document.addEventListener('keydown', (e) => {
      const target = e.target;
      const inField = target instanceof HTMLInputElement
        || target instanceof HTMLSelectElement
        || target instanceof HTMLTextAreaElement;

      if (e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          focusSearch();
          return;
        }
        if (['1', '2', '3'].includes(e.key)) {
          e.preventDefault();
          showTab(['moves', 'dex', 'calc'][Number(e.key) - 1]);
          return;
        }
      }

      if (!inField && e.key === '/') {
        e.preventDefault();
        focusSearch();
        return;
      }

      if (e.key === 'Escape') {
        const kbEl = $('appKeyboard');
        if (kbEl && !kbEl.hidden) {
          e.preventDefault();
          hideAppKeyboard();
          return;
        }
        if (pickerKind) {
          e.preventDefault();
          closePicker();
          return;
        }
        if (state.view === 'detail') {
          e.preventDefault();
          goBack();
          return;
        }
        if (state.query) {
          e.preventDefault();
          clearTimeout(queryTimer);
          $('search').value = '';
          setQuery('');
          return;
        }
        if (inField) target.blur();
        return;
      }

      if (inField || state.tab === 'calc') return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveCursor(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        activateCursor();
      }
    });

    // Ảnh icon lỗi → hiện chữ viết tắt phía sau
    document.addEventListener('error', (e) => {
      const t = e.target;
      if (t instanceof HTMLImageElement && t.classList.contains('mon-icon')) t.classList.add('is-hidden');
    }, true);
  }

  function focusSearch() {
    const s = $('search');
    s.focus();
    s.select();
  }

  /* ---------------------------------------------------------
     Khởi động
     --------------------------------------------------------- */

  async function fetchJson(url) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      return await res.json();
    } catch {
      return null;
    }
  }

  async function loadBundledData() {
    const [moves, pokemon] = await Promise.all([
      fetchJson('data/moves.json'),
      fetchJson('data/pokemon.json'),
    ]);
    if (!moves && !pokemon) {
      updateStatus();
      toast('Không nạp được dữ liệu đi kèm. Hãy build lại www/.', 'error', 5000);
      return;
    }
    ingest({ moves, pokemon });
  }

  async function boot() {
    cacheCalcEls();
    wireEvents();

    await loadBundledData();

    state.booted = true;
    if (!IS_MOBILE) focusSearch();
  }

  boot();
})();
