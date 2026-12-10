# Hướng dẫn dữ liệu

Tài liệu này mô tả dữ liệu app đang dùng, định dạng JSON hỗ trợ, cách build lại và những điểm
còn thiếu để bạn bổ sung.

## 1. Thư mục

```
data-source/
  pokemon_champions_database.xlsx   nguồn chính (11 MB)
  pokemon_champions_data.json       danh sách slug / dex / type / ability / move của 374 Pokémon

data/                               dữ liệu app đọc lúc chạy (đã build sẵn)
  moves.json
  pokemon.json
  abilities.json
  items.json
  manifest.json

assets/icons/                       374 icon sprite 128×128 PNG
```

Bản dev đọc `data/` ngay trong project. Bản đóng gói copy sang `%APPDATA%/Champions Dex/data`.
App theo dõi thư mục này, sửa file là tự nạp lại sau ~0.35 giây.

## 2. Nguồn dữ liệu gốc (xlsx)

| Sheet | Số dòng | Nội dung |
| --- | --- | --- |
| `Pokemon` | 374 | Tên, 2 hệ, 6 stat Lv.50, ability, movepool, icon (ảnh nhúng) |
| `Moves` | 520 | Hệ, loại, priority, power, accuracy, PP, target, tag, usage, hiệu ứng |
| `Abilities` | 228 | Vai trò, usage, số Pokémon sở hữu, hiệu ứng |
| `Items` | 178 | Hệ (nếu có), giá, cách có, usage, hiệu ứng |
| `Pokemon_Move` | 23.187 | Bảng nối Pokémon ↔ move (dùng để tạo `learnedBy`) |

Điểm cần biết khi đọc sheet:

- **Stat trong sheet là stat ở Lv.50** (31 IV, 0 EV, nature trung tính), không phải base stat.
  Base stat được suy ra: `HP − 75`, các stat còn lại `− 20`.
- Accuracy `∞` = luôn trúng → lưu `alwaysHits: true`, `accuracy: null`.
- Power để trống có thể là move trạng thái **hoặc** move sát thương thay đổi/cố định.
  App lưu `power: null` và hiển thị `VAR` nếu `category ≠ status`.
- Cột Priority để trống với priority âm; app suy ra từ mô tả (`−N priority`) và vài fallback.
- Cột Tag đôi khi có `—` (ký tự rỗng), pipeline đã lọc bỏ.

## 3. Định dạng JSON đã build

### `data/moves.json`

```json
{
  "game": "Pokémon Champions",
  "generatedAt": "2026-12-10T…",
  "source": "pokemon_champions_database.xlsx",
  "count": 520,
  "moves": [
    {
      "id": "thunderbolt",
      "name": "Thunderbolt",
      "type": "electric",
      "category": "special",
      "power": 90,
      "accuracy": 100,
      "alwaysHits": false,
      "pp": 16,
      "priority": 0,
      "target": "single",
      "targetLabel": "One target",
      "tags": ["PAR", "Paralysis"],
      "effect": "Has a 10% chance to paralyze the target.",
      "usage": 0.011,
      "learnedBy": ["Pikachu", "…"],
      "learnCount": 110
    }
  ]
}
```

| Trường | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | string | slug từ tên, dùng để liên kết movepool |
| `type` | string | 18 hệ, chữ thường (`fire`, `water`, …) |
| `category` | `physical` / `special` / `status` | |
| `power` | number \| null | `null` = không có power cố định |
| `accuracy` | number \| null | `null` khi `alwaysHits` = true |
| `alwaysHits` | boolean | accuracy `∞` |
| `priority` | number | có thể âm |
| `target` | string | mã chuẩn hoá: `single`, `self`, `all-opponents`, `own-side`, `entire-field`, `ally`, `random`, `opponent-side`, `last-attacker`, `all-adjacent` |
| `targetLabel` | string | nhãn gốc trong sheet |
| `tags` | string[] | tag gốc (PAR, Sound, Punch…) |
| `usage` | number \| null | tỉ lệ dùng (0–1) |
| `learnedBy` | string[] | tên Pokémon học được |
| `learnCount` | number | số Pokémon |

### `data/pokemon.json`

```json
{
  "count": 374,
  "note": "baseStats được suy ra từ stat Lv.50 …",
  "pokemon": [
    {
      "id": "pikachu",
      "name": "Pikachu",
      "dex": 25,
      "types": ["electric"],
      "abilities": [
        { "name": "Static", "effect": "The Pokémon is charged with static electricity…" }
      ],
      "baseStats": { "hp": 35, "atk": 55, "def": 40, "spa": 50, "spd": 50, "spe": 90 },
      "total": 320,
      "movepool": ["thunderbolt", "…"],
      "icon": "icons/pikachu.png"
    }
  ]
}
```

| Trường | Ghi chú |
| --- | --- |
| `id` | slug (ví dụ `charizard-mega-x`) |
| `dex` | số Pokédex quốc gia |
| `types` | 1–2 hệ, chữ thường |
| `abilities` | mảng `{ name, effect }` |
| `baseStats` | 6 base stat đã suy ra từ Lv.50 |
| `total` | tổng base stat (BST) |
| `movepool` | mảng **id move** (khớp `moves.json`) |
| `icon` | đường dẫn tương đối trong `assets/` |

### `data/abilities.json`

```json
{
  "abilities": [
    {
      "name": "Adaptability",
      "role": "Power",
      "usage": 0.036,
      "count": 7,
      "owners": ["Basculegion", "Porygon-Z", "…"],
      "effect": "Increases the Same Type Attack Bonus from *1.5 to *2."
    }
  ]
}
```

### `data/items.json`

```json
{
  "items": [
    {
      "name": "Assault Vest",
      "type": "",
      "isNew": true,
      "how": "2,000 VP in the shop",
      "price": "2,000 VP",
      "usage": 0.688,
      "effect": "Boosts the holder's Sp. Def by 50%, but prevents it from using status moves."
    }
  ]
}
```

### `data/manifest.json`

Thống kê số lượng + `dataQuality`:

- `movesWithLearners`, `movesAlwaysHit`, `movesNoPower`, `movesNegativePriority`
- `pokemonWithIcon`
- `unresolvedMoveNames` (movepool không khớp bảng move)
- `priorityInferred` (danh sách move được suy priority từ mô tả)
- `unresolvedPokemonJson`

## 4. Định dạng thay thế được chấp nhận

Phần renderer tự chuẩn hoá nên có thể nạp (`Ctrl+O`) hoặc thay file trong `data/` bằng:

1. **Đúng schema ở trên** (khuyến nghị).
2. **Mảng phẳng**: `[ {…move…}, … ]` hoặc `[ {…pokemon…}, … ]`.
3. **Payload bọc**: `{ "moves": [...] , "pokemon": [...] }`,
   `{ "data": { "moves": { "moves": [...] } } }`, …
4. **Dạng PokeAPI**: `power`, `accuracy`, `pp`, `damage_class`/`type.name`,
   `effect_entries`, `flavor_text_entries`, `stats[{base_stat, stat:{name}}]`,
   `abilities[{ability:{name}}]`.
5. **Map theo tên**: `{ "thunderbolt": { "type": "electric", … } }` — key được dùng làm tên/id.

Nhận diện move vs Pokémon dựa trên các trường `power`/`pp`/`accuracy` so với
`baseStats`/`types`/`abilities`. Nếu không nhận ra, app báo lỗi thay vì ghi đè.

Tên hệ tiếng Anh hay tiếng Việt đều được chuẩn hoá (`Lửa` → `fire`).
Tìm kiếm bỏ dấu tiếng Việt, không phân biệt hoa thường.

## 5. Build lại dữ liệu

```bash
npm run build:data
```

Pipeline `tools/build-data.js`:

1. Đọc `Pokemon`, `Moves`, `Abilities`, `Items`, `Pokemon_Move` từ xlsx.
2. Sinh `moves.json`, gắn `learnedBy` từ sheet `Pokemon_Move`.
3. Suy base stat từ stat Lv.50 và ghép type/dex/slug từ `pokemon_champions_data.json`.
4. Tách icon: đọc `xl/drawings/drawing1.xml`, map neo ảnh → dòng sheet `Pokemon`,
   `trim` + resize 128×128, lưu `assets/icons/<id>.png` (palette PNG).
5. Suy priority âm từ mô tả move; fallback cho `metal-burst`, `comeuppance` (−5).
6. Ghi `manifest.json` kèm cảnh báo dữ liệu.

Tuỳ chọn:

```bash
node tools/build-data.js --no-icons          # bỏ qua bước tách icon
node tools/build-data.js --xlsx path\to.xlsx --json path\to.json
```

Yêu cầu: `xlsx`, `adm-zip`, `sharp` (đã có trong devDependencies).

Sau khi build, chạy `npm run verify` để kiểm tra: số lượng khớp `manifest.json`, id move không trùng,
type/category hợp lệ, mọi `movepool` trỏ tới move tồn tại, icon đủ file. CI cũng chạy bước này
trước khi đóng gói.

## 6. Sửa tay nhanh

- Đổi tên/chiêu: sửa trực tiếp `data/*.json`, lưu là app tự reload (dev).
- Thêm Pokémon mới: thêm object vào `pokemon` (nhớ `id`, `icon` nếu có ảnh trong `assets/icons/`).
- Thêm move: thêm vào `moves`, rồi thêm id đó vào `movepool` của Pokémon tương ứng.
- Ảnh icon: đặt PNG vào `assets/icons/`, đặt `"icon": "icons/<ten>.png"`.

## 7. Những gì còn thiếu / hạn chế

| Hạng mục | Ảnh hưởng |
| --- | --- |
| **Cân nặng Pokémon** | Không tự tính power cho Grass Knot / Low Kick / Heavy Slam / Heat Crash |
| **EV / nature / level preset** | Calc chỉ có IV 31 · EV 0 · nature trung tính; muốn spread khác phải sửa tay chỉ số |
| **Learn method** (level / TM / egg / event) | Chỉ biết "học được", không biết học bằng cách nào |
| **Item & Ability trong calc** | Chưa áp dụng (Life Orb, Choice, Adaptability, weather ability…) |
| **Stat stage / terrain / screens khác** | Chỉ có STAB, crit, screen, burn, weather cơ bản |
| **Liên kết Mega ↔ base form** | Có đủ 374 form (gồm Mega) nhưng không gắn "Mega của ai" |
| **Usage của Pokémon** | Chỉ có usage cho move / ability / item |
| **Đòn cố định & multi-hit chi tiết** | Chưa tự tính số hit thực tế (chỉ có ô "Số lần đánh") |
| **Chính xác tuyệt đối của tag** | Tag lấy nguyên từ sheet, không phải cờ logic |

Nếu bạn gửi thêm các mục trên (đặc biệt **cân nặng**, **EV/nature phổ biến**, **learn method**),
có thể nâng cấp calc và bộ lọc lên mức "chuẩn giải đấu" hơn.
