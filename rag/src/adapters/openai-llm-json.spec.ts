import { extractJsonObject, OpenAiCompatibleLlmJson } from './openai-llm-json';

describe('extractJsonObject', () => {
  it('parses fenced json', () => {
    expect(
      extractJsonObject('```json\n{"entityTypes":[{"id":"A"}]}\n```'),
    ).toEqual({ entityTypes: [{ id: 'A' }] });
  });

  it('parses raw object amid prose', () => {
    expect(extractJsonObject('here: {"ok":true} done')).toEqual({ ok: true });
  });
});

describe('OpenAiCompatibleLlmJson', () => {
  it('stops the model request when the step is cancelled', async () => {
    const cancel = new AbortController();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((_url, init) => {
        const signal = init!.signal!;
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
          cancel.abort(new Error('cancelled'));
        });
      });
    try {
      await expect(
        new OpenAiCompatibleLlmJson().completeJson({
          systemPrompt: 's',
          userPrompt: 'u',
          apiKey: 'k',
          signal: cancel.signal,
        }),
      ).rejects.toThrow('cancelled');
    } finally {
      fetchMock.mockRestore();
    }
  });
});
