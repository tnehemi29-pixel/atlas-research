import { describe, expect, it } from 'vitest';
import { AiRequestError } from '../aiErrors';
import { isStrictCompatible, parseJsonObject } from './jsonOutput';

describe('parseJsonObject', () => {
  it('parses a plain or fenced JSON object', () => {
    expect(parseJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it.each([
    ['empty', ''],
    ['null', null],
    ['prose', 'Revenue grew 10%.'],
    ['truncated', '{"answer": "Revenue gr'],
    ['array', '[1,2]'],
    ['scalar', '42'],
    ['json null', 'null'],
    ['text around JSON', 'Here you go: {"a":1}'],
  ])('rejects %s replies as malformed', (_label, text) => {
    expect(() => parseJsonObject(text)).toThrow(AiRequestError);
  });
});

describe('isStrictCompatible', () => {
  it('is true only when every object property is required, at every depth', () => {
    const leaf = { type: 'object', properties: { x: { type: 'string' } }, required: ['x'] };
    expect(isStrictCompatible(leaf)).toBe(true);
    expect(
      isStrictCompatible({
        type: 'object',
        properties: { items: { type: 'array', items: leaf } },
        required: ['items'],
      }),
    ).toBe(true);
    expect(
      isStrictCompatible({
        type: 'object',
        properties: { items: { type: 'array', items: { ...leaf, required: [] } } },
        required: ['items'],
      }),
    ).toBe(false);
  });
});
