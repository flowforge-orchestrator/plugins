import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Docker Engine stub: the container runs until it is killed. */
describe('runContainer cancellation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docker-stub-'));
  const socket = join(dir, 'docker.sock');
  const calls: string[] = [];
  let onStart = (): void => undefined;
  let finish = (): void => undefined;
  const server = http.createServer((req, res) => {
    const call = `${req.method} ${req.url}`;
    calls.push(call);
    if (call === 'POST /containers/create') {
      res.statusCode = 201;
      res.end('{"Id":"c1"}');
    } else if (call === 'POST /containers/c1/wait') {
      finish = () => res.end('{"StatusCode":137}');
      onStart();
    } else {
      if (call === 'POST /containers/c1/kill') finish();
      res.end();
    }
  });

  before(async () => {
    process.env.DOCKER_SOCKET = socket;
    await new Promise<void>((resolve) => server.listen(socket, resolve));
  });

  after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('kills and removes the container when the step is cancelled', async () => {
    const { runContainer } = await import('./docker-engine');
    const cancel = new AbortController();
    onStart = () => cancel.abort();
    const result = await runContainer({ image: 'alpine', command: [] }, 5_000, cancel.signal);
    assert.equal(result.exitCode, 137);
    assert.ok(calls.includes('POST /containers/c1/kill'));
    assert.equal(calls.at(-1), 'DELETE /containers/c1?force=1');
  });

  it('starts nothing for a step that is already cancelled', async () => {
    const { runContainer } = await import('./docker-engine');
    calls.length = 0;
    await assert.rejects(
      runContainer({ image: 'alpine', command: [] }, 5_000, AbortSignal.abort()),
    );
    assert.deepEqual(calls, []);
  });
});
