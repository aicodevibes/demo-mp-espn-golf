import { describe, it, expect } from 'vitest';
import { parseUnifiedDiffHunks, isLineInChangedRanges } from '../lint-changed.mjs';

describe('lint-changed diff hunk parser', () => {
  it('extracts 1-based inclusive line ranges from unified -U0 diff hunks', () => {
    const diff = [
      'diff --git a/src/lib/scoring.ts b/src/lib/scoring.ts',
      'index 1111111..2222222 100644',
      '--- a/src/lib/scoring.ts',
      '+++ b/src/lib/scoring.ts',
      '@@ -10,0 +11,3 @@ export function foo() {',
      '+  const a = 1;',
      '+  const b = 2;',
      '+  const c = 3;',
      '@@ -40,2 +43,0 @@ export function bar() {',
      '-  oldLine1();',
      '-  oldLine2();',
      '@@ -70 +71 @@ export function baz() {',
      '-  return x;',
      '+  return y;',
    ].join('\n');

    const map = parseUnifiedDiffHunks(diff);
    expect(map.get('src/lib/scoring.ts')).toEqual([
      [11, 13],
      [71, 71],
    ]);
  });

  it('matches ESLint line and multi-line ranges against changed hunk ranges', () => {
    const ranges = [
      [11, 13],
      [71, 71],
    ];

    expect(isLineInChangedRanges(12, undefined, ranges)).toBe(true);
    expect(isLineInChangedRanges(9, 11, ranges)).toBe(true);
    expect(isLineInChangedRanges(13, 15, ranges)).toBe(true);
    expect(isLineInChangedRanges(14, 20, ranges)).toBe(false);
    expect(isLineInChangedRanges(71, 71, ranges)).toBe(true);
    expect(isLineInChangedRanges(72, undefined, ranges)).toBe(false);
  });
});
