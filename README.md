# Champions Dex

Ứng dụng **Android** tra cứu **move**, **Pokédex** và **tính sát thương** cho *Pokémon Champions*,
kèm **bong bóng nổi trên game** để tra cứu mà không cần thoát game.

<p align="center">
  <img src="docs/preview-android.png" alt="Champions Dex trên Android" width="230" />
  <img src="docs/preview-android-dex.png" alt="Pokédex trên Android" width="230" />
  <img src="docs/preview-overlay.png" alt="Giao diện tra cứu" width="230" />
</p>

## Tính năng

- **Moves (520)** — tìm không dấu, lọc theo 18 hệ + 4 nhóm (**Trạng thái / Vật lý / Đặc biệt / Ưu tiên**),
  xem Power, Accuracy, PP, Priority, Target, Tag, Usage và danh sách Pokémon học được.
- **Sắp xếp move thông minh** — Vật lý & Đặc biệt: ưu tiên cao nhất trước, rồi Power cao → thấp;
  Trạng thái: ưu tiên cao trước; tab **Ưu tiên** gom mọi chiêu có priority (kể cả âm như Trick Room).
- **Màu Power / Priority** theo thang: 0 xanh dương · 1–50 vàng · 51–70 cam · 71–120 hồng · >120 đỏ;
  priority +1→xanh, +2→vàng, +3→cam, +4→hồng, ≥+5 hoặc số âm → đỏ.
- **Pokédex (374)** — icon sprite gốc, hệ, base stats + BST, ability kèm mô tả, movepool chia **4 nhóm
  Vật lý / Đặc biệt / Ưu tiên / Trạng thái** kèm số lượng; bấm một nhóm là hiện danh sách chiêu y như tab Moves
  (Power, Accuracy, màu theo thang, bấm vào để mở chi tiêu chiêu đó).
- **Tính sát thương** — công thức Champions (Lv.50), tự điền **32 SP** vào Atk/SpA (hoặc Def/SpD) phù hợp,
  nature **+10%**, HP 32 SP; có STAB / chí mạng / song chắn / bỏng / thời tiết / **sàn (terrain)** / số lần đánh.
- **Overlay nổi** — bong bóng tròn trên game, chạm để mở/đóng bảng tra cứu, kéo để di chuyển.
- **Bàn phím ảo cho mọi ô cần gõ** — ô tìm kiếm và cả 5 ô số trong Calc (Level, số lần đánh, Atk/SpA, Def/SpD, HP);
  có hàng số, không cần bật bàn phím hệ thống.
- **Giao diện sáng / tối** — nút ☀/☾ trên thanh công cụ, lưu lựa chọn cho lần mở sau.
- **7 bộ màu Pokémon huyền thoại** — mở nút 🎨 “Tùy chỉnh giao diện” để đổi nhanh:
  - **Rayquaza** xanh lục · **Mew** hồng · **Zapdos** vàng · **Kyogre** xanh dương ·
    **Groudon** đỏ cam · **Giratina** tím · **Arceus** vàng ngà, cùng bộ **Mặc định** xám-đen.
  - Chọn thêm **Màu chủ đạo** riêng (7 màu huyền thoại) và **Nền** (Theo bộ / Tím đậm / Đen sâu / Xanh đậm).
  - **Chế độ**: Tối · Sáng · **Theo máy** (theo cài đặt Android) · **Theo giờ** (sáng 6h–18h).
  - Bộ màu áp cho cả web lẫn thanh tiêu đề/nền khung overlay do Android vẽ, và được lưu chung
    để app chính với overlay luôn cùng một giao diện.
- **Độ mờ nền bảng overlay** — thanh kéo chỉ làm trong suốt **nền** (màu xám đen) để nhìn xuyên qua game;
  chữ, icon và khung viền vẫn đậm rõ. Lưu lại giữa các lần mở.
- **Dữ liệu nhúng sẵn** trong APK, không cần mạng.

## Cài đặt / build APK

```bash
npm install                # cài dependency
npm run android:icons      # (tuỳ chọn) sinh lại icon + splash
npm run build:web          # renderer + data + icons → www/
npx cap sync android       # copy www/ vào project Android
cd android
./gradlew assembleDebug    # APK: app/build/outputs/apk/debug/app-debug.apk
```

Yêu cầu máy build: **JDK 21**, **Android SDK** (platform 37, build-tools 36). Nếu không muốn cài,
dùng GitHub Actions (bên dưới) để lấy APK.

Trên điện thoại: mở app → bấm nút Overlay → cấp quyền **“Hiển thị trên ứng dụng khác”** → bấm lại.
Bảng tra cứu mở ra; bấm **−** để thu nhỏ thành bong bóng ở mép phải màn hình.
Android tối thiểu 8.0 (API 26).

Cập nhật: tải APK mới rồi cài đè (Android hiện **Cập nhật**); không cần gỡ app.
Chỉ lần đầu chuyển từ bản 0.1.0 (khóa ký tạm) mới phải gỡ một lần.

## Dùng overlay trên điện thoại

- **Bong bóng**: chạm để mở bảng, kéo để đổi vị trí, **giữ lâu để tắt** overlay.
- Bảng tra cứu: kéo **thanh tiêu đề** để di chuyển, **−** để ẩn (bong bóng hiện lại), **✕** để tắt.
- Overlay không chặn cảm ứng ra ngoài (`FLAG_NOT_TOUCH_MODAL`) nên vẫn bấm được game xung quanh.
- Chọn Pokémon/move/thời tiết/sàn: bấm ô chọn → **bàn phím ảo** (có hàng số) hiện ngay trong khung chọn,
  không cần bật bàn phím hệ thống; **⌫** xoá, **dấu cách** chèn khoảng trắng, **Xong** chọn kết quả đầu tiên.
- Riêng **Thời tiết** và **Sân (terrain)** chỉ có vài lựa chọn: khung chọn gọn lại, **không hiện ô tìm
  và bàn phím ảo**, mỗi dòng có chấm màu và dấu ✓ ở lựa chọn đang dùng.
- Ô tìm kiếm và các ô số trong tab Tính sát thương cũng dùng **bàn phím ảo** (bàn phím hệ thống bị chặn),
  nên gõ được cả chữ lẫn số ngay trên overlay.
- **Công cụ nhanh** (ngay dưới thanh tiêu đề): nút **☀/☾** đổi giao diện sáng/tối; thanh kéo **độ mờ**
  chỉnh **nền** bảng trong suốt (xám đen) để thấy game phía sau (30%–100%), không làm mờ chữ/viền.
  Cả hai được lưu lại.
- **Xoay ngang**: bảng tra cứu tự mở rộng gần hết màn hình, bàn phím ảo chuyển thành một ô riêng
  bên phải, danh sách bên trái để không bị che; **movepool trong Pokédex chia 2 cột** cho đỡ phải cuộn.
- Thông báo foreground (có nút **Tắt overlay**) để Android không kill overlay.
- Không thấy bong bóng/biến mất khi chuyển app: vào Cài đặt → Ứng dụng → Champions Dex → Pin/Battery →
  chọn **Không hạn chế** (một số máy Xiaomi/Oppo/Vivo cần bật thêm “Hiển thị popup khi chạy nền”).
- Android 13+ nên cho phép **thông báo** để luôn thấy thông báo foreground (giữ overlay không bị kill).

## Chữ ký &amp; cập nhật APK

APK được ký bằng một **khóa cố định** nằm trong repo (`android/keystore.properties` +
`android/keystore/champions-dex.jks`), dùng chung cho cả build trên máy và trên GitHub Actions:

- Có bản mới → tải APK → **cài đè**. Android hiện **“Cập nhật”**, không bắt gỡ app.
- `versionCode` tự tính từ `version` trong `package.json` (`0.1.1` → `10001`), nên bản sau luôn
  lớn hơn hoặc bằng bản trước khi bạn tăng version.
- **Một lần duy nhất**: nếu đang cài bản cũ ký bằng khóa debug tạm (bản 0.1.0 trở về trước),
  lần này vẫn phải **gỡ app 1 lần**. Từ 0.1.1 trở đi cài đè bình thường.
- Không đổi `applicationId` (`com.championsdex.app`) — đổi là không cập nhật được nữa.

⚠️ Repo public nên khóa ký cũng công khai. Chỉ phù hợp app cá nhân (không đăng nhập, không thanh toán).
Muốn giấu khóa: chuyển `keystore.properties` + file `.jks` sang GitHub Secrets rồi bỏ khỏi repo.

## Build tự động trên GitHub Actions

Workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) chỉ build **APK Android**:

| Sự kiện | Việc xảy ra |
| --- | --- |
| Push `main` / `master` | Build APK → upload artifact `champions-dex-android` |
| Pull request | Chỉ check cú pháp + `npm run verify` (không build) |
| Push tag `v*` | Build APK + **tự tạo GitHub Release** kèm file `.apk` |
| Bấm tay (workflow_dispatch) | Build APK + upload artifact |

Tạo bản release:

```bash
npm version patch          # 0.1.0 → 0.1.1 (APK versionCode tự tăng theo)
git push
git tag v0.1.1
git push origin v0.1.1
```

APK nằm ở tab **Actions → chọn lần chạy → Artifacts** (`champions-dex-android`),
hoặc tab **Releases** nếu push tag.

Lưu ý: `data-source/` (xlsx) được commit để build lại dữ liệu nhưng **không** nằm trong APK.
APK chỉ chứa `www/` (renderer + data + icons).

## Ghi chú về tính sát thương

- Chỉ số tự điền theo **Champions**: **32 SP** (tối đa) vào Atk/SpA hoặc Def/SpD phù hợp, nature **+10%**;
  HP nhận 32 SP (HP không có nature). Công thức: HP = base + SP + 75; stat khác = (base + SP + 20) × nature.
- **Thời tiết**: nắng ×1.5 cho Fire / ×0.5 cho Water; mưa ngược lại; **tuyết** tăng Def của Pokémon hệ Ice
  ×1.5 với đòn vật lý (Gen IX), nên giảm sát thương vật lý vào hệ Ice; **bão cát** tăng SpD của Pokémon hệ
  Rock / Ground / Steel ×1.5 với đòn đặc biệt, nên giảm sát thương đặc biệt vào các hệ đó.
- **Sàn (terrain)**: move cùng hệ được ×1.3 — Sân Điện (Electric), Sân Cỏ (Grass), Sân Tâm linh (Psychic),
  Sân Sương mù (Fairy).
- Chưa tính item, ability, stat stage (có thể sửa tay chỉ số Atk/SpA, Def/SpD, HP).
- Move có power thay đổi/cố định (Grass Knot, Low Kick, Seismic Toss…) hiển thị **VAR** thay vì số.
- Move `∞` accuracy nghĩa là luôn trúng.
- **Song chắn** giảm 1/3 sát thương (hệ số ×2/3), theo cơ chế của Champions — không phải ×0.5 như Gen IX.
- Ô chọn Pokémon / move dùng **bảng chọn nội bộ** (có ô tìm kiếm) để hoạt động cả trong cửa sổ overlay Android,
  nơi popup `<select>` mặc định không hiện.

## Dữ liệu

```
data/
  moves.json       520 move
  pokemon.json     374 Pokémon
  abilities.json   228 ability
  items.json       178 item
  manifest.json    thống kê + ghi chú chất lượng dữ liệu
assets/icons/      374 icon sprite (128px PNG)
data-source/       file gốc: .xlsx + .json
```

Dữ liệu được nhúng vào APK lúc build (`www/data/`). Định dạng & quy trình build:
xem [`HUONG-DAN-DATA.md`](HUONG-DAN-DATA.md).

## Build lại dữ liệu

Khi có bản cập nhật database:

```bash
# đặt file mới vào data-source/pokemon_champions_database.xlsx
# và data-source/pokemon_champions_data.json
npm run build:data
```

Pipeline sẽ đọc xlsx + json, suy ra base stats từ stat Lv.50, tách icon từ sheet `Pokemon`,
suy ra priority âm từ mô tả move và ghi lại toàn bộ `data/*.json` + `assets/icons/`.

Tạo lại icon app: `npm run make:icon` (icon Android: `npm run android:icons`).

## Cấu trúc project

```
renderer/
  index.html           Giao diện (Moves / Pokédex / Calc)
  css/style.css        Style tối, màu theo hệ
  js/typechart.js      Bảng hệ 18 type + màu + tên tiếng Việt
  js/app.js            Toàn bộ logic UI, tìm kiếm, chi tiết, calc
tools/
  build-data.js        xlsx + json → data/*.json + icons
  build-web.js         Gom renderer + data + icons vào www/ cho Android
  verify-data.js       Kiểm tra dữ liệu trước khi build
  make-icon.js         Sinh assets/icon.png
  make-android-icons.js  Sinh icon + splash Android
android/               Project Android (Capacitor + overlay native)
www/                   Web bundle sinh ra bởi npm run build:web (không commit)
capacitor.config.json  Cấu hình Capacitor
.github/workflows/     Build APK tự động bằng GitHub Actions
docs/                  Ảnh preview
```
