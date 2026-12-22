import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { BulkExecutorTaskHandler } from '@kosolapus/plugin-ts-sdk';
import * as XLSX from 'xlsx';
import { getOfficeExecutors } from './executors.index';

/**
 * Шаги запускаются через обработчик SDK: он разбирает вход так же, как на
 * платформе. Прямой вызов execute() с готовыми объектами ошибку не показывает.
 */
async function runStep(
  nodeType: string,
  inputs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  let result: unknown;
  const handler = new BulkExecutorTaskHandler(
    { pluginId: 'office', getExecutors: getOfficeExecutors },
    {
      route: async (outputs) => {
        result = outputs;
      },
    },
  );
  await handler.handleTask({
    runId: 'run',
    executionId: 'execution',
    nodeId: 'node',
    nodeType,
    inputs,
    outputs: [],
  });
  return result as Record<string, unknown>;
}

const ROWS = [
  { a: 1, b: 'x' },
  { a: 2, b: 'y' },
];

/** Имена колонок, совпадающие с полями и методами массива. */
const ARRAY_LIKE_ROWS = [{ length: 10, values: 'v', filter: 'f', a: 1 }];

let dir: string;

beforeAll(() => Logger.overrideLogger(false));

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'office-write-'));
});

afterEach(() => rm(dir, { recursive: true, force: true }));

describe('system.office.csv.write', () => {
  const write = (inputs: Record<string, unknown>) =>
    runStep('system.office.csv.write', {
      path: 'out.csv',
      basePath: dir,
      ...inputs,
    });
  const written = () => readFile(join(dir, 'out.csv'), 'utf8');

  it('записывает строки с заголовком', async () => {
    expect(await write({ rows: ROWS })).toEqual({ path: join(dir, 'out.csv') });
    expect(await written()).toBe('a,b\n1,x\n2,y\n');
  });

  it('учитывает разделитель', async () => {
    await write({ rows: ROWS, delimiter: ';' });
    expect(await written()).toBe('a;b\n1;x\n2;y\n');
  });

  it('сохраняет колонки с именами полей и методов массива', async () => {
    await write({ rows: ARRAY_LIKE_ROWS });
    expect(await written()).toBe('length,values,filter,a\n10,v,f,1\n');
  });

  it('записывает вложенные значения как JSON', async () => {
    await write({ rows: [{ a: { b: [1, 2] } }] });
    expect(await written()).toBe('a\n"{""b"":[1,2]}"\n');
  });
});

describe('system.office.xlsx.write', () => {
  const write = (inputs: Record<string, unknown>) =>
    runStep('system.office.xlsx.write', {
      path: 'out.xlsx',
      basePath: dir,
      ...inputs,
    });
  const written = async () => {
    const book = XLSX.read(await readFile(join(dir, 'out.xlsx')));
    return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1,
    });
  };

  it('записывает строки с заголовком', async () => {
    const result = await write({ rows: ROWS });
    expect(result).toMatchObject({ path: join(dir, 'out.xlsx'), rowCount: 2 });
    expect(await written()).toEqual([
      ['a', 'b'],
      [1, 'x'],
      [2, 'y'],
    ]);
    expect(result.base64).toBe(
      (await readFile(join(dir, 'out.xlsx'))).toString('base64'),
    );
  });

  it('оставляет только выбранные колонки', async () => {
    await write({ rows: ROWS, columns: 'b' });
    expect(await written()).toEqual([['b'], ['x'], ['y']]);
  });

  it('сохраняет колонки с именами полей и методов массива', async () => {
    await write({ rows: ARRAY_LIKE_ROWS });
    expect(await written()).toEqual([
      ['length', 'values', 'filter', 'a'],
      [10, 'v', 'f', 1],
    ]);
  });
});
