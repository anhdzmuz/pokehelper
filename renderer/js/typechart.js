'use strict';

/* Bảng khắc chế hệ — chuẩn Gen VI → IX.
   TYPE_CHART[attacking][defending] = hệ số (mặc định 1). */
(function () {
  const TYPE_CHART = {
    normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
    fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
    dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
  };

  const TYPE_COLORS = {
    normal: '#a1a19f', fire: '#ff9d55', water: '#4d90d5', electric: '#f7d02c',
    grass: '#63bc5a', ice: '#73cec0', fighting: '#e0463c', poison: '#b567ce',
    ground: '#d97845', flying: '#8fa8dd', psychic: '#f95587', bug: '#91c12f',
    rock: '#c5b78c', ghost: '#6f6ec8', dragon: '#5a6bd6', dark: '#5a5366',
    steel: '#7d93c9', fairy: '#ec8fe6',
  };

  const TYPE_NAMES_VI = {
    normal: 'Thường', fire: 'Lửa', water: 'Nước', electric: 'Điện', grass: 'Cỏ',
    ice: 'Băng', fighting: 'Giác đấu', poison: 'Độc', ground: 'Đất', flying: 'Bay',
    psychic: 'Tâm linh', bug: 'Côn trùng', rock: 'Đá', ghost: 'Ma', dragon: 'Rồng',
    dark: 'Bóng tối', steel: 'Thép', fairy: 'Tiên',
  };

  const TYPES = Object.keys(TYPE_CHART);

  function effectiveness(attackType, defenderTypes) {
    const row = TYPE_CHART[String(attackType || '').toLowerCase()];
    if (!row || !Array.isArray(defenderTypes) || !defenderTypes.length) return 1;
    return defenderTypes.reduce((acc, t) => {
      const key = String(t || '').toLowerCase();
      return acc * (key in row ? row[key] : 1);
    }, 1);
  }

  window.DexTypes = { TYPE_CHART, TYPE_COLORS, TYPE_NAMES_VI, TYPES, effectiveness };
})();
