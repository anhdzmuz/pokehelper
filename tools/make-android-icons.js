'use strict';

/* =========================================================
   Sinh icon + splash cho Android từ assets/icon.png.
   Chạy: npm run android:icons
   ========================================================= */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const ICON = path.join(ROOT, 'assets', 'icon.png');

const DENSITIES = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
};

const POKEBALL_SVG = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 432 432">
  <circle cx="216" cy="216" r="122" fill="#f2f4fa" stroke="#0b0d14" stroke-width="12"/>
  <path d="M94 216h244" stroke="#0b0d14" stroke-width="19"/>
  <circle cx="216" cy="216" r="47" fill="#0b0d14"/>
  <circle cx="216" cy="216" r="25" fill="#ffcb3d"/>
  <circle cx="216" cy="216" r="10" fill="#0b0d14"/>
</svg>`;

async function main() {
  if (!fs.existsSync(ICON)) throw new Error('Thiếu assets/icon.png');

  for (const [density, scale] of Object.entries(DENSITIES)) {
    const dir = path.join(RES, `mipmap-${density}`);
    fs.mkdirSync(dir, { recursive: true });

    const legacy = Math.round(48 * scale);
    const foreground = Math.round(108 * scale);

    await sharp(ICON)
      .resize(legacy, legacy, { fit: 'cover' })
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, 'ic_launcher.png'));

    await sharp(ICON)
      .resize(legacy, legacy, { fit: 'cover' })
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, 'ic_launcher_round.png'));

    await sharp(Buffer.from(POKEBALL_SVG(foreground)))
      .resize(foreground, foreground)
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, 'ic_launcher_foreground.png'));

    console.log(`  mipmap-${density}: ${legacy}px / foreground ${foreground}px`);
  }

  // Splash: nền tối + logo ở giữa, giữ nguyên kích thước từng ảnh
  const splashDirs = fs.readdirSync(RES).filter((d) => d.startsWith('drawable') && !d.endsWith('v24'));
  const mark = await sharp(ICON).resize(512, 512).png().toBuffer();
  let splashCount = 0;

  for (const dirName of splashDirs) {
    const dir = path.join(RES, dirName);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!/^splash.*\.png$/i.test(file)) continue;
      const full = path.join(dir, file);
      const meta = await sharp(full).metadata();
      const w = meta.width || 1080;
      const h = meta.height || 1920;
      const size = Math.max(96, Math.round(Math.min(w, h) * 0.26));

      const resizedMark = await sharp(mark).resize(size, size).png().toBuffer();
      await sharp({
        create: { width: w, height: h, channels: 4, background: '#0b0d14' },
      })
        .composite([{ input: resizedMark, gravity: 'center' }])
        .png({ compressionLevel: 9 })
        .toFile(full);
      splashCount += 1;
    }
  }

  console.log(`✔ Icon + ${splashCount} ảnh splash đã cập nhật.`);
}

main().catch((err) => {
  console.error('✖', err.message);
  process.exit(1);
});
