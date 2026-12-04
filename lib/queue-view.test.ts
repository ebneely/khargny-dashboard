import { describe, expect, it } from 'vitest';
import { queueView } from './queue-view';

const params = (query: string) => new URLSearchParams(query);

describe('queueView', () => {
  it('defaults to all without a view', () => {
    expect(queueView(params(''), false)).toBe('all');
    expect(queueView(params('kind=corrections'), false)).toBe('all');
    expect(queueView({ get: () => null }, false)).toBe('all');
  });
  it('keeps the asked view beside kind', () => {
    expect(queueView(params('kind=reports&view=waiting'), false)).toBe('waiting');
    expect(queueView(params('kind=reports&view=done'), false)).toBe('done');
    expect(queueView(params('kind=reports&view=all'), false)).toBe('all');
  });
  it('run mode always walks the waiting rows', () => {
    expect(queueView(params('kind=corrections&view=done'), true)).toBe('waiting');
    expect(queueView(params('kind=corrections'), true)).toBe('waiting');
    expect(queueView(params('kind=corrections&view=all'), true)).toBe('waiting');
  });
  it('an unknown value is the same as all', () => {
    expect(queueView(params('kind=photos&view=everything'), false)).toBe('all');
    expect(queueView(params('view=DONE'), false)).toBe('all');
    expect(queueView(params('view='), false)).toBe('all');
  });
});
