import {
  executorsFromClasses,
  type ExecutorClass,
  type ExecutorEntry,
} from '@kosolapus/plugin-ts-sdk';
import { ExampleEchoExecutor } from './patterns/executor-echo/echo.executor';
import { ExampleGzipExecutor } from './patterns/executor-file/gzip.executor';

const EXECUTOR_CLASSES = [ExampleEchoExecutor, ExampleGzipExecutor] as const;

export function getExampleExecutors(): ExecutorEntry[] {
  return executorsFromClasses(
    EXECUTOR_CLASSES as unknown as readonly ExecutorClass[],
  );
}
