import { describe, expect, it } from 'vitest';
import * as Lucide from 'lucide-react';
import { moveInclude, TRIP_INCLUDE_ICONS } from './trip-includes';

describe('moveInclude', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('moves a row up, down and across several rows, keeping every id once', () => {
    expect(moveInclude(ids, 'c', 'b')).toEqual(['a', 'c', 'b', 'd']);
    expect(moveInclude(ids, 'b', 'c')).toEqual(['a', 'c', 'b', 'd']);
    expect(moveInclude(ids, 'a', 'd')).toEqual(['b', 'c', 'd', 'a']);
    expect(moveInclude(ids, 'd', 'a')).toEqual(['d', 'a', 'b', 'c']);
  });
  it('leaves the list alone for the same row or an unknown id, and never changes its input', () => {
    expect(moveInclude(ids, 'b', 'b')).toBe(ids);
    expect(moveInclude(ids, 'x', 'a')).toBe(ids);
    moveInclude(ids, 'a', 'd');
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('TRIP_INCLUDE_ICONS', () => {
  it('offers every seeded icon, and each name is a real lucide icon', () => {
    const values = TRIP_INCLUDE_ICONS.map((icon) => icon.value);
    for (const seeded of ['bus', 'hotel', 'coffee', 'utensils', 'soup', 'user-round', 'ticket', 'ship', 'camera', 'shield-check', 'cup-soda']) expect(values).toContain(seeded);
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) {
      const pascal = value.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('');
      expect((Lucide as Record<string, unknown>)[pascal], value).toBeTruthy();
    }
  });
});
