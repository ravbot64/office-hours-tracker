const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, 'assets', 'app-icon.svg');
const svgBuffer = fs.readFileSync(svgPath);

// Generate all required sizes
const sizes = [
  { name: 'icon.png', size: 1024 },
  { name: 'adaptive-icon.png', size: 1024 },
  { name: 'splash-icon.png', size: 200 },
  { name: 'favicon.png', size: 48 },
];

async function generateIcons() {
  for (const { name, size } of sizes) {
    const outputPath = path.join(__dirname, 'assets', name);
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`Generated: ${name} (${size}x${size})`);
  }
  console.log('All icons generated!');
}

generateIcons().catch(console.error);
