import { describe, expect, it } from 'vitest';
import { pickHumanizedMove } from '../../src/engine/humanizer';
import type { AnalysisLine } from '../../src/types';

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('humanizer', () => {
  const lines: AnalysisLine[] = [
    { multipv: 1, cpWhite: 120, pv: ['e2e4'] },
    { multipv: 2, cpWhite: 20, pv: ['d2d4'] },
    { multipv: 3, cpWhite: -80, pv: ['c2c4'] },
    { multipv: 4, cpWhite: -220, pv: ['a2a3'] },
    { multipv: 5, cpWhite: -400, pv: ['h2h4'] },
  ];

  it('picks the best move much more often at higher ratings (1300) than lower ratings (800)', () => {
    const rngHigh = makeRng(42);
    const rngLow = makeRng(42);

    let bestAt1300 = 0;
    let bestAt800 = 0;
    const trials = 300;

    for (let i = 0; i < trials; i++) {
      if (pickHumanizedMove(lines, 'w', 1300, rngHigh) === 'e2e4') bestAt1300++;
      if (pickHumanizedMove(lines, 'w', 800, rngLow) === 'e2e4') bestAt800++;
    }

    expect(bestAt1300).toBeGreaterThan(bestAt800);
    expect(bestAt1300).toBeGreaterThan(220);
    expect(bestAt800).toBeLessThan(260);
  });

  it('respects Black POV when evaluating candidate lines', () => {
    const blackLines: AnalysisLine[] = [
      { multipv: 1, cpWhite: -250, pv: ['d7d5'] }, // best for Black
      { multipv: 2, cpWhite: 250, pv: ['g7g5'] },  // blunder for Black
    ];
    const rng = makeRng(7);
    let pickedBest = 0;
    for (let i = 0; i < 100; i++) {
      if (pickHumanizedMove(blackLines, 'b', 1300, rng) === 'd7d5') pickedBest++;
    }
    expect(pickedBest).toBeGreaterThan(90);
  });
});
