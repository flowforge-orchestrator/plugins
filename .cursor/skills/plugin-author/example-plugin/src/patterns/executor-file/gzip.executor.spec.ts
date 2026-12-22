import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { gunzipSync } from 'node:zlib';
import type { ExecContext, FileRef, StepFiles } from '@kosolapus/plugin-ts-sdk';
import { ExampleGzipExecutor } from './gzip.executor';

const SOURCE: FileRef = {
  kind: 'file_ref',
  storageId: 'source',
  originalName: 'report.txt',
};

describe('ExampleGzipExecutor', () => {
  let dir: string;
  let saved: Buffer | undefined;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'gzip-spec-'));
    saved = undefined;
  });

  afterEach(() => rm(dir, { recursive: true, force: true }));

  function context(abortSignal?: AbortSignal) {
    const files: Partial<StepFiles> = {
      open: () => Readable.from([Buffer.from('hello '), Buffer.from('file')]),
      tempPath: async (name) => join(dir, name),
      saveFromDisk: async (path, label) => {
        saved = await readFile(path);
        return {
          kind: 'file_ref',
          storageId: 'archive',
          originalName: label?.name,
          mimeType: label?.mimeType,
        };
      },
    };
    return {
      runId: 'run',
      inputs: { file: SOURCE },
      outputs: ['archive'],
      logger: { debug: jest.fn(), info: jest.fn(), error: jest.fn() },
      files: files as StepFiles,
      abortSignal,
    } satisfies ExecContext<{ file: FileRef }>;
  }

  it('saves the compressed file and returns its reference', async () => {
    const { archive } = await new ExampleGzipExecutor().execute(context());
    expect(archive).toMatchObject({
      storageId: 'archive',
      originalName: 'report.txt.gz',
      mimeType: 'application/gzip',
    });
    expect(gunzipSync(saved!).toString()).toBe('hello file');
  });

  it('saves nothing when the step is cancelled', async () => {
    await expect(
      new ExampleGzipExecutor().execute(context(AbortSignal.abort())),
    ).rejects.toThrow();
    expect(saved).toBeUndefined();
  });
});
