const sharp = require('sharp');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="35%" cy="28%" r="85%">
      <stop offset="0%" stop-color="#2a3348"/>
      <stop offset="100%" stop-color="#0b0d14"/>
    </radialGradient>
    <linearGradient id="ball" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#d7dcea"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#bg)" stroke="#ffcb3d" stroke-width="10"/>
  <circle cx="256" cy="256" r="150" fill="url(#ball)" stroke="#0b0d14" stroke-width="14"/>
  <path d="M106 256h300" stroke="#0b0d14" stroke-width="22"/>
  <circle cx="256" cy="256" r="58" fill="#0b0d14"/>
  <circle cx="256" cy="256" r="30" fill="#ffcb3d"/>
  <circle cx="256" cy="256" r="13" fill="#0b0d14"/>
</svg>`;
sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile('assets/icon.png')
  .then((info) => console.log('icon ok', info.width + 'x' + info.height, info.size + ' bytes'))
  .catch((e) => { console.error(e); process.exit(1); });
