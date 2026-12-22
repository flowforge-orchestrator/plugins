import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { IsObject } from 'class-validator';
import {
  ExecContext,
  Executor,
  FieldDecorator,
  loadHelpFromFile,
  type FileRef,
} from '@kosolapus/plugin-ts-sdk';
import { publicationPullEndpointFromEnv } from '../../getUrlFromEnv';

class InputDto {
  @IsObject()
  @FieldDecorator({
    type: 'file',
    label: 'File',
    description: 'File to compress',
    required: true,
    isPrimary: true,
    canBePort: true,
    isPort: true,
  })
  file!: FileRef;
}

class OutputDto {
  @IsObject()
  @FieldDecorator({ type: 'file', label: 'Archive' })
  archive!: FileRef;
}

@Executor<InputDto, OutputDto>({
  nodeType: 'plugin.example.gzip',
  name: 'Example: gzip file',
  description: 'Reference executor — reads and saves a file through ctx.files.',
  help: loadHelpFromFile(__dirname),
  pluginId: 'example',
  inputs: InputDto,
  outputs: OutputDto,
  transport: {
    type: 'tcp',
    params: publicationPullEndpointFromEnv(),
  },
})
export class ExampleGzipExecutor {
  async execute(ctx: ExecContext<InputDto>): Promise<OutputDto> {
    const { file } = ctx.inputs;
    const name = `${file.originalName ?? 'file'}.gz`;
    // The archive goes through disk: unlike a stream, it is resent after a break.
    const path = await ctx.files.tempPath(name);
    await pipeline(
      ctx.files.open(file),
      createGzip(),
      createWriteStream(path),
      { signal: ctx.abortSignal },
    );
    return {
      archive: await ctx.files.saveFromDisk(path, {
        name,
        mimeType: 'application/gzip',
      }),
    };
  }
}
