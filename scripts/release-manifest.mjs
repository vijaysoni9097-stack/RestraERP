import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const platforms = {
  'windows-x64': { platform: 'windows', architecture: 'x64', suffix: 'windows-x64.exe', os: 'win32' },
  'macos-arm64': { platform: 'macos', architecture: 'arm64', suffix: 'macos-arm64.dmg', os: 'darwin' },
};
function assert(condition, message) { if (!condition) throw new Error(message); }
function identity(version, sourceCommit) {
  assert(/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(version || ''), 'Invalid package version.');
  assert(/^[a-f0-9]{40}$/.test(sourceCommit || ''), 'A full committed source SHA is required.');
}
export async function inspectPackage(file, platform) {
  const stat = await fs.lstat(file);
  assert(stat.isFile() && !stat.isSymbolicLink() && stat.size >= 512 && stat.size < 2 * 1024 ** 3, 'Invalid installer file or size.');
  const handle = await fs.open(file, 'r');
  try {
    const magic = Buffer.alloc(4);
    await handle.read(magic, 0, 4, platform === 'windows' ? 0 : stat.size - 512);
    assert(platform === 'windows' ? magic.subarray(0, 2).toString() === 'MZ' : magic.toString() === 'koly', 'Unexpected installer format.');
  } finally { await handle.close(); }
  const hash = crypto.createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return { bytes: stat.size, sha256: hash.digest('hex') };
}
export async function stagePackage({ platform, version, sourceCommit, input = 'dist', output = 'release' }) {
  identity(version, sourceCommit);
  const spec = platforms[platform];
  assert(spec, 'Unsupported platform.');
  const fileName = `Kavora-${version}-${spec.suffix}`;
  const file = path.join(input, fileName);
  const item = { productId: 'kavora', platform: spec.platform, architecture: spec.architecture, version, sourceCommit, fileName, ...await inspectPackage(file, spec.platform) };
  await fs.mkdir(output, { recursive: true });
  await fs.copyFile(file, path.join(output, fileName));
  const manifest = { schemaVersion: 1, productId: 'kavora', version, sourceCommit, files: [item] };
  await fs.writeFile(path.join(output, 'platform-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
export async function combineRelease({ version, sourceCommit, input = 'incoming', output = 'release' }) {
  identity(version, sourceCommit);
  const verified = [];
  for (const [platform, spec] of Object.entries(platforms)) {
    const directory = path.join(input, `kavora-${platform}`);
    const manifest = JSON.parse(await fs.readFile(path.join(directory, 'platform-manifest.json'), 'utf8'));
    assert(manifest.schemaVersion === 1 && manifest.productId === 'kavora' && manifest.version === version && manifest.sourceCommit === sourceCommit && manifest.sourceDirty !== true, 'Mixed or invalid release identity.');
    assert(Array.isArray(manifest.files) && manifest.files.length === 1, 'Exactly one installer per platform is required.');
    const item = manifest.files[0];
    assert(item.productId === 'kavora' && item.version === version && item.sourceCommit === sourceCommit && item.sourceDirty !== true, 'Mixed package source or version.');
    assert(item.platform === spec.platform && item.architecture === spec.architecture && item.fileName === `Kavora-${version}-${spec.suffix}`, 'Wrong platform or unsafe installer filename.');
    const file = path.join(directory, item.fileName);
    const actual = await inspectPackage(file, spec.platform);
    assert(item.sha256 === actual.sha256 && item.bytes === actual.bytes, 'Installer checksum or size mismatch.');
    verified.push({ item, file });
  }
  // Verify the entire pair before writing any release output.
  await fs.mkdir(output, { recursive: true });
  for (const { item, file } of verified) await fs.copyFile(file, path.join(output, item.fileName));
  const manifest = { schemaVersion: 1, productId: 'kavora', version, sourceCommit, files: verified.map(({ item }) => item) };
  await fs.writeFile(path.join(output, 'release-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await fs.writeFile(path.join(output, 'SHA256SUMS'), manifest.files.map(item => `${item.sha256}  ${item.fileName}`).join('\n') + '\n');
  return manifest;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    const version = JSON.parse(await fs.readFile('package.json', 'utf8')).version;
    const sourceCommit = process.env.GITHUB_SHA;
    const mode = process.argv[2];
    if (mode === 'combine') {
      await combineRelease({ version, sourceCommit });
      console.log(`Verified matching Windows and Mac packages from ${sourceCommit}.`);
    } else {
      const spec = platforms[mode];
      assert(spec && process.platform === spec.os && process.arch === spec.architecture, 'Build and stage this package on its native OS and architecture.');
      const manifest = await stagePackage({ platform: mode, version, sourceCommit });
      console.log(`Verified ${manifest.files[0].fileName}.`);
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
