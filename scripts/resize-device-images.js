const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const sourceDir = path.join(__dirname, '..', 'context', 'assets', 'device', 'images');
const targetDir = path.join(__dirname, '..', 'drivers', 'vehicle', 'assets', 'images');

const sizes = {
  'small.png': 75,
  'large.png': 500,
  'xlarge.png': 1000
};

async function resizeImages() {
  for (const [filename, size] of Object.entries(sizes)) {
    const sourcePath = path.join(sourceDir, filename);
    const targetPath = path.join(targetDir, filename);
    
    console.log(`Resizing ${filename} to ${size}x${size}...`);
    
    await sharp(sourcePath)
      .resize(size, size, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toFile(targetPath);
    
    console.log(`✓ Created ${targetPath}`);
  }
  
  console.log('\nAll device images resized successfully!');
}

resizeImages().catch(err => {
  console.error('Error resizing images:', err);
  process.exit(1);
});
