import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const mainFile = path.join(root, 'src', 'main.js');
const mainText = fs.existsSync(mainFile) ? fs.readFileSync(mainFile, 'utf8') : '';
const alreadyPatched = mainText.includes("from './vehicleColors.js'") && mainText.includes('id="export-glb"');

if (!alreadyPatched) {
  const script = path.join(here, 'apply-color-patch.mjs');
  if (!fs.existsSync(script)) {
    const packed = fs.readFileSync(path.join(here, 'apply-color-patch.mjs.gz.b64'), 'utf8').trim();
    fs.writeFileSync(script, zlib.gunzipSync(Buffer.from(packed, 'base64')));
  }
  execFileSync(process.execPath, [script, root], { stdio: 'inherit' });
}
