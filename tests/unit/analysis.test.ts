import { describe, expect, it } from 'vitest';
import { gameAccuracy, moveAccuracy } from '../../src/analysis/accuracy';
import { classifyMove } from '../../src/analysis/classify';
import { computeWinLoss, scoreToWinPercent, toCp, winPercent } from '../../src/analysis/winPercent';
import type { MoveRecord } from '../../src/types';

describe('winPercent & toCp', () => {
  it('returns 50% at 0 cp', () => {
    expect(winPercent(0)).toBeCloseTo(50, 5);
  });

  it('is symmetric around 50%', () => {
    expect(winPercent(200) + winPercent(-200)).toBeCloseTo(100, 5);
  });

  it('clamps extreme centipawn scores', () => {
    expect(winPercent(5000)).toBeCloseTo(winPercent(1000), 5);
    expect(winPercent(-5000)).toBeCloseTo(winPercent(-1000), 5);
  });

  it('orders mate in fewer moves higher than mate in more moves', () => {
    expect(toCp({ mate: 1 })).toBeGreaterThan(toCp({ mate: 5 }));
    expect(toCp({ mate: -1 })).toBeLessThan(toCp({ mate: -5 }));
  });

  it('maps mate scores to 100% or 0%', () => {
    expect(scoreToWinPercent(10000, 2)).toBe(100);
    expect(scoreToWinPercent(-10000, -2)).toBe(0);
  });

  it('computes winLoss from player POV without negative values', () => {
    expect(computeWinLoss(60, 45, 'w')).toBeCloseTo(15, 5);
    expect(computeWinLoss(40, 55, 'b')).toBeCloseTo(15, 5);
    expect(computeWinLoss(50, 55, 'w')).toBe(0);
  });
});

describe('classifyMove', () => {
  it('classifies best move regardless of tiny noise', () => {
    expect(classifyMove(0, true)).toBe('best');
    expect(classifyMove(1.5, true)).toBe('best');
  });

  it('classifies boundary values accurately', () => {
    expect(classifyMove(0, false)).toBe('excellent');
    expect(classifyMove(1.99, false)).toBe('excellent');
    expect(classifyMove(2, false)).toBe('good');
    expect(classifyMove(4.99, false)).toBe('good');
    expect(classifyMove(5, false)).toBe('inaccuracy');
    expect(classifyMove(9.99, false)).toBe('inaccuracy');
    expect(classifyMove(10, false)).toBe('mistake');
    expect(classifyMove(19.99, false)).toBe('mistake');
    expect(classifyMove(20, false)).toBe('blunder');
    expect(classifyMove(45, false)).toBe('blunder');
  });
});

describe('accuracy', () => {
  it('gives 100% for zero win loss and decreases monotonically', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 1);
    expect(moveAccuracy(5)).toBeGreaterThan(moveAccuracy(15));
    expect(moveAccuracy(15)).toBeGreaterThan(moveAccuracy(30));
    expect(moveAccuracy(200)).toBeGreaterThanOrEqual(0);
  });

  it('averages only player moves with winLoss', () => {
    const moves: MoveRecord[] = [
      { ply: 1, san: 'e4', uci: 'e2e4', by: 'player', fenBefore: '', fenAfter: '', winLoss: 0 },
      { ply: 2, san: 'e5', uci: 'e7e5', by: 'bot', fenBefore: '', fenAfter: '' },
      { ply: 3, san: 'Nf3', uci: 'g1f3', by: 'player', fenBefore: '', fenAfter: '', winLoss: 10 },
    ];
    const expected = Math.round(((moveAccuracy(0) + moveAccuracy(10)) / 2) * 10) / 10;
    expect(gameAccuracy(moves)).toBe(expected);
  });
});
