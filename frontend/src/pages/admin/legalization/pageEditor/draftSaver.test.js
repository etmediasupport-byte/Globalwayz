import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createDraftSaver } from './draftSaver.js';

let send;
let onChange;
let text;
let saver;
const statuses = () => onChange.mock.calls.map(([{ status }]) => status);
const type = (value) => {
  text = value;
  saver.touch();
};

beforeEach(() => {
  vi.useFakeTimers();
  send = vi.fn(async ({ version }) => ({ version: version + 1 }));
  onChange = vi.fn();
  saver = createDraftSaver({ send, version: 0, onChange });
  saver.connect(() => text);
});
afterEach(() => vi.useRealTimers());

it('saves once after a pause, then at most every 10 seconds', async () => {
  type('a');
  type('ab');
  await vi.advanceTimersByTimeAsync(3000);
  expect(send).toHaveBeenCalledExactlyOnceWith({ version: 0, document: 'ab' });
  type('abc');
  await vi.advanceTimersByTimeAsync(5000);
  expect(send).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(5000);
  expect(send).toHaveBeenLastCalledWith({ version: 1, document: 'abc' });
});

it('runs saves one after another, each on the version before it', async () => {
  type('a');
  await Promise.all([saver.save(), saver.save({ event: 'PUBLISHED' })]);
  expect(send.mock.calls.map(([{ version, event }]) => [version, event])).toEqual([
    [0, undefined],
    [1, 'PUBLISHED'],
  ]);
});

it('keeps changes made while saving', async () => {
  send.mockImplementationOnce(async () => {
    type('later');
    return { version: 1 };
  });
  type('first');
  await saver.save();
  expect(statuses().at(-1)).toBe('unsaved');
  await vi.advanceTimersByTimeAsync(10_000);
  expect(send).toHaveBeenLastCalledWith({ version: 1, document: 'later' });
});

it('tries again when the connection failed, but not when the text was refused', async () => {
  send.mockRejectedValueOnce(new Error('offline'));
  type('a');
  await expect(saver.save()).rejects.toThrow('offline');
  await vi.advanceTimersByTimeAsync(20_000);
  expect(send).toHaveBeenCalledTimes(2);
  expect(statuses().at(-1)).toBe('saved');

  send.mockRejectedValueOnce(Object.assign(new Error('invalid'), { status: 422 }));
  type('b');
  await expect(saver.save()).rejects.toThrow('invalid');
  await vi.advanceTimersByTimeAsync(60_000);
  expect(send).toHaveBeenCalledTimes(3);
});

it('stops after a conflict until one version is chosen', async () => {
  send.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 409, code: 'CONFLICT' }));
  type('mine');
  await expect(saver.save()).rejects.toThrow();
  type('mine too');
  await vi.advanceTimersByTimeAsync(60_000);
  await saver.close();
  expect(send).toHaveBeenCalledTimes(1);
  expect(statuses().at(-1)).toBe('conflict');

  await saver.overwrite(7);
  expect(send).toHaveBeenLastCalledWith({
    version: 7,
    document: 'mine too',
    event: 'SAVED',
    isDraftKept: true,
  });
});

it('saves what is left when the editor closes', async () => {
  await saver.close();
  expect(send).not.toHaveBeenCalled();
  type('last words');
  await saver.close();
  expect(send).toHaveBeenCalledExactlyOnceWith({ version: 0, document: 'last words' });
});
