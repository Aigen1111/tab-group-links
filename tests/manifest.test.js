import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.subarray(0, 8).equals(PNG_SIGNATURE), true, `${filePath} debe ser PNG válido`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('manifest.json', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

  it('uses Manifest V3 with minimal permissions only', () => {
    assert.equal(manifest.manifest_version, 3);
    assert.deepEqual(manifest.permissions, ['tabs', 'tabGroups']);
    assert.equal(manifest.host_permissions, undefined);
  });

  it('references existing popup and valid sized PNG icons', () => {
    const popupPath = path.join(ROOT, manifest.action.default_popup);
    assert.equal(fs.existsSync(popupPath), true, 'default_popup debe existir');

    for (const group of [manifest.icons, manifest.action.default_icon]) {
      for (const [sizeStr, relPath] of Object.entries(group)) {
        const expected = Number(sizeStr);
        const fullPath = path.join(ROOT, relPath);
        assert.equal(fs.existsSync(fullPath), true, `${relPath} debe existir`);
        const { width, height } = readPngSize(fullPath);
        assert.equal(width, expected, `${relPath} ancho`);
        assert.equal(height, expected, `${relPath} alto`);
      }
    }
  });
});
