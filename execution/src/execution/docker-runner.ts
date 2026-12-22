import type { ContainerSpec } from './docker-args';
import { runContainer } from './docker-engine';

export type DockerResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

export async function runDocker(
  spec: ContainerSpec,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<DockerResult> {
  return runContainer(spec, timeoutMs, signal);
}

/** Runner whose container is killed when the step is cancelled. */
export function cancellableRunner(signal?: AbortSignal) {
  return (spec: ContainerSpec, timeoutMs: number): Promise<DockerResult> =>
    runDocker(spec, timeoutMs, signal);
}
