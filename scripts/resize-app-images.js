const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const sourceDir = path.join(__dirname, '..', 'context', 'assets', 'app', 'images');
const targetDir = path.join(__dirname, '..', 'assets', 'images');

const sizes = {
  'small.png': { width: 250, height: 175 },
  'large.png': { width: 500, height: 350 },
  'xlarge.png': { width: 1000, height: 700 }
};

async function resizeImages() {
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  for (const [filename, dimensions] of Object.entries(sizes)) {
    const sourcePath = path.join(sourceDir, filename);
    const targetPath = path.join(targetDir, filename);
    
    console.log(`Resizing ${filename} to ${dimensions.width}x${dimensions.height}...`);
    
    await sharp(sourcePath)
      .resize(dimensions.width, dimensions.height, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toFile(targetPath);
    
    console.log(`✓ Created ${targetPath}`);
  }
  
  console.log('\nAll app images resized successfully!');
}

resizeImages().catch(err => {
  console.error('Error resizing images:', err);
  process.exit(1);
});
