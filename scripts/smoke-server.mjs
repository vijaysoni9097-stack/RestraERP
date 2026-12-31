import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

// Also runs under the bundled Mac Node or installed Windows Electron runtime.
const serverFile = path.resolve(process.argv[2] || 'server.js');
const dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'kavora-package-smoke-'));
let server;
try {
  if (process.env.KAVORA_SMOKE_ARCH) assert.equal(process.arch, process.env.KAVORA_SMOKE_ARCH);
  process.env.KAVORA_DATA_DIR = dataDirectory;
  delete process.env.RESTRAERP_DATA_DIR;
  process.env.PORT = '0';
  process.env.HOST = '127.0.0.1';
  const require = createRequire(import.meta.url);
  const { startServer } = require(serverFile);
  server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const [route, expected] of [['/', 'Kavora'], ['/app.js', 'renderOverview'], ['/theme.css', '.overview-grid']]) {
    const response = await fetch(origin + route, { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200, `${route} is unavailable`);
    assert.ok((await response.text()).includes(expected), `${route} has the wrong content`);
  }
  const response = await fetch(origin + '/api/setup', { signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200);
  const setup = await response.json();
  assert.equal(setup.registrationRequired, true);
  assert.equal(setup.activationRequired, true);
  console.log(`Workspace runtime smoke check passed (${process.platform}/${process.arch}).`);
} finally {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
  await fs.rm(dataDirectory, { recursive: true, force: true });
}
