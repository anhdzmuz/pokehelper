# Champions Dex

Overlay tra cứu **move**, **Pokédex** và **tính sát thương** cho *Pokémon Champions*.
Cửa sổ trong suốt, luôn nổi trên game (always-on-top), bật/tắt bằng phím tắt nên không cần alt-tab.

![Moves](docs/preview-moves.png)

<p align="center">
  <img src="docs/preview-dex.png" alt="Pokédex chi tiết" width="420" />
</p>

Bản Android (dùng chung giao diện, có cửa sổ nổi trên game):

<p align="center">
  <img src="docs/preview-android.png" alt="Champions Dex trên Android" width="230" />
  <img src="docs/preview-android-dex.png" alt="Pokédex trên Android" width="230" />
  <img src="docs/preview-overlay.png" alt="Cửa sổ nổi trên game" width="230" />
</p>

## Tính năng

- **Moves (520)** — tìm không dấu, lọc theo 18 hệ + 3 nhóm (Vật lý / Đặc biệt / Trạng thái),
  xem Power, Accuracy, PP, Priority, Target, Tag, Usage và danh sách Pokémon học được.
- **Pokédex (374)** — icon sprite gốc, hệ, base stats + BST, ability kèm mô tả, movepool đầy đủ.
- **Tính sát thương** — công thức chuẩn Gen IX, tự điền chỉ số Lv.50 (IV 31 · EV 0 · nature trung tính),
  có STAB / chí mạng / song chắn / bỏng / thời tiết / số lần đánh.
- **Overlay** — trong suốt, ghim trên cùng, chỉnh độ mờ, chế độ xuyên click, ẩn/hiện bằng hotkey.
- **Dữ liệu linh hoạt** — tự nhận file JSON dạng move/pokemon, tự reload khi file thay đổi.

## Cài đặt

Yêu cầu: **Node.js 18+** (Windows 10/11).

```bash
npm install
npm start
```

Lần đầu chạy, app tự copy dữ liệu mẫu vào thư mục dữ liệu. Bản dev đọc trực tiếp thư mục `data/` trong project.

## Phím tắt

| Phím | Tác dụng |
| --- | --- |
| `Ctrl` + `Shift` + `M` | Ẩn / hiện overlay (hotkey toàn cục, dùng được khi đang chơi) |
| `Ctrl` + `Shift` + `L` | Bật / tắt xuyên click (overlay không chặn chuột vào game) |
| `Ctrl` + `F` hoặc `/` | Focus ô tìm kiếm |
| `Ctrl` + `1` / `2` / `3` | Chuyển tab Moves / Pokédex / Tính sát thương |
| `Ctrl` + `O` | Nạp file JSON dữ liệu |
| `↑` / `↓`, `Enter` | Di chuyển & mở kết quả |
| `Esc` | Quay lại → xoá tìm kiếm → ẩn overlay |

## Tray menu

Chuột phải icon ở khay hệ thống:

- Hiện / ẩn overlay
- Ghim trên cùng (bật/tắt)
- Độ mờ: 100% → 40%
- Mở thư mục dữ liệu, Nạp lại dữ liệu
- Thoát

Cửa sổ cũng có nút ghim, xuyên click, ẩn, thoát ở thanh tiêu đề.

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

- Sửa trực tiếp file trong `data/` → app tự reload sau ~0.35s (dev).
- Hoặc bấm `Ctrl+O` để nạp file JSON move/pokemon khác.
- Định dạng & quy trình build: xem [`HUONG-DAN-DATA.md`](HUONG-DAN-DATA.md).

## Build lại dữ liệu

Khi có bản cập nhật database:

```bash
# đặt file mới vào data-source/pokemon_champions_database.xlsx
# và data-source/pokemon_champions_data.json
npm run build:data
```

Pipeline sẽ đọc xlsx + json, suy ra base stats từ stat Lv.50, tách icon từ sheet `Pokemon`,
suy ra priority âm từ mô tả move và ghi lại toàn bộ `data/*.json` + `assets/icons/`.

Tạo lại icon app: `npm run make:icon`.

## Ghi chú về tính sát thương

- Mặc định **Level 50**, IV 31, EV 0, nature trung tính — đúng chuẩn ranked của Champions.
- Chưa tính item, ability, stat stage (có thể sửa tay chỉ số Atk/SpA, Def/SpD, HP).
- Move có power thay đổi/cố định (Grass Knot, Low Kick, Seismic Toss…) hiển thị **VAR** thay vì số.
- Move `∞` accuracy nghĩa là luôn trúng.
- **Song chắn** giảm 1/3 sát thương (hệ số ×2/3), theo cơ chế của Champions — không phải ×0.5 như Gen IX.
- Ô chọn Pokémon / move dùng **bảng chọn nội bộ** (có ô tìm kiếm) để hoạt động cả trong cửa sổ overlay Android,
  nơi popup `<select>` mặc định không hiện.

## Cấu trúc project

```
main.js                Electron main: cửa sổ overlay, tray, hotkey, IPC, đọc data
preload.js             Cầu IPC an toàn cho renderer
renderer/
  index.html           Giao diện (Moves / Pokédex / Calc)
  css/style.css        Style overlay tối, màu theo hệ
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
electron-builder.yml   Cấu hình đóng gói Windows (NSIS + portable)
.github/workflows/     Build tự động bằng GitHub Actions
docs/                  Ảnh preview
```

## Bản Android (APK)

Ngoài app desktop, repo có bản Android dùng chung giao diện web, kèm **cửa sổ nổi trên game**
(`SYSTEM_ALERT_WINDOW` + foreground service). Chơi Pokémon Champions trên điện thoại vẫn tra cứu được
mà không cần thoát game.

Tính năng riêng trên Android:

- Nút **Overlay** trên thanh tiêu đề app → bật **bong bóng nổi** trên game.
- **Bong bóng** (icon tròn, viền vàng): chạm để mở/đóng bảng tra cứu, kéo để di chuyển,
  **giữ lâu để tắt hẳn** overlay. Bong bóng không chiếm focus nên vẫn chơi game bình thường.
- Thanh tiêu đề bảng tra cứu: **−** ẩn bảng (bong bóng hiện lại), **✕** tắt overlay.
- Overlay không chặn cảm ứng ra ngoài (`FLAG_NOT_TOUCH_MODAL`) nên vẫn bấm được game xung quanh.
- Thông báo foreground (có nút **Tắt overlay**) để Android không kill overlay.
- Dữ liệu nhúng sẵn trong APK, không cần mạng.

Cài đặt / build:

```bash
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

Mẹo khi dùng overlay trên điện thoại:

- **Bong bóng**: chạm để mở bảng, kéo để đổi vị trí, **giữ lâu để tắt** overlay.
- Bảng tra cứu: kéo **thanh tiêu đề** để di chuyển, **−** để ẩn (bong bóng hiện lại), **✕** để tắt.
- Chọn Pokémon/move: bấm ô chọn → **bàn phím ảo chỉ có chữ cái** (không số, không ký tự lạ) hiện ngay
  trong khung chọn, không cần bật bàn phím hệ thống; **⌫** xoá, **dấu cách** chèn khoảng trắng,
  **Xong** chọn kết quả đầu tiên.
- Không thấy bong bóng/biến mất khi chuyển app: vào Cài đặt → Ứng dụng → Champions Dex → Pin/Battery →
  chọn **Không hạn chế** (một số máy Xiaomi/Oppo/Vivo cần bật thêm “Hiển thị popup khi chạy nền”).
- Android 13+ nên cho phép **thông báo** để luôn thấy thông báo foreground (giữ overlay không bị kill).
- Bàn phím ảo có thể che phần dưới cửa sổ nổi — kéo cửa sổ lên cao hơn trước khi gõ tìm kiếm.

### Ký bản release (tuỳ chọn)

Tạo keystore rồi thêm 4 secrets vào repo GitHub:

```bash
keytool -genkeypair -v -keystore release.keystore -alias champions \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.keystore    # dán vào secret ANDROID_KEYSTORE_BASE64 (Windows: [Convert]::ToBase64String(...))
```

| Secret | Nội dung |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | file keystore mã hoá base64 |
| `ANDROID_KEYSTORE_PASSWORD` | mật khẩu keystore |
| `ANDROID_KEY_ALIAS` | alias (vd `champions`) |
| `ANDROID_KEY_PASSWORD` | mật khẩu key |

Có đủ secrets → workflow build thêm `Champions-Dex-<version>.apk` (release, đã ký).
Không có → chỉ build `-debug.apk` (vẫn cài được).

## Build tự động trên GitHub Actions

Workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) chỉ build **APK Android**
(bản Windows build thủ công trên máy, xem mục dưới):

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

Đẩy project lên GitHub lần đầu:

```bash
cd pokemon-champions-overlay
git init
git add .
git commit -m "Champions Dex overlay"
gh repo create champions-dex --private --source . --push
```

Lưu ý: `data-source/` (xlsx 11 MB) được commit để build lại dữ liệu, nhưng **không** nằm trong file cài
vì `electron-builder.yml` chỉ đóng gói `main.js`, `preload.js`, `renderer/`, `data/*.json`, `assets/`.
APK cũng chỉ chứa `www/` (renderer + data + icons), không chứa `data-source/`.

## Đóng gói Windows

```bash
npm run dist       # tạo installer NSIS + bản portable trong release/
npm run dist:dir   # chỉ build thư mục release/win-unpacked (test nhanh)
```

Kết quả:

- `release/Champions-Dex-Setup-<version>.exe` — bản cài (NSIS, chọn được thư mục cài)
- `release/Champions-Dex-Portable-<version>.exe` — bản portable, chạy không cần cài

Lần chạy đầu, app copy dữ liệu vào `%APPDATA%/Champions Dex/data` để bạn có thể sửa trực tiếp.
