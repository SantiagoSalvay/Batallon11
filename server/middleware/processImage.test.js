const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');

process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b11-'));
delete process.env.BUCKET_NAME;
const { bufferToWebpDisk } = require('./processImage');

afterAll(() => fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true }));

test('descarta los metadatos (GPS) de la foto subida', async () => {
  const photo = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } })
    .withExif({ IFD0: { Copyright: 'dato' }, IFD3: { GPSLatitude: '31/1 0/1 0/1' } })
    .jpeg()
    .toBuffer();
  expect((await sharp(photo).metadata()).exif).toBeDefined();

  const file = await bufferToWebpDisk(photo);
  const saved = await sharp(fs.readFileSync(file.path)).metadata();
  expect(saved.format).toBe('webp');
  expect(saved.exif).toBeUndefined();
});
