import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { stagePackage, combineRelease } from '../../scripts/release-manifest.mjs';

const version = '0.1.0';
const sourceCommit = 'a'.repeat(40);
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'kavora-release-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const input = path.join(root, 'incoming');
  const dist = path.join(root, 'dist');
  const output = path.join(root, 'paired');
  await fs.mkdir(dist);
  for (const [platform, suffix] of [['windows-x64', 'windows-x64.exe'], ['macos-arm64', 'macos-arm64.dmg']]) {
    const bytes = Buffer.alloc(1024);
    bytes.write(platform === 'windows-x64' ? 'MZ' : 'koly', platform === 'windows-x64' ? 0 : bytes.length - 512);
    await fs.writeFile(path.join(dist, `Kavora-${version}-${suffix}`), bytes);
    await stagePackage({ platform, version, sourceCommit, input: dist, output: path.join(input, `kavora-${platform}`) });
  }
  return { input, output, version, sourceCommit };
}
async function changeManifest(context, change) {
  const file = path.join(context.input, 'kavora-macos-arm64/platform-manifest.json');
  const manifest = JSON.parse(await fs.readFile(file, 'utf8'));
  change(manifest);
  await fs.writeFile(file, JSON.stringify(manifest));
}
test('combines a verified pair with public-publisher-compatible metadata and checksums', async t => {
  const context = await fixture(t);
  const manifest = await combineRelease(context);
  assert.equal(manifest.productId, 'kavora');
  assert.deepEqual(manifest.files.map(file => [file.platform, file.architecture]), [['windows', 'x64'], ['macos', 'arm64']]);
  const sums = await fs.readFile(path.join(context.output, 'SHA256SUMS'), 'utf8');
  for (const file of manifest.files) {
    assert.equal(file.sourceCommit, sourceCommit);
    assert.equal((await fs.stat(path.join(context.output, file.fileName))).size, file.bytes);
    assert.ok(sums.includes(`${file.sha256}  ${file.fileName}`));
  }
});
for (const [name, change, error] of [
  ['mixed source commits', manifest => { manifest.sourceCommit = 'b'.repeat(40); }, /identity/],
  ['mixed package commits', manifest => { manifest.files[0].sourceCommit = 'b'.repeat(40); }, /source/],
  ['mixed versions', manifest => { manifest.files[0].version = '0.0.9'; }, /version/],
  ['wrong product', manifest => { manifest.productId = 'karivo'; }, /identity/],
  ['wrong architecture', manifest => { manifest.files[0].architecture = 'x64'; }, /platform/],
  ['duplicate platforms', manifest => { manifest.files[0].platform = 'windows'; }, /platform/],
  ['unsafe filenames', manifest => { manifest.files[0].fileName = '../another.dmg'; }, /filename/],
  ['missing platform files', manifest => { manifest.files = []; }, /one installer/],
  ['dirty source', manifest => { manifest.files[0].sourceDirty = true; }, /source/],
  ['changed sizes', manifest => { manifest.files[0].bytes++; }, /size mismatch/],
]) {
  test(`rejects ${name} before changing an existing release`, async t => {
    const context = await fixture(t);
    await fs.mkdir(context.output);
    await fs.writeFile(path.join(context.output, 'release-manifest.json'), 'previous working pair');
    await changeManifest(context, change);
    await assert.rejects(combineRelease(context), error);
    assert.equal(await fs.readFile(path.join(context.output, 'release-manifest.json'), 'utf8'), 'previous working pair');
    assert.deepEqual(await fs.readdir(context.output), ['release-manifest.json']);
  });
}
test('changed installer bytes cannot pass checksum verification', async t => {
  const context = await fixture(t);
  const file = path.join(context.input, `kavora-windows-x64/Kavora-${version}-windows-x64.exe`);
  const bytes = await fs.readFile(file);
  bytes[100] = 1;
  await fs.writeFile(file, bytes);
  await assert.rejects(combineRelease(context), /checksum/);
  await assert.rejects(fs.stat(context.output), { code: 'ENOENT' });
});
test('a missing native build cannot produce a paired release', async t => {
  const context = await fixture(t);
  await fs.rm(path.join(context.input, 'kavora-macos-arm64'), { recursive: true });
  await assert.rejects(combineRelease(context), { code: 'ENOENT' });
  await assert.rejects(fs.stat(context.output), { code: 'ENOENT' });
});
test('rejects malformed DMGs before staging', async t => {
  const context = await fixture(t);
  await fs.writeFile(path.join(context.input, `kavora-macos-arm64/Kavora-${version}-macos-arm64.dmg`), Buffer.alloc(1024));
  await assert.rejects(combineRelease(context), /format/);
});
test('rejects an invalid source identity', async t => {
  const context = await fixture(t);
  await assert.rejects(combineRelease({ ...context, sourceCommit: 'main' }), /source SHA/);
});
